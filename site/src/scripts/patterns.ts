/**
 * One generative picture for each module of the agent. Each shows what its module does, with dots:
 * the reader orders letters, the judge is a filter, the memory grows rings like a tree, the wallet keeps a key
 * behind two walls, and the reporter sends word to the owner and waits for the answer.
 */
export interface Facts {
  /** What an invoice says, line by line. */
  lines: string[];
  /** The lines the agent needs. */
  needed: number[];
  /** What the contract recorded, oldest first: each invoice's hash and its amount in USDC. */
  recorded: { hash: string; amount: number }[];
}
type Draw = (time: number) => void;
type Pattern = (pen: CanvasRenderingContext2D, width: number, height: number, facts: Facts) => Draw;

const TAU = Math.PI * 2;
const DIM = [46, 104, 115];
const LIT = [155, 233, 242];
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const mix = (from: number, to: number, n: number) => from + (to - from) * n;
const ink = (light: number) => `rgb(${DIM.map((dim, i) => Math.round(mix(dim, LIT[i]!, clamp(light)))).join()})`;
/** The same number from 0 to 1 every time for the same seed. */
const chance = (seed: number) => {
  const wave = Math.sin(seed * 127.1) * 43758.5453;
  return wave - Math.floor(wave);
};

/** Collects dots by how lit they are, so that each shade is painted once. */
function dots(pen: CanvasRenderingContext2D) {
  const shades = Array.from({ length: 9 }, () => new Path2D());
  return {
    add(x: number, y: number, radius: number, light: number) {
      if (radius < 0.25) return;
      const path = shades[Math.round(clamp(light) * 8)]!;
      path.moveTo(x + radius, y);
      path.arc(x, y, radius, 0, TAU);
    },
    paint: () =>
      shades.forEach((path, i) => {
        pen.fillStyle = ink(i / 8);
        pen.fill(path);
      }),
  };
}

/**
 * Reader. The letters of an invoice float around in disorder. The eye goes along in jumps, and where it lands they
 * fall into place, until the invoice can be read. Then only what the agent needs stays lit.
 */
const reader: Pattern = (pen, width, height, { lines, needed }) => {
  const longest = Math.max(...lines.map((line) => line.length));
  const cell = (width * 0.82) / longest;
  const size = cell / 0.6;
  const lead = Math.min(size * 2.5, (height * 0.7) / lines.length);
  const left = width * 0.09;
  const top = height / 2 - ((lines.length - 1) * lead) / 2;
  const letters = lines.flatMap((line, row) =>
    [...line].flatMap((letter, i) => (letter === ' ' ? [] : [{ letter, row, x: left + (i + 0.5) * cell, y: top + row * lead }])),
  );
  const loose = Math.round((width * height) / 1100);
  const all = letters.map(({ letter }) => letter);
  const jumps = 4; // to read one line
  const starts = 1.6;
  const beat = 0.24;
  const ends = starts + lines.length * jumps * beat;
  const float = (seed: number, time: number) => ({
    x: chance(seed) * width + 16 * Math.sin(time * 0.5 + seed * 3) + 9 * Math.sin(time * 0.9 + seed),
    y: chance(seed + 0.5) * height + 16 * Math.cos(time * 0.42 + seed * 2) + 9 * Math.cos(time * 0.8 + seed * 5),
    turn: Math.sin(time * 0.4 + seed * 7) * 1.4,
  });
  return (time) => {
    const at = time % (ends + 5);
    const gone = ease((at - ends - 3.6) / 1.4);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const write = (letter: string, x: number, y: number, turn: number, scale: number, light: number, shown = 1) => {
      pen.save();
      pen.translate(x, y);
      pen.rotate(turn);
      pen.globalAlpha = shown;
      pen.font = `${size * scale}px ui-monospace, Menlo, Consolas, monospace`;
      pen.fillStyle = ink(light);
      pen.fillText(letter, 0, 0);
      pen.restore();
    };
    // The noise around it steps back while the invoice is being read.
    const quiet = ease((at - starts) / 2) * (1 - gone);
    for (let i = 0; i < loose; i++) {
      const { x, y, turn } = float(i + 400, time);
      write(all[i % all.length]!, x, y, turn, 0.55 + 0.4 * chance(i * 3.1), 0, mix(0.8, 0.2, quiet));
    }
    letters.forEach(({ letter, row, x, y }, i) => {
      const step = row * jumps + Math.floor(((x - left) / (width * 0.82)) * jumps);
      const seen = at - starts - step * beat;
      const placed = ease(seen / 0.5) * (1 - gone);
      const from = float(i, time);
      const glance = Math.exp(-(((seen - 0.25) / 0.3) ** 2));
      const known = ease((at - ends - 0.3) / 0.8);
      const light = mix(0.45, needed.includes(row) ? 1 : mix(0.6, 0.12, known), placed);
      write(letter, mix(from.x, x, placed), mix(from.y, y, placed), from.turn * (1 - placed), 1 + 0.35 * glance, light + glance);
    });
  };
};

