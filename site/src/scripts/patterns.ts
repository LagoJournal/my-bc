/**
 * One picture for each module of the agent: a single idea in dots and squares, symmetric and slow. Cyan is the
 * machine at work, and amber is what matters. The glow comes from screen.ts.
 */
import { tube, type Screen } from './screen';

export interface Facts {
  /** What the agent reads in an invoice, and the hash of everything up to there. The last one is on the chain. */
  read: { text: string; hash: string }[];
}
type Draw = (time: number) => void;
type Pattern = (pen: CanvasRenderingContext2D, width: number, height: number, facts: Facts) => Draw;

const TAU = Math.PI * 2;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const mix = (from: number, to: number, n: number) => from + (to - from) * n;
const bell = (n: number) => Math.exp(-n * n);
const cyan = (light: number) => `rgba(120,222,235,${clamp(light)})`;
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
 * Judge. A cube with a scanner in the middle that points at you. Its line of light goes up and down, and mostly finds
 * nothing. When something is there, the line bends over it. What isn't normal comes out amber.
 */
const judge: Pattern = (pen, width, height) => {
  const middle = { x: width / 2, y: height / 2 };
  const front = Math.min(width, height) * 0.41;
  const back = front * 0.36;
  const plane = front * 0.8;
  const across = 41;
  const rows = 31;
  const pass = 3.6; // seconds from one end to the other
  /** What is in the cube on each pass: nothing, something normal or something that isn't. */
  const found = (n: number) => [0, 1, 0, 2, 1, 0, 0, 2][((n % 8) + 8) % 8]!;
  const relief = (n: number, u: number, v: number) => {
    if (!found(n)) return 0;
    const wide = 0.5 + 0.16 * chance(n * 3.1);
    const tall = 0.46 + 0.14 * chance(n * 5.3);
    const round = 2 + 3 * chance(n * 1.9);
    const far = (Math.abs(u / wide) ** round + Math.abs(v / tall) ** round) ** (1 / round);
    return far < 1 ? Math.sqrt(1 - far * far) * (0.85 + 0.15 * Math.cos(u * 14 + n)) : 0;
  };
  return (time) => {
    const turn = Math.floor(time / pass);
    const n = (time % pass) / pass;
    const goes = 0.5 - 0.5 * Math.cos(n * Math.PI);
    const beam = turn % 2 ? goes * 2 - 1 : 1 - goes * 2;
    // The cube, seen from the front.
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    corners.forEach(([x, y], i) => {
      const [a, b] = corners[(i + 1) % 4]!;
      for (let k = 0; k < 28; k++) {
        const s = k / 28;
        for (const half of [front, back]) dot(pen, middle.x + mix(x, a, s) * half, middle.y + mix(y, b, s) * half, half === front ? 1.4 : 1.1, cyan(half === front ? 0.7 : 0.5));
      }
      for (let k = 1; k < 14; k++) {
        const half = mix(back, front, (k / 14) ** 1.4);
        dot(pen, middle.x + x * half, middle.y + y * half, 1.2, cyan(0.55));
      }
    });
    // The lines already scanned fade away, and the shape they found stays a little longer.
    for (let r = 0; r < rows; r++) {
      const v = (r / (rows - 1)) * 2 - 1;
      const reached = Math.acos(clamp((turn % 2 ? 1 - (v + 1) : v) * 0.5 + 0.5) * 2 - 1) / Math.PI;
      const crossed = n >= reached;
      const when = crossed ? turn : turn - 1;
      const other = Math.acos(clamp((when % 2 ? 1 - (v + 1) : v) * 0.5 + 0.5) * 2 - 1) / Math.PI;
      const age = (n - other + (crossed ? 0 : 1)) * pass;
      for (let c = 0; c < across; c++) {
        const u = (c / (across - 1)) * 2 - 1;
        const high = relief(when, u, v);
        const light = high ? 1.1 * Math.exp(-age * 0.42) : 0.3 * Math.exp(-age * 3);
        if (light < 0.03) continue;
        const color = high && found(when) === 2 ? amber : cyan;
        dot(pen, middle.x + u * plane, middle.y + v * plane - high * plane * 0.36, 1.1 + high * 0.8, color(light));
      }
    }
    // The light itself, from the scanner to where it falls.
    const y = middle.y + beam * plane;
    const light = pen.createRadialGradient(middle.x, middle.y, 0, middle.x, middle.y, plane * 1.3);
    light.addColorStop(0, cyan(0.3));
    light.addColorStop(1, cyan(0.05));
    pen.beginPath();
    pen.moveTo(middle.x, middle.y);
    pen.lineTo(middle.x - plane, y);
    pen.lineTo(middle.x + plane, y);
    pen.fillStyle = light;
    pen.fill();
    for (let c = 0; c < across * 2 - 1; c++) {
      const u = (c / (across * 2 - 2)) * 2 - 1;
      const high = relief(turn, u, beam);
      dot(pen, middle.x + u * plane, y - high * plane * 0.36, 1.5, high && found(turn) === 2 ? amber(1) : 'rgba(205,246,252,1)');
    }
    square(pen, middle.x, middle.y, 3, 'rgba(205,246,252,1)');
  };
};

