/**
 * Draws the site's cursors as SVG, in a square of 96 units. Everything sits in one bath of colour: the line, and a fade
 * that rises from the wrist.
 */
import type { Icon } from '../subjects';

interface Ink {
  colour: string;
  /** The line. */
  line: string;
  /** The line while something is pressed or can be pressed. */
  deep: string;
  /** Printed on the back of the hand. */
  number: 1 | 2 | 3 | 4 | 5;
}

/** One ink per subject, like the Mii in the browser tab. */
export const inks: Record<Icon, Ink> = {
  night: { colour: '#1f8fa6', line: '#1a7892', deep: '#0e5364', number: 1 },
  fluorescent: { colour: '#5c9e3a', line: '#4e8a31', deep: '#2f5c1c', number: 2 },
  sky: { colour: '#2f80d8', line: '#286fbd', deep: '#17477f', number: 3 },
  lamp: { colour: '#f0a400', line: '#d18b00', deep: '#8a5200', number: 4 },
  bleached: { colour: '#7f9fa3', line: '#6c8b90', deep: '#3f5a5e', number: 5 },
};

type Finger = [x: number, y: number, toX: number, toY: number, radius: number];
type Shape = (grow: number, colour: string) => string;

const TILT = -11; // degrees
const OUTLINE = 5.4;
const PALM =
  'M28.3 63Q28.6 57 35 57H65Q71.8 57 71.8 62C71.8 70 68.8 76 66.6 85.6Q66 89 62.8 89H42.6Q39.6 89 38.4 86.2C35.4 79 28.8 73 28.3 63Z';
const KNUCKLES: Finger[] = [[45.6, 43.5, 45.6, 60, 5.6], [56.8, 46, 56.8, 60, 5.4], [67, 50.5, 66.8, 62, 5]];
const THUMB: Finger = [21.5, 54, 33.5, 74, 5.5];

/** Fingers first, the thumb last. */
const POSES = {
  point: [[33.8, 21, 34, 60, 5.7], ...KNUCKLES, THUMB],
  press: [[33.8, 26, 34, 60, 5.7], ...KNUCKLES, THUMB],
  fist: [[33.6, 46.5, 34, 60, 5.7], ...KNUCKLES, [23, 59, 33.5, 74, 5.5]],
  open: [[29.8, 29, 34.8, 60, 5.4], [44.4, 21.5, 47.2, 60, 5.6], [59.2, 24, 57.6, 60, 5.4], [72.4, 34, 67, 62, 4.9], [16.5, 51, 34, 75, 5.4]],
} satisfies Record<string, Finger[]>;
type Pose = keyof typeof POSES;

/** Between closed fingers: only a short nick that thins out. */
const NICKS = 'M39 41.5H41.2L40.5 48H39.7ZM50.2 43H52.4L51.7 48.6H50.9ZM61 46.5H63.2L62.5 52.2H61.7Z';
/** Join the fingers at the knuckles, so the gaps between them stay short. */
const WEB = 'M34 50L45.6 46L56.8 47L67 51V62H35Z';
const OPEN_WEB = 'M34 47L46.6 45.5L58 46L69 50L67 62H35Z';

const LIFT = -4; // the hand is short, so it moves up to the middle of the square

/** The tip of the pointing finger, in units of the square. */
export function tip(pose: 'point' | 'press'): [number, number] {
  const [x, y, , , radius] = POSES[pose][0]!;
  const angle = (TILT * Math.PI) / 180;
  const [dx, dy] = [x - 48, y - radius - 52];
  return [48 + dx * Math.cos(angle) - dy * Math.sin(angle), 52 + dx * Math.sin(angle) + dy * Math.cos(angle) + LIFT];
}

const NUMBERS = {
  1: 'M-4 -5.5L1.5 -8V8',
  2: 'M-8 -7H5Q8 -7 8 -4V-3Q8 0 5 0H-5Q-8 0 -8 3V7H8.5',
  3: 'M-8 -7H5Q8 -7 8 -4V4Q8 7 5 7H-8M-4 0H8',
  4: 'M4 8V-7.5L-8 3.4H9',
  5: 'M8 -7H-7.6V-1H5Q8 -1 8 2V4Q8 7 5 7H-8',
};

const limb = ([x, y, toX, toY, radius]: Finger, grow: number, colour: string) =>
  `<path d="M${x} ${y}L${toX} ${toY}" stroke="${colour}" stroke-width="${2 * radius + grow}" stroke-linecap="round"/>`;
const solid = (d: string, grow: number, colour: string) =>
  `<path d="${d}" fill="${colour}" stroke="${colour}" stroke-width="${grow}" stroke-linejoin="round"/>`;

