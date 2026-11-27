/**
 * Test-session settings, read from the URL so a facilitator can hand a
 * participant a link that opens straight into one version.
 *
 * Hash form (works on hosted previews, which drop query strings):
 *   #v1                 version 1, default number of accounts
 *   #v1-4-accounts      version 1, 4 saved accounts
 *   #v1-1-account       version 1, single-account device
 * Query form (local dev): ?version=v1&accounts=4
 * No version in the URL opens the version picker.
 */
export interface LaunchConfig {
  versionId: string;
  accounts: number;
}

export const ACCOUNT_OPTIONS = [10, 4, 1] as const;
export const DEFAULT_ACCOUNTS = 10;

const LEGACY_HASHES: Record<string, LaunchConfig> = {
  '#single-account': { versionId: 'v1', accounts: 1 },
  '#four-accounts': { versionId: 'v1', accounts: 4 },
};

function clampAccounts(n: number): number {
  return Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), DEFAULT_ACCOUNTS) : DEFAULT_ACCOUNTS;
}

export function parseLaunch(hash: string, search: string): LaunchConfig | null {
  if (LEGACY_HASHES[hash]) return LEGACY_HASHES[hash];
  const m = /^#(v\d+)(?:-(\d+)-accounts?)?$/.exec(hash);
  if (m) return { versionId: m[1], accounts: clampAccounts(m[2] ? Number(m[2]) : DEFAULT_ACCOUNTS) };
  const params = new URLSearchParams(search);
  const version = params.get('version');
  if (version) return { versionId: version, accounts: clampAccounts(Number(params.get('accounts') ?? DEFAULT_ACCOUNTS)) };
  return null;
}

export function launchHash({ versionId, accounts }: LaunchConfig): string {
  if (accounts === DEFAULT_ACCOUNTS) return `#${versionId}`;
  return `#${versionId}-${accounts}-${accounts === 1 ? 'account' : 'accounts'}`;
}
