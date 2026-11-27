import { useEffect, useRef, useState } from 'react';
import { assets } from '../os/assets';
import type { PendingPasskeyRequest, SimulatedPasskeyProvider } from '../os/passkey';
import { fullName } from '../os/types';

/**
 * Prototype stand-in for the native OS passkey dialog ("Alert" in the design).
 * With the WebAuthn provider this is never shown: the browser/OS prompt is.
 */
export function SimulatedPasskeyDialog({ provider }: { provider: SimulatedPasskeyProvider }) {
  const [pending, setPending] = useState<PendingPasskeyRequest | null>(provider.pending);
  const continueRef = useRef<HTMLButtonElement>(null);

  useEffect(() => provider.subscribe(setPending), [provider]);
  useEffect(() => {
    if (pending) continueRef.current?.focus();
  }, [pending]);

  if (!pending) return null;
  const name = fullName(pending.account);

  return (
    <div
      className="passkey-alert"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="passkey-alert-title"
      aria-describedby="passkey-alert-desc"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          pending.cancel();
        }
      }}
    >
      <div className="passkey-alert__body">
        <span className="passkey-alert__icon" aria-hidden="true">
          <img src={assets.icon.key} alt="" />
        </span>
        <p id="passkey-alert-title" className="passkey-alert__title">
          Native OS passkey
          <br />
          dialog will appear
        </p>
        <p id="passkey-alert-desc" className="passkey-alert__desc">
          Use the passkey for {name}
        </p>
      </div>
      <div className="passkey-alert__actions">
        <button ref={continueRef} type="button" className="passkey-alert__btn passkey-alert__btn--primary" onClick={pending.approve}>
          Use passkey
        </button>
        <button type="button" className="passkey-alert__btn" onClick={pending.cancel}>
          Cancel
        </button>
        <button type="button" className="passkey-alert__btn passkey-alert__btn--quiet" onClick={pending.fail}>
          Simulate failure
        </button>
      </div>
      <p className="passkey-alert__note">Prototype: simulated passkey prompt</p>
    </div>
  );
}
