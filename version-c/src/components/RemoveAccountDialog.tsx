import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Account } from '../os/types';
import { describeAccount } from '../os/labels';
import { AvatarLayers } from './AccountTile';

interface Props {
  account: Account;
  signedIn: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Confirms removing an account from this device. */
export function RemoveAccountDialog({ account, signedIn, onConfirm, onCancel }: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => cancelRef.current?.focus(), []);

  // Portalled: the account grid is transformed, which would trap a fixed backdrop.
  return createPortal(
    <div className="remove-dialog__backdrop" onPointerDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div
        className="remove-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="remove-dialog-title"
        aria-describedby="remove-dialog-desc"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onCancel();
          }
          // Keep focus inside the two buttons.
          if (e.key === 'Tab') {
            const buttons = Array.from(e.currentTarget.querySelectorAll('button'));
            const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
            const next = e.shiftKey ? (i <= 0 ? buttons.length - 1 : i - 1) : (i + 1) % buttons.length;
            e.preventDefault();
            buttons[next].focus();
          }
        }}
      >
        <AvatarLayers layers={account.avatarLayers} className="avatar remove-dialog__avatar" />
        <h2 id="remove-dialog-title" className="remove-dialog__title">
          Remove {account.firstName} {account.lastName} from this device?
        </h2>
        <p id="remove-dialog-desc" className="remove-dialog__desc">
          {signedIn ? `${account.firstName}'s locked session on this device will be closed. ` : ''}
          The account itself isn't deleted. It can be added back with Add account.
        </p>
        <div className="remove-dialog__actions">
          <button ref={cancelRef} type="button" className="btn-tertiary" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn-danger" onClick={onConfirm} aria-label={`Remove ${describeAccount(account)}`}>
            Remove
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
