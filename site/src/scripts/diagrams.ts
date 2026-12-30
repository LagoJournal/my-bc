/**
 * The agent's two diagrams, in dots and squares. A solid square is something that happened, a hollow one is something
 * refused, and amber is what involves the owner. On narrow screens they run downwards.
 */
import { lit, WIDE } from './board';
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

/** The checks in the order of judge.ts, and then the contract's own. The first three can refuse an invoice. */
const STATIONS = [
  { at: 0.15, name: 'Signed by\nthe supplier', board: 'SIGNED' },
  { at: 0.25, name: 'Supplier\napproved', board: 'APPROVED' },
  { at: 0.35, name: 'Not handled\nbefore', board: 'NOT HANDLED' },
  { at: 0.46, name: 'Supplier\npaid before', board: 'KNOWN SUPPLIER' },
  { at: 0.56, name: 'Within 30%\nof the usual', board: 'USUAL AMOUNT' },
  { at: 0.66, name: 'Small enough\nto register', board: 'SMALL ENOUGH' },
  { at: 0.8, name: 'Inside the\nbudget and limit', board: 'INSIDE BUDGET' },
];
const REFUSES = 3;
/** Every invoice is a train. It changes lines at the check that stops it. */
const TRAINS: { board: string; stops?: number }[] = [
  { board: 'PAPER SHOP 86.40' },
  { board: 'PAPER SHOP 380.00', stops: 0 },
  { board: 'COFFEE BAR 45.00', stops: 3 },
  { board: 'PAPER SHOP 86.40', stops: 2 },
  { board: 'PAPER SHOP 120.00', stops: 4 },
  { board: 'CHAIRS 390.00', stops: 6 },
];
const BOARD = 17; // letters

type Point = [x: number, y: number];
/** A line on the map: straight, turning by 45 degrees with round corners. Returns where it is at each pixel. */
function rail(corners: Point[], round: number): Point[] {
  const path: Point[] = [];
  const line = (from: Point, to: Point) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    for (let i = 0; i < long; i++) path.push([from[0] + ((to[0] - from[0]) * i) / long, from[1] + ((to[1] - from[1]) * i) / long]);
  };
  const near = (from: Point, to: Point): Point => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [from[0] + ((to[0] - from[0]) * round) / long, from[1] + ((to[1] - from[1]) * round) / long];
  };
  let from = corners[0]!;
  corners.slice(1).forEach((corner, i) => {
    const next = corners[i + 2];
    if (!next) return line(from, corner);
    const [enter, leave] = [near(corner, from), near(corner, next)];
    line(from, enter);
    for (let n = 0; n < 1; n += 1 / (round * 1.8)) {
      path.push([0, 1].map((k) => (1 - n) ** 2 * enter[k]! + 2 * n * (1 - n) * corner[k]! + n * n * leave[k]!) as Point);
    }
    from = leave;
  });
  return path;
}

