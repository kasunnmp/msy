import { useEffect, useRef, useState } from 'react';
import { Fog, Wallpaper } from '../components/Backdrop';
import { ACCOUNT_OPTIONS, DEFAULT_ACCOUNTS, launchHash } from '../launch';
import { DEFAULT_VERSION_ID, versions } from '../versions';

const accountLabel = (n: number) => (n === 1 ? '1 account (single-account device)' : `${n} accounts`);

/**
 * Facilitator screen: pick the version (and device setup) to put in front of a
 * participant. Starting opens the version full screen with its own link.
 */
export function VersionPicker({ onStart }: { onStart: (hash: string) => void }) {
  const [versionId, setVersionId] = useState(DEFAULT_VERSION_ID);
  const [accounts, setAccounts] = useState<number>(DEFAULT_ACCOUNTS);
  const [showUnreadCounts, setShowUnreadCounts] = useState(false);
  const [copied, setCopied] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);
  useEffect(() => setCopied(false), [versionId, accounts, showUnreadCounts]);

  const hash = launchHash({ versionId, accounts, showUnreadCounts });
  const link = `${location.origin}${location.pathname}${location.search}${hash}`;
  const selected = versions.find((v) => v.id === versionId)!;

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
        <header className="version-picker__header">
          <p className="section-label">Maisey OS · User test</p>
          <h1 id="picker-title" ref={heading} tabIndex={-1}>
            Account switching
          </h1>
          <p className="version-picker__intro">Choose the version to test, then start the session.</p>
        </header>

        <fieldset className="version-picker__group">
          <legend className="section-label">Version</legend>
          <div className="version-picker__options">
            {versions.map((v) => (
              <label key={v.id} className={`version-card${v.id === versionId ? ' is-selected' : ''}`}>
                <input type="radio" name="version" value={v.id} checked={v.id === versionId} onChange={() => setVersionId(v.id)} />
                <span className="version-card__name">
                  {v.name}
                  {v.id === DEFAULT_VERSION_ID && <span className="version-card__default">Default</span>}
                </span>
                <span className="version-card__summary">{v.summary}</span>
                <ul className="version-card__tasks">
                  {v.tasks.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="version-picker__group">
          <legend className="section-label">Saved accounts on this device</legend>
          <div className="version-picker__chips">
            {ACCOUNT_OPTIONS.map((n) => (
              <label key={n} className={`chip${n === accounts ? ' is-selected' : ''}`}>
                <input type="radio" name="accounts" value={n} checked={n === accounts} onChange={() => setAccounts(n)} />
                {accountLabel(n)}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="version-picker__group">
          <legend className="section-label">Device settings</legend>
          <label className="version-picker__check">
            <input type="checkbox" checked={showUnreadCounts} onChange={(e) => setShowUnreadCounts(e.target.checked)} />
            Show unread counts for other accounts
          </label>
        </fieldset>

        <div className="version-picker__footer">
          <button type="submit" className="btn-primary">
            Start {selected.name}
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
            {copied ? 'Link copied' : 'Copy participant link'}
          </button>
        </div>
        <p className="version-picker__note">
          The link opens straight into this setup. It ends in <code className="version-picker__hash">{hash}</code>: add
          that to the end of any link to this page. To come back here, open the link without anything after “#”.
        </p>
        <p className="visually-hidden" aria-live="polite">
          {copied ? 'Participant link copied.' : ''}
        </p>
      </form>
    </main>
  );
}
