import { redeemProof, type PasskeyProvider, type SignInProof } from './passkey';
import {
  DEFAULT_SETTINGS,
  fullName,
  type Account,
  type AppId,
  type AppWindow,
  type DeviceSettings,
  type LockMode,
  type Origin,
  type Surface,
  type Toast,
  type View,
} from './types';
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
  /** Account control to focus once the screen we return to has rendered. */
  focusReturn: string | null;
  /** Accounts with a kept (locked) session: shown as "Signed in". */
  keptIds: string[];
  /** The open Status Bar surface, if any. Only one at a time. */
  surface: Surface | null;
  settings: DeviceSettings;
  toast: Toast | null;
}

export interface ControllerOptions {
  accounts: Account[];
  activeId: string;
  passkey: PasskeyProvider;
  settings?: Partial<DeviceSettings>;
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
  private nextToastId = 1;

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
      keptIds: [],
      surface: null,
      settings: { ...DEFAULT_SETTINGS, ...options.settings },
      toast: null,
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

  /* ---------------- settings, Status Bar surfaces, toast ---------------- */

  setShowUnreadCounts(showUnreadCounts: boolean) {
    this.set({ settings: { ...this.state.settings, showUnreadCounts } });
  }

  /** Opens a surface, closing whichever one was open. Same surface again closes it. */
  toggleSurface(surface: Surface) {
    if (this.state.view.kind !== 'desktop') return;
    if (surface === 'account-menu' && this.state.settings.statusBarAccountSwitcher === 'off') return;
    this.set({ surface: this.state.surface === surface ? null : surface });
  }

  closeSurface() {
    if (this.state.surface) this.set({ surface: null });
  }

  dismissToast(id: number) {
    if (this.state.toast?.id === id) this.set({ toast: null });
  }

  private showToast(message: string) {
    this.set({ toast: { id: this.nextToastId++, message } });
  }

  /* ---------------- session action screen ---------------- */

  openSessionScreen() {
    if (this.state.view.kind !== 'desktop' || !this.state.activeId) return;
    this.set({ view: { kind: 'session' }, surface: null });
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

  /** "Manage accounts on this device": the Login account grid. */
  async manageAccounts() {
    await this.showAllAccounts();
  }

  /** "Log out": end the current session (nothing is kept) and show the account grid. */
  logOut() {
    const { activeId } = this.state;
    if (activeId) this.vault.discard(activeId);
    this.set({
      activeId: null,
      lockedId: null,
      windows: [],
      surface: null,
      keptIds: this.state.keptIds.filter((id) => id !== activeId),
      view: { kind: 'lock', mode: 'all', page: 0 },
    });
  }

  private async lockActive() {
    const { activeId, windows } = this.state;
    if (!activeId) return;
    // Drop the plaintext from UI state first so nothing of it renders while sealing.
    // Locking counts as use: the person was active until now, so lists show them first.
    const now = this.now();
    this.set({
      accounts: this.state.accounts.map((a) => (a.id === activeId ? { ...a, lastUsedAt: now } : a)),
      activeId: null,
      lockedId: activeId,
      windows: [],
      surface: null,
      toast: null,
    });
    await this.vault.seal(activeId, { windows });
    this.set({ keptIds: [...this.state.keptIds.filter((id) => id !== activeId), activeId] });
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

  /* ---------------- remove an account from this device ---------------- */

  /**
   * Removes a saved account from this device (Login account grid). Any session
   * kept for it is closed and its sealed data discarded. Only possible while
   * nobody is signed in on screen.
   */
  removeAccount(accountId: string) {
    const { view, activeId } = this.state;
    if (view.kind !== 'lock' || activeId === accountId) return;
    if (!this.account(accountId)) return;
    this.vault.discard(accountId);
    this.set({
      accounts: this.state.accounts.filter((a) => a.id !== accountId),
      keptIds: this.state.keptIds.filter((id) => id !== accountId),
      lockedId: this.state.lockedId === accountId ? null : this.state.lockedId,
      view: { kind: 'lock', mode: 'all', page: view.page },
    });
  }

  /* ---------------- add account (existing Login flow) ---------------- */

  openAddAccount(origin: Origin) {
    this.set({ view: { kind: 'add-account', origin }, surface: null });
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
    // Close the menu, dropdown or screen that started the switch.
    this.set({ view: { kind: 'passkey', accountId, origin, phase: 'prompt', attempt: 1 }, focusReturn: null, surface: null });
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
    const reopenMenu = origin.kind === 'status-bar' && this.state.activeId;
    this.set({ view: this.viewFor(origin), focusReturn: accountId, surface: reopenMenu ? 'account-menu' : null });
  }

  private viewFor(origin: Origin): View {
    if (origin.kind === 'session' && this.state.activeId) return { kind: 'session' };
    if (origin.kind === 'status-bar' && this.state.activeId) return { kind: 'desktop' };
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

    const previousId = this.state.activeId ?? this.state.lockedId;

    // 1. Lock the previous user's session (kept, but sealed).
    if (this.state.activeId && this.state.activeId !== accountId) await this.lockActive();

    // 2. Login loading state with the new user's avatar, name and wallpaper.
    this.set({ view: { kind: 'loading', accountId } });
    const started = this.now();

    // 3. Restore the kept session, or start a fresh one.
    const restored = this.vault.has(accountId);
    const snapshot = restored ? await this.vault.open(accountId, proof) : { windows: [] };
    const remaining = this.loadingMs - (this.now() - started);
    if (remaining > 0) await wait(remaining);

    this.nextWindowId = Math.max(this.nextWindowId, ...snapshot.windows.map((w) => Number(w.id.split('-').pop()) + 1 || 1));
    // Strictly the newest use, even if the previous person was locked this same millisecond.
    const now = Math.max(this.now(), ...this.state.accounts.map((a) => a.lastUsedAt + 1));
    this.set({
      accounts: this.state.accounts.map((a) => (a.id === accountId ? { ...a, lastUsedAt: now } : a)),
      activeId: accountId,
      lockedId: null,
      windows: snapshot.windows,
      view: { kind: 'desktop' },
      focusReturn: null,
      surface: null,
      keptIds: this.state.keptIds.filter((id) => id !== accountId),
    });

    // 4. Tell the person what happened.
    const name = fullName(this.account(accountId)!);
    const first = restored ? `Welcome back, ${name}.` : `Signed in as ${name}.`;
    const previous = previousId && previousId !== accountId && this.vault.has(previousId) ? this.account(previousId) : undefined;
    this.showToast(previous ? `${first} ${fullName(previous)}'s session is locked.` : first);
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
