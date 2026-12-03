/**
 * Patients app data. Every patient here is fictional demo data.
 *
 * A Patient Card is the patient's dashboard (the Reporting app's Report Card):
 * tiles on a 12-column fluid grid with 64px rows. Tiles snap to whole columns
 * and rows.
 */

export type Range = 'today' | 'week' | 'month' | 'year';

export const RANGE_LABEL: Record<Range, string> = { today: 'Today', week: 'Week', month: 'Month', year: 'This year' };
const COMPARE: Record<Range, string> = { today: 'vs yesterday', week: 'vs last week', month: 'vs last month', year: 'vs last year' };

export type TagColor = 'red' | 'green' | 'blue' | 'amber';
export interface Tag {
  name: string;
  color: TagColor;
}

export const TAGS = {
  cardiac: { name: 'Cardiac', color: 'red' },
  diabetes: { name: 'Diabetes', color: 'green' },
  postOp: { name: 'Post-op', color: 'blue' },
  respiratory: { name: 'Respiratory', color: 'amber' },
} satisfies Record<string, Tag>;

export interface Person {
  id: string;
  name: string;
  role: string;
  avatar: string;
}

export interface GridPlace {
  col: number; // 0–11
  row: number;
  w: number; // columns
  h: number; // rows
}

interface TileBase {
  id: string;
  label: string;
  place: GridPlace;
}

export interface Delta {
  dir: 'up' | 'down';
  pct: number;
  /** Clinically good or bad. Colour follows this, not the arrow. */
  good: boolean;
}

export type TileContent =
  | { kind: 'stat'; value: string; unit?: string; delta?: Delta; note?: string }
  | { kind: 'alert'; value: string; note: string }
  | { kind: 'chart'; unit: string; headline: string; points: { x: string; y: number }[]; yMax: number; step: number }
  | { kind: 'list'; rows: { primary: string; secondary: string; trailing: string; state: 'done' | 'due' | 'later' }[] }
  /** One source loaded and another failed. Named, so the person knows where to look. */
  | { kind: 'failed'; failed: string; loaded: string }
  | { kind: 'no-data'; hint: string }
  /** Placed on the card but not connected to any data yet. */
  | { kind: 'unbound' };

export type Tile = TileBase & { content: (range: Range) => TileContent };

export interface Patient {
  id: string;
  name: string;
  /** Ward / bed or clinic. */
  location: string;
  tags: Tag[];
  pinned: boolean;
  owner: 'me' | Person;
  careTeam: Person[];
  tiles: Tile[];
  /** Drives the demo numbers, so every patient looks different. */
  seed: number;
  createdAt: number;
}

const av = (hash: string) => `assets/avatar-${hash}.png`;

export const PEOPLE: Person[] = [
  { id: 'nadia', name: 'Dr Nadia Rahman', role: 'Cardiologist', avatar: av('72b33') },
  { id: 'kofi', name: 'Kofi Mensah', role: 'Charge nurse', avatar: av('a156c') },
  { id: 'lena', name: 'Lena Weber', role: 'Pharmacist', avatar: av('d8211') },
  { id: 'arjun', name: 'Dr Arjun Mehta', role: 'Endocrinologist', avatar: av('5397d') },
  { id: 'sofia', name: 'Sofia Rossi', role: 'Physiotherapist', avatar: av('38800') },
  { id: 'james', name: 'James Okafor', role: 'Dietitian', avatar: av('75f92') },
];

/* ---------------- demo numbers ---------------- */

function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const RANGE_SALT: Record<Range, number> = { today: 1, week: 7, month: 31, year: 365 };

const X_LABELS: Record<Range, string[]> = {
  today: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'],
  week: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  month: ['1', '5', '10', '15', '20', '25', '30'],
  year: ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov', 'Dec'],
};

function series(seed: number, range: Range, base: number, spread: number) {
  const r = rng(seed * 101 + RANGE_SALT[range]);
  return X_LABELS[range].map((x) => ({ x, y: Math.round((base + (r() - 0.5) * 2 * spread) * 10) / 10 }));
}

function delta(seed: number, range: Range, upIsGood: boolean): Delta {
  const r = rng(seed * 13 + RANGE_SALT[range]);
  const dir = r() > 0.5 ? 'up' : 'down';
  return { dir, pct: Math.round((1 + r() * 8) * 10) / 10, good: (dir === 'up') === upIsGood };
}

/** The comparison period a delta is measured against, e.g. "vs last week". */
export const compareLabel = (range: Range) => COMPARE[range];

/* ---------------- tiles ---------------- */

const place = (col: number, row: number, w: number, h: number): GridPlace => ({ col, row, w, h });

