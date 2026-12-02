import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccountTile } from '../components/AccountTile';
import { Fog } from '../components/Backdrop';
import { useOS } from '../os/context';
import type { OSState } from '../os/controller';
import type { AppWindow } from '../os/types';
import { Desktop } from './Desktop';

/**
 * The account switch animation, when switching from a desktop:
 *
 *   recede  The current desktop scales down and moves back, leaving a dark border
 *           around it, and fogs over. The passkey is requested on top.
 *   swap    Passkey accepted: the current desktop moves back a further 12px, then
 *           slides out to one side while the new person's desktop slides in from
 *           the other, to the same place. Each desktop comes back from the side it
 *           left by; a new sign-in comes from the right.
 *   arrive  Signed in: the new desktop scales up to fill the screen and the fog lifts.
 *   return  Passkey cancelled: the current desktop scales back up.
 *
 * From the lock screen there is no desktop to move, so the focused account
 * screen shows as before.
 */
export type SwitchPhase = 'recede' | 'swap' | 'arrive' | 'return';

export interface SwitchStage {
  phase: SwitchPhase;
  toId: string;
  /** The new desktop comes in from the left (and the current one leaves to the right). */
  back: boolean;
  /** Who is being left (kept after `from` is dropped, to remember their side). */
  fromId: string;
  /** The desktop being left. Held only until the new one arrives. */
  from: { accountId: string; windows: AppWindow[] } | null;
}

/** Dark border around the desktop while it is moved back. */
export const SWITCH_BORDER_PX = 16;
/** Once the passkey is accepted the desktop moves back a further 12px before the new one comes in. */
export const SWITCH_CONFIRM_BORDER_PX = SWITCH_BORDER_PX + 12;

