/** The volume: a word that is dragged like the clock. A press on it silences the music and brings it back. */
const START = 80;
const KEPT = 'volume';
/** How far a drag goes, in pixels, from silence to the loudest. */
const REACH = 200;

const inside = (level: number) => Math.min(100, Math.max(0, Math.round(level)));

/** Ears hear steps, not amounts, so half way sounds half as loud. */
export const loudness = (level: number) => 100 * (level / 100) ** 2;

/** How strong the lamp is. At the starting volume the picture is as it was taken, and silence keeps a little light. */
export const powerOf = (level: number) => 0.15 + (0.85 * level) / START;

/** A page can't change the volume on an iPhone or iPad. It takes the new value and soon goes back to 1. */
export async function canSetVolume() {
  const sound = document.createElement('audio');
  sound.volume = 0.5;
  await new Promise((done) => setTimeout(done));
  return sound.volume === 0.5;
}

function kept() {
  try {
    const saved = localStorage.getItem(KEPT);
    const level = saved === null ? NaN : Number(saved);
    return Number.isFinite(level) ? inside(level) : START;
  } catch {
    return START;
  }
}

interface Changes {
  onLevel(level: number): void;
  /** The volume is being changed, so it is worth showing large. */
  onShow(now: boolean): void;
}

export function mountVolume(word: HTMLElement, { onLevel, onShow }: Changes) {
  let level = kept();
  let before = level || START; // where a second press goes back to
  let hiding = 0;

  const write = () => {
    word.querySelector('strong')!.textContent = String(level);
    word.setAttribute('aria-valuenow', String(level));
  };
  const set = (to: number) => {
    const next = inside(to);
    if (next === level) return;
    level = next;
    write();
    onLevel(level);
  };
  const keep = () => {
    if (level) before = level;
    try {
      localStorage.setItem(KEPT, String(level));
    } catch {
      // It still works, only for this visit.
    }
  };
  const show = () => {
    clearTimeout(hiding);
    onShow(true);
  };
  const hideSoon = () => {
    clearTimeout(hiding);
    hiding = window.setTimeout(() => onShow(false), 900);
  };
  /** One change that isn't a drag. */
  const change = (to: number) => {
    show();
    set(to);
    keep();
    hideSoon();
  };

  let from: { x: number; y: number; level: number } | undefined;
  let moved = false;
  word.addEventListener('pointerdown', (event) => {
    if (event.button || from) return;
    word.setPointerCapture(event.pointerId);
    from = { x: event.clientX, y: event.clientY, level };
    moved = false;
    show();
  });
  word.addEventListener('pointermove', (event) => {
    if (!from) return;
    const far = event.clientX - from.x - (event.clientY - from.y);
    if (!moved && Math.abs(far) < 4) return;
    moved = true;
    set(from.level + (far / REACH) * 100);
  });
  const release = (event: PointerEvent) => {
    if (!from) return;
    from = undefined;
    if (!moved && event.type === 'pointerup') set(level ? 0 : before);
    keep();
    hideSoon();
  };
  word.addEventListener('pointerup', release);
  word.addEventListener('pointercancel', release);

  word.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (event.deltaY) change(level - Math.sign(event.deltaY) * 2);
  }, { passive: false });
  word.addEventListener('keydown', (event) => {
    const to = {
      ArrowRight: level + 5, ArrowUp: level + 5, ArrowLeft: level - 5, ArrowDown: level - 5,
      PageUp: level + 20, PageDown: level - 20, Home: 0, End: 100, Enter: level ? 0 : before, ' ': level ? 0 : before,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    change(to);
  });

  write();
  return { level: () => level };
}
