/** Which drawing each cursor uses, and how it reaches the page: one stylesheet of variables per subject. */
import type { Icon } from '../subjects';
import { tip, type Drawing } from './draw';

/**
 * Bigger than this, Chrome goes back to the system's cursor near the edges of the window,
 * which is where the jar and the player are.
 */
export const SIZE = 32;
export const FRAMES = 12;
/** The reflections of the disc repeat after half a turn. */
export const turnOf = (frame: number) => (frame * 180) / FRAMES;

interface Cursor {
  drawing: Drawing;
  /** The pixel that presses. The middle, unless it says otherwise. */
  at?: [number, number];
  /** The system's cursor, while the picture loads or if it can't. */
  otherwise: string;
  spins?: true;
}

const pixel = ([x, y]: [number, number]): [number, number] => [Math.round((x * SIZE) / 96), Math.round((y * SIZE) / 96)];
const FINGER = pixel(tip('point'));

/** Used in the styles as `cursor: var(--cursor-<name>, <system cursor>)`. */
export const cursors: Record<string, Cursor> = {
  default: { drawing: 'point', at: FINGER, otherwise: 'default' },
  pointer: { drawing: 'link', at: FINGER, otherwise: 'pointer' },
  press: { drawing: 'press', at: pixel(tip('press')), otherwise: 'pointer' },
  grab: { drawing: 'open', otherwise: 'grab' },
  grabbing: { drawing: 'fist', otherwise: 'grabbing' },
  text: { drawing: 'text', otherwise: 'text' },
  'vertical-text': { drawing: 'text-down', otherwise: 'vertical-text' },
  write: { drawing: 'pen', at: [3, 3], otherwise: 'text' },
  outside: { drawing: 'out', at: FINGER, otherwise: 'pointer' },
  mii: { drawing: 'mii', at: FINGER, otherwise: 'default' },
  help: { drawing: 'help', at: FINGER, otherwise: 'help' },
  progress: { drawing: 'working', at: FINGER, otherwise: 'progress', spins: true },
  wait: { drawing: 'wait', otherwise: 'wait', spins: true },
  'not-allowed': { drawing: 'no', otherwise: 'not-allowed' },
  copy: { drawing: 'copy', at: FINGER, otherwise: 'copy' },
  'context-menu': { drawing: 'menu', at: FINGER, otherwise: 'context-menu' },
  move: { drawing: 'move', otherwise: 'move' },
  'ew-resize': { drawing: 'ew', otherwise: 'ew-resize' },
  'ns-resize': { drawing: 'ns', otherwise: 'ns-resize' },
  'nwse-resize': { drawing: 'nwse', otherwise: 'nwse-resize' },
  'nesw-resize': { drawing: 'nesw', otherwise: 'nesw-resize' },
  'ew-resizing': { drawing: 'ew-held', otherwise: 'ew-resize' },
  'ns-resizing': { drawing: 'ns-held', otherwise: 'ns-resize' },
  'nwse-resizing': { drawing: 'nwse-held', otherwise: 'nwse-resize' },
  'nesw-resizing': { drawing: 'nesw-held', otherwise: 'nesw-resize' },
  'col-resize': { drawing: 'column', otherwise: 'col-resize' },
  'row-resize': { drawing: 'row', otherwise: 'row-resize' },
  crosshair: { drawing: 'cross', otherwise: 'crosshair' },
  cell: { drawing: 'cell', otherwise: 'cell' },
  'zoom-in': { drawing: 'zoom-in', at: [13, 13], otherwise: 'zoom-in' },
  'zoom-out': { drawing: 'zoom-out', at: [13, 13], otherwise: 'zoom-out' },
};

/** Every picture to make: `link`, or `wait-0` to `wait-11` for the ones that spin. */
export const pictures = Object.values(cursors).flatMap(({ drawing, spins }) =>
  spins
    ? Array.from({ length: FRAMES }, (_, frame) => ({ name: `${drawing}-${frame}`, drawing, turn: turnOf(frame) }))
    : [{ name: drawing as string, drawing, turn: 0 }],
);

export function stylesheet(icon: Icon) {
  const value = ({ at = [SIZE / 2, SIZE / 2], otherwise }: Cursor, name: string) =>
    `image-set(url(/cursors/${icon}/${name}.png) 1x, url(/cursors/${icon}/${name}@2x.png) 2x) ${at.join(' ')}, ${otherwise}`;
  const variables = Object.entries(cursors).map(([name, cursor]) => `--cursor-${name}: ${value(cursor, cursor.spins ? `${cursor.drawing}-0` : cursor.drawing)};`);
  const spins = Object.entries(cursors)
    .filter(([, cursor]) => cursor.spins)
    .map(([name, cursor]) => {
      const frames = Array.from({ length: FRAMES }, (_, i) => `${((i / FRAMES) * 100).toFixed(2)}% { cursor: ${value(cursor, `${cursor.drawing}-${i}`)}; }`);
      return `@keyframes cursor-${name} {\n${frames.join('\n')}\n}`;
    });
  return `:root {\n${variables.join('\n')}\n}\n${spins.join('\n')}\n`;
}
