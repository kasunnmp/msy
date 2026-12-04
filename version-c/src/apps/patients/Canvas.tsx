import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { needsYou, patientNeedsYou, SPECIALTY_LABEL, touchpointCount, type EOC, type Patient, type Person, type Specialty, type Touchpoint, type TouchpointKind } from './data';
import {
  IconAlertCircle,
  IconArrow,
  IconBone,
  IconCalendar,
  IconChat,
  IconCheck,
  IconClock,
  IconCross,
  IconDrop,
  IconFit,
  IconFlask,
  IconHeart,
  IconLungs,
  IconMinus,
  IconPhone,
  IconPill,
  IconPlus,
  IconScalpel,
  IconScan,
} from './icons';

/* ---------------- layout (canvas units) ---------------- */

const PATIENT = { x: 0, w: 320, h: 318 };
const EOC_COL = { x: 376, w: 304, h: 106 };
const TP_COL = { x: 736, w: 296, h: 106 };
const GAP = 12;
/** Where the connector bus runs, between two columns. */
const BUS = 30;
const WIDTH = TP_COL.x + TP_COL.w;

const columnHeight = (n: number, h: number) => (n ? n * h + (n - 1) * GAP : 0);

export function layout(patient: Patient, selected: EOC | null) {
  const n = Math.max(1, patient.eocs.length); // An empty card still shows one placeholder.
  const eocH = columnHeight(n, EOC_COL.h);
  const top = Math.max(PATIENT.h, eocH);
  const patientY = (top - PATIENT.h) / 2;
  const eocY = (top - eocH) / 2;
  const eocs = patient.eocs.map((e, i) => ({ eoc: e, x: EOC_COL.x, y: eocY + i * (EOC_COL.h + GAP) }));
  const sel = eocs.find((e) => e.eoc === selected) ?? null;
  const tps = selected?.touchpoints ?? [];
  const tpH = columnHeight(tps.length, TP_COL.h);
  const selCenter = sel ? sel.y + EOC_COL.h / 2 : 0;
  const tpY = Math.max(0, selCenter - tpH / 2);
  const touchpoints = tps.map((t, i) => ({ tp: t, x: TP_COL.x, y: tpY + i * (TP_COL.h + GAP) }));
  const height = Math.max(top, tpY + tpH);
  return { patientY, eocY, eocs, sel, touchpoints, height, width: WIDTH };
}

/** A connector: across from the source, along the bus, then into the target, with rounded corners. */
function link(sx: number, sy: number, bx: number, cx: number, cy: number) {
  const d = cy - sy;
  if (Math.abs(d) < 1) return `M${sx},${sy} H${cx}`;
  const r = Math.min(8, Math.abs(d) / 2);
  const s = Math.sign(d);
  return `M${sx},${sy} H${bx - r} Q${bx},${sy} ${bx},${sy + s * r} V${cy - s * r} Q${bx},${cy} ${bx + r},${cy} H${cx}`;
}

/* ---------------- small pieces ---------------- */

/** ==text== is highlighted. */
export function Highlighted({ text }: { text: string }) {
  const parts = text.split(/==(.+?)==/g);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <mark key={i} className="pt-mark">
            {p}
          </mark>
        ) : (
          p
        ),
      )}
    </>
  );
}

type Tone = 'blue' | 'green' | 'red' | 'grey';

function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`pt-badge pt-badge--${tone}`}>
      {tone === 'blue' && <span className="pt-badge__ring" aria-hidden="true" />}
      {tone === 'green' && <IconCheck size={13} />}
      {tone === 'red' && <IconAlertCircle size={13} />}
      {children}
    </span>
  );
}

const SPECIALTY_ICON: Record<Specialty, (p: { size?: number }) => JSX.Element> = {
  cardiology: IconHeart,
  endocrinology: IconDrop,
  orthopaedics: IconBone,
  respiratory: IconLungs,
  acute: IconCross,
};

export const KIND_LABEL: Record<TouchpointKind, string> = {
  lab: 'Lab result',
  visit: 'Appointment',
  medication: 'Medication',
  call: 'Phone call',
  message: 'Message',
  imaging: 'Imaging',
  procedure: 'Procedure',
};

const KIND_ICON: Record<TouchpointKind, (p: { size?: number }) => JSX.Element> = {
  lab: IconFlask,
  visit: IconCalendar,
  medication: IconPill,
  call: IconPhone,
  message: IconChat,
  imaging: IconScan,
  procedure: IconScalpel,
};

