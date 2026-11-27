import { assets } from './assets';
import type { Account, Organisation } from './types';

const logoBase = { src: assets.avatar('f8da4') };

export const organisations = {
  revox: { name: 'Revox', logoLayers: [logoBase, { src: assets.avatar('f8ca1') }] },
  mediTrust: { name: 'MediTrust', logoLayers: [logoBase, { src: assets.avatar('2f56c') }] },
  origin: { name: 'Origin', logoLayers: [logoBase, { src: assets.avatar('4bf8c'), style: 'cover-tall' }] },
} satisfies Record<string, Organisation>;

const base = { src: assets.avatar('8ae1f') };
const day = 86_400_000;

type Seed = Omit<Account, 'addedAt' | 'lastUsedAt' | 'credentialIds'>;

/** Accounts saved on this demo device, in the order they were added. */
export function seedAccounts(count = 10, now = Date.now()): Account[] {
  const all: Seed[] = [
    { id: 'daniel', firstName: 'Daniel', lastName: 'Ross', organisation: organisations.revox, avatarLayers: [{ src: assets.avatar('72b33') }], unread: 2 },
    { id: 'hayden', firstName: 'Hayden', lastName: 'Clarke', organisation: organisations.revox, avatarLayers: [{ src: assets.avatar('a156c') }], unread: 3, wallpaperFilter: 'hue-rotate(-28deg) saturate(1.15)' },
    { id: 'melisa', firstName: 'Melisa', lastName: 'Fernando', organisation: organisations.mediTrust, avatarLayers: [base, { src: assets.avatar('5397d') }], unread: 12, wallpaperFilter: 'hue-rotate(38deg)' },
    { id: 'ethan', firstName: 'Ethan', lastName: 'Brooks', organisation: organisations.mediTrust, avatarLayers: [{ src: assets.avatar('d8211') }], unread: 1, wallpaperFilter: 'hue-rotate(115deg) saturate(0.9)' },
    { id: 'shermila', firstName: 'Shermila', lastName: 'Silva', organisation: organisations.mediTrust, avatarLayers: [base, { src: assets.avatar('38800') }], unread: 0, wallpaperFilter: 'hue-rotate(-70deg)' },
    { id: 'benjamin', firstName: 'Benjamin', lastName: 'Cole', organisation: organisations.origin, avatarLayers: [base, { src: assets.avatar('75f92') }], unread: 5, wallpaperFilter: 'hue-rotate(170deg)' },
    { id: 'liam-c', firstName: 'Liam', lastName: 'Carter', organisation: organisations.mediTrust, avatarLayers: [base], unread: 0 },
    { id: 'liam-n', firstName: 'Liam', lastName: 'Nguyen', organisation: organisations.mediTrust, avatarLayers: [{ src: assets.avatar('b8f19') }], unread: 7, wallpaperFilter: 'saturate(0.6)' },
    { id: 'noah', firstName: 'Noah', lastName: 'Kim', organisation: organisations.revox, avatarLayers: [{ src: assets.avatar('d8211') }], unread: 0 },
    { id: 'ava', firstName: 'Ava', lastName: 'Patel', organisation: organisations.origin, avatarLayers: [{ src: assets.avatar('b8f19') }], unread: 4 },
  ];
  const n = Math.max(1, Math.min(count, all.length));
  return all.slice(0, n).map((a, i) => ({
    ...a,
    addedAt: now - (n - i) * 30 * day,
    lastUsedAt: now - i * 3_600_000,
    credentialIds: [],
  }));
}

/**
 * Every account list: the most recently used account first (per review).
 * Ties fall back to when the account was added.
 */
export function byRecentUse(accounts: Account[]): Account[] {
  return [...accounts].sort((a, b) => b.lastUsedAt - a.lastUsedAt || a.addedAt - b.addedAt);
}

export const SWITCH_ROW_LIMIT = 4;

/**
 * Tiles for the "SWITCH TO" row: the most recently used accounts, at most 4
 * including the current account, which is always included.
 */
export function switchRowAccounts(accounts: Account[], currentId: string | null): Account[] {
  const ordered = byRecentUse(accounts);
  const first = ordered.slice(0, SWITCH_ROW_LIMIT);
  if (!currentId || first.some((a) => a.id === currentId)) return first;
  const current = ordered.find((a) => a.id === currentId);
  if (!current) return first;
  const others = ordered.filter((a) => a.id !== currentId).slice(0, SWITCH_ROW_LIMIT - 1);
  return byRecentUse([...others, current]);
}

/** The lock screen's "SOMEONE ELSE?" row matches the session row: 4 people in view. */
export const LOCK_ROW_LIMIT = SWITCH_ROW_LIMIT - 1;
