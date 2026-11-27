/**
 * Test-session settings, read from the URL so a facilitator can hand a
 * participant a link that opens straight into one version.
 *
 * Hash form (works on hosted previews, which drop query strings):
 *   #d                  Version D, default number of accounts
 *   #b-4-accounts       Version B, 4 saved accounts
 *   #v1-1-account       Version 1 only, single-account device
 *   #d-unread           ...with "Show unread counts for other accounts" on
 * Query form (local dev): ?version=d&accounts=4&unread=1
 * No version in the URL opens the version picker.
 */
export interface LaunchConfig {
  versionId: string;
  accounts: number;
  showUnreadCounts: boolean;
}

export const ACCOUNT_OPTIONS = [10, 4, 1] as const;
export const DEFAULT_ACCOUNTS = 10;

const LEGACY_HASHES: Record<string, LaunchConfig> = {
  '#single-account': { versionId: 'v1', accounts: 1, showUnreadCounts: false },
  '#four-accounts': { versionId: 'v1', accounts: 4, showUnreadCounts: false },
};

function clampAccounts(n: number): number {
  return Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), DEFAULT_ACCOUNTS) : DEFAULT_ACCOUNTS;
}

export function parseLaunch(hash: string, search: string): LaunchConfig | null {
  if (LEGACY_HASHES[hash]) return LEGACY_HASHES[hash];
  const m = /^#([a-z]\w*?)(?:-(\d+)-accounts?)?(-unread)?$/.exec(hash);
  if (m) return { versionId: m[1], accounts: clampAccounts(m[2] ? Number(m[2]) : DEFAULT_ACCOUNTS), showUnreadCounts: !!m[3] };
  const params = new URLSearchParams(search);
  const version = params.get('version');
  if (version) {
    return {
      versionId: version,
      accounts: clampAccounts(Number(params.get('accounts') ?? DEFAULT_ACCOUNTS)),
      showUnreadCounts: params.get('unread') === '1',
    };
  }
  return null;
}

export function launchHash({ versionId, accounts, showUnreadCounts }: LaunchConfig): string {
  let hash = `#${versionId}`;
  if (accounts !== DEFAULT_ACCOUNTS) hash += `-${accounts}-${accounts === 1 ? 'account' : 'accounts'}`;
  if (showUnreadCounts) hash += '-unread';
  return hash;
}
