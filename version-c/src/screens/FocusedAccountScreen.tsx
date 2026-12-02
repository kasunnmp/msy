import { useEffect, useRef, type ReactNode } from 'react';
import { AccountTile } from '../components/AccountTile';
import { Fog, Wallpaper } from '../components/Backdrop';
import { BackIconButton } from '../components/Buttons';
import { useOS } from '../os/context';
import { describeAccount } from '../os/labels';
import { Desktop } from './Desktop';

/**
 * The focused state from Login: one account, centred, over the fogged desktop
 * (or the locked person's wallpaper). Used while the passkey prompt is up and,
 * after it succeeds, as the Login loading state for the new person.
 */
export function FocusedAccountScreen({ stage }: { stage?: ReactNode }) {
  const [state, os] = useOS();
  const view = state.view;
  const contentRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);

  const accountId = view.kind === 'passkey' || view.kind === 'loading' ? view.accountId : null;
  const account = os.account(accountId);
  const failed = view.kind === 'passkey' && view.phase === 'failed';
  const loading = view.kind === 'loading';
  const resuming = view.kind === 'passkey' && view.phase === 'resuming';

  useEffect(() => {
    if (!failed) return;
    const retry = contentRef.current?.querySelector<HTMLButtonElement>('button[data-account-control]');
    (retry ?? backRef.current)?.focus();
  }, [failed, view.kind === 'passkey' ? view.attempt : 0]);

  if (!account) return null;
  const description = describeAccount(account);
  // Kept until the switch completes, so this stays steady through passkey and loading.
  const tileStatus = state.keptIds.includes(account.id) ? 'signed-in' : 'none';

  let status: string;
  if (loading || resuming) status = 'Signing in';
  else if (failed) status = 'Passkey not recognised. Select your picture to try again.';
  else status = 'Requesting Passkey Access';

  // Behind the prompt: the current desktop, fogged. While loading: the new person's wallpaper.
  const fogDesktop = view.kind === 'passkey' && state.activeId;
  const wallpaperOwner = loading ? account : os.account(state.lockedId) ?? account;

  return (
    <main className={`screen focused-account${stage ? ' focused-account--stage' : ''}`} aria-label={loading || resuming ? `Signing in as ${description}` : `Passkey for ${description}`} aria-busy={!failed}>
      {/* Same stacking context as the Fog, so its blend and blur apply to it. */}
      {stage ?? (
        <>
          {fogDesktop ? <Desktop background /> : <Wallpaper account={wallpaperOwner} />}
          <Fog />
        </>
      )}
        <div className="focused-account__content" ref={contentRef}>
          {failed ? (
            <AccountTile
              account={account}
              actionLabel={`Try passkey again for ${description}`}
              onSelect={() => os.retryPasskey()}
              shakeKey={view.kind === 'passkey' ? view.attempt : undefined}
              status={tileStatus}
            />
          ) : (
            <AccountTile account={account} status={tileStatus} />
          )}
          <p className={`focused-account__status${failed ? ' is-error' : ' is-shimmer'}`}>{status}</p>
          {view.kind === 'passkey' && !resuming && <BackIconButton ref={backRef} label="Back" onClick={() => os.cancelPasskey()} />}
      </div>
    </main>
  );
}
