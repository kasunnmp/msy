import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { findVersion, renderVersion } from '.';

const start = (id: string) => render(<>{renderVersion(findVersion(id)!, { versionId: id, accounts: 4, showUnreadCounts: false, incomingNotifications: false })}</>);

describe.each(['b', 'c'])('version %s as configured', (id) => {
  it('Power screen shows only the three actions', async () => {
    start(id);
    await userEvent.click(screen.getByRole('button', { name: 'Power' }));
    const dialog = screen.getByRole('dialog', { name: 'Session' });
    expect(within(dialog).getAllByRole('button').map((b) => b.textContent)).toEqual(['Lock screen', 'All accounts', 'Log out']);
  });

  it('lock screen shows only the locked person and Switch accounts', async () => {
    start(id);
    await userEvent.click(screen.getByRole('button', { name: 'Power' }));
    await act(async () => userEvent.click(screen.getByRole('button', { name: 'Lock screen' })));
    expect(await screen.findByRole('button', { name: 'Switch accounts' })).toBeInTheDocument();
    expect(screen.queryByText(/someone else/i)).toBeNull();
  });
});

it('Version A keeps both account rows', async () => {
  start('a');
  await userEvent.click(screen.getByRole('button', { name: 'Power' }));
  expect(screen.getByRole('list', { name: /switch to/i })).toBeInTheDocument();
});
