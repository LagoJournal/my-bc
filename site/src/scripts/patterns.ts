/**
 * One picture for each module of the agent: a single idea in dots and squares, symmetric and slow. Cyan is the
 * machine at work, and amber is what matters. The glow comes from screen.ts.
 */
import { tube, type Screen } from './screen';

export interface Facts {
  /** What the agent reads in an invoice, and the hash of everything up to there. The last one is on the chain. */
  read: { text: string; hash: string }[];
  /** The hashes the contract recorded, oldest first. */
  recorded: string[];
}
type Draw = (time: number) => void;
type Pattern = (pen: CanvasRenderingContext2D, width: number, height: number, facts: Facts) => Draw;

const TAU = Math.PI * 2;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const mix = (from: number, to: number, n: number) => from + (to - from) * n;
const bell = (n: number) => Math.exp(-n * n);
const cyan = (light: number) => `rgba(120,222,235,${clamp(light)})`;
const WHITE = 'rgb(205,246,252)';
const amber = (light: number) => `rgba(255,176,32,${clamp(light)})`;
/** The same number from 0 to 1 every time for the same seed. */
const chance = (seed: number) => {
  const wave = Math.sin(seed * 127.1 + 3.3) * 43758.5453;
  return wave - Math.floor(wave);
};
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
 * Reader. One keccak hash. Each thing read from the invoice shows up below it, and changes every character. They are
 * the real hashes, and the last one is the invoice's own.
 */
const reader: Pattern = (pen, width, height, { read }) => {
  const short = (hash: string) => `${hash.slice(0, 10)}…${hash.slice(-8)}`;
  const names = read.map(({ hash }) => short(hash));
  const long = names[0]!.length;
  const cell = Math.min((width * 0.82) / long, 24);
  const size = cell / 0.62;
  const left = width / 2 - (cell * long) / 2;
  const middle = height / 2;
  const small = Math.max(11, size * 0.44);
  const each = 1.7;
  const round = (read.length + 2.4) * each;
  const hex = '0123456789abcdef';
  return (time) => {
    const at = time % round;
    const step = Math.min(read.length - 1, Math.floor(at / each));
    const since = at - step * each;
    pen.textBaseline = 'middle';
    pen.textAlign = 'center';
    pen.font = `${size}px ui-monospace, Menlo, Consolas, monospace`;
    const last = step === read.length - 1;
    for (let i = 0; i < long; i++) {
      const fixed = i < 2 || names[0]![i] === '…';
      // From the middle outwards, every character runs until it finds its place.
      const settles = 0.35 + (Math.abs(i - long / 2) / long) * 1.1;
      const runs = !fixed && since < settles;
      const letter = runs ? hex[Math.floor(chance(i * 7.7 + Math.floor(time * 18)) * 16)]! : names[step]![i]!;
      const slide = runs ? ((time * 18) % 1) - 0.5 : 0;
      pen.fillStyle = cyan(runs ? 0.55 : last ? 1 : 0.8);
      pen.fillText(letter, left + (i + 0.5) * cell, middle + slide * size * 0.35);
    }
    pen.textAlign = 'left';
    pen.font = `${small}px ui-monospace, Menlo, Consolas, monospace`;
    const gone = 1 - ease((at - round + 0.7) / 0.6);
    for (let i = 0; i <= step; i++) {
      const age = at - i * each;
      const letters = Math.floor(age * 34);
      const newest = i === step && !last;
      pen.fillStyle = amber((newest || last ? 1 : 0.55) * gone);
      pen.fillText(read[i]!.text.slice(0, letters), left + cell * 0.1, middle + size * 1.7 + i * small * 1.75);
    }
  };
};

/**
 * Judge. A laser that points at you, opened like a fan, goes up and down through a bit of smoke. Mostly it finds
 * nothing. When something is there, the light bends over it and stays for a moment. The unusual ones are amber.
 */
