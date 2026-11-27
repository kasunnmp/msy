import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VersionPicker } from './VersionPicker';

describe('version picker', () => {
  it('defaults to Version C and starts it', async () => {
    const onStart = vi.fn();
    render(<VersionPicker onStart={onStart} />);
    expect(screen.getByRole('radio', { name: /Version C/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Show unread counts for other accounts' })).not.toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Start Version C' }));
    expect(onStart).toHaveBeenCalledWith('#c');
  });

  it('includes version and device setup in the link', async () => {
    const onStart = vi.fn();
    render(<VersionPicker onStart={onStart} />);
    await userEvent.click(screen.getByRole('radio', { name: /Version B/ }));
    await userEvent.click(screen.getByRole('radio', { name: /single-account/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Show unread counts for other accounts' }));
    await userEvent.click(screen.getByRole('button', { name: 'Start Version B' }));
    expect(onStart).toHaveBeenCalledWith('#b-1-account-unread');
  });
});

it('lists versions alphabetically, with C preselected', () => {
  render(<VersionPicker onStart={() => {}} />);
  const radios = screen.getAllByRole('radio', { name: /^Version/ });
  expect(radios.map((r) => r.closest('label')!.querySelector('.version-card__name')!.firstChild!.textContent)).toEqual(['Version A', 'Version B', 'Version C']);
  expect(screen.getByRole('radio', { name: /Version C/ })).toBeChecked();
});
