/**
 * Agustín's Mii in the gallery, seen from behind and out of focus. He sits in front of the wall of channels and
 * looks at the one the reader points at, then stands in front of the open print. Same ink and film as the close up.
 */
import {
  Camera, ColorManagement, DoubleSide, LinearFilter, LinearSRGBColorSpace, Mesh, MeshMatcapMaterial, NoColorSpace,
  PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import type { IUniform, MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import modelUrl from '../assets/mii/mii.glb?url';
import { blurShader, COLD, grain, screenVertex } from './mii';

/** Seated in front of the wall, or standing at a print. */
export type Place = 'wall' | 'print';

/** `inset` is from the edge of the window he leans on. Everything in the model's units. */
const PLACES = {
  wall: { side: 1, inset: 0.3, up: -1.3, away: 0, turn: Math.PI + 0.35 },
  print: { side: -1, inset: 0.1, up: -0.5, away: 0, turn: Math.PI - 0.62 },
};
/** On a tall window he stands farther away and lower. */
const TALL = {
  wall: { side: 1, inset: 0.1, up: -2.0, away: -1.4, turn: Math.PI + 0.35 },
  print: { side: -1, inset: 0.16, up: -1.72, away: -1.2, turn: Math.PI - 0.62 },
};
const LENS = 31;
const DISTANCE = 3.4;

const filmShader = /* glsl */ `
varying vec2 at;
uniform sampler2D picture, noise;
uniform vec2 tile, shift;
uniform vec3 inks[6];
uniform float stops[6];
void main() {
  vec4 seen = texture2D(picture, at);
  float v = pow(clamp(seen.r / max(seen.a, .02), 0., 1.), .95);
  vec3 c = inks[0];
  for (int i = 1; i < 6; i++) c = mix(c, inks[i], clamp((v - stops[i - 1]) / (stops[i] - stops[i - 1]), 0., 1.));
  vec4 n = (texture2D(noise, at * tile + shift) - .5) * 4.;
  c = clamp(c + (n.a * .8 + n.rgb * .35) * .026 * (.45 + 1.1 * sqrt(v * (1. - v))), 0., 1.);
  gl_FragColor = vec4(c * seen.a, seen.a);
}`;

export async function visit(canvas: HTMLCanvasElement, still: boolean) {
  ColorManagement.enabled = false;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setClearColor(0, 0);

  const { scene: model } = await new GLTFLoader().loadAsync(modelUrl);
  const scene = new Scene().add(model);
  const lampFrom: IUniform<Vector3> = { value: new Vector3() };

  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.frustumCulled = false;
    const { map, color, transparent } = part.material as MeshStandardMaterial;
    if (map) {
      map.colorSpace = NoColorSpace;
      map.generateMipmaps = false;
      map.minFilter = map.magFilter = LinearFilter;
    }
    const material = new MeshMatcapMaterial({ color: color.clone().convertLinearToSRGB(), map, transparent, depthWrite: !transparent, side: DoubleSide });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.lampFrom = lampFrom;
      // The wall lights him from the front, so from behind he is dark with one bright edge.
      shader.fragmentShader = `uniform vec3 lampFrom;\n${shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        vec2 facingAt = (uv - .5) / .495;
        float front = sqrt(max(0., 1. - dot(facingAt, facingAt)));
        float facing = max(0., (dot(vec3(facingAt, front), lampFrom) + .2) / 1.2);
        float edge = max(0., dot(facingAt, normalize(lampFrom.xy)) - .62) / .38 * (1. - front);
        float lamp = 1.2 * (.05 + pow(facing, 1.7)) + edge;
        outgoingLight = vec3(dot(diffuseColor.rgb, vec3(.45, .42, .13)) * lamp + edge * .35);
        #include <opaque_fragment>`,
      )}`;
    };
    part.material = material;
    if (transparent) part.renderOrder = /glasses/.test(part.name) ? 3 : /noseline|brow/.test(part.name) ? 2 : 1;
  });

  const camera = new PerspectiveCamera(LENS, 1, 0.1, 20);
  camera.position.set(0, 2.55, DISTANCE);
  const head = model.getObjectByName('head')!;
  const upright = head.quaternion.clone();

  const [shot, soft, softer] = [new WebGLRenderTarget(1, 1, { samples: 4 }), new WebGLRenderTarget(1, 1), new WebGLRenderTarget(1, 1)];
  const screen = new Mesh(new PlaneGeometry(2, 2));
  screen.frustumCulled = false;
  const flat = new Camera();
  const pass = (fragmentShader: string, uniforms: Record<string, IUniform>) =>
    new ShaderMaterial({ vertexShader: screenVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  const blur = pass(blurShader, { picture: { value: null }, along: { value: new Vector2() }, cut: { value: 0 } });
  const film = pass(filmShader, {
    picture: { value: softer.texture }, noise: { value: grain() }, tile: { value: new Vector2() }, shift: { value: new Vector2() },
    inks: { value: COLD.inks.map((ink) => new Vector3(...ink)) }, stops: { value: COLD.stops },
  });
  const run = (material: ShaderMaterial, to: WebGLRenderTarget | null) => {
    screen.material = material;
    renderer.setRenderTarget(to);
    renderer.clear();
    renderer.render(screen, flat);
  };

  let width = 1;
  let height = 1;
  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // He is out of focus, so half the pixels are enough until the grain goes on.
    [shot, soft, softer].forEach((target) => target.setSize(Math.ceil(width / 2), Math.ceil(height / 2)));
    film.uniforms.tile!.value.set(width / 256, height / 256);
  };

  let place: Place = 'wall';
  const target = { x: 0, y: 0 };
  const now = { x: 0, up: 0, away: 0, turn: 0, yaw: 0, pitch: 0, lamp: 0 };
  const aim = () => {
    const tall = width < height;
    const { side, inset, up, away, turn } = (tall ? TALL : PLACES)[place];
    const reach = (DISTANCE - away) * Math.tan((LENS * Math.PI) / 360);
    const x = side * (reach * camera.aspect - inset);
    const seenAt = x / (reach * camera.aspect);
    return {
      x, up, away, turn, lamp: -side,
      yaw: Math.max(-0.6, Math.min(0.6, (seenAt - target.x) * 0.34)),
      pitch: Math.max(-0.2, Math.min(0.35, target.y * 0.18)),
    };
  };
  const settle = (ease: number) => {
    const to = aim();
    (Object.keys(now) as (keyof typeof now)[]).forEach((key) => (now[key] += (to[key] - now[key]) * ease));
  };

  const draw = (seen: number) => {
    model.position.set(now.x, now.up + (still ? 0 : Math.sin(seen * 0.9) * 0.008), now.away);
    model.rotation.y = now.turn + (still ? 0 : Math.sin(seen * 0.32) * 0.03);
    head.quaternion.copy(upright);
    head.rotateY(now.yaw);
    head.rotateX(-now.pitch);
    lampFrom.value.set(0.75 * now.lamp, 0.6, -0.05).normalize();
    renderer.setRenderTarget(shot);
    renderer.clear();
    renderer.render(scene, camera);
    const size = Math.min(width, height) / 105;
    blur.uniforms.picture!.value = shot.texture;
    blur.uniforms.along!.value.set(size / width, 0);
    run(blur, soft);
    blur.uniforms.picture!.value = soft.texture;
    blur.uniforms.along!.value.set(0, size / height);
    run(blur, softer);
    run(film, null);
  };

  let seen = 0;
  let last = 0;
  let lastGrain = 0;
  const frame = (time: number) => {
    if (time - last < 30) return;
    const step = Math.min((time - last) / 1000, 0.2);
    last = time;
    seen += step;
    settle(still ? 1 : 1 - Math.exp(-step * 3.2));
    if (!still && time - lastGrain > 80) {
      lastGrain = time;
      film.uniforms.shift!.value.set(Math.random(), Math.random());
    }
    draw(seen);
  };

  resize();
  settle(1);
  const sized = new ResizeObserver(resize);
  sized.observe(canvas);
  const visible = new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry?.isIntersecting ? frame : null));
  visible.observe(canvas);

  return {
    goTo: (to: Place) => (place = to),
    /** Where he looks, from -1 to 1 across the window and up it. */
    look: (x: number, y: number) => Object.assign(target, { x, y }),
    stop() {
      sized.disconnect();
      visible.disconnect();
      renderer.setAnimationLoop(null);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
