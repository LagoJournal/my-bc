/**
 * One picture for each module of the agent, as old analog instruments in two colours. Cyan is the machine at work,
 * and amber is what matters. The reader decodes an invoice, the judge scans one with a laser, the memory is a tree
 * trunk, the wallet is an echo radar, and the reporter raises a flag. The screen itself is in screen.ts.
 */
import { tube, type Screen } from './screen';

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
/** A smooth bump around a circle, the same each time for the same seed. */
const bumps = (angle: number, seed: number, from: number, count: number) => {
  let sum = 0;
  for (let k = 0; k < count; k++) sum += (Math.sin(angle * (from + k) + chance(seed + k * 7.3) * TAU) * (0.4 + 0.6 * chance(seed + k * 3.1))) / (1 + k * 0.5);
  return sum;
};
const line = (pen: CanvasRenderingContext2D, points: [number, number][], color: string, thick: number, closed = false) => {
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  if (closed) pen.closePath();
  pen.strokeStyle = color;
  pen.lineWidth = thick;
  pen.stroke();
};

/**
 * Reader. The invoice as the bytes it's made of. A beam reads it line by line, and the bytes the agent needs turn
 * into words. They are the real bytes of these words, so the page shows a true decoding.
 */
const reader: Pattern = (pen, width, height, { lines, needed }) => {
  const across = 10;
  const rows = lines.flatMap((text, i) =>
    Array.from({ length: Math.ceil(text.length / across) }, (_, n) => ({
      text: text.slice(n * across, (n + 1) * across).padEnd(across),
      needed: needed.includes(i),
    })),
  );
  const cell = Math.min((width * 0.8) / across, (height * 0.74) / rows.length / 1.3);
  const lead = cell * 1.3;
  const left = width / 2 - (cell * across) / 2;
  const top = height / 2 - (lead * rows.length) / 2;
  const round = 11;
  const pair = (n: number) => Math.floor(chance(n) * 256).toString(16).padStart(2, '0').toUpperCase();
  return (time) => {
    const at = time % round;
    const beam = at < 5.2 ? (at / 5.2) * (rows.length + 2) - 1 : -9;
    const back = ease((at - 9.8) / 1);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    rows.forEach((row, r) => {
      const since = (beam < -1 ? 99 : beam - r) * (5.2 / (rows.length + 2));
      const y = top + (r + 0.5) * lead;
      // The beam pulls the line sideways, like a bad signal.
      const pull = bell((beam - r - 0.5) / 0.7) * cell * 0.5 * Math.sin(time * 40 + r);
      [...row.text].forEach((letter, i) => {
        const x = left + (i + 0.5) * cell + pull;
        const local = since - i * 0.045;
        const open = row.needed ? ease(local / 0.7) * (1 - back) : 0;
        const spin = row.needed && ((local > 0 && local < 0.7) || (back > 0 && back < 1));
        const code = spin ? pair(Math.floor(time * 22) + i * 9 + r) : letter.charCodeAt(0).toString(16).toUpperCase();
        if (open < 0.98) {
          pen.font = `600 ${cell * 0.62}px ui-monospace, Menlo, Consolas, monospace`;
          const flicker = 0.42 + 0.1 * chance(Math.floor(time * 6) + i * 3.7 + r * 17);
          pen.fillStyle = spin ? amber(0.9 * (1 - open * 0.7)) : cyan(flicker + 0.7 * bell((beam - r - 0.5) / 0.8) - 0.12 * ease(since / 2) * (1 - back));
          pen.fillText(code, x, y);
        }
        if (open > 0.02 && letter !== ' ') {
          pen.font = `700 ${cell * mix(0.7, 1.16, open)}px ui-monospace, Menlo, Consolas, monospace`;
          pen.fillStyle = amber(open);
          pen.fillText(letter, x, y);
        }
      });
    });
    if (beam > -2) {
      const y = top + beam * lead;
      const light = pen.createLinearGradient(0, y - lead * 1.6, 0, y);
      light.addColorStop(0, cyan(0));
      light.addColorStop(1, cyan(0.2));
      pen.fillStyle = light;
      pen.fillRect(0, y - lead * 1.6, width, lead * 1.6);
      line(pen, [[0, y], [width, y]], cyan(0.95), 1.6);
    }
  };
};

/**
 * Judge. An invoice, as an object, goes through a cave where a sheet of laser light cuts it. Behind the light its
 * shape is known, slice by slice. What sticks out more than it should turns amber.
 */
