/**
 * Agustín's Mii behind the jar. The motions are made in Blender; this picks which one plays and blends between them.
 * One lamp from the side, then a lens and film pass: soft focus, cold shadows and warm highlights, a little grain.
 */
import {
  AnimationMixer, Camera, ColorManagement, DoubleSide, LinearFilter, LinearSRGBColorSpace, LoopOnce, LoopRepeat, Mesh,
  MeshMatcapMaterial, NoColorSpace, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, ShaderMaterial,
  TextureLoader, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import type { AnimationAction, MeshStandardMaterial, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import lightUrl from '../assets/jar/light.png?url';
import modelUrl from '../assets/jar/mii.glb?url';

/** What he keeps doing. */
export type Mood = 'gone' | 'peeking' | 'hold' | 'look' | 'wait';
/** What he does once. */
export type Moment = 'hello' | 'cheer' | 'shrug';
type Clip = Mood | Moment | 'peek' | 'climb' | 'rise' | 'duck' | 'unpeek';

const LOOPS = ['peeking', 'hold', 'look', 'wait'];
/** Picture lines per unit of height. The character is 3.6 units tall. */
const LINES = 120;
/** What the canvas shows, in the model's units. `.jar-mii` in jar.css has the same shape. */
const VIEW = { width: 3.4, height: 5, bottom: -0.63 };
/** Hands higher than this are clear of the jar's rim. */
const OVER_RIM = 2.03;
/** From the wrist to the middle of the hand. */
const PALM = 0.11;

const filter = /* glsl */ `
varying vec2 at;
uniform sampler2D picture;
uniform vec2 pixel;
uniform float grain;
float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - .5; }
void main() {
  vec4 v = texture2D(picture, at) * .28;
  for (int i = 0; i < 8; i++) {
    float turn = float(i) * .7854;
    v += texture2D(picture, at + vec2(cos(turn), sin(turn)) * pixel * (i % 2 == 0 ? .9 : 1.7)) * .09;
  }
  vec3 c = v.rgb / max(v.a, .001);
  float light = dot(c, vec3(.3, .55, .15));
  c = mix(vec3(light), c, .86);
  c = mix(c + vec3(.0, .022, .03) * (1. - light), c * vec3(1.04, 1., .9), smoothstep(.2, .8, light));
  c += noise(floor(at / pixel * 1.4) + grain) * .06;
  gl_FragColor = vec4(clamp(c, 0., 1.) * v.a, v.a);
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

/** `behind` shows him behind the glass. `front` shows only his hands, once they are over the rim. */
export async function start(behind: HTMLCanvasElement, front: HTMLCanvasElement, still: boolean) {
  ColorManagement.enabled = false;
  const renderer = new WebGLRenderer({ canvas: behind, alpha: true });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setClearColor(0, 0);
  const [light, { scene: model, animations }] = await Promise.all([
    new TextureLoader().loadAsync(lightUrl),
    new GLTFLoader().loadAsync(modelUrl),
  ]);

  const scene = new Scene().add(model);
  const parts: Mesh[] = [];
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.frustumCulled = false;
    part.material = paint(part.material, light);
    // Painted parts lie almost on the skin, so their order is fixed: glasses last.
    if (part.material.transparent) part.renderOrder = /glasses/.test(part.name) ? 3 : /noseline|brow/.test(part.name) ? 2 : 1;
    parts.push(part);
  });
  const bone = (name: string) => model.getObjectByName(name)!;
  const head = bone('head');
  /** `over` once a hand has gone over the rim, to the front of the glass. */
  const hands = ['L', 'R'].map((side) => ({ wrist: bone(`hand${side}`), part: bone(`anorak__hand${side}`), over: false }));

  const distance = 26;
  const camera = new PerspectiveCamera(
    (2 * Math.atan(VIEW.height / 2 / distance) * 180) / Math.PI, VIEW.width / VIEW.height, distance - 4, distance + 4,
  );
  camera.position.set(0, VIEW.bottom + VIEW.height / 2, distance);
  const target = new WebGLRenderTarget(Math.round(VIEW.width * LINES), Math.round(VIEW.height * LINES), {
    samples: 4, minFilter: LinearFilter, magFilter: LinearFilter,
  });
  const grain = { value: 0 };
  const screen = new Scene().add(
    new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: { grain, picture: { value: target.texture }, pixel: { value: new Vector2(1 / target.width, 1 / target.height) } },
        vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: filter,
        depthTest: false,
      }),
    ),
  );
  const flat = new Camera();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(behind.clientWidth, behind.clientHeight, false);
  front.width = behind.width;
  front.height = behind.height;
  const frontPicture = front.getContext('2d')!;

  const mixer = new AnimationMixer(model);
  const actions = new Map<string, AnimationAction>();
  for (const clip of animations) {
    const action = mixer.clipAction(clip);
    if (LOOPS.includes(clip.name)) action.setLoop(LoopRepeat, Infinity);
    else action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    actions.set(clip.name, action);
  }

  let mood: Mood = 'gone';
  let playing: AnimationAction | undefined;
  let queue: Clip[] = [];

  const playNext = (fade: number) => {
    const name = queue.shift();
    const action = name && actions.get(name);
    if (!action || action === playing) return;
    action.reset().setEffectiveWeight(1).play();
    if (playing) action.crossFadeFrom(playing, fade, false);
    playing = action;
  };
  /** Coming up from behind the jar is never cut short. */
  const arriving = () => playing !== undefined && (playing === actions.get('rise') || playing === actions.get('climb'));
  mixer.addEventListener('finished', ({ action }) => {
    if (action !== playing) return;
    if (queue.length) playNext(0.16);
    else if (mood === 'gone') stop();
  });

  const picture = () => {
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(screen, flat);
  };
  const draw = () => {
    frontPicture.clearRect(0, 0, front.width, front.height);
    const inFront = hands.filter(({ over }) => over).map(({ part }) => part);
    if (inFront.length) {
      parts.forEach((part) => (part.visible = inFront.includes(part)));
      picture();
      frontPicture.drawImage(behind, 0, 0);
      parts.forEach((part) => (part.visible = true));
    }
    picture();
  };

  // His head follows whatever is interesting, on top of the motion that is playing.
  const interest = { x: 0, y: 0 };
  const turned = { x: 0, y: 0 };
  const animated = head.quaternion.clone();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const side = new Vector3(1, 0, 0);
  const place = new Vector3();

  const advance = (seconds: number) => {
    head.quaternion.copy(animated);
    mixer.update(seconds);
    animated.copy(head.quaternion);
    grain.value = Math.floor(performance.now() / 80) % 50;
    const ease = 1 - Math.exp(-seconds * 7);
    turned.x += (interest.x - turned.x) * ease;
    turned.y += (interest.y - turned.y) * ease;
    head.quaternion.multiply(turn.setFromAxisAngle(up, turned.x)).multiply(turn.setFromAxisAngle(side, turned.y));
    model.updateMatrixWorld(true);
    // The hands change sides of the glass only while they are above it, so the change can't be seen.
    for (const hand of hands) {
      const { y } = hand.wrist.localToWorld(place.set(0, PALM, 0));
      if (y > OVER_RIM) hand.over = mood !== 'gone';
      else if (y < 0) hand.over = false;
    }
    if (playing) draw();
  };

  let last = 0;
  let running = false;
  const frame = (time: number) => {
    advance(last ? Math.min((time - last) / 1000, 0.05) : 0);
    last = time;
  };
  const run = () => {
    if (running) return;
    running = true;
    last = 0;
    renderer.setAnimationLoop(frame);
  };
  function stop() {
    running = false;
    renderer.setAnimationLoop(null);
    mixer.stopAllAction();
    playing = undefined;
    hands.forEach((hand) => (hand.over = false));
    renderer.clear();
    frontPicture.clearRect(0, 0, front.width, front.height);
  }

  /** The motions that lead from one mood to another. */
  const way = (from: Mood, to: Mood): Clip[] => {
    if (to === 'gone') return [from === 'peeking' ? 'unpeek' : 'duck'];
    if (to === 'peeking') return ['peek', 'peeking'];
    if (from === 'gone') return ['rise', to];
    if (from === 'peeking') return ['climb', to];
    return [to];
  };

  return {
    /** Changes his mood. */
    be(to: Mood) {
      if (to === mood) return;
      const from = mood;
      mood = to;
      interest.x = interest.y = 0;
      if (still) {
        // Reduced motion: he is simply there, or not.
        stop();
        if (to === 'gone') return;
        queue = [to];
        playNext(0);
        hands.forEach((hand) => (hand.over = true));
        advance(0);
        return;
      }
      if (arriving() && to !== 'gone') {
        queue = [to];
        return;
      }
      queue = way(from, to);
      playNext(queue.length > 1 || to === 'gone' ? 0.12 : 0.35);
      run();
    },
    /** Something he does once before he goes back to holding the jar. */
    do(moment: Moment) {
      if (still || mood === 'gone' || mood === 'peeking') return;
      mood = 'hold';
      queue = [moment, 'hold'];
      if (!arriving()) playNext(0.14);
    },
    /** Where to look, from -1 to 1: left to right, and up to down. */
    follow(x: number, y: number) {
      interest.x = Math.max(-1, Math.min(1, x)) * 0.3;
      interest.y = Math.max(-1, Math.min(1, y)) * 0.16;
    },
    /** For checking still pictures: moves the clock by hand. */
    step(seconds: number) {
      renderer.setAnimationLoop(null);
      advance(seconds);
    },
  };
}
export type JarMii = Awaited<ReturnType<typeof start>>;
