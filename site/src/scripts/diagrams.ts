/**
 * The agent's two diagrams, in dots and squares. A solid square is something that happened, a hollow one is something
 * refused, and amber is what involves the owner. On narrow screens they run downwards.
 */
import { amber, clamp, cyan, dot, play, square } from './drawing';

type Pen = CanvasRenderingContext2D;
interface Diagram {
  still: number;
  /** How tall it needs to be for this width. */
  tall(width: number): number;
  /** Paints what never moves, and returns how to paint the light that travels over it. */
  draw(pen: Pen, width: number, height: number): (pen: Pen, time: number) => void;
}

const NARROW = 1080;
const GROUND = '#0f2b33';
const TEXT = '#dcebea';
const DIM = '#7fa3a8';
const sans = (size: number) => `${size}px Heros, sans-serif`;
const label = (size: number) => `${size}px Michroma, sans-serif`;
const code = (size: number) => `${size}px ui-monospace, 'Cascadia Code', Menlo, Consolas, monospace`;

function write(pen: Pen, text: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
  pen.font = font;
  pen.fillStyle = color;
  pen.textAlign = align;
  text.split('\n').forEach((line, i) => pen.fillText(line, x, y + i * 19));
}
function hollow(pen: Pen, x: number, y: number, half: number, color: string) {
  square(pen, x, y, half + 0.8, color);
  square(pen, x, y, half - 0.8, GROUND);
}
/** How much light a passing front leaves at a distance behind it. */
const wake = (behind: number, long: number) => (behind < 0 ? Math.exp(-((behind / (long * 0.12)) ** 2)) : Math.exp(-behind / long));
const swell = (n: number) => (n < 0 || n > 1 ? 0 : Math.sin(n * Math.PI));

type End = 'refused' | 'owner' | 'paid';
/** The checks in the order of judge.ts, and then the contract's own. `at` is how far along the way each one is. */
const CHECKS: { at: number; name: string; end: End }[] = [
  { at: 0.19, name: 'Signed by\nthe supplier', end: 'refused' },
  { at: 0.29, name: 'Supplier\napproved', end: 'refused' },
  { at: 0.39, name: 'Not handled\nbefore', end: 'refused' },
  { at: 0.49, name: 'Supplier paid\nbefore', end: 'owner' },
  { at: 0.59, name: 'Within 30%\nof the usual', end: 'owner' },
  { at: 0.69, name: 'Small enough\nto register', end: 'owner' },
  { at: 0.845, name: 'Inside the budget\nand pay limit', end: 'owner' },
];
/** One line for each invoice. The paid ones are in the middle, the owner's before them and the refused after. */
const LINES: { check: number; end: End }[] = [
  ...[3, 3, 4, 4, 5, 5, 6, 6].map((check) => ({ check, end: 'owner' as const })),
  ...Array.from({ length: 11 }, () => ({ check: CHECKS.length, end: 'paid' as const })),
  ...[2, 2, 1, 1, 0, 0].map((check) => ({ check, end: 'refused' as const })),
];

