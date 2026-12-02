import { assets } from './assets';
import type { Account, AppId } from './types';

/**
 * Maisey OS notifications (ClickUp "Notifications" and "Notification Tray").
 *
 * Type A: message (1-on-1) and group. Type B: info. Type C: maisey.
 * Type D: critical (Level 1, red), warning (Level 2, amber), fixing (Level 3).
 */
export type NotificationKind = 'message' | 'group' | 'info' | 'maisey' | 'critical' | 'warning' | 'fixing';

export type MediaType = 'photo' | 'document' | 'file';

export interface NotificationAction {
  label: string;
  /** The recommended action, drawn as the white (secondary) button. */
  recommended?: boolean;
}

export interface OSNotification {
  id: string;
  kind: NotificationKind;
  /** Stacking key: the sender or app it comes from. */
  source: string;
  /** Bold header: sender, group, subject or alert. */
  title: string;
  /** Group messages: the sender's first name, shown before the body. */
  senderFirstName?: string;
  body: string;
  /** Avatar (Type A) or app icon layers (Type B). */
  avatar?: string;
  groupAvatars?: string[];
  appIcon?: string[];
  /** App name for routing and lock-screen redaction, e.g. "Chat", "Reports". */
  appName: string;
  /** Opened when the notification is clicked. */
  appId?: AppId;
  media?: { type: MediaType; thumb: string; textToo: boolean };
  actions?: NotificationAction[];
  createdAt: number;
  /** Seen in the tray (or on screen). Unviewed standard notifications count on the bell. */
  viewed: boolean;
  /**
   * Keeps its badge until clicked or resolved: critical alerts, @mentions,
   * birthdays / time-sensitive events, action-required prompts.
   */
  persistent: boolean;
}

/* ------------------------------------------------------------------ */
/* Rules                                                               */
/* ------------------------------------------------------------------ */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export const isPinnedCritical = (n: OSNotification) => n.kind === 'critical';
/** Type D: persists on screen until resolved, can't be dismissed. */
export const isAlert = (n: OSNotification) => n.kind === 'critical' || n.kind === 'warning' || n.kind === 'fixing';
export const canDismiss = (n: OSNotification) => !isAlert(n);

/** Bell badge: unviewed standard notifications plus unresolved persistent ones. */
export function badgeCount(list: OSNotification[]): number {
  return list.filter((n) => n.persistent || !n.viewed).length;
}