/**
 * Judge. Invoices fall through three sieves. The first closes for the ones nobody signed, the hollow ones.
 * The second stops new suppliers, the square ones. The third has holes for usual amounts, so the big ones can't pass.
 * What the last two stop isn't lost: it rolls off to the owner.
 */
const judge: Pattern = (pen, width, height) => {
  const lanes = Math.max(9, Math.round(width / 40));
  const lane = width / lanes;
  const usual = lane * 0.17;
  const sieves = [0.3, 0.53, 0.76].map((at) => at * height);
  const speed = height / 7;
  const every = 0.95;
  const kindOf = (seed: number) => {
    const dice = chance(seed);
    if (dice < 0.24) return { stop: 0, shape: 'hollow', radius: usual };
    if (dice < 0.38) return { stop: 1, shape: 'square', radius: lane * 0.29 };
    if (dice < 0.54) return { stop: 2, shape: 'full', radius: lane * 0.36 };
    return { stop: 3, shape: 'full', radius: usual * (0.75 + 0.35 * chance(seed * 3)) };
  };
  return (time) => {
    const field = dots(pen);
    const hits = sieves.map(() => Array<number>(lanes).fill(0));
    pen.lineWidth = Math.max(1.2, usual * 0.4);
    for (let l = 0; l < lanes; l++) {
      const clock = time + 40 + chance(l * 5.7) * every;
      const newest = Math.floor(clock / every);
      for (let n = newest; n > newest - 16; n--) {
        const seed = l * 91.3 + (n % 997) * 7.7;
        const { stop, shape, radius } = kindOf(seed);
        const age = clock - n * every - chance(seed * 1.9) * every * 0.5;
        let y = age * speed - radius;
        let x = (l + 0.5) * lane;
        // They come in disorder, and leave in line.
        x += (chance(seed * 2.3) - 0.5) * lane * 2.2 * (1 - ease(y / (sieves[0]! * 0.92)));
        let light = 0.45 + 0.55 * clamp((y - sieves[2]!) / 40);
        let shown = 1;
        if (stop < 3) {
          const rest = sieves[stop]! - radius - lane * 0.06;
          if (y > rest) {
            const late = (y - rest) / speed;
            hits[stop]![l] = Math.max(hits[stop]![l]!, Math.exp(-late * 3));
            y = rest - Math.abs(Math.sin(late * 9)) * lane * 0.22 * Math.exp(-late * 5);
            if (stop === 0) shown = 1 - ease((late - 0.5) / 0.6);
            else x += Math.max(0, late - 0.55) ** 1.6 * speed * 0.9;
            light = stop === 0 ? 0.4 : 1;
          }
        }
        if (y > height + radius || x > width + radius || shown <= 0 || y < -radius) continue;
        if (shape === 'full') field.add(x, y, radius, light);
        else {
          pen.globalAlpha = shown;
          pen.fillStyle = pen.strokeStyle = ink(light);
          if (shape === 'square') pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
          else {
            pen.beginPath();
            pen.arc(x, y, radius * 0.85, 0, TAU);
            pen.stroke();
          }
          pen.globalAlpha = 1;
        }
      }
    }
    // Each sieve is a band of small dots with a hole in every lane. The first two are wide, and the last one is narrow.
    sieves.forEach((y, s) => {
      const hole = lane * [0.41, 0.4, 0.24][s]!;
      const beads = 11;
      for (let i = 0; i < lanes * beads; i++) {
        const x = ((i + 0.5) / beads) * lane;
        const l = Math.floor(x / lane);
        const hit = hits[s]![l]!;
        const open = Math.abs(x - (l + 0.5) * lane) < hole;
        // Only the first one closes. The others stop what doesn't fit.
        const size = open ? (s ? 0 : ease(hit * 2.5)) : 1 + hit * 0.3;
        for (let row = 0; row < 4; row++) field.add(x, y + row * lane * 0.092, lane * 0.038 * size, 0.6 + hit * 0.4);
      }
    });
    field.paint();
  };
};

