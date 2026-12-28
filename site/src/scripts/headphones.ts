/** The Mii's headphones: soft plastic and few polygons, like the rest of him. In the model's own units, around his head. */
import { CatmullRomCurve3, Group, LatheGeometry, Mesh, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import type { BufferGeometry, Material } from 'three';

const profile = (points: [number, number][], sides: number) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), sides);

export function makeHeadphones(paint: (color: string) => Material) {
  const [body, cap, foam] = [paint('#5b666b'), paint('#c9cfcc'), paint('#2a3236')];
  const part = (shape: BufferGeometry, material: Material) => {
    const mesh = new Mesh(shape, material);
    mesh.frustumCulled = false;
    return mesh;
  };
  const headphones = new Group();

  for (const side of [-1, 1]) {
    const shell = part(profile([[0, 0.17], [0.17, 0.17], [0.25, 0.145], [0.285, 0.09], [0.29, 0.02], [0.27, 0]], 28), body);
    const middle = part(profile([[0, 0.182], [0.12, 0.182], [0.15, 0.17]], 24), cap);
    shell.rotation.z = middle.rotation.z = -Math.PI / 2;
    const pad = part(new TorusGeometry(0.215, 0.085, 10, 28), foam);
    pad.rotation.y = Math.PI / 2;
    pad.position.x = -0.02;
    const cup = new Group().add(shell, middle, pad);
    cup.scale.x = side;
    cup.position.set(side * 0.62, 2.6, -0.02);
    cup.rotation.y = -side * 0.1;
    headphones.add(cup);
  }

  // The band ends inside the cups and clears his hair.
  const arch = Array.from({ length: 29 }, (_, i) => {
    const at = 0.24 + ((Math.PI - 0.48) * i) / 28;
    return new Vector3(Math.cos(at) * 0.8, 2.6 + Math.sin(at) * 1.16, -0.06);
  });
  const band = part(new TubeGeometry(new CatmullRomCurve3(arch), 40, 0.055, 8), body);
  band.scale.z = 1.9;
  band.position.z = 0.06;
  return headphones.add(band);
}
