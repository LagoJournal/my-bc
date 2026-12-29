/**
 * The tunnel between two notes, live. The place was rendered once in Blender with its distances, and the Mii as a
 * short run of frames under the same lamps, so the light and the shadows are the real ones. Here the camera moves
 * a little inside the picture, a wave of light runs through the lamps on scroll, the lamps light up where the pointer
 * is, and the television and the Mii react.
 * All sizes are in units of the strip, 1440 by 220.
 */
import {
  Camera, DataTexture, HalfFloatType, LinearFilter, LinearSRGBColorSpace, Mesh, NoColorSpace, PlaneGeometry,
  RepeatWrapping, ShaderMaterial, Texture, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import distancesUrl from '../assets/tunnel/distances.png?url';
import miiUrl from '../assets/tunnel/mii.webp?url';
import placeUrl from '../assets/tunnel/place.webp?url';
import shadowUrl from '../assets/tunnel/shadow.webp?url';

const WIDE = 1440;
const TALL = 220;
/** The picture has this much extra on the left and right, and a quarter of it above and below. */
const MARGIN = 60;
/** The lens, and the height of the horizon. */
const LENS = 400;
const HORIZON = 78.07;
/** Corners of the television's screen, and its distance. */
const SCREEN = { corners: [[859.8, 136.9], [877.1, 140], [868.2, 154.4], [851.1, 150.6]], distance: 7.349 } as const;
/** Where the Mii's frames and its shadow go: left, top, width, height. First it breathes, then it turns to the reader. */
const MII = { box: [530, 68, 64, 136], shadow: [440, 150, 260, 84], distance: 6.323, columns: 8, rows: 3, breathing: 12, turning: 12 } as const;
/** Between the Mii and the television. Narrow screens stay on it. */
const MIDDLE = 715;

const float = (value: number) => value.toFixed(4);
const between = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));

const VERTEX = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }';

