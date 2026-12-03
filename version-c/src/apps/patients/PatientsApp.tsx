import './patients.css';
import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { useNow } from '../../components/useNow';
import {
  gridRows,
  isMine,
  RANGE_LABEL,
  refreshedLabel,
  seedPatients,
  vitalsTemplate,
  type Patient,
  type Range,
  type Tag,
  type Tile,
} from './data';
import {
  IconCaret,
  IconChevron,
  IconClose,
  IconExport,
  IconGrid,
  IconHistory,
  IconLink,
  IconPencil,
  IconPerson,
  IconPin,
  IconPlus,
  IconRefresh,
  IconSend,
  IconUnpin,
} from './icons';
import { MenuButton } from './Menu';
import { TileView, type ExportFormat } from './Tile';

interface Props {
  /** Drag the window by the sidebar header (the window's title bar). */
  dragHandlers: HTMLAttributes<HTMLElement>;
  onClose: () => void;
}

/** Time a refresh takes in the demo. */
const REFRESH_MS = 900;
/** Time an export takes in the demo. */
const EXPORT_MS = 1600;
const AUTO_REFRESH_MS = 60_000;
/** Items shown per sidebar section before "View all". */
const SECTION_LIMIT = 5;

interface Refresh {
  card: number;
  tiles: Record<string, number>;
}

interface ToastState {
  id: number;
  message: string;
  busy?: boolean;
  onCancel?: () => void;
}

type Dialog = { kind: 'info' } | { kind: 'share' } | null;

/* ------------------------------------------------------------------ */

function TagDots({ tags }: { tags: Tag[] }) {
  if (!tags.length) return null;
  return (
    <span className="pt-tags" aria-label={`Tags: ${tags.map((t) => t.name).join(', ')}`} role="img">
      {tags.map((t) => (
        <span key={t.name} className={`pt-tag pt-tag--${t.color}`} />
      ))}
    </span>
  );
}

function AvatarStack({ people, max = 4 }: { people: { id: string; name: string; avatar: string }[]; max?: number }) {
  const shown = people.slice(0, max);
  const more = people.length - shown.length;
  return (
    <span className="pt-avatars" role="img" aria-label={`Care team: ${people.map((p) => p.name).join(', ')}`}>
      {shown.map((p) => (
        <img key={p.id} className="pt-avatar" src={p.avatar} alt="" />
      ))}
      {more > 0 && <span className="pt-avatar pt-avatar--more">+{more}</span>}
    </span>
  );
}

function Spinner() {
  return <span className="pt-spinner" aria-hidden="true" />;
}

/* ------------------------------------------------------------------ */

function SidebarSection({
  title,
  patients,
  selectedId,
  onSelect,
  onTogglePin,
}: {
  title: string;
  patients: Patient[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onTogglePin: (id: string) => void;
}) {
  const [all, setAll] = useState(false);
  // Pinned first, then the rest in the order they were added.
  const sorted = [...patients].sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.createdAt - b.createdAt);
  let shown = all ? sorted : sorted.slice(0, SECTION_LIMIT);
  const selected = sorted.find((p) => p.id === selectedId);
  if (selected && !shown.includes(selected)) shown = [...shown, selected];

  return (
    <section className="pt-nav__section" aria-label={title}>
      <h2 className="pt-nav__heading">{title}</h2>
      <ul className="pt-nav__list">
        {shown.map((p) => (
          <li key={p.id} className={`pt-nav__item${p.id === selectedId ? ' is-active' : ''}`}>
            <button type="button" className="pt-nav__link" aria-current={p.id === selectedId ? 'page' : undefined} onClick={() => onSelect(p.id)}>
              <span className="pt-nav__icon">{p.pinned ? <IconPin size={18} /> : <IconPerson size={18} />}</span>
              <span className="pt-nav__name">{p.name}</span>
              <TagDots tags={p.tags} />
            </button>
            <button type="button" className="pt-nav__pin" aria-label={`${p.pinned ? 'Unpin' : 'Pin'} ${p.name}`} title={p.pinned ? 'Unpin' : 'Pin'} onClick={() => onTogglePin(p.id)}>
              {p.pinned ? <IconUnpin size={16} /> : <IconPin size={16} />}
            </button>
          </li>
        ))}
      </ul>
      {sorted.length > SECTION_LIMIT && (
        <button type="button" className="pt-nav__more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show less' : 'View all'}
          <IconChevron size={18} style={{ transform: all ? 'rotate(180deg)' : undefined }} />
        </button>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button, [tabindex]')?.focus();
    return () => prev?.focus?.();
  }, []);
  return (
    <div className="pt-modal-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        className="pt-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onClose();
          }
        }}
      >
        <header className="pt-modal__header">
          <h2 className="pt-modal__title">{title}</h2>
          <button type="button" className="pt-icon-btn" aria-label="Close" onClick={onClose}>
            <IconClose size={18} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

