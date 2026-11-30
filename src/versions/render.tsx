import { App } from '../App';
import type { LaunchConfig } from '../launch';
import { seedAccounts } from '../os/accounts';
import { OSContext } from '../os/context';
import { OSController } from '../os/controller';
import { createWebAuthnProvider, SimulatedPasskeyProvider, type PasskeyProvider } from '../os/passkey';
import type { DeviceSettings } from '../os/types';

/** Every version runs the same OS and switching core; only the setting differs. */
export function renderOS(config: LaunchConfig, versionSettings: Pick<DeviceSettings, 'statusBarAccountSwitcher' | 'lockScreenOtherAccounts' | 'sessionScreenAccounts'>) {
  const accounts = seedAccounts(config.accounts);

  // ?passkey=webauthn uses the real platform prompt. It needs an auth server that
  // issues challenges and verifies assertions, and accounts with registered
  // credentials; the prototype simulates the prompt by default.
  const passkey: PasskeyProvider =
    new URLSearchParams(location.search).get('passkey') === 'webauthn'
      ? createWebAuthnProvider({
          getChallenge: async () => crypto.getRandomValues(new Uint8Array(32)),
          verifyAssertion: async () => {
            throw new Error('Connect verifyAssertion to the auth server before using real passkeys.');
          },
        })
      : new SimulatedPasskeyProvider();

  const os = new OSController({
    accounts,
    activeId: accounts[0].id,
    passkey,
    settings: { ...versionSettings, showUnreadCounts: config.showUnreadCounts, incomingNotifications: config.incomingNotifications },
  });

  return (
    <OSContext.Provider value={os}>
      <App passkey={passkey} />
    </OSContext.Provider>
  );
}