function startOfDay(t: number) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** "Now", "12m ago", "2h ago", "Yesterday", "24 Oct". */
export function formatTimestamp(createdAt: number, now = Date.now()): string {
  const diff = Math.max(0, now - createdAt);
  if (diff < MIN) return 'Now';
  if (diff < HOUR) return `${Math.floor(diff / MIN)}m ago`;
  const today = startOfDay(now);
  if (createdAt >= today) return `${Math.floor(diff / HOUR)}h ago`;
  if (createdAt >= today - DAY) return 'Yesterday';
  const d = new Date(createdAt);
  return `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
}

export type DayGroup = 'Today' | 'Yesterday' | 'Previous 7 days';

export function dayGroup(createdAt: number, now = Date.now()): DayGroup | null {
  const today = startOfDay(now);
  if (createdAt >= today) return 'Today';
  if (createdAt >= today - DAY) return 'Yesterday';
  if (createdAt >= now - 7 * DAY) return 'Previous 7 days';
  return null; // auto-archived to the Action Hub
}

/** Notifications older than 7 days leave the tray for the Action Hub. */
export function splitExpired(list: OSNotification[], now = Date.now()) {
  const keep: OSNotification[] = [];
  const expired: OSNotification[] = [];
  for (const n of list) (dayGroup(n.createdAt, now) || isPinnedCritical(n) ? keep : expired).push(n);
  return { keep, expired };
}

export interface NotificationGroupItem {
  /** Newest first. One item, or a stack from the same source. */
  items: OSNotification[];
  key: string;
}

/**
 * Stacks notifications from the same source that sit next to each other in
 * time order. `threshold` is how many it takes to form a stack.
 */
export function stackBySource(list: OSNotification[], threshold: number): NotificationGroupItem[] {
  const sorted = [...list].sort((a, b) => b.createdAt - a.createdAt);
  const bySource = new Map<string, OSNotification[]>();
  for (const n of sorted) bySource.set(n.source, [...(bySource.get(n.source) ?? []), n]);
  const out: NotificationGroupItem[] = [];
  const placed = new Set<string>();
  for (const n of sorted) {
    if (placed.has(n.id)) continue;
    const same = bySource.get(n.source)!;
    if (same.length >= threshold && !isAlert(n)) {
      same.forEach((s) => placed.add(s.id));
      out.push({ key: `stack:${n.source}`, items: same });
    } else {
      placed.add(n.id);
      out.push({ key: n.id, items: [n] });
    }
  }
  return out;
}

/** Tray layout: pinned critical alerts, then Today / Yesterday / Previous 7 days. */
export function trayLayout(list: OSNotification[], now = Date.now()) {
  const pinned = list.filter(isPinnedCritical).sort((a, b) => b.createdAt - a.createdAt);
  const groups: { label: DayGroup; items: NotificationGroupItem[] }[] = [];
  for (const label of ['Today', 'Yesterday', 'Previous 7 days'] as DayGroup[]) {
    const inGroup = list.filter((n) => !isPinnedCritical(n) && dayGroup(n.createdAt, now) === label);
    if (inGroup.length) groups.push({ label, items: stackBySource(inGroup, 2) });
  }
  return { pinned, groups };
}

/* ------------------------------------------------------------------ */
/* Lock screen redaction                                               */
/* ------------------------------------------------------------------ */

/** What the lock screen may show: no payload, no actions. */
export interface RedactedNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  avatar?: string;
  appIcon?: string[];
  createdAt: number;
  count: number;
}

const appLabel = (n: OSNotification) => `${n.appName} Notification`;

export function redact(n: OSNotification, count = 1): RedactedNotification | null {
  const base = { id: n.id, kind: n.kind, createdAt: n.createdAt, count };
  switch (n.kind) {
    case 'message':
    case 'group': {
      let body = 'Sent a message';
      if (count > 1) body = `Sent ${count} messages`;
      else if (n.media) body = n.media.textToo ? `Sent a message with a ${n.media.type}` : `Sent a ${n.media.type}`;
      return { ...base, title: n.title, body, avatar: n.avatar, appIcon: n.groupAvatars ? undefined : n.appIcon };
    }
    case 'info':
      return { ...base, title: n.appName, body: appLabel(n), appIcon: n.appIcon };
    case 'maisey':
      return { ...base, title: 'Maisey', body: appLabel(n) };
    case 'critical':
      return { ...base, title: 'Critical alert', body: appLabel(n) };
    case 'warning':
      return { ...base, title: 'Warning', body: appLabel(n) };
    case 'fixing':
      return null; // Level 3 never shows on the lock screen.
  }
}

/** Redacted, stacked list for the lock screen (newest first). */
export function lockScreenPreview(list: OSNotification[]): RedactedNotification[] {
  return stackBySource(list, 4)
    .map((g) => redact(g.items[0], g.items.length))
    .filter((r): r is RedactedNotification => !!r);
}

/* ------------------------------------------------------------------ */
/* Sample data, per person                                             */
/* ------------------------------------------------------------------ */

const people = {
  marcus: { name: 'Marcus Lee', first: 'Marcus', avatar: assets.avatar('a156c') },
  teresa: { name: 'Teresa Molnar', first: 'Teresa', avatar: assets.avatar('2e1c3') },
  john: { name: 'John Barney', first: 'John', avatar: assets.avatar('d8211') },
  priya: { name: 'Priya Shah', first: 'Priya', avatar: assets.avatar('72b33') },
};

const reportIcon = [assets.notif.reportBase, assets.notif.report];
const mailIcon = [assets.dock.app2];
const workspaceIcon = [assets.dock.app1];

let seq = 0;
const nid = (accountId: string) => `${accountId}-n${++seq}`;

/**
 * Each person's own notifications. Content mentions their name and
 * organisation, so one person's notifications are recognisable as theirs.
 */
export function seedNotifications(account: Account, index: number, now = Date.now()): OSNotification[] {
  const org = account.organisation.name;
  const me = account.firstName;
  const today = startOfDay(now);
  const at = (msAgo: number) => now - msAgo;
  const yesterdayAt = (h: number) => today - DAY + h * HOUR;
  const daysAgo = (d: number, h = 11) => today - d * DAY + h * HOUR;
  const viewedOld = true;
  const id = () => nid(account.id);
  const rotate = <T,>(xs: T[]) => xs.map((_, i) => xs[(i + index) % xs.length]);
  const [p1, p2, p3, p4] = rotate([people.marcus, people.teresa, people.john, people.priya]);

  const list: OSNotification[] = [
    // Today
    { id: id(), kind: 'message', source: `person:${p1.name}`, title: p1.name, body: `Good morning ${me}!`, avatar: p1.avatar, appName: 'Chat', appId: 'messages', createdAt: at(3 * MIN), viewed: false, persistent: false },
    { id: id(), kind: 'message', source: `person:${p1.name}`, title: p1.name, body: `Are we still on for the ${org} sync?`, avatar: p1.avatar, appName: 'Chat', appId: 'messages', createdAt: at(4 * MIN), viewed: false, persistent: false },
    { id: id(), kind: 'message', source: `person:${p2.name}`, title: p2.name, body: 'This is the photo from the offsite, attached here', avatar: p2.avatar, appName: 'Chat', appId: 'messages', media: { type: 'photo', thumb: assets.notif.media, textToo: true }, createdAt: at(12 * MIN), viewed: false, persistent: false },
    { id: id(), kind: 'group', source: 'group:design-team', title: `${org} Design Team`, senderFirstName: p4.first, body: 'I just uploaded the new assets for the campaign.', groupAvatars: [p4.avatar, p3.avatar], appName: 'Chat', appId: 'messages', createdAt: at(26 * MIN), viewed: false, persistent: false },
    { id: id(), kind: 'info', source: 'app:reports', title: `${org} Financial Report Ready`, body: 'The Q3 revenue summary has been compiled successfully', appIcon: reportIcon, appName: 'Reports', appId: 'workspace', createdAt: at(2 * HOUR + 5 * MIN), viewed: false, persistent: false },
    { id: id(), kind: 'info', source: 'app:calendar', title: 'Team Standup', body: 'Today at 16:30, Room 4 and online', appIcon: workspaceIcon, appName: 'Calendar', appId: 'workspace', createdAt: at(3 * HOUR), viewed: false, persistent: true },
    { id: id(), kind: 'warning', source: 'system:storage', title: 'Cloud Storage Almost Full', body: `${org}'s shared drive is at 98% capacity. Uploads stop at 100%.`, appName: 'System', appId: 'files', actions: [{ label: 'Manage Files' }, { label: 'Upgrade', recommended: true }], createdAt: at(4 * HOUR), viewed: false, persistent: true },
    // Yesterday
    { id: id(), kind: 'critical', source: 'system:security', title: 'Suspicious Sign-in Attempt', body: `We detected a login to ${me}'s account from an unrecognised Windows device in Melbourne, Australia.`, appName: 'Security', actions: [{ label: 'This was me' }, { label: 'Secure Account', recommended: true }], createdAt: yesterdayAt(21), viewed: false, persistent: true },
    { id: id(), kind: 'maisey', source: 'maisey', title: 'Meeting Notes Summarised', body: `I finished transcribing the ${org} strategy call and extracted 4 key action items for your team.`, appName: 'Maisey', appId: 'workspace', createdAt: yesterdayAt(15), viewed: viewedOld, persistent: false },
    { id: id(), kind: 'message', source: `person:${p3.name}`, title: p3.name, body: '👋 Hi there!', avatar: p3.avatar, appName: 'Chat', appId: 'messages', createdAt: yesterdayAt(11), viewed: viewedOld, persistent: false },
    { id: id(), kind: 'group', source: 'group:general', title: '#general', senderFirstName: p2.first, body: `@${me} can you review the launch brief before Friday?`, groupAvatars: [p2.avatar, p1.avatar], appName: 'Chat', appId: 'messages', createdAt: yesterdayAt(9), viewed: false, persistent: true },
    // Previous 7 days
    { id: id(), kind: 'maisey', source: 'maisey', title: 'Schedule Conflict', body: 'You are marked on leave tomorrow, but have 3 active appointments. Shall I draft messages to reschedule them?', appName: 'Maisey', appId: 'workspace', actions: [{ label: 'Ignore' }, { label: 'Reschedule', recommended: true }], createdAt: daysAgo(2, 16), viewed: viewedOld, persistent: false },
    { id: id(), kind: 'info', source: 'app:mail', title: 'Invoice #2041 paid', body: `${org} received payment for invoice #2041.`, appIcon: mailIcon, appName: 'Mail', appId: 'mail', createdAt: daysAgo(3, 10), viewed: viewedOld, persistent: false },
    { id: id(), kind: 'info', source: 'app:reports', title: 'Weekly Report Available', body: 'Your weekly summary is ready to review.', appIcon: reportIcon, appName: 'Reports', appId: 'workspace', createdAt: daysAgo(4, 9), viewed: viewedOld, persistent: false },
    { id: id(), kind: 'message', source: `person:${p4.name}`, title: p4.name, body: 'Thanks for the update, looks great.', avatar: p4.avatar, appName: 'Chat', appId: 'messages', createdAt: daysAgo(5, 14), viewed: viewedOld, persistent: false },
    { id: id(), kind: 'info', source: 'app:mail', title: 'Contract signed', body: 'The Northwind contract was signed by all parties.', appIcon: mailIcon, appName: 'Mail', appId: 'mail', createdAt: daysAgo(6, 12), viewed: viewedOld, persistent: false },
    // Older than 7 days: archived to the Action Hub when the tray loads.
    { id: id(), kind: 'info', source: 'app:mail', title: 'Welcome to Maisey OS', body: 'Your workspace is ready.', appIcon: mailIcon, appName: 'Mail', appId: 'mail', createdAt: daysAgo(9, 9), viewed: viewedOld, persistent: false },
  ];
  return list;
}

/** Scripted arrivals while a person is on their desktop (for user testing). */
export function demoArrivals(account: Account, index: number): { afterMs: number; make: (now: number) => OSNotification }[] {
  const org = account.organisation.name;
  const [p1, p2] = [people.marcus, people.teresa, people.john, people.priya].slice(index % 4).concat([people.marcus, people.teresa]);
  const id = () => nid(account.id);
  return [
    {
      afterMs: 4000,
      make: (now) => ({ id: id(), kind: 'message', source: `person:${p1.name}`, title: p1.name, body: `Quick one: can you send me the ${org} deck?`, avatar: p1.avatar, appName: 'Chat', appId: 'messages', createdAt: now, viewed: false, persistent: false }),
    },
    {
      afterMs: 11000,
      make: (now) => ({ id: id(), kind: 'maisey', source: 'maisey', title: 'Follow-up Drafted', body: `${p2.first} asked about the timeline. I drafted a reply for you to review.`, appName: 'Maisey', appId: 'messages', actions: [{ label: 'Dismiss' }, { label: 'Review', recommended: true }], createdAt: now, viewed: false, persistent: false }),
    },
  ];
}
