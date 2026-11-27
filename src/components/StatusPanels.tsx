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

export function NotificationsPanel({ os, anchorRef }: PanelProps) {
  const heading = usePanelFocus();
  const close = (reason: 'outside' | 'escape') => {
    os.closeSurface();
    if (reason === 'escape') anchorRef.current?.focus();
  };
  return (
    <StatusBarPopover anchorRef={anchorRef} align="right" width={340} label="Notifications" className="status-panel" onClose={close}>
      <h2 className="status-panel__title" ref={heading} tabIndex={-1}>
        Notifications
      </h2>
      <ul className="status-panel__list">
        <li>
          <strong>Messages</strong> 2 new messages
        </li>
        <li>
          <strong>Mail</strong> 3 unread emails
        </li>
        <li>
          <strong>Workspace</strong> 1 task due today
        </li>
      </ul>
    </StatusBarPopover>
  );
}

export function ActionHubPanel({ os, anchorRef }: PanelProps) {
  const heading = usePanelFocus();
  const close = (reason: 'outside' | 'escape') => {
    os.closeSurface();
    if (reason === 'escape') anchorRef.current?.focus();
  };
  return (
    <StatusBarPopover anchorRef={anchorRef} align="right" width={320} label="Action Hub" className="status-panel" onClose={close}>
      <h2 className="status-panel__title" ref={heading} tabIndex={-1}>
        Action Hub
      </h2>
      <ul className="status-panel__list">
        <li>
          <strong>Approve</strong> 2 requests
        </li>
        <li>
          <strong>Review</strong> 3 documents
        </li>
      </ul>
    </StatusBarPopover>
  );
}
