/**
 * A row of warehouses punched in a sheet, starting at the text column. Every window is empty, except
 * in the first house: there the dots grow like a fungus. They creep out from a few spots and draw
 * back, and the windows are never empty and never full.
 * The shapes are measured from the warehouse photo, in its own pixels.
 */
const photo = { width: 800, height: 575 };
const street = photo.width + 70;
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

/** `age` is 0 where the fungus started and 1 in the last place it reaches. */
type Dot = { x: number; y: number; age: number; colony: number };

/** Lets a fungus spread from hole to hole, faster through some than others, and notes when it arrives. */
function grow(holes: { x: number; y: number }[], reach: number, colony: number): Dot[] {
  const arrival = holes.map(() => Infinity);
  // Three spots on the edge of the window, far from each other.
  for (const spot of [0.4, 2.7, 4.4]) {
    const angle = spot + colony * 1.7;
    const side = holes.map(({ x, y }) => x * Math.cos(angle) + y * Math.sin(angle));
    arrival[side.indexOf(Math.max(...side))] = chance(spot + colony) * reach * 3;
  }
  const waiting = new Set(holes.keys());
  while (waiting.size) {
    const next = [...waiting].reduce((a, b) => (arrival[a]! <= arrival[b]! ? a : b));
    waiting.delete(next);
    for (const other of waiting) {
      const far = Math.hypot(holes[next]!.x - holes[other]!.x, holes[next]!.y - holes[other]!.y);
      if (far > reach) continue;
      const slow = 0.25 + 3 * chance(other * 3.7 + colony * 91) ** 2;
      arrival[other] = Math.min(arrival[other]!, arrival[next]! + far * slow);
    }
  }
  const order = [...holes.keys()].sort((a, b) => arrival[a]! - arrival[b]!);
  return order.map((hole, place) => ({ ...holes[hole]!, age: place / holes.length, colony }));
}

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
    let fine = 0;
    let frame = 0;
    let clock = 0;

    const draw = () => {
      const { width, height } = canvas.getBoundingClientRect();
      const t = clock / 1000;
      pen.clearRect(0, 0, width, height);
      pen.drawImage(walls, 0, 0, width, height);
      pen.fillStyle = wallPen.fillStyle;
      pen.beginPath();
      for (const { x, y, age, colony } of dots) {
        // Two slow rhythms that never line up, so the growth doesn't look like a loop.
        const front = 0.56 + 0.15 * Math.sin(t * 0.42 + colony * 2.1) + 0.07 * Math.sin(t * 0.17 + colony * 4);
        // Patches that feed better wander through the window.
        const food = 0.16 * Math.sin(x / (fine * 3.1) + t * 0.31) * Math.sin(y / (fine * 3.7) - t * 0.23 + colony);
        const life = clamp((front + food - age) / 0.34);
        const size = fine * 0.52 * Math.sqrt(life);
        if (size < 0.25) continue;
        pen.moveTo(x + size, y);
        pen.arc(x, y, size, 0, 7);
      }
      pen.fill();
    };

    const measure = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width) return;
      const sharp = Math.min(2, devicePixelRatio);
      for (const [sheet, ink] of [[canvas, pen], [walls, wallPen]] as const) {
        sheet.width = width * sharp;
        sheet.height = height * sharp;
        ink.setTransform(sharp, 0, 0, sharp, 0, 0);
      }
      const pitch = Math.max(4.4, height / 33);
      const scale = (height - 2) / (photo.height - 16);
      /** Every hole of a grid with this pitch, with its place in the photo. */
      const sheet = function* (step: number, until: number) {
        for (let row = 0, py = height - step * 0.45; py > 0; row++, py -= step * 0.866) {
          for (let px = ((row % 2) * step) / 2; px < until; px += step) {
            const along = px / scale + 22;
            yield { px, py, x: along % street, y: photo.height - (height - py) / scale };
          }
        }
      };

      wallPen.fillStyle = getComputedStyle(this).getPropertyValue('--hole');
      wallPen.beginPath();
      for (const { px, py, x, y } of sheet(pitch, width + pitch)) {
        const size = pitch * 0.5 * wall(x, y);
        if (size < 0.3) continue;
        wallPen.moveTo(px + size, py);
        wallPen.arc(px, py, size, 0, 7);
      }
      wallPen.fill();

      fine = pitch * 0.62;
      const panes: { x: number; y: number }[][] = centers.map(() => []);
      for (const { px, py, x, y } of sheet(fine, photo.width * scale)) {
        if (windows(x, y) < 2) continue;
        const far = centers.map((middle) => Math.hypot(x - middle.x, y - middle.y));
        panes[far.indexOf(Math.min(...far))]!.push({ x: px, y: py });
      }
      dots = panes.flatMap((holes, colony) => grow(holes, fine * 1.1, colony));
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
