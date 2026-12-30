/**
 * The page's scroll bar: the sheet of the resize cursors, sliding between their arrows, in the ink of the subject.
 * Phones keep their own bar. Firefox only takes the colours.
 */
import type { Icon } from '../subjects';
import { inks } from './draw';

const WIDTH = 26;

const ARROWS = {
  up: 'M12 19V6M6.5 11L12 5.5L17.5 11',
  down: 'M12 5V18M6.5 13L12 18.5L17.5 13',
};

const image = (width: number, height: number, inside: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" fill="none" stroke-linecap="round" stroke-linejoin="round">${inside}</svg>`,
  )}")`;

const arrow = (way: keyof typeof ARROWS, line: string, inside = '#fff') =>
  image(24, 24, `<path d="${ARROWS[way]}" stroke="${line}" stroke-width="7"/><path d="${ARROWS[way]}" stroke="${inside}" stroke-width="2.8"/>`);

/** A colour with an opacity, from 0 to 1. */
const thin = (colour: string, opacity: number) => colour + Math.round(opacity * 255).toString(16).padStart(2, '0');

export function scrollBar(icon: Icon) {
  const { colour, line, deep } = inks[icon];
  const bar = 'html::-webkit-scrollbar';
  /** White, with the colour rising from the bottom and the short mark of the sheet at the top. */
  const sheet = (edge: string, [top, middle, bottom]: [number, number, number]) =>
    `background: ${image(8, 3, `<path d="M1.5 1.5H6.5" stroke="${edge}" stroke-width="2.4"/>`)} left 6px top 8px no-repeat padding-box,
    linear-gradient(${thin(colour, top)}, ${thin(colour, middle)} 45%, ${thin(colour, bottom)}) padding-box, linear-gradient(#fff, #fff) padding-box;
  box-shadow: inset 0 0 0 2.5px ${edge};`;
  const button = (part: string, way: keyof typeof ARROWS) => `
${bar}-button:single-button:vertical:${part} { display: block; height: ${WIDTH}px; background: var(--page) ${arrow(way, line)} center no-repeat; }
${bar}-button:single-button:vertical:${part}:hover { background-image: ${arrow(way, deep)}; }
${bar}-button:single-button:vertical:${part}:active { background-image: ${arrow(way, deep, colour)}; }`;

  // In Chrome, scrollbar-color would switch the drawn bar off, so only browsers that can't draw it get it.
  return `${bar} { width: ${WIDTH}px; }
${bar}-track { background: var(--page); }
${bar}-thumb { min-height: 56px; border: 2px solid transparent; border-radius: 8px; ${sheet(line, [0.1, 0.38, 0.92])} }
${bar}-thumb:hover { ${sheet(deep, [0.1, 0.38, 0.92])} }
${bar}-thumb:active { ${sheet(deep, [0.4, 0.72, 1])} }${button('decrement', 'up')}${button('increment', 'down')}
@supports not selector(::-webkit-scrollbar) { html { scrollbar-color: ${colour} var(--page); } }
`;
}