/**
 * Memory. A trunk that grows a ring for each thing the contract recorded, thicker for bigger amounts. Each ring
 * takes its shape from the one before and adds its own hash. Old rings move inwards, but they never change.
 */
const memory: Pattern = (pen, width, height, { recorded }) => {
  const most = Math.max(...recorded.map(({ amount }) => amount));
  const waves = 7;
  type Ring = { shape: { size: number; turn: number }[]; amount: number };
  const rings: Ring[] = [];
  const ringAt = (n: number) => {
    while (rings.length <= n) {
      const { hash, amount } = recorded[rings.length % recorded.length]!;
      const before = rings.at(-1)?.shape;
      const shape = Array.from({ length: waves }, (_, w) => {
        const byte = (i: number) => parseInt(hash.slice(2 + i * 2, 4 + i * 2), 16) / 255;
        const own = { a: (byte(w * 2) - 0.5) * (0.055 / (1 + w * 0.35)), b: (byte(w * 2 + 1) - 0.5) * (0.055 / (1 + w * 0.35)) };
        const old = before?.[w] ?? { size: 0, turn: 0 };
        const a = old.size * Math.cos(old.turn) * 0.86 + own.a;
        const b = old.size * Math.sin(old.turn) * 0.86 + own.b;
        return { size: Math.hypot(a, b), turn: Math.atan2(b, a) };
      });
      rings.push({ shape, amount });
    }
    return rings[n]!;
  };
  const full = Math.min(width, height) * 0.47;
  const kept = 30;
  const each = 1.5; // seconds for one ring
  return (time) => {
    const field = dots(pen);
    const grown = time / each + kept;
    const newest = Math.floor(grown);
    const part = ease((grown - newest) / 0.8);
    for (let n = newest; n > newest - kept - 8 && n >= 0; n--) {
      const { shape, amount } = ringAt(n % (recorded.length * 40));
      const age = newest - n + part;
      const base = full * 0.945 ** (age - 1);
      if (base < full * 0.045) break;
      const weight = Math.sqrt(amount / most);
      const beads = Math.max(12, Math.round((base * TAU) / (full * 0.03)));
      const drawn = n === newest ? part : 1;
      for (let i = 0; i < beads * drawn; i++) {
        const angle = (i / beads) * TAU - Math.PI / 2;
        const bend = shape.reduce((sum, { size, turn }, w) => sum + size * Math.cos(angle * (w + 1) + turn), 0);
        const far = Math.min(base, full) * (1 + bend);
        const tip = n === newest ? Math.exp(-(beads * drawn - i) / 9) : 0;
        field.add(
          width / 2 + Math.cos(angle) * far,
          height / 2 + Math.sin(angle) * far,
          full * (0.0045 + 0.011 * weight) * (0.4 + 0.6 * (base / full)) + tip * 1.6,
          0.12 + 0.35 * weight + 0.6 * Math.exp(-age / 1.6) + tip,
        );
      }
    }
    field.add(width / 2, height / 2, full * 0.018, 0.5);
    field.paint();
  };
};

