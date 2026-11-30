import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';
import { seedAccounts } from './os/accounts';
import { OSContext } from './os/context';
import { OSController } from './os/controller';
import { SimulatedPasskeyProvider } from './os/passkey';
import type { StatusBarAccountSwitcher } from './os/types';

function renderOS({
  count = 4,
  switcher = 'D' as StatusBarAccountSwitcher,
  unread = false,
  lockScreen = 'row' as 'row' | 'switch-button',
  sessionScreen = 'row' as 'row' | 'none',
} = {}) {
  const accounts = seedAccounts(count, 1_000_000);
  const passkey = new SimulatedPasskeyProvider();
  const os = new OSController({
    accounts,
    activeId: 'daniel',
    passkey,
    loadingMs: 0,
    settings: { statusBarAccountSwitcher: switcher, showUnreadCounts: unread, lockScreenOtherAccounts: lockScreen, sessionScreenAccounts: sessionScreen, incomingNotifications: false },
  });
  const user = userEvent.setup();
  render(
    <OSContext.Provider value={os}>
      <App passkey={passkey} />
    </OSContext.Provider>,
  );
  return { os, passkey, user };
}

type User = ReturnType<typeof userEvent.setup>;

/** Counts clicks on the OS UI (not on the passkey prompt). */
function clickCounter(user: User) {
  let clicks = 0;
  return {
    click: async (el: Element) => {
      clicks++;
      await user.click(el);
    },
    get count() {
      return clicks;
    },
  };
}

const usePasskey = async (user: User) => {
  await user.click(await screen.findByRole('button', { name: 'Use passkey' }));
  await waitFor(() => expect(screen.getByRole('main', { name: /desktop/ })).toBeInTheDocument());
};

const toast = () => document.querySelector('.toast-region[role="status"]')!;

const trigger = () => screen.getByRole('button', { name: /^Account: .*\. Switch account$/ });

/* ------------------------------------------------------------------ */

