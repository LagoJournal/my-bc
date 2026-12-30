/** The picture beside the agent's memory. The glow comes from screen.ts. */
import { tube, type Screen } from './screen';

const TAU = Math.PI * 2;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const cyan = (light: number) => `rgba(120,222,235,${clamp(light)})`;
const amber = (light: number) => `rgba(255,176,32,${clamp(light)})`;
const dot = (pen: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) => {
  pen.beginPath();
  pen.arc(x, y, radius, 0, TAU);
  pen.fillStyle = color;
  pen.fill();
};
const square = (pen: CanvasRenderingContext2D, x: number, y: number, half: number, color: string) => {
  pen.fillStyle = color;
  pen.fillRect(x - half, y - half, half * 2, half * 2);
};

/**
 * Nine memory banks. Each keeps the hash of something the contract recorded, one square for each bit. They
 * switch on line by line, stay, and switch off, and the one being read is amber.
 */
function banksOn(pen: CanvasRenderingContext2D, width: number, height: number, recorded: string[]): (time: number) => void {
  const side = 3;
  const bits = 8;
  const apart = 2.4; // between banks, in squares
  const step = (Math.min(width, height) * 0.84) / (side * bits + (side - 1) * apart);
  const size = step * (side * bits + (side - 1) * apart);
  const left = width / 2 - size / 2;
  const top = height / 2 - size / 2;
  const banks = Array.from({ length: side * side }, (_, b) => {
    const hash = recorded[b % recorded.length]!.slice(2);
    return Array.from({ length: bits * bits }, (_, i) => (parseInt(hash[Math.floor(i / 4)]!, 16) >> (3 - (i % 4))) & 1);
  });
  const each = 1.3;
  // The order they are read in, so that neighbours don't follow each other.
  const order = [4, 0, 7, 2, 3, 8, 1, 6, 5];
  const stays = 5; // how many banks are on at the same time
  return (time) => {
    const now = time / each;
    banks.forEach((bank, b) => {
      const since = (now - order.indexOf(b) + order.length * 4) % order.length;
      const x = left + (b % side) * (bits + apart) * step;
      const y = top + Math.floor(b / side) * (bits + apart) * step;
      const reading = since < 1;
      for (let i = 0; i < bits * bits; i++) {
        const row = Math.floor(i / bits);
        const on = since * 1.6 > row / bits && since < stays + row * 0.04;
        const edge = reading && Math.abs(since * 1.6 - row / bits) < 0.09;
        const [px, py] = [x + ((i % bits) + 0.5) * step, y + (row + 0.5) * step];
        if (!on) dot(pen, px, py, step * 0.075, cyan(0.42));
        else if (edge) square(pen, px, py, step * 0.32, amber(1));
        else if (bank[i]) square(pen, px, py, step * 0.32, reading ? amber(0.9) : cyan(0.85 - since * 0.09));
        else dot(pen, px, py, step * 0.1, reading ? amber(0.5) : cyan(0.55));
      }
    });
  };
}

/** The moment to show where nothing should move, and how long the light stays on the screen. */
const STILL = 7.2;
const FADE = 0.4;

class MemoryBanks extends HTMLElement {
  #stop?: () => void;

  connectedCallback() {
    const recorded = JSON.parse(this.dataset.recorded!) as string[];
    const canvas = this.querySelector('canvas')!;
    const scene = document.createElement('canvas');
    const pen = scene.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scale = Math.min(devicePixelRatio, 2);
    const screen: Screen | undefined = tube(canvas, scene, scale, FADE);
    const plain = screen ? undefined : canvas.getContext('2d');
    let draw: ((time: number) => void) | undefined;
    let clock = STILL;
    let before = 0;
    let frame = 0;

    const paint = () => {
      pen.clearRect(0, 0, scene.width, scene.height);
      draw?.(clock);
      if (screen) screen.show(clock);
      else {
        plain?.clearRect(0, 0, canvas.width, canvas.height);
        plain?.drawImage(scene, 0, 0);
      }
    };
    const sized = new ResizeObserver(() => {
      const { width, height } = this.getBoundingClientRect();
      if (!width || !height) return;
      canvas.width = scene.width = width * scale;
      canvas.height = scene.height = height * scale;
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      screen?.resize();
      draw = banksOn(pen, width, height, recorded);
      paint();
    });
    sized.observe(this);

    const move = (now: number) => {
      frame = requestAnimationFrame(move);
      // 30 pictures a second are enough, and leave the page free.
      if (now - before < 30) return;
      clock += Math.min(0.1, (now - before) / 1000);
      before = now;
      paint();
    };
    // It only moves while it can be seen.
    const seen = new IntersectionObserver((entries) => {
      cancelAnimationFrame(frame);
      if (still || !entries.at(-1)!.isIntersecting) return;
      before = performance.now();
      frame = requestAnimationFrame(move);
    });
    seen.observe(this);
    this.#stop = () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      seen.disconnect();
      screen?.drop();
    };
  }

  disconnectedCallback() {
    this.#stop?.();
  }
}

if (!customElements.get('memory-banks')) customElements.define('memory-banks', MemoryBanks);
