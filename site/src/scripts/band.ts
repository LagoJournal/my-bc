/**
 * What the low bands on the home share: a strip of 1440 by 220 that fills the width, drawn by one shader, then the film
 * over it. It also reads the scroll and the pointer, and knows when the Mii in it is pressed.
 */
import {
  Camera, DataTexture, HalfFloatType, LinearFilter, LinearSRGBColorSpace, Mesh, NoColorSpace, PlaneGeometry,
  RepeatWrapping, ShaderMaterial, Texture, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
} from 'three';

export const WIDE = 1440;
export const TALL = 220;

export const float = (value: number) => value.toFixed(4);
export const between = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));

const VERTEX = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }';

const BLUR = `
varying vec2 at;
uniform sampler2D picture;
uniform vec2 reach;
uniform float cut;
void main() {
  vec4 sum = vec4(0.);
  float all = 0.;
  for (int i = -7; i <= 7; i++) {
    float n = float(i) * .4, w = exp(-.5 * n * n);
    vec4 v = texture2D(picture, at + reach * n);
    if (cut > 0.) v = vec4(v.rgb * smoothstep(cut, cut + .2, dot(v.rgb, vec3(.3, .6, .1))), 1.);
    sum += v * w;
    all += w;
  }
  gl_FragColor = sum / all;
}`;

/** The film: glow around the lights, slight colour fringing, contrast and grain. */
const FILM = `
varying vec2 at;
uniform sampler2D picture, soft, glow, haze, grain;
uniform vec2 size;
uniform vec4 mist;
uniform vec3 lift;
uniform float seed;
vec3 see(vec2 q) {
  vec3 g = texture2D(glow, q).rgb * mist.y + texture2D(haze, q).rgb * mist.z;
  vec3 c = mix(texture2D(picture, q).rgb, texture2D(soft, q).rgb, mist.x);
  return 1. - (1. - min(c, 1.)) * (1. - min(g, 1.));
}
void main() {
  vec2 o = (at - .5) * vec2(.0005, .0014);
  vec3 c = vec3(see(at - o).r, see(at).g, see(at + o).b);
  float m = dot(c, vec3(.4, .5, .1));
  c = mix(c, c * c * (3. - 2. * c), mist.w);
  c += lift * (1. - c);
  float n = texture2D(grain, at * size / 200. + vec2(seed * .37, seed * .71)).r - .5;
  c += n * vec3(.10, .08, .02) * (.45 + sqrt(clamp(m * (1. - m), 0., 1.)));
  gl_FragColor = vec4(c, 1.);
}`;

export const pass = <Name extends string>(fragmentShader: string, values: Record<Name, unknown>) => {
  const uniforms = {} as Record<Name, { value: any }>;
  for (const name in values) uniforms[name] = { value: values[name] };
  const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  return { material, uniforms };
};

export async function picture(url: string, { smooth = true, cutOut = false } = {}): Promise<Texture> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const texture = new Texture(image);
  texture.colorSpace = NoColorSpace;
  texture.premultiplyAlpha = cutOut;
  if (smooth) texture.anisotropy = 4;
  else {
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
  }
  texture.needsUpdate = true;
  return texture;
}

function grain(): DataTexture {
  const side = 256;
  const raw = Float32Array.from({ length: side * side }, () => Math.random() + Math.random() + Math.random() - 1.5);
  const at = (x: number, y: number) => raw[((y + side) % side) * side + ((x + side) % side)] ?? 0;
  const data = new Uint8Array(side * side * 4);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const value = at(x, y) + (at(x + 1, y) + at(x - 1, y) + at(x, y + 1) + at(x, y - 1)) / 2;
      const start = (y * side + x) * 4;
      data.fill(between(128 + value * 62, 0, 255), start, start + 4);
    }
  }
  const texture = new DataTexture(data, side, side);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** What happens around the band, in every frame. */
export interface Now {
  /** Seconds since the start, and since the last frame. */
  time: number;
  seconds: number;
  /** How much was scrolled lately. Negative is up. It fades out. */
  scrolled: number;
  /** Where the band is in the window, from -1 at the top to 1 at the bottom. */
  onScreen: number;
  /** From -1 to 1, over the window's width and the band's height, late and soft. */
  look: { x: number; y: number };
  /** The pointer in the strip, late and soft, and from 0 to 1 if it is over the band. */
  spot: Vector2;
  over: number;
  /** The reader pressed the Mii a moment ago. */
  called: boolean;
  /** Two of the Mii's frames, and how much of the second. First come the ones that breathe, then the ones that turn. */
  frames: { from: number; to: number; share: number };
}