const judge: Pattern = (pen, width, height) => {
  const middle = { x: width / 2, y: height / 2 };
  const wide = Math.min(width * 0.45, height * 0.5);
  const tall = Math.min(width, height) * 0.4;
  const rays = 45;
  const rows = 15;
  const pass = 3.4; // seconds from one end to the other
  /** What each pass finds: nothing, something normal or something that isn't. */
  const found = (n: number) => [0, 1, 0, 2][((n % 4) + 4) % 4]!;
  const relief = (n: number, u: number, v: number) => (found(n) ? Math.sqrt(Math.max(0, 1 - (u / 0.42) ** 2 - (v / 0.62) ** 2)) : 0);
  const lift = tall * 0.34;
  /** When the line goes over a height, from 0 to 1 in its pass. */
  const reaches = (n: number, v: number) => Math.acos(n % 2 ? -v : v) / Math.PI;
  return (time) => {
    const turn = Math.floor(time / pass);
    const n = (time % pass) / pass;
    const beam = Math.cos(n * Math.PI) * (turn % 2 ? -1 : 1);
    const y = middle.y + beam * tall;
    // What it found is drawn in a few lines, that go out slowly.
    for (let i = 0; i < rows; i++) {
      const v = ((i + 0.5) / rows) * 2 - 1;
      const when = n >= reaches(turn, v) ? turn : turn - 1;
      const age = (n - reaches(when, v) + turn - when) * pass;
      const warm = found(when) === 2;
      for (let c = 0; c < 61; c++) {
        const u = (c / 60) * 2 - 1;
        const high = relief(when, u, v);
        const light = high ? 1.25 * Math.exp(-age * 0.38) : 0.3 * Math.exp(-age * 2.6);
        if (light > 0.03) dot(pen, middle.x + u * wide, middle.y + v * tall - high * lift, high ? 1.6 : 0.9, (warm && high ? amber : cyan)(light));
      }
    }
    // The fan. Smoke drifts through it, so no ray is even.
    for (let c = 0; c < rays; c++) {
      const u = (c / (rays - 1)) * 2 - 1;
      const high = relief(turn, u, beam);
      const end = { x: middle.x + u * wide, y: y - high * lift };
      const color = high && found(turn) === 2 ? amber : cyan;
      const light = pen.createLinearGradient(middle.x, middle.y, end.x, end.y);
      for (let k = 0; k <= 6; k++) {
        const smoke = 0.5 + 0.5 * Math.sin(c * 0.55 + k * 1.3 - time * 1.1) * Math.sin(c * 0.21 - k * 0.8 + time * 0.6);
        light.addColorStop(k / 6, color((0.1 + 0.5 * smoke) * (0.95 - (0.45 * k) / 6)));
      }
      pen.beginPath();
      pen.moveTo(middle.x, middle.y);
      pen.lineTo(end.x, end.y);
      pen.strokeStyle = light;
      pen.lineWidth = 1;
      pen.stroke();
      dot(pen, end.x, end.y, 1.9, color === amber ? amber(1) : WHITE);
    }
    // The lamp, brightest when it looks straight at you, with the long flare of an old lens.
    const straight = bell(beam / 0.22);
    const flare = pen.createLinearGradient(middle.x - wide, 0, middle.x + wide, 0);
    flare.addColorStop(0, cyan(0));
    flare.addColorStop(0.5, cyan(0.25 + 0.75 * straight));
    flare.addColorStop(1, cyan(0));
    pen.fillStyle = flare;
    pen.fillRect(middle.x - wide, middle.y - 0.6 - straight, wide * 2, 1.2 + straight * 2);
    dot(pen, middle.x, middle.y, 3 + 5 * straight, WHITE);
  };
};

/**
 * Memory. Nine memory banks. Each keeps the hash of something the contract recorded, one square for each bit. They
 * switch on line by line, stay, and switch off, and the one being read is amber.
 */
const memory: Pattern = (pen, width, height, { recorded }) => {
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
};

/**
 * Wallet. A mesh of dots, with something moving under it like under a carpet. It comes in from the left, which is
 * the agent asking, and in the middle it splits towards three points, the three things the wallet can do.
 */
const wallet: Pattern = (pen, width, height) => {
  const across = 37;
  const rows = 25;
  const wide = width * 0.92;
  const tall = Math.min(height * 0.7, wide * 0.78);
  const left = width / 2 - wide / 2;
  const top = height / 2 - tall / 2 + tall * 0.06;
  const round = 7;
  const ends = [-0.62, 0, 0.62];
  return (time) => {
    const turn = Math.floor(time / round);
    const at = time % round;
    // The three waves never leave together, nor with the same size.
    const waves = ends.map((end, i) => {
      const place = (i + Math.floor(chance(turn * 1.7) * 3)) % 3;
      const starts = 2.3 + place * 0.55;
      const n = (at - starts) / (1.7 + place * 0.25);
      const go = ease(n);
      return { x: go * 0.8, y: end * ease(go * 1.15), high: [1.05, 0.8, 0.58][place]! * ease(n / 0.18) * (1 - ease((n - 1.02) / 0.35)), wide: [0.23, 0.19, 0.155][place]!, warm: 1 };
    });
    const n = at / 2.3;
    waves.push({ x: mix(-1.15, 0, 1 - (1 - clamp(n)) ** 1.6), y: 0, high: 1.15 * (1 - ease((at - 2.35) / 1.1)), wide: 0.26, warm: 0 });
    for (let r = 0; r < rows; r++) {
      const v = (r / (rows - 1)) * 2 - 1;
      for (let c = 0; c < across; c++) {
        const u = (c / (across - 1)) * 2 - 1;
        let high = 0;
        let warm = 0;
        let pushed = 0;
        for (const wave of waves) {
          if (wave.high < 0.01) continue;
          const [dx, dy] = [u - wave.x, (v - wave.y) * 0.72];
          // A round back, and folds that the cloth makes behind it.
          const own = wave.high * bell(Math.hypot(dx, dy) / wave.wide);
          const folds = dx < 0 ? 0.13 * wave.high * Math.exp(dx * 3.2) * bell(dy / (wave.wide * 1.5)) * Math.sin(dx * 26) * clamp(-dx * 6) : 0;
          high += own + folds;
          pushed += own * dx * 0.5;
          warm += own * wave.warm;
        }
        const light = clamp(0.62 + high * 0.6);
        const x = left + ((u + pushed * 0.5 + 1) / 2) * wide;
        const y = top + ((v + 1) / 2) * tall - high * tall * 0.19;
        dot(pen, x, y, 1.45 + Math.max(0, high) * 1.3, warm > 0.1 ? amber(clamp(0.6 + warm)) : cyan(light));
      }
    }
  };
};

