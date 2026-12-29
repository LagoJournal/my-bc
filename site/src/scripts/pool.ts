/**
 * The indoor pool under the last note, live. The hall, what the water mirrors, the floor under it and the Mii were
 * rendered apart in Blender under the same light. Here real waves run over the water and bend what it shows,
 * and answer to the pointer, the scroll and a press. The hall and its light stay still.
 * Sizes on the picture are in units of the strip, 1440 by 220. Sizes in the hall are in metres: the water is at height 0.
 */
import { HalfFloatType, LinearFilter, ClampToEdgeWrapping, Vector2, Vector4, WebGLRenderTarget } from 'three';
import hallUrl from '../assets/pool/hall.webp?url';
import miiUrl from '../assets/pool/mii.webp?url';
import mirrorUrl from '../assets/pool/mirror.webp?url';
import underUrl from '../assets/pool/under.webp?url';
import { between, float, pass, picture, startBand, TALL, WIDE } from './band';
import type { Paint, Scene } from './band';

/** The pictures have this much extra on every side. */
const MARGIN = 60;
const LENS = 340;
const HORIZON = 52;
/** How high the lens is over the water. */
const EYE = 0.85;
/** The water: from left to right, and from near to far. */
const WATER = { left: -9.6, right: 6.6, near: 1.1, far: 7 };
/** Where the Mii's frames go, and those of its mirror image: left, top, width, height. First it breathes, then it looks up. */
const MII = { box: [784, 2, 70, 82], mirror: [784, 92, 70, 82], columns: 8, rows: 3, breathing: 12, turning: 12 } as const;
/** Between the Mii and the windows in the water. Narrow screens stay on it. */
const MIDDLE = 690;
/** One point of the water every 5 cm. */
const GRID = { x: 324, y: 118 };

const COMMON = `
varying vec2 at;
uniform sampler2D waves;
uniform float time, chop;
const vec2 C = vec2(${float(WIDE / 2)}, ${float(HORIZON)});
const float F = ${float(LENS)}, EYE = ${float(EYE)};
const vec4 WATER = vec4(${float(WATER.left)}, ${float(WATER.right)}, ${float(WATER.near)}, ${float(WATER.far)});
`;

/** The wave equation: height now in red, height before in green. */
const WAVES = `
varying vec2 at;
uniform sampler2D waves;
uniform vec4 from, drop;
uniform vec2 size;
void main() {
  vec2 e = 1. / size, h = texture2D(waves, at).rg;
  float around = texture2D(waves, at + vec2(e.x, 0.)).r + texture2D(waves, at - vec2(e.x, 0.)).r
    + texture2D(waves, at + vec2(0., e.y)).r + texture2D(waves, at - vec2(0., e.y)).r;
  float next = (h.r * 2. - h.g + (around - 4. * h.r) * .22) * .988;
  // What touches the water, from one point to the next, in metres.
  vec2 p = at * size * .05, a = from.xy, b = drop.xy, ab = b - a;
  float d = length(p - a - ab * clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0., 1.));
  next += drop.z * exp(-d * d / (drop.w * drop.w));
  gl_FragColor = vec4(next, h.r, 0., 1.);
}`;

