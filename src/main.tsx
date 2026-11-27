import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { parseLaunch } from './launch';
import { VersionPicker } from './launcher/VersionPicker';
import { VersionSwitchButton } from './launcher/VersionSwitchButton';
import { findVersion, renderVersion } from './versions';
import './styles.css';

// Each version starts from a clean state, so changing the link reloads the page.
addEventListener('hashchange', () => location.reload());

const config = parseLaunch(location.hash, location.search);
const version = config && findVersion(config.versionId);

let content: ReactNode;
if (config && version) {
  document.title = `Maisey OS · ${version.name}`;
  content = (
    <>
      {renderVersion(version, config)}
      <VersionSwitchButton version={version} />
    </>
  );
} else {
  content = <VersionPicker onStart={(hash) => (location.hash = hash)} />;
}

createRoot(document.getElementById('root')!).render(<StrictMode>{content}</StrictMode>);
