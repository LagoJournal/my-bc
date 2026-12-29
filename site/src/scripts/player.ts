/** The player for Agustín's sets: a strip in the corner, a sleeve, and full screen. The clock is its time bar. */
import { watchCorner } from './corner';
import type { Portrait } from './mii';
import { lightAt, LYING_BACK, numbersIn, SLEEVE } from './night';
import { connect } from './soundcloud';
import { canSetVolume, loudness, mountVolume, powerOf } from './volume';

type Size = 'folded' | 'sleeve' | 'full';
const MINUTE = 60_000;

export function mount(player: HTMLElement) {
  const find = <T extends HTMLElement>(selector: string) => player.querySelector<T>(selector)!;
  const strip = find<HTMLButtonElement>('.strip');
  const picture = find('.picture');
  const grow = find<HTMLButtonElement>('.grow');
  const less = find<HTMLButtonElement>('.less');
  const clock = find('.clock');
  const toggle = find<HTMLButtonElement>('.toggle');
  const next = find<HTMLButtonElement>('.next');
  const credit = find<HTMLAnchorElement>('.credit');
  const note = find('.trouble');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let size: Size = 'folded';
  let over = player.classList.contains('away'); // over a picture that wants its corner free
  let playing = false;
  let time = 0;
  let duration = 0;
  let index = 0;
  let portrait: Portrait | undefined;
  let widget: Awaited<ReturnType<typeof connect>> | undefined;

  const place = () => player.classList.toggle('away', over && size === 'folded' && !playing);
  watchCorner((away) => {
    over = away;
    place();
  });

  const two = (n: number) => String(n).padStart(2, '0');
  const written = (milliseconds: number) => {
    const seconds = Math.floor(milliseconds / 1000);
    return [`${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}`, `:${two(seconds % 60)}`] as const;
  };

  // The clock shows the volume while someone changes it, and the lamp is as strong as the music is loud.
  let asVolume = false;
  const face = () => {
    const [big, small] = asVolume ? [String(volume.level()), ''] : written(time);
    clock.querySelector('strong')!.textContent = big;
    clock.querySelector('span')!.textContent = small;
  };
  const shine = () => {
    const power = powerOf(volume.level());
    portrait?.light({ ...lightAt(duration ? time / duration : 0), power });
    picture.style.setProperty('--power', String(Math.min(1, power)));
  };
  const volume = mountVolume(find('.volume'), {
    onLevel(level) {
      widget?.setVolume(loudness(level));
      face();
      shine();
    },
    onShow(now) {
      asVolume = now;
      face();
    },
  });
  // On an iPhone or iPad only the buttons on its side change the volume, so the control stays away.
  void canSetVolume().then((can) => player.classList.toggle('has-volume', can));

  /** The time, on the clock and in the light. */
  let shown = -1;
  const show = (milliseconds: number) => {
    time = Math.min(duration || Infinity, Math.max(0, milliseconds));
    const second = Math.floor(time / 1000);
    if (second === shown) return;
    shown = second;
    const [big, small] = written(time);
    face();
    clock.setAttribute('aria-valuenow', String(second));
    clock.setAttribute('aria-valuetext', big + small);
    const heard = duration ? time / duration : 0;
    shine();
    numbersIn(lightAt(heard)).forEach((ink, i) => clock.style.setProperty(`--ink-${i}`, ink));
    clock.style.setProperty('--lamp-at', String(heard));
  };

  let drawing: Promise<void> | undefined;
  const draw = () =>
    (drawing ??= import('./mii')
      .then(({ start }) => start(picture, { shot: size === 'full' ? LYING_BACK : SLEEVE, light: lightAt(duration ? time / duration : 0), headphones: true, still }))
      .then((ready) => {
        portrait = ready;
        portrait.nod(playing ? 1 : 0);
        portrait.take(size === 'full' ? LYING_BACK : SLEEVE);
        shown = -1;
        show(time);
      })
      .catch((error) => console.warn('The player works without the live picture:', error)));

  const resize = (to: Size, focus?: HTMLElement) => {
    size = to;
    player.classList.toggle('folded', to === 'folded');
    player.classList.toggle('full', to === 'full');
    document.documentElement.classList.toggle('player-is-full', to === 'full');
    strip.setAttribute('aria-expanded', String(to !== 'folded'));
    less.setAttribute('aria-label', to === 'full' ? 'Back to the corner' : 'Fold the player');
    // Full screen covers the page, so the keyboard stays in the player.
    [...document.body.children].forEach((part) => part !== player && part.toggleAttribute('inert', to === 'full'));
    place();
    if (to !== 'folded') {
      if (innerWidth < 960) document.querySelector<HTMLElement>('.jar.open .close')?.click();
      portrait?.take(to === 'full' ? LYING_BACK : SLEEVE);
      void draw();
    }
    focus?.focus({ preventScroll: true });
  };

  const tell = (text = '') => (note.textContent = text);
  const label = (text: string) => (toggle.textContent = text);
  /** While a set loads, the cursor's disc spins. */
  const setBusy = (now: boolean) => player.setAttribute('aria-busy', String(now));

  // The music.
  let connecting = false;
  let silent = 0;
  const play = () => {
    widget!.setVolume(loudness(volume.level()));
    widget!.play();
    // Some browsers only let sound start from a press inside SoundCloud's own player, so then it shows up.
    clearTimeout(silent);
    silent = window.setTimeout(() => {
      if (playing) return;
      player.classList.add('needs-press');
      setBusy(false);
      label('Play');
      tell("Your browser wants you to press play on SoundCloud's player, once.");
    }, 6000);
  };
  const setPlaying = (now: boolean) => {
    playing = now;
    player.classList.toggle('playing', now);
    label(now ? 'Pause' : 'Play');
    portrait?.nod(now ? 1 : 0);
    place();
    if (!now) return;
    setBusy(false);
    clearTimeout(silent);
    player.classList.remove('needs-press');
    tell();
  };
  const begin = async () => {
    if (connecting) return;
    connecting = true;
    label('Loading');
    setBusy(true);
    tell();
    try {
      widget = await connect(find('.soundcloud'), player.dataset.playlist!, {
        onSound(sound, at, count) {
          index = at;
          duration = sound.duration;
          clock.setAttribute('aria-valuemax', String(Math.floor(duration / 1000)));
          find('.total').textContent = written(duration).join('');
          // The last part of the title is bold: "series - this set".
          const cut = sound.title.lastIndexOf(' - ');
          player.querySelectorAll('.set').forEach((title) => {
            title.querySelector('span')!.textContent = cut < 0 ? '' : sound.title.slice(0, cut);
            title.querySelector('strong')!.textContent = cut < 0 ? sound.title : sound.title.slice(cut + 3);
          });
          credit.textContent = `${sound.user.username} on SoundCloud`;
          credit.href = sound.permalink_url.split('?')[0]!;
          next.hidden = at >= count - 1;
          shown = -1;
          show(time);
        },
        onTime: (now) => {
          if (!playing) setPlaying(true);
          if (!held) show(now);
        },
        onPlay: setPlaying,
        onEnd() {
          setPlaying(false);
          if (next.hidden) show(0);
        },
      });
      play();
    } catch (error) {
      console.warn('The set did not load:', error);
      connecting = false;
      label('Try again');
      setBusy(false);
      tell("SoundCloud isn't answering. The link below opens the set there.");
    }
  };

  const seek = (to: number) => {
    if (!widget || !duration) return;
    shown = -1;
    show(Math.min(duration - 1000, to));
    widget.seekTo(time);
  };

  // The clock is dragged like a dial: the width of the picture is the whole set.
  let held = false;
  let from = 0;
  let began = 0;
  clock.addEventListener('pointerdown', (event) => {
    if (event.button || !duration) return;
    clock.setPointerCapture(event.pointerId);
    held = true;
    from = event.clientX;
    began = time;
  });
  clock.addEventListener('pointermove', (event) => {
    if (held) show(Math.min(duration - 1000, began + ((event.clientX - from) / player.clientWidth) * duration));
  });
  clock.addEventListener('pointerup', (event) => {
    if (!held) return;
    held = false;
    if (event.clientX !== from) seek(time);
  });
  clock.addEventListener('pointercancel', () => {
    held = false;
  });
  clock.addEventListener('keydown', (event) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10, Home: -Infinity }[event.key];
    if (!by) return;
    event.preventDefault();
    seek(by === -Infinity ? 0 : time + by * MINUTE);
  });

  strip.addEventListener('click', () => {
    resize('sleeve', toggle);
    if (!widget) void begin();
  });
  // Its channel in the gallery opens it at full size.
  document.addEventListener('player:open', () => {
    resize('full', less);
    if (!widget) void begin();
    else if (!playing) play();
  });
  grow.addEventListener('click', () => resize('full', less));
  const shrink = () => (size === 'full' ? resize('sleeve', grow) : resize('folded', strip));
  less.addEventListener('click', shrink);
  addEventListener('keydown', ({ key }) => {
    if (key === 'Escape' && size !== 'folded' && (size === 'full' || player.contains(document.activeElement))) shrink();
  });
  toggle.addEventListener('click', () => {
    if (!widget) return void begin();
    if (playing) widget.pause();
    else play();
  });
  find('.back').addEventListener('click', () => seek(time - MINUTE));
  find('.ahead').addEventListener('click', () => seek(time + MINUTE));
  next.addEventListener('click', () => {
    show(0);
    widget?.skip(index + 1);
  });
  document.querySelector('.jar .hit')?.addEventListener('click', () => {
    if (innerWidth < 960 && size === 'sleeve') resize('folded');
  });
  show(0);
}
