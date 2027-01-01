/**
 * The graphs on the other side of the Aqus note, printed in dots on the blue of the solarised photo. The same liquid
 * shape runs through them, and Aqus's own pieces sit on top of some, as HTML.
 */
import { clamp, dot } from './drawing';
import { define, type Graph } from './graph';

type Pen = CanvasRenderingContext2D;

const ink = (share = 1) => `rgba(11,63,134,${clamp(share)})`;
const deep = (share = 1) => `rgba(4,24,58,${clamp(share)})`;
const white = (share = 1) => `rgba(246,252,255,${clamp(share)})`;
const wave = (time: number, turn = 0) => Math.sin(time + turn);

/** The same "chance" in every visit. */
function chance(seed: number) {
  let last = seed;
  return () => (last = (last * 16807) % 2147483647) / 2147483647;
}
function label(pen: Pen, text: string, x: number, y: number, color = ink(), align: CanvasTextAlign = 'left') {
  pen.font = '12px Michroma, sans-serif';
  pen.textAlign = align;
  pen.fillStyle = color;
  pen.fillText(text, x, y);
}

/** Aqus's drop is a border radius: four ellipses, one for each corner. Middle, radii and the side they're on. */
const CORNERS = [
  [0.42, 0.41, 0.42, 0.41, -1, -1],
  [0.42, 0.44, 0.58, 0.44, 1, -1],
  [0.37, 0.44, 0.63, 0.56, 1, 1],
  [0.37, 0.41, 0.37, 0.59, -1, 1],
] as const;
/** How far a point is from the middle of the drop, in a box from 0 to 1. Under 1 is inside. */
function drop(u: number, v: number): number {
  let least = 9;
  for (const [x, y, across, down, right, under] of CORNERS) {
    if (right * (u - x) >= 0 && under * (v - y) >= 0) least = Math.min(least, Math.hypot((u - x) / across, (v - y) / down));
  }
  return least > 8 && Math.abs(u - 0.5) < 0.16 && Math.abs(v - 0.5) < 0.16 ? 0 : least;
}
/** The same, turned. This is how the drop moves. */
function turned(x: number, y: number, radius: number, angle: number) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return drop((x * c + y * s) / (2 * radius) + 0.5, (y * c - x * s) / (2 * radius) + 0.5);
}
/** A print: dots on a fixed grid, where only the size changes. */
function print(pen: Pen, width: number, height: number, step: number, color: string, tone: (x: number, y: number) => number, large = 0.56) {
  pen.fillStyle = color;
  pen.beginPath();
  for (let row = 0, y = step / 2; y < height; y += step * 0.866, row++) {
    for (let x = ((row % 2) * step) / 2 + step / 4; x < width; x += step) {
      const radius = clamp(tone(x, y)) ** 0.7 * step * large;
      if (radius < 0.3) continue;
      pen.moveTo(x + radius, y);
      pen.arc(x, y, radius, 0, 6.2832);
    }
  }
  pen.fill();
}

