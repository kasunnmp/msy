import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { seedAccounts } from './os/accounts';
import { OSContext } from './os/context';
import { OSController } from './os/controller';
import { createWebAuthnProvider, SimulatedPasskeyProvider, type PasskeyProvider } from './os/passkey';
import './styles.css';

const params = new URLSearchParams(location.search);
// Hash shortcuts work where query strings are not passed through (hosted previews).
const hashCounts: Record<string, number> = { '#single-account': 1, '#four-accounts': 4 };
const accounts = seedAccounts(hashCounts[location.hash] ?? (Number(params.get('accounts') ?? 10) || 10));
addEventListener('hashchange', () => location.reload());

// ?passkey=webauthn uses the real platform prompt. It needs an auth server that
// issues challenges and verifies assertions, and accounts with registered
// credentials; the prototype simulates the prompt by default.
const passkey: PasskeyProvider =
  params.get('passkey') === 'webauthn'
    ? createWebAuthnProvider({
        getChallenge: async () => crypto.getRandomValues(new Uint8Array(32)),
        verifyAssertion: async () => {
          throw new Error('Connect verifyAssertion to the auth server before using real passkeys.');
        },
      })
    : new SimulatedPasskeyProvider();

const os = new OSController({ accounts, activeId: accounts[0].id, passkey });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OSContext.Provider value={os}>
      <App passkey={passkey} />
    </OSContext.Provider>
  </StrictMode>,
);
