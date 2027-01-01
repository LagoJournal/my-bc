/**
 * The graphs on the other side of the Kine note, like X-ray films printed in dots. Each shows one thing Kine does, with
 * made-up data, and moves slowly. The colours are one light and one yellow.
 */
import { clamp, dot, play } from './drawing';

type Paint = (time: number) => void;
type Graph = (pen: CanvasRenderingContext2D, width: number, height: number) => Paint;

const PAGE = '#1a0f33';
const light = (share: number) => `rgba(217,194,255,${clamp(share)})`;
const yellow = (share: number) => `rgba(255,184,74,${clamp(share)})`;
const ease = (n: number) => n * n * (3 - 2 * n);
/** The same "chance" in every visit. */
function chance(seed: number) {
  let last = seed;
  return () => (last = (last * 16807) % 2147483647) / 2147483647;
}
const write = (pen: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, font: string) => {
  pen.font = font;
  pen.fillStyle = color;
  pen.fillText(text, x, y);
};
const SMALL = '12px Michroma, sans-serif';

/** A sheet of film with the light box behind it. */
function film(pen: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, share: number) {
  const glow = pen.createRadialGradient(x + width / 2, y + height * 0.45, 10, x + width / 2, y + height / 2, width * 0.62);
  glow.addColorStop(0, `rgba(150,112,226,${0.34 * share})`);
  glow.addColorStop(1, `rgba(92,62,160,${0.2 * share})`);
  pen.fillStyle = glow;
  pen.beginPath();
  pen.roundRect(x, y, width, height, Math.min(14, width * 0.07));
  pen.fill();
}

/** What was said, loose, settles into the lines of the report. Where something is missing, it asks. */
const told: Graph = (pen, width, height) => {
  const next = chance(7);
  const step = width < 600 ? 6.5 : 9;
  const lines = [30, 105, 180].map((y) => (y / 210) * height);
  const ends = [0.98, 0.86, 0.93];
  const loose: { x: number; y: number; share: number; radius: number; turn: number }[] = [];
  const asked: { x: number; y: number }[] = [];
  for (let x = 4; x < width; x += step) {
    const along = x / width;
    const settled = ease(clamp((along - 0.12) / 0.44));
    lines.forEach((line, i) => {
      for (let j = -1.5; j < 2; j++) {
        if (settled > 0.98 && along > ends[i]!) continue;
        if (i === 1 && along > 0.7 && along < 0.8) {
          asked.push({ x, y: line + j * step });
          continue;
        }
        loose.push({
          x: x + (next() - 0.5) * step * 2 * (1 - settled),
          y: next() * height * (1 - settled) + (line + j * step) * settled,
          share: settled,
          radius: (0.9 + 1.9 * settled + next() * 1.2 * (1 - settled)) * (step / 9),
          turn: next() * 6.28,
        });
      }
    });
  }
  return (time) => {
    for (const { x, y, share, radius, turn } of loose) {
      const free = (1 - share) * 7;
      dot(pen, x + Math.sin(time * 0.5 + turn) * free, y + Math.cos(time * 0.37 + turn * 2) * free, radius, light(0.35 + 0.6 * share));
    }
    pen.lineWidth = 1;
    pen.strokeStyle = yellow(0.65 + 0.35 * Math.sin(time * 1.6));
    for (const { x, y } of asked) {
      pen.beginPath();
      pen.arc(x, y, 2.3 * (step / 9), 0, 6.3);
      pen.stroke();
    }
    write(pen, 'Missing, so it asks', width < 600 ? width * 0.5 : width * 0.7, lines[1]! + step * 2 + 20, yellow(1), SMALL);
  };
};

