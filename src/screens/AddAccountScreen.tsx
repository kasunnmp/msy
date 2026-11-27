import { useRef, useEffect } from 'react';
import { Fog, Wallpaper } from '../components/Backdrop';
import { BackIconButton } from '../components/Buttons';
import { useOS } from '../os/context';

/**
 * Placeholder for the existing Login "Add account" flow, which this feature
 * opens unchanged. The real flow is not part of this repository.
 */
export function AddAccountScreen() {
  const [, os] = useOS();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <main className="screen add-account" aria-labelledby="add-account-title">
      <Wallpaper />
      <Fog />
      <div className="add-account__content">
        <h1 id="add-account-title" ref={heading} tabIndex={-1}>
          Add account
        </h1>
        <p>The existing Login “Add account” flow opens here, unchanged.</p>
        <BackIconButton label="Back" onClick={() => os.closeAddAccount()} />
      </div>
    </main>
  );
}