const judge: Pattern = (pen, width, height) => {
  const scale = Math.min(width * 0.36, height * 0.3);
  const yaw = 0.92;
  const tilt = 0.34;
  const place = (x: number, y: number, z: number): [number, number] => {
    const across = x * Math.cos(yaw) + z * Math.sin(yaw);
    const deep = -x * Math.sin(yaw) + z * Math.cos(yaw);
    const up = y * Math.cos(tilt) - deep * Math.sin(tilt);
    const far = y * Math.sin(tilt) + deep * Math.cos(tilt);
    const near = 4.6 / (4.6 + far);
    return [width / 2 + (across + 0.14) * scale * near, height / 2 - (up + 0.1) * scale * near];
  };
  const cave = (angle: number, x: number) => 1.32 + 0.12 * bumps(angle + x * 0.25, 5, 2, 5) + 0.07 * Math.sin(x * 2.3 + angle * 3) + 0.05 * Math.sin(x * 5.1 - angle * 5);
  const steps = 72;
  const slices = 46;
  const long = 1.15;
  const round = 8;
  return (time) => {
    const turn = Math.floor(time / round);
    const at = (time % round) / round;
    const middle = mix(2.2, -2.2, at);
    const odd = turn % 2 === 0;
    const seed = turn * 13 + 4;
    const object = (angle: number, u: number) => {
      const body = 0.55 * Math.sqrt(Math.max(0, 1 - u * u)) * (1 + 0.17 * bumps(angle + u * 0.8, seed, 2, 4) + 0.06 * Math.sin(u * 9 + angle * 2));
      const growth = odd ? 0.62 * bell((u - 0.1) / 0.26) * bell((((angle - 1.1 + Math.PI * 3) % TAU) - Math.PI) / 0.42) : 0;
      return { far: body + growth, over: growth };
    };
    // The walls answer to a pulse that runs through the cave.
    const pulse = mix(-3.4, 3.4, (time * 0.32) % 1);
    for (let i = -13; i <= 13; i++) {
      const x = i * 0.2;
      const lit = 0.3 + 0.6 * bell((x - pulse) / 0.3);
      const edge = 1 - (Math.abs(i) / 14) ** 2;
      const loop = Array.from({ length: steps }, (_, s): [number, number] => {
        const angle = (s / steps) * TAU;
        const far = cave(angle, x);
        return place(x, Math.sin(angle) * far, Math.cos(angle) * far);
      });
      line(pen, loop, cyan(lit * edge), 0.9, true);
    }
    // The object: only a shadow until the light has cut it.
    for (let i = 0; i <= slices; i++) {
      const u = (i / slices) * 2 - 1;
      const x = middle + u * long;
      if (Math.abs(x) > 2.1) continue;
      const known = x < 0;
      const light = known ? 0.4 + 0.6 * Math.exp(x * 2.4) : 0.16;
      const plain: [number, number][] = [];
      for (let s = 0; s <= steps; s++) {
        const angle = (s / steps) * TAU;
        const { far, over } = object(angle, u);
        const point = place(x, Math.sin(angle) * far, Math.cos(angle) * far);
        plain.push(point);
        if (known && over > 0.07 && s) line(pen, [plain[s - 1]!, point], amber((0.45 + light) * (1 - (Math.abs(x) / 2.1) ** 4)), 1.8);
      }
      line(pen, plain, cyan(light * (1 - (Math.abs(x) / 2.1) ** 4)), known ? 1.1 : 0.8);
    }
    // The sheet of light, from a lamp in the roof down to whatever it touches.
    const wall = Array.from({ length: steps }, (_, s): [number, number] => {
      const angle = (s / steps) * TAU;
      const far = cave(angle, 0);
      return place(0, Math.sin(angle) * far, Math.cos(angle) * far);
    });
    line(pen, wall, cyan(0.9), 1.5, true);
    const lamp = place(0, cave(Math.PI / 2, 0), 0);
    const cut = -middle / long;
    const hits = Math.abs(cut) < 1;
    for (let s = 0; s < 40; s++) {
      const angle = Math.PI + (s / 39) * Math.PI;
      const over = Math.sin((s / 39) * Math.PI);
      let end = place(0, Math.sin(angle) * cave(angle, 0), Math.cos(angle) * cave(angle, 0));
      let flagged = false;
      if (hits) {
        // The upper side of the object is in the way of the middle rays.
        const top = Math.PI - (s / 39) * Math.PI;
        const { far, over: more } = object(top, cut);
        if (over > 0.25) end = place(0, Math.sin(top) * far, Math.cos(top) * far);
        flagged = more > 0.07;
      }
      line(pen, [lamp, end], flagged ? amber(0.75) : cyan(0.24 + 0.2 * chance(s + Math.floor(time * 20))), 0.9);
    }
    if (hits) {
      const touch = Array.from({ length: steps }, (_, s): [number, number] => {
        const angle = (s / steps) * TAU;
        const { far } = object(angle, cut);
        return place(0, Math.sin(angle) * far, Math.cos(angle) * far);
      });
      line(pen, touch, 'rgba(225,250,255,1)', 2.2, true);
    }
  };
};

