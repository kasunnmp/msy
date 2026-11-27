import { fullName, type Account } from './types';

export interface AccountStatus {
  signedIn?: boolean;
  /** Only passed when unread counts for other accounts are shown. */
  unread?: number;
}

/** "{Name}, {Organisation}[, signed in][, {n} unread]" */
export function describeAccount(account: Account, status: AccountStatus = {}): string {
  let label = `${fullName(account)}, ${account.organisation.name}`;
  if (status.signedIn) label += ', signed in';
  if (status.unread) label += `, ${status.unread} unread`;
  return label;
}

export const switchToLabel = (a: Account, s?: AccountStatus) => `Switch to ${describeAccount(a, s)}`;
export const signInAsLabel = (a: Account, s?: AccountStatus) => `Sign in as ${describeAccount(a, s)}`;
export const activeNowLabel = (a: Account) => `${describeAccount(a)}, active now`;
export const triggerLabel = (a: Account) => `Account: ${fullName(a)}. Switch account`;
