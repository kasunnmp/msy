import type { ReactNode } from 'react';
import type { LaunchConfig } from '../launch';
import type { DeviceSettings, StatusBarAccountSwitcher } from '../os/types';
import { renderOS } from './render';

export interface TestVersion {
  id: string;
  name: string;
  /** One short line for the version picker. */
  summary: string;
  /** The statusBarAccountSwitcher setting ("D" is Version C's switcher). */
  statusBarAccountSwitcher: StatusBarAccountSwitcher;
  lockScreenOtherAccounts: DeviceSettings['lockScreenOtherAccounts'];
  sessionScreenAccounts: DeviceSettings['sessionScreenAccounts'];
}

/** Versions available for user testing, in alphabetical order. Add new versions here. */
export const versions: TestVersion[] = [
  {
    id: 'a',
    name: 'Version A',
    summary: 'Accounts on the Power and lock screens',
    statusBarAccountSwitcher: 'off',
    lockScreenOtherAccounts: 'row',
    sessionScreenAccounts: 'row',
  },
  {
    id: 'b',
    name: 'Version B',
    summary: 'Avatar menu, top right',
    statusBarAccountSwitcher: 'B',
    lockScreenOtherAccounts: 'switch-button',
    sessionScreenAccounts: 'none',
  },
  {
    id: 'c',
    name: 'Version C',
    summary: 'Account switcher, top left',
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