/**
 * Memory. Rings around one centre, like a trunk or a hill on a map. Each is something the contract recorded. They
 * light up and go out calmly, as if one were being remembered.
 */
const memory: Pattern = (pen, width, height) => {
  const full = Math.min(width * 0.44, height * 0.62);
  const flat = 0.56;
  const rings = 11;
  return (time) => {
    for (let r = 0; r < rings; r++) {
      const far = (r + 0.8) / (rings - 0.2);
      const beads = Math.round(14 + r * 13);
      // Each ring has its own slow rhythm, and some of them blink for a moment.
      const beat = time / 5.5 + chance(r * 3.3) * 9;
      const turn = Math.floor(beat);
      const n = beat - turn;
      const chosen = chance(r * 13.7 + turn * 5.1);
      let lit = chosen > 0.45 ? ease(n / 0.25) * (1 - ease((n - 0.55) / 0.4)) : 0;
      if (chosen > 0.86) lit *= n > 0.28 && n < 0.42 ? 0.35 + 0.65 * Math.round(0.5 + 0.5 * Math.sin(time * 16)) : 1;
      const warm = chosen > 0.8;
      for (let i = 0; i < beads; i++) {
        const angle = (i / beads) * TAU;
        const bend = 1 + 0.05 * far * Math.sin(angle * 3 + 0.6) + 0.035 * far * Math.sin(angle * 2 - 1.1 + r * 0.12);
        const x = width / 2 + Math.cos(angle) * far * bend * full;
        const y = height / 2 + Math.sin(angle) * far * bend * full * flat;
        dot(pen, x, y, 1.25 + 0.65 * lit, warm && lit > 0.02 ? amber(0.4 + 0.6 * lit) : cyan(0.42 + 0.58 * lit));
      }
    }
  };
};

/**
 * Wallet. Light arrives at one point, which is the agent asking. From there a beam leaves for one of three places,
 * the three things the wallet can do.
 */
