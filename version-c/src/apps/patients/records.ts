/**
 * The record page: an Episode of Care or a touchpoint opened for editing.
 * Its content is split into section cards, laid out in columns on a canvas.
 * All content is fictional demo data.
 */
import { SPECIALTY_LABEL, type EOC, type Patient, type Specialty, type Touchpoint } from './data';

export type Tone = 'blue' | 'green' | 'red' | 'grey' | 'amber';

export interface ListItem {
  id: string;
  title: string;
  detail: string;
  date: string;
  tag?: string;
  tone?: Tone;
  /** Checklist items only. */
  done?: boolean;
}

export type SectionKind =
  /** The record's own fields; Edit changes the record on the patient canvas too. */
  | 'details'
  /** Counts, the summary and a sticky note. */
  | 'summary'
  /** A touchpoint's result, with values. */
  | 'findings'
  /** An episode's touchpoints; each opens. */
  | 'touchpoints'
  /** The episode a touchpoint belongs to. */
  | 'episode'
  | 'team'
  /** Items you can add to and delete from. */
  | 'list'
  | 'checklist'
  | 'log';

export interface Section {
  id: string;
  title: string;
  kind: SectionKind;
  items: ListItem[];
  updatedAt: number;
}

export interface RecordDoc {
  key: string;
  sections: Record<string, Section>;
  /** Section ids per column, top to bottom. */
  columns: string[][];
  /** The layout it started with, for Tidy up. */
  initial: string[][];
  sticky: string;
}

export type RecordRef = { kind: 'eoc'; eocId: string } | { kind: 'tp'; eocId: string; tpId: string };

export const recordKey = (patientId: string, r: RecordRef) => (r.kind === 'eoc' ? `${patientId}/${r.eocId}` : `${patientId}/${r.eocId}/${r.tpId}`);

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

let uid = 0;
export const newId = () => `i${++uid}`;

const item = (title: string, detail: string, date: string, tag?: string, tone?: Tone, done?: boolean): ListItem => ({ id: newId(), title, detail, date, tag, tone, done });

/* ---------------- episode content by specialty ---------------- */

const PLAN: Record<Specialty, ListItem[]> = {
  acute: [
    item('Repeat troponin at 12 hours', 'Escalate to cardiology if still rising', 'Today', 'Clinical', 'blue'),
    item('Continuous ECG monitoring', 'Telemetry bed, alert on ST changes', '1 Dec', 'Nursing', 'grey', true),
    item('Echo before discharge', 'Check left ventricle function', 'Tomorrow', 'Imaging', 'blue'),
  ],
  endocrinology: [
    item('HbA1c below 7% in 3 months', 'Recheck in March', 'Mar 2027', 'Goal', 'green'),
    item('Tolerates Metformin 1 g', 'Ask about stomach upset at review', '12 Dec', 'Clinical', 'blue'),
    item('Annual foot and eye checks', 'Both done this year', 'Aug', 'Screening', 'grey', true),
  ],
  cardiology: [
    item('Home BP below 135/85', 'Twice-daily readings for a week each month', 'Ongoing', 'Goal', 'green'),
    item('Kidney function yearly', 'On an ACE inhibitor', '15 Nov', 'Lab', 'grey', true),
  ],
  orthopaedics: [
    item('Walk unaided', 'Physio twice a week', 'Week 6', 'Goal', 'green', true),
    item('Knee flexion 110°', 'Reached at 6 weeks', 'Mar 2025', 'Physio', 'grey', true),
  ],
  respiratory: [
    item('Wean oxygen to room air', 'Target SpO₂ 88–92%', 'This week', 'Goal', 'green'),
    item('Inhaler technique check', 'Before discharge', 'Discharge', 'Nursing', 'blue'),
    item('Pulmonary rehab referral', 'Community team', 'After discharge', 'Referral', 'grey'),
  ],
};

const MEDS: Record<Specialty, ListItem[]> = {
  acute: [
    item('Aspirin 75 mg', 'Once daily, oral', '1 Dec', 'Active', 'green'),
    item('Enoxaparin 40 mg', 'Once daily, subcutaneous', '1 Dec', 'Active', 'green'),
  ],
  endocrinology: [
    item('Metformin 1 g', 'Twice daily with meals', '28 Nov', 'Changed', 'amber'),
    item('Atorvastatin 20 mg', 'At night', 'Mar 2024', 'Repeat', 'blue'),
  ],
  cardiology: [item('Lisinopril 10 mg', 'Once daily', 'Jun 2022', 'Repeat', 'blue')],
  orthopaedics: [item('Paracetamol 1 g', 'Up to four times daily, as needed', 'Feb 2025', 'Stopped', 'grey')],
  respiratory: [
    item('Prednisolone 30 mg', 'Once daily for 5 days', '29 Nov', 'Course', 'amber'),
    item('Tiotropium inhaler', 'Once daily', '2023', 'Repeat', 'blue'),
  ],
};

const NOTES: Record<Specialty, ListItem[]> = {
  acute: [item('Pain settled overnight', 'No chest pain since 02:00; resting comfortably', '2 Dec', 'Nursing', 'blue')],
  endocrinology: [item('Diet discussed', 'Keen to try the low-GI plan; daughter cooks most meals', '28 Nov', 'Clinical', 'blue')],
  cardiology: [item('Prefers morning appointments', 'Works afternoons', 'Jun 2024', 'Admin', 'grey')],
  orthopaedics: [item('Discharge summary sent', 'Copied to the GP', 'Feb 2025', 'Comms', 'blue')],
  respiratory: [item('Smoking cessation offered', 'Accepted a referral', '30 Nov', 'Clinical', 'blue')],
};

const clone = (items: ListItem[]) => items.map((i) => ({ ...i, id: newId() }));