/**
 * Wallet. The key never leaves. Two walls close it in: the server and the contract. Requests crowd outside and are
 * turned back. One at a time, a good one passes the first wall, the second one opens, and a coin goes out.
 */
const wallet: Pattern = (pen, width, height) => {
  const unit = Math.min(width, height) / 100;
  const middle = { x: width / 2, y: height / 2 };
  /** How far a wall is from the middle in one direction. */
  const wall = (half: number, tall: number) => (angle: number) =>
    unit * (Math.abs(Math.cos(angle) / half) ** 5 + Math.abs(Math.sin(angle) / tall) ** 5) ** (-1 / 5);
  const outer = wall(41, 36);
  const inner = wall(30, 25);
  const beads = (far: (angle: number) => number, apart: number) => {
    const places: number[] = [];
    let since = apart;
    for (let i = 0; i < 2400; i++) {
      const angle = (i / 2400) * TAU;
      const next = angle + TAU / 2400;
      if (since >= apart) {
        places.push(angle);
        since -= apart;
      }
      since += Math.hypot(Math.cos(angle) * far(angle) - Math.cos(next) * far(next), Math.sin(angle) * far(angle) - Math.sin(next) * far(next));
    }
    return places;
  };
  const walls = [
    { far: outer, places: beads(outer, unit * 2.5), light: 0.55 },
    { far: inner, places: beads(inner, unit * 2.5), light: 0.8 },
  ];
  const isKey = (x: number, y: number) =>
    (Math.hypot(x + 11, y) < 8.4 && Math.hypot(x + 11, y) > 3.6) ||
    (x > -4 && x < 19 && Math.abs(y) < 1.9) ||
    (((x > 10 && x < 13.4) || (x > 15.6 && x < 19)) && y > 0 && y < 7);
  const key: { x: number; y: number }[] = [];
  const coins: { x: number; y: number }[] = [];
  for (let x = -20; x <= 20; x += 1.35) for (let y = -10; y <= 10; y += 1.35) if (isKey(x, y)) key.push({ x, y });
  for (let row = -6; row <= 6; row++) {
    for (let i = -8; i <= 8; i++) {
      const [x, y] = [(i + (row & 1 ? 0.5 : 0)) * 3.5, row * 3.4];
      const clear = Math.max(0, Math.abs(x) - 21) + Math.max(0, Math.abs(y - 0.5) - 10);
      if (clear > 0.5 && Math.hypot(x, y) * unit < inner(Math.atan2(y, x)) - 2.6 * unit) coins.push({ x, y });
    }
  }
  const crowd = Math.round((width * height) / 330);
  const reach = Math.hypot(width, height) / 2;
  const round = 5;
  return (time) => {
    const field = dots(pen);
    const turn = Math.floor(time / round);
    const at = (time % round) / round;
    // It comes in on one side and the coin leaves on the other.
    const wayIn = Math.PI + (chance(turn + 1) - 0.5) * 0.9;
    const wayOut = (chance(turn + 9) - 0.5) * 0.9;
    const put = (angle: number, far: number, radius: number, light: number) =>
      field.add(middle.x + Math.cos(angle) * far, middle.y + Math.sin(angle) * far, radius, light);
    const near = (angle: number, way: number) => Math.exp(-(((((angle - way + Math.PI * 3) % TAU) - Math.PI) / 0.085) ** 2));
    const during = (from: number, to: number) => ease((at - from) / 0.06) * (1 - ease((at - to) / 0.06));
    const opens = [
      { in: during(0.2, 0.32), out: during(0.72, 0.84) },
      { in: 0, out: during(0.56, 0.68) },
    ];
    const turning = during(0.42, 0.66);

    walls.forEach(({ far, places, light }, w) => {
      for (const angle of places) {
        const gate = near(angle, wayIn) * opens[w]!.in + near(angle, wayOut) * opens[w]!.out;
        put(angle, far(angle), unit * 0.78 * (1 - gate), light + 0.4 * (w ? turning : 0));
      }
    });
    for (const { x, y } of coins) field.add(middle.x + x * unit, middle.y + y * unit, unit * 1.15, 0.12);
    for (const { x, y } of key) field.add(middle.x + x * unit, middle.y + y * unit, unit * (0.62 + 0.14 * turning), 0.7 + 0.3 * turning);

    for (let i = 0; i < crowd; i++) {
      const angle = chance(i * 5.3) * TAU + 0.1 * Math.sin(time * 0.2 + i * 2);
      const edge = outer(angle) + unit * 2.6;
      const home = chance(i + 0.3) ** 1.6 * (reach - unit * 30);
      const depth = Math.abs(home + (10 + 26 * chance(i * 1.7)) * Math.sin(time * (0.4 + 0.5 * chance(i * 2.9)) + i));
      const touch = Math.exp(-depth / 6);
      put(angle, edge + depth, 1.1 + 1.1 * chance(i * 7.7) + touch * 0.8, 0.05 + 0.2 * chance(i * 9.1) + touch * 0.4);
    }
    const waits = inner(wayIn) + unit * 4.6;
    if (at < 0.6) put(wayIn, mix(outer(wayIn) + unit * 24, waits, ease(at / 0.36)), unit * 1.7 * (1 - ease((at - 0.52) / 0.08)), 1);
    if (at > 0.54) put(wayOut, mix(inner(wayOut) - unit * 5, reach + unit * 6, ease((at - 0.54) / 0.46) ** 1.2), unit * 1.9, 1);
    field.paint();
  };
};

