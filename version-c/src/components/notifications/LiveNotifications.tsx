import { useCallback, useEffect, useRef, useState } from 'react';
import { useOS } from '../../os/context';
import { isAlert, stackBySource, type OSNotification } from '../../os/notifications';
import { useNow } from '../useNow';
import { NotificationContextMenu, NotificationGroupView, type MenuState } from './NotificationGroup';

/** Standard notifications stay 5–7 seconds; Type D alerts stay until resolved. */
export const LIVE_MS = 6000;
/** Up to 3 from one source show individually; the 4th collapses them into a stack. */
const STACK_THRESHOLD = 4;

/**
 * Notifications sliding in at the top right while the person works. Hidden
 * (not dismissed) while the tray is open, so they never overlap it.
 */
export function LiveNotifications() {
  const [state, os] = useOS();
  const now = useNow(15_000).getTime();
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [hovering, setHovering] = useState(false);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const trayOpen = state.surface === 'notifications';
  const paused = hovering || trayOpen || !!menu;

  const live = state.live.map((id) => state.notifications.find((n) => n.id === id)).filter((n): n is OSNotification => !!n);

  // Auto-dismiss standard notifications (into the tray), paused while hovered or while the tray is open.
  useEffect(() => {
    const map = timers.current;
    if (paused) {
      map.forEach(clearTimeout);
      map.clear();
      return;
    }
    for (const n of live) {
      if (isAlert(n) || map.has(n.id)) continue;
      map.set(
        n.id,
        setTimeout(() => {
          map.delete(n.id);
          os.hideLive(n.id);
        }, LIVE_MS),
      );
    }
    for (const id of [...map.keys()]) {
      if (!live.some((n) => n.id === id)) {
        clearTimeout(map.get(id));
        map.delete(id);
      }
    }
  });
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Keyboard: Ctrl/Cmd+Shift+N focuses the latest notification (or opens the tray).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.shiftKey && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n')) return;
      e.preventDefault();
      const latest = document.querySelector<HTMLElement>('.live-notifications [data-notification-focus]');
      if (latest) latest.focus();
      else if (state.surface !== 'notifications') os.toggleSurface('notifications');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [os, state.surface]);

  const closeMenu = useCallback(() => setMenu(null), []);
  const groups = stackBySource(live, STACK_THRESHOLD);

  return (
    <>
      {/* Screen readers: critical alerts assertively, everything else politely. */}
      <Announcer live={live} />
      {!trayOpen && groups.length > 0 && (
        <section
          className="live-notifications"
          aria-label="New notifications"
          onPointerEnter={() => setHovering(true)}
          onPointerLeave={() => setHovering(false)}
          onFocus={() => setHovering(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setHovering(false);
          }}
        >
          {groups.map((g) => (
            <div key={g.key} className="live-notifications__item">
              <NotificationGroupView group={g} now={now} onMenu={setMenu} onViewMore={() => os.toggleSurface('action-hub')} />
            </div>
          ))}
        </section>
      )}
      {menu && <NotificationContextMenu menu={menu} onClose={closeMenu} />}
    </>
  );
}

function Announcer({ live }: { live: OSNotification[] }) {
  const seen = useRef(new Set<string>());
  const [polite, setPolite] = useState('');
  const [assertive, setAssertive] = useState('');
  useEffect(() => {
    for (const n of live) {
      if (seen.current.has(n.id)) continue;
      seen.current.add(n.id);
      const text = `${n.title}${n.senderFirstName ? `, ${n.senderFirstName}` : ''}: ${n.body}`;
      if (n.kind === 'critical') setAssertive(text);
      else setPolite(text);
    }
  }, [live]);
  return (
    <>
      <div className="visually-hidden" aria-live="polite">
        {polite}
      </div>
      <div className="visually-hidden" aria-live="assertive">
        {assertive}
      </div>
    </>
  );
}