/** The line around a shape, then its white body with the fade over it. */
function bathe(shape: Shape, { colour }: Ink, line: string, [top, bottom]: [number, number], outline = 6.4) {
  return `<defs>
    <linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${top}" y2="${bottom}">
      <stop offset="0" stop-color="${colour}" stop-opacity=".1"/><stop offset=".45" stop-color="${colour}" stop-opacity=".38"/><stop offset="1" stop-color="${colour}" stop-opacity=".92"/>
    </linearGradient>
    <mask id="body" maskUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="140">${shape(0, '#fff')}</mask>
  </defs>
  ${shape(outline, line)}
  <g mask="url(#body)" stroke="none"><path d="M-20-20H120V120H-20Z" fill="#fff"/><path d="M-20-20H120V120H-20Z" fill="url(#fade)"/></g>`;
}

/** White lines with an outline: arrows, the text beam, the crosses. */
const strokes = (d: string, line: string, width = 5.4) =>
  `<path d="${d}" stroke="${line}" stroke-width="${width + 7}"/><path d="${d}" stroke="#fff" stroke-width="${width}"/>`;

function hand(pose: Pose, ink: Ink, line = ink.line) {
  const shape: Shape = (grow, colour) => 
    POSES[pose].map((finger) => limb(finger as Finger, grow, colour)).join('') + solid(PALM, grow, colour) + solid(pose === 'open' ? OPEN_WEB : WEB, grow, colour);
  const between = pose === 'open' ? '' : `<path d="${NICKS}" fill="${line}" stroke="${line}" stroke-width="1"/>`;
  return `<g transform="translate(0 ${LIFT}) rotate(${TILT} 48 52)">${bathe(shape, ink, line, [pose === 'open' ? 40 : 48, 90], OUTLINE)}${between}
    <path transform="translate(51 75.5) scale(.79)" d="${NUMBERS[ink.number]}" stroke="#fff" stroke-width="4"/></g>`;
}

/** A sheet to resize, with the arrow of its direction. */
function sheet(arrow: string, ink: Ink, held: boolean) {
  const line = held ? ink.deep : ink.line;
  const shape: Shape = (grow, colour) =>
    `<rect x="${22 - grow / 2}" y="${13 - grow / 2}" width="${46 + grow}" height="${60 + grow}" rx="${9 + grow / 2}" fill="${colour}"/>`;
  return `<g transform="rotate(-9 48 52)">${bathe(shape, ink, line, [26, 76])}<path d="M31 24H42" stroke="${line}" stroke-width="4"/></g>${strokes(arrow, line)}`;
}

/** A compact disc. Its reflections repeat every half turn. */
function disc(x: number, y: number, radius: number, turn: number, { colour, line }: Ink) {
  const at = (angle: number) => `${Math.cos((angle * Math.PI) / 180) * radius} ${Math.sin((angle * Math.PI) / 180) * radius}`;
  const shine = (from: number, size: number, fill: string, opacity: number) =>
    [from, from + 180].map((a) => `<path d="M0 0L${at(a)}A${radius} ${radius} 0 0 1 ${at(a + size)}Z" fill="${fill}" opacity="${opacity}"/>`).join('');
  return `<g transform="translate(${x} ${y})" stroke="none"><circle r="${radius + 3.3}" fill="${line}"/><circle r="${radius}" fill="#fff"/><circle r="${radius}" fill="${colour}" opacity=".26"/>
    <g transform="rotate(${turn})">${shine(80, 62, colour, 0.95)}${shine(142, 20, colour, 0.5)}${shine(8, 34, '#fff', 0.85)}</g>
    <circle r="${radius * 0.36}" fill="${line}"/><circle r="${radius * 0.36 - 2.8}" fill="#fff"/><circle r="${radius * 0.13}" fill="${line}"/></g>`;
}

const badge = (line: string, inside: string) => `<circle cx="69" cy="69" r="18.5" fill="#fff" stroke="${line}" stroke-width="5"/>${inside}`;

/** Between two points, with a head on each end. */
function arrow(x: number, y: number, toX: number, toY: number, head = 8) {
  const angle = Math.atan2(toY - y, toX - x);
  const end = (px: number, py: number, side: number) => {
    const barb = (by: number) => `${px + Math.cos(angle + by) * head * side} ${py + Math.sin(angle + by) * head * side}`;
    return `M${barb(2.45)}L${px} ${py}L${barb(-2.45)}`;
  };
  return `M${x} ${y}L${toX} ${toY}${end(toX, toY, 1)}${end(x, y, -1)}`;
}

const PIN = 'M69 88Q54 71.5 54 63A15 15 0 0 1 84 63Q84 71.5 69 88Z';
const PEN = 'M10 10L25 15L83 73Q87 78 82 83Q78 87 73 83L15 25Z';
const GLASSES = 'M55.5 63.5H67L66 70.5Q62 74.5 58 71.5ZM71 63.5H82.5L80 71.5Q76 74.5 72 70.5ZM66 64.5H72';

const lens = (ink: Ink, sign: string) =>
  strokes('M60 60L84 84', ink.line, 8) +
  bathe((grow, colour) => `<circle cx="40" cy="40" r="${27 + grow / 2}" fill="${colour}"/>`, ink, ink.line, [16, 72]) +
  `<path d="${sign}" stroke="${ink.deep}" stroke-width="6"/>`;

