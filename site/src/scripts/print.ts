/**
 * The print between two notes, live. The Mii's face was rendered once in Blender, and here it is printed again in every
 * frame: a yellow sheet, green ink in dots, and a worn second ink. So the dots grow and shrink with the light, which
 * follows the pointer and runs across on scroll.
 * All sizes are in units of the strip, 1440 by 220.
 */
import { Vector2, Vector4 } from 'three';
import inksUrl from '../assets/print/inks.webp?url';
import { float, pass, picture, startBand, TALL, WIDE } from './band';
import type { Scene } from './band';

/** Between two dots, and the angle of their rows. */
const PITCH = 6.2;
const ANGLE = (18 * Math.PI) / 180;
/** Where the face is: middle, half its width, top and bottom. */
const MII = { x: 290, half: 215, top: 8, bottom: 212 };
/** Narrow screens stay on the face. */
const MIDDLE = 222;

const PRINT = `
varying vec2 at;
uniform sampler2D inks;
uniform vec4 view;
uniform vec2 spot;
uniform float over, run, rush, glint, time, sharp;
const vec3 YELLOW = vec3(.988, .698, .110), GREEN = vec3(.361, .510, .220), BROWN = vec3(.675, .541, .455);

/** The share of the sheet under a cell's height, so a tone of a half covers half of it. */
float share(vec2 p) {
  vec2 q = mat2(${float(Math.cos(ANGLE))}, ${float(-Math.sin(ANGLE))}, ${float(Math.sin(ANGLE))}, ${float(Math.cos(ANGLE))}) * p * ${float((2 * Math.PI) / PITCH)};
  float h = (cos(q.x) + cos(q.y)) * .25, hh = h * h;
  return .5 + h * (1.5744 + hh * (-5.1277 + hh * 11.9598));
}
void main() {
  vec2 p = vec2(mix(view.x, view.y, at.x), mix(view.z, view.w, 1. - at.y));
  vec3 ink = texture2D(inks, vec2(p.x / ${float(WIDE)}, 1. - p.y / ${float(TALL)})).rgb;
  float tone = ink.r, face = smoothstep(.02, .2, tone) * smoothstep(1., .8, tone);

  vec2 o = (p - spot) / vec2(130., 110.);
  float lamp = exp(-dot(o, o));
  float d = (p.x - p.y * .35 - run) / 110.;
  float wave = exp(-d * d);
  float g = (p.x - p.y * .5 - glint) / 26.;
  tone += over * (lamp * .36 - face * .12) + rush * (wave * .42 - face * .10) + face * exp(-g * g) * .9;
  tone += face * .02 * sin(time * 1.3 + p.x * .02);

  // Solid ink has no holes, and solid paper no specks.
  tone = tone * 1.07 - .035;
  float yellow = clamp((tone - share(p)) * sharp + .5, 0., 1.);
  gl_FragColor = vec4(mix(mix(GREEN, YELLOW, yellow), BROWN, ink.g), 1.);
}`;

async function print(): Promise<Scene> {
  const inks = await picture(inksUrl);
  const view = new Vector4();
  const { material, uniforms } = pass(PRINT, {
    inks, view, spot: new Vector2(), over: 0, run: 0, rush: 0, glint: -400, time: 0, sharp: 6,
  });
  let wasCalled = false;
  return {
    material, view, middle: MIDDLE, extra: 0, breathing: 1, turning: 1,
    mist: { soft: 0, near: 0, far: 0, contrast: 0, lift: [0, 0, 0] },
    mii: () => MII,
    resize: (width) => (uniforms.sharp.value = (0.9 * PITCH * width) / (view.y - view.x)),
    step({ time, seconds, scrolled, onScreen, spot, over, called }) {
      uniforms.time.value = time;
      uniforms.spot.value.copy(spot);
      uniforms.over.value = over;
      // The light crosses the strip while it crosses the screen.
      uniforms.run.value = view.x + (view.y - view.x) * (0.5 - onScreen * 0.75);
      const fast = Math.min(1, Math.abs(scrolled) / 8);
      uniforms.rush.value += (fast - uniforms.rush.value) * (1 - Math.exp(-seconds * 5));
      // Pressed, the sunglasses flash.
      if (called && !wasCalled) uniforms.glint.value = 60;
      wasCalled = called;
      uniforms.glint.value = Math.min(900, uniforms.glint.value + seconds * 620);
    },
    stop: () => [inks, material].forEach((thing) => thing.dispose()),
  };
}

export const start = (band: HTMLElement) => startBand(band, print);