const wallet: Pattern = (pen, width, height) => {
  const unit = Math.min(width, height) / 100;
  const middle = { x: width / 2, y: height / 2 };
  const rays = 7;
  const far = 41 * unit;
  const spread = 13 * unit;
  const ends = [-1, 0, 1].map((side) => ({ x: middle.x + side * far * 0.86, y: middle.y + far }));
  const beads = 30;
  const round = 4.4;
  const beam = (from: { x: number; y: number }, to: { x: number; y: number }, front: number, color: (light: number) => string, rest: number, shown: number) => {
    for (let i = 0; i <= beads; i++) {
      const n = i / beads;
      const tail = n < front ? Math.exp(-(front - n) * 1.3) : 0;
      dot(pen, mix(from.x, to.x, n), mix(from.y, to.y, n), 1.1 + 0.8 * tail * shown, tail * shown > 0.05 ? color(rest + tail * shown) : cyan(rest));
    }
  };
  return (time) => {
    const turn = Math.floor(time / round);
    const at = time % round;
    const method = Math.floor(chance(turn * 2.7 + 1) * 3);
    const shown = 1 - ease((at - 3.5) / 0.8);
    // The request.
    for (let r = 0; r < rays; r++) {
      const side = (r / (rays - 1)) * 2 - 1;
      const from = { x: middle.x + side * spread, y: middle.y - far };
      beam(from, middle, (at - 0.1) / 1.1, cyan, 0.36, 1 - ease((at - 1.3) / 0.9));
    }
    // What the wallet does with it.
    ends.forEach((end, m) => {
      const mine = m === method;
      const long = Math.hypot(end.x - middle.x, end.y - middle.y);
      const side = { x: (-(end.y - middle.y) / long) * spread * 0.42, y: ((end.x - middle.x) / long) * spread * 0.42 };
      for (let r = 0; r < 3; r++) {
        const to = { x: end.x + side.x * (r - 1), y: end.y + side.y * (r - 1) };
        beam(middle, to, mine ? (at - 1.5) / 1.1 : 0, amber, 0.36, shown);
      }
      const lands = mine ? ease((at - 2.5) / 0.25) * shown : 0;
      square(pen, end.x, end.y, unit * (1.5 + 1.1 * lands), lands > 0.03 ? amber(0.35 + 0.65 * lands) : cyan(0.5));
    });
    const holds = bell((at - 1.45) / 0.4);
    square(pen, middle.x, middle.y, unit * (2 + 1.3 * holds), at > 1.45 && at < 4 ? amber(1) : 'rgba(205,246,252,1)');
  };
};

/**
 * Reporter. A grid of dots, one for each thing the agent does. Now and then one is flagged, and that sends the news
 * to both sides, dot by dot: the portal and the email. When it's approved, the grid goes back to calm.
 */
const reporter: Pattern = (pen, width, height) => {
  const count = 15;
  const gap = (Math.min(width, height) * 0.8) / (count - 1);
  const left = width / 2 - (gap * (count - 1)) / 2;
  const top = height / 2 - (gap * (count - 1)) / 2;
  const round = 6;
  return (time) => {
    const turn = Math.floor(time / round);
    const at = time % round;
    const column = 2 + Math.floor(chance(turn * 3.7 + 2) * (count - 4));
    const row = 2 + Math.floor(chance(turn * 5.9 + 4) * (count - 4));
    const calm = 1 - ease((at - 5) / 0.6);
    const flagged = ease(at / 0.2) * calm;
    const blink = at < 1.4 ? 0.55 + 0.45 * Math.sign(Math.sin(at * 13)) : 1;
    for (let y = 0; y < count; y++) {
      for (let x = 0; x < count; x++) {
        const apart = Math.max(Math.abs(x - column), Math.abs(y - row));
        const [px, py] = [left + x * gap, top + y * gap];
        if (!apart) {
          square(pen, px, py, gap * (0.1 + 0.2 * flagged), flagged > 0.05 ? amber(blink * flagged) : cyan(0.35));
          continue;
        }
        // The news leaves along the row, one dot after the other, and stays on at both ends.
        const told = y === row ? ease((at - 1.4 - Math.abs(x - column) * 0.13) / 0.12) * calm : 0;
        const end = y === row && (x === 0 || x === count - 1);
        const ring = at > 0.3 && at < 3 ? 0.5 * bell((apart - (at - 0.3) * 7) / 0.8) * Math.exp(-apart * 0.16) : 0;
        if (end && told) square(pen, px, py, gap * (0.1 + 0.2 * told), amber(told));
        else if (told > 0.02) dot(pen, px, py, gap * (0.075 + 0.05 * told), amber(0.3 + 0.6 * told));
        else dot(pen, px, py, gap * (0.075 + 0.1 * ring), cyan(0.5 + ring));
      }
    }
  };
};

const patterns: Record<string, Pattern> = { reader, judge, memory, wallet, reporter };
/** The moment to show where nothing should move. */
const STILL: Record<string, number> = { reader: 9.6, judge: 13.2, memory: 4, wallet: 2.9, reporter: 4 };
/** How long the light stays on each screen. */
const FADE: Record<string, number> = { reader: 0.35, judge: 0.4, memory: 0.4, wallet: 0.5, reporter: 0.4 };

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

if (!customElements.get('module-pattern')) customElements.define('module-pattern', ModulePattern);
