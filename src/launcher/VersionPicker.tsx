import { useEffect, useRef, useState } from 'react';
import { Fog, Wallpaper } from '../components/Backdrop';
import { ACCOUNT_OPTIONS, DEFAULT_ACCOUNTS, launchHash } from '../launch';
import { DEFAULT_VERSION_ID, versions } from '../versions';

/**
 * Facilitator screen: pick the version (and device setup) to put in front of a
 * participant. Starting opens the version full screen with its own link.
 */
export function VersionPicker({ onStart }: { onStart: (hash: string) => void }) {
  const [versionId, setVersionId] = useState(DEFAULT_VERSION_ID);
  const [accounts, setAccounts] = useState<number>(DEFAULT_ACCOUNTS);
  const [showUnreadCounts, setShowUnreadCounts] = useState(false);
  const [incomingNotifications, setIncomingNotifications] = useState(true);
  const [copied, setCopied] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);
  useEffect(() => setCopied(false), [versionId, accounts, showUnreadCounts, incomingNotifications]);

  const hash = launchHash({ versionId, accounts, showUnreadCounts, incomingNotifications });
  const link = `${location.origin}${location.pathname}${location.search}${hash}`;

  return (
    <main className="screen version-picker">
      <Wallpaper />
      <Fog />
      <form
        className="version-picker__panel"
        aria-labelledby="picker-title"
        onSubmit={(e) => {
          e.preventDefault();
          onStart(hash);
        }}
      >
        <h1 id="picker-title" ref={heading} tabIndex={-1}>
          Account switching
        </h1>

        <fieldset className="version-picker__group">
          <legend className="visually-hidden">Version</legend>
          <div className="version-picker__options">
            {versions.map((v) => (
              <label key={v.id} className={`version-card${v.id === versionId ? ' is-selected' : ''}`}>
                <input type="radio" name="version" value={v.id} checked={v.id === versionId} onChange={() => setVersionId(v.id)} />
                <span className="version-card__name">
                  {v.name}
                  {v.id === DEFAULT_VERSION_ID && <span className="version-card__default">Default</span>}
                </span>
                <span className="version-card__summary">{v.summary}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="version-picker__settings">
          <fieldset className="version-picker__group version-picker__group--inline">
            <legend className="version-picker__label">Accounts</legend>
            <div className="version-picker__chips">
              {ACCOUNT_OPTIONS.map((n) => (
                <label key={n} className={`chip${n === accounts ? ' is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="accounts"
                    value={n}
                    checked={n === accounts}
                    onChange={() => setAccounts(n)}
                    aria-label={n === 1 ? '1 account (single-account device)' : `${n} accounts`}
                  />
                  {n}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="version-picker__check">
            <input type="checkbox" checked={showUnreadCounts} onChange={(e) => setShowUnreadCounts(e.target.checked)} />
            Show unread counts for other accounts
          </label>
          <label className="version-picker__check">
            <input type="checkbox" checked={incomingNotifications} onChange={(e) => setIncomingNotifications(e.target.checked)} />
            Incoming notifications during the session
          </label>
        </div>

        <div className="version-picker__footer">
          <button type="submit" className="btn-primary">
            Start
          </button>
          <button
            type="button"
            className="btn-tertiary"
            onClick={() => {
              navigator.clipboard?.writeText(link).then(
                () => setCopied(true),
                () => setCopied(false),
              );
            }}
          >
            {copied ? 'Copied' : 'Copy link'}
          </button>
          <code className="version-picker__hash" title="Link ending for this setup">
            {hash}
          </code>
        </div>
        <p className="visually-hidden" aria-live="polite">
          {copied ? 'Participant link copied.' : ''}
        </p>
      </form>
    </main>
  );
}
