import { forwardRef } from 'react';
import { assets } from '../os/assets';
import { formatDayMonth, formatTime, useNow } from './useNow';

export const StatusBar = forwardRef<HTMLButtonElement, { onPower: () => void }>(function StatusBar({ onPower }, powerRef) {
  const now = useNow();
  return (
    <header className="status-bar">
      <img className="status-bar__bg" src={assets.statusBar.bg} alt="" aria-hidden="true" />
      <div className="status-bar__icons">
        <p className="status-bar__date">
          {formatDayMonth(now)}&nbsp;&nbsp;{formatTime(now)}
        </p>
        <span className="status-bar__slot status-bar__slot--settings">
          <button type="button" className="status-icon status-icon--settings" aria-label="Settings">
            <img src={assets.statusBar.settings} alt="" width={24} height={24} />
          </button>
        </span>
        <span className="status-bar__slot status-bar__slot--power">
          <button ref={powerRef} type="button" className="status-icon status-icon--power" aria-label="Power" aria-haspopup="dialog" onClick={onPower}>
            <img src={assets.statusBar.power} alt="" width={20} height={20} />
          </button>
        </span>
        <span className="status-bar__slot status-bar__slot--metrics">
          <button type="button" className="notif-pill notif-pill--hub" aria-label="Action Hub, 5 items">
            <span className="notif-pill__count notif-pill__count--hub">
              <img src={assets.statusBar.actionHubTags} alt="" width={24} height={10} />
              <span>5</span>
            </span>
            <span className="notif-pill__icon notif-pill__icon--hub">
              <img src={assets.statusBar.graph} alt="" width={22} height={22} />
            </span>
          </button>
        </span>
        <span className="status-bar__slot status-bar__slot--alerts">
          <button type="button" className="notif-pill" aria-label="Notifications, 6 new">
            <span className="notif-pill__count">6</span>
            <span className="notif-pill__icon">
              <img src={assets.statusBar.bell} alt="" width={22} height={22} />
            </span>
          </button>
        </span>
      </div>
    </header>
  );
});