/** Every drawing. `turn` is only for the ones that spin, in degrees. */
export const drawings = {
  point: (ink) => hand('point', ink),
  link: (ink) => hand('point', ink, ink.deep),
  press: (ink) => hand('press', ink, ink.deep),
  open: (ink) => hand('open', ink),
  fist: (ink) => hand('fist', ink, ink.deep),
  help: (ink) => hand('point', ink) + strokes('M61.5 55Q62 47.5 69.5 47.5Q78 47.5 78 55Q78 60 73.5 62.5Q69.8 64.6 69.8 69.5M69.8 80v.2', ink.line, 5.6),
  out: (ink) => hand('point', ink, ink.deep) + solid(PIN, 8, ink.deep) + solid(PIN, 0, '#fff') + `<circle cx="69" cy="63" r="5.4" fill="${ink.colour}"/>`,
  mii: (ink) =>
    hand('point', ink) +
    badge(ink.line, `<path d="${GLASSES}" fill="${ink.deep}" stroke="${ink.deep}" stroke-width="2.4"/><path d="M64 79.5Q69 82 74 79" stroke="${ink.deep}" stroke-width="3"/>`),
  copy: (ink) => hand('point', ink) + badge(ink.line, `<path d="M69 60V78M60 69H78" stroke="${ink.colour}" stroke-width="5.4"/>`),
  menu: (ink) => hand('point', ink) + badge(ink.line, `<path d="M60.5 62H77.5M60.5 69H77.5M60.5 76H77.5" stroke="${ink.colour}" stroke-width="4"/>`),
  working: (ink, turn) => hand('point', ink) + disc(69, 69, 18, turn, ink),
  wait: (ink, turn) => disc(48, 48, 37, turn, ink),
  no: ({ colour, deep }) => {
    const d = 'M48 19A29 29 0 1 1 47.9 19M28 28L68 68';
    return `<path d="${d}" stroke="${deep}" stroke-width="17"/><path d="${d}" stroke="${colour}" stroke-width="9.5"/>`;
  },
  ew: (ink) => sheet(arrow(45, 72, 87, 72), ink, false),
  ns: (ink) => sheet(arrow(70, 46, 70, 88), ink, false),
  nwse: (ink) => sheet(arrow(52, 55, 84, 87), ink, false),
  nesw: (ink) => sheet(arrow(52, 87, 84, 55), ink, false),
  'ew-held': (ink) => sheet(arrow(45, 72, 87, 72), ink, true),
  'ns-held': (ink) => sheet(arrow(70, 46, 70, 88), ink, true),
  'nwse-held': (ink) => sheet(arrow(52, 55, 84, 87), ink, true),
  'nesw-held': (ink) => sheet(arrow(52, 87, 84, 55), ink, true),
  column: ({ line }) => strokes('M42 20V76M54 20V76', line) + strokes('M30 48H10M18 39.5L9.5 48L18 56.5M66 48H86M78 39.5L86.5 48L78 56.5', line),
  row: ({ line }) => strokes('M20 42H76M20 54H76', line) + strokes('M48 30V10M39.5 18L48 9.5L56.5 18M48 66V86M39.5 78L48 86.5L56.5 78', line),
  move: ({ line }) => strokes(arrow(48, 10, 48, 86, 9) + arrow(10, 48, 86, 48, 9), line),
  text: ({ line }) => strokes('M48 16V80M37 11Q46 11 48 17Q50 11 59 11M37 85Q46 85 48 79Q50 85 59 85', line, 4.6),
  'text-down': ({ line }) => strokes('M16 48H80M11 37Q11 46 17 48Q11 50 11 59M85 37Q85 46 79 48Q85 50 85 59', line, 4.6),
  cross: ({ line }) => strokes('M48 14V82M14 48H82', line, 3.4),
  cell: ({ line }) => strokes('M48 28V68M28 48H68', line, 12),
  pen: (ink) => bathe((grow, colour) => solid(PEN, grow, colour), ink, ink.line, [20, 92]) + `<path d="M27 40L40 27" stroke="${ink.line}" stroke-width="3.4"/>`,
  'zoom-in': (ink) => lens(ink, 'M29 40H51M40 29V51'),
  'zoom-out': (ink) => lens(ink, 'M29 40H51'),
} satisfies Record<string, (ink: Ink, turn: number) => string>;
export type Drawing = keyof typeof drawings;

/** The whole picture, with a soft shadow so it shows on any page colour. */
export const picture = (drawing: Drawing, icon: Icon, turn: number, pixels: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}" viewBox="0 0 96 96">
  <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="1" dy="3" stdDeviation="2.6" flood-color="#0c1a20" flood-opacity=".38"/></filter>
  <g filter="url(#shadow)" fill="none" stroke-linecap="round" stroke-linejoin="round">${drawings[drawing](inks[icon], turn)}</g></svg>`;
