/**
 * The colours and drawings of the page's scroll bar, in the ink of the subject: the sheet of the resize cursors
 * and their arrows. The bar itself is components/ScrollBar.astro.
 */
import type { Icon } from '../subjects';
import { inks } from './draw';

const ARROWS = {
  up: 'M12 19V6M6.5 11L12 5.5L17.5 11',
  down: 'M12 5V18M6.5 13L12 18.5L17.5 13',
};

const arrow = (way: keyof typeof ARROWS, line: string, inside = '#fff') =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${ARROWS[way]}" stroke="${line}" stroke-width="7"/><path d="${ARROWS[way]}" stroke="${inside}" stroke-width="2.8"/></svg>`,
  )}")`;

/** A colour with an opacity, from 0 to 1. */
const thin = (colour: string, opacity: number) => colour + Math.round(opacity * 255).toString(16).padStart(2, '0');

export function scrollBar(icon: Icon) {
  const { colour, line, deep } = inks[icon];
  const bath = (top: number, middle: number, bottom: number) =>
    `linear-gradient(${thin(colour, top)}, ${thin(colour, middle)} 45%, ${thin(colour, bottom)})`;
  const variables = {
    line,
    deep,
    bath: bath(0.1, 0.38, 0.92),
    'bath-held': bath(0.4, 0.72, 1),
    ...Object.fromEntries(
      (['up', 'down'] as const).flatMap((way) => [
        [way, arrow(way, line)],
        [`${way}-deep`, arrow(way, deep)],
        [`${way}-held`, arrow(way, deep, colour)],
      ]),
    ),
  };
  return `:root {\n${Object.entries(variables).map(([name, value]) => `--bar-${name}: ${value};`).join('\n')}\n}\n`;
}
