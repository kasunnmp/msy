import { byRecentUse } from './accounts';
import { redeemProof, type PasskeyProvider, type SignInProof } from './passkey';
import type { Account, AppId, AppWindow, LockMode, Origin, View } from './types';
import { SessionVault } from './vault';

export interface OSState {
  accounts: Account[];
  /** The user whose session is unlocked and on screen. Null when locked. */
  activeId: string | null;
  /** The user shown large on the lock screen (the last one to lock). */
  lockedId: string | null;
  /** Windows of the active session only. Locked sessions live in the vault. */
  windows: AppWindow[];
  view: View;
  /** Account tile to focus once the screen we return to has rendered. */
  focusReturn: string | null;
}

export interface ControllerOptions {
  accounts: Account[];
  activeId: string;
  passkey: PasskeyProvider;
  vault?: SessionVault;
  /** Minimum time the Login loading state stays on screen. */
  loadingMs?: number;
  now?: () => number;
}

const APP_TITLES: Record<AppId, string> = {
  workspace: 'Workspace',
  mail: 'Mail',
  messages: 'Messages',
  files: 'Files',
};

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

type Listener = () => void;

export class OSController {
  private state: OSState;
  private listeners = new Set<Listener>();
  private readonly passkey: PasskeyProvider;
  readonly vault: SessionVault;
  private readonly loadingMs: number;
  private readonly now: () => number;
  private passkeyAbort: AbortController | null = null;
  private nextWindowId = 1;

  constructor(options: ControllerOptions) {
    this.passkey = options.passkey;
    this.vault = options.vault ?? new SessionVault();
    this.loadingMs = options.loadingMs ?? 900;
    this.now = options.now ?? Date.now;
    this.state = {
      accounts: options.accounts,
      activeId: options.activeId,
      lockedId: null,
      windows: [],
      view: { kind: 'desktop' },
      focusReturn: null,
    };
  }

  /* ---------------- store plumbing ---------------- */

  getState = (): OSState => this.state;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(patch: Partial<OSState>) {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l();
  }

  account(id: string | null): Account | undefined {
    return this.state.accounts.find((a) => a.id === id);
  }

  clearFocusReturn() {
    if (this.state.focusReturn) this.set({ focusReturn: null });
  }

  /* ---------------- session action screen ---------------- */

  openSessionScreen() {
    if (this.state.view.kind !== 'desktop' || !this.state.activeId) return;
    this.set({ view: { kind: 'session' } });
  }

  dismissSessionScreen() {
    if (this.state.view.kind !== 'session') return;
    this.set({ view: { kind: 'desktop' } });
  }

  /** "Lock screen": lock the current session and show the default lock screen. */
  async lockScreen() {
    await this.lockActive();
    this.set({ view: { kind: 'lock', mode: 'default', page: 0 } });
  }

  /** "All accounts": lock the current session and open the account grid. */
  async showAllAccounts() {
    await this.lockActive();
    this.set({ view: { kind: 'lock', mode: 'all', page: 0 } });
  }

  /** "Log out": end the current session (nothing is kept) and show the account grid. */
  logOut() {
    const { activeId } = this.state;
    if (activeId) this.vault.discard(activeId);
    this.set({ activeId: null, lockedId: null, windows: [], view: { kind: 'lock', mode: 'all', page: 0 } });
  }

  private async lockActive() {
    const { activeId, windows } = this.state;
    if (!activeId) return;
    // Drop the plaintext from UI state first so nothing of it renders while sealing.
    this.set({ activeId: null, lockedId: activeId, windows: [] });
    await this.vault.seal(activeId, { windows });
  }

  /* ---------------- lock screen ---------------- */

  setLockMode(mode: LockMode) {
    if (this.state.view.kind !== 'lock') return;
    this.set({ view: { kind: 'lock', mode, page: 0 } });
  }

  setLockPage(page: number) {
    const { view } = this.state;
    if (view.kind !== 'lock') return;
    this.set({ view: { ...view, page } });
  }

  /* ---------------- add account (existing Login flow) ---------------- */

  openAddAccount(origin: Origin) {
    this.set({ view: { kind: 'add-account', origin } });
  }

  closeAddAccount() {
    const { view } = this.state;
    if (view.kind !== 'add-account') return;
    this.set({ view: this.viewFor(view.origin) });
  }

  /* ---------------- switching ---------------- */

  /**
   * A tile was clicked. Shows the focused account and triggers the platform
   * passkey prompt for that account only.
   */
  selectAccount(accountId: string, origin: Origin) {
    const { activeId } = this.state;
    if (accountId === activeId) return; // The current account is not an action.
    if (!this.account(accountId)) return;
    this.set({ view: { kind: 'passkey', accountId, origin, phase: 'prompt', attempt: 1 }, focusReturn: null });
    void this.runPasskey();
  }