/** The glow around the mirrored windows, drawn once. */
const GLOW = `
varying vec2 at;
uniform sampler2D mirror;
void main() {
  float sum = 0., all = 0.;
  for (int i = 0; i < 64; i++) {
    float n = float(i) + .5, turn = n * 2.4, far = sqrt(n / 64.), w = exp(-far * far * 2.5);
    vec3 c = textureLod(mirror, at + vec2(cos(turn), sin(turn)) * far * 34. / vec2(${float(WIDE + 2 * MARGIN)}, ${float(TALL + 2 * MARGIN)}), 2.).rgb;
    sum += w * smoothstep(.80, .97, min(c.r, c.b * 1.25));
    all += w;
  }
  gl_FragColor = vec4(min(1., 1.5 * sum / all));
}`;
const POOL = `
${COMMON}
uniform sampler2D hall, mirror, under, mii, glow;
uniform vec4 view, miiBox, mirrorBox;
uniform float pixels, frameA, frameB, blend;

/** Reads a picture at the sharpness of the screen. The edge of the water would confuse the automatic choice. */
vec4 read(sampler2D from, vec2 u, float share) {
  float size = float(textureSize(from, 0).x) * share;
  return texture2DLodEXT(from, u, max(log2(size * (view.y - view.x) / pixels), 0.));
}
vec2 inPicture(vec2 q) { return vec2((q.x + ${float(MARGIN)}) / ${float(WIDE + 2 * MARGIN)}, 1. - (q.y + ${float(MARGIN)}) / ${float(TALL + 2 * MARGIN)}); }
/** Distance of the pool's edge, and the height in the picture where the water starts. */
float edge(float x) {
  float s = (x - C.x) / F;
  return min(WATER.w, s < 0. ? WATER.x / min(s, -.001) : WATER.y / max(s, .001));
}
float line(float x) { return C.y + F * EYE / edge(x); }
float ripple(vec2 w) { vec2 u = (w - WATER.xz) / (WATER.yw - WATER.xz); return texture2D(waves, clamp(u, .002, .998)).r; }
/** Water that is never still: slow, long waves, more of them after a scroll. */
vec2 swell(vec2 w) {
  vec2 s = vec2(0.);
  s += vec2(.35, 1.) * cos(dot(w, vec2(.9, 2.6)) - time * 1.25);
  s += vec2(-.55, .9) * .8 * cos(dot(w, vec2(-2.1, 3.7)) - time * 1.7 + 1.3);
  s += vec2(.9, .5) * .6 * cos(dot(w, vec2(5.3, 2.9)) - time * 2.1 + 4.);
  s += vec2(-.8, .7) * .45 * cos(dot(w, vec2(-7.1, 6.3)) - time * 2.9 + 2.2);
  s += vec2(.2, 1.) * .35 * cos(dot(w, vec2(2.2, 13.)) - time * 3.6);
  return s * (.0042 + .011 * chop);
}
vec2 slope(vec2 w) {
  float e = .06;
  return swell(w) + vec2(ripple(w + vec2(e, 0.)) - ripple(w - vec2(e, 0.)), ripple(w + vec2(0., e)) - ripple(w - vec2(0., e))) / (2. * e);
}
float window(vec3 c) { return smoothstep(.80, .97, min(c.r, c.b * 1.25)); }
/**
 * Light on a place. It never moves: the sun comes in from the left, the far side of the hall is darker and more golden,
 * and close to the sun the air is pale. The windows stay white everywhere.
 */
float sun(float x) {
  float wide = view.y - view.x, n = (x - view.x - wide * .05) / (wide * .34);
  return exp(-n * n);
}
vec3 lit(vec3 c, float x) {
  float near = sun(x), light = .84 + near * .26;
  c = mix(c * pow(vec3(min(light, 1.)), vec3(.85, 1.08, 1.5)) * max(light, 1.), c, window(c));
  return 1. - (1. - min(c, 1.)) * (1. - vec3(.60, .62, .30) * near * .36);
}
vec4 frame(vec2 u, float f, float half_) {
  vec2 cell = vec2(mod(f, ${float(MII.columns)}), floor(f / ${float(MII.columns)}));
  u = clamp(u, .006, .994);
  return read(mii, vec2((cell.x + u.x) / ${float(MII.columns)}, 1. - (cell.y + u.y + half_ * ${float(MII.rows)}) / ${float(MII.rows * 2)}), ${float(1 / (MII.columns * MII.box[2]))});
}
vec4 miiAt(vec2 q, vec4 box, float half_) {
  vec2 m = (q - box.xy) / box.zw;
  if (m.x < 0. || m.x > 1. || m.y < 0. || m.y > 1.) return vec4(0.);
  return mix(frame(m, frameA, half_), frame(m, frameB, half_), blend);
}

void main() {
  vec2 p = vec2(mix(view.x, view.y, at.x), mix(view.z, view.w, 1. - at.y));
  // Where the eye meets the water.
  float d = F * EYE / max(p.y - C.y, .01);
  vec2 w = vec2((p.x - C.x) * d / F, d);
  bool wet = p.y > C.y + 1. && w.y < WATER.w + .05 && w.x > WATER.x + .1 && w.x < WATER.y;
  vec3 c;
  if (wet) {
    vec2 s = slope(w);
    // A slope turns the mirrored ray twice as much. Sideways it counts less, the flatter the look.
    vec2 q = p + vec2(s.x * 1.5 * F * min(1., EYE / d + .12), s.y * 2. * F);
    q.y = max(q.y, line(q.x) + 2.);
    // The deeper the look into the water, the more the mirrored hall melts.
    float deep = smoothstep(line(p.x), float(${float(TALL)}), p.y);
    vec3 r = vec3(0.);
    for (int i = -1; i <= 1; i++) r += read(mirror, inPicture(q + vec2(.35, 1.) * float(i) * (.25 + deep * 1.7)), (1. + deep) * 1. / ${float(WIDE + 2 * MARGIN)}).rgb / 3.;
    vec4 f = miiAt(q, mirrorBox, 1.);
    r = r * (1. - f.a) + f.rgb;
    float white = window(r);
    r = lit(r, q.x);
    vec2 b = p + s * vec2(.5, .35) * F;
    b.y = max(b.y, C.y + F * EYE / ${float(WATER.far)} + 2.);
    vec3 floor_ = read(under, inPicture(b), 1. / ${float(WIDE + 2 * MARGIN)}).rgb;
    // Light gathered by the waves on the floor.
    float net = ripple(w + vec2(.12, .1)) * 2. - ripple(w + vec2(.24, .1)) - ripple(w + vec2(0., .1));
    floor_ = lit(floor_ * vec3(.94, 1.1, 1.3) * (1. + clamp(net * 34., -.35, .9)), p.x);
    float look = EYE / length(vec2(d, EYE)) + s.y * .7;
    float share = clamp(.34 + .75 * pow(1. - clamp(look, 0., 1.), 3.), 0., 1.);
    c = mix(floor_, r * mix(vec3(.74, .89, .92), vec3(1.), white), mix(share, 1., white));
    // Murky water: mint, brighter towards the sun, and glowing around the mirrored windows.
    float halo = texture2D(glow, inPicture(q)).r;
    vec3 murk = vec3(.47, .72, .36) * (.80 + .42 * sun(p.x)) + vec3(.30, .38, .26) * halo;
    c = mix(c, murk, (.12 + .44 * deep) * (1. - white));
    c += vec3(.95, 1., .62) * pow(clamp(s.y * 9. + s.x * 3., 0., 1.), 3.) * .5;
  } else {
    vec2 q = vec2(p.x, min(p.y, line(p.x) - .6));
    c = read(hall, inPicture(q), 1. / ${float(WIDE + 2 * MARGIN)}).rgb;
    c = lit(c, q.x);
    vec4 f = miiAt(p, miiBox, 0.);
    c = c * (1. - f.a) + f.rgb * min(.92 + sun(p.x) * .4, 1.06);
  }
  gl_FragColor = vec4(c, 1.);
}`;

