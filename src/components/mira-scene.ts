// Mira's 3D scene. Loaded on demand so the first screen does not wait for three.js.
import {

  ACESFilmicToneMapping, AdditiveBlending, NormalBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Clock, Color, DirectionalLight, DoubleSide,
  Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Quaternion,
  RepeatWrapping, SRGBColorSpace, Scene, SphereGeometry, Sprite, SpriteMaterial, Texture, TextureLoader, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { PROPS, disposeProp, makeProp, type PropName } from './mira-props';
export { PROPS, type PropName } from './mira-props';

/** How Mira feels for a while. It sets her eyes, the light on her antenna and how she holds herself. */
export type Mood = 'idle' | 'listening' | 'thinking' | 'speaking' | 'happy' | 'soft' | 'sleepy';
/** Something Mira does once, then goes back to her mood. */
export type Reaction = 'celebrate' | 'cheer' | 'oops' | 'wave' | 'giggle' | 'nod' | 'wink' | 'dance' | 'point';
type Eyes = 'plain' | 'happy' | 'soft' | 'sleepy' | 'think' | 'star' | 'wink';

const ACTS: Record<Reaction, { secs: number; eyes: Eyes }> = {
  celebrate: { secs: 2.6, eyes: 'star' }, cheer: { secs: 1.2, eyes: 'happy' }, oops: { secs: 1.6, eyes: 'soft' }, wave: { secs: 2.0, eyes: 'happy' },
  giggle: { secs: 0.8, eyes: 'happy' }, nod: { secs: 0.9, eyes: 'plain' }, wink: { secs: 0.9, eyes: 'wink' }, dance: { secs: 3.6, eyes: 'star' }, point: { secs: 2.4, eyes: 'happy' },
};
const MOOD_EYES: Record<Mood, Eyes> = { idle: 'plain', listening: 'plain', thinking: 'think', speaking: 'plain', happy: 'happy', soft: 'soft', sleepy: 'sleepy' };
// the antenna light: colour and how strongly it shows; idle leaves the antenna as it was made
const MOOD_LIGHT: Record<Mood, [number, number]> = { idle: [0xc9b8ff, 0], listening: [0x6ee7b0, 0.75], thinking: [0xffcb6b, 0.85], speaking: [0xc9b8ff, 0.5], happy: [0x6ee7b0, 0.8], soft: [0xffb38a, 0.7], sleepy: [0x8f8df7, 0.25] };
const ease = (x: number) => x * x * (3 - 2 * x);   // 0..1, slow at both ends
const DEG = Math.PI / 180;

/** The shapes her eyes can take, drawn once as small glowing pictures. */
function eyeGlyph(kind: Exclude<Eyes, 'plain' | 'wink'>) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = g.strokeStyle = '#F1F2FF'; g.shadowColor = '#B9BBFB'; g.shadowBlur = 10; g.lineCap = 'round'; g.lineJoin = 'round';
  if (kind === 'happy') { g.lineWidth = 17; g.beginPath(); g.arc(64, 84, 32, Math.PI * 1.14, Math.PI * 1.86); g.stroke(); }
  else if (kind === 'sleepy') { g.lineWidth = 13; g.beginPath(); g.arc(64, 44, 30, Math.PI * 0.22, Math.PI * 0.78); g.stroke(); }
  else if (kind === 'think') { g.beginPath(); g.ellipse(78, 46, 17, 25, 0, 0, Math.PI * 2); g.fill(); }
  else if (kind === 'soft') {   // a full eye with a gently lowered lid, sloping down to the outside
    g.beginPath(); g.ellipse(64, 70, 21, 34, 0, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.shadowBlur = 0; g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 0); g.lineTo(128, 44); g.lineTo(0, 66); g.closePath(); g.fill();
  } else {   // star
    g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 17 : 40, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r); }
    g.closePath(); g.fill();
  }
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace;
  return map;
}

interface MeshFile {
  position: string; normal: string; uv: string; index: string;
  eyes: { center: number[]; normal: number[]; w: number; h: number }[];
  visorColor: number[];
  mouth?: { center: number[]; normal: number[] } | null;
}

const BASE = '/mira/';
const decode = (b64: string) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
const texture = (file: string, srgb = false) => new Promise<Texture>((ok, bad) =>
  new TextureLoader().load(BASE + file, (t) => { t.flipY = false; t.wrapS = t.wrapT = RepeatWrapping; if (srgb) t.colorSpace = SRGBColorSpace; t.anisotropy = 4; ok(t); }, undefined, bad));

