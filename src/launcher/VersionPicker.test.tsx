import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VersionPicker } from './VersionPicker';

describe('version picker', () => {
  it('defaults to Version 1 and starts it', async () => {
    const onStart = vi.fn();
    render(<VersionPicker onStart={onStart} />);
    expect(screen.getByRole('radio', { name: /Version 1/ })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Start Version 1' }));
    expect(onStart).toHaveBeenCalledWith('#v1');
  });

  it('includes the device setup in the link', async () => {
    const onStart = vi.fn();
    render(<VersionPicker onStart={onStart} />);
    await userEvent.click(screen.getByRole('radio', { name: /single-account/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Start Version 1' }));
    expect(onStart).toHaveBeenCalledWith('#v1-1-account');
  });
});
