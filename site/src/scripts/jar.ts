/** The fund me jar: opens and closes it, and turns the tips on the chain into stickers. */
import { AMOUNTS } from './amounts';
import { CHAIN } from './chain';
import type { JarMii, Mood } from './jar-mii';
import { makeSticker } from './stickers';
import { readTips, tipIn, type Log, type Tip } from './tips';
import { confirmed, findWallets, hasWallet, sendTip, toWei, wasCancelled, WrongNetwork } from './wallet';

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

  /** What he goes back to: holding the jar, or waiting for a payment. */
  let resting: 'hold' | 'wait' = 'hold';

  const isOpen = () => jar.classList.contains('open');
  let greeted = false;
  let timer = 0;
  const open = async () => {
    if (isOpen()) return;
    jar.classList.add('open');
    hit.setAttribute('aria-expanded', 'true');
    be(resting);
    void refresh();
    timer = window.setInterval(() => document.hidden || refresh(), CHECK_EVERY);
    await load();
    if (greeted || !isOpen()) return;
    greeted = true;
    if (resting === 'hold') mii?.do('hello');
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
      be(resting);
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
    if (known.has(tip.id)) return;
    busy = true;
    be('look');
    await wait(350);
    const sticker = add(tip);
    sticker.classList.add('landing');
    await wait(560);
    if (isOpen()) {
      tell(sticker, tip);
      resting = 'hold';
      be('hold');
      mii?.do('cheer');
      await wait(2700);
      hush();
    }
    sticker.classList.remove('landing');
    busy = false;
  };

  /** One at a time, wherever they come from. */
  let line = Promise.resolve();
  const arrive = (tip: Tip, isNew: boolean) =>
    (line = line.then(async () => {
      if (known.has(tip.id)) return;
      if (isNew && isOpen()) await land(tip);
      else add(tip);
    }));

  let first = true;
  let reading = false;
  async function refresh() {
    if (reading) return;
    reading = true;
    try {
      for (const tip of await readTips()) await arrive(tip, !first);
      first = false;
      if (!known.size) count.textContent = 'No stickers yet';
    } catch (error) {
      console.warn("Couldn't read the jar:", error);
      if (first) count.textContent = "Can't read the jar right now";
    } finally {
      reading = false;
    }
  }

  // The amount: a strip of holes to slide, and a number to type. Each follows the other.
  const eth = find<HTMLInputElement>('.eth');
  const slide = find<HTMLInputElement>('.slide');
  const holes = [...jar.querySelectorAll<SVGCircleElement>('.holes circle')];
  const showAmount = () => {
    const amount = Number(eth.value.replace(',', '.')) || 0;
    const columns = AMOUNTS.filter((step) => Number(step) <= amount).length;
    holes.forEach((hole) => hole.classList.toggle('open-hole', Number(hole.dataset.column) < columns));
    slide.value = String(Math.max(0, columns - 1));
    slide.setAttribute('aria-valuetext', `${eth.value} ETH`);
    // Digits are .556em wide and a point .278em, less the tight letter spacing.
    const width = [...(eth.value || '0')].reduce((sum, sign) => sum + (/\d/.test(sign) ? 0.506 : 0.228), 0);
    eth.style.width = `calc(${width}em + 2px)`;
  };
  slide.addEventListener('input', () => {
    eth.value = AMOUNTS[Number(slide.value)]!;
    showAmount();
  });
  eth.addEventListener('input', () => {
    eth.value = eth.value.replace(/[^\d.,]/g, '');
    showAmount();
  });
  showAmount();

  // The payment. The page asks, the wallet asks the visitor, the chain confirms, and the sticker lands.
  const form = find<HTMLFormElement>('.panel');
  const send = find<HTMLButtonElement>('.send');
  const message = find<HTMLInputElement>('.message');
  const note = find('.fine');
  const STILL = `Test ETH on ${CHAIN.name}, not real money. Your message will be public.`;
  const tellNote = (text: string, link?: { text: string; href: string }) => {
    note.textContent = text;
    if (!link) return;
    const a = document.createElement('a');
    Object.assign(a, { href: link.href, textContent: link.text, target: '_blank', rel: 'noopener' });
    note.append(' ', a);
  };
  const working = (label?: string) => {
    send.disabled = label !== undefined;
    send.firstElementChild!.textContent = label ?? 'Stick it on';
    resting = label ? 'wait' : 'hold';
    if (isOpen() && !busy) be(resting);
  };
  tellNote(STILL);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (send.disabled) return;
    const wei = toWei(eth.value);
    if (!wei) {
      tellNote('Choose an amount above 0.');
      eth.focus();
      return;
    }
    if (!hasWallet()) {
      const phone = matchMedia('(pointer: coarse)').matches;
      tellNote(
        phone ? 'Open this page inside your wallet app.' : 'You need a wallet in this browser.',
        phone
          ? { text: 'Open in MetaMask', href: `https://link.metamask.io/dapp/${location.host}${location.pathname}` }
          : { text: 'Get MetaMask', href: 'https://metamask.io/download' },
      );
      mii?.do('shrug');
      return;
    }
    let transaction: string | undefined;
    try {
      tellNote(STILL);
      working('Confirm in your wallet');
      transaction = await sendTip(wei, message.value.trim());
      const seeIt = { text: 'See it on Etherscan', href: `${CHAIN.explorer}/tx/${transaction}` };
      working('On its way');
      tellNote('Waiting for the network to confirm it.', seeIt);
      const receipt = await confirmed<Log>(transaction);
      if (!receipt) {
        working();
        tellNote("It's taking long. Your sticker lands when it confirms.", seeIt);
        return;
      }
      const tip = Number(receipt.status) === 1 ? tipIn(receipt.logs) : undefined;
      if (!tip) {
        working();
        mii?.do('shrug');
        tellNote("The jar didn't accept it, so your ETH stayed with you.", seeIt);
        return;
      }
      message.value = '';
      send.firstElementChild!.textContent = 'Stuck on the jar';
      tellNote('Thank you!', seeIt);
      await arrive(tip, true);
      working();
    } catch (error) {
      working();
      mii?.do('shrug');
      if (wasCancelled(error)) tellNote('Cancelled. Nothing was sent.');
      else {
        console.warn("The tip wasn't sent:", error);
        tellNote(
          error instanceof WrongNetwork
            ? `Nothing was sent. Switch your wallet to ${CHAIN.name} first.`
            : `Your wallet couldn't send it. Check that it has ${CHAIN.name} ETH.`,
        );
      }
    }
  });

  // It stays away while one of the marked pictures is behind its corner, the lowest part of the window.
  const pictures = document.querySelectorAll('[data-no-jar]');
  const behind = new Set<Element>();
  let started = false;
  const place = () => {
    const away = behind.size > 0;
    jar.classList.toggle('away', away);
    if (away || started) return;
    started = true;
    findWallets();
    void refresh();
    setTimeout(load, 1500);
  };
  const settle = () => {
    if (!pictures.length) place();
    const corner = new IntersectionObserver(
      (entries) => {
        entries.forEach(({ target, isIntersecting }) => (isIntersecting ? behind.add(target) : behind.delete(target)));
        place();
      },
      { rootMargin: '-88% 0px 0px 0px' },
    );
    pictures.forEach((picture) => corner.observe(picture));
  };
  if (document.readyState === 'complete') settle();
  else addEventListener('load', settle, { once: true });
}
