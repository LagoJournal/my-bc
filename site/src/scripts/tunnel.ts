/**
 * The tunnel between two notes, live. The place was rendered once in Blender with its distances, and the Mii as a
 * short run of frames under the same lamps, so the light and the shadows are the real ones. Here the camera moves
 * a little inside the picture, a wave of light runs through the lamps on scroll, the lamps light up where the pointer
 * is, and the television and the Mii react.
 * All sizes are in units of the strip, 1440 by 220.
 */
import { Vector2, Vector3, Vector4 } from 'three';
import distancesUrl from '../assets/tunnel/distances.png?url';
import miiUrl from '../assets/tunnel/mii.webp?url';
import placeUrl from '../assets/tunnel/place.webp?url';
import shadowUrl from '../assets/tunnel/shadow.webp?url';
import { float, pass, picture, startBand, TALL, WIDE } from './band';
import type { Scene } from './band';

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

async function tunnel(): Promise<Scene> {
  const [place, distances, shadow, mii] = await Promise.all([
    picture(placeUrl), picture(distancesUrl, { smooth: false }), picture(shadowUrl, { smooth: false }), picture(miiUrl, { cutOut: true }),
  ]);
  const [s0, s1, s2, s3] = SCREEN.corners.map(([x, y]) => new Vector2(x, y));
  const view = new Vector4();
  const { material, uniforms } = pass(TUNNEL, {
    place, distances, shadow, mii, view, miiBox: new Vector4(...MII.box), shadowBox: new Vector4(...MII.shadow),
    camera: new Vector3(), s0, s1, s2, s3, spot: new Vector2(), over: 0, run: 0, rush: 0, hum: 0, snow: 0, time: 0, frameA: 0, frameB: 0, blend: 0,
  });
  const camera: Vector3 = uniforms.camera.value;
  const [left, top, wide, tall] = MII.box;

  return {
    material, view, middle: MIDDLE, extra: MARGIN * 1.6, breathing: MII.breathing, turning: MII.turning,
    mii: () => ({
      x: ((left + wide / 2 - WIDE / 2) * MII.distance - camera.x * LENS) / (MII.distance - camera.z) + WIDE / 2,
      half: TALL * 0.17, top, bottom: top + tall,
    }),
    step({ time, seconds, scrolled, onScreen, look, spot, over, called, frames }) {
      const speed = Math.min(34, Math.abs(scrolled));
      camera.x = look.x * 0.26;
      camera.y = look.y * 0.03;
      camera.z += (-onScreen * 0.4 - camera.z) * (1 - Math.exp(-seconds * 6));
      uniforms.spot.value.copy(spot);
      uniforms.over.value = over;
      uniforms.run.value += seconds * (3 + speed * 1.3) * (scrolled < 0 ? -1 : 1);
      uniforms.rush.value = Math.min(1, speed / 6);
      uniforms.hum.value = 0.012 * Math.sin(time * 21) * Math.sin(time * 1.7);
      uniforms.time.value = time;
      uniforms.frameA.value = frames.from;
      uniforms.frameB.value = frames.to;
      uniforms.blend.value = frames.share;
      uniforms.snow.value += (Math.max(called ? 1 : 0, Math.min(1, speed / 12)) - uniforms.snow.value) * (1 - Math.exp(-seconds * 7));
    },
    stop: () => [place, distances, shadow, mii, material].forEach((thing) => thing.dispose()),
  };
}

export const start = (band: HTMLElement) => startBand(band, tunnel);
