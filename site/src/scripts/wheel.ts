/**
 * An analog thumbwheel, seen from its edge. It spins without end, and its holes are the grip.
 * The holes swell and pack together as they roll through the center, and shrink and scatter towards the sides.
 * Openings, "how much": they open wider, over more of the wheel, as the amount grows.
 */
import { LAST } from './amounts';

const STOP = 18; // pixels of drag from one stop to the next
const COLUMN = 12; // pixels between two columns of holes at the center
const SCATTER = 0.044; // how fast that distance grows towards the sides
const ROWS = [-26, -12.5, 0, 12.5, 26]; // pixels from the middle, closer together at the center
const FRICTION = 2.6; // per second
const SLOW = 5; // stops per second: below this it settles into a stop
const FASTEST = 70;
const LAMP = '#ffc52e';
const DARK = '#1e3239';

export interface Wheel {
  /** Turns to a place by itself, for an amount that was typed. */
  turnTo(place: number): void;
  /** A short spin into place, to show that it turns. */
  roll(): void;
}

export function makeWheel(canvas: HTMLCanvasElement, start: number, still: boolean, onStop: (stop: number) => void): Wheel {
  const pen = canvas.getContext('2d')!;
  let place = start; // in stops. It ends at both sides, but the wheel keeps spinning.
  let angle = 0; // in stops too, but without end
  let speed = 0; // stops per second
  let goal: number | undefined; // the place it settles into
  let slack = 0; // stops left of the opening roll
  let told = Math.round(start);
  let held = false;
  let scrolled = -1000; // when the mouse wheel last moved it
  let frame = 0;
  let last = 0;

  const draw = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width) return;
    const sharp = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(width * sharp) || canvas.height !== Math.round(height * sharp)) {
      canvas.width = Math.round(width * sharp);
      canvas.height = Math.round(height * sharp);
    }
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.fillStyle = LAMP;
    pen.fillRect(0, 0, width, height);

    const center = width / 2;
    const middle = height / 2;
    const share = place / LAST;
    const widest = 3.3 + 2.4 * share;
    const smallest = 0.8 + 0.5 * share;
    const reach = center * (0.36 + 0.3 * share);
    const turned = ((angle + slack) * STOP) / COLUMN;
    let columns = 1;
    while (columns * COLUMN + SCATTER * columns ** 3 < center) columns++;
    for (let column = Math.floor(-columns - turned); column <= columns - turned; column++) {
      ROWS.forEach((row, i) => {
        const at = column + turned + (i % 2) / 2;
        const x = at * COLUMN + SCATTER * at ** 3;
        const near = Math.exp(-((x / reach) ** 2) - (row / 30) ** 2);
        const size = smallest + (widest - smallest) * near;
        // The lit far edge of the hole, then the dark behind it.
        for (const [color, drop] of [['rgba(255, 246, 214, .75)', 0.8], [DARK, 0]] as const) {
          pen.fillStyle = color;
          pen.beginPath();
          pen.arc(center + x, middle + row + drop, size, 0, Math.PI * 2);
          pen.fill();
        }
      });
    }

    // It curves away from the light at both ends, and sits a little inside the panel.
    const curve = pen.createLinearGradient(0, 0, width, 0);
    for (let i = 0; i <= 16; i++) {
      const side = Math.abs(i / 8 - 1);
      curve.addColorStop(i / 16, `rgba(23, 40, 46, ${(0.96 * side ** 3.4).toFixed(3)})`);
    }
    pen.fillStyle = curve;
    pen.fillRect(0, 0, width, height);
    const slot = pen.createLinearGradient(0, 0, 0, height);
    slot.addColorStop(0, 'rgba(23, 40, 46, .5)');
    slot.addColorStop(0.13, 'rgba(23, 40, 46, 0)');
    slot.addColorStop(0.9, 'rgba(23, 40, 46, 0)');
    slot.addColorStop(1, 'rgba(23, 40, 46, .3)');
    pen.fillStyle = slot;
    pen.fillRect(0, 0, width, height);
  };

  /** Turns the wheel. The amount stops at its lowest and highest, and answers at once on the way back. */
  const turn = (by: number, tell = true) => {
    angle -= by;
    place = Math.min(LAST, Math.max(0, place + by));
    const stop = Math.round(place);
    if (tell && stop !== told) onStop(stop);
    told = tell ? stop : -1; // a typed amount is not a stop yet
  };

  let telling = true; // false while it follows a typed amount
  const tick = (now: number) => {
    const time = Math.min(0.1, (now - last) / 1000);
    last = now;
    slack *= Math.exp(-5 * time);
    if (Math.abs(slack) < 0.01) slack = 0;
    const scrolling = now - scrolled < 140;
    if (!held && !scrolling) {
      if (goal === undefined && Math.abs(speed) < SLOW) goal = Math.round(Math.min(LAST, Math.max(0, place + speed * 0.12)));
      if (goal === undefined) {
        speed *= Math.exp(-FRICTION * time);
        turn(speed * time);
      } else {
        const left = goal - place;
        const done = still || Math.abs(left) < 0.004;
        turn(done ? left : left * (1 - Math.exp(-14 * time)), telling);
        if (done) speed = 0;
      }
    }
    draw();
    const moving = held || scrolling || slack !== 0 || goal === undefined || Math.abs(goal - place) > 1e-6;
    frame = moving ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const go = (to: number, tell: boolean) => {
    goal = Math.min(LAST, Math.max(0, to));
    speed = 0;
    telling = tell;
    wake();
  };

  // A drag holds the surface under the finger. Letting go leaves it spinning.
  let from = 0;
  let moved = 0;
  let dragged = false;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    canvas.setPointerCapture(event.pointerId);
    held = true;
    speed = 0;
    goal = undefined;
    telling = true;
    from = event.clientX;
    moved = event.timeStamp;
    dragged = false;
    wake();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!held) return;
    const by = (from - event.clientX) / STOP; // pulling to the left brings more
    const time = Math.max(1, event.timeStamp - moved) / 1000;
    from = event.clientX;
    moved = event.timeStamp;
    dragged ||= by !== 0;
    speed += (Math.min(FASTEST, Math.max(-FASTEST, by / time)) - speed) * Math.min(1, time * 40);
    turn(by);
  });
  const letGo = (event: PointerEvent) => {
    if (!held) return;
    held = false;
    if (still || event.timeStamp - moved > 80) speed = 0;
    if (dragged) wake();
    else go(place, false); // only touched: it stays where it was
  };
  canvas.addEventListener('pointerup', letGo);
  canvas.addEventListener('pointercancel', letGo);

  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const along = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : -event.deltaY;
      const pixels = event.deltaMode ? along * 16 : along;
      goal = undefined;
      speed = 0;
      telling = true;
      scrolled = performance.now();
      turn(Math.min(3, Math.max(-3, pixels / 50)));
      wake();
    },
    { passive: false },
  );
  canvas.addEventListener('keydown', (event) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5, Home: -LAST, End: LAST }[event.key];
    if (!by) return;
    event.preventDefault();
    const now = goal ?? place;
    // From an amount between two stops, one step goes to the next stop.
    go(by > 0 ? Math.floor(now + 1e-6) + by : Math.ceil(now - 1e-6) + by, true);
  });
  new ResizeObserver(draw).observe(canvas);

  return {
    turnTo: (to) => go(to, false),
    roll() {
      if (still) return;
      slack = 9;
      wake();
    },
  };
}