/** One line of files for each patient. The light goes to the one Kine opens, which gets a new report. */
const drive: Graph = (pen, width, height) => {
  const next = chance(33);
  const sizes = [14, 22, 9, 30, 18, 26, 12, 25, 33, 16, 21, 8, 19];
  const small = Math.min(1, width / 1100);
  const gap = Math.max(4.4, 7 * small);
  const apart = height / sizes.length;
  const ends: number[] = [];
  const files = sizes.map((size, row) => {
    const dots: number[] = [];
    let x = 4;
    for (let n = 0; n < size && x < width - 150; n++) {
      const wide = 2 + Math.floor(next() * 3);
      for (let i = 0; i < wide; i++) dots.push(x + i * gap);
      x += wide * gap + 10 * small;
    }
    ends[row] = x;
    return dots;
  });
  const order = [7, 3, 10, 1, 5, 11];
  const stays = 5;
  return (time) => {
    const turn = Math.floor(time / stays);
    const since = (time / stays) % 1;
    const from = order[(turn + order.length - 1) % order.length]!;
    const open = order[turn % order.length]!;
    const beam = (from + (open - from) * ease(clamp(since / 0.25)) + 0.5) * apart;
    const reach = 70;
    const glow = pen.createLinearGradient(0, beam - reach, 0, beam + reach);
    glow.addColorStop(0, 'rgba(150,112,226,0)');
    glow.addColorStop(0.5, 'rgba(150,112,226,.55)');
    glow.addColorStop(1, 'rgba(150,112,226,0)');
    pen.fillStyle = glow;
    pen.fillRect(0, beam - reach, width, reach * 2);
    files.forEach((dots, row) => {
      const y = (row + 0.5) * apart;
      const near = clamp(1 - Math.abs(y - beam) / (apart * 0.8));
      const radius = (1.55 + 1.15 * near) * Math.max(small, 0.7);
      for (const x of dots) for (const side of [-0.5, 0.5]) dot(pen, x, y + side * gap, radius, light(0.25 + 0.75 * near));
      if (row !== open) return;
      const fresh = clamp((since - 0.3) / 0.12) * clamp((1 - since) / 0.06);
      for (let i = 0; i < 4; i++) for (const side of [-0.5, 0.5]) dot(pen, ends[row]! + i * gap, y + side * gap, 2.9 * Math.max(small, 0.7), yellow(fresh));
      write(pen, 'New report', ends[row]! + 4 * gap + 12, y + 4, yellow(fresh), SMALL);
    });
  };
};

/** Six reports, and the six on top of each other. What they share adds up. */
const style: Graph = (pen, width, height) => {
  const next = chance(5);
  const rows = 11;
  const always: Record<number, number> = { 0: 0.62, 2: 0.92, 3: 0.8, 6: 0.9, 8: 0.7 };
  const reports = Array.from({ length: 6 }, () =>
    Array.from({ length: rows }, (_, row) => {
      const share = always[row] ?? (next() > 0.38 ? 0 : 0.25 + 0.6 * next());
      return Math.round(share * 18);
    }),
  );
  const narrow = width < 700;
  const gap = narrow ? 10 : width * 0.0137;
  const wide = narrow ? (width - gap * 2) / 3 : width * 0.108;
  const tall = narrow ? 130 : height;
  const sheet = narrow ? { x: 0, y: 2 * (tall + gap) + 16, width, height: height - 2 * (tall + gap) - 16 } : { x: width * 0.7485, y: 0, width: width * 0.2515, height };
  return (time) => {
    const reading = (time * 0.7) % 9;
    const counted = (n: number) => clamp(reading - n) * (reading > 8.4 ? clamp((9 - reading) / 0.6) : 1);
    reports.forEach((report, n) => {
      const x = narrow ? (n % 3) * (wide + gap) : n * (wide + gap);
      const y = narrow ? Math.floor(n / 3) * (tall + gap) : 0;
      const now = clamp(1 - Math.abs(reading - n - 0.5) * 1.2);
      film(pen, x, y, wide, tall, 0.8 + 0.9 * now);
      report.forEach((size, row) => {
        for (let i = 0; i < size; i++) dot(pen, x + wide * 0.09 + i * wide * 0.0465, y + tall * (0.08 + row * 0.084), wide < 125 ? 1.15 : 1.5, light(0.55 + 0.45 * now));
      });
    });
    film(pen, sheet.x, sheet.y, sheet.width, sheet.height, 1.25);
    const across = sheet.width * 0.86;
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i < 18; i++) {
        let sum = 0;
        reports.forEach((report, n) => (sum += i < report[row]! ? 0.35 + 0.65 * counted(n) : 0));
        const share = sum / 6;
        if (!share) continue;
        for (const a of [0, 1]) for (const b of [0, 1]) {
          dot(pen, sheet.x + sheet.width * 0.073 + ((i + a / 2) * across) / 18, sheet.y + sheet.height * (0.068 + row * 0.084 + b * 0.032), (0.8 + 2.6 * share ** 2) * Math.min(1, sheet.width / 330), light(0.14 + 0.86 * share ** 2.2));
        }
      }
    }
  };
};

