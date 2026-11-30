/**
 * Test-session settings, read from the URL so a facilitator can hand a
 * participant a link that opens straight into one version.
 *
 * Hash form (works on hosted previews, which drop query strings):
 *   #c                  Version C, default number of accounts
 *   #b-4-accounts       Version B, 4 saved accounts
 *   #a-1-account        Version A, single-account device
 *   #c-unread           ...with "Show unread counts for other accounts" on
 *   #c-quiet            ...without scripted incoming notifications
 * Query form (local dev): ?version=c&accounts=4&unread=1
 * Earlier ids still work: v1 → a, d → c.
 * No version in the URL opens the version picker.
 */
export interface LaunchConfig {
  versionId: string;
  accounts: number;
  showUnreadCounts: boolean;
  /** Scripted notifications arrive during the session (default on). */
  incomingNotifications: boolean;
}

export const ACCOUNT_OPTIONS = [10, 4, 1] as const;
export const DEFAULT_ACCOUNTS = 10;

const LEGACY_HASHES: Record<string, LaunchConfig> = {
  '#single-account': { versionId: 'a', accounts: 1, showUnreadCounts: false, incomingNotifications: true },
  '#four-accounts': { versionId: 'a', accounts: 4, showUnreadCounts: false, incomingNotifications: true },
};

/** Versions were renamed: Version 1 → A, Version D → C. */
const RENAMED_IDS: Record<string, string> = { v1: 'a', d: 'c' };
const currentId = (id: string) => RENAMED_IDS[id] ?? id;

function clampAccounts(n: number): number {
  return Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), DEFAULT_ACCOUNTS) : DEFAULT_ACCOUNTS;
}

export function parseLaunch(hash: string, search: string): LaunchConfig | null {
  if (LEGACY_HASHES[hash]) return LEGACY_HASHES[hash];
  const m = /^#([a-z]\w*?)(?:-(\d+)-accounts?)?(-unread)?(-quiet)?$/.exec(hash);
  if (m) {
    return {
      versionId: currentId(m[1]),
      accounts: clampAccounts(m[2] ? Number(m[2]) : DEFAULT_ACCOUNTS),
      showUnreadCounts: !!m[3],
      incomingNotifications: !m[4],
    };
  }
  const params = new URLSearchParams(search);
  const version = params.get('version');
  if (version) {
    return {
      versionId: currentId(version),
      accounts: clampAccounts(Number(params.get('accounts') ?? DEFAULT_ACCOUNTS)),
      showUnreadCounts: params.get('unread') === '1',
      incomingNotifications: params.get('incoming') !== '0',
    };
  }
  return null;
}

export function launchHash({ versionId, accounts, showUnreadCounts, incomingNotifications }: LaunchConfig): string {
  let hash = `#${versionId}`;
  if (accounts !== DEFAULT_ACCOUNTS) hash += `-${accounts}-${accounts === 1 ? 'account' : 'accounts'}`;
  if (showUnreadCounts) hash += '-unread';
  if (!incomingNotifications) hash += '-quiet';
  return hash;
}
