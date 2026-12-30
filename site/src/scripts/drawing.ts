/** What the moving pictures of the agent share: two colours, dots, squares, and a clock. */
export const clamp = (n: number) => Math.min(1, Math.max(0, n));
export const cyan = (light: number) => `rgba(120,222,235,${clamp(light)})`;
export const amber = (light: number) => `rgba(255,176,32,${clamp(light)})`;

export function dot(pen: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  pen.beginPath();
  pen.arc(x, y, radius, 0, Math.PI * 2);
  pen.fillStyle = color;
  pen.fill();
}
export function square(pen: CanvasRenderingContext2D, x: number, y: number, half: number, color: string) {
  pen.fillStyle = color;
  pen.fillRect(x - half, y - half, half * 2, half * 2);
}

interface Picture {
  /** The moment to show where nothing should move. */
  still: number;
  sized(width: number, height: number): void;
  paint(time: number): void;
}

/** Paints a picture 30 times a second, only while it can be seen. Returns how to stop it. */
export function play(host: HTMLElement, { still, sized, paint }: Picture): () => void {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let clock = still;
  let before = 0;
  let frame = 0;
  let ready = false;
  const size = new ResizeObserver(() => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    sized(width, height);
    ready = true;
    paint(clock);
  });
  size.observe(host);
  const move = (now: number) => {
    frame = requestAnimationFrame(move);
    if (!ready || now - before < 30) return;
    clock += Math.min(0.1, (now - before) / 1000);
    before = now;
    paint(clock);
  };
  const seen = new IntersectionObserver((entries) => {
    cancelAnimationFrame(frame);
    if (calm || !entries.at(-1)!.isIntersecting) return;
    before = performance.now();
    frame = requestAnimationFrame(move);
  });
  seen.observe(host);
  return () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    seen.disconnect();
  };
}
