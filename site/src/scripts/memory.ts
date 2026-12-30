/** The picture beside the agent's memory. The glow comes from screen.ts. */
import { amber, cyan, dot, play, square } from './drawing';
import { tube } from './screen';

/**
 * Nine memory banks. Each keeps the hash of something the contract recorded, one square for each bit. They
 * switch on line by line, stay, and switch off, and the one being read is amber.
 */
function banksOn(pen: CanvasRenderingContext2D, width: number, height: number, recorded: string[]): (time: number) => void {
  const side = 3;
  const bits = 8;
  const apart = 2.4; // between banks, in squares
  const step = (Math.min(width, height) * 0.84) / (side * bits + (side - 1) * apart);
  const size = step * (side * bits + (side - 1) * apart);
  const left = width / 2 - size / 2;
  const top = height / 2 - size / 2;
  const banks = Array.from({ length: side * side }, (_, b) => {
    const hash = recorded[b % recorded.length]!.slice(2);
    return Array.from({ length: bits * bits }, (_, i) => (parseInt(hash[Math.floor(i / 4)]!, 16) >> (3 - (i % 4))) & 1);
  });
  const each = 1.3;
  // The order they are read in, so that neighbours don't follow each other.
  const order = [4, 0, 7, 2, 3, 8, 1, 6, 5];
  const stays = 5; // how many banks are on at the same time
  return (time) => {
    const now = time / each;
    banks.forEach((bank, b) => {
      const since = (now - order.indexOf(b) + order.length * 4) % order.length;
      const x = left + (b % side) * (bits + apart) * step;
      const y = top + Math.floor(b / side) * (bits + apart) * step;
      const reading = since < 1;
      for (let i = 0; i < bits * bits; i++) {
        const row = Math.floor(i / bits);
        const on = since * 1.6 > row / bits && since < stays + row * 0.04;
        const edge = reading && Math.abs(since * 1.6 - row / bits) < 0.09;
        const [px, py] = [x + ((i % bits) + 0.5) * step, y + (row + 0.5) * step];
        if (!on) dot(pen, px, py, step * 0.075, cyan(0.42));
        else if (edge) square(pen, px, py, step * 0.32, amber(1));
        else if (bank[i]) square(pen, px, py, step * 0.32, reading ? amber(0.9) : cyan(0.85 - since * 0.09));
        else dot(pen, px, py, step * 0.1, reading ? amber(0.5) : cyan(0.55));
      }
    });
  };
}

class MemoryBanks extends HTMLElement {
  #stop?: () => void;

  connectedCallback() {
    const recorded = JSON.parse(this.dataset.recorded!) as string[];
    const canvas = this.querySelector('canvas')!;
    const scene = document.createElement('canvas');
    const pen = scene.getContext('2d')!;
    const scale = Math.min(devicePixelRatio, 2);
    const screen = tube(canvas, scene, scale, 0.4);
    const plain = screen ? undefined : canvas.getContext('2d');
    let draw: ((time: number) => void) | undefined;

    const stop = play(this, {
      still: 7.2,
      sized(width, height) {
        canvas.width = scene.width = width * scale;
        canvas.height = scene.height = height * scale;
        pen.setTransform(scale, 0, 0, scale, 0, 0);
        screen?.resize();
        draw = banksOn(pen, width, height, recorded);
      },
      paint(time) {
        pen.clearRect(0, 0, scene.width, scene.height);
        draw?.(time);
        if (screen) return screen.show(time);
        plain?.clearRect(0, 0, canvas.width, canvas.height);
        plain?.drawImage(scene, 0, 0);
      },
    });
    this.#stop = () => {
      stop();
      screen?.drop();
    };
  }

  disconnectedCallback() {
    this.#stop?.();
  }
}

if (!customElements.get('memory-banks')) customElements.define('memory-banks', MemoryBanks);
