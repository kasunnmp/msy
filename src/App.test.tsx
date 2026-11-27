import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';
import { seedAccounts } from './os/accounts';
import { OSContext } from './os/context';
import { OSController } from './os/controller';
import { SimulatedPasskeyProvider } from './os/passkey';

function renderOS(count = 4) {
  const accounts = seedAccounts(count, 1_000_000);
  const passkey = new SimulatedPasskeyProvider();
  const os = new OSController({ accounts, activeId: 'daniel', passkey, loadingMs: 0 });
  const user = userEvent.setup();
  render(
    <OSContext.Provider value={os}>
      <App passkey={passkey} />
    </OSContext.Provider>,
  );
  return { os, passkey, user };
}

/** Counts clicks on the OS UI (not on the passkey prompt). */
function clickCounter(user: ReturnType<typeof userEvent.setup>) {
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

const usePasskey = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Use passkey' }));
  await waitFor(() => expect(screen.getByRole('main', { name: /desktop/ })).toBeInTheDocument());
};

describe('from the desktop', () => {
  it('reaches another saved account with exactly 2 clicks plus a passkey', async () => {
    const { user, os } = renderOS();
    const c = clickCounter(user);
    await c.click(screen.getByRole('button', { name: 'Power' }));
    await c.click(screen.getByRole('button', { name: 'Switch to Hayden Clarke' }));
    expect(screen.getByText('Requesting Passkey Access')).toBeInTheDocument();
    await usePasskey(user);
    expect(c.count).toBe(2);
    expect(os.getState().activeId).toBe('hayden');
    expect(screen.getByRole('main', { name: "Hayden's desktop" })).toBeInTheDocument();
  });

  it('session screen: renamed action, SWITCH TO row, Active badge, Add account', async () => {
    const { user } = renderOS(6);
    await user.click(screen.getByRole('button', { name: 'Power' }));
    const dialog = screen.getByRole('dialog', { name: 'Session' });
    expect(within(dialog).getByRole('button', { name: 'All accounts' })).toBeInTheDocument();
    expect(within(dialog).queryByText('Switch Account')).toBeNull();
    const list = within(dialog).getByRole('list', { name: /switch to/i });
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    // Current account: announced as current, not a button.
    expect(within(list).getByText('Daniel Ross, current account')).toBeInTheDocument();
    expect(within(list).queryByRole('button', { name: /Daniel/ })).toBeNull();
    expect(within(list).getAllByRole('button')).toHaveLength(3);
    expect(within(dialog).getByRole('button', { name: 'Add account' })).toBeInTheDocument();
  });

  it('tiles are reachable with Tab and activated with Enter or Space', async () => {
    const { user } = renderOS();
    await user.click(screen.getByRole('button', { name: 'Power' }));
    expect(screen.getByRole('button', { name: 'Lock screen' })).toHaveFocus();
    await user.tab(); // All accounts
    await user.tab(); // Log out
    await user.tab(); // first switchable tile (current is skipped)
    expect(screen.getByRole('button', { name: 'Switch to Hayden Clarke' })).toHaveFocus();
    await user.keyboard(' ');
    expect(await screen.findByRole('button', { name: 'Use passkey' })).toBeInTheDocument();
  });

  it('after passkey cancel returns to the session screen with focus on the selected tile', async () => {
    const { user, os } = renderOS();
    await user.click(screen.getByRole('button', { name: 'Power' }));
    await user.click(screen.getByRole('button', { name: 'Switch to Melisa Fernando' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Switch to Melisa Fernando' })).toHaveFocus());
    expect(os.getState().activeId).toBe('daniel');
  });

  it('passkey failure shakes the selected avatar and allows retry', async () => {
    const { user } = renderOS();
    await user.click(screen.getByRole('button', { name: 'Power' }));
    await user.click(screen.getByRole('button', { name: 'Switch to Hayden Clarke' }));
    await user.click(await screen.findByRole('button', { name: 'Simulate failure' }));
    const retry = await screen.findByRole('button', { name: 'Try passkey again for Hayden Clarke' });
    expect(retry.querySelector('.is-shaking')).not.toBeNull();
    expect(retry).toHaveFocus();
    await user.click(retry);
    await usePasskey(user);
  });

  it('single-account device: no SWITCH TO row, Add account kept', async () => {
    const { user } = renderOS(1);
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

describe('from the lock screen', () => {
  it('reaches another saved account with exactly 1 click plus a passkey', async () => {
    const { user, os } = renderOS();
    await act(() => os.lockScreen());
    const c = clickCounter(user);
    await c.click(screen.getByRole('button', { name: 'Sign in as Ethan Brooks' }));
    await usePasskey(user);
    expect(c.count).toBe(1);
    expect(os.getState().activeId).toBe('ethan');
  });

  it('shows SOMEONE ELSE? with small tiles and no Switch Account button', async () => {
    const { os } = renderOS();
    await act(() => os.lockScreen());
    expect(screen.getByRole('button', { name: 'Unlock as Daniel Ross' })).toHaveFocus();
    expect(screen.queryByText(/switch account/i)).toBeNull();
    const list = screen.getByRole('list', { name: /someone else/i });
    const tiles = within(list).getAllByRole('button');
    expect(tiles).toHaveLength(3);
    tiles.forEach((t) => expect(t).toHaveClass('account-tile--sm'));
    expect(screen.getByRole('button', { name: 'Add account' })).toBeInTheDocument();
  });

  it('with many accounts, shows the 3 most recent others and an All accounts button', async () => {
    const { os, user } = renderOS(10);
    await act(() => os.lockScreen());
    const list = screen.getByRole('list', { name: /someone else/i });
    expect(within(list).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Sign in as Hayden Clarke',
      'Sign in as Melisa Fernando',
      'Sign in as Ethan Brooks',
    ]);
    await user.click(screen.getByRole('button', { name: 'All accounts' }));
    expect(screen.getByRole('list', { name: 'Accounts, page 1 of 2' })).toBeInTheDocument();
  });

  it('with up to 4 accounts there is no extra All accounts button', async () => {
    const { os } = renderOS(4);
    await act(() => os.lockScreen());
    expect(screen.queryByRole('button', { name: 'All accounts' })).toBeNull();
  });

  it('single-account device: no SOMEONE ELSE? row', async () => {
    const { os } = renderOS(1);
    await act(() => os.lockScreen());
    expect(screen.getByRole('button', { name: 'Unlock as Daniel Ross' })).toBeInTheDocument();
    expect(screen.queryByText(/someone else/i)).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('while B is active, none of A’s windows are in the DOM', async () => {
    const { user, os } = renderOS();
    act(() => os.openApp('mail'));
    const textarea = screen.getByRole('textbox', { name: 'Mail notes' });
    await user.type(textarea, 'secret plan');
    await act(() => os.lockScreen());
    await user.click(screen.getByRole('button', { name: 'Sign in as Hayden Clarke' }));
    await usePasskey(user);
    expect(document.body.textContent).not.toContain('secret plan');
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('"All accounts" shows the 8-per-page grid with pagination', async () => {
    const { user } = renderOS(10);
    await user.click(screen.getByRole('button', { name: 'Power' }));
    await user.click(screen.getByRole('button', { name: 'All accounts' }));
    const page1 = screen.getByRole('list', { name: 'Accounts, page 1 of 2' });
    expect(within(page1).getAllByRole('button')).toHaveLength(8);
    await user.click(screen.getByRole('button', { name: 'Page 2 of 2' }));
    const page2 = screen.getByRole('list', { name: 'Accounts, page 2 of 2' });
    expect(within(page2).getAllByRole('button')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Back to lock screen' }));
    expect(screen.getByRole('button', { name: 'Unlock as Daniel Ross' })).toBeInTheDocument();
  });
});