function Mini({ person }: { person: Person }) {
  return <img className="pt-mini" src={person.avatar} alt="" />;
}

const initials = (name: string) =>
  name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('');

/* ---------------- nodes ---------------- */

function PatientNode({ patient, y }: { patient: Patient; y: number }) {
  const waiting = patientNeedsYou(patient);
  const lead = patient.eocs.find((e) => e.status === 'active')?.lead ?? patient.careTeam[0];
  const status = { admitted: ['blue', 'Admitted'], outpatient: ['grey', 'Outpatient'], discharged: ['green', 'Discharged'] }[patient.status] as [Tone, string];
  return (
    <article className="pt-node pt-node--patient" style={{ left: PATIENT.x, top: y, width: PATIENT.w, height: PATIENT.h }} aria-label={`${patient.name}, patient`}>
      <div className="pt-node__head">
        <span className="pt-patient-avatar" aria-hidden="true">
          {initials(patient.name)}
        </span>
        <div className="pt-node__titles">
          <h3 className="pt-node__title pt-node__title--lg">{patient.name}</h3>
          <p className="pt-node__sub">
            {patient.age ? `${patient.age} years · ${patient.sex}` : 'Details not added'}
          </p>
        </div>
        <Badge tone={status[0]}>{status[1]}</Badge>
      </div>
      <p className="pt-patient-summary">
        <Highlighted text={patient.summary} />
      </p>
      <dl className="pt-patient-facts">
        <dt>MRN</dt>
        <dd className="pt-patient-facts__mono">{patient.mrn}</dd>
        <dt>Location</dt>
        <dd>{patient.location}</dd>
        <dt>Allergies</dt>
        <dd>{patient.allergies.length ? patient.allergies.map((a) => <span key={a} className="pt-allergy">{a}</span>) : 'None known'}</dd>
        <dt>Care lead</dt>
        <dd className="pt-patient-facts__person">
          {lead ? (
            <>
              <Mini person={lead} />
              {lead.name}
            </>
          ) : (
            'Not assigned'
          )}
        </dd>
      </dl>
      <footer className="pt-node__footer">
        <span className={`pt-node__meta${waiting ? ' is-alert' : ''}`}>
          {waiting ? <IconAlertCircle size={15} /> : <IconCheck size={15} />}
          {waiting ? `${waiting} need${waiting === 1 ? 's' : ''} you` : 'Nothing needs you'}
        </span>
        <span className="pt-node__stats">
          <b>{patient.eocs.length}</b> episodes · {touchpointCount(patient)} touchpoints
        </span>
      </footer>
    </article>
  );
}

function EOCNode({ eoc, x, y, selected, onSelect, onOpen }: { eoc: EOC; x: number; y: number; selected: boolean; onSelect: () => void; onOpen: () => void }) {
  const waiting = needsYou(eoc);
  const scheduled = eoc.touchpoints.filter((t) => t.status === 'scheduled').length;
  const Icon = SPECIALTY_ICON[eoc.specialty];
  // Episodes that need nothing and are not open on the canvas step back.
  const dim = !selected && waiting === 0;
  return (
    <>
    <button
      type="button"
      className={`pt-node pt-node--eoc pt-node--${eoc.specialty}${selected ? ' is-selected' : ''}${dim ? ' is-dim' : ''}`}
      style={{ left: x, top: y, width: EOC_COL.w, height: EOC_COL.h }}
      aria-pressed={selected}
      aria-label={`${eoc.title}, ${eoc.status === 'active' ? 'active' : 'closed'} episode of care${waiting ? `, ${waiting} needs you` : ''}. Show touchpoints`}
      onClick={onSelect}
      onDoubleClick={onOpen}
    >
      <span className="pt-node__head">
        <span className="pt-node__icon" aria-hidden="true">
          <Icon size={16} />
        </span>
        <span className="pt-node__titles">
          <span className="pt-node__title">{eoc.title}</span>
          <span className="pt-node__sub">
            {SPECIALTY_LABEL[eoc.specialty]} · {eoc.lead.short}
          </span>
        </span>
        {eoc.status === 'active' ? <Badge tone="blue">Active</Badge> : <Badge tone="green">Closed</Badge>}
      </span>
      <span className="pt-node__desc">
        <Mini person={eoc.lead} />
        <span className="pt-node__desc-text">
          <Highlighted text={eoc.summary} />
        </span>
      </span>
      <span className="pt-node__footer">
        <span className={`pt-node__meta${waiting ? ' is-alert' : ''}`}>
          {waiting ? <IconAlertCircle size={15} /> : scheduled ? <IconClock size={15} /> : <IconCheck size={15} />}
          {waiting ? `${waiting} needs you` : scheduled ? `${scheduled} scheduled` : `All ${eoc.touchpoints.length} done`}
        </span>
        <span className="pt-node__stats">
          <b>{eoc.touchpoints.length}</b> touchpoints · {eoc.since}
        </span>
      </span>
    </button>
    {/* Opens the episode's record page. Shows on hover, focus and when selected. */}
    <button
      type="button"
      className={`pt-node-open${selected ? ' is-visible' : ''}`}
      style={{ left: x + EOC_COL.w - 14, top: y - 12 }}
      aria-label={`Open ${eoc.title}`}
      title="Open"
      onClick={onOpen}
    >
      <IconArrow dir="up" size={14} />
    </button>
    </>
  );
}

