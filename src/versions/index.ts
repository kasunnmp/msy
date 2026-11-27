import type { ReactNode } from 'react';
import type { LaunchConfig } from '../launch';
import { renderV1 } from './v1';

export interface TestVersion {
  id: string;
  name: string;
  summary: string;
  /** What the participant should be able to do, shown to the facilitator. */
  tasks: string[];
  render: (config: LaunchConfig) => ReactNode;
}

/** Versions available for user testing. Add new versions here. */
export const versions: TestVersion[] = [
  {
    id: 'v1',
    name: 'Version 1',
    summary: 'Accounts on the Power screen and the lock screen.',
    tasks: [
      'Desktop: Power, then a person, then passkey (2 clicks)',
      'Lock screen: a person, then passkey (1 click)',
    ],
    render: renderV1,
  },
];

export const DEFAULT_VERSION_ID = 'v1';

export const findVersion = (id: string) => versions.find((v) => v.id === id);