/**
 * Memory. A cut trunk. Each thing the contract recorded grows a ring under the bark, wider for a bigger amount.
 * Rings already there never change their shape.
 */
const memory: Pattern = (pen, width, height, { recorded }) => {
  const most = Math.max(...recorded.map(({ amount }) => amount));
  const thick = recorded.map(({ amount }) => 0.55 + 0.9 * Math.sqrt(amount / most));
  const full = Math.min(width * 0.41, height * 0.44);
  const flat = 0.66;
  const middle = { x: width / 2, y: height * 0.41 };
  const steps = 200;
  const kept = 34; // how thick the trunk is, in rings
  const each = 2.2;
  const cracks = [
    { at: 0.62, from: 0.16, wide: 0.075 },
    { at: 2.5, from: 0.55, wide: 0.03 },
    { at: 4.2, from: 0.66, wide: 0.024 },
    { at: 5.4, from: 0.5, wide: 0.02 },
  ];
  /** Trees aren't round, and the oldest part is never in the middle. */
  const outline = (angle: number) => 0.075 * bumps(angle, 21, 2, 4) + 0.022 * bumps(angle, 41, 9, 5);
  const spot = (angle: number, far: number, own = 0, bent = outline(angle)): [number, number] => {
    const shape = 1 + far * bent + own;
    const x = Math.cos(angle) * far * shape - 0.17 * (1 - far);
    const y = Math.sin(angle) * far * shape + 0.1 * (1 - far);
    return [middle.x + x * full, middle.y + y * full * flat];
  };
  const split = (angle: number, far: number) =>
    cracks.some(({ at, from, wide }) => {
      const apart = Math.abs(((angle - at - 0.05 * Math.sin(far * 14) + Math.PI * 3) % TAU) - Math.PI);
      return far > from && apart < (wide * (far - from)) / (1 - from) / Math.max(far, 0.2);
    });
  // What doesn't change from one picture to the next is worked out once.
  const around = Array.from({ length: steps + 1 }, (_, s) => (s / steps) * TAU - 1.2);
  const bent = around.map(outline);
  const owns = recorded.map((_, which) => around.map((angle) => 0.006 * bumps(angle, which * 11 + 60, 6, 3)));
  return (time) => {
    const grown = time / each + 200;
    const newest = Math.floor(grown);
    const part = ease((grown - newest) / 0.75);
    let out = 1;
    for (let n = newest; out > 0.012; n--) {
      const which = n % recorded.length;
      const size = thick[which]! / kept;
      const far = out;
      const fresh = n === newest ? 1 : Math.exp(-(newest - n - 1 + part) / 1.1);
      const drawn = n === newest ? part : 1;
      // One dark edge for the winter, and thinner grain for the summer before it.
      for (const [back, light, wide] of [[0, 0.72, 1.5], [0.34, 0.2, 0.7], [0.66, 0.13, 0.7]] as const) {
        const at = far - size * back;
        if (at < 0.012) continue;
        const color = back === 0 && fresh > 0.25 ? amber(0.35 + 0.65 * fresh) : cyan(light * (0.55 + 0.45 * at) * (0.8 + 0.4 * chance(which)));
        pen.beginPath();
        let lifted = true;
        for (let s = 0; s <= steps * drawn; s++) {
          const angle = around[s]!;
          if (split(angle, at)) {
            lifted = true;
            continue;
          }
          const [x, y] = spot(angle, at, owns[which]![s]!, bent[s]!);
          if (lifted) pen.moveTo(x, y);
          else pen.lineTo(x, y);
          lifted = false;
        }
        pen.strokeStyle = color;
        pen.lineWidth = wide * (0.6 + 0.6 * at) + (back === 0 ? fresh * 0.9 : 0);
        pen.stroke();
      }
      out -= n === newest ? size * part : size;
    }
    // The grain that runs from the heart to the bark, only in places.
    for (let i = 0; i < 80; i++) {
      const angle = chance(i * 3.3) * TAU;
      const from = 0.2 + 0.6 * chance(i * 5.1);
      if (!split(angle, from)) line(pen, [spot(angle, from), spot(angle + 0.01, from + 0.06 + 0.12 * chance(i))], cyan(0.16), 0.7);
    }
    // The bark around the cut, and down the side of the trunk.
    for (const [far, light] of [[1.035, 0.7], [1.07, 0.5]] as const) {
      line(pen, Array.from({ length: 260 }, (_, s) => {
        const angle = (s / 260) * TAU;
        return spot(angle, far, 0.02 * (chance(s * 1.7 + far) - 0.5) + 0.012 * bumps(angle, 77, 23, 4));
      }), cyan(light), 1.3, true);
    }
    const down = height * 0.34;
    for (let i = 0; i < 90; i++) {
      const angle = ((i + 0.6 * chance(i)) / 90) * Math.PI;
      const [x, y] = spot(angle, 1.07);
      const from = chance(i * 2.2) * 0.35;
      const to = Math.min(1, from + 0.3 + 0.75 * chance(i * 7.9));
      const points = Array.from({ length: 12 }, (_, k): [number, number] => {
        const n = mix(from, to, k / 11);
        return [x + full * 0.02 * bumps(n * 6, Math.floor(i / 3) * 5, 1, 3) + (x - middle.x) * 0.06 * n * n, y + n * down];
      });
      const light = pen.createLinearGradient(0, y, 0, y + down);
      light.addColorStop(0, cyan(0.4 + 0.5 * chance(i * 4.4)));
      light.addColorStop(1, cyan(0));
      pen.beginPath();
      points.forEach(([a, b], k) => (k ? pen.lineTo(a, b) : pen.moveTo(a, b)));
      pen.strokeStyle = light;
      pen.lineWidth = 0.8 + 1.2 * chance(i * 6.1);
      pen.stroke();
    }
  };
};

