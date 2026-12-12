/*
 * Scouting config — EDIT THIS FILE EACH SEASON.
 *
 * The Pit form, the Match form and the Dashboard all read this file, so the
 * fields listed here are the fields that get scouted, sent in the QR code,
 * averaged and exported.
 *
 * MATCH fields are the questions on the website's match.html. Their point
 * values are placeholders: replace them with the real ones from the game manual.
 *
 * PIT fields match the website's pit.html form.
 *
 * Field types:
 *   count  – a number of game pieces / actions (0, 1, 2 …). Points = count × points.
 *   bool   – yes / no. Points = points if yes.
 *   choice – pick one option. Each option can carry its own points.
 *   multi  – pick any number of options ("Select all").
 *   rating – 1 … max (default 5). No points; averaged on the dashboard.
 *   text   – free text.
 *
 * `phase` puts a scoring field into Auto, TeleOp or Endgame. Fields with no
 * phase score no points but still show up on the dashboard (as % or average).
 *
 * Keep `key`s short: they go into the QR code, and shorter keys = easier scans.
 * Never reuse an old key for a different meaning mid-season.
 */

export type PhaseKey = 'auto' | 'teleop' | 'endgame';

export type Option = string | { value: string; label?: string; points?: number };

type BaseField = {
  key: string;
  label: string;
  /** Scoring phase (match fields only). */
  phase?: PhaseKey;
  /** Small text shown at the right of the label, e.g. "1–5". */
  badge?: string;
  /** Show the badge in the monospace font. */
  badgeMono?: boolean;
  /** Only enabled while another field has this value (e.g. auto caps need "Has Autonomous?"). */
  enabledWhen?: { key: string; equals: unknown };
};

export type BoolField = BaseField & { type: 'bool'; points?: number; default?: boolean };
export type CountField = BaseField & { type: 'count'; points?: number; max?: number };
export type RatingField = BaseField & { type: 'rating'; max?: number };
export type ChoiceField = BaseField & {
  type: 'choice';
  options: Option[];
  /** Layout: 'chip' (2 per row, default) or 'seg' (all in one row). */
  style?: 'chip' | 'seg';
  columns?: number;
  mono?: boolean;
  /** Picking the option named here swaps it for a text box (the website's "Other" cell). */
  otherOption?: string;
  otherPlaceholder?: string;
};
export type MultiField = BaseField & {
  type: 'multi';
  options: Option[];
  columns?: number;
  /** Options that clear every other option when picked (e.g. "None"). */
  exclusive?: string[];
};
export type TextField = BaseField & { type: 'text'; placeholder?: string };

export type Field = BoolField | CountField | RatingField | ChoiceField | MultiField | TextField;

export const GAME = {
  teamNumber: 32205,
  season: 'FTC 2026–27',
  formatVersion: 1,

  match: {
    phases: [
      { key: 'auto', label: 'Auto' },
      { key: 'teleop', label: 'TeleOp' },
      { key: 'endgame', label: 'Endgame' },
    ] as { key: PhaseKey; label: string }[],
    fields: [
      // Same questions as the website's match.html. The POINT VALUES are
      // placeholders — set them from the game manual. Fields with a phase but
      // no points (e.g. "attempted") score nothing but are still averaged.
      { key: 'aLeave', label: 'Left zone', phase: 'auto', type: 'bool', points: 3 },
      { key: 'aPark', label: 'Parked', phase: 'auto', type: 'bool', points: 3 },
      { key: 'aTag', label: 'AprilTag', phase: 'auto', type: 'bool', points: 3 },
      { key: 'aHive', label: 'Auto hive scored', phase: 'auto', type: 'count', points: 6 },
      { key: 'aTips', label: 'Auto tips', phase: 'auto', type: 'count', points: 3 },

      { key: 'nAtt', label: 'Nectar attempted', phase: 'teleop', type: 'count' },
      { key: 'nSucc', label: 'Nectar successful', phase: 'teleop', type: 'count', points: 3 },
      { key: 'pAtt', label: 'Pollen attempted', phase: 'teleop', type: 'count' },
      { key: 'pSucc', label: 'Pollen successful', phase: 'teleop', type: 'count', points: 3 },
      { key: 'tFG', label: 'Flower & Garden', phase: 'teleop', type: 'count', points: 2 },
      { key: 'tTips', label: 'Teleop tips', phase: 'teleop', type: 'count', points: 1 },

      {
        key: 'park',
        label: 'Endgame park',
        phase: 'endgame',
        type: 'choice',
        options: [
          { value: 'None', points: 0 },
          { value: 'Partial', points: 3 },
          { value: 'Full', points: 6 },
          { value: 'Double', points: 10 },
        ],
      },

      { key: 'drv', label: 'Driver skill', type: 'rating', max: 5, badge: '1–5', badgeMono: true },
      { key: 'pen', label: 'Penalties', type: 'count' },
      { key: 'def', label: 'Played defense', type: 'bool' },
      { key: 'brk', label: 'Robot disabled / no-show', type: 'bool' },
    ] as Field[],
  },

  pit: {
    // Same questions, order and wording as the website's pit.html
    fields: [
      { key: 'name', label: 'Team Name', type: 'text', placeholder: 'e.g. Alpha Dogs' },
      {
        key: 'drive',
        label: 'Drivetrain Type',
        type: 'choice',
        options: ['Mecanum', 'Tank', 'Swerve', 'Other'],
        otherOption: 'Other',
        otherPlaceholder: 'Type drivetrain...',
      },
      { key: 'intake', label: 'Intake Mechanism', type: 'text', placeholder: 'e.g. Active roller, compliant wheels' },
      { key: 'hive', label: 'Hive Scoring Mechanism', type: 'text', placeholder: 'e.g. Linear slide + bucket' },
      {
        key: 'fg',
        label: 'Flower & Garden Capability',
        type: 'multi',
        options: ['Flower', 'Garden', 'None'],
        columns: 3,
        exclusive: ['None'],
        badge: 'Select all',
      },
      {
        key: 'pollen',
        label: 'Max Pollen Capacity',
        type: 'choice',
        options: ['1', '2', '3', '4'],
        style: 'seg',
        columns: 4,
        mono: true,
        badge: '1–4',
        badgeMono: true,
      },
      { key: 'auto', label: 'Has Autonomous?', type: 'bool', default: true },
      {
        key: 'autoCaps',
        label: 'Auto Capabilities',
        type: 'multi',
        options: ['Leave', 'Hive', 'Park', 'AprilTag'],
        badge: 'Select all',
        enabledWhen: { key: 'auto', equals: true },
      },
      { key: 'strat', label: 'Preferred Match Strategy', type: 'text', placeholder: 'e.g. Cycle Hive, Pollen & Garden, Support' },
      { key: 'park', label: 'Endgame Park Capability', type: 'choice', options: ['None', 'Partial', 'Full', 'Double'] },
      { key: 'rel', label: 'Reliability Rating', type: 'rating', max: 5, badge: '1–5', badgeMono: true },
    ] as Field[],
  },
};

export const PHASES = GAME.match.phases;
export const MATCH_FIELDS = GAME.match.fields;
export const PIT_FIELDS = GAME.pit.fields;

export function pitField(key: string): Field {
  const f = PIT_FIELDS.find((x) => x.key === key);
  if (!f) throw new Error(`Unknown pit field "${key}" — check src/config/game.ts`);
  return f;
}
