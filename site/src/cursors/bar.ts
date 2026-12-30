/**
 * The colours and drawings of the scroll bars, in the ink of the subject: the sheet of the resize cursors and their
 * arrows. The page's bar is components/ScrollBar.astro. Boxes that scroll inside a page use the browser's, dressed
 * with these in styles.css.
 */
import type { Icon } from '../subjects';
import { inks } from './draw';

const ARROWS = {
  up: 'M12 19V6M6.5 11L12 5.5L17.5 11',
  down: 'M12 5V18M6.5 13L12 18.5L17.5 13',
  left: 'M19 12H6M11 6.5L5.5 12L11 17.5',
  right: 'M5 12H18M13 6.5L18.5 12L13 17.5',
};

const arrow = (way: keyof typeof ARROWS, line: string, inside = '#fff') =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${ARROWS[way]}" stroke="${line}" stroke-width="7"/><path d="${ARROWS[way]}" stroke="${inside}" stroke-width="2.8"/></svg>`,
  )}")`;

/** A colour with an opacity, from 0 to 1. */
const thin = (colour: string, opacity: number) => colour + Math.round(opacity * 255).toString(16).padStart(2, '0');

export function scrollBar(icon: Icon) {
  const { colour, line, deep } = inks[icon];
  const bath = (top: number, middle: number, bottom: number, towards = 'bottom') =>
    `linear-gradient(to ${towards}, ${thin(colour, top)}, ${thin(colour, middle)} 45%, ${thin(colour, bottom)})`;
  const variables = {
    line,
    deep,
    bath: bath(0.1, 0.38, 0.92),
    'bath-held': bath(0.4, 0.72, 1),
    'bath-side': bath(0.1, 0.38, 0.92, 'right'),
    'bath-side-held': bath(0.4, 0.72, 1, 'right'),
    mark: `linear-gradient(${line}, ${line})`,
    'mark-deep': `linear-gradient(${deep}, ${deep})`,
    ...Object.fromEntries(
      (Object.keys(ARROWS) as (keyof typeof ARROWS)[]).flatMap((way) => [
        [way, arrow(way, line)],
        [`${way}-deep`, arrow(way, deep)],
        [`${way}-held`, arrow(way, deep, colour)],
      ]),
    ),
  };
  return `:root {\n${Object.entries(variables).map(([name, value]) => `--bar-${name}: ${value};`).join('\n')}\n}\n`;
}
