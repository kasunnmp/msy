import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { seedAccounts } from './os/accounts';
import { OSContext } from './os/context';
import { OSController } from './os/controller';
import { createWebAuthnProvider, SimulatedPasskeyProvider, type PasskeyProvider } from './os/passkey';
import './styles.css';

/**
 * Maisey OS — account switching, Version C: the account switcher at the left
 * end of the Status Bar.
 *
 * Optional URL parameters for testing:
 *   ?accounts=4        number of saved accounts (1–10, default 10)
 *   ?unread=1          show unread counts for other accounts
 *   ?incoming=0        no scripted incoming notifications
 *   ?passkey=webauthn  real platform passkey prompt (needs an auth server)
 */
const params = new URLSearchParams(location.search);
const count = Number(params.get('accounts') ?? 10);
const accounts = seedAccounts(Number.isFinite(count) && count >= 1 ? count : 10);

const passkey: PasskeyProvider =
  params.get('passkey') === 'webauthn'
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
  settings: {
    showUnreadCounts: params.get('unread') === '1',
    incomingNotifications: params.get('incoming') !== '0',
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OSContext.Provider value={os}>
      <App passkey={passkey} />
    </OSContext.Provider>
  </StrictMode>,
);
