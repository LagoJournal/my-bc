/**
 * Draws the Mii the way the Wii did: colours worked out as they are shown, one small light map,
 * a low resolution picture with a vertical soft filter, and 16 bit colour.
 */
import {
  AnimationMixer, Camera, ColorManagement, DoubleSide, LinearFilter, LinearSRGBColorSpace, LoopOnce, Mesh,
  MeshMatcapMaterial, NearestFilter, NoColorSpace, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial,
  TextureLoader, Vector2, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import type { AnimationAction, MeshStandardMaterial, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import lightUrl from '../assets/mii/light.png?url';
import modelUrl from '../assets/mii/mii.glb?url';

/** Picture lines per unit of height. The character is 3.6 units tall. */
const LINES = 95;
/** What the canvas shows, in units: the feet are on its bottom edge. Matches still.webp. */
const VIEW = { width: 2.6, height: 3.8 };
const TURN = -0.3; // towards the text

const filter = /* glsl */ `
varying vec2 at;
uniform sampler2D picture;
uniform vec2 pixel;
float dither(vec2 p) {
  p = mod(floor(p), 4.);
  vec2 a = mod(p, 2.), b = floor(p / 2.);
  return (4. * mod(2. * a.x + 3. * a.y, 4.) + mod(2. * b.x + 3. * b.y, 4.) + .5) / 16.;
}
vec4 cell(vec2 c) {
  vec2 p = (c + .5) * pixel, line = vec2(0, pixel.y);
  vec4 v = texture2D(picture, p) * .5 + (texture2D(picture, p + line) + texture2D(picture, p - line)) * .25;
  vec3 levels = vec3(31, 63, 31);
  v.rgb = min(floor(v.rgb * levels + dither(c)) / levels, v.a);
  return v;
}
void main() {
  vec2 p = at / pixel - .5, c = floor(p), f = p - c;
  gl_FragColor = mix(mix(cell(c), cell(c + vec2(1, 0)), f.x), mix(cell(c + vec2(0, 1)), cell(c + 1.), f.x), f.y);
}`;

function paint(from: MeshStandardMaterial, light: Texture) {
  const map = from.map;
  if (map) {
    map.colorSpace = NoColorSpace;
    map.generateMipmaps = false;
    map.minFilter = map.magFilter = LinearFilter;
  }
  const material = new MeshMatcapMaterial({
    color: from.color.clone().convertLinearToSRGB(),
    map,
    matcap: light,
    transparent: from.transparent,
    depthWrite: !from.transparent,
    side: DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec3 lit = matcapColor.rgb * 1.4;
       outgoingLight = diffuseColor.rgb * lit + max(lit - 1., 0.) * .45;
       #include <opaque_fragment>`,
    );
  };
  return material;
}

export async function start(button: HTMLButtonElement) {
  const canvas = button.querySelector('canvas')!;
  ColorManagement.enabled = false;
  const renderer = new WebGLRenderer({ canvas, alpha: true });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setClearColor(0, 0);

  const [light, { scene: model, animations }] = await Promise.all([
    new TextureLoader().loadAsync(lightUrl),
    new GLTFLoader().loadAsync(modelUrl),
  ]);
  const scene = new Scene().add(model);
  model.rotation.y = TURN;
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.frustumCulled = false;
    part.material = paint(part.material, light);
    // Painted parts lie almost on the skin, so their order is fixed: glasses last.
    if (part.material.transparent) part.renderOrder = /glasses/.test(part.name) ? 3 : /noseline|brow/.test(part.name) ? 2 : 1;
  });

  const distance = 26;
  const camera = new PerspectiveCamera((2 * Math.atan(VIEW.height / 2 / distance) * 180) / Math.PI, VIEW.width / VIEW.height, distance - 4, distance + 4);
  camera.position.set(0, VIEW.height / 2 - 0.03, distance);

  const target = new WebGLRenderTarget(Math.round(VIEW.width * LINES), Math.round(VIEW.height * LINES), {
    samples: 4, minFilter: NearestFilter, magFilter: NearestFilter,
  });
  const screen = new Scene().add(
    new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: { picture: { value: target.texture }, pixel: { value: new Vector2(1 / target.width, 1 / target.height) } },
        vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: filter,
        depthTest: false,
      }),
    ),
  );
  const flat = new Camera();

  const mixer = new AnimationMixer(model);
  const action = (name: string) => mixer.clipAction(animations.find((clip) => clip.name === name)!);
  const idle = action('idle');
  const wave = action('wave').setLoop(LoopOnce, 1);
  wave.clampWhenFinished = true;
  let now: AnimationAction = idle.play();
  const play = (next: AnimationAction) => {
    if (next === now) return;
    next.reset().crossFadeFrom(now, 0.3, false).play();
    now = next;
  };
  mixer.addEventListener('finished', () => play(idle));
  button.addEventListener('click', () => play(wave));

  const draw = () => {
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(screen, flat);
  };
  new ResizeObserver(() => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(button.clientWidth, button.clientHeight, false);
    draw();
  }).observe(button);

  let last = 0;
  const frame = (time: number) => {
    mixer.update(Math.min((time - last) / 1000, 0.1));
    last = time;
    draw();
  };
  let greeted = false;
  // Runs only while it can be seen. The first time most of it shows, it waves.
  new IntersectionObserver(
    ([entry]) => {
      renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
      if (!greeted && entry.intersectionRatio > 0.6) {
        greeted = true;
        play(wave);
      }
    },
    { threshold: [0, 0.65] },
  ).observe(button);
  mixer.update(0);
  draw();
  button.classList.add('is-live');
}
