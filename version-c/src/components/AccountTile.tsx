import type { Account, AvatarLayer } from '../os/types';
import { activeNowLabel } from '../os/labels';

export type TileSize = 'lg' | 'sm';

export function AvatarLayers({ layers, className, shake }: { layers: AvatarLayer[]; className: string; shake?: boolean }) {
  return (
    <span className={`${className}${shake ? ' is-shaking' : ''}`} aria-hidden="true">
      <span className="avatar__fill" />
      {layers.map((layer, i) => (
        <img key={i} alt="" src={layer.src} className={layer.style === 'cover-tall' ? 'avatar__img avatar__img--tall' : 'avatar__img'} draggable={false} />
      ))}
      <span className="avatar__ring" />
    </span>
  );
}

/** Green dot on an avatar for an account with a kept session. */
export function SignedInDot() {
  return <span className="signed-in-dot" aria-hidden="true" />;
}

export function UnreadBadge({ count }: { count: number }) {
  return (
    <span className="unread-badge" aria-hidden="true">
      {count > 99 ? '99+' : count}
    </span>
  );
}

interface AccountTileProps {
  account: Account;
  size?: TileSize;
  /** Organisation name and logo, as on Login. */
  showOrganisation?: boolean;
  /** Shows the "Active" badge, announced as "active now", and is never an action. */
  current?: boolean;
  /** Account has a kept session. */
  signedIn?: boolean;
  /** Unread count, only passed when the device shows counts for other accounts. */
  unread?: number;
  /** When set (with onSelect), the tile is a real button with this accessible name. */
  actionLabel?: string;
  onSelect?: () => void;
  /**
   * Replaces the organisation logo on the avatar (switch screen): a "Signed in"
   * badge for an account with a kept session, or no badge at all.
   */
  status?: 'signed-in' | 'none';
  /** Re-keyed on every failure so the shake animation replays. */
  shakeKey?: number;
  className?: string;
}

/**
 * The Account tile from Login, in two sizes. The small size is a real size of
 * the component (its own dimensions), not a transform of the large one.
 */
export function AccountTile({
  account,
  size = 'lg',
  showOrganisation = true,
  current = false,
  signedIn = false,
  unread,
  actionLabel,
  onSelect,
  shakeKey,
  status,
  className = '',
}: AccountTileProps) {
  const classes = ['account-tile', `account-tile--${size}`, current && 'account-tile--current', className].filter(Boolean).join(' ');

  const content = (
    <>
      <span className="account-tile__avatar-wrap">
        <AvatarLayers key={shakeKey} layers={account.avatarLayers} className="account-tile__avatar avatar" shake={!!shakeKey} />
        {signedIn && !current && <SignedInDot />}
        {!!unread && !current && <UnreadBadge count={unread} />}
      </span>
      <span className="account-tile__text" aria-hidden={actionLabel || current ? 'true' : undefined}>
        <span className="account-tile__name">{account.firstName}</span>
        {showOrganisation && <span className="account-tile__org">{account.organisation.name}</span>}
      </span>
      {showOrganisation && !status && <AvatarLayers layers={account.organisation.logoLayers} className="account-tile__org-logo avatar" />}
      {status === 'signed-in' && (
        <span className="account-tile__badge account-tile__badge--signed-in" aria-hidden="true">
          <span className="account-tile__badge-dot" />
          Signed in
        </span>
      )}
      {current && (
        <span className="account-tile__badge" aria-hidden="true">
          Active
        </span>
      )}
    </>
  );

  if (onSelect && !current) {
    return (
      <button type="button" className={classes} aria-label={actionLabel} data-account-control={account.id} onClick={onSelect}>
        {content}
      </button>
    );
  }

  return (
    <div className={classes} data-account-control={account.id} aria-current={current ? 'true' : undefined}>
      {content}
      {current && <span className="visually-hidden">{activeNowLabel(account)}</span>}
    </div>
  );
}