const way: Diagram = {
  still: 9,
  tall: (width) => (width < NARROW ? 900 : 104 + LINES.length * 19),
  draw(pen, width, height) {
    const narrow = width < NARROW;
    const edge = narrow ? Math.max(22, width / 2 - 220) : Math.min(64, Math.max(20, width * 0.044));
    const step = 12;
    const apart = narrow ? (width - edge * 2) / LINES.length : 19;
    // Along is the way an invoice goes, and across is from one invoice to the next.
    const [start, end] = narrow ? [30, height - 34] : [edge, width - edge - 8];
    const across = narrow ? edge + apart / 2 : 96;
    const stops = CHECKS.map(({ at }, i) => (narrow ? 138 + i * 92 + (i === CHECKS.length - 1 ? 40 : 0) : start + (end - start) * at));
    const place = (along: number, line: number): [number, number] => (narrow ? [across + line * apart, along] : [along, across + line * apart]);
    // Where every dot goes along the way. Narrow screens write the name of each check on it, so the dots leave it room.
    const steps: number[] = [];
    const parts = narrow ? [start, ...stops.map((stop, i) => stop + (i === 0 || i === CHECKS.length - 1 ? 62 : 41))] : [start];
    parts.forEach((from, i) => {
      const to = (narrow ? stops[i] : undefined) ?? end;
      const count = Math.round((to - from) / step);
      for (let k = 0; k < count; k++) steps.push(from + ((to - from) * k) / count);
    });

    const lines = LINES.map(({ check, end: kind }, i) => {
      const last = stops[check] ?? end;
      const dots: { x: number; y: number; along: number; size: number; light: number }[] = [];
      for (const along of steps) {
        if (along > last - 9) break;
        const passed = stops.filter((stop) => along > stop).length;
        const [x, y] = place(along, i);
        dots.push({ x, y, along, size: (narrow ? 1.1 : 1.4) + passed * (narrow ? 0.22 : 0.36), light: 0.34 + passed * 0.05 });
      }
      return { dots, last, kind, square: place(last, i) };
    });
    const half = narrow ? 4 : 5.5;
    const finish = (to: Pen, line: (typeof lines)[number], light: number) => {
      const [x, y] = line.square;
      if (light > 0.62) square(to, x, y, half + 5 * (light - 0.6), (line.kind === 'owner' ? amber : cyan)((light - 0.6) * 0.6));
      if (line.kind === 'refused') hollow(to, x, y, half, cyan(light));
      else square(to, x, y, half, (line.kind === 'owner' ? amber : cyan)(light));
    };
    for (const line of lines) {
      for (const { x, y, size, light } of line.dots) dot(pen, x, y, size, cyan(light));
      finish(pen, line, 0.6);
    }

    if (narrow) {
      write(pen, 'Invoices arrive', edge, 16, sans(15), DIM);
      CHECKS.forEach(({ name }, i) => {
        const first = i === 0 || i === CHECKS.length - 1;
        if (first) write(pen, i ? 'The contract checks' : 'The wallet server checks', width / 2, stops[i]! + 24, label(11), TEXT, 'center');
        write(pen, name.replace('\n', ' '), width / 2, stops[i]! + (first ? 47 : 26), sans(15), DIM, 'center');
      });
      write(pen, 'Paid', width / 2, height - 6, sans(15), DIM, 'center');
    } else {
      write(pen, 'Invoices\narrive', start, 50, sans(15), DIM);
      CHECKS.forEach(({ name }, i) => write(pen, name, stops[i]!, 50, sans(15), DIM, 'center'));
      write(pen, 'Paid', end + 8, 50, sans(15), DIM, 'right');
      write(pen, 'The wallet server checks', stops[0]! - 38, 14, label(12), TEXT);
      write(pen, 'The contract checks', stops.at(-1)!, 14, label(12), TEXT, 'center');
    }

    // One invoice leaves every second and a bit, never next to the one before it.
    const every = 1.3;
    const speed = (end - start) / 11;
    const long = (end - start) * 0.09;
    const round = LINES.length * every;
    return (to, time) => {
      lines.forEach((line, i) => {
        const since = (((time - ((i * 9) % LINES.length) * every) % round) + round) % round;
        const front = start + since * speed;
        const arrives = (line.last - start) / speed;
        for (const { x, y, along, size, light } of line.dots) {
          const lit = wake(Math.min(front, line.last) - along, long) * (since > arrives ? Math.exp(-(since - arrives) * 1.2) : 1);
          if (lit > 0.03) dot(to, x, y, size * (1 + 0.35 * lit), cyan(light + 0.75 * lit));
        }
        const after = since - arrives;
        if (after > 0) finish(to, line, 0.6 + 0.4 * clamp(after / 0.5) * Math.exp(-Math.max(0, after - 1.5) / 2.5));
      });
    };
  },
};

/** What Claude could ask for, by where it arrives. Only two of them have a way in. */
const ASKS = [
  { at: -12, name: 'send me the key', open: false },
  { at: -6, name: 'register_debt', open: true },
  { at: 0, name: 'sign this', open: false },
  { at: 6, name: 'pay_debt', open: true },
  { at: 12, name: 'withdraw', open: false },
];
/** Where each wall starts and ends, in dots from the middle. */
const SERVER = [16.4, 20.5] as const;
const CONTRACT = [9.3, 12.5] as const;
const KEY = -14.5;

/** From one dot to the next. */
const keyGap = (width: number) => Math.min(13, width < NARROW ? (width - 40) / 41 : (width / 2 - 195) / 35);

