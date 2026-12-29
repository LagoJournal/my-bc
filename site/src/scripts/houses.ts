/**
 * A row of warehouses punched in a sheet. The houses stand still. The dots in their windows slowly
 * shrink and drift apart, then come back. In the first house they never go completely.
 * The shapes are measured from the warehouse photo, in its own pixels.
 */
const photo = { width: 800, height: 575 };
const street = photo.width + 70;
/** Milliseconds for the dots to leave and come back. */
const breathe = 11000;
const centers = [
  { x: 406, y: 168 },
  { x: 173, y: 361 },
  { x: 626, y: 361 },
];

const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** 0 outside, 1 inside, with a soft edge so that the drawing isn't jagged. */
const soft = (distance: number, edge = 7) => clamp(0.5 + distance / (2 * edge));

function roof(x: number): number {
  const side = Math.abs(x - 404);
  return side < 132 ? 16 + side * 0.44 : 136 + (side - 132) * 0.41;
}

const arch = (x: number, y: number, middle: number) => {
  const across = Math.abs(x - middle);
  const above = y < 313 ? 65 - Math.hypot(across, y - 313) : 65 - across;
  return Math.min(above, 474 - y);
};
/** How far inside a window a point is. Negative is wall. */
const windows = (x: number, y: number) =>
  Math.max(72 - Math.hypot(x - 406, y - 168), arch(x, y, 173), arch(x, y, 626));

/** The posts and beams on the wall catch the light, so they have smaller holes. */
const beam = (distance: number) => 1 - 0.8 * Math.exp(-((distance / 8) ** 2));

/** How open a hole is on the wall of a house, from 0 to 1. */
function wall(x: number, y: number): number {
  const inside = soft(Math.min(x - 22, 780 - x, y - roof(x)));
  if (!inside) return 0;
  const middle = x > 284 && x < 522;
  const beams =
    beam(x - 284) * beam(x - 522) * (middle ? beam(y - 265) * beam(y - 430) : beam(y - 313) * beam(y - 478));
  const shade = 0.66 - 0.36 * clamp((y - roof(x)) / 430);
  return inside * beams * shade * (1 - soft(windows(x, y) + 12));
}

/** The same number from 0 to 1 every time for the same hole. */
const chance = (n: number) => {
  const wave = Math.sin(n * 127.1) * 43758.5453;
  return wave - Math.floor(wave);
};

type Dot = { x: number; y: number; away: { x: number; y: number }; delay: number; phase: number; stays: boolean };

class PunchedHouses extends HTMLElement {
  #stop?: () => void;

  connectedCallback() {
    const canvas = this.querySelector('canvas')!;
    const pen = canvas.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The walls never change, so they are drawn once and kept as a picture.
    const walls = document.createElement('canvas');
    const wallPen = walls.getContext('2d')!;
    let dots: Dot[] = [];
    let radius = 0;
    let frame = 0;
    let clock = 0;

    const draw = () => {
      const { width, height } = canvas.getBoundingClientRect();
      pen.clearRect(0, 0, width, height);
      pen.fillStyle = getComputedStyle(this).getPropertyValue('--hole');
      pen.drawImage(walls, 0, 0, width, height);
      pen.beginPath();
      for (const { x, y, away, delay, phase, stays } of dots) {
        // 0 is an open window, 1 is a window whose dots have all gone.
        const breath = 0.5 - 0.5 * Math.cos((clock / breathe + phase) * 2 * Math.PI);
        const gone = clamp(breath * 1.5 - delay * 0.5);
        const smooth = gone * gone * (3 - 2 * gone);
        const size = radius * (1 - (stays ? 0.45 : 1) * smooth);
        if (size < 0.3) continue;
        const px = x + away.x * smooth;
        const py = y + away.y * smooth;
        pen.moveTo(px + size, py);
        pen.arc(px, py, size, 0, 7);
      }
      pen.fill();
    };

    const measure = () => {
      const { width, height, left } = canvas.getBoundingClientRect();
      if (!width) return;
      const sharp = Math.min(2, devicePixelRatio);
      for (const [sheet, ink] of [[canvas, pen], [walls, wallPen]] as const) {
        sheet.width = width * sharp;
        sheet.height = height * sharp;
        ink.setTransform(sharp, 0, 0, sharp, 0, 0);
      }
      wallPen.fillStyle = getComputedStyle(this).getPropertyValue('--hole');
      wallPen.beginPath();
      const pitch = Math.max(4.4, height / 33);
      radius = pitch * 0.5;
      // The first house starts at the text column, and the row stands on the lower edge of the band.
      const scale = (height - 2) / (photo.height - 16);
      const start = this.getBoundingClientRect().left - left - 22 * scale;
      dots = [];
      for (let row = 0, py = height - pitch * 0.45; py > 0; row++, py -= pitch * 0.866) {
        for (let px = ((row % 2) * pitch) / 2; px < width + pitch; px += pitch) {
          const along = (px - start) / scale;
          const house = Math.floor(along / street);
          const x = along - house * street;
          const y = photo.height - (height - py) / scale;
          if (windows(x, y) > 3) {
            const middle = centers.reduce((a, b) => (Math.hypot(x - a.x, y - a.y) < Math.hypot(x - b.x, y - b.y) ? a : b));
            const luck = chance(px * 0.37 + py * 1.91);
            const angle = Math.atan2(y - middle.y, x - middle.x) + (luck - 0.5) * 1.1;
            const reach = radius * (4 + 8 * chance(px + py * 0.53)) * (house ? 1 : 0.5);
            dots.push({
              x: px,
              y: py,
              away: { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach },
              // The edge of a window goes first, its middle last.
              delay: 0.65 * clamp(windows(x, y) / 72) + 0.35 * luck,
              phase: house ? chance(house + 40) : 0,
              stays: house === 0,
            });
            continue;
          }
          const size = radius * wall(x, y);
          if (size < 0.3) continue;
          wallPen.moveTo(px + size, py);
          wallPen.arc(px, py, size, 0, 7);
        }
      }
      wallPen.fill();
      draw();
    };

    const sizes = new ResizeObserver(measure);
    sizes.observe(canvas);
    const view = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (still || !entry!.isIntersecting) return;
      let before = performance.now();
      const tick = (now: number) => {
        clock += Math.max(0, now - before);
        before = now;
        draw();
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    view.observe(canvas);
    this.#stop = () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      view.disconnect();
    };
  }

  disconnectedCallback() {
    this.#stop?.();
  }
}

if (!customElements.get('punched-houses')) customElements.define('punched-houses', PunchedHouses);
