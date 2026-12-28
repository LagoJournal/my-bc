/** The gallery: a wall of channels, and the prints behind them. */
import type { visit } from './visitor';

export function mount(gallery: HTMLElement) {
  const room = gallery.querySelector<HTMLElement>('.room')!;
  const hall = gallery.querySelector<HTMLElement>('.hall')!;
  const prints = [...hall.querySelectorAll<HTMLButtonElement>('.print')];
  const channels = [...gallery.querySelectorAll<HTMLButtonElement>('.channel[data-print]')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let mii: Awaited<ReturnType<typeof visit>> | undefined;
  let gone = false;
  let isOpen = false;
  import('./visitor')
    .then(({ visit }) => visit(gallery.querySelector('.visitor')!, still))
    .then((ready) => {
      if (gone) return ready.stop();
      mii = ready;
      if (isOpen) mii.goTo('print');
    })
    .catch((error) => console.warn('The gallery works without the Mii:', error));

  /** He looks at whatever the reader points at. */
  const lookAt = (thing: Element) => {
    const { left, top, width, height } = thing.getBoundingClientRect();
    mii?.look(((left + width / 2) / innerWidth) * 2 - 1, 1 - ((top + height / 2) / innerHeight) * 2);
  };
  gallery.querySelectorAll('.channel').forEach((channel) => {
    channel.addEventListener('pointerenter', () => lookAt(channel));
    channel.addEventListener('focus', () => lookAt(channel));
  });

  let current = 0;
  const show = (index: number, smooth: boolean) => {
    current = Math.max(0, Math.min(prints.length - 1, index));
    prints[current]!.scrollIntoView({ behavior: smooth && !still ? 'smooth' : 'instant', inline: 'center', block: 'nearest' });
  };
  // The one nearest to the middle is the one he stands at.
  const middle = new IntersectionObserver(
    (entries) =>
      entries.forEach(({ target, isIntersecting }) => {
        target.classList.toggle('is-here', isIntersecting);
        if (isIntersecting) current = prints.indexOf(target as HTMLButtonElement);
      }),
    { root: hall, rootMargin: '0px -49% 0px -49%' },
  );
  prints.forEach((print) => middle.observe(print));

  /** The channel grows into its print, where the browser can do it. */
  const change = (from: Element, to: Element, act: () => void) => {
    if (still || !document.startViewTransition) return act();
    const [a, b] = [from.querySelector('img')!, to.querySelector('img')!];
    a.style.viewTransitionName = 'photo';
    document
      .startViewTransition(() => {
        a.style.viewTransitionName = '';
        act();
        b.style.viewTransitionName = 'photo';
      })
      .finished.finally(() => (b.style.viewTransitionName = ''));
  };
  const wall = gallery.querySelector<HTMLElement>('.channels')!;
  const setOpen = (now: boolean) => {
    isOpen = now;
    room.hidden = !now;
    document.documentElement.classList.toggle('room-is-open', now);
    // The print covers the page, so the keyboard stays with it. The music can still be reached.
    [wall, ...document.querySelectorAll('.nav, .foot')].forEach((part) => part.toggleAttribute('inert', now));
  };
  const open = (index: number) =>
    change(channels[index]!, prints[index]!, () => {
      setOpen(true);
      show(index, false);
      prints[index]!.focus({ preventScroll: true });
      mii?.goTo('print');
      mii?.look(0.2, 0.1);
    });
  const close = () =>
    change(prints[current]!, channels[current]!, () => {
      setOpen(false);
      mii?.goTo('wall');
      channels[current]!.focus({ preventScroll: true });
    });

  channels.forEach((channel, index) => channel.addEventListener('click', () => open(index)));
  // A print at the side comes closer. Anything else goes back to the wall.
  prints.forEach((print, index) =>
    print.addEventListener('click', (event) => {
      event.stopPropagation();
      if (index === current) close();
      else show(index, true);
    }),
  );
  hall.addEventListener('click', close);
  gallery.querySelector('.leave')!.addEventListener('click', close);
  const quiet = new AbortController();
  document.addEventListener(
    'keydown',
    (event) => {
      if (!isOpen || (event.target as Element).closest?.('.player')) return;
      if (event.key === 'Escape') return close();
      const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!by) return;
      event.preventDefault();
      show(current + by, true);
      prints[current]!.focus({ preventScroll: true });
    },
    { signal: quiet.signal },
  );
  gallery.querySelector('.channel-music')?.addEventListener('click', () => document.dispatchEvent(new Event('player:open')));

  return () => {
    gone = true;
    quiet.abort();
    document.documentElement.classList.remove('room-is-open');
    middle.disconnect();
    mii?.stop();
  };
}