function TouchpointNode({ tp, x, y, index, onOpen }: { tp: Touchpoint; x: number; y: number; index: number; onOpen: () => void }) {
  const Icon = KIND_ICON[tp.kind];
  const badge = { done: <Badge tone="green">Done</Badge>, scheduled: <Badge tone="blue">Scheduled</Badge>, review: <Badge tone="red">Review</Badge> }[tp.status];
  return (
    <button
      type="button"
      className={`pt-node pt-node--tp pt-node--${tp.kind}${tp.status === 'review' ? ' is-review' : ''}`}
      style={{ left: x, top: y, width: TP_COL.w, height: TP_COL.h, animationDelay: `${index * 40}ms` }}
      aria-label={`${KIND_LABEL[tp.kind]}: ${tp.title}. Open`}
      onClick={onOpen}
    >
      <span className="pt-node__head">
        <span className="pt-node__icon" aria-hidden="true">
          <Icon size={16} />
        </span>
        <span className="pt-node__titles">
          <span className="pt-node__title">{tp.title}</span>
          <span className="pt-node__sub">{KIND_LABEL[tp.kind]}</span>
        </span>
        {badge}
      </span>
      <span className="pt-node__desc">
        <span className="pt-node__desc-text">
          <Highlighted text={tp.detail} />
        </span>
      </span>
      <span className="pt-node__footer">
        <span className="pt-node__stats">
          <b>{tp.when}</b>
        </span>
        <span className="pt-node__by">
          <Mini person={tp.by} />
          {tp.by.short}
        </span>
      </span>
    </button>
  );
}

/* ---------------- canvas ---------------- */

interface View {
  x: number;
  y: number;
  k: number;
}

const MIN_K = 0.4;
const MAX_K = 1.6;
const PAD = 28;

interface CanvasProps {
  patient: Patient;
  selectedId: string | null;
  onSelect: (eocId: string) => void;
  /** Open an episode, or one of its touchpoints, on its record page. */
  onOpen: (eocId: string, tpId?: string) => void;
  busy?: boolean;
}

/**
 * The patient canvas: the patient card, linked to each Episode of Care, and the
 * selected episode linked to its touchpoints. Drag the empty space to pan;
 * scroll to pan, ⌘/Ctrl + scroll or the controls to zoom.
 */