/**
 * Wallet. An echo radar. A request reaches the wallet in the middle as a wave, the wallet takes it in, and only then
 * sends its own wave, with the money, to someone else. The trace below shows both: what came in and what went out.
 */
const wallet: Pattern = (pen, width, height) => {
  const wide = Math.min(width * 0.43, height * 0.39);
  const middle = { x: width / 2, y: height * 0.43 };
  const round = 7.5;
  const lands = 2.3;
  const sends = 3.3;
  const arrives = 5.4;
  const point = (angle: number, far: number) => ({ x: middle.x + Math.cos(angle) * far * wide, y: middle.y + Math.sin(angle) * far * wide });
  const arcs = (from: { x: number; y: number }, towards: number, far: number, open: number, color: (light: number) => string, light: number) => {
    for (let i = 0; i < 6; i++) {
      const radius = far - i * wide * 0.055;
      if (radius < 3) continue;
      pen.beginPath();
      pen.arc(from.x, from.y, radius, towards - open, towards + open);
      pen.strokeStyle = color(light * (1 - i / 6.5));
      pen.lineWidth = 2.2 - i * 0.25;
      pen.stroke();
    }
  };
  return (time) => {
    const turn = Math.floor(time / round);
    const at = time % round;
    const wayIn = Math.PI + 0.2 + chance(turn * 1.7) * 1.1;
    const wayOut = 0.2 + chance(turn * 2.9 + 5) * 1.1;
    const from = point(wayIn, 0.86);
    const to = point(wayOut, 0.86);

    // The dial.
    for (let r = 1; r <= 4; r++) {
      pen.beginPath();
      pen.arc(middle.x, middle.y, (wide * r) / 4, 0, TAU);
      pen.strokeStyle = cyan(r === 4 ? 0.75 : 0.32);
      pen.lineWidth = 1;
      pen.stroke();
    }
    for (let i = 0; i < 72; i++) {
      const [a, b] = [point((i / 72) * TAU, 1), point((i / 72) * TAU, i % 6 ? 1.03 : 1.07)];
      line(pen, [[a.x, a.y], [b.x, b.y]], cyan(0.7), 1);
    }
    // The hand, with the light it leaves behind, and what it finds.
    const hand = (time * 0.9) % TAU;
    for (let i = 0; i < 44; i++) {
      const angle = hand - i * 0.02;
      pen.beginPath();
      pen.moveTo(middle.x, middle.y);
      pen.arc(middle.x, middle.y, wide, angle - 0.021, angle);
      pen.fillStyle = cyan(0.26 * (1 - i / 44) ** 2);
      pen.fill();
    }
    for (let i = 0; i < 150; i++) {
      const angle = chance(i * 3.7) * TAU;
      const spot = point(angle, 0.22 + 0.76 * Math.sqrt(chance(i * 1.3)) * (1 - 0.15 * chance(i)));
      const since = (hand - angle + TAU * 2) % TAU;
      const size = 1 + 1.6 * chance(i * 8.8);
      pen.fillStyle = cyan(0.12 + 0.88 * Math.exp(-since * 1.1));
      pen.fillRect(spot.x - size, spot.y - size / 2, size * 2, size);
    }

    // In, and out again.
    const gap = wide * 0.86;
    if (at < lands + 0.9) arcs(from, wayIn + Math.PI, (at / lands) * gap, 0.3, cyan, 1 - ease((at - lands) / 0.9));
    if (at > sends) arcs(middle, wayOut, ((at - sends) / (arrives - sends)) * gap, 0.34, amber, 1 - ease((at - arrives) / 0.8));
    const mark = ({ x, y }: { x: number; y: number }, color: (light: number) => string, light: number, size: number) => {
      pen.beginPath();
      pen.arc(x, y, size, 0, TAU);
      pen.fillStyle = color(light);
      pen.fill();
    };
    mark(from, cyan, 1 - ease((at - 3) / 1.5), 4.5);
    mark(to, amber, 0.12 + ease((at - arrives) / 0.2) * (1 - ease((at - 7) / 0.5)), 4.5 + 9 * bell((at - arrives - 0.25) / 0.3));
    // The wallet itself fills up with the request, and turns amber when it answers.
    const holds = ease((at - lands + 0.2) / 0.7) * (1 - ease((at - sends - 0.2) / 1.2));
    const answers = at > sends - 0.3 ? 1 - ease((at - arrives) / 1) : 0;
    for (let i = 0; i < 7; i++) {
      const far = wide * (0.025 + i * 0.022);
      pen.beginPath();
      pen.arc(middle.x, middle.y, far, 0, TAU);
      const lit = 0.5 + 0.5 * holds * bell((i - 6 + ((time * 9) % 9)) / 2);
      pen.strokeStyle = answers > 0.05 ? amber(0.35 + 0.6 * answers) : cyan(lit);
      pen.lineWidth = 1.5;
      pen.stroke();
    }

    // The trace.
    const base = height * 0.92;
    const left = width / 2 - wide;
    const now = at / round;
    const signal = (n: number) => bell((n - lands / round) / 0.022) * Math.sin(n * 420) * 0.85 + bell((n - arrives / round) / 0.034) * Math.sin(n * 300) * 1.1 + (chance(n * 91 + turn) - 0.5) * 0.09;
    for (const [start, end, color] of [[0, sends / round, cyan], [sends / round, 1, amber]] as const) {
      const points: [number, number][] = [];
      for (let n = start; n <= Math.min(end, now); n += 0.0025) points.push([left + n * wide * 2, base - signal(n) * height * 0.05]);
      if (points.length > 1) line(pen, points, color(0.9), 1.4);
    }
    line(pen, [[left, base], [left + wide * 2, base]], cyan(0.16), 1);
  };
};

