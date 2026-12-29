/**
 * A sheet with a fixed grid of holes. A row of warehouses passes behind it, one step at a time,
 * and every house stops exactly behind the three windows that never close.
 * The shapes are measured from the warehouse photo, in its own pixels.
 */
const photo = { width: 800, height: 575 };
const street = photo.width + 70;
const rest = 3600;
const move = 2600;

const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** 0 outside, 1 inside, with a soft edge so that moving holes swell instead of blinking. */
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

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

class PunchedHouses extends HTMLElement {
  #stop?: () => void;

  connectedCallback() {
    const canvas = this.querySelector('canvas')!;
    const pen = canvas.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let holes: { x: number; y: number; px: number; py: number; open: number }[] = [];
    let radius = 0;
    let frame = 0;
    let timer = 0;
    let seen = false;

    const draw = (shift: number) => {
      const { width, height } = canvas.getBoundingClientRect();
      pen.clearRect(0, 0, width, height);
      pen.fillStyle = getComputedStyle(this).getPropertyValue('--hole');
      pen.beginPath();
      for (const { x, y, px, py, open } of holes) {
        const along = (((x + shift) % street) + street) % street;
        const size = radius * Math.max(open, wall(along, y) * (1 - open));
        if (size < 0.35) continue;
        pen.moveTo(px + size, py);
        pen.arc(px, py, size, 0, 7);
      }
      pen.fill();
    };

    const measure = () => {
      const { width, height, left } = canvas.getBoundingClientRect();
      if (!width) return;
      const sharp = Math.min(2, devicePixelRatio);
      canvas.width = width * sharp;
      canvas.height = height * sharp;
      pen.setTransform(sharp, 0, 0, sharp, 0, 0);
      const pitch = width < 600 ? 5.6 : 7.2;
      radius = pitch * 0.5;
      // The house at rest starts at the text column, and stands on the lower edge of the band.
      const scale = (height - 4) / (photo.height - 16);
      const start = this.getBoundingClientRect().left - left - 22 * scale;
      holes = [];
      for (let row = 0, py = height - pitch * 0.45; py > 0; row++, py -= pitch * 0.866) {
        for (let px = ((row % 2) * pitch) / 2; px < width + pitch; px += pitch) {
          const x = (px - start) / scale;
          const y = photo.height - (height - py) / scale;
          holes.push({ x, y, px, py, open: soft(windows(x, y)) });
        }
      }
      draw(0);
    };

    const step = () => {
      const began = performance.now();
      const tick = (now: number) => {
        const t = clamp((now - began) / move);
        draw(ease(t) * street);
        if (t < 1) frame = requestAnimationFrame(tick);
        else timer = window.setTimeout(step, rest);
      };
      frame = requestAnimationFrame(tick);
    };
    const pause = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };

    const sizes = new ResizeObserver(measure);
    sizes.observe(canvas);
    const view = new IntersectionObserver(([entry]) => {
      if (still || seen === entry!.isIntersecting) return;
      seen = entry!.isIntersecting;
      pause();
      if (seen) {
        draw(0);
        timer = window.setTimeout(step, 1200);
      }
    });
    view.observe(canvas);
    this.#stop = () => {
      pause();
      sizes.disconnect();
      view.disconnect();
    };
  }

  disconnectedCallback() {
    this.#stop?.();
  }
}

if (!customElements.get('punched-houses')) customElements.define('punched-houses', PunchedHouses);