const key: Diagram = {
  still: 4.6,
  tall: (width) => (width < NARROW ? 41 * keyGap(width) + 300 : 600),
  draw(pen, width, height) {
    const narrow = width < NARROW;
    const gap = keyGap(width);
    const middle = narrow ? { x: width / 2, y: 178 + 20 * gap } : { x: width / 2, y: height / 2 + 12 };
    /** Along goes from Claude to the money. Across is from one thing Claude asks to the next. */
    const place = (along: number, across: number): [number, number] =>
      narrow ? [middle.x + across * gap, middle.y + along * gap] : [middle.x + along * gap, middle.y + across * gap];
    const small = narrow ? 0.62 : 1;

    // The walls are cut out of the same field of waves that goes around the dashboard. Every open way has its door.
    const mesh = narrow ? 5 : 7;
    const door = narrow ? 1.1 : 0.9;
    const field: { x: number; y: number }[] = [];
    const reach = SERVER[1] * gap;
    for (let row = 0, down = -reach; down <= reach; row++, down += mesh * 0.866) {
      for (let right = -reach + (row % 2) * mesh * 0.5; right <= reach; right += mesh) {
        const [a, b] = narrow ? [down / gap, right / gap] : [right / gap, down / gap];
        const far = Math.max(Math.abs(a), Math.abs(b));
        const server = far >= SERVER[0];
        if (!server && (far < CONTRACT[0] || far > CONTRACT[1])) continue;
        // The owner doesn't go through the server, so there it's wide open.
        if (a > 0 ? Math.abs(b) < (server ? 3 : door) : ASKS.some(({ at, open }) => open && Math.abs(b - at) < door)) continue;
        field.push({ x: middle.x + right, y: middle.y + down });
      }
    }
    const SHADES = 7;
    /** The waves come from the key and the money, and from wherever something reaches a wall. */
    const walls = (to: Pen, time: number, hit?: { at: [number, number]; strength: number; way: number }) => {
      const drops = [
        { at: place(KEY, 0), strength: 0.75, way: 1 },
        { at: place(0, 0), strength: 0.6, way: 1 },
        { at: place(20, 0), strength: 0.5, way: 1 },
        ...(hit ? [hit] : []),
      ];
      const shades = Array.from({ length: SHADES }, () => new Path2D());
      for (const { x, y } of field) {
        let sum = 0;
        let total = 0;
        for (const drop of drops) {
          const far = Math.hypot(x - drop.at[0], y - drop.at[1]) * (narrow ? 1.6 : 1);
          const strength = drop.strength * Math.exp(-far / 340);
          sum += strength * Math.cos(far * (0.1 - 0.05 * drop.strength) - time * drop.way * 0.9);
          total += strength;
        }
        const level = clamp(0.42 + (0.62 * sum) / (total ** 0.62 + 0.12));
        const radius = mesh * (0.07 + 0.42 * level ** 1.5);
        const path = shades[Math.min(SHADES - 1, Math.floor(level * SHADES))]!;
        path.moveTo(x + radius, y);
        path.arc(x, y, radius, 0, Math.PI * 2);
      }
      shades.forEach((path, i) => {
        to.fillStyle = cyan(0.34 + (0.6 * i) / (SHADES - 1));
        to.fill(path);
      });
    };

    const outside = (i: number) => (narrow ? -20 - (124 - i * 24) / gap : -34);
    const paths = ASKS.map(({ at, open }, i) => {
      const dots: { a: number; x: number; y: number }[] = [];
      const last = open ? -4 : -22;
      for (let a = last; a >= outside(i); a--) {
        const [x, y] = place(a, at);
        dots.push({ a, x, y });
      }
      return { open, last, first: outside(i), dots, stop: place(-21.6, at) };
    });
    const own = Array.from({ length: narrow ? 23 : 31 }, (_, i) => {
      const [x, y] = place(4 + i, 0);
      return { a: 4 + i, x, y };
    });
    for (const { open, dots, stop } of paths) {
      for (const { x, y } of dots) dot(pen, x, y, (open ? 2.3 : 1.6) * small, cyan(open ? 0.6 : 0.36));
      if (!open) hollow(pen, ...stop, narrow ? 3.6 : 5.5, cyan(0.6));
    }
    for (const { x, y } of own) dot(pen, x, y, 2.3 * small, amber(0.6));
    const money = (to: Pen, light: number) => {
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) square(to, ...place(a, b), gap * 0.35, cyan(light));
    };
    const secret = (to: Pen, light: number) => {
      const half = narrow ? 5 : 8;
      if (light > 0.8) square(to, ...place(KEY, 0), half + 14 * (light - 0.8) * small, amber((light - 0.8) * 1.2));
      square(to, ...place(KEY, 0), half, amber(light));
    };
    money(pen, 0.72);
    secret(pen, 0.8);

    const names = label(narrow ? 11 : 12);
    ASKS.forEach(({ at, name, open }, i) => {
      const [x, y] = place(outside(i), at);
      const font = open ? code(narrow ? 13 : 14) : sans(narrow ? 14 : 15);
      if (narrow) write(pen, name, x + 7, y + 7, font, open ? '#9be9f2' : DIM);
      else write(pen, name, x - 16, y + 5, font, open ? '#9be9f2' : DIM, 'right');
    });
    if (narrow) {
      const left = (k: number) => middle.x - k * gap;
      write(pen, 'Claude asks', left(20), 14, names, TEXT);
      write(pen, 'Wallet server', left(20), middle.y + 20 * gap + 22, names, TEXT);
      write(pen, 'Contract', left(12), middle.y + 12 * gap + 21, names, TEXT);
      write(pen, 'Money', middle.x + 9, middle.y + 5 * gap + 4, names, TEXT);
      write(pen, 'Key', middle.x + 10, middle.y + KEY * gap + 4, label(10), amber(1));
      const [x, y] = place(27, 0);
      write(pen, 'The owner', x, y + 16, sans(16), amber(1), 'center');
      write(pen, 'Their own wallet, straight to the contract', x, y + 36, sans(14), DIM, 'center');
    } else {
      write(pen, 'Claude asks', place(-34, 0)[0] - 16, place(0, -12)[1] - 34, names, TEXT, 'right');
      write(pen, 'Wallet server', middle.x, middle.y - 20 * gap - 18, names, TEXT, 'center');
      write(pen, 'Contract', middle.x, middle.y - 12 * gap - 14, names, TEXT, 'center');
      write(pen, 'Money', middle.x, middle.y - 3 * gap - 14, names, TEXT, 'center');
      write(pen, 'Key', place(KEY, 0)[0], middle.y + 30, names, amber(1), 'center');
      const [x] = place(35, 0);
      write(pen, 'The owner', x + 4, middle.y - 2, sans(17), amber(1));
      write(pen, 'Their own wallet,\nstraight to the contract', x + 4, middle.y + 19, sans(15), DIM);
    }

    // One at a time: what Claude asks, in this order, and then the owner.
    const order = [1, 0, 3, 4, 2];
    const each = 5;
    const speed = 11; // dots in a second
    const long = 5;
    return (to, time) => {
      const turn = Math.floor(time / each) % (order.length + 1);
      const since = time % each;
      const calm = clamp((each - since) / 0.8);
      const which = order[turn];
      if (which === undefined) {
        walls(to, time);
        const front = own.at(-1)!.a - since * speed;
        for (const { a, x, y } of own) {
          const lit = wake(a - Math.max(front, 4), long) * calm;
          if (lit > 0.03) dot(to, x, y, 2.3 * small * (1 + 0.35 * lit), amber(0.6 + 0.4 * lit));
        }
        money(to, 0.72 + 0.28 * swell((since - 2.7) / 2.2));
        return;
      }
      const { open, first, last, dots, stop } = paths[which]!;
      const touches = (-21 - first) / speed;
      walls(to, time, { at: stop, strength: 0.9 * swell((since - touches) / (each - touches)), way: open ? 1 : -1 });
      const front = first + since * speed;
      const arrives = (last - first) / speed;
      const gone = since > arrives ? Math.exp(-(since - arrives) * 1.4) : 1;
      for (const { a, x, y } of dots) {
        const lit = wake(Math.min(front, last) - a, long) * gone * calm;
        if (lit > 0.03) dot(to, x, y, (open ? 2.3 : 1.6) * small * (1 + 0.35 * lit), cyan(0.5 + 0.5 * lit));
      }
      if (open) {
        secret(to, 0.8 + 0.2 * swell((since - (KEY - first) / speed + 0.5) / 1.8));
        money(to, 0.72 + 0.28 * swell((since - arrives) / 1.9));
      } else hollow(to, ...stop, narrow ? 3.6 : 5.5, cyan(0.6 + 0.4 * swell((since - arrives) / 2)));
    };
  },
};