/** Every version is a sheet on top of the last, one line longer. */
const versions: Graph = (pen, width, height) => {
  const next = chance(12);
  const count = 5;
  const narrow = width < 700;
  const wide = width * (narrow ? 0.72 : 0.427);
  const tall = height - (narrow ? 130 : 94);
  const shift = { x: (width - wide) / (count - 1), y: narrow ? 26 : 16 };
  const sizes = Array.from({ length: 9 }, () => 0.35 + 0.6 * next());
  const step = narrow ? 6.4 : 8;
  return (time) => {
    for (let version = 0; version < count; version++) {
      const newest = version === count - 1;
      const x = version * shift.x;
      const y = (count - 1 - version) * shift.y;
      pen.fillStyle = PAGE;
      pen.beginPath();
      pen.roundRect(x, y, wide, tall, 14);
      pen.fill();
      film(pen, x, y, wide, tall, newest ? 1.5 : 0.45 + 0.13 * version);
      for (let row = 0; row < count + version; row++) {
        const fresh = version > 0 && row === count - 1 + version;
        const size = Math.round((sizes[row]! * (wide - 60)) / step);
        // The newest line is written again every few seconds.
        const written = newest && fresh ? clamp(((time + 4) % 8) / 2.4) * size : size;
        for (let i = 0; i < written; i++) for (const b of [0, 1]) {
          dot(pen, x + 24 + i * step, y + 24 + row * ((tall - 36) / 9) + b * step, (newest ? 2.4 : 1.7) * (step / 8), fresh ? yellow(1) : light(newest ? 0.95 : 0.25 + 0.07 * version));
        }
      }
      const name = version ? `perfil.${version}.json` : 'perfil.json';
      if (!narrow || newest || version === 0) write(pen, name, x + 4, y + tall + 22, newest ? '#f6f0ff' : '#a890dc', SMALL);
    }
  };
};

/** The way of one report, as a spine. */
const path: Graph = (pen, width, height) => {
  const steps = [
    ['The session', 'told in a chat'], ['The rules', 'read from Drive'], ['The report', 'confirmed, then PDF'],
    ['The record', 'saved as a version'], ['The portal', 'reads the newest'],
  ] as const;
  const narrow = width < 760;
  const size = narrow ? 0.72 : Math.min(1, width / 1200);
  const apart = narrow ? height / steps.length : width / steps.length;
  const step = 8 * size;
  return (time) => {
    const pulse = (time * 0.8) % (steps.length + 1);
    steps.forEach(([name, what], n) => {
      const x = narrow ? 70 : n * apart + 92 * size;
      const y = narrow ? n * apart + 40 : 52;
      const lit = clamp(1 - Math.abs(pulse - n - 0.3) * 1.1);
      for (let a = -10; a <= 10; a++) for (let b = -5; b <= 5; b++) {
        const [far, high] = [82 * (0.8 + 0.2 * ((b * 8) / 40) ** 2), 40 * (0.82 + 0.18 * ((a * 8) / 80) ** 2)];
        if (Math.abs(a * 8) > far || Math.abs(b * 8) > high || Math.abs(a) + Math.abs(b) > 14) continue;
        const edge = Math.max(Math.abs(a * 8) / far, Math.abs(b * 8) / high);
        dot(pen, x + a * step, y + b * step, (1.1 + 2 * edge ** 2 + 0.9 * lit) * size, light(0.25 + 0.7 * edge ** 2 + 0.5 * lit));
      }
      if (n < steps.length - 1) for (let i = 0; i < (narrow ? 4 : 9); i++) {
        const passing = clamp(1 - Math.abs(pulse - n - 0.75 - i * 0.04) * 4);
        if (narrow) dot(pen, x, y + 42 + (i * (apart - 84)) / 3, 1.4, light(0.5 + passing));
        else dot(pen, x + 98 * size + (i * (apart - 196 * size)) / 8, y, 1.5 + passing, light(0.5 + passing));
      }
      const [left, top] = narrow ? [152, y - 4] : [n * apart + 10 * size, 134];
      write(pen, name, left, top, '#f6f0ff', `700 ${narrow ? 20 : 21 * Math.max(size, 0.85)}px Heros, sans-serif`);
      write(pen, what, left, top + 25, '#b79df0', `${narrow ? 17 : 18 * Math.max(size, 0.85)}px Heros, sans-serif`);
    });
  };
};

