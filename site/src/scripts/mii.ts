/**
 * The close up of the Mii, made like a record sleeve: one lamp from the side, one cold ink,
 * and the lens and film added as full screen passes. All sizes are in units of the picture below.
 */
import {
  AnimationMixer, Camera, ClampToEdgeWrapping, ColorManagement, DataTexture, DoubleSide, LinearFilter,
  LinearSRGBColorSpace, Mesh, MeshBasicMaterial, MeshMatcapMaterial, NoColorSpace, PerspectiveCamera,
  MeshStandardMaterial, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import type { IUniform, Material, WebGLProgramParametersWithUniforms } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeHeadphones } from './headphones';
import modelUrl from '../assets/mii/mii.glb?url';

/** How a picture of him is taken. Sizes are in units of the picture. */
export interface Shot {
  picture: { width: number; height: number };
  /** Moves the picture to the right. Negative space on the left stays dark. */
  shift?: number;
  /** Below this page width the face fills the width at the top and the text goes under it. `across` is how much of the picture fits in it. */
  stacked?: { below: number; across: number; most: number };
  lens: number;
  from: [number, number, number];
  to: [number, number, number];
  tilt: number;
  near: number;
  far: number;
  /** Depth of the glasses, and how fast the blur grows around them. */
  focus: number;
  falloff: number;
}

/** The close up on the home. The width matches the styles. */
export const CLOSE_UP: Shot = {
  picture: { width: 1440, height: 760 },
  stacked: { below: 900, across: 730, most: 0.86 },
  lens: 9.6, from: [-1.7, 2.05, 5.6], to: [-0.4, 2.6, 0.35], tilt: -0.3, near: 4.6, far: 7.4,
  focus: 0.355, falloff: 9,
};

/** The light on the picture. */
export interface Light {
  /** Where the lamp is, from his face: right, up, towards the viewer. */
  lamp: [number, number, number];
  /** Six colours, from the page's night to the brightest light, and the brightness of each. */
  inks: Colour[];
  stops: number[];
  /** Strength of the lamp's glow in the air, and where it stands across the picture, from 0 to 1. */
  haze?: number;
  across?: number;
  /** How strong all of the light is. 1 is the picture as it was taken. */
  power?: number;
}
export type Colour = [number, number, number];

export const COLD: Light = {
  lamp: [0.9, 0.55, 0.55],
  inks: [[0.0902, 0.1569, 0.1804], [0.1137, 0.2275, 0.2588], [0.2471, 0.498, 0.5333], [0.6431, 0.8235, 0.8235], [0.9333, 0.9647, 0.9373], [0.9843, 0.9922, 0.9647]],
  stops: [0, 0.16, 0.42, 0.68, 0.88, 1],
};

const TURN = 0.02;

/** Brightness goes in red and depth in green, because the ink comes later. */
export const toLight = /* glsl */ `
  outgoingLight = vec3(dot(outgoingLight, vec3(.45, .42, .13)), gl_FragCoord.z, 0.);
  #include <opaque_fragment>`;

/** One lamp on a rounded shape. The other side gets nothing. `uv` is where the surface faces, seen from the camera. */
export const oneLamp = /* glsl */ `
  vec2 facingAt = (uv - .5) / .495;
  float facing = max(0., dot(vec3(facingAt, sqrt(max(0., 1. - dot(facingAt, facingAt)))), lampFrom));
  float lamp = min(1.4, 1.25 * (.05 + 1.02 * pow(facing, 1.7) + .25 * pow(facing, 14.)));
  outgoingLight = diffuseColor.rgb * lamp + max(lamp - 1., 0.) * .4;`;

