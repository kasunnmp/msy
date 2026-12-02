import { useRef } from 'react';
import { Fog } from '../components/Backdrop';
import { Desktop } from './Desktop';
import { assets } from '../os/assets';
import { useOS } from '../os/context';
import { useInitialFocus } from './useInitialFocus';

function ActionButton({ icon, label, onClick, buttonRef }: { icon: string; label: string; onClick: () => void; buttonRef?: React.Ref<HTMLButtonElement> }) {
  return (
    <button ref={buttonRef} type="button" className="session-action" onClick={onClick}>
      <span className="session-action__circle" aria-hidden="true">
        <img src={icon} alt="" width={40} height={40} />
      </span>
      <span className="session-action__label">{label}</span>
    </button>
  );
}

/** Session action screen (Power): Lock screen, All accounts, Log out. Switching lives in the Status Bar. */
export function SessionScreen() {
  const [, os] = useOS();
  const firstAction = useRef<HTMLButtonElement>(null);
  useInitialFocus(firstAction);


  return (
    <div
      className="screen session-screen"
      role="dialog"
      aria-modal="true"
      aria-label="Session"
      onKeyDown={(e) => {
        if (e.key === 'Escape') os.dismissSessionScreen();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('session-screen__content')) {
          os.dismissSessionScreen();
        }
      }}
    >
      {/* The desktop stays underneath, same wallpaper, blurred by the Fog. */}
      <Desktop background />
      <Fog className="session-screen__fog" />

      <div className="session-screen__content">
        <div className="session-actions" role="group" aria-label="Session actions">
          <ActionButton buttonRef={firstAction} icon={assets.icon.lock} label="Lock screen" onClick={() => void os.lockScreen()} />
          <ActionButton icon={assets.icon.allAccounts} label="All accounts" onClick={() => void os.showAllAccounts()} />
          <ActionButton icon={assets.icon.logout} label="Log out" onClick={() => os.logOut()} />
        </div>

      </div>
    </div>
  );
}
