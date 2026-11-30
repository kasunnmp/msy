import { useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { assets } from '../../os/assets';
import { canDismiss, formatTimestamp, type NotificationKind, type OSNotification, type RedactedNotification } from '../../os/notifications';

/* ---------------- Left visual ---------------- */

const ALERT_ICON: Partial<Record<NotificationKind, { src: string; cls: string; label: string }>> = {
  critical: { src: assets.notif.critical, cls: 'ncard-alert--critical', label: 'Critical' },
  warning: { src: assets.notif.warning, cls: 'ncard-alert--warning', label: 'Warning' },
  fixing: { src: assets.notif.loading, cls: 'ncard-alert--fixing', label: 'Fixing' },
};

function LeftVisual({ kind, avatar, groupAvatars, appIcon, counter }: { kind: NotificationKind; avatar?: string; groupAvatars?: string[]; appIcon?: string[]; counter?: number }) {
  let visual: ReactNode;
  const alert = ALERT_ICON[kind];
  if (alert) {
    visual = (
      <span className={`ncard-alert ${alert.cls}`}>
        {/* Colour is never the only signal: each level has its own icon and a text label. */}
        <img src={alert.src} alt="" />
        <span className="visually-hidden">{alert.label}</span>
      </span>
    );
  } else if (kind === 'maisey') {
    visual = <img className="ncard-maisey" src={assets.notif.maisey} alt="" />;
  } else if (groupAvatars?.length) {
    visual = (
      <span className="ncard-group">
        <span className="ncard-group__a avatar">
          <span className="avatar__fill" />
          <img className="avatar__img" src={groupAvatars[0]} alt="" />
          <span className="avatar__ring" />
        </span>
        {groupAvatars[1] && (
          <span className="ncard-group__b avatar">
            <span className="avatar__fill" />
            <img className="avatar__img" src={groupAvatars[1]} alt="" />
            <span className="avatar__ring" />
          </span>
        )}
      </span>
    );
  } else if (avatar) {
    visual = (
      <span className="ncard-avatar avatar">
        <span className="avatar__fill" />
        <img className="avatar__img" src={avatar} alt="" />
        <span className="avatar__ring" />
      </span>
    );
  } else {
    visual = (
      <span className="ncard-app">
        {(appIcon ?? []).map((src, i) => (
          <img key={i} src={src} alt="" />
        ))}
      </span>
    );
  }
  return (
    <span className="ncard__visual" aria-hidden={alert ? undefined : 'true'}>
      {visual}
      {counter && counter > 1 ? (
        <span className="ncard__counter" aria-hidden="true">
          {counter}
        </span>
      ) : null}
    </span>
  );
}

/* ---------------- Card ---------------- */

export interface CardHandlers {
  onOpen?: () => void;
  onDismiss?: () => void;
  onAction?: (label: string) => void;
  onAskMaisey?: () => void;
  onContextMenu?: (e: MouseEvent) => void;
  /** Collapsed stack: click expands; × becomes "Clear all". */
  onExpand?: () => void;
  onClearAll?: () => void;
}

interface Props extends CardHandlers {
  n: OSNotification;
  now: number;
  /** Collapsed stack of this many (shows the counter and one back edge). */
  stackCount?: number;
  /** Card id used to restore focus. */
  focusId?: string;
}

export function NotificationCard({ n, now, stackCount, onOpen, onDismiss, onAction, onAskMaisey, onContextMenu, onExpand, onClearAll, focusId }: Props) {
  const collapsed = !!stackCount && stackCount > 1;
  const dismissable = canDismiss(n);
  const time = formatTimestamp(n.createdAt, now);
  const hasActions = !!n.actions?.length && !collapsed;

  // Swipe right to dismiss.
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const [dx, setDx] = useState(0);
  const swipeEnabled = dismissable && (onDismiss || onClearAll);
  const onPointerDown = (e: PointerEvent) => {
    if (!swipeEnabled || e.button !== 0) return;
    drag.current = { x: e.clientX, moved: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!drag.current) return;
    const d = e.clientX - drag.current.x;
    if (!drag.current.moved && d > 8) {
      drag.current.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    }
    if (drag.current.moved) setDx(Math.max(0, d));
  };
  const onPointerUp = () => {
    const moved = drag.current?.moved;
    drag.current = null;
    if (moved && dx > 100) (collapsed ? onClearAll : onDismiss)?.();
    setDx(0);
  };

  const label = `${n.title}${n.senderFirstName ? `, ${n.senderFirstName}` : ''}: ${n.body}. ${time}${!n.viewed ? ', new' : ''}`;

  return (
    <div
      className={`ncard-wrap${collapsed ? ' is-stacked' : ''}`}
      data-notification={n.id}
      style={dx ? { transform: `translateX(${dx}px)`, opacity: Math.max(0.3, 1 - dx / 300) } : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={(e) => {
        if (dx) e.stopPropagation();
      }}
      onContextMenu={(e) => {
        if (!onContextMenu) return;
        e.preventDefault();
        onContextMenu(e);
      }}
    >
      {/* Hover controls: × (or Clear all) top-left, Ask Maisey top-right. */}
      {collapsed && onClearAll && (
        <button type="button" className="ncard-dismiss ncard-dismiss--stacked" onClick={onClearAll} aria-label={`Clear all ${stackCount} from ${n.title}`}>
          <span>Clear all</span>
        </button>
      )}
      {!collapsed && dismissable && onDismiss && (
        <button type="button" className="ncard-dismiss" onClick={onDismiss} aria-label={`Dismiss ${n.title}`}>
          <img src={assets.icon.dismiss} alt="" width={22} height={22} />
        </button>
      )}
      {onAskMaisey && (
        <button type="button" className="ncard-ask" onClick={onAskMaisey} aria-label={`Ask Maisey about ${n.title}`}>
          <img className="ncard-ask__idle" src={assets.notif.askMaisey} alt="" />
          <img className="ncard-ask__hover" src={assets.notif.askMaiseyHover} alt="" />
          <span className="ncard-ask__tip" role="tooltip">
            Ask Maisey
          </span>
        </button>
      )}

      <div className={`ncard ncard--${n.kind}${hasActions ? ' has-actions' : ''}`}>
        <span className="ncard__glass" aria-hidden="true" />
        <button
          type="button"
          className="ncard__main"
          data-notification-focus={focusId ?? n.id}
          aria-label={collapsed ? `${stackCount} notifications from ${n.title}. Latest: ${n.body}. Expand` : label}
          aria-expanded={collapsed ? false : undefined}
          onClick={collapsed ? onExpand : onOpen}
        >
          <LeftVisual kind={n.kind} avatar={n.avatar} groupAvatars={n.groupAvatars} appIcon={n.appIcon} counter={stackCount} />
          <span className="ncard__body" aria-hidden="true">
            <span className="ncard__header">
              <span className="ncard__title">{n.title}</span>
              <span className="ncard__time">
                {!n.viewed && <img className="ncard__new" src={assets.notif.newDot} alt="" />}
                {time}
              </span>
            </span>
            <span className="ncard__preview">
              <span className="ncard__text">
                {n.senderFirstName && <span className="ncard__sender">{n.senderFirstName}: </span>}
                {n.body}
              </span>
              {n.media && <img className="ncard__media" src={n.media.thumb} alt="" />}
            </span>
          </span>
        </button>
        {hasActions && (
          <div className="ncard__actions">
            {n.actions!.map((a) => (
              <button key={a.label} type="button" className={a.recommended ? 'ncard-btn ncard-btn--recommended' : 'ncard-btn'} onClick={() => onAction?.(a.label)}>
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {collapsed && (
        <div className="ncard-edge" aria-hidden="true">
          <span className="ncard-edge__glass" />
        </div>
      )}
    </div>
  );
}

/* ---------------- Lock screen (redacted, no actions, no dismiss) ---------------- */

export function LockedNotificationCard({ r, now }: { r: RedactedNotification; now: number }) {
  const time = formatTimestamp(r.createdAt, now);
  return (
    <div className={`ncard-wrap${r.count > 1 ? ' is-stacked' : ''}`}>
      <div className={`ncard ncard--${r.kind} ncard--locked`}>
        <span className="ncard__glass" aria-hidden="true" />
        <div className="ncard__main" role="listitem" aria-label={`${r.title}: ${r.body}. ${time}`}>
          <LeftVisual kind={r.kind} avatar={r.avatar} appIcon={r.appIcon} counter={r.count} />
          <span className="ncard__body" aria-hidden="true">
            <span className="ncard__header">
              <span className="ncard__title">{r.title}</span>
              <span className="ncard__time">
                <img className="ncard__new" src={assets.notif.newDot} alt="" />
                {time}
              </span>
            </span>
            <span className="ncard__preview">
              <span className="ncard__text">{r.body}</span>
            </span>
          </span>
        </div>
      </div>
      {r.count > 1 && (
        <div className="ncard-edge" aria-hidden="true">
          <span className="ncard-edge__glass" />
        </div>
      )}
    </div>
  );
}