/** Film grain: random dots, softened a little so they clump like silver. Grey in alpha, colour in the rest. */
export function grain() {
  const size = 256;
  const layers = [0, 1, 2, 3].map(() => {
    const dots = Float32Array.from({ length: size * size }, () => Math.random() + Math.random() + Math.random() - 1.5);
    const soft = dots.map((_, at) => {
      const x = at % size;
      const y = (at - x) / size;
      let sum = 0;
      for (let v = -2; v <= 2; v++)
        for (let u = -2; u <= 2; u++)
          sum += dots[((y + v + size) % size) * size + ((x + u + size) % size)]! * Math.exp(-(u * u + v * v) / 1.125);
      return sum;
    });
    const spread = Math.sqrt(soft.reduce((sum, n) => sum + n * n, 0) / soft.length);
    return soft.map((n) => n / spread);
  });
  const data = new Uint8Array(size * size * 4);
  for (let at = 0; at < size * size; at++) layers.forEach((layer, k) => (data[at * 4 + k] = Math.max(0, Math.min(255, 127.5 + layer[at]! * 32))));
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

export const screenVertex = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export const blurShader = /* glsl */ `
varying vec2 at;
uniform sampler2D picture;
uniform vec2 along;
uniform float cut;
void main() {
  vec4 sum = vec4(0);
  float all = 0.;
  for (int i = -6; i <= 6; i++) {
    float n = float(i) * .42, w = exp(-.5 * n * n);
    vec4 v = texture2D(picture, at + along * n);
    if (cut > 0.) v = vec4(max(v.r - cut, 0.), 0, 0, 1);
    sum += v * w;
    all += w;
  }
  gl_FragColor = sum / all;
}`;

/** Depth of field: picks how blurred each point is from how far it lies from the glasses. */
const focusShader = /* glsl */ `
varying vec2 at;
uniform sampler2D blur0, blur1, blur2, blur3, blur4;
uniform float focus, open, falloff;
void main() {
  vec4 near = texture2D(blur2, at);
  float depth = near.g / max(near.a, .02);
  float size = 1.3 + 14. * mix(1., clamp(abs(depth - focus) * falloff + open, 0., 1.), smoothstep(.1, .8, near.a));
  float a = texture2D(blur0, at).r, b = texture2D(blur1, at).r, c = near.r, d = texture2D(blur3, at).r, e = texture2D(blur4, at).r;
  float v = size < 3. ? mix(a, b, (size - 1.3) / 1.7) : size < 6. ? mix(b, c, (size - 3.) / 3.) : size < 10. ? mix(c, d, (size - 6.) / 4.) : mix(d, e, min((size - 10.) / 5., 1.));
  gl_FragColor = vec4(v, near.a, 0, 1);
}`;

const filmShader = /* glsl */ `
varying vec2 at;
uniform sampler2D picture, glowSmall, glowLarge, noise;
uniform vec2 shift, tile;
uniform float fadeFrom, fadeTo, haze, across, power, stops[6];
uniform vec3 inks[6];
float light(vec2 p) {
  vec2 seen = texture2D(picture, p).rg;
  float v = seen.r + (texture2D(glowSmall, p).r * .6 + texture2D(glowLarge, p).r) * .42;
  if (haze > 0.) {
    // The lamp itself is never seen, only its glow in the air. He stands in front of most of it.
    vec2 away = p - vec2(across, .66);
    float broad = exp(-pow(away.x / .27, 2.) - pow(away.y / .60, 2.));
    float core = exp(-pow(away.x / .10, 2.) - pow(away.y / .34, 2.));
    v = v * (.36 + .5 * exp(-pow(away.x / .55, 2.))) + haze * ((broad + core) * .26 * (1. - .8 * seen.g) + core * .04);
  }
  return pow(clamp(v * power, 0., 1.), .92) * smoothstep(fadeTo, fadeFrom, p.y);
}
vec3 ink(float v) {
  vec3 c = inks[0];
  for (int i = 1; i < 6; i++) c = mix(c, inks[i], clamp((v - stops[i - 1]) / (stops[i] - stops[i - 1]), 0., 1.));
  return c;
}
void main() {
  // The lens spreads red and blue a little towards the edges.
  vec2 off = (at - .5) * .0014;
  vec3 c = vec3(ink(light(at - off)).r, ink(light(at)).g, ink(light(at + off)).b);
  vec4 n = (texture2D(noise, at * tile + shift) - .5) * 4.;
  float l = clamp((c.r + c.g + c.b) / 3., 0., 1.);
  gl_FragColor = vec4(c + (n.a * .8 + n.rgb * .35) * .036 * (.45 + 1.1 * sqrt(l * (1. - l))), 1.);
}`;

export interface Portrait {
  /** Takes another picture of him. */
  take(shot: Shot): void;
  light(light: Light): void;
  /** How much he moves to the music, from 0 to 1. */
  nod(amount: number): void;
  stop(): void;
}

export async function start(
  figure: HTMLElement,
  { shot: first = CLOSE_UP, light: firstLight = COLD, headphones = false, still = false } = {} as {
    shot?: Shot; light?: Light; headphones?: boolean; still?: boolean;
  },
): Promise<Portrait> {
  let taken = first;
  const gone = new AbortController();
  const canvas = figure.querySelector('canvas')!;
  ColorManagement.enabled = false;
  const renderer = new WebGLRenderer({ canvas, alpha: false, antialias: false });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setClearColor(0, 0);

  const { scene: model, animations } = await new GLTFLoader().loadAsync(modelUrl);
  const scene = new Scene().add(model);
  const lampFrom: IUniform<Vector3> = { value: new Vector3() };
  /** Where the lamps sit on the glasses. They slide with the pointer and the page. */
  const slide: IUniform<Vector2> = { value: new Vector2() };

  const skin = (from: MeshStandardMaterial): Material => {
    if (from.map) {
      from.map.colorSpace = NoColorSpace;
      from.map.generateMipmaps = false;
      from.map.minFilter = from.map.magFilter = LinearFilter;
    }
    const material = new MeshMatcapMaterial({
      color: from.color.clone().convertLinearToSRGB(),
      map: from.map,
      transparent: from.transparent,
      depthWrite: !from.transparent,
      side: DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.lampFrom = lampFrom;
      shader.fragmentShader = `uniform vec3 lampFrom;\n${shader.fragmentShader.replace('#include <opaque_fragment>', oneLamp + toLight)}`;
    };
    return material;
  };

  /** Black glass that gets pale towards the bottom, with two lamps reflected on each side. */
  const glasses = (from: MeshStandardMaterial): Material => {
    const map = from.map!;
    map.colorSpace = NoColorSpace;
    map.generateMipmaps = false;
    map.minFilter = map.magFilter = LinearFilter;
    map.wrapS = map.wrapT = ClampToEdgeWrapping;
    const material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: DoubleSide });
    material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      shader.uniforms.slide = slide;
      shader.fragmentShader =
        /* glsl */ `
        uniform vec2 slide;
        float spot(vec2 p, vec2 centre, float size) {
          vec2 d = (p - centre - slide) * vec2(178., 66.);
          d = mat2(cos(.25), sin(.25), -sin(.25), cos(.25)) * d;
          return smoothstep(1.35, .6, length(d / (size * vec2(.65, .2))));
        }
        ` +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `vec4 paint = texture2D(map, vMapUv);
             float glass = smoothstep(.10, .22, (paint.r + paint.g + paint.b) / 3.) * smoothstep(.05, .2, paint.a);
             float down = pow(clamp((vMapUv.y - .45) / .47, 0., 1.), 1.6);
             paint = mix(paint, vec4(mix(vec3(.031, .063, .078), vec3(.745, .843, .863), down), mix(.93, .62, down)), glass);
             float lamps = max(max(spot(vMapUv, vec2(.17, .40), 9.), spot(vMapUv, vec2(.64, .42), 9.)) * .95,
                               max(spot(vMapUv, vec2(.24, .52), 5.), spot(vMapUv, vec2(.72, .55), 5.)) * .6);
             paint.rgb = mix(paint.rgb, vec3(1., .925, .745), lamps * glass);
             diffuseColor = paint;`,
          )
          .replace('#include <opaque_fragment>', toLight);
    };
    return material;
  };

  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.frustumCulled = false;
    const isGlasses = /glasses/.test(part.name);
    part.material = isGlasses ? glasses(part.material) : skin(part.material);
    // Painted parts lie almost on the skin, so their order is fixed: glasses last.
    if (part.material.transparent) part.renderOrder = isGlasses ? 3 : /noseline|brow/.test(part.name) ? 2 : 1;
  });

  const head = model.getObjectByName('head')!;
  if (headphones) {
    const worn = makeHeadphones((color) => skin(new MeshStandardMaterial({ color })));
    model.add(worn);
    model.updateMatrixWorld(true);
    head.attach(worn);
  }

  const camera = new PerspectiveCamera();

  const target = (samples = 0) => new WebGLRenderTarget(1, 1, { samples, depthBuffer: samples > 0 });
  const shot = target(4);
  const blurs = [target(), target(), target(), target(), target()] as const;
  const [focused, glowSmall, glowLarge] = [target(), target(), target()];
  const spares = new Map<WebGLRenderTarget, WebGLRenderTarget>([...blurs, glowSmall, glowLarge].map((to) => [to, target()]));

  const screen = new Mesh(new PlaneGeometry(2, 2));
  screen.frustumCulled = false;
  const flat = new Camera();
  const pass = (fragmentShader: string, uniforms: Record<string, IUniform>) =>
    new ShaderMaterial({ vertexShader: screenVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  const blur = pass(blurShader, { picture: { value: null }, along: { value: new Vector2() }, cut: { value: 0 } });
  const focus = pass(focusShader, {
    ...Object.fromEntries(blurs.map((level, k) => [`blur${k}`, { value: level.texture }])),
    focus: { value: 0 },
    falloff: { value: 1 },
    open: { value: 1 },
  });
  const film = pass(filmShader, {
    picture: { value: focused.texture }, glowSmall: { value: glowSmall.texture }, glowLarge: { value: glowLarge.texture },
    noise: { value: grain() }, shift: { value: new Vector2() }, tile: { value: new Vector2() },
    fadeFrom: { value: 0 }, fadeTo: { value: -1 },
    haze: { value: 0 }, across: { value: 0 }, power: { value: 1 }, stops: { value: [] }, inks: { value: [] },
  });
  const run = (material: ShaderMaterial, to: WebGLRenderTarget | null) => {
    screen.material = material;
    renderer.setRenderTarget(to);
    renderer.render(screen, flat);
  };

  let seen = 0; // seconds on screen
  let width = 1;
  let height = 1;
  let scale = 1;
  /** Drops to half on a slow device. */
  let detail = 1;
  /** Blurs in two steps, across and down. `size` is in units of the picture. */
  const soften = (from: WebGLRenderTarget, to: WebGLRenderTarget, size: number, cut = 0) => {
    const spare = spares.get(to)!;
    blur.uniforms.picture!.value = from.texture;
    blur.uniforms.along!.value.set((size * scale) / width, 0);
    blur.uniforms.cut!.value = cut;
    run(blur, spare);
    blur.uniforms.picture!.value = spare.texture;
    blur.uniforms.along!.value.set(0, (size * scale) / height);
    blur.uniforms.cut!.value = 0;
    run(blur, to);
  };

  const draw = () => {
    renderer.setRenderTarget(shot);
    renderer.clear();
    renderer.render(scene, camera);
    // Each blur starts from the one before it, so only the difference is added.
    soften(shot, blurs[0], 1.3);
    soften(blurs[0], blurs[1], 2.7);
    soften(blurs[1], blurs[2], 5.2);
    soften(blurs[2], blurs[3], 8);
    soften(blurs[3], blurs[4], 11.2);
    run(focus, focused);
    soften(focused, glowSmall, 10, 0.72);
    soften(glowSmall, glowLarge, 36.7);
    run(film, null);
  };

  const resize = () => {
    width = figure.clientWidth;
    height = figure.clientHeight;
    if (!width || !height) return;
    const { picture, shift = 0 } = taken;
    const stacked = taken.stacked && innerWidth < taken.stacked.below ? taken.stacked : undefined;
    // Wide: the picture covers the band and keeps to its right edge. Narrow: the face fills the width and the text goes under it.
    scale = stacked ? Math.min(width / stacked.across, stacked.most) : Math.max(width / picture.width, height / picture.height);
    const full = { width: picture.width * scale, height: picture.height * scale };
    camera.setViewOffset(full.width, full.height, full.width - width - shift * scale, stacked ? 0 : (full.height - height) / 2, width, height);
    renderer.setPixelRatio(detail);
    renderer.setSize(width, height, false);
    const sizes: [WebGLRenderTarget, number][] = [
      [shot, 1], [blurs[0], 1], [blurs[1], 2], [blurs[2], 3], [blurs[3], 4], [blurs[4], 4], [focused, 1], [glowSmall, 4], [glowLarge, 8],
    ];
    for (const [to, part] of sizes) {
      const size = [Math.ceil((width * detail) / part), Math.ceil((height * detail) / part)] as const;
      to.setSize(...size);
      spares.get(to)?.setSize(...size);
    }
    film.uniforms.tile!.value.set(width / 256, height / 256);
    film.uniforms.fadeFrom!.value = stacked ? 1 - (full.height * 0.7) / height : 0;
    film.uniforms.fadeTo!.value = stacked ? 1 - (full.height * 1.1) / height : -1;
    draw();
  };

  let strength = 1; // the light eases towards it
  let tooSlow = false;
  const take = (shot: Shot) => {
    taken = shot;
    camera.fov = shot.lens;
    camera.aspect = shot.picture.width / shot.picture.height;
    camera.near = shot.near;
    camera.far = shot.far;
    camera.position.set(...shot.from);
    camera.up.set(Math.sin(shot.tilt), Math.cos(shot.tilt), 0);
    camera.lookAt(...shot.to);
    focus.uniforms.focus!.value = shot.focus;
    focus.uniforms.falloff!.value = shot.falloff;
    seen = 0;
    resize();
  };
  const setLight = ({ lamp, inks, stops, haze = 0, across = 0, power = 1 }: Light) => {
    lampFrom.value.set(...lamp).normalize();
    Object.assign(film.uniforms.haze!, { value: haze });
    Object.assign(film.uniforms.across!, { value: across });
    strength = power;
    if (still || tooSlow) film.uniforms.power!.value = power;
    Object.assign(film.uniforms.stops!, { value: stops });
    Object.assign(film.uniforms.inks!, { value: inks.map((ink) => new Vector3(...ink)) });
  };

  // Only the first moment of idle is used. This close, its sway would carry the face out of the picture.
  const mixer = new AnimationMixer(model);
  mixer.clipAction(animations.find((clip) => clip.name === 'idle')!).play();
  mixer.update(0);
  const upright = head.quaternion.clone();
  let nod = 0;
  let nodding = 0;

  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0, page: 0 };
  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    pointer.x = (event.clientX / innerWidth) * 2 - 1;
    pointer.y = (event.clientY / innerHeight) * 2 - 1;
  }, { passive: true, signal: gone.signal });

  let last = 0;
  let lastGrain = 0;
  let pace = 33; // milliseconds between frames, averaged
  let paced = 0;
  const frame = (time: number) => {
    // Film speed is enough for something this slow.
    if (time - last < 30) return;
    pace += (Math.min(time - last, 1000) - pace) * 0.1;
    if (++paced > 30 && pace > 90) {
      paced = 0;
      pace = 33;
      if (detail === 1) {
        detail = 0.5;
        resize();
      } else {
        // Still too slow, so it rests as a sharp still picture.
        tooSlow = true;
        film.uniforms.power!.value = strength;
        detail = 1;
        focus.uniforms.open!.value = 0;
        resize();
        renderer.setAnimationLoop(null);
        return;
      }
    }
    const step = Math.min((time - last) / 1000, 0.5);
    last = time;
    seen += step;
    const box = figure.getBoundingClientRect();
    const page = Math.max(-1, Math.min(1, (box.top + box.height / 2 - innerHeight / 2) / innerHeight));
    const ease = 1 - Math.exp(-step * 2.5);
    eased.x += (pointer.x - eased.x) * ease;
    eased.y += (pointer.y - eased.y) * ease;
    eased.page += (page - eased.page) * ease;

    if (!still) {
      film.uniforms.power!.value += (strength - film.uniforms.power!.value) * (1 - Math.exp(-step * 9));
      model.position.y = Math.sin(seen * 0.9) * 0.004;
      model.rotation.y = TURN + Math.sin(seen * 0.32) * 0.035 + eased.x * 0.05;
      model.rotation.x = Math.sin(seen * 0.23) * 0.008 + eased.y * 0.012;
      slide.value.set(Math.sin(seen * 0.27) * 0.018 - eased.x * 0.05, eased.page * 0.16 - eased.y * 0.05);
      nodding += (nod - nodding) * ease;
      head.quaternion.copy(upright);
      head.rotateX(Math.sin(seen * 2.4) * 0.03 * nodding);
      head.rotateZ(Math.sin(seen * 1.2) * 0.02 * nodding);
    }
    // It comes into focus when it is first seen, then the focus breathes.
    focus.uniforms.open!.value = still ? 0 : Math.exp(-seen * 1.6) + 0.05 * (1 - Math.cos(seen * 0.45));
    if (!still && time - lastGrain > 80) {
      lastGrain = time;
      film.uniforms.shift!.value.set(Math.random(), Math.random());
    }
    draw();
  };

  model.rotation.y = TURN;
  setLight(firstLight);
  take(first);
  const sized = new ResizeObserver(resize);
  sized.observe(figure);
  const visible = new IntersectionObserver(([entry]) => {
    last = performance.now();
    renderer.setAnimationLoop(entry?.isIntersecting && !tooSlow ? frame : null);
  });
  visible.observe(figure);
  figure.classList.add('is-live');

  return {
    take,
    light: (light) => {
      setLight(light);
      if (tooSlow) draw();
    },
    nod: (amount) => (nod = amount),
    stop() {
      gone.abort();
      sized.disconnect();
      visible.disconnect();
      renderer.setAnimationLoop(null);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
