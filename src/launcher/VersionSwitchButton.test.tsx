import { render, screen } from '@testing-library/react';
import { versions } from '../versions';
import { VersionSwitchButton } from './VersionSwitchButton';

it('shows the current version letter and an accessible name', () => {
  render(<VersionSwitchButton version={versions.find((v) => v.id === 'c')!} />);
  const button = screen.getByRole('button', { name: 'Change test version (now Version C)' });
  expect(button).toHaveTextContent('C');
});