/** The standard vitals template: what "Browse templates" applies to an empty card. */
export function vitalsTemplate(seed: number): Tile[] {
  const r = rng(seed);
  const hr = Math.round(64 + r() * 22);
  const sys = Math.round(112 + r() * 26);
  const dia = Math.round(70 + r() * 16);
  const spo2 = Math.round(94 + r() * 5);
  const alerts = Math.round(1 + r() * 3);
  const glucose = Math.round((5.6 + r() * 3) * 10) / 10;
  const weight = Math.round((58 + r() * 30) * 10) / 10;
  const temp = Math.round((36.4 + r() * 1.2) * 10) / 10;

  return [
    { id: 'hr', label: 'Heart rate', place: place(0, 0, 3, 2), content: (range) => ({ kind: 'stat', value: String(hr + (range === 'today' ? 0 : -2)), unit: 'bpm', delta: delta(seed + 1, range, false) }) },
    { id: 'bp', label: 'Blood pressure', place: place(3, 0, 3, 2), content: (range) => ({ kind: 'stat', value: `${sys}/${dia}`, unit: 'mmHg', delta: delta(seed + 2, range, false) }) },
    { id: 'spo2', label: 'Oxygen saturation', place: place(6, 0, 3, 2), content: () => ({ kind: 'stat', value: `${spo2}%`, note: spo2 >= 95 ? 'Within target' : 'Below 95% target' }) },
    { id: 'alerts', label: 'Lab alerts', place: place(9, 0, 3, 2), content: () => ({ kind: 'alert', value: String(alerts), note: 'Needs review' }) },
    {
      id: 'hr-trend',
      label: 'Heart rate',
      place: place(0, 2, 6, 5),
      content: (range) => {
        const points = series(seed + 3, range, hr, 14);
        return { kind: 'chart', unit: 'bpm', headline: String(Math.round(points.reduce((s, p) => s + p.y, 0) / points.length)), points, yMax: 120, step: 20 };
      },
    },
    {
      id: 'glucose-trend',
      label: 'Blood glucose',
      place: place(6, 2, 6, 5),
      content: (range) => {
        const points = series(seed + 4, range, glucose, 2.2);
        return { kind: 'chart', unit: 'mmol/L', headline: String(points[points.length - 1].y), points, yMax: 14, step: 2 };
      },
    },
    {
      id: 'meds',
      label: 'Medications today',
      place: place(0, 7, 6, 4),
      content: () => ({
        kind: 'list',
        rows: [
          { primary: 'Metformin 500 mg', secondary: 'Oral · with breakfast', trailing: '08:00', state: 'done' },
          { primary: 'Lisinopril 10 mg', secondary: 'Oral · once daily', trailing: '12:00', state: 'due' },
          { primary: 'Atorvastatin 20 mg', secondary: 'Oral · at night', trailing: '21:00', state: 'later' },
          { primary: 'Enoxaparin 40 mg', secondary: 'Subcutaneous', trailing: '22:00', state: 'later' },
        ],
      }),
    },
    { id: 'weight', label: 'Weight', place: place(6, 7, 3, 2), content: (range) => ({ kind: 'stat', value: String(weight), unit: 'kg', delta: delta(seed + 5, range, false) }) },
    { id: 'temp', label: 'Temperature', place: place(9, 7, 3, 2), content: () => ({ kind: 'stat', value: String(temp), unit: '°C', note: temp >= 37.5 ? 'Raised' : 'Normal' }) },
    { id: 'sleep', label: 'Sleep', place: place(6, 9, 3, 2), content: () => ({ kind: 'failed', failed: 'Wearable', loaded: 'Ward notes' }) },
    { id: 'steps', label: 'Steps', place: place(9, 9, 3, 2), content: (range) => ({ kind: 'no-data', hint: `No steps recorded ${range === 'today' ? 'today' : `this ${range}`}` }) },
    { id: 'fluids', label: 'Fluid balance', place: place(0, 11, 12, 2), content: () => ({ kind: 'unbound' }) },
  ];
}

/** How many rows the tiles take up. */
export const gridRows = (tiles: Tile[]) => Math.max(0, ...tiles.map((t) => t.place.row + t.place.h));

/* ---------------- patients ---------------- */

const [nadia, kofi, lena, arjun, sofia, james] = PEOPLE;

function patient(id: string, name: string, location: string, tags: Tag[], seed: number, extra: Partial<Patient> = {}): Patient {
  return { id, name, location, tags, pinned: false, owner: 'me', careTeam: [nadia, kofi, lena], tiles: vitalsTemplate(seed), seed, createdAt: seed, ...extra };
}

export function seedPatients(): Patient[] {
  return [
    patient('amara', 'Amara Perera', 'Ward 4B · Bed 12', [TAGS.cardiac, TAGS.diabetes], 11, { pinned: true, careTeam: [nadia, kofi, lena, arjun, sofia, james] }),
    patient('ravi', 'Ravi Jayasuriya', 'Ward 2A · Bed 3', [TAGS.respiratory], 23, { pinned: true }),
    patient('grace', 'Grace Holloway', 'Ward 6 · Bed 8', [TAGS.postOp], 37, { careTeam: [sofia, kofi] }),
    patient('tomas', 'Tomás Alvarez', 'Cardiology clinic', [TAGS.cardiac, TAGS.respiratory], 41),
    patient('hana', 'Hana Sato', 'Diabetes clinic', [TAGS.diabetes], 53, { careTeam: [arjun, james] }),
    patient('elijah', 'Elijah Brown', 'Ward 4B · Bed 2', [], 67),
    patient('oliver', 'Oliver Grant', 'Ward 1 · Bed 5', [TAGS.postOp], 71, { owner: nadia, pinned: true }),
    patient('ines', 'Inés Duarte', 'Respiratory clinic', [TAGS.respiratory], 83, { owner: arjun }),
  ];
}

export const isMine = (p: Patient) => p.owner === 'me';

/* ---------------- time ---------------- */

export function refreshedLabel(at: number, now: number) {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 45) return 'Refreshed just now';
  const m = Math.round(s / 60);
  if (m < 60) return `Refreshed ${m}m ago`;
  return `Refreshed ${Math.round(m / 60)}h ago`;
}
