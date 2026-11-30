import { useEffect, useRef, useState } from 'react';
import { Fog, Wallpaper } from '../components/Backdrop';
import { AppWindowView } from '../components/AppWindowView';
import { Dock } from '../components/Dock';
import { StatusBar } from '../components/StatusBar';
import { LiveNotifications } from '../components/notifications/LiveNotifications';
import { NotificationTrayHost } from '../components/notifications/NotificationTray';
import { useOS } from '../os/context';

interface DesktopProps {
  /** Just signed in: cross-fade from the blurred Login state to the wallpaper. */
  entering?: boolean;
  returningFromSession?: boolean;
  /** Rendered under the Fog while a passkey is requested: not interactive. */
  background?: boolean;
}

const CROSS_FADE_MS = 600;

export function Desktop({ entering: enteringProp = false, returningFromSession = false, background = false }: DesktopProps) {
  const [state, os] = useOS();
  // Held locally: later re-renders (the toast, typing) must not cut the cross-fade short.
  const [entering, setEntering] = useState(enteringProp);
  useEffect(() => {
    if (!entering) return;
    const id = setTimeout(() => setEntering(false), CROSS_FADE_MS);
    return () => clearTimeout(id);
  }, [entering]);
  const powerRef = useRef<HTMLButtonElement>(null);
  const owner = os.account(state.activeId);

  useEffect(() => {
    if (returningFromSession && !background) powerRef.current?.focus();
  }, [returningFromSession, background]);

  // Scripted notifications for user testing, once the person is on their desktop.
  useEffect(() => {
    if (!background) os.startDemoArrivals();
  }, [background, os, state.activeId]);

  if (!owner) return null;
  const openApps = new Set(state.windows.map((w) => w.appId));

  const content = (
    <>
      <Wallpaper account={owner} />
      <div className={entering ? 'desktop__layer desktop__layer--enter' : 'desktop__layer'}>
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
        {!background && <LiveNotifications />}
        {!background && <NotificationTrayHost />}
      </div>
      {entering && <Fog className="fog--leaving" />}
    </>
  );

  if (background) {
    return (
      <div className="screen desktop" aria-hidden="true" {...{ inert: '' }}>
        {content}
      </div>
    );
  }

  return (
    <main className="screen desktop" aria-label={`${owner.firstName}'s desktop`}>
      {content}
    </main>
  );
}
