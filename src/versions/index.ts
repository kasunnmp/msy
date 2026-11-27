import type { ReactNode } from 'react';
import type { LaunchConfig } from '../launch';
import type { DeviceSettings, StatusBarAccountSwitcher } from '../os/types';
import { renderOS } from './render';

export interface TestVersion {
  id: string;
  name: string;
  summary: string;
  /** What the participant should be able to do, shown to the facilitator. */
  tasks: string[];
  /** The statusBarAccountSwitcher setting ("D" is Version C's switcher). */
  statusBarAccountSwitcher: StatusBarAccountSwitcher;
  lockScreenOtherAccounts: DeviceSettings['lockScreenOtherAccounts'];
  sessionScreenAccounts: DeviceSettings['sessionScreenAccounts'];
}

const POWER_TASK = 'Power → person → passkey (2 clicks)';
const V1_TASKS = [POWER_TASK, 'Lock screen: person → passkey (1 click)'];

/** Versions available for user testing, in alphabetical order. Add new versions here. */
export const versions: TestVersion[] = [
  {
    id: 'a',
    name: 'Version A',
    summary: 'Accounts on the Power screen and the lock screen. No Status Bar switcher.',
    tasks: V1_TASKS,
    statusBarAccountSwitcher: 'off',
    lockScreenOtherAccounts: 'row',
    sessionScreenAccounts: 'row',
  },
  {
    id: 'b',
    name: 'Version B',
    summary:
      'Account menu at the right end of the Status Bar. The Power screen shows only its three actions; the lock screen shows only the locked person and “Switch accounts”.',
    tasks: ['Avatar → person → passkey (2 clicks)', 'Lock screen: Switch accounts → person → passkey (2 clicks)'],
    statusBarAccountSwitcher: 'B',
    lockScreenOtherAccounts: 'switch-button',
    sessionScreenAccounts: 'none',
  },
  {
    id: 'c',
    name: 'Version C',
    summary:
      'Account switcher at the left end of the Status Bar. The Power screen shows only its three actions; the lock screen shows only the locked person and “Switch accounts”.',
    tasks: ['Current person → person → passkey (2 clicks)', 'Lock screen: Switch accounts → person → passkey (2 clicks)'],
    statusBarAccountSwitcher: 'D',
    lockScreenOtherAccounts: 'switch-button',
    sessionScreenAccounts: 'none',
  },
];

/** Version C (statusBarAccountSwitcher "D") is the default. */
export const DEFAULT_VERSION_ID = 'c';

export const findVersion = (id: string) => versions.find((v) => v.id === id);

export const renderVersion = (version: TestVersion, config: LaunchConfig): ReactNode =>
  renderOS(config, {
    statusBarAccountSwitcher: version.statusBarAccountSwitcher,
    lockScreenOtherAccounts: version.lockScreenOtherAccounts,
    sessionScreenAccounts: version.sessionScreenAccounts,
  });
