import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { AccountTile } from '../components/AccountTile';
import { Fog, Wallpaper } from '../components/Backdrop';
import { AddAccountButton, BackIconButton, TertiaryButton } from '../components/Buttons';
import { LockFooter } from '../components/LockFooter';
import { LockNotifications } from '../components/notifications/LockNotifications';
import { formatDayMonth, formatTime, useNow } from '../components/useNow';
import { byRecentUse, LOCK_ROW_LIMIT } from '../os/accounts';
import { describeAccount, signInAsLabel } from '../os/labels';
import { assets } from '../os/assets';
import { RemoveAccountDialog } from '../components/RemoveAccountDialog';
import type { OSState } from '../os/controller';
import { useOS } from '../os/context';
import type { Account, LockMode } from '../os/types';
import { useInitialFocus } from './useInitialFocus';

export const GRID_PAGE_SIZE = 8;

function Clock() {
  const now = useNow();
  return (
    <div className="lock-clock">
      <p className="lock-clock__date">{formatDayMonth(now)}</p>
      <p className="lock-clock__time">
        <time dateTime={now.toISOString()}>{formatTime(now)}</time>
      </p>
    </div>
  );
}

/** Signed-in and unread status for another account, as shown on Login. */
function statusFor(state: OSState, account: Account) {
  const signedIn = state.keptIds.includes(account.id);
  const unread = state.settings.showUnreadCounts ? account.unread || undefined : undefined;
  return { signedIn, unread, actionLabel: signInAsLabel(account, { signedIn, unread }) };
}

export function LockScreen({ mode, page }: { mode: LockMode; page: number }) {
  const [state] = useOS();
  const locked = state.accounts.find((a) => a.id === state.lockedId);
  // With nobody locked (e.g. after Log out) the account grid is the only state.
  const effectiveMode: LockMode = locked ? mode : 'all';
  // Remember the last mode so "back" from the grid can refocus "Switch accounts".
  const lastMode = useRef(effectiveMode);
  const fromGrid = lastMode.current === 'all' && effectiveMode === 'default';
  useEffect(() => {
    lastMode.current = effectiveMode;
  });

  return (
    <main className="screen lock-screen" aria-label="Lock screen">
      <Wallpaper account={locked} />
      <Fog />
      <Clock />
      {effectiveMode === 'default' && locked ? <DefaultLock locked={locked} fromGrid={fromGrid} /> : <AccountGrid page={page} lockedId={state.lockedId} />}
      {effectiveMode === 'default' && locked && <LockNotifications accountId={locked.id} />}
      <LockFooter />
    </main>
  );
}

/** Default locked state: the locked user, plus "SOMEONE ELSE?" when the device has other accounts. */
function DefaultLock({ locked, fromGrid }: { locked: Account; fromGrid: boolean }) {
  const [state, os] = useOS();
  const lockedRef = useRef<HTMLDivElement>(null);
  const switchRef = useRef<HTMLButtonElement>(null);
  useInitialFocus(fromGrid ? switchRef : lockedRef);
  const switchButtonOnly = state.settings.lockScreenOtherAccounts === 'switch-button';
  const others = byRecentUse(state.accounts).filter((a) => a.id !== locked.id);
  const shown = others.slice(0, LOCK_ROW_LIMIT);
  const origin = { kind: 'lock', mode: 'default' } as const;

  return (
    <>
      <div className="lock-user" ref={lockedRef} tabIndex={-1}>
        <AccountTile
          account={locked}
          showOrganisation={false}
          actionLabel={signInAsLabel(locked)}
          onSelect={() => os.selectAccount(locked.id, origin)}
        />
      </div>

      {switchButtonOnly && others.length > 0 && (
        <div className="lock-switch">
          <TertiaryButton ref={switchRef} onClick={() => os.setLockMode('all')}>
            Switch accounts
          </TertiaryButton>
        </div>
      )}

      {!switchButtonOnly && others.length > 0 && (
        <section className="someone-else" aria-labelledby="someone-else-label">
          <h2 id="someone-else-label" className="section-label">
            Someone else?
          </h2>
          <ul className="account-row account-row--sm" aria-labelledby="someone-else-label">
            {shown.map((account) => (
              <li key={account.id}>
                <AccountTile
                  account={account}
                  size="sm"
                  {...statusFor(state, account)}
                  onSelect={() => os.selectAccount(account.id, origin)}
                />
              </li>
            ))}
          </ul>
          {/* No "Add account" here (review): it stays in the account grid. */}
          {others.length > shown.length && (
            <div className="someone-else__actions">
              <TertiaryButton onClick={() => os.setLockMode('all')}>All accounts</TertiaryButton>
            </div>
          )}
        </section>
      )}
    </>
  );
}