const diagrams: Record<string, Diagram> = { way, key };

class DotDiagram extends HTMLElement {
  #stop?: () => void;

  connectedCallback() {
    const { still, tall, draw } = diagrams[this.dataset.name!]!;
    const canvas = this.querySelector('canvas')!;
    const pen = canvas.getContext('2d')!;
    const ground = document.createElement('canvas');
    const scale = Math.min(devicePixelRatio, 2);
    let light: ((pen: Pen, time: number) => void) | undefined;
    let gone = false;
    this.#stop = () => (gone = true);

    // The labels are drawn, so their typefaces have to be there first.
    Promise.allSettled([document.fonts.load('16px Heros'), document.fonts.load('16px Michroma')]).then(() => {
      if (gone) return;
      this.#stop = play(this, {
        still,
        sized: (width) => {
          const height = tall(width);
          canvas.style.height = `${height}px`;
          canvas.width = ground.width = width * scale;
          canvas.height = ground.height = height * scale;
          const under = ground.getContext('2d')!;
          under.setTransform(scale, 0, 0, scale, 0, 0);
          pen.setTransform(scale, 0, 0, scale, 0, 0);
          light = draw(under, width, height);
        },
        paint: (time) => {
          pen.save();
          pen.setTransform(1, 0, 0, 1, 0, 0);
          pen.clearRect(0, 0, canvas.width, canvas.height);
          pen.drawImage(ground, 0, 0);
          pen.restore();
          light?.(pen, time);
        },
      });
    });
  }

  disconnectedCallback() {
    this.#stop?.();
  }
}

if (!customElements.get('dot-diagram')) customElements.define('dot-diagram', DotDiagram);