/** The way of an invoice, as a subway map. The lines are bands of the same field of waves as the dashboard's frame. */
const way: Diagram = {
  still: 7.4,
  tall: (width) => (width < NARROW ? 790 : 470),
  draw(pen, width, height) {
    const narrow = width < NARROW;
    const edge = narrow ? Math.max(20, width / 2 - 190) : Math.min(64, Math.max(20, width * 0.044));
    const thick = narrow ? 18 : 22;
    const beside = thick + 5; // from one line to the one next to it
    const off = narrow ? 48 : 108; // how far the lines go away
    const trunk = narrow ? edge + beside + off + 10 : 262;
    // Along is the way an invoice goes. Across is towards the owner's line when it's negative.
    const place = (along: number, across: number): Point => (narrow ? [trunk - across, along] : [along, trunk + across]);
    const stops = STATIONS.map(({ at }, i) => (narrow ? 172 + i * 64 + (i === STATIONS.length - 1 ? 26 : 0) : edge + (width - 2 * edge) * at));
    const [first, last] = [narrow ? 118 : edge, narrow ? height - 26 : width - edge - 10];
    const contract = stops.length - 1;
    const turn = narrow ? 24 : 30;
    const leaves = (stop: number, side: number, end: number) => rail([
      place(stops[stop === 0 ? 0 : REFUSES]! - turn * 0.6, side * beside),
      place(stops[stop === 0 ? REFUSES - 1 : contract]! + turn, side * beside),
      place(stops[stop === 0 ? REFUSES - 1 : contract]! + turn + off, side * (beside + off)),
      place(end, side * (beside + off)),
    ], narrow ? 16 : 26);
    const refusedEnd = stops[REFUSES - 1]! + turn + off + (narrow ? 26 : 90);
    const ownerEnd = narrow ? stops[contract]! + turn + off + 22 : Math.max(last - 34, stops[contract]! + turn + off + 22);
    const rails = [
      { path: rail([place(first, 0), place(last, 0)], 0), color: cyan, light: 0.95 },
      { path: leaves(0, 1, refusedEnd), color: cyan, light: 0.55 },
      { path: leaves(REFUSES, -1, ownerEnd), color: amber, light: 0.95 },
    ];

    // The dots of the field that fall inside each line, and how far along it they are.
    const mesh = narrow ? 4.6 : 5.4;
    const bands = rails.map(({ path }) => {
      const cells = new Map<string, { x: number; y: number; at: number; far: number }>();
      path.forEach(([px, py], at) => {
        if (at % 3) return;
        const reach = thick / 2;
        for (let row = Math.ceil((py - reach) / (mesh * 0.866)); row * mesh * 0.866 <= py + reach; row++) {
          const shift = (((row % 2) + 2) % 2) * 0.5;
          for (let column = Math.ceil((px - reach) / mesh - shift); (column + shift) * mesh <= px + reach; column++) {
            const [x, y] = [(column + shift) * mesh, row * mesh * 0.866];
            const far = Math.hypot(x - px, y - py);
            if (far > reach) continue;
            const id = `${row} ${column}`;
            const known = cells.get(id);
            if (!known || far < known.far) cells.set(id, { x, y, at, far });
          }
        }
      });
      return [...cells.values()];
    });
    /** Where a station is on a line. */
    const along = (line: number, stop: number) => {
      const [x, y] = place(stops[stop]!, [0, beside, -beside][line]!);
      let best = 0;
      let near = Infinity;
      rails[line]!.path.forEach(([px, py], i) => {
        const far = Math.hypot(px - x, py - y);
        if (far < near) [near, best] = [far, i];
      });
      return best;
    };
    const sideOf = (stop: number) => (stop < REFUSES ? 1 : 2);

    // The timetable: when each train reaches each place.
    const speed = narrow ? 82 : 128;
    const waits = 0.55;
    const runs = TRAINS.map(({ board, stops: until }) => {
      const legs: { line: number; from: number; to: number; starts: number; ends: number; stop?: number }[] = [];
      let clock = 0.4;
      let at = 0;
      const go = (line: number, to: number, stop?: number) => {
        const ends = clock + (to - at) / speed + 0.35;
        legs.push({ line, from: at, to, starts: clock, ends, stop });
        clock = ends + waits;
        at = to;
      };
      for (let stop = 0; stop <= (until ?? contract); stop++) go(0, along(0, stop), stop);
      const line = until === undefined ? 0 : sideOf(until);
      if (until !== undefined) {
        at = along(line, until);
        clock += 0.25;
      }
      go(line, rails[line]!.path.length - 1);
      return { board, line, legs, long: clock + 2.4 };
    });
    const round = runs.reduce((sum, { long }) => sum + long, 0);

    const names = label(narrow ? 11 : 12);
    const word = sans(15);
    STATIONS.forEach(({ name }, i) => {
      if (narrow) return write(pen, name, trunk + beside + 24, stops[i]! - 4, word, TEXT);
      write(pen, name, stops[i]! - 8, i < REFUSES ? trunk - 50 : trunk + 42, word, TEXT);
    });
    const [paid, refused, owner] = rails.map(({ path }) => path.at(-1)!) as [Point, Point, Point];
    const border = (stops[contract - 1]! + stops[contract]!) / 2 + (narrow ? 6 : 22);
    if (narrow) {
      for (let x = trunk - beside - 14; x < width - edge; x += 8) if (Math.abs(x - trunk) > thick && Math.abs(x - trunk - beside) > thick * 0.8) dot(pen, x, border, 1, cyan(0.55));
      write(pen, 'Wallet server', width - edge, border - 10, names, DIM, 'right');
      write(pen, 'Contract', width - edge, border + 19, names, DIM, 'right');
      write(pen, 'Refused', refused[0] - 11, refused[1] + 32, sans(16), TEXT);
      write(pen, 'The owner\ndecides', owner[0] + 22, owner[1] - 3, sans(16), amber(1));
      write(pen, 'Paid', paid[0] + 22, paid[1] + 6, sans(16), TEXT);
    } else {
      for (let y = 130; y < height - 6; y += 8) if (y < trunk - beside - thick || y > trunk + thick) dot(pen, border, y, 1, cyan(0.55));
      write(pen, 'Wallet server', border - 14, height - 10, names, DIM, 'right');
      write(pen, 'Contract', border + 14, height - 10, names, DIM);
      write(pen, 'An invoice arrives', first, trunk - 31, word, TEXT);
      write(pen, 'Refused', refused[0] + 26, refused[1] + 6, sans(17), TEXT);
      write(pen, 'The owner decides', owner[0] + 11, owner[1] - 28, sans(17), amber(1), 'right');
      write(pen, 'Paid', paid[0] + 11, paid[1] + 40, sans(17), TEXT, 'right');
    }

    // The board, with every dot it has.
    const pitch = narrow ? Math.min(3.4, (width - 2 * edge) / (BOARD * WIDE)) : 4;
    const spot = (column: number, row: number, line: number): Point => [edge + (column + 0.5) * pitch, 4 + (row + line * 10 + 0.5) * pitch];
    for (const line of [0, 1]) for (let c = 0; c < BOARD * WIDE - 1; c++) for (let row = 0; row < 7; row++) dot(pen, ...spot(c, row, line), pitch * 0.2, cyan(0.2));
    const show = (to: Pen, text: string, line: number, color: string) => {
      const dots = new Path2D();
      for (const [column, row] of lit(text)) {
        const [x, y] = spot(column, row, line);
        dots.moveTo(x + pitch * 0.42, y);
        dots.arc(x, y, pitch * 0.42, 0, Math.PI * 2);
      }
      to.fillStyle = color;
      to.fill(dots);
    };

    const SHADES = 6;
    return (to, time) => {
      let since = time % round;
      const run = runs.find(({ long }) => since < long || ((since -= long), false)) ?? runs[0]!;
      const now = run.legs.filter(({ starts }) => since >= starts - 0.25).at(-1) ?? run.legs[0]!;
      const gone = clamp((run.long - since) / 0.8);
      const n = clamp((since - now.starts) / (now.ends - now.starts));
      const train = now.from + (now.to - now.from) * n * n * (3 - 2 * n);
      const appears = clamp((since - now.starts + 0.25) / 0.5);
      const arrived = now === run.legs.at(-1) && since > now.ends;

      bands.forEach((band, line) => {
        const { color, light } = rails[line]!;
        const shades = Array.from({ length: SHADES + 1 }, () => new Path2D());
        const changing = now.line !== line && line === 0 && appears < 1;
        const here = now.line === line || changing;
        const at = changing ? run.legs.filter((leg) => leg.line === 0).at(-1)!.to : train;
        const strong = (changing ? 1 - appears : now.line === 0 && now !== run.legs[0] ? 1 : appears) * (arrived ? Math.exp(-(since - now.ends) * 2) : 1);
        for (const { x, y, at: place } of band) {
          // The waves run towards the end of each line.
          const level = 0.4 + 0.24 * Math.sin(place * 0.045 - time * 0.9) + 0.16 * Math.sin(place * 0.021 - time * 0.5 + line * 2);
          const near = here ? strong * clamp(((narrow ? 32 : 44) - Math.abs(place - at)) / 14) : 0;
          const radius = mesh * (0.13 + 0.26 * level + (0.5 - 0.13 - 0.26 * level) * near);
          const path = shades[near > 0.5 ? SHADES : Math.min(SHADES - 1, Math.floor(level * SHADES))]!;
          path.moveTo(x + radius, y);
          path.arc(x, y, radius, 0, Math.PI * 2);
        }
        shades.forEach((path, i) => {
          to.fillStyle = i === SHADES ? (line === 2 ? '#ffd27a' : '#d8fbff') : color(light * (0.4 + (0.5 * i) / SHADES));
          to.fill(path);
        });
      });

      // The stations. The ones it went through stay lit, like on the map above a train's doors.
      STATIONS.forEach((_, i) => {
        const side = sideOf(i) === 1 ? beside : -beside;
        const reached = run.legs.find((leg) => leg.stop === i);
        const on = reached && since > reached.ends - 0.1 ? gone : 0;
        const changed = on && run.line && run.legs.filter(({ stop }) => stop !== undefined).at(-1)!.stop === i;
        const [a, b] = [place(stops[i]!, 0), place(stops[i]!, side)];
        to.beginPath();
        to.moveTo(...a);
        to.lineTo(...b);
        to.lineWidth = thick * 0.8;
        to.lineCap = 'round';
        to.strokeStyle = GROUND;
        to.stroke();
        dot(to, ...a, thick * 0.23, cyan(0.45 + 0.55 * on));
        dot(to, ...b, thick * 0.23, (side < 0 ? amber : cyan)(changed ? 0.45 + 0.55 * on : 0.45));
        if (!changed) return;
        for (const k of [0.36, 0.5, 0.64]) dot(to, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 1.3, (side < 0 ? amber : cyan)(on));
      });

      const glow = (line: number) => (arrived && run.line === line ? swell(clamp((since - now.ends) / 2.6)) : 0);
      const half = narrow ? 8 : 11;
      const end = (line: number, [x, y]: Point) => {
        const more = glow(line);
        const color = rails[line]!.color;
        if (more > 0.02) square(to, x, y, half + 7 * more, color(0.28 * more));
        square(to, x, y, half + 3, GROUND);
        if (line === 1) hollow(to, x, y, half - 1, color(0.75 + 0.25 * more));
        else square(to, x, y, half, color(0.8 + 0.2 * more));
      };
      end(0, paid);
      end(1, refused);
      end(2, owner);

      const passing = now.stop === undefined ? ['PAID', 'REFUSED', 'THE OWNER DECIDES'][run.line]! : STATIONS[now.stop]!.board;
      const warm = run.line === 2 && now.stop === undefined;
      show(to, run.board, 0, cyan(gone));
      show(to, passing, 1, (warm ? amber : cyan)(gone * (warm ? 1 : 0.8)));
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
const SERVER = { from: 16.4, to: 20.5, round: 9 };
const CONTRACT = { from: 9.3, to: 12.5, round: 6.5 };
/** Whether a point is in a wall. Both of its sides have round corners. */
function inside(a: number, b: number, { from, to, round }: typeof SERVER) {
  const within = (half: number, corner: number) =>
    Math.max(Math.abs(a), Math.abs(b)) <= half &&
    Math.hypot(Math.max(0, Math.abs(a) - half + corner), Math.max(0, Math.abs(b) - half + corner)) <= corner;
  return within(to, round) && !within(from, round - (to - from));
}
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
    const reach = SERVER.to * gap;
    for (let row = 0, down = -reach; down <= reach; row++, down += mesh * 0.866) {
      for (let right = -reach + (row % 2) * mesh * 0.5; right <= reach; right += mesh) {
        const [a, b] = narrow ? [down / gap, right / gap] : [right / gap, down / gap];
        const server = inside(a, b, SERVER);
        if (!server && !inside(a, b, CONTRACT)) continue;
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