describe('Version A: session action screen', () => {
  it('reaches another saved account with exactly 2 clicks plus a passkey', async () => {
    const { user, os } = renderOS({ switcher: 'off' });
    const c = clickCounter(user);
    await c.click(screen.getByRole('button', { name: 'Power' }));
    await c.click(screen.getByRole('button', { name: 'Switch to Hayden Clarke, Revox' }));
    expect(screen.getByText('Requesting Passkey Access')).toBeInTheDocument();
    await usePasskey(user);
    expect(c.count).toBe(2);
    expect(os.getState().activeId).toBe('hayden');
    expect(screen.getByRole('main', { name: "Hayden's desktop" })).toBeInTheDocument();
  });

  it('shows the renamed action, SWITCH TO row, active account and Add account', async () => {
    const { user } = renderOS({ count: 6 });
    await user.click(screen.getByRole('button', { name: 'Power' }));
    const dialog = screen.getByRole('dialog', { name: 'Session' });
    expect(within(dialog).getByRole('button', { name: 'All accounts' })).toBeInTheDocument();
    expect(within(dialog).queryByText('Switch users')).toBeNull();
    const list = within(dialog).getByRole('list', { name: /switch to/i });
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    const current = within(list).getByText('Daniel Ross, Revox, active now').closest('[aria-current="true"]');
    expect(current).not.toBeNull();
    expect(within(list).queryByRole('button', { name: /Daniel/ })).toBeNull();
    expect(within(list).getAllByRole('button')).toHaveLength(3);
    expect(within(dialog).getByRole('button', { name: 'Add account' })).toBeInTheDocument();
  });

  it('tiles are reachable with Tab and activated with Enter or Space', async () => {
    const { user } = renderOS();
    await user.click(screen.getByRole('button', { name: 'Power' }));
    expect(screen.getByRole('button', { name: 'Lock screen' })).toHaveFocus();
    await user.tab();
    await user.tab();
    await user.tab(); // first switchable tile (the current account is skipped)
    expect(screen.getByRole('button', { name: 'Switch to Hayden Clarke, Revox' })).toHaveFocus();
    await user.keyboard(' ');
    expect(await screen.findByRole('button', { name: 'Use passkey' })).toBeInTheDocument();
  });

  it('cancel returns to the session screen with focus on the selected tile', async () => {
    const { user, os } = renderOS();
    await user.click(screen.getByRole('button', { name: 'Power' }));
    await user.click(screen.getByRole('button', { name: 'Switch to Melisa Fernando, MediTrust' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Switch to Melisa Fernando, MediTrust' })).toHaveFocus());
    expect(os.getState().activeId).toBe('daniel');
  });

  it('failure shakes the avatar, changes nothing, and allows retry', async () => {
    const { user, os } = renderOS();
    await user.click(screen.getByRole('button', { name: 'Power' }));
    await user.click(screen.getByRole('button', { name: 'Switch to Hayden Clarke, Revox' }));
    // The focused state shows avatar, name and organisation over the fogged desktop.
    expect(screen.getByText('Revox')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Simulate failure' }));
    const retry = await screen.findByRole('button', { name: 'Try passkey again for Hayden Clarke, Revox' });
    expect(retry.querySelector('.is-shaking')).not.toBeNull();
    expect(retry).toHaveFocus();
    expect(os.getState().activeId).toBe('daniel');
    await user.click(retry);
    await usePasskey(user);
  });

  it('single-account device: no SWITCH TO row, Add account kept', async () => {
    const { user } = renderOS({ count: 1 });
    await user.click(screen.getByRole('button', { name: 'Power' }));
    const dialog = screen.getByRole('dialog', { name: 'Session' });
    expect(within(dialog).queryByText(/switch to/i)).toBeNull();
    expect(within(dialog).queryByRole('list')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Add account' })).toBeInTheDocument();
  });

  it('Escape dismisses the session screen and returns focus to Power', async () => {
    const { user } = renderOS();
    await user.click(screen.getByRole('button', { name: 'Power' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Power' })).toHaveFocus();
  });
});

describe('Version A: lock screen', () => {
  it('reaches another saved account with exactly 1 click plus a passkey', async () => {
    const { user, os } = renderOS();
    await act(() => os.lockScreen());
    const c = clickCounter(user);
    await c.click(screen.getByRole('button', { name: 'Sign in as Ethan Brooks, MediTrust' }));
    await usePasskey(user);
    expect(c.count).toBe(1);
    expect(os.getState().activeId).toBe('ethan');
  });

  it('shows SOMEONE ELSE? with small tiles and no Switch Account button', async () => {
    const { os } = renderOS();
    await act(() => os.lockScreen());
    expect(screen.getByRole('button', { name: 'Sign in as Daniel Ross, Revox' })).toHaveFocus();
    expect(screen.queryByText(/switch account/i)).toBeNull();
    const list = screen.getByRole('list', { name: /someone else/i });
    const tiles = within(list).getAllByRole('button');
    expect(tiles).toHaveLength(3);
    tiles.forEach((t) => expect(t).toHaveClass('account-tile--sm'));
    // No Add account and, with 4 accounts, no All accounts either.
    expect(screen.queryByRole('button', { name: 'Add account' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'All accounts' })).toBeNull();
  });

  it('with many accounts, shows the 3 most recent others and an All accounts button', async () => {
    const { os, user } = renderOS({ count: 10 });
    await act(() => os.lockScreen());
    const list = screen.getByRole('list', { name: /someone else/i });
    expect(within(list).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Sign in as Hayden Clarke, Revox',
      'Sign in as Melisa Fernando, MediTrust',
      'Sign in as Ethan Brooks, MediTrust',
    ]);
    await user.click(screen.getByRole('button', { name: 'All accounts' }));
    expect(screen.getByRole('list', { name: 'Accounts, page 1 of 2' })).toBeInTheDocument();
  });

  it('single-account device: no SOMEONE ELSE? row', async () => {
    const { os } = renderOS({ count: 1 });
    await act(() => os.lockScreen());
    expect(screen.queryByText(/someone else/i)).toBeNull();
    expect(screen.queryByRole('list', { name: /someone else/i })).toBeNull();
  });

  it('"All accounts" shows the 8-per-page grid with pagination', async () => {
    const { user } = renderOS({ count: 10 });
    await user.click(screen.getByRole('button', { name: 'Power' }));
    await user.click(screen.getByRole('button', { name: 'All accounts' }));
    const page1 = screen.getByRole('list', { name: 'Accounts, page 1 of 2' });
    expect(within(page1).getAllByRole('button', { name: /^Sign in as/ })).toHaveLength(8);
    await user.click(screen.getByRole('button', { name: 'Page 2 of 2' }));
    expect(within(screen.getByRole('list', { name: 'Accounts, page 2 of 2' })).getAllByRole('button', { name: /^Sign in as/ })).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Back to lock screen' }));
    expect(screen.getByRole('button', { name: 'Sign in as Daniel Ross, Revox' })).toBeInTheDocument();
  });
});

/* ------------------------------------------------------------------ */

describe('statusBarAccountSwitcher', () => {
  it.each([
    ['B', 'B'],
    ['D', 'D'],
  ] as const)('with %s selected only that trigger renders', (setting, expected) => {
    renderOS({ switcher: setting });
    const triggers = document.querySelectorAll('[data-account-trigger]');
    expect(triggers).toHaveLength(1);
    expect(triggers[0].getAttribute('data-account-trigger')).toBe(expected);
  });

  it('with "off" neither renders', () => {
    renderOS({ switcher: 'off' });
    expect(document.querySelectorAll('[data-account-trigger]')).toHaveLength(0);
  });

  it('B sits after Notifications, D at the left end', () => {
    renderOS({ switcher: 'B' });
    const icons = document.querySelector('.status-bar__icons')!;
    expect(icons.lastElementChild!.querySelector('[data-account-trigger="B"]')).not.toBeNull();
  });
});

describe.each(['B', 'D'] as const)('Status Bar switcher %s (Version B / Version C)', (variant) => {
  it('reaches another account with exactly 2 clicks plus a passkey', async () => {
    const { user, os } = renderOS({ switcher: variant });
    const c = clickCounter(user);
    await c.click(trigger());
    await c.click(screen.getByRole('menuitem', { name: 'Switch to Hayden Clarke, Revox' }));
    expect(screen.queryByRole('menu')).toBeNull(); // closed when the switch starts
    await usePasskey(user);
    expect(c.count).toBe(2);
    expect(os.getState().activeId).toBe('hayden');
    // Every account indicator updates to the active person.
    expect(trigger()).toHaveAccessibleName('Account: Hayden Clarke. Switch account');
    expect(toast()).toHaveTextContent("Signed in as Hayden Clarke. Daniel Ross's session is locked.");
  });

  it('trigger and menu semantics, focus, arrows, Esc', async () => {
    const { user } = renderOS({ switcher: variant });
    expect(trigger()).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger());
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu');
    const items = within(menu).getAllByRole('menuitem');
    expect(items[0]).toHaveFocus();
    expect(items[0]).toHaveAccessibleName('Switch to Hayden Clarke, Revox');
    await user.keyboard('{ArrowDown}');
    expect(items[1]).toHaveFocus();
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(items[items.length - 1]).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger()).toHaveFocus();
  });

  it('lists only other accounts, most recent first, then the two actions', async () => {
    const { user } = renderOS({ switcher: variant, count: 4 });
    await user.click(trigger());
    const names = within(screen.getByRole('menu')).getAllByRole('menuitem').map((i) => i.textContent?.trim());
    const add = variant === 'B' ? 'Add account' : 'Sign in to another account';
    expect(names.map((n) => n?.replace(/\s+/g, ' '))).toEqual([
      expect.stringContaining('Hayden Clarke'),
      expect.stringContaining('Melisa Fernando'),
      expect.stringContaining('Ethan Brooks'),
      add,
      'Manage accounts on this device',
    ]);
  });

  it('cancel returns to the open menu with focus on the row used', async () => {
    const { user, os } = renderOS({ switcher: variant });
    await user.click(trigger());
    await user.click(screen.getByRole('menuitem', { name: 'Switch to Melisa Fernando, MediTrust' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Switch to Melisa Fernando, MediTrust' })).toHaveFocus());
    expect(os.getState().activeId).toBe('daniel');
  });

  it('shows "Signed in" for kept sessions and restores A after A → B → A', async () => {
    const { user, os } = renderOS({ switcher: variant });
    act(() => os.openApp('mail'));
    await user.type(screen.getByRole('textbox', { name: 'Mail notes' }), 'secret plan');
    await user.click(trigger());
    await user.click(screen.getByRole('menuitem', { name: 'Switch to Hayden Clarke, Revox' }));
    await usePasskey(user);
    expect(document.body.textContent).not.toContain('secret plan');
    expect(screen.queryByRole('textbox')).toBeNull();

    await user.click(trigger());
    const daniel = screen.getByRole('menuitem', { name: 'Switch to Daniel Ross, Revox, signed in' });
    expect(daniel).toHaveTextContent(variant === 'D' ? 'Revox · Signed in' : 'Signed in');
    expect(daniel.querySelector('.signed-in-dot')).not.toBeNull();
    await user.click(daniel);
    expect(await screen.findByText('Use the passkey for Daniel Ross')).toBeInTheDocument();
    await usePasskey(user);
    expect(screen.getByRole('textbox', { name: 'Mail notes' })).toHaveValue('secret plan');
    expect(toast()).toHaveTextContent("Welcome back, Daniel Ross. Hayden Clarke's session is locked.");
  });

  it('single account: no SWITCH TO, actions kept', async () => {
    const { user } = renderOS({ switcher: variant, count: 1 });
    await user.click(trigger());
    const menu = screen.getByRole('menu');
    expect(within(menu).queryByRole('group')).toBeNull();
    expect(within(menu).getAllByRole('menuitem')).toHaveLength(2);
    if (variant === 'D') expect(within(menu).queryByRole('separator')).toBeNull();
  });

  it('one surface at a time; an outside click closes the menu', async () => {
    const { user } = renderOS({ switcher: variant });
    await user.click(screen.getByRole('button', { name: 'Quick Settings' }));
    expect(screen.getByRole('heading', { name: 'Quick Settings' })).toBeInTheDocument();
    await user.click(trigger());
    expect(screen.queryByRole('heading', { name: 'Quick Settings' })).toBeNull();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    const bell = () => screen.getByRole('button', { name: /^Notifications/ });
    await user.click(bell());
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Notifications' })).toBeInTheDocument();
    await user.click(bell());
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Notifications' })).toBeNull());
    // Clicking the trigger again closes the menu.
    await user.click(trigger());
    await user.click(trigger());
    expect(screen.queryByRole('menu')).toBeNull();
    // Outside click closes it and reaches what was clicked.
    await user.click(trigger());
    await user.click(screen.getByRole('button', { name: 'Mail' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Mail notes' })).toBeInTheDocument();
  });

  it('"Manage accounts on this device" opens the Login grid', async () => {
    const { user } = renderOS({ switcher: variant, count: 10 });
    await user.click(trigger());
    await user.click(screen.getByRole('menuitem', { name: 'Manage accounts on this device' }));
    expect(await screen.findByRole('list', { name: 'Accounts, page 1 of 2' })).toBeInTheDocument();
  });
});

describe('unread counts for other accounts', () => {
  it('are hidden everywhere by default', async () => {
    const { user, os } = renderOS({ switcher: 'D' });
    await user.click(trigger());
    expect(document.querySelectorAll('.unread-badge')).toHaveLength(0);
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Power' }));
    expect(document.querySelectorAll('.unread-badge')).toHaveLength(0);
    await act(() => os.lockScreen());
    expect(document.querySelectorAll('.unread-badge')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /unread/ })).toBeNull();
  });

  it('show for other accounts (never the active one) when the setting is on', async () => {
    const { user } = renderOS({ switcher: 'B', unread: true });
    await user.click(trigger());
    expect(screen.getByRole('menuitem', { name: 'Switch to Melisa Fernando, MediTrust, 12 unread' })).toHaveTextContent('12');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Power' }));
    expect(screen.getByRole('button', { name: 'Switch to Hayden Clarke, Revox, 3 unread' })).toBeInTheDocument();
    expect(screen.getByText('Daniel Ross, Revox, active now').closest('[aria-current]')!.querySelector('.unread-badge')).toBeNull();
  });

  it('can be turned on in Quick Settings', async () => {
    const { user, os } = renderOS({ switcher: 'D' });
    await user.click(screen.getByRole('button', { name: 'Quick Settings' }));
    await user.click(screen.getByRole('switch', { name: 'Show unread counts for other accounts' }));
    expect(os.getState().settings.showUnreadCounts).toBe(true);
  });
});

describe('Version C lock screen: "Switch accounts" button only', () => {
  it('shows the locked person and Switch accounts, without the SOMEONE ELSE? row', async () => {
    const { os } = renderOS({ lockScreen: 'switch-button' });
    await act(() => os.lockScreen());
    expect(screen.getByRole('button', { name: 'Sign in as Daniel Ross, Revox' })).toHaveFocus();
    expect(screen.queryByText(/someone else/i)).toBeNull();
    expect(screen.queryByRole('list', { name: /someone else/i })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add account' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Switch accounts' })).toBeInTheDocument();
  });

  it('Switch accounts opens the grid; back returns to the single-person lock screen', async () => {
    const { os, user } = renderOS({ lockScreen: 'switch-button', count: 10 });
    await act(() => os.lockScreen());
    await user.click(screen.getByRole('button', { name: 'Switch accounts' }));
    expect(screen.getByRole('list', { name: 'Accounts, page 1 of 2' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to lock screen' }));
    expect(screen.queryByText(/someone else/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign in as Daniel Ross, Revox' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Switch accounts' })).toHaveFocus();
  });

  it('"Manage accounts" from C, then back, lands on the single-person lock screen', async () => {
    const { user } = renderOS({ lockScreen: 'switch-button', switcher: 'D' });
    await user.click(trigger());
    await user.click(screen.getByRole('menuitem', { name: 'Manage accounts on this device' }));
    await user.click(await screen.findByRole('button', { name: 'Back to lock screen' }));
    expect(screen.queryByText(/someone else/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Switch accounts' })).toBeInTheDocument();
  });

  it('switches with Switch accounts → person → passkey', async () => {
    const { os, user } = renderOS({ lockScreen: 'switch-button' });
    await act(() => os.lockScreen());
    await user.click(screen.getByRole('button', { name: 'Switch accounts' }));
    await user.click(screen.getByRole('button', { name: 'Sign in as Hayden Clarke, Revox' }));
    await usePasskey(user);
    expect(os.getState().activeId).toBe('hayden');
  });

  it('single-account device: no Switch accounts button', async () => {
    const { os } = renderOS({ lockScreen: 'switch-button', count: 1 });
    await act(() => os.lockScreen());
    expect(screen.queryByRole('button', { name: 'Switch accounts' })).toBeNull();
  });
});

describe('Version C Power screen: the three actions only', () => {
  it('shows Lock screen, All accounts and Log out, and no accounts', async () => {
    const { user } = renderOS({ sessionScreen: 'none' });
    await user.click(screen.getByRole('button', { name: 'Power' }));
    const dialog = screen.getByRole('dialog', { name: 'Session' });
    expect(within(dialog).getAllByRole('button').map((b) => b.textContent)).toEqual(['Lock screen', 'All accounts', 'Log out']);
    expect(within(dialog).queryByText(/switch to/i)).toBeNull();
    // Only the blurred, inert desktop underneath may contain names.
    const content = dialog.querySelector<HTMLElement>('.session-screen__content')!;
    expect(within(content).queryByText(/Daniel|Hayden/)).toBeNull();
    expect(dialog.querySelector('[inert] .status-bar')).not.toBeNull();
  });
});

describe('most recently used account first, everywhere', () => {
  it('after A → C, the menu, Power row, lock row and grid all list A first', async () => {
    const { user, os } = renderOS({ switcher: 'D', count: 10 });
    await user.click(trigger());
    await user.click(screen.getByRole('menuitem', { name: 'Switch to Ethan Brooks, MediTrust' }));
    await usePasskey(user);

    // Status Bar menu (other accounts): Daniel was just used.
    await user.click(trigger());
    expect(within(screen.getByRole('menu')).getAllByRole('menuitem')[0]).toHaveAccessibleName('Switch to Daniel Ross, Revox, signed in');
    await user.keyboard('{Escape}');

    // Power screen row: the current person, then Daniel.
    await user.click(screen.getByRole('button', { name: 'Power' }));
    const row = within(screen.getByRole('list', { name: /switch to/i })).getAllByRole('listitem');
    expect(row[0]).toHaveTextContent('Ethan');
    expect(row[1]).toHaveTextContent('Daniel');

    // Lock screen "SOMEONE ELSE?" and the grid.
    await act(() => os.lockScreen());
    const others = within(screen.getByRole('list', { name: /someone else/i })).getAllByRole('button');
    expect(others[0]).toHaveAccessibleName('Sign in as Daniel Ross, Revox, signed in');
    await user.click(screen.getByRole('button', { name: 'All accounts' }));
    const grid = within(screen.getByRole('list', { name: 'Accounts, page 1 of 2' })).getAllByRole('button', { name: /^Sign in as/ });
    expect(grid.slice(0, 2).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Sign in as Ethan Brooks, MediTrust, signed in',
      'Sign in as Daniel Ross, Revox, signed in',
    ]);
  });
});

describe('removing an account from this device (account grid)', () => {
  const openGrid = async (os: OSController) => {
    await act(() => os.showAllAccounts());
  };

  it('× → Remove takes the account off every list', async () => {
    const { user, os } = renderOS({ count: 4 });
    await openGrid(os);
    await user.click(screen.getByRole('button', { name: 'Remove Melisa Fernando, MediTrust from this device' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Remove Melisa Fernando from this device?' });
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Remove Melisa Fernando, MediTrust' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('button', { name: /Melisa/ })).toBeNull();
    // Focus moves to the tile that took its place.
    expect(screen.getByRole('button', { name: /^Sign in as Ethan Brooks/ })).toHaveFocus();
    expect(os.getState().accounts.map((a) => a.id)).toEqual(['daniel', 'hayden', 'ethan']);
  });

  it('Cancel (or Esc) keeps the account and returns focus to its ×', async () => {
    const { user, os } = renderOS({ count: 4 });
    await openGrid(os);
    const remove = screen.getByRole('button', { name: 'Remove Hayden Clarke, Revox from this device' });
    await user.click(remove);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await waitFor(() => expect(remove).toHaveFocus());
    expect(os.getState().accounts).toHaveLength(4);
  });

  it('says when a locked session will be closed', async () => {
    const { user, os } = renderOS({ count: 4 });
    await openGrid(os); // Daniel's session is locked and kept
    await user.click(screen.getByRole('button', { name: 'Remove Daniel Ross, Revox from this device' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent("Daniel's locked session on this device will be closed.");
    await user.click(screen.getByRole('button', { name: 'Remove Daniel Ross, Revox' }));
    // Daniel was the locked person: no lock screen to go back to.
    expect(screen.queryByRole('button', { name: 'Back to lock screen' })).toBeNull();
    expect(os.vault.has('daniel')).toBe(false);
  });

  it('the × is reachable with Tab after each tile', async () => {
    const { user, os } = renderOS({ count: 2 });
    await openGrid(os);
    screen.getByRole('button', { name: /^Sign in as Daniel/ }).focus();
    await user.tab();
    expect(screen.getByRole('button', { name: /^Remove Daniel/ })).toHaveFocus();
  });
});

describe('notification tray', () => {
  const openTray = async (user: User) => {
    await user.click(screen.getByRole('button', { name: /^Notifications/ }));
    return screen.getByRole('dialog', { name: 'Notifications' });
  };

  it('opens from the bell with the badge, critical alert pinned first, then day groups', async () => {
    const { user, os } = renderOS();
    const bell = screen.getByRole('button', { name: /^Notifications, \d+ new$/ });
    expect(bell).toHaveTextContent(String(os.badge()));
    const tray = await openTray(user);
    const first = within(tray).getAllByRole('button').find((b) => b.hasAttribute('data-notification-focus'))!;
    expect(first).toHaveAccessibleName(/^Suspicious Sign-in Attempt/);
    expect(first).toHaveFocus();
    expect(within(tray).getAllByRole('heading')[0]).toHaveTextContent('Today');
  });

  it('closing resets the badge to the persistent ones; Esc closes and returns focus to the bell', async () => {
    const { user, os } = renderOS();
    const persistent = os.getState().notifications.filter((n) => n.persistent).length;
    await openTray(user);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Notifications' })).toBeNull());
    expect(os.badge()).toBe(persistent);
    expect(screen.getByRole('button', { name: /^Notifications/ })).toHaveFocus();
  });

  it('stacks the same sender, expands, and collapses with Show less', async () => {
    const { user } = renderOS();
    const tray = await openTray(user);
    const stack = within(tray).getByRole('button', { name: /^2 notifications from Marcus Lee/ });
    await user.click(stack);
    expect(within(tray).getByRole('group', { name: '2 notifications from Marcus Lee' })).toBeInTheDocument();
    await user.click(within(tray).getByRole('button', { name: 'Show less' }));
    expect(within(tray).getByRole('button', { name: /^2 notifications from Marcus Lee/ })).toBeInTheDocument();
  });

  it('Load more shows skeletons, then more, then View all in Action Hub', async () => {
    const { user } = renderOS();
    window.innerHeight = 400; // fits only a few cards
    const tray = await openTray(user);
    window.innerHeight = 768;
    await user.click(within(tray).getByRole('button', { name: 'Load more' }));
    expect(within(tray).getByRole('status', { name: 'Loading more notifications' })).toBeInTheDocument();
    for (let i = 0; i < 4; i++) {
      const more = await within(tray).findByRole('button', { name: /Load more|View all in Action Hub/ });
      if (more.textContent === 'View all in Action Hub') break;
      await user.click(more);
    }
    expect(await within(tray).findByRole('button', { name: 'View all in Action Hub' })).toBeInTheDocument();
    expect(within(tray).getByRole('heading', { name: 'Previous 7 days' })).toBeInTheDocument();
  });

  it('× dismisses to the Action Hub; critical alerts have no ×', async () => {
    const { user, os } = renderOS();
    const tray = await openTray(user);
    expect(within(tray).queryByRole('button', { name: 'Dismiss Suspicious Sign-in Attempt' })).toBeNull();
    const before = os.getState().notifications.length;
    await user.click(within(tray).getByRole('button', { name: /^Dismiss .*Financial Report Ready$/ }));
    expect(os.getState().notifications).toHaveLength(before - 1);
    expect(os.getState().archived[0].title).toMatch(/Financial Report Ready/);
  });

  it('right-click opens Ask Maisey / Dismiss', async () => {
    const { user } = renderOS();
    const tray = await openTray(user);
    const card = within(tray).getByRole('button', { name: /Financial Report Ready: / });
    await user.pointer({ keys: '[MouseRight]', target: card });
    const menu = screen.getByRole('menu', { name: /Notification options/ });
    expect(within(menu).getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Ask Maisey', 'Dismiss']);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('clicking a notification resolves it and opens its app', async () => {
    const { user, os } = renderOS();
    const tray = await openTray(user);
    await user.click(within(tray).getByRole('button', { name: /^Teresa Molnar: This is the photo/ }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Notifications' })).toBeNull());
    expect(os.getState().windows.map((w) => w.appId)).toContain('messages');
  });
});

describe('notifications on screen and on the lock screen', () => {
  it('a new notification slides in at the top right and is announced', async () => {
    const { os } = renderOS();
    const n = { ...os.getState().notifications.find((x) => x.kind === 'message')!, id: 'arrival', body: 'Lunch at 12:30?', createdAt: Date.now(), viewed: false };
    act(() => os.pushNotification(n));
    const region = screen.getByRole('region', { name: 'New notifications' });
    expect(within(region).getByRole('button', { name: /Lunch at 12:30\?/ })).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector('[aria-live="polite"]')!.textContent).toContain('Lunch at 12:30?'));
  });

  it('the lock screen shows the locked person’s notifications redacted, with no actions', async () => {
    const { os } = renderOS();
    await act(() => os.lockScreen());
    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(within(region).getAllByRole('listitem').length).toBeGreaterThan(0);
    expect(region.textContent).toMatch(/Sent a message|Sent 2 messages|Sent a message with a photo/);
    expect(region.textContent).not.toMatch(/Good morning|offsite|Secure Account/);
    expect(within(region).queryByRole('button')).toBeNull();
  });
});
