import { useEffect, useRef } from 'react';
import { Wallpaper } from '../components/Backdrop';
import { AppWindowView } from '../components/AppWindowView';
import { Dock } from '../components/Dock';
import { StatusBar } from '../components/StatusBar';
import { useOS } from '../os/context';

export function Desktop({ returningFromSession }: { returningFromSession: boolean }) {
  const [state, os] = useOS();
  const powerRef = useRef<HTMLButtonElement>(null);
  const owner = os.account(state.activeId);

  useEffect(() => {
    if (returningFromSession) powerRef.current?.focus();
  }, [returningFromSession]);

  if (!owner) return null;
  const openApps = new Set(state.windows.map((w) => w.appId));

  return (
    <main className="screen desktop" aria-label={`${owner.firstName}'s desktop`}>
      <Wallpaper />
      <StatusBar ref={powerRef} onPower={() => os.openSessionScreen()} />
      <div className="desktop__windows">
        {state.windows.map((w) => (
          <AppWindowView
            key={w.id}
            win={w}
            ownerName={owner.firstName}
            onFocus={() => os.focusWindow(w.id)}
            onMove={(x, y) => os.moveWindow(w.id, x, y)}
            onClose={() => os.closeWindow(w.id)}
            onText={(t) => os.setWindowText(w.id, t)}
          />
        ))}
      </div>
      <Dock openApps={openApps} onOpen={(app) => os.openApp(app)} />
    </main>
  );
}