/** Many projects, one hand: each panel is a project with its own dots, and one liquid shape runs through all of them. */
const projects: Graph = (pen, width, height) => {
  const small = width < 700;
  const gap = small ? 8 : 16;
  const sheets: [step: number, angle: number, color: string][] = [[15, 0, deep()], [8.5, 0.5, ink()], [21, 0.18, white()], [10.5, 0.78, deep()], [13, 0.35, ink()]];
  const shown = small ? sheets.slice(0, 3) : sheets;
  const wide = (width - gap * (shown.length - 1)) / shown.length;
  return (time) => {
    const hand = (x: number, y: number) => {
      const along = x / width;
      const middle = height * (0.5 + 0.2 * wave(time * 0.35, along * 5.2 + 0.5));
      const thick = height * (0.25 + 0.1 * wave(-time * 0.28, along * 7.1 + 2));
      const across = (y - middle) / thick, edge = Math.abs(across);
      if (edge >= 1) return 0.11 * Math.exp(-(edge - 1) * 2.2);
      return Math.max(0.2 + 0.8 * clamp((across + 0.75) / 1.35) ** 1.3, edge > 0.86 ? 0.72 : 0);
    };
    shown.forEach(([step, angle, color], i) => {
      const left = i * (wide + gap);
      const c = Math.cos(angle), s = Math.sin(angle);
      const reach = Math.ceil((Math.hypot(wide, height) / 2 + step) / step);
      pen.save();
      pen.beginPath();
      pen.roundRect(left, 0, wide, height, 14);
      pen.clip();
      pen.fillStyle = white(0.16);
      pen.fillRect(left, 0, wide, height);
      pen.fillStyle = color;
      pen.beginPath();
      for (let v = -reach; v <= reach; v++) {
        for (let u = -reach; u <= reach; u++) {
          const x = left + wide / 2 + (u * c - v * s) * step, y = height / 2 + (u * s + v * c) * step;
          if (x < left - step || x > left + wide + step || y < -step || y > height + step) continue;
          const radius = step * 0.6 * hand(x, y) ** 0.8;
          if (radius < 0.3) continue;
          pen.moveTo(x + radius, y);
          pen.arc(x, y, radius, 0, 6.2832);
        }
      }
      pen.fill();
      pen.restore();
    });
  };
};

/** The drop, large and solarised: white where the light falls, a dark line where it turns, and a dark rim. */
const large: Graph = (pen, width, height) => {
  const x0 = width / 2, y0 = height / 2, radius = Math.min(height * 0.47, width * 0.44);
  const glow = pen.createRadialGradient(x0, y0, radius * 0.55, x0, y0, radius * 1.06);
  glow.addColorStop(0, white(0.75));
  glow.addColorStop(1, white(0));
  const step = radius > 200 ? 11 : 8;
  return (time) => {
    const angle = 0.22 * wave(time * 0.35);
    const read = (x: number, y: number): [edge: number, light: number] => {
      const edge = turned(x - x0, y - y0, radius, angle);
      if (edge >= 1) return [edge, 0];
      return [edge, Math.max(0, (-0.45 * (x - x0) - 0.62 * (y - y0)) / radius + 0.64 * Math.sqrt(1 - edge * edge))];
    };
    pen.fillStyle = glow;
    pen.fillRect(0, 0, width, height);
    print(pen, width, height, step, '#6aabdf', (x, y) => (read(x, y)[0] < 1 ? 1 : 0), 0.8);
    print(pen, width, height, step, white(), (x, y) => {
      const [edge, light] = read(x, y);
      return edge >= 1 ? 0.1 * clamp(1 - (edge - 1) * 1.3) : (light - 0.56) * 2.5;
    }, 0.6);
    print(pen, width, height, step, ink(), (x, y) => {
      const [edge, light] = read(x, y);
      if (edge >= 1) return 0.03;
      return Math.max(0.95 * Math.exp(-(((light - 0.2) / 0.17) ** 2)), edge > 0.945 ? 0.9 : 0, light < 0.04 ? 0.2 : 0);
    }, 0.6);
  };
};

/** One main action: rows of buttons that step back around the real one, in the middle. */
const action: Graph = (pen, width, height) => {
  const wide = 128, tall = 44, x0 = width / 2, y0 = height / 2;
  const ghosts: [number, number][] = [];
  for (let row = 0; row < height / 60; row++) {
    for (let column = -1; column < width / 148 + 1; column++) {
      const x = column * 148 + (row % 2) * 74 + 16, y = row * 60 + 2;
      if (x + wide > x0 - 92 && x < x0 + 92 && y + tall > y0 - 32 && y < y0 + 32) continue;
      ghosts.push([x, y]);
    }
  }
  return (time) => {
    const breath = 0.5 + 0.5 * wave(time * 0.9);
    pen.lineCap = 'round';
    pen.lineWidth = 2.6;
    pen.strokeStyle = ink(0.6);
    pen.setLineDash([0.01, 7]);
    for (const [x, y] of ghosts) {
      pen.beginPath();
      pen.roundRect(x, y, wide, tall, 22);
      pen.stroke();
      for (let i = 0; i < 6; i++) dot(pen, x + wide / 2 - 20 + i * 8, y + tall / 2, 1.7, ink(0.5));
    }
    pen.setLineDash([]);
    const reach = 92 + 16 * breath;
    const glow = pen.createRadialGradient(x0, y0, 20, x0, y0, reach);
    glow.addColorStop(0, white(0.9));
    glow.addColorStop(1, white(0));
    pen.fillStyle = glow;
    pen.fillRect(x0 - reach, y0 - reach, reach * 2, reach * 2);
  };
};

