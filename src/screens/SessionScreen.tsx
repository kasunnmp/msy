import { useRef } from 'react';
import { AccountTile } from '../components/AccountTile';
import { Wallpaper } from '../components/Backdrop';
import { AddAccountButton } from '../components/Buttons';
import { switchRowAccounts } from '../os/accounts';
import { assets } from '../os/assets';
import { useOS } from '../os/context';
import { switchToLabel } from '../os/labels';
import { useInitialFocus } from './useInitialFocus';

function ActionButton({ icon, label, onClick, buttonRef }: { icon: string; label: string; onClick: () => void; buttonRef?: React.Ref<HTMLButtonElement> }) {
  return (
    <button ref={buttonRef} type="button" className="session-action" onClick={onClick}>
      <span className="session-action__circle" aria-hidden="true">
        <img src={icon} alt="" width={40} height={40} />
      </span>
      <span className="session-action__label">{label}</span>
    </button>
  );
}

/** Session action screen, opened by the Power icon in the Status Bar. */
export function SessionScreen() {
  const [state, os] = useOS();
  const firstAction = useRef<HTMLButtonElement>(null);
  useInitialFocus(firstAction);

  const row = switchRowAccounts(state.accounts, state.activeId);
  const showAccounts = state.settings.sessionScreenAccounts === 'row';
  const showRow = showAccounts && state.accounts.length > 1;
  const unread = (id: string) => (state.settings.showUnreadCounts && id !== state.activeId ? os.account(id)?.unread || undefined : undefined);

  return (
    <div
      className="screen session-screen"
      role="dialog"
      aria-modal="true"
      aria-label="Session"
      onKeyDown={(e) => {
        if (e.key === 'Escape') os.dismissSessionScreen();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('session-screen__content')) {
          os.dismissSessionScreen();
        }
      }}
    >
      <Wallpaper variant="base" account={os.account(state.activeId)} />
      <div className="session-screen__blur" aria-hidden="true">
        <div className="fog__dodge" />
        <div className="fog__blur" />
      </div>

      <div className="session-screen__content">
        <div className="session-actions" role="group" aria-label="Session actions">
          <ActionButton buttonRef={firstAction} icon={assets.icon.lock} label="Lock screen" onClick={() => void os.lockScreen()} />
          <ActionButton icon={assets.icon.allAccounts} label="All accounts" onClick={() => void os.showAllAccounts()} />
          <ActionButton icon={assets.icon.logout} label="Log out" onClick={() => os.logOut()} />
        </div>

        {showAccounts && (
          <section className="switch-section" aria-labelledby={showRow ? 'switch-to-label' : undefined} aria-label={showRow ? undefined : 'Accounts'}>
            {showRow && (
              <>
                <h2 id="switch-to-label" className="section-label">
                  Switch to
                </h2>
                <ul className="account-row account-row--lg" aria-labelledby="switch-to-label">
                  {row.map((account) => {
                    const current = account.id === state.activeId;
                    return (
                      <li key={account.id}>
                        <AccountTile
                          account={account}
                          current={current}
                          signedIn={state.keptIds.includes(account.id)}
                          unread={unread(account.id)}
                          actionLabel={current ? undefined : switchToLabel(account, { signedIn: state.keptIds.includes(account.id), unread: unread(account.id) })}
                          onSelect={current ? undefined : () => os.selectAccount(account.id, { kind: 'session' })}
                        />
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            <AddAccountButton onClick={() => os.openAddAccount({ kind: 'session' })} />
          </section>
        )}
      </div>
    </div>
  );
}
