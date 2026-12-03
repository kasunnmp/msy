import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PatientsApp } from './PatientsApp';

const SLOW = { timeout: 3000 };

function setup() {
  const onClose = vi.fn();
  const user = userEvent.setup();
  render(<PatientsApp dragHandlers={{}} onClose={onClose} />);
  return { user, onClose };
}

const tile = (name: string) => screen.getAllByRole('article', { name })[0];
const nav = () => screen.getByRole('navigation', { name: 'Patient cards' });

describe('Patients app', () => {
  it('opens on the first patient card with its tiles', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Amara Perera', level: 2 })).toBeInTheDocument();
    expect(screen.getAllByRole('article').length).toBeGreaterThanOrEqual(10);
    expect(within(tile('Lab alerts')).getByText('Needs review')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Today' })).toHaveAttribute('aria-selected', 'true');
  });

  it('sidebar: My patients and Shared with me, pinned first, and View all', async () => {
    const { user } = setup();
    const mine = within(screen.getByRole('region', { name: 'My patients' }));
    const names = mine.getAllByRole('button', { name: /^(?!Pin|Unpin|View all)/ }).map((b) => b.textContent);
    expect(names.slice(0, 2).map((n) => n?.trim())).toEqual(['Amara Perera', 'Ravi Jayasuriya']); // pinned
    expect(mine.queryByText('Elijah Brown')).not.toBeInTheDocument();
    await user.click(mine.getByRole('button', { name: 'View all' }));
    expect(mine.getByText('Elijah Brown')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Shared with me' })).toBeInTheDocument();

    await user.click(within(nav()).getByRole('button', { name: /^Grace Holloway/ }));
    expect(screen.getByRole('heading', { name: 'Grace Holloway', level: 2 })).toBeInTheDocument();
    expect(within(nav()).getByRole('button', { name: /^Grace Holloway/ })).toHaveAttribute('aria-current', 'page');
  });

  it('pins and unpins from the sidebar and the header', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Pin Grace Holloway' }));
    expect(screen.getByRole('button', { name: 'Unpin Grace Holloway' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unpin Amara Perera', pressed: true }));
    expect(screen.getByRole('button', { name: 'Pin Amara Perera', pressed: false })).toBeInTheDocument();
  });

  it('clicking "Refreshed" refreshes the whole card', async () => {
    const { user } = setup();
    const label = screen.getByRole('button', { name: /^Refreshed 1m ago$/ });
    await user.click(label);
    expect(screen.getByRole('button', { name: /^Refreshing…$/ })).toBeDisabled();
    expect(tile('Blood pressure')).toHaveAttribute('aria-busy', 'true');
    await waitFor(() => expect(screen.getByRole('button', { name: /^Refreshed just now$/ })).toBeInTheDocument(), SLOW);
    expect(within(tile('Blood pressure')).getByRole('button', { name: /Refreshed just now/ })).toBeInTheDocument();
  });

  it('a tile refreshes on its own from its footer', async () => {
    const { user } = setup();
    await user.click(within(tile('Weight')).getByRole('button', { name: /Refresh Weight/ }));
    expect(within(tile('Weight')).getByText('Refreshing…')).toBeInTheDocument();
    expect(tile('Temperature')).not.toHaveAttribute('aria-busy');
    await waitFor(() => expect(within(tile('Weight')).getByText('Refreshed just now')).toBeInTheDocument(), SLOW);
    expect(within(tile('Temperature')).getByText('Refreshed 1m ago')).toBeInTheDocument();
  });

  it('tile export shows a progress toast, then where the file went; Cancel stops it', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Weight options' }));
    await user.click(screen.getByRole('menuitem', { name: 'Export as CSV' }));
    expect(screen.getByRole('status')).toHaveTextContent('Generating a CSV…');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('CSV exported to your device'), SLOW);

    await user.click(screen.getByRole('button', { name: 'Export' }));
    await user.click(screen.getByRole('menuitem', { name: 'Export as PDF' }));
    await user.click(within(screen.getByRole('status')).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('status')).toHaveTextContent('Export cancelled');
  });

  it('failed, no-data and unconnected tiles say why and cannot be exported', async () => {
    const { user } = setup();
    expect(within(tile('Sleep')).getByText(/Wearable didn’t load/)).toBeInTheDocument();
    expect(within(tile('Sleep')).getByText(/Ward notes loaded/)).toBeInTheDocument();
    expect(within(tile('Steps')).getByText('No data')).toBeInTheDocument();
    expect(within(tile('Fluid balance')).getByText('Not connected to data yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sleep options' }));
    expect(screen.getByRole('menuitem', { name: 'Export as PDF' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('range tabs change the comparison period; the menu offers more ranges', async () => {
    const { user } = setup();
    expect(within(tile('Weight')).getByText(/vs yesterday/)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Week' }));
    expect(within(tile('Weight')).getByText(/vs last week/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'More time ranges' }));
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'This year' }));
    expect(within(tile('Weight')).getByText(/vs last year/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Week' })).toHaveAttribute('aria-selected', 'false');
  });

  it('title menu: rename, auto refresh, duplicate, move to Trash', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Amara Perera menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
    const input = screen.getByRole('textbox', { name: 'Patient card name' });
    await user.clear(input);
    await user.type(input, 'Amara P.{Enter}');
    expect(screen.getByRole('heading', { name: 'Amara P.', level: 2 })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Amara P. menu' }));
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Auto refresh' }));
    expect(screen.getByText('Auto refresh')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Amara P. menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
    expect(screen.getByRole('heading', { name: 'Amara P. (copy)', level: 2 })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Amara P. (copy) menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Move to Trash' }));
    expect(within(nav()).queryByText('Amara P. (copy)')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('moved to Trash');
  });

  it('shared cards cannot be renamed, shared or trashed', async () => {
    const { user } = setup();
    await user.click(within(nav()).getByRole('button', { name: /^Oliver Grant/ }));
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Oliver Grant menu' }));
    expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menuitem', { name: 'Move to Trash' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('avatar stack shows at most 4 people then +N; it opens Share', async () => {
    const { user } = setup();
    const team = screen.getByRole('button', { name: /Care team, 6 people/ });
    expect(within(team).getByText('+2')).toBeInTheDocument();
    await user.click(team);
    const dialog = screen.getByRole('dialog', { name: 'Share Amara Perera' });
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(6);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('Info shows Details, People and Content', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Amara Perera menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Info' }));
    const dialog = screen.getByRole('dialog', { name: 'Amara Perera · Info' });
    expect(within(dialog).getByText('Ward 4B · Bed 12')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('tab', { name: 'Content' }));
    expect(within(dialog).getByText('Medications today')).toBeInTheDocument();
  });

  it('edit mode: duplicate and delete tiles', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Weight options' }));
    await user.click(screen.getByRole('menuitem', { name: 'Duplicate tile' }));
    expect(tile('Weight copy')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Weight copy options' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete tile' }));
    expect(screen.queryByRole('article', { name: 'Weight copy' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Done', pressed: true }));
  });

  it('a new card starts empty and can use the vitals template', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'New patient card' }));
    await user.keyboard('Jordan Lee{Enter}');
    expect(screen.getByRole('heading', { name: 'Jordan Lee', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('This card is empty')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Use vitals template' }));
    expect(tile('Heart rate')).toBeInTheDocument();
  });

  it('the Care Minion chat opens from the bottom left and answers', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /Cara, Care Minion/ }));
    const chat = screen.getByRole('dialog', { name: 'Care Minion chat' });
    await user.type(within(chat).getByRole('textbox', { name: 'Message Cara' }), 'How is Amara?{Enter}');
    expect(within(chat).getByText('Done')).toBeInTheDocument();
  });

  it('the red light closes the window', async () => {
    const { user, onClose } = setup();
    await user.click(screen.getByRole('button', { name: 'Close Patients' }));
    expect(onClose).toHaveBeenCalled();
  });
});