  /** Retry after a failure (clicking the focused avatar again). */
  retryPasskey() {
    const { view } = this.state;
    if (view.kind !== 'passkey' || view.phase !== 'failed') return;
    this.set({ view: { ...view, phase: 'prompt', attempt: view.attempt + 1 } });
    void this.runPasskey();
  }

  /** Back out of the focused state, as a passkey cancel would. */
  cancelPasskey() {
    this.passkeyAbort?.abort();
    const { view } = this.state;
    if (view.kind === 'passkey') this.returnFrom(view.origin, view.accountId);
  }

  private async runPasskey() {
    const { view } = this.state;
    if (view.kind !== 'passkey') return;
    const account = this.account(view.accountId)!;
    this.passkeyAbort?.abort();
    const abort = new AbortController();
    this.passkeyAbort = abort;
    const result = await this.passkey.request(account, abort.signal);

    // Ignore results for a prompt that is no longer on screen.
    const current = this.state.view;
    if (abort.signal.aborted && result.status !== 'success') return;
    if (current.kind !== 'passkey' || current.accountId !== view.accountId || current.attempt !== view.attempt) return;
    this.passkeyAbort = null;

    if (result.status === 'cancelled') {
      this.returnFrom(current.origin, current.accountId);
    } else if (result.status === 'failed') {
      this.set({ view: { ...current, phase: 'failed' } });
    } else {
      await this.signIn(current.accountId, result.proof);
    }
  }

  private returnFrom(origin: Origin, accountId: string) {
    this.set({ view: this.viewFor(origin), focusReturn: accountId });
  }

  private viewFor(origin: Origin): View {
    if (origin.kind === 'session' && this.state.activeId) return { kind: 'session' };
    if (origin.kind === 'lock') return { kind: 'lock', mode: origin.mode, page: origin.page ?? 0 };
    return { kind: 'lock', mode: 'default', page: 0 };
  }

  /**
   * Passkey succeeded: lock the previous user's session, show the Login
   * loading state, then restore or start the new user's session.
   */
  private async signIn(accountId: string, proof: SignInProof) {
    if (!redeemProof(proof, accountId)) {
      const { view } = this.state;
      if (view.kind === 'passkey') this.set({ view: { ...view, phase: 'failed' } });
      return;
    }

    // 1. Lock the previous user's session (kept, but sealed).
    if (this.state.activeId && this.state.activeId !== accountId) await this.lockActive();

    // 2. Login loading state with the new user's avatar, name and wallpaper.
    this.set({ view: { kind: 'loading', accountId } });
    const started = this.now();

    // 3. Restore the kept session, or start a fresh one.
    const snapshot = this.vault.has(accountId) ? await this.vault.open(accountId, proof) : { windows: [] };
    const remaining = this.loadingMs - (this.now() - started);
    if (remaining > 0) await wait(remaining);

    this.nextWindowId = Math.max(this.nextWindowId, ...snapshot.windows.map((w) => Number(w.id.split('-').pop()) + 1 || 1));
    const now = this.now();
    this.set({
      accounts: this.state.accounts.map((a) => (a.id === accountId ? { ...a, lastUsedAt: now } : a)),
      activeId: accountId,
      lockedId: null,
      windows: snapshot.windows,
      view: { kind: 'desktop' },
      focusReturn: null,
    });
  }

  /** Users with a session that is kept locked in the background. */
  keptSessions(): string[] {
    return byRecentUse(this.state.accounts)
      .map((a) => a.id)
      .filter((id) => this.vault.has(id));
  }

  /* ---------------- desktop windows ---------------- */

  openApp(appId: AppId) {
    if (!this.state.activeId || this.state.view.kind !== 'desktop') return;
    const existing = this.state.windows.find((w) => w.appId === appId);
    if (existing) return this.focusWindow(existing.id);
    const n = this.state.windows.length;
    const z = Math.max(0, ...this.state.windows.map((w) => w.z)) + 1;
    const win: AppWindow = {
      id: `${appId}-${this.nextWindowId++}`,
      appId,
      title: APP_TITLES[appId],
      x: 120 + n * 48,
      y: 90 + n * 36,
      width: 520,
      height: 340,
      z,
      text: '',
    };
    this.set({ windows: [...this.state.windows, win] });
  }

  focusWindow(id: string) {
    const z = Math.max(0, ...this.state.windows.map((w) => w.z)) + 1;
    this.updateWindow(id, { z });
  }

  moveWindow(id: string, x: number, y: number) {
    this.updateWindow(id, { x, y });
  }

  setWindowText(id: string, text: string) {
    this.updateWindow(id, { text });
  }

  closeWindow(id: string) {
    this.set({ windows: this.state.windows.filter((w) => w.id !== id) });
  }

  private updateWindow(id: string, patch: Partial<AppWindow>) {
    this.set({ windows: this.state.windows.map((w) => (w.id === id ? { ...w, ...patch } : w)) });
  }
}