/**
 * Reporter. Invoices go by in a line. One is held, and word of it goes to two places: the portal and the email.
 * The answer comes back from the portal only, and then the line moves on.
 */
const reporter: Pattern = (pen, width, height) => {
  const unit = Math.min(width, height) / 100;
  const line = height / 2 + unit * 32;
  const held = { x: width / 2, y: line };
  const place = { portal: { x: width / 2 - unit * 25, y: height / 2 - unit * 24 }, email: { x: width / 2 + unit * 25, y: height / 2 - unit * 24 } };
  const grid = (test: (x: number, y: number) => number) => {
    const found: { x: number; y: number; light: number }[] = [];
    for (let y = -13; y <= 13; y += 1.5) for (let x = -18; x <= 18; x += 1.5) {
      const light = test(x, y);
      if (light) found.push({ x, y, light });
    }
    return found;
  };
  const frame = (x: number, y: number) => Math.abs(x) > 17 || Math.abs(y) > 11.4;
  const inside = (y: number) => Math.abs(y) <= 13;
  const pictures = {
    // A window with a bar on top and three rows. The last one is the held invoice.
    portal: grid((x, y) => (frame(x, y) && inside(y) ? 0.75 : y < -8 ? 0.5 : Math.abs(x) < 13 && [-4, 0.5, 5].includes(y) ? (y === 5 ? 2 : 0.3) : 0)),
    // An envelope with its flap.
    email: grid((x, y) => (frame(x, y) ? 0.75 : Math.abs(y - (3 - Math.abs(x) * 0.88)) < 1.1 && y < 4 ? 0.75 : 0)),
  };
  const strands = 7;
  const path = (to: { x: number; y: number }, n: number, side: number) => {
    // The strands leave together, spread out and meet again.
    const start = { x: held.x, y: held.y - unit * 5 };
    const end = { x: to.x, y: to.y + unit * 15 };
    const bow = ((side - (strands - 1) / 2) / strands) * unit * 17 * Math.sin(Math.PI * n);
    const s = ease(n);
    return { x: mix(start.x, end.x, s) + bow, y: mix(start.y, end.y, n) };
  };
  const round = 9;
  const gap = unit * 15;
  return (time) => {
    const field = dots(pen);
    const at = time % round;
    const move = ease((at - 7.3) / 1.5);
    const stopped = ease(at / 0.6) * (1 - move);
    const answered = ease((at - 6.6) / 0.5);

    for (let i = -Math.ceil(width / gap); i <= Math.ceil(width / gap); i++) {
      const x = held.x + (i + move) * gap;
      const own = i === 0;
      const beat = own && stopped ? 0.5 + 0.5 * Math.sin(at * 7) : 0;
      field.add(x, line, unit * (own ? 1.7 + 1.5 * stopped + 0.5 * beat * (1 - answered) : 1.7), own ? 1 : i > 0 ? 0.6 : 0.15);
    }
    for (let x = gap / 8; x < width; x += gap / 4) field.add(x, line + unit * 6, unit * 0.35, 0.2);

    for (const [name, to] of Object.entries(place) as ['portal' | 'email', { x: number; y: number }][]) {
      const told = ease((at - 3) / 0.9) * (1 - ease((at - 8.2) / 0.7));
      for (const { x, y, light } of pictures[name]) {
        const own = light > 1;
        const press = own ? 0.6 * Math.exp(-(((at - 5.2) / 0.3) ** 2)) : 0;
        const shine = own ? mix(0.3, 1, told) : light * mix(0.3, 1, told);
        field.add(to.x + x * unit, to.y + y * unit, unit * (0.5 + (own ? 0.18 : 0.12) * told + press), shine);
      }
      for (let side = 0; side < strands; side++) {
        for (let i = 0; i < 26; i++) {
          const n = i / 25;
          const { x, y } = path(to, n, side);
          const front = (at - 0.8) / 2.3;
          const word = Math.exp(-(((n - front - 0.03 * Math.sin(side * 2.1)) / 0.1) ** 2)) * (at > 0.6 ? 1 : 0);
          // Only the middle strand of the portal carries the answer.
          const back = name === 'portal' ? Math.exp(-(((1 - n - (at - 5.4) / 1.2) / 0.09) ** 2)) * (side === (strands - 1) / 2 ? 1 : 0.25) : 0;
          field.add(x, y, unit * (0.3 + 0.55 * word + 1.1 * back), 0.08 + word * 0.8 + back);
        }
      }
    }
    field.paint();
  };
};

