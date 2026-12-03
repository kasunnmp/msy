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

const eoc = (name: RegExp) => screen.getByRole('button', { name });
const nav = () => screen.getByRole('navigation', { name: 'Patient cards' });

describe('Patients app', () => {
  it('opens on a canvas: the patient card, linked to each episode of care', () => {
    setup();
    const canvas = screen.getByRole('region', { name: 'Amara Perera canvas' });
    const card = within(canvas).getByRole('article', { name: 'Amara Perera, patient' });
    expect(within(card).getByText('54 years · Female')).toBeInTheDocument();
    expect(within(card).getByText('204 881 7735')).toBeInTheDocument();
    expect(within(card).getByText('Penicillin')).toBeInTheDocument();
    // Highlighted text.
    expect(within(card).getByText('Troponin rising').tagName).toBe('MARK');
    expect(within(card).getByText('2 need you')).toBeInTheDocument();
    expect(within(canvas).getAllByRole('button', { name: /episode of care/ })).toHaveLength(4);
    // One link from the patient to each episode, one from the open episode to each touchpoint.
    expect(canvas.querySelectorAll('.pt-link')).toHaveLength(4 + 3);
  });

  it('opens the first episode that needs someone, with its touchpoints', async () => {
    const { user } = setup();
    const chest = eoc(/^Chest pain admission/);
    expect(chest).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('article', { name: 'Lab result: Troponin (repeat)' })).toBeInTheDocument();
    expect(screen.getAllByRole('article', { name: /^(Lab result|Imaging|Procedure|Appointment|Medication|Message|Phone call):/ })).toHaveLength(3);

    await user.click(eoc(/^Type 2 diabetes/));
    expect(eoc(/^Type 2 diabetes/)).toHaveAttribute('aria-pressed', 'true');
    expect(chest).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('article', { name: 'Lab result: Troponin (repeat)' })).not.toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Lab result: HbA1c' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Medication: Metformin increased' })).toBeInTheDocument();
  });

  it('episodes and touchpoints show status, and quiet episodes step back', () => {
    setup();
    expect(within(eoc(/^Knee replacement/)).getByText('Closed')).toBeInTheDocument();
    expect(within(eoc(/^Knee replacement/)).getByText('All 2 done')).toBeInTheDocument();
    expect(eoc(/^Knee replacement/)).toHaveClass('is-dim');
    expect(eoc(/^Hypertension/)).toHaveClass('is-dim');
    expect(eoc(/^Type 2 diabetes/)).not.toHaveClass('is-dim'); // needs you
    const troponin = screen.getByRole('article', { name: 'Lab result: Troponin (repeat)' });
    expect(within(troponin).getByText('Review')).toBeInTheDocument();
    expect(within(troponin).getByText('38 ng/L').tagName).toBe('MARK');
  });

  it('zoom controls and fit', async () => {
    const { user } = setup();
    const zoom = within(screen.getByRole('group', { name: 'Zoom' }));
    const value = () => zoom.getByRole('button', { name: /^Zoom \d+%/ }).textContent;
    const start = value();
    await user.click(zoom.getByRole('button', { name: 'Zoom in' }));
    expect(value()).not.toBe(start);
    await user.click(zoom.getByRole('button', { name: /Reset to 100%/ }));
    expect(value()).toBe('100%');
    await user.click(zoom.getByRole('button', { name: 'Zoom out' }));
    expect(value()).toBe('83%');
    await user.click(zoom.getByRole('button', { name: 'Fit to screen' }));
    expect(value()).toBe(start);
  });

  it('another patient opens on their own canvas', async () => {
    const { user } = setup();
    await user.click(within(nav()).getByRole('button', { name: /^Ravi Jayasuriya/ }));
    expect(screen.getByRole('region', { name: 'Ravi Jayasuriya canvas' })).toBeInTheDocument();
    expect(eoc(/^COPD exacerbation/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('article', { name: 'Lab result: Blood gas' })).toBeInTheDocument();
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

  it('clicking "Refreshed" refreshes the whole patient', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /^Refreshed 1m ago$/ }));
    expect(screen.getByRole('button', { name: /^Refreshing…$/ })).toBeDisabled();
    await waitFor(() => expect(screen.getByRole('button', { name: /^Refreshed just now$/ })).toBeInTheDocument(), SLOW);
  });

  it('export shows a progress toast, then where the file went; Cancel stops it', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Export' }));
    await user.click(screen.getByRole('menuitem', { name: 'Export as CSV' }));
    expect(screen.getByRole('status')).toHaveTextContent('Generating a CSV…');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('CSV exported to your device'), SLOW);

    await user.click(screen.getByRole('button', { name: 'Export' }));
    await user.click(screen.getByRole('menuitem', { name: 'Export as PDF' }));
    await user.click(within(screen.getByRole('status')).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('status')).toHaveTextContent('Export cancelled');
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
    expect(within(dialog).getByText('Type 2 diabetes')).toBeInTheDocument();
  });

  it('a new patient starts with no episodes of care', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'New patient card' }));
    await user.keyboard('Jordan Lee{Enter}');
    expect(screen.getByRole('heading', { name: 'Jordan Lee', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Jordan Lee, patient' })).toBeInTheDocument();
    expect(screen.getByText('No episodes of care yet')).toBeInTheDocument();
  });

  it('the Care Minion chat opens from the bottom left and answers', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /Cara, Care Minion/ }));
    const chat = screen.getByRole('dialog', { name: 'Care Minion chat' });
    await user.type(within(chat).getByRole('textbox', { name: 'Message Cara' }), 'How is Amara?{Enter}');
    expect(within(chat).getByText('Done')).toBeInTheDocument();
    expect(within(chat).getByText(/Troponin \(repeat\).*HbA1c/)).toBeInTheDocument();
  });

  it('the red light closes the window', async () => {
    const { user, onClose } = setup();
    await user.click(screen.getByRole('button', { name: 'Close Patients' }));
    expect(onClose).toHaveBeenCalled();
  });
});
