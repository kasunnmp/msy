import { useState } from 'react';
import { compareLabel, refreshedLabel, type Range, type Tile } from './data';
import { IconArrow, IconCheck, IconMore, IconRefresh, IconWarning } from './icons';
import { LineChart } from './LineChart';
import { MenuButton, type MenuItem } from './Menu';

export type ExportFormat = 'PDF' | 'PNG' | 'CSV' | 'HTML' | 'Markdown' | 'Print';

interface Props {
  tile: Tile;
  range: Range;
  now: number;
  refreshedAt: number;
  refreshing: boolean;
  editing: boolean;
  onRefresh: () => void;
  onExport: (format: ExportFormat) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function TileView({ tile, range, now, refreshedAt, refreshing, editing, onRefresh, onExport, onDuplicate, onDelete }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const c = tile.content(range);
  // Nothing to export from a tile that failed, has no data or is not connected.
  const exportable = c.kind !== 'failed' && c.kind !== 'no-data' && c.kind !== 'unbound';
  const { col, row, w, h } = tile.place;

  const items: MenuItem[] = editing
    ? [
        { label: 'Duplicate tile', onSelect: onDuplicate },
        { divider: true },
        { label: 'Delete tile', onSelect: onDelete, danger: true },
      ]
    : (['PDF', 'PNG', 'CSV'] as const).map((f) => ({
        label: `Export as ${f}`,
        onSelect: () => onExport(f),
        disabled: !exportable,
      }));

  return (
    <article
      className={`pt-tile pt-tile--${c.kind}${menuOpen ? ' is-menu-open' : ''}${editing ? ' is-editing' : ''}${refreshing ? ' is-refreshing' : ''}`}
      style={{ gridColumn: `${col + 1} / span ${w}`, gridRow: `${row + 1} / span ${h}` }}
      aria-label={tile.label}
      aria-busy={refreshing || undefined}
    >
      <header className="pt-tile__header">
        <h3 className="pt-tile__label">{tile.label}</h3>
        <MenuButton label={`${tile.label} options`} items={items} align="right" className="pt-tile__more" onOpenChange={setMenuOpen}>
          <IconMore size={18} />
        </MenuButton>
      </header>

      <div className="pt-tile__body">
        {c.kind === 'stat' && (
          <>
            <p className="pt-tile__value">
              {c.value}
              {c.unit && <span className="pt-tile__unit">{c.unit}</span>}
            </p>
            {c.delta ? (
              <p className={`pt-tile__delta ${c.delta.good ? 'is-good' : 'is-bad'}`}>
                <IconArrow dir={c.delta.dir} size={16} />
                <span>
                  {c.delta.pct}%<span className="pt-tile__compare"> {compareLabel(range)}</span>
                </span>
                <span className="sr-only">{c.delta.good ? ', an improvement' : ', a worsening'}</span>
              </p>
            ) : (
              c.note && <p className="pt-tile__note">{c.note}</p>
            )}
          </>
        )}

        {c.kind === 'alert' && (
          <>
            <p className="pt-tile__value">{c.value}</p>
            <p className="pt-tile__alert-note">
              <IconWarning size={16} />
              {c.note}
            </p>
          </>
        )}

        {c.kind === 'chart' && (
          <>
            <p className="pt-tile__value pt-tile__value--chart">
              {c.headline}
              <span className="pt-tile__unit">{c.unit}</span>
            </p>
            <LineChart points={c.points} yMax={c.yMax} step={c.step} unit={c.unit} label={tile.label} />
          </>
        )}

        {c.kind === 'list' && (
          <ul className="pt-list">
            {c.rows.map((r) => (
              <li key={r.primary} className={`pt-list__row is-${r.state}`}>
                <span className="pt-list__state" aria-hidden="true">
                  {r.state === 'done' && <IconCheck size={14} />}
                </span>
                <span className="pt-list__text">
                  <span className="pt-list__primary">{r.primary}</span>
                  <span className="pt-list__secondary">{r.secondary}</span>
                </span>
                <span className="pt-list__trailing">
                  {r.trailing}
                  <span className="pt-list__badge">{r.state === 'done' ? 'Given' : r.state === 'due' ? 'Due' : 'Later'}</span>
                </span>
              </li>
            ))}
          </ul>
        )}

        {c.kind === 'failed' && (
          <div className="pt-tile__problem">
            <p className="pt-tile__problem-title">
              <IconWarning size={16} />
              {c.failed} didn’t load
            </p>
            <p className="pt-tile__problem-text">{c.loaded} loaded. Refresh to retry.</p>
          </div>
        )}

        {c.kind === 'no-data' && (
          <div className="pt-tile__problem">
            <p className="pt-tile__problem-title is-muted">No data</p>
            <p className="pt-tile__problem-text">{c.hint}</p>
          </div>
        )}

        {c.kind === 'unbound' && (
          <div className="pt-tile__unbound">
            <p className="pt-tile__problem-title is-muted">Not connected to data yet</p>
            <p className="pt-tile__problem-text">Ask the Care Minion to connect a source for {tile.label.toLowerCase()}.</p>
          </div>
        )}
      </div>

      {c.kind !== 'unbound' && (
        <footer className="pt-tile__footer">
          <button type="button" className="pt-refresh pt-refresh--tile" onClick={onRefresh} disabled={refreshing} aria-label={`${refreshing ? 'Refreshing' : refreshedLabel(refreshedAt, now)}. Refresh ${tile.label}`}>
            <span>{refreshing ? 'Refreshing…' : refreshedLabel(refreshedAt, now)}</span>
            <IconRefresh size={16} className={refreshing ? 'is-spinning' : undefined} />
          </button>
        </footer>
      )}
    </article>
  );
}