export interface Scene {
  material: ShaderMaterial;
  /** How soft the lens is, how strong the glow close to the lights and far from them, the contrast, and the air over the dark. */
  mist?: { soft: number; near: number; far: number; contrast: number; lift: [number, number, number] };
  /** Part of the strip on show: left, right, top, bottom. */
  view: Vector4;
  /** Narrow screens stay around this place in the strip. */
  middle: number;
  /** The strip can be this much wider than 1440. */
  extra: number;
  breathing: number;
  turning: number;
  /** Middle of the Mii in the strip, half its width, and its top and bottom. */
  mii(): { x: number; half: number; top: number; bottom: number };
  step(now: Now): void;
  /** The width of the drawing, in pixels. */
  resize?(width: number): void;
  /** The reader pressed here, in the strip. */
  press?(x: number, y: number, onMii: boolean): void;
  stop(): void;
}

export type Paint = (material: ShaderMaterial, to: WebGLRenderTarget | null) => void;

/** Runs a band in this element's canvas. Returns how to stop it. */
export async function startBand(band: HTMLElement, make: (paint: Paint) => Promise<Scene>): Promise<() => void> {
  const canvas = band.querySelector('canvas');
  if (!canvas) throw new Error('The band has no canvas');
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.autoClear = false;

  const sheet = new Mesh(new PlaneGeometry(2, 2));
  sheet.frustumCulled = false;
  const flat = new Camera();
  const paint: Paint = (material, to) => {
    sheet.material = material;
    renderer.setRenderTarget(to);
    renderer.render(sheet, flat);
  };
  const scene = await make(paint);

  const target = () => new WebGLRenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType });
  const shot = target(), glowHalf = target(), glow = target(), hazeHalf = target(), haze = target();
  const softHalf = target(), soft = target();
  const targets = [shot, softHalf, soft, glowHalf, glow, hazeHalf, haze];
  const noise = grain();
  const blur = pass(BLUR, { picture: null, reach: new Vector2(), cut: 0 });
  const { mist = { soft: 0, near: 0.4, far: 0.38, contrast: 0.22, lift: [0, 0, 0] } } = scene;
  const film = pass(FILM, {
    picture: shot.texture, soft: soft.texture, mist: new Vector4(mist.soft, mist.near, mist.far, mist.contrast), lift: new Vector3(...mist.lift),
    glow: glow.texture, haze: haze.texture, grain: noise, size: new Vector2(), seed: 0,
  });

  let width = 1;
  let height = 1;
  const { view } = scene;
  const resize = () => {
    width = band.clientWidth;
    height = band.clientHeight;
    if (!width || !height) return;
    const density = Math.min(2, devicePixelRatio || 1);
    renderer.setPixelRatio(density);
    renderer.setSize(width, height, false);
    const parts: [WebGLRenderTarget, number][] = [[shot, 1], [softHalf, 2.5], [soft, 2.5], [glowHalf, 3], [glow, 3], [hazeHalf, 6], [haze, 6]];
    for (const [part, share] of parts) part.setSize(Math.ceil((width * density) / share), Math.ceil((height * density) / share));
    film.uniforms.size.value.set(width, height);

    const shape = width / height;
    const across = Math.min(WIDE + scene.extra, TALL * shape);
    const whole = between((shape - 1.9) / 4.4, 0, 1);
    const left = scene.middle + (WIDE / 2 - scene.middle) * whole - across / 2;
    view.set(left, left + across, TALL - across / shape, TALL);
    scene.resize?.(width * density);
  };

  const pointer = { x: 0, y: 0, over: false };
  let turn = 0, breath = 0;
  const now: Now = {
    time: 0, seconds: 0, scrolled: 0, onScreen: 0, look: { x: 0, y: 0 }, spot: new Vector2(scene.middle, TALL / 2), over: 0,
    called: false, frames: { from: 0, to: 1, share: 0 },
  };
  /** From the window to the strip. */
  const inStrip = (event: MouseEvent) => {
    const box = band.getBoundingClientRect();
    return {
      x: view.x + ((event.clientX - box.left) / box.width) * (view.y - view.x),
      y: view.z + ((event.clientY - box.top) / box.height) * (view.w - view.z),
    };
  };
  const onMii = ({ x, y }: { x: number; y: number }) => {
    const mii = scene.mii();
    const least = (26 / width) * (view.y - view.x);
    return Math.abs(x - mii.x) < Math.max(least, mii.half) && y > mii.top && y < mii.bottom;
  };

  const step = (seconds: number) => {
    now.time += seconds;
    now.seconds = seconds;
    now.scrolled *= Math.exp(-seconds * 1.5);
    const ease = 1 - Math.exp(-seconds * 3);
    now.look.x += (pointer.x - now.look.x) * ease;
    now.look.y += ((pointer.over ? pointer.y : 0) - now.look.y) * ease;
    const box = band.getBoundingClientRect();
    now.onScreen = between(((box.top + box.height / 2) / innerHeight) * 2 - 1, -1, 1);

    if (pointer.over) {
      const follow = 1 - Math.exp(-seconds * 7);
      now.spot.x += (view.x + ((pointer.x + 1) / 2) * (view.y - view.x) - now.spot.x) * follow;
      now.spot.y += (view.z + ((pointer.y + 1) / 2) * (view.w - view.z) - now.spot.y) * follow;
    }
    now.over += ((pointer.over ? 1 : 0) - now.over) * (1 - Math.exp(-seconds * 4));

    // Pressed, the Mii turns its head to the reader, and back after a while.
    const pace = seconds * (now.called ? 1.25 : 1.6);
    turn += between((now.called ? 1 : 0) - turn, -pace, pace);
    const { frames } = now;
    if (turn > 0.001) {
      const at = turn * scene.turning;
      frames.from = at < 1 ? 0 : scene.breathing - 1 + Math.floor(at);
      frames.to = scene.breathing - 1 + Math.min(scene.turning, Math.floor(at) + 1);
      frames.share = at % 1;
      breath = 0;
    } else {
      breath = (breath + (seconds * scene.breathing) / 4) % scene.breathing;
      frames.from = Math.floor(breath);
      frames.to = (frames.from + 1) % scene.breathing;
      frames.share = breath - frames.from;
    }
    scene.step(now);
    film.uniforms.seed.value = Math.floor(now.time * 18) % 97;
  };

  const soften = (from: WebGLRenderTarget, half: WebGLRenderTarget, to: WebGLRenderTarget, radius: number, cut = 0) => {
    const { picture, reach, cut: least } = blur.uniforms;
    picture.value = from.texture;
    reach.value.set((radius * height) / TALL / width, 0);
    least.value = cut;
    paint(blur.material, half);
    picture.value = half.texture;
    reach.value.set(0, radius / TALL);
    least.value = 0;
    paint(blur.material, to);
  };
  const draw = () => {
    paint(scene.material, shot);
    if (mist.soft) soften(shot, softHalf, soft, 1.1);
    soften(shot, glowHalf, glow, 1.8, 0.74);
    soften(glow, hazeHalf, haze, 8);
    paint(film.material, null);
  };

  const listening = new AbortController();
  const options = { passive: true, signal: listening.signal };
  let lastScroll = scrollY;
  window.addEventListener('scroll', () => {
    now.scrolled += (scrollY - lastScroll) * 0.09;
    lastScroll = scrollY;
  }, options);
  document.documentElement.addEventListener('pointerleave', () => (pointer.over = false), options);
  window.addEventListener('pointermove', (event) => {
    const box = band.getBoundingClientRect();
    pointer.x = (event.clientX / innerWidth) * 2 - 1;
    pointer.y = between(((event.clientY - box.top) / box.height) * 2 - 1, -1, 1);
    pointer.over = event.clientY > box.top && event.clientY < box.bottom;
    band.classList.toggle('is-on-mii', pointer.over && onMii(inStrip(event)));
  }, options);
  let calm: ReturnType<typeof setTimeout> | undefined;
  band.addEventListener('click', (event) => {
    const place = inStrip(event);
    const hit = onMii(place);
    scene.press?.(place.x, place.y, hit);
    if (!hit) return;
    now.called = true;
    clearTimeout(calm);
    calm = setTimeout(() => (now.called = false), 2800);
  }, options);

  resize();
  step(0.05);
  draw();
  band.classList.add('is-live');

  let last = 0;
  const tick = (at: number) => {
    if (at - last < 15) return;
    step(Math.min(0.06, (at - last) / 1000));
    last = at;
    draw();
  };
  const size = new ResizeObserver(() => {
    resize();
    draw();
  });
  size.observe(band);
  const seen = new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry?.isIntersecting ? tick : null));
  seen.observe(band);
  // Without the graphics card, the still picture comes back.
  canvas.addEventListener('webglcontextlost', () => band.classList.remove('is-live'), options);
  canvas.addEventListener('webglcontextrestored', () => band.classList.add('is-live'), options);

  return () => {
    listening.abort();
    clearTimeout(calm);
    size.disconnect();
    seen.disconnect();
    renderer.setAnimationLoop(null);
    scene.stop();
    for (const thing of [...targets, noise, blur.material, film.material, sheet.geometry]) thing.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