async function pool(paint: Paint): Promise<Scene> {
  const [hall, mirror, under, mii] = await Promise.all([picture(hallUrl), picture(mirrorUrl), picture(underUrl), picture(miiUrl, { cutOut: true })]);
  const view = new Vector4();
  const glow = new WebGLRenderTarget(390, 85, { depthBuffer: false });
  const glowing = pass(GLOW, { mirror });
  paint(glowing.material, glow);
  glowing.material.dispose();
  const { material, uniforms } = pass(POOL, {
    hall, mirror, under, mii, glow: glow.texture, waves: null, view, miiBox: new Vector4(...MII.box), mirrorBox: new Vector4(...MII.mirror),
    pixels: WIDE, time: 0, chop: 0, frameA: 0, frameB: 0, blend: 0,
  });

  const water = () => new WebGLRenderTarget(GRID.x, GRID.y, {
    depthBuffer: false, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping,
  });
  let now = water(), next = water();
  const waves = pass(WAVES, { waves: null, from: new Vector4(), drop: new Vector4(), size: new Vector2(GRID.x, GRID.y) });

  /** A point of the strip on the water, in metres from its near left corner. */
  const onWater = (x: number, y: number) => {
    const d = (LENS * EYE) / Math.max(y - HORIZON, 1);
    return { x: ((x - WIDE / 2) * d) / LENS - WATER.left, y: d - WATER.near, wet: d < WATER.far && d > WATER.near };
  };
  const drops: { x: number; y: number; force: number; wide: number }[] = [];
  let left = 0, rain = 2, wasCalled = false;
  let touch: { x: number; y: number } | undefined;

  /** One step of the waves, 1/60 of a second. */
  const wave = (a: { x: number; y: number }, b: { x: number; y: number }, force: number, wide: number) => {
    waves.uniforms.waves.value = now.texture;
    waves.uniforms.from.value.set(a.x, a.y, 0, 0);
    waves.uniforms.drop.value.set(b.x, b.y, force, wide);
    paint(waves.material, next);
    [now, next] = [next, now];
  };

  const [miiLeft, miiTop, miiWide, miiTall] = MII.box;
  const feet = { x: ((miiLeft + miiWide / 2 - WIDE / 2) * WATER.far) / LENS - WATER.left, y: WATER.far - WATER.near - 0.25 };

  return {
    material, view, mist: { soft: 0.6, near: 0.62, far: 0.85, contrast: 0.12, lift: [0.035, 0.04, 0.012] }, middle: MIDDLE, extra: MARGIN * 1.6, breathing: MII.breathing, turning: MII.turning,
    mii: () => ({ x: miiLeft + miiWide / 2, half: miiWide * 0.42, top: miiTop, bottom: miiTop + miiTall }),
    press(x, y, onMii) {
      const place = onWater(x, y);
      if (onMii) drops.push({ ...feet, force: 0.05, wide: 0.22 });
      else if (place.wet) drops.push({ ...place, force: 0.045, wide: 0.16 });
    },
    resize: (width) => (uniforms.pixels.value = width),
    step({ time, seconds, scrolled, spot, over, called, frames }) {
      const speed = Math.min(34, Math.abs(scrolled));
      uniforms.chop.value += (Math.min(1, speed / 14) - uniforms.chop.value) * (1 - Math.exp(-seconds * 2.5));
      uniforms.time.value = time;
      uniforms.frameA.value = frames.from;
      uniforms.frameB.value = frames.to;
      uniforms.blend.value = frames.share;

      // A drop now and then, and one more when the Mii has looked up.
      rain -= seconds;
      if (rain < 0) {
        rain = 2.5 + Math.random() * 3;
        drops.push({ x: Math.random() * 16, y: 1 + Math.random() * 4.5, force: 0.014, wide: 0.1 });
      }
      if (wasCalled && !called) drops.push({ ...feet, force: 0.03, wide: 0.2 });
      wasCalled = called;

      // The pointer draws a line in the water.
      const place = onWater(spot.x, spot.y);
      const moved = touch ? Math.hypot(place.x - touch.x, place.y - touch.y) : 0;
      const drag = over > 0.3 && place.wet && touch ? between(moved * 0.02, 0, 0.007) : 0;
      left = Math.min(left + seconds, 0.07);
      let first = true;
      while (left > 1 / 60) {
        left -= 1 / 60;
        const drop = drops.shift();
        if (drop) wave(drop, drop, drop.force, drop.wide);
        else if (first && drag) wave(touch ?? place, place, -drag, 0.13);
        else wave(place, place, 0, 1);
        if (!drop) first = false;
      }
      if (!first) touch = place.wet ? place : undefined;
      uniforms.waves.value = now.texture;
    },
    stop: () => [hall, mirror, under, mii, glow, now, next, material, waves.material].forEach((thing) => thing.dispose()),
  };
}

export const start = (band: HTMLElement) => startBand(band, pool);