/** Easy to hit: the area a finger can touch is wider than the button, drawn three times its size. */
const target: Graph = (pen, width, height) => {
  const x0 = width * 0.38, y0 = height / 2;
  return (time) => {
    const wide = 66 + 2 * wave(time * 1.1);
    print(pen, width, height, 10, white(), (x, y) => {
      const far = Math.hypot(x - x0, y - y0);
      return far < 24 || far >= wide ? 0 : 0.85;
    });
    print(pen, width, height, 10, ink(), (x, y) => {
      const far = Math.hypot(x - x0, y - y0);
      if (far < 78 || (x > x0 + 82 && x < x0 + 240 && Math.abs(y - y0 + 29) < 32)) return 0;
      return 0.34 * Math.exp(-(far - 66) / 95) * (1 + 0.5 * wave(time * 1.1, -far * 0.05)) + 0.02;
    });
    pen.strokeStyle = deep();
    pen.lineWidth = 1.5;
    pen.setLineDash([2, 5]);
    pen.beginPath();
    pen.arc(x0, y0, 72, 0, 6.2832);
    pen.stroke();
    pen.setLineDash([]);
    label(pen, '44 px to touch', x0 + 90, y0 - 35, deep());
    label(pen, '38 px to see', x0 + 90, y0 - 13);
  };
};

/** Small groups: sixty three loose things, and the same ones in nine groups. */
const groups: Graph = (pen, width, height) => {
  const next = chance(5);
  const size = Math.min(5.4, width / 90);
  const loose = Array.from({ length: 63 }, () => ({ x: 8 + next() * (width * 0.41 - 16), y: 12 + next() * (height - 40), turn: next() * 6.28 }));
  const apart = Math.min(100, width * 0.165);
  return (time) => {
    for (const { x, y, turn } of loose) dot(pen, x + 4 * wave(time * 0.5, turn), y + 4 * wave(time * 0.4, turn * 2), size, ink(0.5));
    for (let y = 14; y < height - 10; y += 9) dot(pen, width * 0.47, y, 1.2, ink(0.45));
    for (let group = 0; group < 9; group++) {
      const x = width * 0.585 + (group % 3) * apart, y = 46 + Math.floor(group / 3) * 98;
      const breath = size * 3.5 * (1 + 0.07 * wave(time * 1.1, -group * 0.7));
      dot(pen, x, y, size, white());
      for (let i = 0; i < 6; i++) dot(pen, x + Math.cos(i * 1.0472) * breath, y + Math.sin(i * 1.0472) * breath, size, white());
    }
  };
};

/** Time: the three speeds Aqus moves at, all before the line of 400 milliseconds. */
const answer: Graph = (pen, width, height) => {
  const line = width * 0.69;
  const speeds: [number, string][] = [[100, 'Press, 100 ms'], [240, 'Move, 240 ms'], [380, 'New page, 380 ms']];
  return (time) => {
    speeds.forEach(([length, name], row) => {
      const y = 40 + row * 82, end = (length / 400) * line;
      // A light runs along each bar at its own speed, twelve times slower than the real one.
      const light = (((time * 1000) / 12) % 560) / 400 * line;
      for (let x = 0; x < end; x += 10) {
        for (let j = 0; j < 3; j++) {
          dot(pen, x + 4, y + j * 10, 1.4 + 3.3 * (1 - x / end) ** 0.8, x < light && light - x < 46 && light < end + 46 ? white() : ink(0.95));
        }
      }
      label(pen, name, 0, y + 46);
    });
    for (let y = 12; y < height - 8; y += 8) dot(pen, line, y, 1.8, deep());
    const right = line + (width - line) / 2;
    label(pen, '400 ms', right, 24, deep(), 'center');
    label(pen, 'Longer:', right, 180, ink(), 'center');
    label(pen, 'the drop', right, 198, ink(), 'center');
  };
};

