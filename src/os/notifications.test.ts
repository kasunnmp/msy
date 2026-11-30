import { seedAccounts } from './accounts';
import {
  badgeCount,
  dayGroup,
  formatTimestamp,
  lockScreenPreview,
  redact,
  seedNotifications,
  stackBySource,
  trayLayout,
  type OSNotification,
} from './notifications';

const NOW = new Date(2026, 10, 30, 14, 0).getTime(); // 30 Nov 2026, 14:00
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const n = (over: Partial<OSNotification>): OSNotification => ({
  id: Math.random().toString(36),
  kind: 'message',
  source: 'person:a',
  title: 'Alex Kim',
  body: 'Hello',
  appName: 'Chat',
  createdAt: NOW,
  viewed: false,
  persistent: false,
  ...over,
});

describe('timestamps', () => {
  it.each([
    [20_000, 'Now'],
    [12 * MIN, '12m ago'],
    [2 * HOUR, '2h ago'],
    [16 * HOUR, 'Yesterday'],
    [4 * DAY, '26 Nov'],
  ])('%i ms ago → %s', (ago, label) => {
    expect(formatTimestamp(NOW - ago, NOW)).toBe(label);
  });
});

describe('grouping', () => {
  it('Today, Yesterday, Previous 7 days, then archived', () => {
    expect(dayGroup(NOW - HOUR, NOW)).toBe('Today');
    expect(dayGroup(NOW - 20 * HOUR, NOW)).toBe('Yesterday');
    expect(dayGroup(NOW - 5 * DAY, NOW)).toBe('Previous 7 days');
    expect(dayGroup(NOW - 8 * DAY, NOW)).toBeNull();
  });

  it('pins critical alerts above the groups and stacks the same source', () => {
    const list = [
      n({ id: 'm1', createdAt: NOW - MIN }),
      n({ id: 'm2', createdAt: NOW - 2 * MIN }),
      n({ id: 'c', kind: 'critical', source: 'sec', createdAt: NOW - 20 * HOUR }),
      n({ id: 'y', source: 'person:b', createdAt: NOW - 20 * HOUR }),
    ];
    const { pinned, groups } = trayLayout(list, NOW);
    expect(pinned.map((x) => x.id)).toEqual(['c']);
    expect(groups.map((g) => g.label)).toEqual(['Today', 'Yesterday']);
    expect(groups[0].items[0].items.map((x) => x.id)).toEqual(['m1', 'm2']);
  });

  it('on screen, a source stacks from its 4th notification', () => {
    const three = [1, 2, 3].map((i) => n({ id: `x${i}`, createdAt: NOW - i * MIN }));
    expect(stackBySource(three, 4)).toHaveLength(3);
    expect(stackBySource([...three, n({ id: 'x4', createdAt: NOW - 4 * MIN })], 4)).toHaveLength(1);
  });
});

describe('badge', () => {
  it('counts unviewed standard plus unresolved persistent notifications', () => {
    const list = [n({ viewed: false }), n({ viewed: true }), n({ viewed: true, persistent: true })];
    expect(badgeCount(list)).toBe(2);
  });
});

describe('lock screen redaction', () => {
  it('hides content and media', () => {
    expect(redact(n({ body: 'secret' }))).toMatchObject({ title: 'Alex Kim', body: 'Sent a message' });
    expect(redact(n({ media: { type: 'photo', thumb: 'x', textToo: true } }))!.body).toBe('Sent a message with a photo');
    expect(redact(n({ media: { type: 'document', thumb: 'x', textToo: false } }))!.body).toBe('Sent a document');
    expect(redact(n({ kind: 'info', title: 'Q3 numbers', appName: 'Reports' }))).toMatchObject({ title: 'Reports', body: 'Reports Notification' });
    expect(redact(n({ kind: 'maisey', title: 'Plan', appName: 'Maisey' }))).toMatchObject({ title: 'Maisey' });
    expect(redact(n({ kind: 'critical', appName: 'Security' }))).toMatchObject({ title: 'Critical alert' });
    expect(redact(n({ kind: 'fixing' }))).toBeNull();
  });

  it('stacks and never includes message text', () => {
    const list = [1, 2, 3, 4].map((i) => n({ id: `s${i}`, body: `private ${i}`, createdAt: NOW - i * MIN }));
    const preview = lockScreenPreview(list);
    expect(preview).toHaveLength(1);
    expect(preview[0]).toMatchObject({ body: 'Sent 4 messages', count: 4 });
    expect(JSON.stringify(preview)).not.toContain('private');
  });
});

describe('sample data', () => {
  it('is each person’s own', () => {
    const [daniel, hayden] = seedAccounts(2);
    const a = seedNotifications(daniel, 0).map((x) => x.body).join(' ');
    const b = seedNotifications(hayden, 1).map((x) => x.body).join(' ');
    expect(a).toContain('Daniel');
    expect(b).not.toContain('Daniel');
  });
});
