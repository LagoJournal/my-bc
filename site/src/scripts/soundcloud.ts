/** SoundCloud's own player, out of sight. It plays the music and we draw everything else. */
export interface Sound {
  title: string;
  duration: number; // milliseconds
  permalink_url: string;
  user: { username: string };
}

interface Widget {
  bind(event: string, listener: (value: { currentPosition: number }) => void): void;
  play(): void;
  pause(): void;
  seekTo(milliseconds: number): void;
  skip(index: number): void;
  /** From 0 to 100. */
  setVolume(volume: number): void;
  getSounds(tell: (sounds: Partial<Sound>[]) => void): void;
  getCurrentSound(tell: (sound: Sound | null) => void): void;
  getCurrentSoundIndex(tell: (index: number) => void): void;
}

declare global {
  interface Window {
    SC?: { Widget: ((frame: HTMLIFrameElement) => Widget) & { Events: Record<string, string> } };
  }
}

const PLAYER = 'https://w.soundcloud.com/player/';

function loadApi() {
  if (window.SC?.Widget) return Promise.resolve();
  return new Promise<void>((done, fail) => {
    const script = document.createElement('script');
    script.src = `${PLAYER}api.js`;
    script.onload = () => done();
    script.onerror = () => fail(new Error("SoundCloud's player didn't load"));
    document.head.append(script);
  });
}

export interface Listener {
  onSound(sound: Sound, index: number, count: number): void;
  onTime(milliseconds: number): void;
  onPlay(playing: boolean): void;
  onEnd(): void;
}

export async function connect(holder: HTMLElement, playlist: string, listener: Listener): Promise<Widget> {
  const frame = document.createElement('iframe');
  frame.title = "SoundCloud's player";
  frame.allow = 'autoplay; encrypted-media';
  frame.src = `${PLAYER}?${new URLSearchParams({ url: playlist, auto_play: 'false', show_artwork: 'false', visual: 'false' })}`;
  holder.replaceChildren(frame);

  await loadApi();
  const { Widget } = window.SC!;
  const { Events } = Widget;
  const widget = Widget(frame);
  await new Promise<void>((done, fail) => {
    const late = setTimeout(() => fail(new Error("SoundCloud didn't answer")), 20_000);
    widget.bind(Events.READY!, () => {
      clearTimeout(late);
      done();
    });
  });

  let count = 1;
  const read = () =>
    new Promise<void>((done) =>
      widget.getCurrentSound((sound) =>
        widget.getCurrentSoundIndex((index) => {
          if (sound) listener.onSound(sound, index, count);
          done();
        }),
      ),
    );
  await new Promise<void>((done) => widget.getSounds((sounds) => ((count = sounds.length), done())));
  await read();

  widget.bind(Events.PLAY!, () => {
    listener.onPlay(true);
    void read();
  });
  widget.bind(Events.PAUSE!, () => listener.onPlay(false));
  widget.bind(Events.FINISH!, () => listener.onEnd());
  widget.bind(Events.PLAY_PROGRESS!, ({ currentPosition }) => listener.onTime(currentPosition));
  return widget;
}
