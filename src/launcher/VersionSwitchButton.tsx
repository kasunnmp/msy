import type { TestVersion } from '../versions';

/**
 * Small floating control in the bottom-left corner of every version: back to
 * the version picker. Faint until hovered or focused, so it stays out of the
 * participant's way.
 */
export function VersionSwitchButton({ version }: { version: TestVersion }) {
  const letter = version.name.replace(/^Version\s+/, '');
  return (
    <button
      type="button"
      className="version-switch"
      aria-label={`Change test version (now ${version.name})`}
      title="Change version"
      onClick={() => {
        // Dropping the link ending reloads into the picker.
        location.href = location.pathname + location.search;
      }}
    >
      {letter}
    </button>
  );
}
