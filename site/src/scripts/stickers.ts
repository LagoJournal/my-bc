/** The twelve stickers. Each tip gets the next one, printed with its own amount or date. */
import type { Tip } from './tips';

const art = import.meta.glob<string>('../assets/jar/stickers/*.webp', { eager: true, query: '?url', import: 'default' });

/** In order of arrival. Where each goes: angle around the glass in degrees, height from -1 to 1, size and tilt. */
const PLACES = {
  smile: [-12, 0.56, 1.32, 0],
  eye: [-13, -0.2, 1.36, 3],
  meter: [24, -0.06, 1.2, -5],
  globe: [-46, 0.62, 1.26, 0],
  tape: [25, -0.74, 1.2, -6],
  city: [26, 0.62, 1.24, 4],
  wave: [51, -0.44, 1.14, 5],
  readout: [5, 0.16, 1, -5],
  speaker: [-52, -0.12, 1.12, -3],
  flap: [-46, -0.74, 1.08, -6],
  label: [-11, -0.76, 0.86, 5],
  keys: [55, 0.22, 1.14, -4],
} as const;
type Kind = keyof typeof PLACES;
const KINDS = Object.keys(PLACES) as Kind[];

const INK = '#1b2021';
/** Which bars each digit lights on the red display. */
const DIGITS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const BARS: Record<string, string> = {
  a: 'M2 0H9.5', b: 'M11.5 2V7', c: 'M11.5 11V16', d: 'M2 18H9.5', e: 'M0 11V16', f: 'M0 2V7', g: 'M2 9H9.5',
};

/** What is printed on the picture, on a 100 by 100 drawing centred on 0. Only amounts and dates go in, never messages. */
const PRINT: Partial<Record<Kind, (eth: string, date?: Date) => string>> = {
  meter(eth) {
    const share = Number(eth) / (Number(eth) + 0.01); // 0.01 points to the middle
    const angle = ((152 - share * 124) * Math.PI) / 180;
    const end = `${31 * Math.cos(angle)} ${16.4 - 31 * Math.sin(angle)}`;
    return `<path d="M0 24L${end}" stroke="#a52a12" stroke-width="1.6"/><circle cy="26" r="4.6" fill="#15191a"/>`;
  },
  readout(eth) {
    let x = -37;
    let lit = '';
    for (const digit of Number(eth).toFixed(3).slice(0, 5)) {
      if (digit === '.') {
        lit += `<path d="M${x - 5} 18h3"/>`;
        continue;
      }
      const bars = [...DIGITS[Number(digit)]!].map((bar) => BARS[bar]).join('');
      lit += `<path d="${bars}" transform="translate(${x})"/>`;
      x += 17.1;
    }
    return `<g transform="translate(0 -9) skewX(-6)" fill="none" stroke="#ff5a2a" stroke-width="2.9">${lit}</g>`;
  },
  flap(_, date) {
    const day = date ? String(date.getDate()).padStart(2, '0') : '--';
    const digit = (value: string, x: number) =>
      `<text x="${x}" y="16.5" font-size="47" text-anchor="middle" fill="#dcd4be">${value}</text>`;
    return `${digit(day.charAt(0), -21.5)}${digit(day.charAt(1), 21.5)}<path d="M-43 0H43" stroke="${INK}" stroke-width="1.4"/>`;
  },
  tape: (eth) => `<text x="41" y="-10.5" font-size="7" text-anchor="end" fill="${INK}">${eth} eth</text>`,
  label: (eth) =>
    `<path d="M-66 -26H60L66 -20V26H-60L-66 20Z" fill="#d9d1ba"/><path d="M-66 -26H60L66 -20V-13H-66Z" fill="#a53a20"/>
     <text x="-61" y="14" font-size="22" fill="${INK}">${eth} eth</text>`,
};

/** Long amounts don't fit on a sticker. The tooltip has the exact one. */
const short = (eth: string) => (Number(eth) < 0.0001 ? '0.0001' : String(Number(Number(eth).toPrecision(3))));

export function makeSticker(tip: Tip, index: number) {
  const kind = KINDS[index % KINDS.length]!;
  // From the thirteenth on, each one goes over the edge of a different one.
  const round = Math.floor(index / KINDS.length);
  const [angle, height, , tilt] = PLACES[KINDS[(index + round * 5) % KINDS.length]!];
  const size = PLACES[kind][2];
  const around = ((angle + (round && 9)) * Math.PI) / 180;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sticker';
  button.setAttribute('aria-label', `${tip.message || 'No message'}. ${tip.eth} ETH`);
  button.style.setProperty('--x', `${89 + 77 * Math.sin(around)}px`);
  button.style.setProperty('--y', `${80 + (height - (round && 0.14)) * 54}px`);
  button.style.setProperty('--size', `${size * 31.8}px`);
  button.style.setProperty('--around', String(Math.cos(around)));
  button.style.setProperty('--tilt', `${tilt + round * 7}deg`);
  const picture = art[`../assets/jar/stickers/${kind}.webp`]; // the label is drawn, so it has none
  const print = PRINT[kind]?.(short(tip.eth), tip.date) ?? '';
  button.innerHTML = `${picture ? `<img src="${picture}" alt="" />` : ''}<svg viewBox="-50 -50 100 100" aria-hidden="true">${print}</svg>`;
  return button;
}
