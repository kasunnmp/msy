import { assets } from './assets';
import type { Account, Organisation } from './types';

const logoBase = { src: assets.avatar('f8da4') };

export const organisations = {
  revox: { name: 'Revox', logoLayers: [logoBase, { src: assets.avatar('f8ca1') }] },
  mediTrust: { name: 'MediTrust', logoLayers: [logoBase, { src: assets.avatar('2f56c') }] },
  origin: { name: 'Origin', logoLayers: [logoBase, { src: assets.avatar('4bf8c'), style: 'cover-tall' }] },
} satisfies Record<string, Organisation>;

const base = { src: assets.avatar('8ae1f') };
const minute = 60_000;

/**
 * Accounts saved on this demo device, newest use first. The first account is
 * the one signed in when the prototype starts.
 */
export function seedAccounts(count = 10, now = Date.now()): Account[] {
  const all: Omit<Account, 'lastUsedAt' | 'credentialIds'>[] = [
    { id: 'daniel', firstName: 'Daniel', lastName: 'Ross', organisation: organisations.revox, avatarLayers: [{ src: assets.avatar('72b33') }] },
    { id: 'hayden', firstName: 'Hayden', lastName: 'Clarke', organisation: organisations.revox, avatarLayers: [{ src: assets.avatar('a156c') }] },
    { id: 'melisa', firstName: 'Melisa', lastName: 'Fernando', organisation: organisations.mediTrust, avatarLayers: [base, { src: assets.avatar('5397d') }] },
    { id: 'ethan', firstName: 'Ethan', lastName: 'Brooks', organisation: organisations.mediTrust, avatarLayers: [{ src: assets.avatar('d8211') }] },
    { id: 'shermila', firstName: 'Shermila', lastName: 'Silva', organisation: organisations.mediTrust, avatarLayers: [base, { src: assets.avatar('38800') }] },
    { id: 'benjamin', firstName: 'Benjamin', lastName: 'Cole', organisation: organisations.origin, avatarLayers: [base, { src: assets.avatar('75f92') }] },
    { id: 'liam-c', firstName: 'Liam', lastName: 'Carter', organisation: organisations.mediTrust, avatarLayers: [base] },
    { id: 'liam-n', firstName: 'Liam', lastName: 'Nguyen', organisation: organisations.mediTrust, avatarLayers: [{ src: assets.avatar('b8f19') }] },
    { id: 'noah', firstName: 'Noah', lastName: 'Kim', organisation: organisations.revox, avatarLayers: [{ src: assets.avatar('d8211') }] },
    { id: 'ava', firstName: 'Ava', lastName: 'Patel', organisation: organisations.origin, avatarLayers: [{ src: assets.avatar('b8f19') }] },
  ];
  return all.slice(0, Math.max(1, Math.min(count, all.length))).map((a, i) => ({
    ...a,
    lastUsedAt: now - i * 30 * minute,
    credentialIds: [],
  }));
}

/** Most recently used first. Stable for equal timestamps. */
export function byRecentUse(accounts: Account[]): Account[] {
  return accounts
    .map((a, i) => [a, i] as const)
    .sort(([a, ai], [b, bi]) => b.lastUsedAt - a.lastUsedAt || ai - bi)
    .map(([a]) => a);
}

export const SWITCH_ROW_LIMIT = 4;

/**
 * Tiles for the "SWITCH TO" row: at most 4 including the current account,
 * chosen by most recent use. The current account is always included.
 */
export function switchRowAccounts(accounts: Account[], currentId: string | null): Account[] {
  const sorted = byRecentUse(accounts);
  const current = sorted.find((a) => a.id === currentId);
  const others = sorted.filter((a) => a.id !== currentId);
  const row = current ? [current, ...others] : others;
  return row.slice(0, SWITCH_ROW_LIMIT);
}

/** The lock screen's "SOMEONE ELSE?" row matches the session row: 4 people in view. */
export const LOCK_ROW_LIMIT = SWITCH_ROW_LIMIT - 1;