/** Account-selection state: the full Login grid, 8 per page, swipe or drag between pages. */
function AccountGrid({ page, lockedId }: { page: number; lockedId: string | null }) {
  const [state, os] = useOS();
  const fallback = useRef<HTMLDivElement>(null);
  useInitialFocus(fallback);

  const accounts = byRecentUse(state.accounts);
  const pages: Account[][] = [];
  for (let i = 0; i < accounts.length; i += GRID_PAGE_SIZE) pages.push(accounts.slice(i, i + GRID_PAGE_SIZE));
  const pageCount = Math.max(1, pages.length);
  const current = Math.min(page, pageCount - 1);

  const [removing, setRemoving] = useState<Account | null>(null);
  const focusAfterRemove = useRef<string | null>(null);

  // After a removal, focus the tile that took its place, else Add account.
  useEffect(() => {
    const id = focusAfterRemove.current;
    if (!id) return;
    focusAfterRemove.current = null;
    const target =
      fallback.current?.querySelector<HTMLElement>(`button[data-account-control="${CSS.escape(id)}"]`) ??
      Array.from(fallback.current?.querySelectorAll<HTMLElement>('.account-grid__actions button') ?? []).pop();
    target?.focus();
  });

  const confirmRemove = () => {
    if (!removing) return;
    const index = accounts.findIndex((a) => a.id === removing.id);
    const next = accounts[index + 1] ?? accounts[index - 1];
    focusAfterRemove.current = next?.id ?? '__add__';
    os.removeAccount(removing.id);
    setRemoving(null);
  };

  const cancelRemove = () => {
    const id = removing?.id;
    setRemoving(null);
    if (id) requestAnimationFrame(() => fallback.current?.querySelector<HTMLElement>(`[data-remove-account="${CSS.escape(id)}"]`)?.focus());
  };

  const drag = useRef<{ x: number; id: number; moved: boolean } | null>(null);
  const [dragX, setDragX] = useState(0);
  const suppressClick = useRef(false);

  const go = (p: number) => os.setLockPage(Math.max(0, Math.min(pageCount - 1, p)));

  const onPointerDown = (e: PointerEvent) => {
    if (pageCount < 2) return;
    drag.current = { x: e.clientX, id: e.pointerId, moved: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 8) {
      d.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    }
    if (d.moved) setDragX(dx);
  };
  const onPointerEnd = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return;
    suppressClick.current = true;
    const dx = e.clientX - d.x;
    setDragX(0);
    if (dx < -60) go(current + 1);
    else if (dx > 60) go(current - 1);
  };

  const origin = { kind: 'lock', mode: 'all', page: current } as const;

  return (
    <div
      className="account-grid"
      ref={fallback}
      tabIndex={-1}
      aria-label="Choose an account"
    >
      <div
        className="account-grid__viewport"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            suppressClick.current = false;
            e.stopPropagation();
            e.preventDefault();
          }
        }}
      >
        <div
          className={`account-grid__track${dragX ? ' is-dragging' : ''}`}
          style={{ transform: `translateX(calc(${-current * 100}% + ${dragX}px))` }}
        >
          {pages.map((accountsOnPage, i) => (
            <ul
              key={i}
              className="account-grid__page"
              aria-label={`Accounts, page ${i + 1} of ${pageCount}`}
              aria-hidden={i !== current ? 'true' : undefined}
              {...(i !== current ? { inert: '' } : {})}
            >
              {accountsOnPage.map((account) => (
                <li key={account.id} className="account-grid__item">
                  <AccountTile
                    account={account}
                    {...statusFor(state, account)}
                    onSelect={() => os.selectAccount(account.id, origin)}
                  />
                  {/* "Dismiss" from Login: shown on hover or keyboard focus. */}
                  <button
                    type="button"
                    className="account-dismiss"
                    aria-label={`Remove ${describeAccount(account)} from this device`}
                    data-remove-account={account.id}
                    onClick={() => setRemoving(account)}
                  >
                    <img src={assets.icon.dismiss} alt="" width={22} height={22} />
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>

      {pageCount > 1 && (
        <div className="pagination" role="group" aria-label="Pages">
          {pages.map((_, i) => (
            <button
              key={i}
              type="button"
              className={`pagination__dot${i === current ? ' is-current' : ''}`}
              aria-label={`Page ${i + 1} of ${pageCount}`}
              aria-current={i === current ? 'page' : undefined}
              onClick={() => go(i)}
            />
          ))}
        </div>
      )}

      {removing && (
        <RemoveAccountDialog
          account={removing}
          signedIn={state.keptIds.includes(removing.id)}
          onConfirm={confirmRemove}
          onCancel={cancelRemove}
        />
      )}

      <div className="account-grid__actions">
        {lockedId && <BackIconButton label="Back to lock screen" onClick={() => os.setLockMode('default')} />}
        <AddAccountButton onClick={() => os.openAddAccount(origin)} />
      </div>
    </div>
  );
}
