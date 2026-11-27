import { useEffect, useRef, useState } from 'react';
import { SimulatedPasskeyDialog } from './components/SimulatedPasskeyDialog';
import { useOS } from './os/context';
import { SimulatedPasskeyProvider } from './os/passkey';
import { fullName, type View } from './os/types';
import { AddAccountScreen } from './screens/AddAccountScreen';
import { Desktop } from './screens/Desktop';
import { FocusedAccountScreen } from './screens/FocusedAccountScreen';
import { LockScreen } from './screens/LockScreen';
import { SessionScreen } from './screens/SessionScreen';

function useAnnouncement(): string {
  const [state, os] = useOS();
  const [message, setMessage] = useState('');
  const view = state.view;
  const key = view.kind === 'passkey' ? `${view.kind}:${view.accountId}:${view.phase}:${view.attempt}` : view.kind === 'loading' ? `loading:${view.accountId}` : view.kind;
  useEffect(() => {
    const name = (id: string) => fullName(os.account(id)!);
    if (view.kind === 'passkey') {
      setMessage(view.phase === 'failed' ? `Passkey for ${name(view.accountId)} failed.` : `Requesting passkey for ${name(view.accountId)}.`);
    } else if (view.kind === 'loading') {
      setMessage(`Signing in as ${name(view.accountId)}.`);
    } else if (view.kind === 'desktop' && state.activeId) {
      setMessage(`Signed in as ${name(state.activeId)}.`);
    } else if (view.kind === 'lock') {
      setMessage('Locked.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return message;
}

function Screen({ view, previous }: { view: View; previous: View['kind'] | null }) {
  switch (view.kind) {
    case 'desktop':
      return <Desktop returningFromSession={previous === 'session'} />;
    case 'session':
      return <SessionScreen />;
    case 'lock':
      return <LockScreen mode={view.mode} page={view.page} />;
    case 'passkey':
    case 'loading':
      return <FocusedAccountScreen />;
    case 'add-account':
      return <AddAccountScreen />;
  }
}

export function App({ passkey }: { passkey: unknown }) {
  const [state] = useOS();
  const announcement = useAnnouncement();
  const previous = useRef<View['kind'] | null>(null);
  const prevKind = previous.current;
  useEffect(() => {
    previous.current = state.view.kind;
  });

  return (
    <div className="os">
      <Screen view={state.view} previous={prevKind} />
      {passkey instanceof SimulatedPasskeyProvider && <SimulatedPasskeyDialog provider={passkey} />}
      <div className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </div>
    </div>
  );
}
