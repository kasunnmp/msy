import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { assets } from '../../os/assets';
import { useOS } from '../../os/context';
import { trayLayout, type NotificationGroupItem } from '../../os/notifications';
import { NotificationContextMenu, NotificationGroupView, type MenuState } from './NotificationGroup';
import { useNow } from '../useNow';

/** Drawer timing (shadcn / vaul curve). Closing is faster than opening. */
export const TRAY_OPEN_MS = 500;
export const TRAY_CLOSE_MS = 280;
const LOAD_MORE_MS = 700;
const LOAD_MORE_STEP = 5;
const CARD_ESTIMATE = 80;

type Row = { type: 'header'; label: string } | { type: 'item'; group: NotificationGroupItem };

/** Mounts the tray while open, and keeps it mounted for the faster closing animation. */
export function NotificationTrayHost() {
  const [state] = useOS();
  const open = state.surface === 'notifications';
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) setMounted(true);
    else if (mounted) {
      const t = setTimeout(() => setMounted(false), TRAY_CLOSE_MS);
      return () => clearTimeout(t);
    }
  }, [open, mounted]);
  return mounted ? <NotificationTray closing={!open} /> : null;
}

function NotificationTray({ closing }: { closing: boolean }) {
  const [state, os] = useOS();
  const now = useNow(30_000).getTime();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [loading, setLoading] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Fill about 85% of the viewport on open; the rest comes with "Load more".
  const [visible, setVisible] = useState(() => Math.max(4, Math.floor((window.innerHeight * 0.85 - 60) / CARD_ESTIMATE)));

  const rows = useMemo<Row[]>(() => {
    const { pinned, groups } = trayLayout(state.notifications, now);
    const out: Row[] = [];
    pinned.forEach((n) => out.push({ type: 'item', group: { key: n.id, items: [n] } }));
    groups.forEach((g) => {
      out.push({ type: 'header', label: g.label });
      g.items.forEach((group) => out.push({ type: 'item', group }));
    });
    return out;
  }, [state.notifications, now]);

  const itemCount = rows.filter((r) => r.type === 'item').length;
  const shownRows: Row[] = [];
  let shownItems = 0;
  for (const r of rows) {
    if (r.type === 'item') {
      if (shownItems >= visible) break;
      shownItems++;
    }
    shownRows.push(r);
  }
  // Drop a trailing header with nothing under it yet.
  while (shownRows.length && shownRows[shownRows.length - 1].type === 'header') shownRows.pop();
  const hasMore = shownItems < itemCount;

  useEffect(() => {
    // Focus the first notification (or the tray) when it opens.
    const first = bodyRef.current?.querySelector<HTMLElement>('[data-notification-focus]');
    // preventScroll: the tray is still sliding in; scrolling would shift the whole desktop.
    (first ?? bodyRef.current)?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!closing) return;
    // Back to the bell, unless focus already moved somewhere else (e.g. another panel).
    const active = document.activeElement;
    if (!active || active === document.body || bodyRef.current?.closest('.ntray-layer')?.contains(active)) {
      document.querySelector<HTMLElement>('[data-bell]')?.focus();
    }
  }, [closing]);

  // Esc closes (unless the right-click menu is open; it handles its own Esc).
  useEffect(() => {
    if (closing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.ctx-menu')) os.closeSurface();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closing, os]);

  const loadMore = () => {
    setLoading(true);
    setTimeout(() => {
      setVisible((v) => v + LOAD_MORE_STEP);
      setLoading(false);
    }, LOAD_MORE_MS);
  };

  const viewAll = () => os.toggleSurface('action-hub');
  const closeMenu = useCallback(() => setMenu(null), []);

  return (
    <div className={`ntray-layer${closing ? ' is-closing' : ''}`}>
      {/* Transparent: the desktop stays as it is. A click outside the tray closes it. */}
      <div className="ntray-outside" aria-hidden="true" onClick={() => os.closeSurface()} />
      {/* The tray's fog: a soft blur fading out to the left. It fades in place; it does not slide. */}
      <div
        className="ntray-fog"
        aria-hidden="true"
        style={{ WebkitMaskImage: `url(${assets.notif.trayMask})`, maskImage: `url(${assets.notif.trayMask})` }}
      />
      <aside id="notification-tray" className="ntray" role="dialog" aria-label="Notifications" aria-modal="false">
        <div
          className={`ntray__body${scrolled ? ' is-scrolled' : ''}`}
          ref={bodyRef}
          tabIndex={-1}
          onScroll={(e) => setScrolled((e.currentTarget as HTMLElement).scrollTop > 0)}
        >
          {itemCount === 0 && <p className="ntray__empty">You're all caught up.</p>}
          {shownRows.map((r) =>
            r.type === 'header' ? (
              <h2 key={`h:${r.label}`} className="ntray__group">
                {r.label}
              </h2>
            ) : (
              <NotificationGroupView key={r.group.key} group={r.group} now={now} onMenu={setMenu} onViewMore={viewAll} />
            ),
          )}
          {loading && (
            <div className="ntray__skeletons" aria-label="Loading more notifications" role="status">
              <span className="nskeleton" />
              <span className="nskeleton" />
            </div>
          )}
          {!loading && itemCount > 0 && (
            <div className="ntray__more">
              {hasMore ? (
                <button type="button" className="ntray-btn" onClick={loadMore}>
                  Load more
                </button>
              ) : (
                <button type="button" className="ntray-btn" onClick={viewAll}>
                  View all in Action Hub
                </button>
              )}
            </div>
          )}
        </div>
        <footer className={`ntray__footer${scrolled ? ' is-scrolled' : ''}`}>
          <p>
            You can control which apps can send notifications, how they appear, and if they play a sound by going to{' '}
            <button type="button" className="ntray__link" onClick={() => os.toggleSurface('quick-settings')}>
              Settings
            </button>
          </p>
        </footer>
      </aside>
      {menu && <NotificationContextMenu menu={menu} onClose={closeMenu} />}
    </div>
  );
}
