import { useEffect, useRef, useState, type RefObject } from 'react';
import type { OSController, OSState } from '../os/controller';
import { StatusBarPopover } from './Popover';

interface PanelProps {
  state: OSState;
  os: OSController;
  anchorRef: RefObject<HTMLButtonElement>;
}

function usePanelFocus() {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return ref;
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="qs-switch" onClick={() => onChange(!checked)}>
      <span className="qs-switch__label">{label}</span>
      <span className={`qs-switch__track${checked ? ' is-on' : ''}`} aria-hidden="true">
        <span className="qs-switch__thumb" />
      </span>
    </button>
  );
}

/** Quick Settings. Account settings live here (and in Advanced Settings), not in the switchers. */
export function QuickSettingsPanel({ state, os, anchorRef }: PanelProps) {
  const heading = usePanelFocus();
  const [wifi, setWifi] = useState(true);
  const [dnd, setDnd] = useState(false);
  const close = (reason: 'outside' | 'escape') => {
    os.closeSurface();
    if (reason === 'escape') anchorRef.current?.focus();
  };
  return (
    <StatusBarPopover anchorRef={anchorRef} align="right" width={320} label="Quick Settings" className="status-panel" onClose={close}>
      <h2 className="status-panel__title" ref={heading} tabIndex={-1}>
        Quick Settings
      </h2>
      <Switch label="Wi-Fi" checked={wifi} onChange={setWifi} />
      <Switch label="Do not disturb" checked={dnd} onChange={setDnd} />
      <p className="status-panel__section section-label">Accounts</p>
      <Switch label="Show unread counts for other accounts" checked={state.settings.showUnreadCounts} onChange={(v) => os.setShowUnreadCounts(v)} />
    </StatusBarPopover>
  );
}

export function ActionHubPanel({ state, os, anchorRef }: PanelProps) {
  const heading = usePanelFocus();
  const close = (reason: 'outside' | 'escape') => {
    os.closeSurface();
    if (reason === 'escape') anchorRef.current?.focus();
  };
  const history = state.archived.slice(0, 8);
  return (
    <StatusBarPopover anchorRef={anchorRef} align="right" width={340} label="Action Hub" className="status-panel" onClose={close}>
      <h2 className="status-panel__title" ref={heading} tabIndex={-1}>
        Action Hub
      </h2>
      <p className="status-panel__section section-label">History</p>
      {history.length ? (
        <ul className="status-panel__list">
          {history.map((n) => (
            <li key={n.id}>
              <strong>{n.title}</strong> <span className="status-panel__muted">{n.appName}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="status-panel__empty">Nothing here yet.</p>
      )}
      {history.length > 0 && (
        <button type="button" className="ntray-btn status-panel__clear" onClick={() => os.clearActionHub()}>
          Clear all
        </button>
      )}
    </StatusBarPopover>
  );
}