/**
 * Reporter. One dot travels along a line. When it hits a bump it stops, turns amber, and says who knows.
 */
const reporter: Pattern = (pen, width, height) => {
  const wide = width * 0.84;
  const left = width / 2 - wide / 2;
  const base = height * 0.56;
  const tall = Math.min(width, height) * 0.13;
  const beads = 61;
  const round = 5.6;
  const [climbs, stays] = [2.1, 1.3];
  const size = Math.max(12, wide * 0.04);
  return (time) => {
    const turn = Math.floor(time / round);
    const at = time % round;
    const bump = 0.34 + 0.32 * chance(turn * 4.1 + 1);
    const grows = ease(at / 0.8) * (1 - ease((at - round + 0.8) / 0.7));
    const rise = (n: number) => tall * grows * bell((n - bump) / 0.055);
    // It arrives, waits on top, and goes on.
    const n = at < climbs ? (1 - (1 - at / climbs) ** 1.35) * bump : at < climbs + stays ? bump : mix(bump, 1, ((at - climbs - stays) / (round - climbs - stays)) ** 1.35);
    const alarm = ease((at - climbs + 0.12) / 0.12) * (1 - ease((at - climbs - stays) / 0.25));
    for (let i = 0; i < beads; i++) {
      const k = i / (beads - 1);
      const near = alarm * bell((k - bump) / 0.07);
      dot(pen, left + k * wide, base - rise(k), 1.5 + 0.7 * near, near > 0.1 ? amber(0.4 + 0.6 * near) : cyan(0.75));
    }
    const x = left + n * wide;
    const y = base - rise(n);
    const seen = ease(at / 0.25) * (1 - ease((at - round + 0.25) / 0.25));
    dot(pen, x, y, 6 + 2 * alarm, alarm > 0.05 ? amber(1) : `rgba(205,246,252,${seen})`);
    if (alarm < 0.02) return;
    pen.font = `${size}px Michroma, sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const half = pen.measureText('Staff notified').width / 2 + size * 0.9;
    const middle = Math.min(width - half - 14, Math.max(half + 14, x));
    const over = y - size * 3.1;
    pen.globalAlpha = alarm;
    pen.fillStyle = amber(1);
    pen.fillRect(middle - half, over - size, half * 2, size * 2);
    pen.globalCompositeOperation = 'destination-out';
    pen.fillText('Staff notified', middle, over);
    // Dark on light needs more weight than light on dark.
    pen.lineWidth = size * 0.07;
    pen.strokeText('Staff notified', middle, over);
    pen.globalCompositeOperation = 'source-over';
    pen.globalAlpha = 1;
  };
};

const patterns: Record<string, Pattern> = { reader, judge, memory, wallet, reporter };
/** The moment to show where nothing should move. */
const STILL: Record<string, number> = { reader: 9.6, judge: 12.2, memory: 7.2, wallet: 3.7, reporter: 2.8 };
/** How long the light stays on each screen. */
const FADE: Record<string, number> = { reader: 0.35, judge: 0.78, memory: 0.4, wallet: 0.35, reporter: 0.6 };

class ModulePattern extends HTMLElement {
  #stop?: () => void;

  connectedCallback() {
    const name = this.dataset.name!;
    const facts = JSON.parse(this.closest<HTMLElement>('[data-facts]')!.dataset.facts!) as Facts;
    const canvas = this.querySelector('canvas')!;
    const scene = document.createElement('canvas');
    const pen = scene.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scale = Math.min(devicePixelRatio, 2);
    const screen: Screen | undefined = tube(canvas, scene, scale, FADE[name]!);
    const plain = screen ? undefined : canvas.getContext('2d');
    let draw: Draw | undefined;
    let clock = STILL[name]!;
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
      draw = patterns[name]!(pen, width, height, facts);
      paint();
    });
    // The label's typeface has to be there before the first picture.
    document.fonts.load('16px Michroma').finally(() => sized.observe(this));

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

if (!customElements.get('module-pattern')) customElements.define('module-pattern', ModulePattern);