/** The portal hangs in front of a chest film, printed on a fixed grid where only the size of each dot changes. */
const chest: Graph = (pen, width, height) => {
  const middle = width / 2;
  const grid = width < 760 ? 7 : 10;
  const small = document.createElement('canvas');
  const share = 0.5;
  small.width = Math.ceil(width * share);
  small.height = Math.ceil(height * share);
  const draft = small.getContext('2d', { willReadFrequently: true })!;
  draft.scale(share, share);
  draft.lineCap = 'round';
  const spread = width / 1440;
  const thick = Math.max(0.62, Math.min(1.5, spread));
  const apart = 94 * Math.max(0.72, Math.min(1.5, spread));
  const count = Math.ceil(height / apart) + 1;

  const ribs = (drop: number, reach: number, first: number, wide: number, strength: number, hollow: number) => {
    for (let rib = 0; rib < count; rib++) {
      const out = (reach + 70 * Math.sin(Math.PI * (0.12 + 0.7 * (rib / (count - 1))))) * spread;
      for (const side of [-1, 1]) {
        const line = () => {
          draft.beginPath();
          for (let j = 0; j <= 70; j++) {
            const bend = (j / 70) * 2.5;
            const x = middle + side * (30 * spread + out * Math.sin(bend * 0.62 + 0.06) ** 0.85);
            const y = first + rib * apart + thick * (-30 * Math.sin(bend * 1.2) + drop * (1 - Math.cos(bend)) * 0.62);
            if (j) draft.lineTo(x, y);
            else draft.moveTo(x, y);
          }
        };
        // Bone is brighter at its edges, so its middle is taken out again. Wide and faint strokes stand in for a blur.
        draft.globalCompositeOperation = 'lighter';
        for (const [more, part] of [[10, 0.2], [5, 0.3], [0, 0.5]] as const) {
          line();
          draft.lineWidth = (wide + more) * thick;
          draft.strokeStyle = `rgba(255,255,255,${strength * part})`;
          draft.stroke();
        }
        if (!hollow) continue;
        draft.globalCompositeOperation = 'destination-out';
        line();
        draft.lineWidth = wide * 0.42 * thick;
        draft.strokeStyle = `rgba(0,0,0,${hollow})`;
        draft.stroke();
      }
    }
  };
  ribs(190, 610, -40, 38, 0.95, 0.55);
  ribs(-150, 560, 190 * thick, 28, 0.26, 0);
  draft.globalCompositeOperation = 'destination-out';
  const spine = draft.createLinearGradient(middle - 190 * spread, 0, middle + 190 * spread, 0);
  spine.addColorStop(0, 'rgba(0,0,0,0)');
  spine.addColorStop(0.5, 'rgba(0,0,0,1)');
  spine.addColorStop(1, 'rgba(0,0,0,0)');
  draft.fillStyle = spine;
  draft.fillRect(middle - 190 * spread, 0, 380 * spread, height);

  const { data } = draft.getImageData(0, 0, small.width, small.height);
  // Dots of a similar light are painted together, because there are thousands.
  const levels = 10;
  const groups: { x: number; y: number; bone: number }[][] = Array.from({ length: levels }, () => []);
  for (let row = 0, y = 5; y < height; y += grid * 0.866, row++) {
    for (let x = ((middle + (row % 2 ? grid / 2 : 0)) % grid) - grid; x < width + grid; x += grid) {
      const at = (Math.floor(y * share) * small.width + Math.min(small.width - 1, Math.max(0, Math.floor(x * share)))) * 4;
      const edge = clamp(Math.min(y + 10, height + 10 - y) / 120);
      const bone = (data[at + 3]! / 255) * (data[at]! / 255) * edge;
      groups[Math.min(levels - 1, Math.floor(bone * levels))]!.push({ x, y, bone });
    }
  }
  return (time) => {
    groups.forEach((group, level) => {
      pen.fillStyle = light(0.16 + 0.84 * ((level + 0.4) / levels) ** 0.9);
      pen.beginPath();
      for (const { x, y, bone } of group) {
        // It breathes: a slow wave goes down the ribs.
        const breath = 1 + 0.16 * Math.sin(time * 0.9 - y * 0.006 - Math.abs(x - middle) * 0.003);
        const radius = (0.7 + 4.1 * bone ** 0.8 * breath) * (grid / 10);
        pen.moveTo(x + radius, y);
        pen.arc(x, y, radius, 0, 6.2832);
      }
      pen.fill();
    });
  };
};

const graphs: Record<string, Graph> = { told, drive, style, versions, path, film: chest };

class FilmGraph extends HTMLElement {
  #stop?: () => void;

  connectedCallback() {
    const canvas = this.querySelector('canvas')!;
    const pen = canvas.getContext('2d')!;
    const scale = Math.min(devicePixelRatio, 2);
    let draw: Paint | undefined;
    const stop = play(this, {
      still: 7.6,
      sized: (width, height) => {
        canvas.width = width * scale;
        canvas.height = height * scale;
        pen.setTransform(scale, 0, 0, scale, 0, 0);
        draw = graphs[this.dataset.name!]!(pen, width, height);
      },
      paint(time) {
        pen.clearRect(0, 0, canvas.width, canvas.height);
        draw?.(time);
      },
    });
    this.#stop = stop;
  }

  disconnectedCallback() {
    this.#stop?.();
  }
}

if (!customElements.get('film-graph')) customElements.define('film-graph', FilmGraph);
