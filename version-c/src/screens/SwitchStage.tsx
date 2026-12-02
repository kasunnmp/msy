import { useEffect, useState, type ReactNode } from 'react';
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
 *   swap    Passkey accepted: the current desktop slides out to the left and the
 *           new person's desktop slides in from the right, to the same place.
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
  /** The desktop being left. Held only until the new one arrives. */
  from: { accountId: string; windows: AppWindow[] } | null;
}

/** Matches the CSS durations. */
export const SWITCH_ARRIVE_MS = 650;

export function useSwitchStage(state: OSState): SwitchStage | null {
  const [stage, setStage] = useState<SwitchStage | null>(null);
  const view = state.view;

  let next = stage;
  if (view.kind === 'passkey') {
    const fromDesktop = (view.origin.kind === 'status-bar' || view.origin.kind === 'session') && state.activeId;
    const receding = stage?.phase === 'recede' && stage.toId === view.accountId;
    // Keep going while the previous session is being locked (no one is active for a moment).
    if (!receding) {
      next = fromDesktop ? { phase: 'recede', toId: view.accountId, from: { accountId: state.activeId!, windows: state.windows } } : null;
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

  const settling = next?.phase === 'arrive' || next?.phase === 'return';
  useEffect(() => {
    if (!settling) return;
    const t = setTimeout(() => setStage(null), SWITCH_ARRIVE_MS);
    return () => clearTimeout(t);
  }, [settling]);

  return next;
}

/** One desktop in the switch: scaled, rounded and fogged. Never interactive. */
function SwitchCard({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={`switch-card ${className}`} aria-hidden="true" {...{ inert: '' }}>
      {children}
      <Fog />
    </div>
  );
}

/** What sits behind the focused account while the passkey is requested or the new desktop loads. */
export function SwitchBackdrop({ stage }: { stage: SwitchStage }) {
  const [state] = useOS();
  const { from } = stage;
  if (stage.phase === 'recede' && from) {
    return (
      <SwitchCard className="switch-card--recede">
        <Desktop background accountId={from.accountId} windows={from.windows} />
      </SwitchCard>
    );
  }
  if (stage.phase === 'swap') {
    return (
      <>
        {from && (
          <SwitchCard className="switch-card--out">
            <Desktop background accountId={from.accountId} windows={from.windows} />
          </SwitchCard>
        )}
        <SwitchCard className="switch-card--in">
          <Desktop background accountId={stage.toId} windows={state.windows} />
        </SwitchCard>
      </>
    );
  }
  return null;
}

/** The signed-in desktop, which scales up into place while the fog lifts. */
export function SwitchHost({ stage, children }: { stage: SwitchStage | null; children: ReactNode }) {
  const [, os] = useOS();
  const settling = stage && (stage.phase === 'arrive' || stage.phase === 'return') ? stage.phase : null;
  const account = settling === 'arrive' ? os.account(stage!.toId) : undefined;
  return (
    <>
      <div className={`switch-host${settling ? ` switch-host--${settling}` : ''}`}>
        {children}
        {settling && <Fog />}
      </div>
      {account && (
        <div className="focused-account__content switch-tile--leaving" aria-hidden="true">
          <AccountTile account={account} />
          <p className="focused-account__status is-shimmer">Signing in</p>
        </div>
      )}
    </>
  );
}