const TUNNEL = `
varying vec2 at;
uniform sampler2D place, distances, shadow, mii;
uniform vec4 view, miiBox, shadowBox;
uniform vec3 camera;
uniform vec2 s0, s1, s2, s3;
uniform vec2 spot;
uniform float over, run, rush, hum, snow, time, frameA, frameB, blend;
const vec2 C = vec2(${float(WIDE / 2)}, ${float(HORIZON)});

vec2 inPicture(vec2 q) {
  return vec2((q.x + ${float(MARGIN)}) / ${float(WIDE + 2 * MARGIN)}, 1. - (q.y + ${float(MARGIN / 4)}) / ${float(TALL + MARGIN / 2)});
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2)) + time * 3.1) * 43758.5); }
/** Where a point at this distance was before the camera moved. */
vec2 before(vec2 p, float d) { return ((p - C) * (d - camera.z) + camera.xy * ${float(LENS)}) / d + C; }
float distanceAt(vec2 q) { return max(1. / max(texture2D(distances, inPicture(q)).r * .6, .004), 1.2); }
/** The lamps at this distance: a wave runs through them on scroll, and the ones the pointer is at light up while the rest go down. */
float lamps(float d, float at) {
  float w = fract((d - run) / 18.) * 18., n = log(d / at) / .38;
  float wave = exp(-pow((w - 9.) / 2.6, 2.)) * 1.25 * smoothstep(48., 16., d) - .55;
  return max(1. + rush * wave + over * (exp(-n * n) * .8 - .42) * (1. - .5 * rush) + hum, .12);
}
/** Lamps that go down turn orange, as sodium does. */
vec3 warm(float light) { return pow(vec3(min(light, 1.)), vec3(.8, 1.15, 1.2)) * max(light, 1.); }
float cross2(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
vec4 miiFrame(vec2 u, float f) {
  vec2 cell = vec2(mod(f, ${float(MII.columns)}), floor(f / ${float(MII.columns)}));
  u = clamp(u, .004, .996);
  return texture2D(mii, vec2((cell.x + u.x) / ${float(MII.columns)}, 1. - (cell.y + u.y) / ${float(MII.rows)}));
}

void main() {
  vec2 p = vec2(mix(view.x, view.y, at.x), mix(view.z, view.w, 1. - at.y)), q = p;
  float d = 8., near = distanceAt(spot);
  for (int i = 0; i < 6; i++) {
    d = distanceAt(q);
    q = before(p, d);
  }
  vec3 c = texture2D(place, inPicture(q)).rgb;
  vec2 k = (q - shadowBox.xy) / shadowBox.zw;
  if (k.x > 0. && k.x < 1. && k.y > 0. && k.y < 1.) c *= texture2D(shadow, vec2(k.x, 1. - k.y)).rgb;
  c *= warm(mix(1., lamps(d, near), min(.7 + dot(c, vec3(.33)), 1.1)));

  // The television: green, or snow when something happens.
  vec2 e = before(p, ${float(SCREEN.distance)}), a = s1 - s0, b = s3 - s0, w = e - s0;
  vec2 t = vec2(cross2(w, b), cross2(a, w)) / cross2(a, b), o = abs(t - .5) * 2.;
  vec3 green = vec3(.10, .73, .25) * (.95 + .05 * sin(t.y * 80. - time * 7.)) * (1. - .10 * dot(o, o));
  float dots = hash(floor(t * vec2(46., 36.))) * .95 + .5 * smoothstep(.12, 0., abs(fract(t.y - time * .55) - .5));
  c = mix(c, mix(green, vec3(.25, 1., .45) * dots, snow), smoothstep(1.03, .97, max(o.x, o.y)));
  c += vec3(.04, .30, .09) * snow * exp(-dot(e - s2, e - s2) / 900.) * .55;

  vec2 m = (before(p, ${float(MII.distance)}) - miiBox.xy) / miiBox.zw;
  if (m.x > 0. && m.x < 1. && m.y > 0. && m.y < 1.) {
    vec4 f = mix(miiFrame(m, frameA), miiFrame(m, frameB), blend);
    c = c * (1. - f.a) + f.rgb * warm(lamps(${float(MII.distance)}, near));
  }
  gl_FragColor = vec4(c, 1.);
}`;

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
uniform sampler2D picture, glow, haze, grain;
uniform vec2 size;
uniform float seed;
vec3 see(vec2 q) {
  vec3 g = texture2D(glow, q).rgb * .40 + texture2D(haze, q).rgb * .38;
  return 1. - (1. - min(texture2D(picture, q).rgb, 1.)) * (1. - min(g, 1.));
}
void main() {
  vec2 o = (at - .5) * vec2(.0005, .0014);
  vec3 c = vec3(see(at - o).r, see(at).g, see(at + o).b);
  float m = dot(c, vec3(.4, .5, .1));
  c = mix(c, c * c * (3. - 2. * c), .22);
  float n = texture2D(grain, at * size / 200. + vec2(seed * .37, seed * .71)).r - .5;
  c += n * vec3(.10, .08, .02) * (.45 + sqrt(clamp(m * (1. - m), 0., 1.)));
  gl_FragColor = vec4(c, 1.);
}`;

const pass = <Name extends string>(fragmentShader: string, values: Record<Name, unknown>) => {
  const uniforms = {} as Record<Name, { value: any }>;
  for (const name in values) uniforms[name] = { value: values[name] };
  const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  return { material, uniforms };
};

async function picture(url: string, { smooth = true, cutOut = false } = {}): Promise<Texture> {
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

/** Runs the tunnel in this element's canvas. Returns how to stop it. */
export async function start(tunnel: HTMLElement): Promise<() => void> {
  const canvas = tunnel.querySelector('canvas');
  if (!canvas) throw new Error('The tunnel has no canvas');
  const [place, distances, shadow, mii] = await Promise.all([
    picture(placeUrl), picture(distancesUrl, { smooth: false }), picture(shadowUrl, { smooth: false }), picture(miiUrl, { cutOut: true }),
  ]);

  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.autoClear = false;

  const target = () => new WebGLRenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType });
  const shot = target(), glowHalf = target(), glow = target(), hazeHalf = target(), haze = target();
  const targets = [shot, glowHalf, glow, hazeHalf, haze];
  const noise = grain();

  const [s0, s1, s2, s3] = SCREEN.corners.map(([x, y]) => new Vector2(x, y));
  const scene = pass(TUNNEL, {
    place, distances, shadow, mii, view: new Vector4(), miiBox: new Vector4(...MII.box), shadowBox: new Vector4(...MII.shadow),
    camera: new Vector3(), s0, s1, s2, s3, spot: new Vector2(MIDDLE, TALL / 2), over: 0, run: 0, rush: 0, hum: 0, snow: 0, time: 0, frameA: 0, frameB: 0, blend: 0,
  });
  const blur = pass(BLUR, { picture: null, reach: new Vector2(), cut: 0 });
  const film = pass(FILM, { picture: shot.texture, glow: glow.texture, haze: haze.texture, grain: noise, size: new Vector2(), seed: 0 });

  const sheet = new Mesh(new PlaneGeometry(2, 2));
  sheet.frustumCulled = false;
  const flat = new Camera();
  const paint = (material: ShaderMaterial, to: WebGLRenderTarget | null) => {
    sheet.material = material;
    renderer.setRenderTarget(to);
    renderer.render(sheet, flat);
  };

  let width = 1;
  let height = 1;
  const resize = () => {
    width = tunnel.clientWidth;
    height = tunnel.clientHeight;
    if (!width || !height) return;
    const density = Math.min(2, devicePixelRatio || 1);
    renderer.setPixelRatio(density);
    renderer.setSize(width, height, false);
    const parts: [WebGLRenderTarget, number][] = [[shot, 1], [glowHalf, 3], [glow, 3], [hazeHalf, 6], [haze, 6]];
    for (const [part, share] of parts) part.setSize(Math.ceil((width * density) / share), Math.ceil((height * density) / share));
    film.uniforms.size.value.set(width, height);

    const shape = width / height;
    const across = Math.min(WIDE + MARGIN * 1.6, TALL * shape);
    const whole = between((shape - 1.9) / 4.4, 0, 1);
    const left = MIDDLE + (WIDE / 2 - MIDDLE) * whole - across / 2;
    scene.uniforms.view.value.set(left, left + across, TALL - across / shape, TALL);
  };

  const pointer = { x: 0, y: 0, over: false };
  const look = { x: 0, y: 0 };
  let time = 0, scrolled = 0, run = 0, snow = 0, turn = 0, breath = 0, called = false;

  const step = (seconds: number) => {
    time += seconds;
    scrolled *= Math.exp(-seconds * 1.5);
    const speed = Math.min(34, Math.abs(scrolled));
    const ease = 1 - Math.exp(-seconds * 3);
    look.x += (pointer.x - look.x) * ease;
    look.y += ((pointer.over ? pointer.y : 0) - look.y) * ease;

    const box = tunnel.getBoundingClientRect();
    const onScreen = between(((box.top + box.height / 2) / innerHeight) * 2 - 1, -1, 1);
    const camera = scene.uniforms.camera.value;
    camera.x = look.x * 0.26;
    camera.y = look.y * 0.03;
    camera.z += (-onScreen * 0.4 - camera.z) * (1 - Math.exp(-seconds * 6));

    run += seconds * (3 + speed * 1.3) * (scrolled < 0 ? -1 : 1);
    scene.uniforms.run.value = run;
    scene.uniforms.rush.value = Math.min(1, speed / 6);
    scene.uniforms.hum.value = 0.012 * Math.sin(time * 21) * Math.sin(time * 1.7);
    scene.uniforms.time.value = time;

    // The lamps follow the pointer through the tunnel.
    const { view, spot, over } = scene.uniforms;
    const follow = 1 - Math.exp(-seconds * 7);
    if (pointer.over) {
      const x = view.value.x + ((pointer.x + 1) / 2) * (view.value.y - view.value.x);
      const y = view.value.z + ((pointer.y + 1) / 2) * (view.value.w - view.value.z);
      spot.value.x += (x - spot.value.x) * follow;
      spot.value.y += (y - spot.value.y) * follow;
    }
    over.value += ((pointer.over ? 1 : 0) - over.value) * (1 - Math.exp(-seconds * 4));

    // Pressed, the Mii turns its head to the reader, and back after a while.
    const pace = seconds * (called ? 1.25 : 1.6);
    turn += between((called ? 1 : 0) - turn, -pace, pace);
    let from: number, to: number, share: number;
    if (turn > 0.001) {
      const at = turn * MII.turning;
      from = at < 1 ? 0 : MII.breathing - 1 + Math.floor(at);
      to = MII.breathing - 1 + Math.min(MII.turning, Math.floor(at) + 1);
      share = at % 1;
      breath = 0;
    } else {
      breath = (breath + (seconds * MII.breathing) / 4) % MII.breathing;
      from = Math.floor(breath);
      to = (from + 1) % MII.breathing;
      share = breath - from;
    }
    scene.uniforms.frameA.value = from;
    scene.uniforms.frameB.value = to;
    scene.uniforms.blend.value = share;

    snow += (Math.max(called ? 1 : 0, Math.min(1, speed / 12)) - snow) * (1 - Math.exp(-seconds * 7));
    scene.uniforms.snow.value = snow;
    film.uniforms.seed.value = Math.floor(time * 18) % 97;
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
    soften(shot, glowHalf, glow, 1.8, 0.74);
    soften(glow, hazeHalf, haze, 8);
    paint(film.material, null);
  };

  /** If this point of the window is on the Mii. */
  const onMii = (event: MouseEvent) => {
    const box = tunnel.getBoundingClientRect();
    const { view, camera } = scene.uniforms;
    const [left, , wide] = MII.box;
    const middle = ((left + wide / 2 - WIDE / 2) * MII.distance - camera.value.x * LENS) / (MII.distance - camera.value.z) + WIDE / 2;
    const x = box.left + ((middle - view.value.x) / (view.value.y - view.value.x)) * box.width;
    return Math.abs(event.clientX - x) < Math.max(26, box.height * 0.17) && event.clientY > box.top + box.height * 0.3 && event.clientY < box.bottom;
  };

  const listening = new AbortController();
  const options = { passive: true, signal: listening.signal };
  let lastScroll = scrollY;
  window.addEventListener('scroll', () => {
    scrolled += (scrollY - lastScroll) * 0.09;
    lastScroll = scrollY;
  }, options);
  document.documentElement.addEventListener('pointerleave', () => (pointer.over = false), options);
  window.addEventListener('pointermove', (event) => {
    const box = tunnel.getBoundingClientRect();
    pointer.x = (event.clientX / innerWidth) * 2 - 1;
    pointer.y = between(((event.clientY - box.top) / box.height) * 2 - 1, -1, 1);
    pointer.over = event.clientY > box.top && event.clientY < box.bottom;
    tunnel.classList.toggle('is-on-mii', pointer.over && onMii(event));
  }, options);
  let calm: ReturnType<typeof setTimeout> | undefined;
  tunnel.addEventListener('click', (event) => {
    if (!onMii(event)) return;
    called = true;
    clearTimeout(calm);
    calm = setTimeout(() => (called = false), 2800);
  }, options);

  resize();
  step(0.05);
  draw();
  tunnel.classList.add('is-live');

  let last = 0;
  const tick = (now: number) => {
    if (now - last < 15) return;
    step(Math.min(0.06, (now - last) / 1000));
    last = now;
    draw();
  };
  const size = new ResizeObserver(() => {
    resize();
    draw();
  });
  size.observe(tunnel);
  const seen = new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry?.isIntersecting ? tick : null));
  seen.observe(tunnel);
  // Without the graphics card, the still picture comes back.
  canvas.addEventListener('webglcontextlost', () => tunnel.classList.remove('is-live'), options);
  canvas.addEventListener('webglcontextrestored', () => tunnel.classList.add('is-live'), options);

  return () => {
    listening.abort();
    clearTimeout(calm);
    size.disconnect();
    seen.disconnect();
    renderer.setAnimationLoop(null);
    for (const thing of [...targets, place, distances, shadow, mii, noise, scene.material, blur.material, film.material, sheet.geometry]) thing.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
