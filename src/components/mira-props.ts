// The small objects Mira holds up while she teaches. Each is built from simple shapes, about half a unit across, centred on its own middle.
import {
  BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Shape, ShapeGeometry, SphereGeometry, TorusGeometry, type BufferGeometry, type Material,
} from 'three';

export const PROPS = ['cards', 'calculator', 'envelope', 'phone', 'picture', 'magnifier', 'bubble', 'bulb', 'warning', 'lock', 'shield', 'globe', 'star', 'rocket'] as const;
export type PropName = typeof PROPS[number];

const matte = (color: number, glow = 0) => new MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, emissive: color, emissiveIntensity: glow });
const flat = (color: number, opacity = 1) => new MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity, side: DoubleSide });
function part(geo: BufferGeometry, material: Material, x = 0, y = 0, z = 0, rz = 0) { const m = new Mesh(geo, material); m.position.set(x, y, z); m.rotation.z = rz; return m; }
const box = (w: number, h: number, d: number, m: Material, x = 0, y = 0, z = 0, rz = 0) => part(new BoxGeometry(w, h, d), m, x, y, z, rz);
const disc = (r: number, m: Material, x = 0, y = 0, z = 0) => part(new CircleGeometry(r, 28), m, x, y, z);
const ball = (r: number, m: Material, x = 0, y = 0, z = 0) => part(new SphereGeometry(r, 24, 16), m, x, y, z);
/** A flat outline given as points, made into a thick slab with softened edges. */
function slab(points: [number, number][], depth: number, m: Material) {
  const s = new Shape(); points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
  const geo = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 12 });
  geo.translate(0, 0, -depth / 2);
  return new Mesh(geo, m);
}

const WHITE = 0xf6f4ee, NIGHT = 0x232b47, MINT = 0x6ee7b0, GOLD = 0xffcb6b, PINK = 0xff8fa3, BLUE = 0x4fa3f7, ACCENT = 0x5b58f5, RED = 0xf2665a;

