/**
 * The blue print between two notes, live. The Mii was rendered once in Blender, and its ink is laid again in every
 * frame: the light on the face follows the pointer, and runs across on scroll. Pressed, the music leaves the headphones
 * in waves over the paper.
 * All sizes are in units of the strip, 1440 by 220.
 */
import { Vector2, Vector4 } from 'three';
import inksUrl from '../assets/listening/inks.webp?url';
import { float, pass, picture, startBand, TALL, WIDE } from './band';
import type { Scene } from './band';

/** Where the head is: middle, half its width, top and bottom. */
const MII = { x: 310, half: 220, top: 0, bottom: 220 };
/** Narrow screens stay on the face. */
const MIDDLE = 330;

const PRINT = `
varying vec2 at;
uniform sampler2D inks;
uniform vec4 view;
uniform vec2 spot, size;
uniform float over, run, rush, beat, time;
vec3 ink(float l) {
  vec3 a = vec3(.008, .039, .110), b = vec3(.031, .137, .310), c = vec3(.165, .400, .671), d = vec3(.455, .682, .878), e = vec3(.749, .878, .965), f = vec3(.875, .941, .984), g = vec3(.965, .988, 1.);
  if (l < .14) return mix(a, b, l / .14);
  if (l < .36) return mix(b, c, (l - .14) / .22);
  if (l < .60) return mix(c, d, (l - .36) / .24);
  if (l < .82) return mix(d, e, (l - .60) / .22);
  return l < .92 ? mix(e, f, (l - .82) / .10) : mix(f, g, clamp((l - .92) / .08, 0., 1.));
}
float chance(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y) - .5;
}
vec3 sheet(vec2 p) { return texture2D(inks, vec2(p.x / ${float(WIDE)}, 1. - p.y / ${float(TALL)})).rgb; }
void main() {
  vec2 p = vec2(mix(view.x, view.y, at.x), mix(view.z, view.w, 1. - at.y));
  vec3 s = sheet(p);
  float tone = s.r, mii = s.g;

  // The mark is liquid: it leans away from the pointer and never holds still.
  vec2 m = p - vec2(1160., 102.);
  float near = over * exp(-dot(p - spot, p - spot) / 9000.);
  m += vec2(sin(m.y * .035 + time * .7), cos(m.x * .031 + time * .6)) * 4. + normalize(p - spot + .01) * near * 14.;
  tone -= .20 * sheet(m + vec2(1160., 102.)).b * (1. - mii);

  vec2 o = (p - spot) / vec2(120., 105.);
  float lamp = over * exp(-dot(o, o));
  float d = (p.x - p.y * .4 - run) / 90.;
  float wave = rush * exp(-d * d);
  float lit = smoothstep(.03, .4, tone) * (1. - smoothstep(.55, .95, tone));
  tone += mii * (lamp * (.07 + .22 * lit) + wave * (.06 + .30 * lit) - over * .04 * lit);

  // The music, from both cups.
  float q = min(distance(p, vec2(135., 130.)), distance(p, vec2(478., 110.)));
  float front = beat * 620.;
  float music = sin((q - front) * .11) * exp(-pow((q - front + 60.) / 110., 2.)) * (1. - smoothstep(.5, 1., beat)) * step(.001, beat);
  tone -= (1. - mii) * max(music, 0.) * .55;
  tone += mii * music * .05;

  vec2 cell = floor(at * size);
  float grain = chance(cell + floor(time * 14.)) + .6 * chance(floor(cell * .5) + 7.);
  tone += grain * (.05 + .17 * clamp(tone * (1. - tone) * 4., 0., 1.) * (.45 + .55 * mii));
  gl_FragColor = vec4(ink(clamp(tone, 0., 1.)), 1.);
}`;

async function print(): Promise<Scene> {
  const inks = await picture(inksUrl);
  const view = new Vector4();
  const { material, uniforms } = pass(PRINT, {
    inks, view, spot: new Vector2(), size: new Vector2(), over: 0, run: 0, rush: 0, beat: 0, time: 0,
  });
  return {
    material, view, middle: MIDDLE, extra: 0, breathing: 1, turning: 1,
    mist: { soft: 0, near: 0, far: 0, contrast: 0, lift: [0, 0, 0] },
    mii: () => MII,
    resize: (width) => uniforms.size.value.set(width, (width * (view.w - view.z)) / (view.y - view.x)),
    press: () => (uniforms.beat.value = 0.002),
    step({ time, seconds, scrolled, onScreen, spot, over }) {
      uniforms.time.value = time;
      uniforms.spot.value.copy(spot);
      uniforms.over.value = over;
      // The light crosses the head while the strip crosses the screen.
      uniforms.run.value = 330 - onScreen * 420;
      const fast = Math.min(1, Math.abs(scrolled) / 8);
      uniforms.rush.value += (fast - uniforms.rush.value) * (1 - Math.exp(-seconds * 5));
      if (uniforms.beat.value) uniforms.beat.value = uniforms.beat.value > 1 ? 0 : uniforms.beat.value + seconds * 0.38;
    },
    stop: () => [inks, material].forEach((thing) => thing.dispose()),
  };
}

export const start = (band: HTMLElement) => startBand(band, print);
