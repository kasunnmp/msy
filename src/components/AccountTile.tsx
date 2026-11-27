import type { Account, AvatarLayer } from '../os/types';
import { fullName } from '../os/types';

export type TileSize = 'lg' | 'sm';

function Layers({ layers, className }: { layers: AvatarLayer[]; className: string }) {
  return (
    <span className={className} aria-hidden="true">
      <span className="avatar__fill" />
      {layers.map((layer, i) => (
        <img key={i} alt="" src={layer.src} className={layer.style === 'cover-tall' ? 'avatar__img avatar__img--tall' : 'avatar__img'} draggable={false} />
      ))}
      <span className="avatar__ring" />
    </span>
  );
}

interface AccountTileProps {
  account: Account;
  size?: TileSize;
  /** Organisation name and logo, as on Login. Hidden in the focused state. */
  showOrganisation?: boolean;
  /** Shows the "Active" badge, announced as current, and is never an action. */
  current?: boolean;
  /** When set, the tile is a real button with this accessible name. */
  actionLabel?: string;
  onSelect?: () => void;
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
  actionLabel,
  onSelect,
  shakeKey,
  className = '',
}: AccountTileProps) {
  const classes = ['account-tile', `account-tile--${size}`, current && 'account-tile--current', className]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <Layers
        key={shakeKey}
        layers={account.avatarLayers}
        className={`account-tile__avatar avatar${shakeKey ? ' is-shaking' : ''}`}
      />
      <span className="account-tile__text" aria-hidden={actionLabel || current ? 'true' : undefined}>
        <span className="account-tile__name">{account.firstName}</span>
        {showOrganisation && <span className="account-tile__org">{account.organisation.name}</span>}
      </span>
      {showOrganisation && <Layers layers={account.organisation.logoLayers} className="account-tile__org-logo avatar" />}
      {current && (
        <span className="account-tile__badge" aria-hidden="true">
          Active
        </span>
      )}
    </>
  );

  if (onSelect && !current) {
    return (
      <button
        type="button"
        className={classes}
        aria-label={actionLabel ?? fullName(account)}
        data-account-tile={account.id}
        onClick={onSelect}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={classes} data-account-tile={account.id} aria-current={current ? 'true' : undefined}>
      {content}
      {current && <span className="visually-hidden">{fullName(account)}, current account</span>}
    </div>
  );
}
