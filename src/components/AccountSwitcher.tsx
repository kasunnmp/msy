import { forwardRef, useEffect, useRef } from 'react';
import { byAddedOrder } from '../os/accounts';
import { assets } from '../os/assets';
import type { OSController, OSState } from '../os/controller';
import { switchToLabel, triggerLabel } from '../os/labels';
import type { Account } from '../os/types';
import { AvatarLayers, SignedInDot, UnreadBadge } from './AccountTile';
import { menuKeyDown, StatusBarPopover } from './Popover';

export const ACCOUNT_MENU_ID = 'account-menu';

/* ---------------- Triggers ---------------- */

interface TriggerProps {
  account: Account;
  open: boolean;
  onClick: () => void;
}

/** Version B: the current person's 28 px avatar, last item in the Status Bar. */
export const AccountAvatarTrigger = forwardRef<HTMLButtonElement, TriggerProps>(function AccountAvatarTrigger({ account, open, onClick }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={`status-icon account-trigger-b${open ? ' is-open' : ''}`}
      aria-label={triggerLabel(account)}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? ACCOUNT_MENU_ID : undefined}
      data-account-trigger="B"
      onClick={onClick}
    >
      <AvatarLayers layers={account.avatarLayers} className="avatar account-trigger-b__avatar" />
    </button>
  );
});

/** Version C (switcher "D"): the current person (avatar, first name, chevron), left end of the Status Bar. */
export const AccountNameTrigger = forwardRef<HTMLButtonElement, TriggerProps>(function AccountNameTrigger({ account, open, onClick }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={`account-trigger-d${open ? ' is-open' : ''}`}
      aria-label={triggerLabel(account)}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? ACCOUNT_MENU_ID : undefined}
      data-account-trigger="D"
      onClick={onClick}
    >
      <AvatarLayers layers={account.avatarLayers} className="avatar account-trigger-d__avatar" />
      <span className="account-trigger-d__name" aria-hidden="true">
        {account.firstName}
      </span>
      <img className="account-trigger-d__chevron" src={assets.icon.caretDown} alt="" aria-hidden="true" width={16} height={16} />
    </button>
  );
});

/* ---------------- Menu / dropdown ---------------- */

interface MenuProps {
  variant: 'B' | 'D';
  state: OSState;
  os: OSController;
  anchorRef: React.RefObject<HTMLButtonElement>;
}

function AccountRow({ account, variant, signedIn, unread, onSelect }: { account: Account; variant: 'B' | 'D'; signedIn: boolean; unread?: number; onSelect: () => void }) {
  const org = account.organisation.name;
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      className="account-row-item"
      aria-label={switchToLabel(account, { signedIn, unread })}
      data-account-control={account.id}
      onClick={onSelect}
    >
      <span className="account-row-item__avatar-wrap">
        <AvatarLayers layers={account.avatarLayers} className="avatar account-row-item__avatar" />
        {signedIn && <SignedInDot />}
      </span>
      <span className="account-row-item__text" aria-hidden="true">
        <span className="account-row-item__name">{account.firstName} {account.lastName}</span>
        <span className="account-row-item__meta">{variant === 'D' && signedIn ? `${org} · Signed in` : org}</span>
      </span>
      {variant === 'B' && signedIn && (
        <span className="account-row-item__status" aria-hidden="true">
          Signed in
        </span>
      )}
      {!!unread && <UnreadBadge count={unread} />}
    </button>
  );
}

export function AccountMenu({ variant, state, os, anchorRef }: MenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const current = os.account(state.activeId)!;
  const others = byAddedOrder(state.accounts).filter((a) => a.id !== current.id);

  // Focus the row we came back to (after a passkey cancel), else the first item.
  useEffect(() => {
    const id = state.focusReturn;
    const target =
      (id && menuRef.current?.querySelector<HTMLElement>(`[data-account-control="${CSS.escape(id)}"]`)) ||
      menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]');
    target?.focus();
    if (id) os.clearFocusReturn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = (returnFocus: boolean) => {
    os.closeSurface();
    if (returnFocus) anchorRef.current?.focus();
  };

  const addLabel = variant === 'B' ? 'Add account' : 'Sign in to another account';

  return (
    <StatusBarPopover
      anchorRef={anchorRef}
      align={variant === 'B' ? 'right' : 'left'}
      width={variant === 'B' ? 340 : 300}
      label="Accounts"
      className={`account-menu account-menu--${variant}`}
      onClose={(reason) => close(reason === 'escape')}
    >
      {variant === 'B' && (
        <div className="account-menu__header">
          <AvatarLayers layers={current.avatarLayers} className="avatar account-menu__header-avatar" />
          <div className="account-menu__header-text">
            <p className="account-menu__header-name">
              {current.firstName} {current.lastName}
            </p>
            <p className="account-menu__header-org">{current.organisation.name}</p>
          </div>
        </div>
      )}
      <div ref={menuRef} id={ACCOUNT_MENU_ID} role="menu" aria-label="Switch account" onKeyDown={(e) => menuKeyDown(e, () => close(false))}>
        {others.length > 0 && (
          <>
            <div role="group" aria-label="Switch to" className="account-menu__group">
              <p className="account-menu__label section-label" aria-hidden="true">
                Switch to
              </p>
              <div className="account-menu__list">
                {others.map((a) => (
                  <AccountRow
                    key={a.id}
                    account={a}
                    variant={variant}
                    signedIn={state.keptIds.includes(a.id)}
                    unread={state.settings.showUnreadCounts ? a.unread || undefined : undefined}
                    onSelect={() => os.selectAccount(a.id, { kind: 'status-bar' })}
                  />
                ))}
              </div>
            </div>
            <div role="separator" className="account-menu__divider" />
          </>
        )}
        {variant === 'B' && others.length === 0 && <div role="separator" className="account-menu__divider" />}
        <button type="button" role="menuitem" tabIndex={-1} className="account-menu__action" onClick={() => os.openAddAccount({ kind: 'status-bar' })}>
          <img src={assets.icon.add} alt="" aria-hidden="true" width={20} height={20} />
          {addLabel}
        </button>
        <button type="button" role="menuitem" tabIndex={-1} className="account-menu__action" onClick={() => void os.manageAccounts()}>
          <img src={assets.icon.allAccounts} alt="" aria-hidden="true" width={20} height={20} className="icon-dark" />
          Manage accounts on this device
        </button>
      </div>
    </StatusBarPopover>
  );
}