/* ---------------- touchpoint content ---------------- */

/** Values shown with a lab result. */
const VALUES: Record<string, [string, string][]> = {
  'Troponin (repeat)': [
    ['Result', '38 ng/L'],
    ['At 6 hours', '22 ng/L'],
    ['Normal', 'Below 14 ng/L'],
  ],
  HbA1c: [
    ['Result', '8.1%'],
    ['August', '7.6%'],
    ['Target', 'Below 7%'],
  ],
  'Kidney function': [
    ['eGFR', '74'],
    ['Potassium', '4.3 mmol/L'],
    ['Creatinine', '82 µmol/L'],
  ],
  'Blood gas': [
    ['pCO₂', '6.9 kPa'],
    ['pH', '7.37'],
    ['pO₂', '8.4 kPa'],
  ],
  Haemoglobin: [
    ['Result', '98 g/L'],
    ['Before surgery', '121 g/L'],
    ['Normal', '115–165 g/L'],
  ],
};

export const touchpointValues = (tp: Touchpoint) => VALUES[tp.title] ?? [];

function followUps(tp: Touchpoint): ListItem[] {
  if (tp.status === 'review') return [item('Review the result', `Sign off the ${tp.title} result`, 'Today', 'Needs you', 'red'), item('Tell the patient', 'Phone or at the next visit', 'This week', 'Comms', 'blue')];
  if (tp.status === 'scheduled') return [item('Send a reminder', 'SMS the day before', 'Day before', 'Reception', 'blue'), item('Confirm transport', 'Ask at the reminder call', 'Day before', 'Admin', 'grey')];
  return [item('File to the record', 'Done automatically', tp.when, 'Admin', 'grey', true)];
}

function attachments(tp: Touchpoint): ListItem[] {
  const files: Partial<Record<Touchpoint['kind'], ListItem[]>> = {
    lab: [item(`${tp.title} report.pdf`, 'From the hospital lab', tp.when, 'PDF', 'grey')],
    imaging: [item(`${tp.title} images`, '2 images, with report', tp.when, 'DICOM', 'grey')],
    procedure: [item('Consent form.pdf', 'Signed by the patient', tp.when, 'PDF', 'grey')],
    message: [item('Meal plan.pdf', 'Sent to the patient app', tp.when, 'PDF', 'grey')],
  };
  return files[tp.kind] ?? [];
}

/* ---------------- building a record ---------------- */

const section = (id: string, title: string, kind: SectionKind, items: ListItem[], ago: number, now: number): Section => ({ id, title, kind, items, updatedAt: now - ago });

export function eocDoc(patient: Patient, eoc: EOC, now = Date.now()): RecordDoc {
  const sections = [
    section('details', 'Episode', 'details', [], 2 * DAY, now),
    section('team', 'Care team', 'team', [], 7 * DAY, now),
    section('summary', 'Summary', 'summary', [], 5 * MIN, now),
    section('touchpoints', 'Touchpoints', 'touchpoints', [], 2 * DAY, now),
    section('log', 'Activity log', 'log', eoc.touchpoints.map((t) => item(`Recorded ${t.title}`, `${eoc.title} · by ${t.by.short}`, t.when)), 0, now),
    section('plan', 'Care plan', 'checklist', clone(PLAN[eoc.specialty]), 3 * DAY, now),
    section('meds', 'Medications', 'list', clone(MEDS[eoc.specialty]), 14 * DAY, now),
    section('notes', 'Notes', 'list', clone(NOTES[eoc.specialty]), DAY, now),
  ];
  const columns = [['details', 'team'], ['summary', 'touchpoints', 'log'], ['plan', 'meds', 'notes']];
  return {
    key: `${patient.id}/${eoc.id}`,
    sections: Object.fromEntries(sections.map((s) => [s.id, s])),
    columns,
    initial: columns.map((c) => [...c]),
    sticky: patient.allergies.length ? `${patient.allergies.join(', ')} allergy` : '',
  };
}

export function tpDoc(patient: Patient, eoc: EOC, tp: Touchpoint, now = Date.now()): RecordDoc {
  const sections = [
    section('details', 'Touchpoint', 'details', [], 2 * DAY, now),
    section('episode', 'Episode of care', 'episode', [], 2 * DAY, now),
    section('findings', tp.kind === 'lab' ? 'Result' : 'Findings', 'findings', [], 3 * HOUR, now),
    section('log', 'Activity log', 'log', [item(`Recorded ${tp.title}`, `by ${tp.by.name}`, tp.when)], 0, now),
    section('actions', 'Follow-ups', 'checklist', followUps(tp), DAY, now),
    section('notes', 'Notes', 'list', [], DAY, now),
    section('files', 'Attachments', 'list', attachments(tp), 3 * DAY, now),
  ];
  const columns = [['details', 'episode'], ['findings', 'log'], ['actions', 'notes', 'files']];
  return {
    key: `${patient.id}/${eoc.id}/${tp.id}`,
    sections: Object.fromEntries(sections.map((s) => [s.id, s])),
    columns,
    initial: columns.map((c) => [...c]),
    sticky: patient.allergies.length ? `${patient.allergies.join(', ')} allergy` : '',
  };
}

export const eocSubtitle = (e: EOC) => `${SPECIALTY_LABEL[e.specialty]} · ${e.lead.name}`;

export function updatedLabel(at: number, now: number) {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 45) return 'Updated just now';
  const m = Math.round(s / 60);
  if (m < 60) return `Updated ${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `Updated ${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `Updated ${d} day${d === 1 ? '' : 's'} ago`;
  const w = Math.round(d / 7);
  return `Updated ${w} week${w === 1 ? '' : 's'} ago`;
}

/** Today's date as the cards show it, e.g. "4 Dec". */
export const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