/**
 * Reporter. A yellow flag goes up, and then what follows from it, one label after the other.
 */
const reporter: Pattern = (pen, width, height) => {
  const wide = Math.min(width * 0.7, height * 0.86);
  const tall = wide * 0.52;
  const left = width / 2 - wide / 2;
  const top = height / 2 - tall * 1.02;
  const scale = 2;
  const flag = document.createElement('canvas');
  flag.width = wide * scale;
  flag.height = tall * scale;
  const cloth = flag.getContext('2d')!;
  const follows = ['Invoice held', 'Staff notified', 'Waiting for approval'];
  const round = 10;
  const sew = () => {
    const [w, h] = [flag.width, flag.height];
    const band = h * 0.17;
    cloth.globalCompositeOperation = 'source-over';
    cloth.fillStyle = 'rgb(255,190,30)';
    cloth.fillRect(0, 0, w, h);
    cloth.globalCompositeOperation = 'destination-out';
    for (const y of [0, h - band]) {
      for (let x = -band; x < w + band; x += band * 1.5) {
        cloth.beginPath();
        cloth.moveTo(x, y + band);
        cloth.lineTo(x + band, y);
        cloth.lineTo(x + band * 1.75, y);
        cloth.lineTo(x + band * 0.75, y + band);
        cloth.fill();
      }
      cloth.fillRect(0, y ? y - h * 0.03 : band, w, h * 0.03);
    }
    cloth.textAlign = 'center';
    cloth.textBaseline = 'middle';
    cloth.font = '100px Michroma, sans-serif';
    cloth.font = `${(100 * w * 0.8) / cloth.measureText('ALERT').width}px Michroma, sans-serif`;
    cloth.fillText('ALERT', w / 2, h * 0.52);
    cloth.lineWidth = h * 0.028;
    cloth.strokeText('ALERT', w / 2, h * 0.52);
  };
  sew();
  return (time) => {
    if (Math.floor(time * 2) !== Math.floor((time - 0.034) * 2)) sew(); // the typeface may arrive late
    const at = time % round;
    const up = ease(at / 0.9) * (1 - ease((at - 9.2) / 0.7));
    const blink = at < 2.6 ? 0.62 + 0.38 * Math.sign(Math.sin(at * 11)) : 0.94;
    const strips = Math.ceil(wide / 2);
    const shown = strips * up;
    for (let i = 0; i < shown; i++) {
      const n = i / strips;
      const wave = Math.sin(n * 7 - time * 3.1) * 0.055 * n ** 0.6 + Math.sin(n * 13 - time * 4.3) * 0.016 * n;
      const slope = Math.cos(n * 7 - time * 3.1);
      const size = tall * (1 + 0.05 * slope * n);
      pen.globalAlpha = blink * (0.68 + 0.32 * slope * Math.min(1, n * 4));
      pen.drawImage(flag, n * flag.width, 0, 2 * scale + 1, flag.height, left + i * 2, top + wave * wide + (tall - size) / 2, 2.4, size);
    }
    pen.globalAlpha = 1;
    line(pen, [[left - 7, top - tall * 0.12], [left - 7, height]], cyan(0.75), 2.4);

    const size = Math.max(11, wide * 0.05);
    pen.font = `${size}px Michroma, sans-serif`;
    pen.textAlign = 'left';
    pen.textBaseline = 'middle';
    follows.forEach((text, i) => {
      const since = at - 2.6 - i * 1.5;
      if (since < 0) return;
      const gone = 1 - ease((at - 9.2) / 0.6);
      const y = top + tall * 1.36 + i * size * 2.75;
      const run = ease(since / 0.45);
      line(pen, [[left - 7, y], [left - 7 + run * size * 2.2, y]], cyan(0.75 * gone), 1.6);
      if (since < 0.4) return;
      const x = left + size * 2.2;
      const wideText = pen.measureText(text).width;
      // The news itself stays lit as a label. The rest is written next to it.
      const label = i === 1;
      const flash = since < 0.62;
      if (label || flash) {
        pen.fillStyle = label ? amber(0.95 * gone) : cyan(0.8 * gone);
        pen.fillRect(x - size * 0.7, y - size * 0.95, wideText + size * 1.4, size * 1.9);
        pen.globalCompositeOperation = 'destination-out';
        pen.fillStyle = '#000';
      } else pen.fillStyle = cyan((i === 2 ? 0.65 + 0.35 * Math.sin(time * 5) : 0.95) * gone);
      pen.fillText(text, x, y + size * 0.04);
      if (label) {
        // Dark on light needs more weight than light on dark.
        pen.lineWidth = size * 0.09;
        pen.strokeStyle = '#000';
        pen.strokeText(text, x, y + size * 0.04);
      }
      pen.globalCompositeOperation = 'source-over';
    });
  };
};

const patterns: Record<string, Pattern> = { reader, judge, memory, wallet, reporter };
/** The moment to show where nothing should move. */
const STILL: Record<string, number> = { reader: 7, judge: 4.6, memory: 1.2, wallet: 4.7, reporter: 7.6 };
/** How long the light stays on each screen. */
const FADE: Record<string, number> = { reader: 0.72, judge: 0.62, memory: 0.5, wallet: 0.82, reporter: 0.6 };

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