const BUILD: Record<PropName, () => Mesh[]> = {
  // three example cards, fanned
  cards: () => [box(0.3, 0.4, 0.02, matte(PINK), -0.13, -0.01, -0.03, 0.3), box(0.3, 0.4, 0.02, matte(GOLD), 0, 0.02, 0, 0), box(0.3, 0.4, 0.02, matte(MINT), 0.13, -0.01, 0.03, -0.3),
    disc(0.06, flat(0xffffff), 0.13, 0.03, 0.045)],
  calculator: () => [box(0.38, 0.52, 0.07, matte(NIGHT)), box(0.3, 0.12, 0.012, flat(0xbff3da), 0, 0.16, 0.038),
    ...[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => box(0.075, 0.065, 0.02, matte(r === 2 && c === 2 ? 0xff9f4a : 0xdfe3f2), -0.1 + c * 0.1, 0.03 - r * 0.095, 0.04)))],
  envelope: () => [box(0.54, 0.36, 0.04, matte(WHITE)), box(0.34, 0.016, 0.012, matte(0xb9b2a0), -0.13, 0.065, 0.024, -0.62), box(0.34, 0.016, 0.012, matte(0xb9b2a0), 0.13, 0.065, 0.024, 0.62),
    disc(0.045, flat(RED), 0, -0.03, 0.026)],
  phone: () => [box(0.3, 0.54, 0.045, matte(NIGHT)), box(0.25, 0.47, 0.006, flat(0x7fb4ff), 0, 0, 0.026), box(0.16, 0.03, 0.004, flat(0xffffff), 0, 0.12, 0.031), box(0.16, 0.03, 0.004, flat(0xffffff, 0.7), 0, 0.05, 0.031),
    disc(0.045, flat(0xffffff), 0, -0.1, 0.031)],
  picture: () => {
    const hill = new Shape(); hill.moveTo(-0.21, -0.15); hill.lineTo(-0.06, 0.04); hill.lineTo(0.03, -0.06); hill.lineTo(0.1, 0.0); hill.lineTo(0.21, -0.15); hill.closePath();
    return [box(0.52, 0.42, 0.04, matte(WHITE)), box(0.44, 0.34, 0.006, flat(0x9ad8ff), 0, 0, 0.022), part(new ShapeGeometry(hill), flat(0x3fbf86), 0, -0.02, 0.027), disc(0.045, flat(GOLD), 0.12, 0.08, 0.027)];
  },
  magnifier: () => {
    const handle = part(new CylinderGeometry(0.03, 0.035, 0.24, 14), matte(NIGHT), 0.2, -0.2, 0, Math.PI / 4);
    return [part(new TorusGeometry(0.17, 0.032, 14, 40), matte(GOLD), -0.04, 0.05), disc(0.15, flat(0xbfe6ff, 0.38), -0.04, 0.05), handle];
  },
  bubble: () => {
    const tail = part(new ConeGeometry(0.07, 0.14, 4), matte(WHITE), -0.14, -0.2, 0, Math.PI + 0.5);
    return [box(0.56, 0.34, 0.09, matte(WHITE), 0, 0.02), tail, ...[-0.13, 0, 0.13].map((x) => ball(0.04, flat(ACCENT), x, 0.02, 0.05))];
  },
  bulb: () => [ball(0.19, matte(0xffd76b, 0.75), 0, 0.06), part(new CylinderGeometry(0.085, 0.07, 0.13, 18), matte(0x9aa3c0), 0, -0.16), part(new CylinderGeometry(0.05, 0.03, 0.05, 14), matte(NIGHT), 0, -0.25)],
  warning: () => [slab([[0, 0.25], [0.27, -0.2], [-0.27, -0.2]], 0.06, matte(GOLD, 0.15)), box(0.05, 0.17, 0.012, flat(NIGHT), 0, 0.02, 0.05), disc(0.03, flat(NIGHT), 0, -0.12, 0.057)],
  lock: () => [part(new TorusGeometry(0.11, 0.032, 12, 28, Math.PI), matte(0xb5bdd6), 0, 0.07), box(0.36, 0.28, 0.11, matte(GOLD), 0, -0.08), disc(0.04, flat(NIGHT), 0, -0.06, 0.057), box(0.03, 0.08, 0.004, flat(NIGHT), 0, -0.11, 0.057)],
  shield: () => [slab([[0, 0.27], [0.23, 0.18], [0.21, -0.04], [0.12, -0.19], [0, -0.27], [-0.12, -0.19], [-0.21, -0.04], [-0.23, 0.18]], 0.07, matte(MINT, 0.12)),
    box(0.035, 0.12, 0.012, flat(0xffffff), -0.065, -0.035, 0.055, 0.75), box(0.035, 0.22, 0.012, flat(0xffffff), 0.045, 0.0, 0.055, -0.6)],
  globe: () => {
    const ring = (rx: number, ry: number) => { const m = part(new TorusGeometry(0.222, 0.008, 8, 48), flat(0xffffff, 0.85)); m.rotation.set(rx, ry, 0); return m; };
    return [ball(0.22, matte(BLUE, 0.1)), ring(Math.PI / 2, 0), ring(0, 0), ring(0, Math.PI / 2.6), ring(0, -Math.PI / 2.6)];
  },
  star: () => [slab(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.125 : 0.29, a = Math.PI / 2 + (i * Math.PI) / 5; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number]; }), 0.08, matte(0xffd76b, 0.45))],
  rocket: () => {
    const fin = (a: number) => { const f = box(0.02, 0.13, 0.12, matte(RED), Math.sin(a) * 0.1, -0.14, Math.cos(a) * 0.1); f.rotation.y = a; return f; };
    return [part(new CylinderGeometry(0.095, 0.095, 0.3, 20), matte(WHITE)), part(new ConeGeometry(0.095, 0.17, 20), matte(RED), 0, 0.235), disc(0.045, flat(0x7fb4ff), 0, 0.04, 0.096),
      fin(0), fin((Math.PI * 2) / 3), fin((Math.PI * 4) / 3), part(new ConeGeometry(0.065, 0.2, 14), flat(0xffa53d), 0, -0.25, 0, Math.PI)];
  },
};

/** Builds one object. The rocket leans as if taking off. */
export function makeProp(name: PropName) {
  const g = new Group();
  g.add(...BUILD[name]());
  if (name === 'rocket') g.rotation.z = -0.5;
  g.userData.name = name;
  return g;
}
export function disposeProp(g: Group) { g.traverse((o) => { const m = o as Mesh; m.geometry?.dispose?.(); (m.material as Material | undefined)?.dispose?.(); }); }
