import { useOS } from '../../os/context';
import { useNow } from '../useNow';
import { LockedNotificationCard } from './NotificationCard';

/**
 * Lock screen: the locked person's notifications, redacted. Sender or app
 * name only, a generic line instead of content, no actions, no dismiss.
 */
export function LockNotifications({ accountId }: { accountId: string }) {
  const [state] = useOS();
  const now = useNow(30_000).getTime();
  const list = (state.lockPreviews[accountId] ?? []).slice(0, 3);
  if (!list.length) return null;
  return (
    <section className="lock-notifications" aria-label="Notifications">
      <div role="list">
        {list.map((r) => (
          <LockedNotificationCard key={r.id} r={r} now={now} />
        ))}
      </div>
    </section>
  );
}
