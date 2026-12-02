import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOS } from '../../os/context';
import { canDismiss, type NotificationGroupItem, type OSNotification } from '../../os/notifications';
import { NotificationCard } from './NotificationCard';

/* ---------------- Right-click context menu (Ask Maisey / Dismiss) ---------------- */

export interface MenuState {
  x: number;
  y: number;
  n: OSNotification;
  ids: string[];
}

export function NotificationContextMenu({ menu, onClose }: { menu: MenuState; onClose: () => void }) {
  const [, os] = useOS();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const close = (e: Event) => {
      if (e.type === 'keydown' && (e as KeyboardEvent).key !== 'Escape') return;
      if (e.type === 'pointerdown' && ref.current?.contains(e.target as Node)) return;
      e.stopPropagation();
      onClose();
    };
    document.addEventListener('pointerdown', close, true);
    document.addEventListener('keydown', close, true);
    return () => {
      document.removeEventListener('pointerdown', close, true);
      document.removeEventListener('keydown', close, true);
    };
  }, [onClose]);

  const items = [
    { label: 'Ask Maisey', run: () => os.askMaisey(menu.n.id) },
    ...(canDismiss(menu.n) ? [{ label: 'Dismiss', run: () => os.dismissNotifications(menu.ids) }] : []),
  ];

  return createPortal(
    <div
      ref={ref}
      className="ctx-menu"
      role="menu"
      aria-label={`Notification options for ${menu.n.title}`}
      style={{ left: Math.min(menu.x, window.innerWidth - 175), top: Math.min(menu.y, window.innerHeight - 80) }}
      onKeyDown={(e) => {
        const all = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'));
        const i = all.indexOf(document.activeElement as HTMLElement);
        if (e.key === 'ArrowDown') all[(i + 1) % all.length]?.focus();
        if (e.key === 'ArrowUp') all[(i - 1 + all.length) % all.length]?.focus();
      }}
    >
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          role="menuitem"
          className="ctx-menu__item"
          onClick={() => {
            onClose();
            item.run();
          }}
        >
          {item.label}
        </button>
      ))}
    </div>,
    document.body,
  );
}

/* ---------------- One item or a stack (deck of cards) ---------------- */

const EXPANDED_CAP = 8;

interface GroupProps {
  group: NotificationGroupItem;
  now: number;
  onMenu: (m: MenuState) => void;
  /** Hide the "View N more in Action Hub" overflow link (lock screen etc.). */
  onViewMore?: () => void;
}

export function NotificationGroupView({ group, now, onMenu, onViewMore }: GroupProps) {
  const [, os] = useOS();
  const [expanded, setExpanded] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const items = group.items;
  const ids = items.map((n) => n.id);

  const handlers = (n: OSNotification, menuIds: string[]) => ({
    onOpen: () => os.resolveNotification(n.id),
    onDismiss: () => os.dismissNotifications([n.id]),
    onAction: (label: string) => os.actOnNotification(n.id, label),
    onAskMaisey: () => os.askMaisey(n.id),
    onContextMenu: (e: React.MouseEvent) => onMenu({ x: e.clientX, y: e.clientY, n, ids: menuIds }),
  });

  if (items.length === 1) {
    const n = items[0];
    return <NotificationCard n={n} now={now} {...handlers(n, [n.id])} />;
  }

  if (!expanded) {
    const top = items[0];
    return (
      <NotificationCard
        n={top}
        now={now}
        stackCount={items.length}
        onExpand={() => {
          setExpanded(true);
          requestAnimationFrame(() => wrapRef.current?.querySelector<HTMLElement>('[data-notification-focus]')?.focus());
        }}
        onClearAll={() => os.dismissNotifications(ids)}
        onAskMaisey={() => os.askMaisey(top.id)}
        onContextMenu={(e) => onMenu({ x: e.clientX, y: e.clientY, n: top, ids })}
        focusId={group.key}
      />
    );
  }

  const shown = items.slice(0, EXPANDED_CAP);
  const more = items.length - shown.length;
  return (
    <div className="nstack is-expanded" ref={wrapRef} role="group" aria-label={`${items.length} notifications from ${items[0].title}`}>
      {shown.map((n) => (
        <NotificationCard key={n.id} n={n} now={now} {...handlers(n, [n.id])} />
      ))}
      {more > 0 && onViewMore && (
        <button type="button" className="ntray-btn" onClick={onViewMore}>
          View {more} more in Action Hub
        </button>
      )}
      <button
        type="button"
        className="ntray-btn"
        onClick={() => {
          setExpanded(false);
          requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-notification-focus="${CSS.escape(group.key)}"]`)?.focus());
        }}
      >
        Show less
      </button>
    </div>
  );
}