// Where the round light sits on her chest, in the model's own measurements.
const BADGE = { center: [0, -0.245, 0.44] as [number, number, number], normal: [0, 0.12, 1] as [number, number, number], radius: 0.135 };

export class MiraScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(28, 1, 0.1, 50);
  private rig = new Group();
  private glow = new PointLight(0xc9b8ff, 0.6, 4);
  private shadow: Mesh;
  private lids: Mesh[] = [];
  private faces: { cover: Mesh; glyph: Mesh; left: boolean }[] = [];   // one per eye: a patch over the painted eye, and the shape shown on it
  private glyphs = new Map<string, Texture>();
  private eyes: Eyes = 'plain'; private popT = 0;
  private arms = new Vector2(0, 0); private armTo = new Vector2(0, 0);   // how far each arm is raised, in radians: x her right (our left), y her left
  private bulb?: Mesh; private halo?: Sprite; private light = new Color(0xc9b8ff); private lightOn = 0;
  private mood: Mood = 'idle'; private act?: { name: Reaction; t: number }; private idle = 0; private taps = 0; private lastTap = 0; private downX = 0; private downY = 0;
  private want: PropName | null = null; private held?: { g: Group; name: PropName; age: number; out: number }; private propGlow?: Sprite;
  /** Called when a celebration starts, so the page can throw confetti. */
  onParty?: () => void;
  private mouth?: Mesh;
  private model?: Mesh; private badge?: Mesh;
  private loud = 0; private mouthOpen = 0;
  private material?: MeshPhysicalMaterial;
  private clock = new Clock();
  private observer: ResizeObserver;
  private env = 0; private hopT = 0; private yaw = 0; private pitch = 0; private yawTo = 0; private pitchTo = 0;
  private dragYaw = 0; private dragging = false; private lastX = 0; private nextBlink = 2; private blinkT = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  speaking = false;
  /** Resolves when Mira is on screen. Rejects if the model cannot load. */
  ready: Promise<void>;

  /** `closeup` frames her head and shoulders, for conversations. */
  /** `onLight`: she stands on a light page instead of her dark stage, so glows are painted rather than added, and she casts no shadow. */
  constructor(private host: HTMLElement, private canvas: HTMLCanvasElement, private closeup = false, private onLight = false) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });   // throws without WebGL
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene.add(new HemisphereLight(0xdfe3ff, 0x1a2140, 1.3));
    const key = new DirectionalLight(0xffffff, 2.2); key.position.set(2.5, 4, 4); this.scene.add(key);
    const rim = new DirectionalLight(0x8f8df7, 2.4); rim.position.set(-3, 2.5, -3.5); this.scene.add(rim);
    this.glow.position.set(0, -0.1, 1.2); this.scene.add(this.glow);

    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!; const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, 'rgba(0,0,0,.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    this.shadow = new Mesh(new PlaneGeometry(2.6, 2.6), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = -1; this.shadow.visible = !onLight; this.scene.add(this.shadow);
    this.rig.position.y = -1; this.scene.add(this.rig);

    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(host); this.resize();
    host.addEventListener('pointermove', this.onMove); host.addEventListener('pointerleave', this.onLeave);
    canvas.addEventListener('pointerdown', this.onDown); canvas.addEventListener('pointerup', this.onUp); canvas.addEventListener('pointercancel', this.onUp);

    this.ready = this.load();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /** One spoken word or a burst of loudness: 0..1. */
  kick(amount = 1) { this.env = Math.max(this.env, Math.min(1, amount)); }
  /** How loud Mira's voice is right now, 0..1. Call every frame while audio plays. */
  level(v: number) { this.loud = Math.max(0, Math.min(1, v)); }
  hop() { this.hopT = 1; }
  /** How she feels until told otherwise. */
  setMood(mood: Mood) { this.mood = mood; this.idle = 0; }
  /** Something she does once. A celebration is never cut short by a smaller reaction. */
  react(name: Reaction) {
    const big = (n?: Reaction) => n === 'celebrate' || n === 'dance';
    if (this.act && big(this.act.name) && !big(name)) return;
    this.act = { name, t: 0 }; this.idle = 0;
    if (!this.calm && (name === 'celebrate' || name === 'cheer' || name === 'wave' || name === 'dance')) this.hopT = 1;
    if (big(name) && !this.calm) this.onParty?.();
  }

  /** The object she holds up beside her, or null for empty hands. One object at a time: the old one pops away first. */
  show(name: PropName | null) { this.want = name && PROPS.includes(name) ? name : null; this.idle = 0; }

  dispose() {
    this.renderer.setAnimationLoop(null); this.observer.disconnect();
    this.host.removeEventListener('pointermove', this.onMove); this.host.removeEventListener('pointerleave', this.onLeave);
    this.canvas.removeEventListener('pointerdown', this.onDown); this.canvas.removeEventListener('pointerup', this.onUp); this.canvas.removeEventListener('pointercancel', this.onUp);
    if (this.held) disposeProp(this.held.g);
    this.scene.traverse((o) => { const m = o as Mesh; m.geometry?.dispose?.(); });
    this.renderer.dispose();
  }

  private async load() {
    const [file, color, orm, normal, sheen, emissive] = await Promise.all([
      fetch(BASE + 'mesh.json').then((r) => { if (!r.ok) throw new Error('mesh'); return r.json() as Promise<MeshFile>; }),
      texture('color.jpg', true), texture('orm.jpg'), texture('normal.jpg'), texture('sheen.jpg', true), texture('emissive.jpg', true),
    ]);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(decode(file.position)), 3));
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(decode(file.normal)), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(decode(file.uv)), 2));
    geo.setIndex(new BufferAttribute(new Uint32Array(decode(file.index)), 1));
    // Felt: fully rough with a soft sheen. Visor: glossy. The masks come from scripts/bake-mira.py.
    const mat = new MeshPhysicalMaterial({
      map: color, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, normalMap: normal, side: DoubleSide,
      sheen: 1, sheenRoughness: 0.55, sheenColor: new Color(0xffffff), sheenColorMap: sheen,
      emissive: new Color(0xffffff), emissiveMap: emissive, emissiveIntensity: 0.9,
    });
    mat.normalScale.set(1, -1);   // glTF normal map without stored tangents
    // Her body is one piece of felt with no joints. The arms are the parts that stick out past the sides of the body,
    // so the shader turns just those points around each shoulder. The numbers are in the model's own measurements.
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uArm = { value: this.arms };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          uniform vec2 uArm;
          float armPart(vec3 p) { return smoothstep(0.435, 0.49, abs(p.x)) * (1.0 - smoothstep(-0.13, -0.03, p.y)) * step(-0.8, p.y); }
          mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          float armAngle = (position.x > 0.0 ? uArm.y : -uArm.x) * armPart(position);
          objectNormal.xy = turn(armAngle) * objectNormal.xy;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec2 shoulder = vec2(position.x > 0.0 ? 0.455 : -0.455, -0.16);
          transformed.xy = shoulder + turn(armAngle) * (transformed.xy - shoulder);`);
    };
    this.material = mat;
    const model = new Mesh(geo, mat);
    geo.computeBoundingBox();
    const box = geo.boundingBox!, size = box.getSize(new Vector3()), center = box.getCenter(new Vector3());
    const s = 2 / size.y;
    model.scale.setScalar(s);
    model.position.set(-center.x * s, -box.min.y * s, -center.z * s);

    // Eyelids: small visor-coloured discs that cover the painted eyes for a blink.
    const lidMat = new MeshBasicMaterial({ color: new Color(file.visorColor[0] / 255, file.visorColor[1] / 255, file.visorColor[2] / 255).multiplyScalar(0.55) });
    for (const eye of file.eyes) {
      const lid = new Mesh(new CircleGeometry(1, 24), lidMat);
      const n = new Vector3(...(eye.normal as [number, number, number])).normalize();
      lid.position.set(eye.center[0], eye.center[1], eye.center[2]).addScaledVector(n, 0.012);
      lid.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n));
      lid.userData.w = eye.w * 1.1; lid.userData.h = eye.h * 0.72;
      lid.visible = false; model.add(lid); this.lids.push(lid);
    }
    // Faces: a patch in the visor's colour hides each painted eye, and a glowing shape is shown on top of it.
    for (const kind of ['happy', 'soft', 'sleepy', 'think', 'star'] as const) this.glyphs.set(kind, eyeGlyph(kind));
    for (const eye of file.eyes) {
      const n = new Vector3(...(eye.normal as [number, number, number])).normalize(), q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n);
      const cover = new Mesh(new CircleGeometry(1, 32), lidMat), glyph = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false, side: DoubleSide }));
      cover.position.set(eye.center[0], eye.center[1], eye.center[2]).addScaledVector(n, 0.005); cover.quaternion.copy(q); cover.scale.set(eye.w * 1.7, eye.h * 1.3, 1);
      glyph.position.set(eye.center[0], eye.center[1], eye.center[2]).addScaledVector(n, 0.008); glyph.quaternion.copy(q); glyph.userData.size = eye.h * 2.5;
      cover.visible = glyph.visible = false; model.add(cover, glyph);
      this.faces.push({ cover, glyph, left: eye.center[0] < 0 });
    }
    // The ball on her antenna doubles as a mood light: a soft coloured glow over it.
    const tip = new Vector3(0.105, 0.876, -0.015);
    this.bulb = new Mesh(new SphereGeometry(0.1, 20, 14), new MeshBasicMaterial({ color: this.light, transparent: true, opacity: 0, blending: this.onLight ? NormalBlending : AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.bulb.position.copy(tip);
    const hc = document.createElement('canvas'); hc.width = hc.height = 64;
    const hg = hc.getContext('2d')!, hgrd = hg.createRadialGradient(32, 32, 2, 32, 32, 32);
    hgrd.addColorStop(0, 'rgba(255,255,255,.9)'); hgrd.addColorStop(0.4, 'rgba(255,255,255,.35)'); hgrd.addColorStop(1, 'rgba(255,255,255,0)'); hg.fillStyle = hgrd; hg.fillRect(0, 0, 64, 64);
    this.halo = new Sprite(new SpriteMaterial({ map: new CanvasTexture(hc), color: this.light, transparent: true, opacity: 0, blending: this.onLight ? NormalBlending : AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.halo.position.copy(tip); this.halo.scale.setScalar(0.62);
    model.add(this.bulb, this.halo);
    this.propGlow = new Sprite(new SpriteMaterial({ map: (this.halo.material as SpriteMaterial).map, color: 0xb9bbfb, transparent: true, opacity: 0, blending: this.onLight ? NormalBlending : AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.propGlow.visible = false; this.scene.add(this.propGlow);
    // Mouth: a small glowing bar on the visor that opens with her voice. Hidden when she is quiet.
    if (file.mouth) {
      const m = new Mesh(new CircleGeometry(1, 24), new MeshBasicMaterial({ color: 0xe9eaff, toneMapped: false }));
      const n = new Vector3(...(file.mouth.normal as [number, number, number])).normalize();
      m.position.set(file.mouth.center[0], file.mouth.center[1], file.mouth.center[2]).addScaledVector(n, 0.012);
      m.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n));
      m.visible = false; model.add(m); this.mouth = m;
    }
    this.rig.add(model); this.model = model;
  }

  /** Puts a picture (the sponsor's logo) on the round light on her chest, or removes it with null. */
  async setBadge(url: string | null) {
    await this.ready.catch(() => {});
    if (this.badge) { this.badge.removeFromParent(); (this.badge.material as MeshBasicMaterial).map?.dispose(); this.badge = undefined; }
    if (!url || !this.model) return;
    const img = new Image();
    img.src = url;
    try { await img.decode(); } catch { return; }   // no logo, or not a picture: she simply wears none
    // a white disc with the logo fitted inside, so any logo shape and colour reads clearly
    const size = 256, c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); g.fill();
    const w = img.naturalWidth || size, h = img.naturalHeight || size, fit = (size * 0.84) / Math.hypot(w, h);   // the logo's diagonal fits inside the disc
    // a roughly square logo fills the whole badge; a wide or tall one is fitted inside it
    const square = w / h > 0.8 && w / h < 1.25, cover = size / Math.min(w, h);
    const dw = w * (square ? cover : fit), dh = h * (square ? cover : fit);
    g.save(); g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2); g.clip();
    g.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh); g.restore();
    g.strokeStyle = '#D9DCF5'; g.lineWidth = 6; g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 3, 0, Math.PI * 2); g.stroke();
    const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
    const badge = new Mesh(new CircleGeometry(BADGE.radius, 40), new MeshBasicMaterial({ map, toneMapped: false }));
    const n = new Vector3(...BADGE.normal).normalize();
    badge.position.set(...BADGE.center).addScaledVector(n, 0.012);
    badge.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n));
    this.model.add(badge); this.badge = badge;
  }

  private resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (this.onLight) { this.camera.position.set(0, 0.15, 6.1); this.camera.lookAt(0, 0, 0); }   // the small corner Mira: all of her, with room to flap
    else if (this.closeup) { this.camera.position.set(0, 0.3, w / h < 0.8 ? 5.4 : 4.5); this.camera.lookAt(0, 0.1, 0); }
    else { this.camera.position.set(0, 0.2, w / h < 0.8 ? 8.4 : 6.6); this.camera.lookAt(0, -0.3, 0); }
    this.camera.updateProjectionMatrix();
  }

  private frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05), t = this.clock.elapsedTime, move = this.calm ? 0 : 1;
    this.env = Math.max(0, Math.max(this.env, this.loud * 0.7) - dt * 5.5);
    this.hopT = Math.max(0, this.hopT - dt * 1.6);
    if (!this.dragging) this.dragYaw *= Math.pow(0.02, dt);
    this.yaw += (this.yawTo - this.yaw) * Math.min(1, dt * 5);
    this.pitch += (this.pitchTo - this.pitch) * Math.min(1, dt * 5);
    // ---- what she is doing right now: a one-off reaction, or simply her mood ----
    if (this.act) { this.act.t += dt; if (this.act.t >= ACTS[this.act.name].secs) this.act = undefined; }
    this.idle += dt;
    const act = this.act?.name, k = this.act ? this.act.t / ACTS[this.act.name].secs : 0;   // k: 0..1 through the reaction
    const inOut = this.act ? Math.min(1, k * 6, (1 - k) * 5) : 0;                              // eases a reaction in and out
    const mood: Mood = this.mood === 'idle' && this.idle > 45 && !this.speaking ? 'sleepy' : this.mood;
    let spin = 0, lean = 0, tilt = 0, turn = 0, bounce = 0, armR = 0, armL = 0, squash = 0;
    if (mood === 'listening') { lean = 0.07; tilt = 0.05; }
    else if (mood === 'thinking') { lean = -0.1; turn = 0.28; tilt = -0.04 + Math.sin(t * 1.3) * 0.02; }
    else if (mood === 'soft') { tilt = 0.08; lean = 0.04; }
    else if (mood === 'sleepy') { lean = 0.06 + Math.sin(t * 0.8) * 0.02; }
    if (act === 'celebrate') {
      spin = ease(Math.min(1, k / 0.45)) * Math.PI * 2;
      bounce = k > 0.45 ? Math.abs(Math.sin((k - 0.45) * Math.PI * 5.5)) * 0.16 * (1 - k) * 2 : 0;
      armR = armL = (52 + Math.sin(t * 17) * 18) * DEG * inOut;   // excited flapping: her arms are short felt stubs, so they flap rather than reach
    } else if (act === 'cheer') { armR = armL = (56 + Math.sin(t * 15) * 8) * DEG * inOut; squash = Math.sin(k * Math.PI) * 0.03; }
    else if (act === 'oops') { tilt = 0.17 * inOut; lean = 0.07 * inOut; armR = armL = 20 * DEG * inOut; }
    else if (act === 'wave') { armL = (50 + Math.sin(this.act!.t * 12) * 22) * DEG * inOut; tilt = -0.07 * inOut; }
    else if (act === 'giggle') { squash = Math.sin(this.act!.t * 26) * 0.035 * inOut; tilt = Math.sin(this.act!.t * 13) * 0.05 * inOut; }
    else if (act === 'nod') { lean = Math.max(0, Math.sin(k * Math.PI * 4)) * 0.16; }
    else if (act === 'dance') {
      const beat = this.act!.t * 6.2;
      tilt = Math.sin(beat) * 0.15 * inOut; turn = Math.sin(beat / 2) * 0.35 * inOut; bounce = Math.abs(Math.sin(beat)) * 0.1 * inOut;
      armR = (40 + Math.sin(beat) * 28) * DEG * inOut; armL = (40 - Math.sin(beat) * 28) * DEG * inOut;
    }
    else if (act === 'point') { turn = 0.42 * inOut; lean = 0.13 * inOut; tilt = -0.09 * inOut; armL = (60 + Math.sin(this.act!.t * 9) * 6) * DEG * inOut; }
    // ---- the object she is holding up: pops in, floats over her raised hand, pops away ----
    if (this.held && this.held.name !== this.want && !this.held.out) this.held.out = 0.0001;
    if (this.held?.out) { this.held.out += dt; if (this.held.out > 0.2) { this.held.g.removeFromParent(); disposeProp(this.held.g); this.held = undefined; } }
    if (!this.held && this.want && this.model) { this.held = { g: makeProp(this.want), name: this.want, age: 0, out: 0 }; this.scene.add(this.held.g); }
    let grip = 0;
    if (this.held) {
      const h = this.held; h.age += dt;
      const a = Math.min(1, h.age / 0.38), back = 1 + 2.4 * Math.pow(a - 1, 3) + 1.4 * Math.pow(a - 1, 2);   // grows past its size, then settles
      grip = h.out ? Math.max(0, 1 - h.out / 0.2) : (this.calm ? a : back);
      const narrow = this.camera.aspect < 0.8, size = (narrow ? 1.05 : 1.25) * grip;
      h.g.scale.setScalar(Math.max(0.0001, size));
      h.g.position.set(narrow ? 0.9 : 1.02, 0.12 + move * Math.sin(t * 2.1) * 0.035 + (1 - Math.min(1, grip)) * -0.25, 0.45);
      h.g.rotation.y = -0.25 + move * Math.sin(t * 1.3) * 0.32; h.g.rotation.x = move * Math.sin(t * 1.7) * 0.06;
      armL = Math.max(armL, (58 + Math.sin(t * 2.1) * 4) * DEG * Math.min(1, grip)); turn += 0.2 * Math.min(1, grip); tilt += -0.05 * Math.min(1, grip);
    }
    if (this.propGlow) {
      this.propGlow.visible = grip > 0.02;
      if (this.held) { this.propGlow.position.copy(this.held.g.position); this.propGlow.position.z -= 0.25; this.propGlow.scale.setScalar(1.5 * grip); (this.propGlow.material as SpriteMaterial).opacity = (this.onLight ? 0 : 0.34) * Math.min(1, grip); }
    }
    if (this.calm) { spin = 0; bounce = 0; squash = 0; tilt *= 0.4; turn *= 0.4; lean *= 0.4; }   // reduced motion: expressions stay, the jumping about goes
    // arms ease toward where they should be; our right is her left
    this.armTo.set(armR, armL);
    this.arms.lerp(this.armTo, Math.min(1, dt * (act ? 14 : 7)));

    const hopY = (this.hopT > 0 ? Math.sin((1 - this.hopT) * Math.PI) * 0.45 : 0) + bounce;
    const breathe = move * Math.sin(t * (mood === 'sleepy' ? 0.9 : 1.6) + 1) * 0.008 + squash;
    this.rig.position.y = -1 + move * Math.sin(t * 1.6) * 0.025 + hopY;
    this.rig.rotation.set(this.pitch + lean, this.yaw + this.dragYaw + turn + spin, move * Math.sin(t * 0.9) * 0.03 + this.env * Math.sin(t * 6) * 0.008 + tilt);
    this.rig.scale.set(1 - this.env * 0.012 - breathe, 1 + this.env * 0.025 + breathe, 1 - this.env * 0.012 - breathe);
    // Light and glow stay steady while she talks: changing them made her colours flash.
    this.shadow.scale.setScalar(1 - Math.min(0.9, hopY) * 0.5);

    // ---- eyes: the painted ones, or a shape shown over them ----
    const eyes: Eyes = act ? ACTS[act].eyes : MOOD_EYES[mood];
    if (eyes !== this.eyes) { this.eyes = eyes; this.popT = 0.18; }
    this.popT = Math.max(0, this.popT - dt);
    const pop = 1 - (this.popT / 0.18) * 0.35;
    for (const f of this.faces) {
      const kind = eyes === 'wink' ? (f.left ? 'happy' : 'plain') : eyes;
      const on = kind !== 'plain';
      f.cover.visible = f.glyph.visible = on;
      if (!on) continue;
      const mat = f.glyph.material as MeshBasicMaterial, map = this.glyphs.get(kind)!;
      if (mat.map !== map) { mat.map = map; mat.needsUpdate = true; }
      const size = (f.glyph.userData.size as number) * pop * (kind === 'star' ? 1 + Math.sin(t * 9) * 0.06 : 1);
      f.glyph.scale.set(kind === 'soft' && !f.left ? -size : size, size, 1);   // the lowered lid slopes outward on both sides
    }

    // ---- the antenna light ----
    let [hue, strength] = MOOD_LIGHT[mood];
    if (this.speaking && mood !== 'thinking' && mood !== 'listening') { hue = MOOD_LIGHT.speaking[0]; strength = 0.35 + this.mouthOpen * 0.6; }
    if (mood === 'thinking') strength *= 0.55 + 0.45 * Math.abs(Math.sin(t * 5));
    else if (mood === 'listening') strength *= 0.7 + 0.3 * Math.sin(t * 2.2);
    if (act === 'celebrate' || act === 'dance') { this.light.setHSL((t * 0.9) % 1, 0.9, 0.62); strength = 1; }
    else {
      if (act === 'oops') { hue = MOOD_LIGHT.soft[0]; strength = 0.8 * inOut; } else if (act) { hue = MOOD_LIGHT.happy[0]; strength = Math.max(strength, 0.9 * inOut); }
      this.light.lerp(new Color(hue), Math.min(1, dt * 8));
    }
    this.lightOn += (strength - this.lightOn) * Math.min(1, dt * 8);
    if (this.bulb && this.halo) {
      const b = this.bulb.material as MeshBasicMaterial, h = this.halo.material as SpriteMaterial;
      b.color.copy(this.light); h.color.copy(this.light); b.opacity = this.lightOn * 0.85; h.opacity = this.lightOn * 0.7;
      this.bulb.visible = this.halo.visible = this.lightOn > 0.02;
    }

    // mouth follows the voice: real loudness when audio plays, word pulses otherwise
    const open = Math.max(this.loud, this.env * 0.8);
    this.mouthOpen += (open - this.mouthOpen) * Math.min(1, dt * 14);
    if (this.mouth) {
      this.mouth.visible = this.speaking || this.mouthOpen > 0.04;
      this.mouth.scale.set(0.036 + this.mouthOpen * 0.006, 0.005 + this.mouthOpen * 0.02, 1);
    }

    // blink
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) { this.blinkT = 0.14; this.nextBlink = 2.5 + Math.random() * 3.5; }
    if (this.eyes === 'happy' || this.eyes === 'sleepy' || this.eyes === 'star' || this.eyes === 'wink') this.blinkT = 0;
    this.blinkT = Math.max(0, this.blinkT - dt);
    const closed = this.blinkT > 0 ? Math.sin((this.blinkT / 0.14) * Math.PI) : 0;
    for (const lid of this.lids) { lid.visible = closed > 0.05; lid.scale.set(lid.userData.w, lid.userData.h * closed, 1); }

    this.renderer.render(this.scene, this.camera);
  }

  private onMove = (e: PointerEvent) => {
    const r = this.host.getBoundingClientRect();
    if (this.dragging) { this.dragYaw += (e.clientX - this.lastX) * 0.012; this.lastX = e.clientX; return; }
    this.idle = 0;
    this.yawTo = ((e.clientX - r.left) / r.width - 0.5) * 0.7;
    this.pitchTo = ((e.clientY - r.top) / r.height - 0.5) * 0.25;
  };
  private onLeave = () => { this.yawTo = 0; this.pitchTo = 0; };
  private onDown = (e: PointerEvent) => { this.dragging = true; this.lastX = this.downX = e.clientX; this.downY = e.clientY; this.canvas.setPointerCapture(e.pointerId); };
  private onUp = (e: PointerEvent) => {
    const wasDown = this.dragging; this.dragging = false;
    // a tap, not a drag: she giggles, and after a run of quick taps she dances
    if (!wasDown || e.type !== 'pointerup' || Math.hypot(e.clientX - this.downX, e.clientY - this.downY) > 6) return;
    const now = performance.now();
    this.taps = now - this.lastTap < 900 ? this.taps + 1 : 1; this.lastTap = now;
    if (this.taps >= 6) { this.taps = 0; this.react('dance'); } else this.react(this.taps % 3 === 2 ? 'wink' : 'giggle');
  };
}