const patterns: Record<string, Pattern> = { reader, judge, memory, wallet, reporter };
/** The moment to show where nothing should move. */
const STILL: Record<string, number> = { reader: 7.4, judge: 0, memory: 1.2, wallet: 2.3, reporter: 4.6 };

class ModulePattern extends HTMLElement {
  #stop?: () => void;

  connectedCallback() {
    const name = this.dataset.name!;
    const facts = JSON.parse(this.closest<HTMLElement>('[data-facts]')!.dataset.facts!) as Facts;
    const canvas = this.querySelector('canvas')!;
    const pen = canvas.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let draw: Draw | undefined;
    let clock = STILL[name]!;
    let before = 0;
    let frame = 0;

    const paint = () => {
      pen.clearRect(0, 0, canvas.width, canvas.height);
      draw?.(clock);
    };
    const sized = new ResizeObserver(() => {
      const { width, height } = this.getBoundingClientRect();
      if (!width || !height) return;
      const scale = Math.min(devicePixelRatio, 2);
      canvas.width = width * scale;
      canvas.height = height * scale;
      pen.setTransform(scale, 0, 0, scale, 0, 0);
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
    };
  }

  disconnectedCallback() {
    this.#stop?.();
  }
}

if (!customElements.get('module-pattern')) customElements.define('module-pattern', ModulePattern);