/** Keeps the moved-back desktop exactly SWITCH_BORDER_PX from every screen edge. */
export function useSwitchBorder() {
  useEffect(() => {
    const update = () => {
      const { innerWidth: w, innerHeight: h } = window;
      const root = document.documentElement.style;
      root.setProperty('--switch-sx', String((w - 2 * SWITCH_BORDER_PX) / w));
      root.setProperty('--switch-sy', String((h - 2 * SWITCH_BORDER_PX) / h));
      root.setProperty('--switch-sx2', String((w - 2 * SWITCH_CONFIRM_BORDER_PX) / w));
      root.setProperty('--switch-sy2', String((h - 2 * SWITCH_CONFIRM_BORDER_PX) / h));
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
}

/** Matches the CSS durations. */
export const SWITCH_ARRIVE_MS = 460;

export function useSwitchStage(state: OSState): SwitchStage | null {
  const [stage, setStage] = useState<SwitchStage | null>(null);
  /**
   * The desktops sit side by side: each remembers the side it left by, and comes
   * back in from that side. A new sign-in comes from the right; a signed-in
   * session with no remembered side (locked from the lock screen) from the left.
   */
  const exitedTo = useRef(new Map<string, 'left' | 'right'>());
  const view = state.view;

  let next = stage;
  if (view.kind === 'passkey') {
    const fromDesktop = (view.origin.kind === 'status-bar' || view.origin.kind === 'session') && state.activeId;
    const receding = stage?.phase === 'recede' && stage.toId === view.accountId;
    // Keep going while the previous session is being locked (no one is active for a moment).
    if (!receding) {
      next = fromDesktop
        ? {
            phase: 'recede',
            toId: view.accountId,
            fromId: state.activeId!,
            back: state.keptIds.includes(view.accountId) && (exitedTo.current.get(view.accountId) ?? 'left') === 'left',
            from: { accountId: state.activeId!, windows: state.windows },
          }
        : null;
    }
  } else if (view.kind === 'loading') {
    next = stage?.phase === 'recede' && stage.toId === view.accountId ? { ...stage, phase: 'swap' } : stage?.phase === 'swap' ? stage : null;
  } else if (view.kind === 'desktop') {
    // A short sign-in can skip the loading render: then it is still an arrival.
    if (stage?.phase === 'swap' || (stage?.phase === 'recede' && state.activeId === stage.toId)) next = { ...stage, phase: 'arrive', from: null };
    else if (stage?.phase === 'recede') next = { ...stage, phase: 'return', from: null };
  } else if (stage) {
    next = null;
  }
  // Derived from the previous render (React's "adjust state on prop change" pattern).
  if (next !== stage) setStage(next);

  // The desktop being left goes out on the side opposite to where the new one comes in.
  // (Also on arrive: a quick sign-in can skip the swap render.)
  const switched = next && (next.phase === 'swap' || next.phase === 'arrive') ? next : null;
  useEffect(() => {
    if (!switched) return;
    exitedTo.current.set(switched.fromId, switched.back ? 'right' : 'left');
    exitedTo.current.delete(switched.toId);
  }, [switched]);

  const settling = next?.phase === 'arrive' || next?.phase === 'return';
  useEffect(() => {
    if (!settling) return;
    const t = setTimeout(() => setStage(null), SWITCH_ARRIVE_MS);
    return () => clearTimeout(t);
  }, [settling]);

  return next;
}

/** A blurred, fogged copy of a desktop. Drawn once, then only moved or faded. */
function Veil({ accountId, windows }: { accountId: string; windows?: AppWindow[] }) {
  return (
    <div className="switch-veil" aria-hidden="true" {...{ inert: '' }}>
      <Desktop background accountId={accountId} windows={windows} />
      <Fog />
    </div>
  );
}

/** One desktop in the switch: scaled and rounded. Never interactive. */
function SwitchCard({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={`switch-card ${className}`} aria-hidden="true" {...{ inert: '' }}>
      {children}
    </div>
  );
}

/** What sits behind the focused account while the passkey is requested or the new desktop loads. */
export function SwitchBackdrop({ stage }: { stage: SwitchStage }) {
  const [state] = useOS();
  const { from } = stage;
  if (stage.phase === 'recede' && from) {
    // The sharp desktop, with its blurred copy fading in on top.
    return (
      <SwitchCard className="switch-card--recede">
        <Desktop background accountId={from.accountId} windows={from.windows} />
        <Veil accountId={from.accountId} windows={from.windows} />
      </SwitchCard>
    );
  }
  if (stage.phase === 'swap') {
    return (
      <>
        {from && (
          <SwitchCard className={`switch-card--out${stage.back ? ' is-back' : ''}`}>
            <Veil accountId={from.accountId} windows={from.windows} />
          </SwitchCard>
        )}
        <SwitchCard className={`switch-card--in${stage.back ? ' is-back' : ''}`}>
          <Veil accountId={stage.toId} windows={state.windows} />
        </SwitchCard>
      </>
    );
  }
  return null;
}

/** The signed-in desktop, which scales up into place while the fog lifts. */
export function SwitchHost({ stage, children }: { stage: SwitchStage | null; children: ReactNode }) {
  const [state, os] = useOS();
  const settling = stage && (stage.phase === 'arrive' || stage.phase === 'return') ? stage.phase : null;
  const account = settling === 'arrive' ? os.account(stage!.toId) : undefined;
  return (
    <>
      <div className={`switch-host${settling ? ` switch-host--${settling}` : ''}`}>
        {children}
        {/* The fog: a blurred copy of this desktop that fades out. It is drawn once
            and only faded, which is much cheaper than re-blurring every frame. */}
        {settling && state.activeId && <Veil accountId={state.activeId} />}
      </div>
      {account && (
        <div className="focused-account__content switch-tile--leaving" aria-hidden="true">
          <AccountTile account={account} status={stage!.back ? 'signed-in' : 'none'} />
          <p className="focused-account__status is-shimmer">Signing in</p>
        </div>
      )}
    </>
  );
}