function InfoDialog({ patient, onClose }: { patient: Patient; onClose: () => void }) {
  const [tab, setTab] = useState<'details' | 'people' | 'content'>('details');
  const owner = patient.owner === 'me' ? 'You' : patient.owner.name;
  return (
    <Modal title={`${patient.name} · Info`} onClose={onClose}>
      <div className="pt-segmented pt-segmented--small" role="tablist" aria-label="Info sections">
        {(['details', 'people', 'content'] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`pt-segmented__tab${tab === t ? ' is-active' : ''}`} onClick={() => setTab(t)}>
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>
      <div className="pt-modal__body" role="tabpanel">
        {tab === 'details' && (
          <dl className="pt-facts">
            <dt>Location</dt>
            <dd>{patient.location}</dd>
            <dt>Owner</dt>
            <dd>{owner}</dd>
            <dt>Tags</dt>
            <dd>{patient.tags.length ? patient.tags.map((t) => t.name).join(', ') : 'None'}</dd>
            <dt>Data</dt>
            <dd>Ward observations, lab results, medication chart, wearable</dd>
          </dl>
        )}
        {tab === 'people' && (
          <ul className="pt-people">
            {patient.careTeam.map((p) => (
              <li key={p.id}>
                <img className="pt-avatar" src={p.avatar} alt="" />
                <span>
                  <strong>{p.name}</strong>
                  <span>{p.role}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {tab === 'content' && (
          <ul className="pt-content-list">
            {patient.tiles.map((t) => (
              <li key={t.id}>
                <span>{t.label}</span>
                <span>
                  {t.place.w} × {t.place.h}
                </span>
              </li>
            ))}
            {!patient.tiles.length && <li>No tiles yet</li>}
          </ul>
        )}
      </div>
    </Modal>
  );
}

function ShareDialog({ patient, onClose, onCopy }: { patient: Patient; onClose: () => void; onCopy: () => void }) {
  return (
    <Modal title={`Share ${patient.name}`} onClose={onClose}>
      <div className="pt-modal__body">
        <p className="pt-modal__lead">People on the care team can see this card. Only you can change it.</p>
        <ul className="pt-people">
          {patient.careTeam.map((p) => (
            <li key={p.id}>
              <img className="pt-avatar" src={p.avatar} alt="" />
              <span>
                <strong>{p.name}</strong>
                <span>{p.role}</span>
              </span>
              <span className="pt-people__access">Can view</span>
            </li>
          ))}
        </ul>
      </div>
      <footer className="pt-modal__footer">
        <button type="button" className="pt-button" onClick={onCopy}>
          <IconLink size={18} />
          Copy link
        </button>
        <button type="button" className="pt-button pt-button--primary" onClick={onClose}>
          Done
        </button>
      </footer>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

interface ChatMessage {
  id: number;
  from: 'me' | 'minion';
  text: string;
  done?: boolean;
}

function MinionPanel({ patient, onClose }: { patient: Patient | null; onClose: () => void }) {
  const first = patient?.name.split(' ')[0];
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 0, from: 'minion', text: first ? `Hi, I’m Cara, the Care Minion. Ask me anything about ${first}’s vitals, labs or medications.` : 'Hi, I’m Cara, the Care Minion.' },
  ]);
  const [draft, setDraft] = useState('');
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    setMessages((m) => [
      ...m,
      { id: m.length, from: 'me', text },
      {
        id: m.length + 1,
        from: 'minion',
        done: true,
        text: first ? `I checked ${first}’s card. Heart rate and oxygen are within range; the lab alerts still need a review.` : 'Open a patient card and I’ll look at it for you.',
      },
    ]);
  };
  return (
    <div className="pt-minion-panel" role="dialog" aria-label="Care Minion chat">
      <header className="pt-minion-panel__header">
        <strong>Cara</strong>
        <span>Care Minion</span>
        <button type="button" className="pt-icon-btn" aria-label="Close chat" onClick={onClose}>
          <IconClose size={16} />
        </button>
      </header>
      <ol className="pt-minion-panel__messages" aria-live="polite">
        {messages.map((m) => (
          <li key={m.id} className={`pt-bubble pt-bubble--${m.from}${m.done ? ' is-done' : ''}`}>
            {m.done && <span className="pt-bubble__done">Done</span>}
            {m.text}
          </li>
        ))}
      </ol>
      <form
        className="pt-minion-panel__input"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input aria-label="Message Cara" placeholder="Ask Cara…" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit" className="pt-send" aria-label="Send" disabled={!draft.trim()}>
          <IconSend size={16} />
        </button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function PatientsApp({ dragHandlers, onClose }: Props) {
  const now = useNow(15_000).getTime();
  const [patients, setPatients] = useState<Patient[]>(seedPatients);
  const [selectedId, setSelectedId] = useState<string | null>('amara');
  const [range, setRange] = useState<Range>('today');
  const [editing, setEditing] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState<Record<string, boolean>>({});
  const [dialog, setDialog] = useState<Dialog>(null);
  const [minionOpen, setMinionOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [refresh, setRefresh] = useState<Record<string, Refresh>>({});
  const [refreshing, setRefreshing] = useState<Record<string, true>>({});
  const timers = useRef<number[]>([]);
  const nextId = useRef(1);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(fn, ms);
    timers.current.push(t);
    return t;
  };

  const patient = patients.find((p) => p.id === selectedId) ?? null;
  const mine = patients.filter(isMine);
  const shared = patients.filter((p) => !isMine(p));
  // Demo: every card was last refreshed a minute before the app opened.
  const [openedAt] = useState(() => Date.now() - 60_000);
  const times = (id: string): Refresh => refresh[id] ?? { card: openedAt, tiles: {} };

  const update = (id: string, patch: Partial<Patient> | ((p: Patient) => Partial<Patient>)) =>
    setPatients((list) => list.map((p) => (p.id === id ? { ...p, ...(typeof patch === 'function' ? patch(p) : patch) } : p)));

  /* ---------- toasts ---------- */

  const showToast = (message: string, extra: Partial<ToastState> = {}) => {
    const id = nextId.current++;
    setToast({ id, message, ...extra });
    if (!extra.busy) later(() => setToast((t) => (t?.id === id ? null : t)), 2800);
    return id;
  };

  const runExport = (format: ExportFormat, what: string) => {
    if (format === 'Print') {
      showToast(`Preparing ${what} to print…`, { busy: true });
      later(() => showToast(`${what} sent to the printer`), EXPORT_MS);
      return;
    }
    const article = format === 'HTML' ? 'an' : 'a';
    let cancelled = false;
    const done = later(() => {
      if (!cancelled) showToast(`${format} exported to your device`);
    }, EXPORT_MS);
    showToast(`Generating ${article} ${format}…`, {
      busy: true,
      onCancel: () => {
        cancelled = true;
        clearTimeout(done);
        showToast('Export cancelled');
      },
    });
  };

  /* ---------- refresh ---------- */

  const refreshCard = (p: Patient) => {
    const key = p.id;
    if (refreshing[key]) return;
    setRefreshing((r) => ({ ...r, [key]: true }));
    later(() => {
      setRefreshing(({ [key]: _, ...rest }) => rest);
      const at = Date.now();
      setRefresh((r) => ({ ...r, [p.id]: { card: at, tiles: Object.fromEntries(p.tiles.map((t) => [t.id, at])) } }));
    }, REFRESH_MS);
  };

  const refreshTile = (p: Patient, tile: Tile) => {
    const key = `${p.id}/${tile.id}`;
    if (refreshing[key] || refreshing[p.id]) return;
    setRefreshing((r) => ({ ...r, [key]: true }));
    later(() => {
      setRefreshing(({ [key]: _, ...rest }) => rest);
      setRefresh((r) => {
        const cur = r[p.id] ?? { card: openedAt, tiles: {} };
        return { ...r, [p.id]: { ...cur, tiles: { ...cur.tiles, [tile.id]: Date.now() } } };
      });
    }, REFRESH_MS);
  };

  // Auto refresh: the whole card, once a minute, while it is open.
  const auto = patient && autoRefresh[patient.id];
  useEffect(() => {
    if (!auto || !patient) return;
    const t = setInterval(() => refreshCard(patient), AUTO_REFRESH_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, patient?.id]);

  /* ---------- card actions ---------- */

  const select = (id: string) => {
    setSelectedId(id);
    setEditing(false);
    setRenaming(false);
  };

  const togglePin = (id: string) => {
    const p = patients.find((x) => x.id === id)!;
    update(id, { pinned: !p.pinned });
    showToast(p.pinned ? `${p.name} unpinned` : `${p.name} pinned`);
  };

  const newCard = () => {
    const id = `new-${nextId.current++}`;
    const card: Patient = { id, name: 'New patient', location: 'Not admitted', tags: [], pinned: false, owner: 'me', careTeam: [], tiles: [], seed: 97 + nextId.current, createdAt: Date.now() };
    setPatients((list) => [...list, card]);
    select(id);
    setRenaming(true);
  };

  const duplicate = (p: Patient) => {
    const id = `${p.id}-copy-${nextId.current++}`;
    setPatients((list) => [...list, { ...p, id, name: `${p.name} (copy)`, owner: 'me', pinned: false, createdAt: Date.now() }]);
    select(id);
    showToast(`Duplicated ${p.name}`);
  };

  const trash = (p: Patient) => {
    const rest = patients.filter((x) => x.id !== p.id);
    setPatients(rest);
    setSelectedId(rest.find(isMine)?.id ?? rest[0]?.id ?? null);
    setEditing(false);
    showToast(`${p.name} moved to Trash`);
  };

  const owned = patient ? isMine(patient) : false;

  const titleItems = patient
    ? [
        { label: 'Info', onSelect: () => setDialog({ kind: 'info' }) },
        { label: 'Rename', onSelect: () => setRenaming(true), disabled: !owned },
        { label: patient.pinned ? 'Unpin' : 'Pin', onSelect: () => togglePin(patient.id) },
        { label: 'Share', onSelect: () => setDialog({ kind: 'share' }), disabled: !owned },
        { divider: true as const },
        { label: 'Auto refresh', checked: !!autoRefresh[patient.id], onSelect: () => setAutoRefresh((a) => ({ ...a, [patient.id]: !a[patient.id] })) },
        { label: 'Export as PDF', onSelect: () => runExport('PDF', patient.name), disabled: !patient.tiles.length },
        { label: 'Duplicate', onSelect: () => duplicate(patient) },
        { divider: true as const },
        { label: 'Move to Trash', onSelect: () => trash(patient), danger: true, disabled: !owned },
      ]
    : [];

  const exportItems = (['PDF', 'HTML', 'Markdown', 'CSV', 'Print'] as const).map((f) => ({
    label: f === 'Print' ? 'Print' : `Export as ${f}`,
    onSelect: () => patient && runExport(f, patient.name),
  }));

  const rangeItems = [
    { label: 'Last week', onSelect: () => setRange('week') },
    { label: 'Last month', onSelect: () => setRange('month') },
    { label: 'This year', onSelect: () => setRange('year'), checked: range === 'year' },
    { divider: true as const },
    { label: 'Save view', onSelect: () => showToast(`Saved “${RANGE_LABEL[range]}” as the default view`) },
  ];

  /* ---------- tiles in edit mode ---------- */

  const editTiles = (p: Patient, fn: (tiles: Tile[]) => Tile[]) => update(p.id, (x) => ({ tiles: fn(x.tiles) }));
  const duplicateTile = (p: Patient, tile: Tile) =>
    editTiles(p, (tiles) => {
      const row = gridRows(tiles);
      return [...tiles, { ...tile, id: `${tile.id}-${nextId.current++}`, label: `${tile.label} copy`, place: { ...tile.place, col: 0, row } }];
    });
  const deleteTile = (p: Patient, tile: Tile) => {
    editTiles(p, (tiles) => tiles.filter((t) => t.id !== tile.id));
    showToast(`Deleted ${tile.label}`);
  };

  const cardTimes = patient ? times(patient.id) : null;
  const cardRefreshing = patient ? !!refreshing[patient.id] : false;

  return (
    <div className="pt-app">
      {/* ---------------- sidebar ---------------- */}
      <aside className="pt-sidebar" aria-label="Patients">
        <div className="pt-sidebar__glass" aria-hidden="true" />
        <div className="pt-sidebar__drag" {...dragHandlers}>
          <div className="pt-traffic">
            <button type="button" className="pt-traffic__light pt-traffic__light--close" aria-label="Close Patients" onClick={onClose} />
            <span className="pt-traffic__light pt-traffic__light--min" aria-hidden="true" />
            <span className="pt-traffic__light pt-traffic__light--max" aria-hidden="true" />
          </div>
          <div className="pt-sidebar__header">
            <h1 className="pt-sidebar__title">Patients</h1>
            <button type="button" className="pt-add" aria-label="New patient card" title="New patient card" onClick={newCard}>
              <IconPlus size={16} />
            </button>
          </div>
        </div>
        <nav className="pt-nav" aria-label="Patient cards">
          <SidebarSection title="My patients" patients={mine} selectedId={selectedId} onSelect={select} onTogglePin={togglePin} />
          {/* Only when something has been shared. */}
          {shared.length > 0 && <SidebarSection title="Shared with me" patients={shared} selectedId={selectedId} onSelect={select} onTogglePin={togglePin} />}
        </nav>
        <button type="button" className={`pt-minion${minionOpen ? ' is-open' : ''}`} aria-expanded={minionOpen} aria-label="Cara, Care Minion. Open chat" onClick={() => setMinionOpen(!minionOpen)}>
          <span className="pt-minion__avatar" aria-hidden="true" />
          <span className="pt-minion__text">
            <strong>Cara</strong>
            <span>Care Minion</span>
          </span>
        </button>
      </aside>

      {/* ---------------- card ---------------- */}
      <div className="pt-main">
        {!patient ? (
          <div className="pt-empty">
            <div className="pt-empty__art" aria-hidden="true">
              <IconGrid size={40} />
            </div>
            <h2>Build your first patient card</h2>
            <p>Bring a patient’s vitals, labs and medications together on one card.</p>
            <div className="pt-empty__actions">
              <button type="button" className="pt-button pt-button--primary" onClick={newCard}>
                <IconPlus size={16} />
                New patient card
              </button>
            </div>
          </div>
        ) : (
          <>
            <header className="pt-header" {...dragHandlers}>
              <div className="pt-header__top">
                <div className="pt-header__info">
                  <div className="pt-title-row">
                    {renaming && owned ? (
                      <input
                        className="pt-title-input"
                        aria-label="Patient card name"
                        defaultValue={patient.name}
                        autoFocus
                        onFocus={(e) => e.currentTarget.select()}
                        onBlur={(e) => {
                          const v = e.currentTarget.value.trim();
                          if (v) update(patient.id, { name: v });
                          setRenaming(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur();
                          if (e.key === 'Escape') {
                            e.currentTarget.value = patient.name;
                            e.currentTarget.blur();
                          }
                        }}
                      />
                    ) : (
                      <h2 className="pt-title">{patient.name}</h2>
                    )}
                    <TagDots tags={patient.tags} />
                    <MenuButton label={`${patient.name} menu`} items={titleItems} className="pt-icon-btn pt-icon-btn--caret">
                      <IconCaret size={20} />
                    </MenuButton>
                    <button
                      type="button"
                      className={`pt-icon-btn pt-pin${patient.pinned ? ' is-pinned' : ''}`}
                      aria-label={patient.pinned ? `Unpin ${patient.name}` : `Pin ${patient.name}`}
                      aria-pressed={patient.pinned}
                      onClick={() => togglePin(patient.id)}
                    >
                      <IconPin size={20} />
                    </button>
                  </div>
                  <div className="pt-subtitle">
                    <span className="pt-subtitle__location">{patient.location}</span>
                    <span aria-hidden="true">·</span>
                    {patient.tiles.length > 0 ? (
                      <button type="button" className="pt-refresh pt-refresh--card" onClick={() => refreshCard(patient)} disabled={cardRefreshing} aria-live="polite">
                        <span>{cardRefreshing ? 'Refreshing…' : refreshedLabel(cardTimes!.card, now)}</span>
                        {cardRefreshing ? <Spinner /> : <IconRefresh size={18} />}
                      </button>
                    ) : (
                      <span>No data yet</span>
                    )}
                    {autoRefresh[patient.id] && <span className="pt-chip">Auto refresh</span>}
                  </div>
                </div>
                <div className="pt-header__actions">
                  {owned && (
                    <button type="button" className={`pt-button${editing ? ' pt-button--primary' : ''}`} aria-pressed={editing} onClick={() => setEditing(!editing)}>
                      {!editing && <IconPencil size={18} />}
                      {editing ? 'Done' : 'Edit'}
                    </button>
                  )}
                  {patient.careTeam.length > 0 && (
                    <button type="button" className="pt-avatars-btn" aria-label={`Care team, ${patient.careTeam.length} people. Share`} onClick={() => setDialog({ kind: owned ? 'share' : 'info' })}>
                      <AvatarStack people={patient.careTeam} />
                    </button>
                  )}
                  <MenuButton label="Export" items={exportItems} align="right" className="pt-round-btn" disabled={!patient.tiles.length}>
                    <IconExport size={18} />
                  </MenuButton>
                </div>
              </div>

              <div className="pt-range">
                <div className="pt-segmented" role="tablist" aria-label="Time range">
                  {(['today', 'week', 'month'] as const).map((r) => (
                    <button key={r} type="button" role="tab" aria-selected={range === r} className={`pt-segmented__tab${range === r ? ' is-active' : ''}`} onClick={() => setRange(r)}>
                      {RANGE_LABEL[r]}
                    </button>
                  ))}
                  <span className="pt-segmented__sep" aria-hidden="true" />
                  <MenuButton label="More time ranges" items={rangeItems} className="pt-segmented__menu" align="left">
                    <IconHistory size={20} />
                  </MenuButton>
                </div>
                {range === 'year' && <span className="pt-chip">This year</span>}
              </div>
            </header>

            <div className={`pt-body${editing ? ' is-editing' : ''}`}>
              {patient.tiles.length === 0 ? (
                <div className="pt-empty pt-empty--card">
                  <div className="pt-empty__art" aria-hidden="true">
                    <IconGrid size={40} />
                  </div>
                  <h2>This card is empty</h2>
                  <p>Start from the vitals template, or ask Cara to build it for you.</p>
                  <div className="pt-empty__actions">
                    <button type="button" className="pt-button pt-button--primary" onClick={() => update(patient.id, { tiles: vitalsTemplate(patient.seed) })}>
                      Use vitals template
                    </button>
                    <button type="button" className="pt-button" onClick={() => setMinionOpen(true)}>
                      Ask Cara
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-grid" style={{ gridTemplateRows: `repeat(${gridRows(patient.tiles)}, 64px)` }}>
                  {patient.tiles.map((t) => (
                    <TileView
                      key={t.id}
                      tile={t}
                      range={range}
                      now={now}
                      refreshedAt={cardTimes!.tiles[t.id] ?? cardTimes!.card}
                      refreshing={cardRefreshing || !!refreshing[`${patient.id}/${t.id}`]}
                      editing={editing}
                      onRefresh={() => refreshTile(patient, t)}
                      onExport={(f) => runExport(f, t.label)}
                      onDuplicate={() => duplicateTile(patient, t)}
                      onDelete={() => deleteTile(patient, t)}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {minionOpen && <MinionPanel patient={patient} onClose={() => setMinionOpen(false)} />}

      {toast && (
        <div className="pt-toast" role="status" key={toast.id}>
          {toast.busy && <Spinner />}
          <span>{toast.message}</span>
          {toast.onCancel && (
            <button type="button" className="pt-toast__action" onClick={toast.onCancel}>
              Cancel
            </button>
          )}
        </div>
      )}

      {patient && dialog?.kind === 'info' && <InfoDialog patient={patient} onClose={() => setDialog(null)} />}
      {patient && dialog?.kind === 'share' && (
        <ShareDialog
          patient={patient}
          onClose={() => setDialog(null)}
          onCopy={() => {
            setDialog(null);
            showToast('Link copied');
          }}
        />
      )}
    </div>
  );
}