/** What moves behind a glass frame. */
const behind: Graph = (pen, width, height) => (time) =>
  print(pen, width, height, 13, ink(), (x, y) => 0.5 + 0.5 * Math.sin(x * 0.021 + Math.sin(y * 0.03 + time * 0.3) * 1.8 + y * 0.012 + time * 0.25), 0.5);

/** The loop: from Agustín's taste to the screen and back, where the rule changes. */
const loop: Graph = (pen, width, height) => {
  const steps = [['My taste', 'what I would do'], ['The rules', 'written down'], ['The pieces', '76 of them'], ['The AI', 'builds the screen'], ['Me again', 'I look at it']];
  const tall = width < 760;
  const radius = tall ? 44 : Math.min(68, width / 19);
  const places = steps.map((_, i) => (tall ? { x: 50, y: 50 + i * 116 } : { x: (i * width) / 5 + radius + 10, y: 78 }));
  const first = places[0]!, last = places[4]!;
  const grid = radius / 7.5;
  return (time) => {
    places.forEach(({ x, y }, i) => {
      const mine = i === 0 || i === 4;
      const angle = time * 0.25 + i;
      for (let down = -radius, row = 0; down <= radius; down += grid * 0.866, row++) {
        for (let across = -radius + (row % 2) * grid * 0.5; across <= radius; across += grid) {
          const edge = turned(across, down, radius, angle);
          if (edge >= 1) continue;
          const size = mine ? 1.2 + 3 * edge ** 1.5 : 1.1 + 2.6 * Math.sqrt(1 - edge * edge) * (0.4 + 0.15 * i);
          dot(pen, x + across, y + down, (size * grid) / 9, mine ? white() : ink(0.85));
        }
      }
      const at = tall ? { x: x + radius + 24, y: y - 2 } : { x: x - radius, y: 188 };
      pen.textAlign = 'left';
      pen.fillStyle = deep();
      pen.font = '700 22px Heros, sans-serif';
      pen.fillText(steps[i]![0]!, at.x, at.y);
      pen.fillStyle = '#0c3c7c';
      pen.font = '18px Heros, sans-serif';
      pen.fillText(steps[i]![1]!, at.x, at.y + 26);
      const to = places[i + 1];
      if (!to) return;
      const count = tall ? 3 : 9, room = (tall ? to.y - y : to.x - x) - 2 * radius;
      for (let n = 0; n < count; n++) {
        const far = radius + (room * (n + 1)) / (count + 1);
        const pulse = 0.5 + 0.5 * wave(time * 2, -(i * count + n) * 0.5);
        dot(pen, tall ? x : x + far, tall ? y + far : y, 1.6 + 1.2 * pulse, i === 0 || i === 3 ? white(0.9) : ink(0.8));
      }
    });
    // The way back, where what Agustín saw becomes a rule.
    const count = tall ? 70 : Math.round(width / 9);
    for (let n = 0; n <= count; n++) {
      const share = n / count;
      const bulge = Math.sin(Math.PI * share) ** 0.42;
      const x = tall ? last.x + radius + 130 + (width - 190 - radius - last.x) * bulge : last.x + (first.x - last.x) * share;
      const y = tall ? last.y + (first.y - last.y) * share : 236 + 74 * bulge;
      const pulse = 0.5 + 0.5 * wave(time * 2, -n * 0.16);
      if (tall && (share < 0.05 || share > 0.95)) continue;
      dot(pen, x, y, 1 + 1.3 * (1 - Math.abs(share - 0.5) * 2) + 1.1 * pulse, white(0.9));
    }
    if (tall) {
      label(pen, 'When something is off,', 0, height - 26, deep());
      label(pen, 'the rule changes', 0, height - 8, deep());
    } else label(pen, 'When something is off, the rule changes', (first.x + last.x) / 2, 290, deep(), 'center');
  };
};

define('dot-print', { projects, large, action, target, groups, answer, behind, loop }, 3);