export function PatientCanvas({ patient, selectedId, onSelect, onOpen, busy }: CanvasProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 988, h: 520 });
  const [view, setView] = useState<View>({ x: PAD, y: PAD, k: 1 });
  const pan = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  const selected = patient.eocs.find((e) => e.id === selectedId) ?? null;
  const L = layout(patient, selected);

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (width && height) setSize({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = useCallback(() => {
    const k = Math.max(MIN_K, Math.min(1, (size.w - PAD * 2) / L.width, (size.h - PAD * 2) / L.height));
    setView({ k, x: Math.max(PAD, (size.w - L.width * k) / 2), y: Math.max(PAD, (size.h - L.height * k) / 2) });
  }, [size.w, size.h, L.width, L.height]);

  // Fit when another patient opens, or the window changes size.
  useEffect(fit, [patient.id, size.w, size.h]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomAt = useCallback((factor: number, cx: number, cy: number) => {
    setView((v) => {
      const k = Math.min(MAX_K, Math.max(MIN_K, v.k * factor));
      return { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
    });
  }, []);

  // Wheel: pan, or zoom with ⌘/Ctrl (also trackpad pinch). Not passive, so the page does not scroll.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect();
        zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
      } else {
        setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const eocLinks = L.eocs.map((e) => link(PATIENT.x + PATIENT.w, L.patientY + PATIENT.h / 2, PATIENT.x + PATIENT.w + BUS, e.x, e.y + EOC_COL.h / 2));
  const tpLinks = L.sel ? L.touchpoints.map((t) => link(EOC_COL.x + EOC_COL.w, L.sel!.y + EOC_COL.h / 2, EOC_COL.x + EOC_COL.w + BUS, t.x, t.y + TP_COL.h / 2)) : [];

  const center = { x: size.w / 2, y: size.h / 2 };
  const grid = 16 * view.k;

  return (
    <div
      ref={viewport}
      className={`pt-canvas${busy ? ' is-busy' : ''}`}
      role="region"
      aria-label={`${patient.name} canvas`}
      style={{ backgroundSize: `${grid}px ${grid}px`, backgroundPosition: `${view.x}px ${view.y}px` }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.pt-node, .pt-node-open, .pt-zoom')) return;
        pan.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
        e.currentTarget.setPointerCapture?.(e.pointerId);
        e.currentTarget.classList.add('is-panning');
      }}
      onPointerMove={(e) => {
        const p = pan.current;
        if (p) setView((v) => ({ ...v, x: p.vx + e.clientX - p.x, y: p.vy + e.clientY - p.y }));
      }}
      onPointerUp={(e) => {
        pan.current = null;
        e.currentTarget.classList.remove('is-panning');
      }}
      onPointerCancel={(e) => {
        pan.current = null;
        e.currentTarget.classList.remove('is-panning');
      }}
    >
      <div className="pt-world" style={{ width: L.width, height: L.height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
        <svg className="pt-links" width={L.width} height={L.height} aria-hidden="true">
          {eocLinks.map((d, i) => (
            <path key={`e${i}`} d={d} className={`pt-link${L.eocs[i].eoc === selected ? ' is-active' : ''}`} />
          ))}
          {tpLinks.map((d, i) => (
            <path key={`t${selected!.id}${i}`} d={d} className="pt-link is-active pt-link--enter" />
          ))}
          {/* Handles where links leave a card. */}
          {L.eocs.length > 0 && <circle className="pt-handle" cx={PATIENT.x + PATIENT.w} cy={L.patientY + PATIENT.h / 2} r={4} />}
          {L.sel && tpLinks.length > 0 && <circle className="pt-handle" cx={EOC_COL.x + EOC_COL.w} cy={L.sel.y + EOC_COL.h / 2} r={4} />}
        </svg>

        <PatientNode patient={patient} y={L.patientY} />

        {L.eocs.map(({ eoc, x, y }) => (
          <EOCNode key={eoc.id} eoc={eoc} x={x} y={y} selected={eoc === selected} onSelect={() => onSelect(eoc.id)} onOpen={() => onOpen(eoc.id)} />
        ))}
        {patient.eocs.length === 0 && (
          <div className="pt-node pt-node--placeholder" style={{ left: EOC_COL.x, top: L.eocY, width: EOC_COL.w, height: EOC_COL.h }}>
            <strong>No episodes of care yet</strong>
            <span>Ask Cara to open one, or add it from a referral.</span>
          </div>
        )}

        <div className="pt-tp-col" key={selected?.id ?? 'none'}>
          {L.touchpoints.map(({ tp, x, y }, i) => (
            <TouchpointNode key={tp.id} tp={tp} x={x} y={y} index={i} onOpen={() => onOpen(selected!.id, tp.id)} />
          ))}
        </div>
      </div>

      <div className="pt-zoom" role="group" aria-label="Zoom">
        <button type="button" className="pt-zoom__btn" aria-label="Zoom out" onClick={() => zoomAt(1 / 1.2, center.x, center.y)} disabled={view.k <= MIN_K + 1e-3}>
          <IconMinus size={16} />
        </button>
        <button type="button" className="pt-zoom__value" aria-label={`Zoom ${Math.round(view.k * 100)}%. Reset to 100%`} onClick={() => zoomAt(1 / view.k, center.x, center.y)}>
          {Math.round(view.k * 100)}%
        </button>
        <button type="button" className="pt-zoom__btn" aria-label="Zoom in" onClick={() => zoomAt(1.2, center.x, center.y)} disabled={view.k >= MAX_K - 1e-3}>
          <IconPlus size={16} />
        </button>
        <span className="pt-zoom__sep" aria-hidden="true" />
        <button type="button" className="pt-zoom__btn" aria-label="Fit to screen" onClick={fit}>
          <IconFit size={16} />
        </button>
      </div>
    </div>
  );
}
