import { useEffect, useRef } from 'react';
import { AccountTile } from '../components/AccountTile';
import { Fog, Wallpaper } from '../components/Backdrop';
import { BackIconButton } from '../components/Buttons';
import { useOS } from '../os/context';
import { fullName } from '../os/types';

/**
 * The focused state from Login: one account, centred, over the blurred
 * wallpaper. Used while the passkey prompt is up and, after it succeeds, as
 * the Login loading state for the new user.
 */
export function FocusedAccountScreen() {
  const [state, os] = useOS();
  const view = state.view;
  const contentRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);

  const accountId = view.kind === 'passkey' || view.kind === 'loading' ? view.accountId : null;
  const account = os.account(accountId);
  const failed = view.kind === 'passkey' && view.phase === 'failed';
  const loading = view.kind === 'loading';

  useEffect(() => {
    if (!failed) return;
    const retry = contentRef.current?.querySelector<HTMLButtonElement>('button[data-account-tile]');
    (retry ?? backRef.current)?.focus();
  }, [failed, view.kind === 'passkey' ? view.attempt : 0]);

  if (!account) return null;
  const name = fullName(account);

  let status: string;
  if (loading) status = 'Signing in';
  else if (failed) status = 'Passkey not recognised. Select your picture to try again.';
  else status = 'Requesting Passkey Access';

  return (
    <main className="screen focused-account" aria-label={loading ? `Signing in as ${name}` : `Passkey for ${name}`} aria-busy={!failed}>
      <Wallpaper />
      <Fog />
      <div className="focused-account__content" ref={contentRef}>
        {failed ? (
          <AccountTile
              account={account}
              showOrganisation={false}
              actionLabel={`Try passkey again for ${name}`}
              onSelect={() => os.retryPasskey()}
              shakeKey={view.kind === 'passkey' ? view.attempt : undefined}
            />
        ) : (
          <AccountTile account={account} showOrganisation={false} />
        )}
        <p className={`focused-account__status${failed ? ' is-error' : ' is-shimmer'}`}>{status}</p>
        {view.kind === 'passkey' && <BackIconButton ref={backRef} label="Back" onClick={() => os.cancelPasskey()} />}
      </div>
    </main>
  );
}
