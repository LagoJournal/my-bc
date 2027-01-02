/** An element that holds a canvas and plays one graph from a list, named in its data-name. */
import { play } from './drawing';

/** Gets ready for a size, and returns how to paint a moment. */
export type Graph = (pen: CanvasRenderingContext2D, width: number, height: number) => (time: number) => void;

/** `still` is the moment to show where nothing should move. */
export function define(tag: string, graphs: Record<string, Graph>, still: number) {
  if (customElements.get(tag)) return;
  customElements.define(
    tag,
    class extends HTMLElement {
      #stop?: () => void;

      connectedCallback() {
        const canvas = this.querySelector('canvas')!;
        const pen = canvas.getContext('2d')!;
        const scale = Math.min(devicePixelRatio, 2);
        let draw: ReturnType<Graph> | undefined;
        this.#stop = play(this, {
          still,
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
      }

      disconnectedCallback() {
        this.#stop?.();
      }
    },
  );
}
