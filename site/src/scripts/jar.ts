/** The fund me jar: opens and closes it, and turns the tips on the chain into stickers. */
import type { JarMii, Mood } from './jar-mii';
import { makeSticker } from './stickers';
import { readTips, type Tip } from './tips';

const CHECK_EVERY = 12_000; // milliseconds, one Sepolia block
const MOST = 24;

export function mount(jar: HTMLElement) {
  const find = <T extends HTMLElement>(selector: string) => jar.querySelector<T>(selector)!;
  const hit = find<HTMLButtonElement>('.hit');
  const stickers = find('.stickers');
  const say = find('.say');
  const count = find('.count');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (time: number) => new Promise((done) => setTimeout(done, still ? 0 : time));

  // He loads once the page has settled, or as soon as someone goes for the jar.
  let mii: JarMii | undefined;
  let mood: Mood = 'gone';
  let loading: Promise<void> | undefined;
  const load = () =>
    (loading ??= import('./jar-mii')
      .then(({ start }) => start(find<HTMLCanvasElement>('.jar-mii.behind'), find<HTMLCanvasElement>('.jar-mii.front'), still))
      .then((ready) => {
        mii = ready;
        mii.be(mood);
      })
      .catch((error) => console.warn('The jar works without the Mii:', error)));
  const be = (to: Mood) => {
    mood = to;
    mii?.be(to);
  };

  const isOpen = () => jar.classList.contains('open');
  let greeted = false;
  let timer = 0;
  const open = async () => {
    if (isOpen()) return;
    jar.classList.add('open');
    hit.setAttribute('aria-expanded', 'true');
    be('hold');
    void refresh();
    timer = window.setInterval(() => document.hidden || refresh(), CHECK_EVERY);
    await load();
    if (greeted || !isOpen()) return;
    greeted = true;
    mii?.do('hello');
  };
  const close = () => {
    if (!isOpen()) return;
    jar.classList.remove('open');
    hit.setAttribute('aria-expanded', 'false');
    clearInterval(timer);
    hush();
    be('gone');
    hit.focus({ preventScroll: true });
  };

  hit.addEventListener('click', open);
  hit.addEventListener('pointerenter', ({ pointerType }) => {
    void load();
    if (pointerType === 'mouse' && !isOpen()) be('peeking');
  });
  hit.addEventListener('pointerleave', () => isOpen() || be('gone'));
  find('.close').addEventListener('click', close);
  addEventListener('keydown', ({ key }) => key === 'Escape' && close());
  addEventListener(
    'pointermove',
    ({ clientX, clientY }) => {
      if (mood !== 'hold') return;
      const { left, width, top } = stickers.getBoundingClientRect();
      mii?.follow((clientX - left - width / 2) / 500, (clientY - top + 60) / 400);
    },
    { passive: true },
  );

  const amounts = [...jar.querySelectorAll<HTMLButtonElement>('.amounts button')];
  const choose = (chosen: HTMLButtonElement) =>
    amounts.forEach((button) => button.setAttribute('aria-pressed', String(button === chosen)));
  amounts.forEach((button) => button.addEventListener('click', () => choose(button)));

  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const tell = (sticker: HTMLElement, tip: Tip) => {
    say.querySelector('span')!.textContent = tip.message || 'No message';
    say.querySelector('small')!.textContent = [`${tip.eth} ETH`, tip.date && day.format(tip.date)].filter(Boolean).join(', ');
    say.style.left = `${Math.min(6, Math.max(-6, sticker.offsetLeft - 60))}px`;
    say.style.bottom = `${stickers.offsetHeight - sticker.offsetTop + 6}px`;
    say.classList.add('on');
  };
  const hush = () => say.classList.remove('on');

  const known = new Set<string>();
  let busy = false;
  const add = (tip: Tip) => {
    const sticker = makeSticker(tip, known.size);
    known.add(tip.id);
    count.textContent = known.size === 1 ? '1 sticker' : `${known.size} stickers`;
    const read = () => {
      if (busy) return;
      tell(sticker, tip);
      be('look');
      mii?.follow((sticker.offsetLeft - 72) / 60, 0);
    };
    const leave = () => {
      if (busy || !isOpen()) return;
      hush();
      be('hold');
    };
    sticker.addEventListener('pointerenter', read);
    sticker.addEventListener('focus', read);
    sticker.addEventListener('pointerleave', leave);
    sticker.addEventListener('blur', leave);
    stickers.append(sticker);
    if (stickers.children.length > MOST) stickers.firstElementChild!.remove();
    return sticker;
  };

  /** A tip that arrives while the jar is open: he watches the sticker land, then celebrates. */
  const land = async (tip: Tip) => {
    busy = true;
    be('look');
    await wait(350);
    const sticker = add(tip);
    sticker.classList.add('landing');
    await wait(560);
    if (isOpen()) {
      tell(sticker, tip);
      be('hold');
      mii?.do('cheer');
      await wait(2700);
      hush();
    }
    sticker.classList.remove('landing');
    busy = false;
  };

  let first = true;
  let reading = false;
  async function refresh() {
    if (reading) return;
    reading = true;
    try {
      const news = (await readTips()).filter(({ id }) => !known.has(id));
      for (const tip of news) {
        if (first || !isOpen()) add(tip);
        else await land(tip);
      }
      first = false;
      if (!known.size) count.textContent = 'No stickers yet';
    } catch (error) {
      console.warn("Couldn't read the jar:", error);
      if (first) count.textContent = "Can't read the jar right now";
    } finally {
      reading = false;
    }
  }

  const settle = () => {
    void refresh();
    setTimeout(load, 1500);
  };
  if (document.readyState === 'complete') settle();
  else addEventListener('load', settle, { once: true });

  return { be, refresh, mii: () => mii };
}
