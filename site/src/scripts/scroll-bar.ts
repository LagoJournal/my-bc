/** Moves the sheet with the page, and the page with the sheet. It stays when the page changes, like the player. */
const SHORTEST = 56; // pixels
const STEP = 40; // pixels for one press of an arrow, as in Chrome
const WAIT = 350; // milliseconds held before it repeats
const PACE = 0.9; // pixels per millisecond while it repeats

export function mount(bar: HTMLElement) {
  const track = bar.querySelector<HTMLElement>('.track')!;
  const thumb = bar.querySelector<HTMLElement>('.thumb')!;
  const page = document.documentElement;
  let room = 0; // how far the sheet can slide
  let most = 0; // how far the page can scroll

  const go = (top: number) => scrollTo({ top, behavior: 'instant' });
  const place = () => {
    thumb.style.transform = `translateY(${most ? (Math.min(Math.max(scrollY, 0), most) / most) * room : 0}px)`;
  };
  const measure = () => {
    most = page.scrollHeight - page.clientHeight;
    bar.hidden = most < 1;
    const { clientHeight } = track;
    const size = Math.max(SHORTEST, (clientHeight * page.clientHeight) / page.scrollHeight);
    room = Math.max(0, clientHeight - size);
    thumb.style.height = `${size}px`;
    place();
  };

  /** Runs `move` once, then on every frame while the button is held. */
  const hold = (part: HTMLElement, move: (event: PointerEvent, pixels: number) => void) =>
    part.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || event.target !== part) return;
      event.preventDefault();
      part.setPointerCapture(event.pointerId);
      move(event, 0);
      const start = event.timeStamp + WAIT;
      let last = start;
      const again = (now: number) => {
        if (now > start) move(event, (now - last) * PACE);
        last = Math.max(now, start);
        frame = requestAnimationFrame(again);
      };
      let frame = requestAnimationFrame(again);
      part.addEventListener('lostpointercapture', () => cancelAnimationFrame(frame), { once: true });
    });

  hold(bar.querySelector('.up')!, (_, pixels) => go(scrollY - (pixels || STEP)));
  hold(bar.querySelector('.down')!, (_, pixels) => go(scrollY + (pixels || STEP)));
  // Beside the sheet: one window at a time, until the sheet reaches the pointer.
  hold(track, ({ clientY }, pixels) => {
    const { top, bottom } = thumb.getBoundingClientRect();
    const way = clientY < top ? -1 : clientY > bottom ? 1 : 0;
    if (way) go(scrollY + way * (pixels ? pixels * 4 : innerHeight * 0.875));
  });

  thumb.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    thumb.setPointerCapture(event.pointerId);
    const from = { pointer: event.clientY, page: scrollY };
    const drag = ({ clientY }: PointerEvent) => go(from.page + ((clientY - from.pointer) / (room || 1)) * most);
    thumb.addEventListener('pointermove', drag);
    thumb.addEventListener('lostpointercapture', () => thumb.removeEventListener('pointermove', drag), { once: true });
  });

  addEventListener('scroll', place, { passive: true });
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.body);
  measure();
}
