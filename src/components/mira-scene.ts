// Mira's 3D scene. Loaded on demand so the first screen does not wait for three.js.
import {

  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Clock, Color, DirectionalLight, DoubleSide,
  Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Quaternion,
  RepeatWrapping, SRGBColorSpace, Scene, Texture, TextureLoader, Vector3, WebGLRenderer,
} from 'three';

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
  constructor(private host: HTMLElement, private canvas: HTMLCanvasElement, private closeup = false) {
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
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = -1; this.scene.add(this.shadow);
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

  dispose() {
    this.renderer.setAnimationLoop(null); this.observer.disconnect();
    this.host.removeEventListener('pointermove', this.onMove); this.host.removeEventListener('pointerleave', this.onLeave);
    this.canvas.removeEventListener('pointerdown', this.onDown); this.canvas.removeEventListener('pointerup', this.onUp); this.canvas.removeEventListener('pointercancel', this.onUp);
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
    if (this.closeup) { this.camera.position.set(0, 0.3, w / h < 0.8 ? 5.4 : 4.5); this.camera.lookAt(0, 0.1, 0); }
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
    const hopY = this.hopT > 0 ? Math.sin((1 - this.hopT) * Math.PI) * 0.45 : 0;
    const breathe = move * Math.sin(t * 1.6 + 1) * 0.008;
    this.rig.position.y = -1 + move * Math.sin(t * 1.6) * 0.025 + hopY;
    this.rig.rotation.set(this.pitch, this.yaw + this.dragYaw, move * Math.sin(t * 0.9) * 0.03 + this.env * Math.sin(t * 6) * 0.008);
    this.rig.scale.set(1 - this.env * 0.012 - breathe, 1 + this.env * 0.025 + breathe, 1 - this.env * 0.012 - breathe);
    // Light and glow stay steady while she talks: changing them made her colours flash.
    this.shadow.scale.setScalar(1 - hopY * 0.5);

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
    this.blinkT = Math.max(0, this.blinkT - dt);
    const closed = this.blinkT > 0 ? Math.sin((this.blinkT / 0.14) * Math.PI) : 0;
    for (const lid of this.lids) { lid.visible = closed > 0.05; lid.scale.set(lid.userData.w, lid.userData.h * closed, 1); }

    this.renderer.render(this.scene, this.camera);
  }

  private onMove = (e: PointerEvent) => {
    const r = this.host.getBoundingClientRect();
    if (this.dragging) { this.dragYaw += (e.clientX - this.lastX) * 0.012; this.lastX = e.clientX; return; }
    this.yawTo = ((e.clientX - r.left) / r.width - 0.5) * 0.7;
    this.pitchTo = ((e.clientY - r.top) / r.height - 0.5) * 0.25;
  };
  private onLeave = () => { this.yawTo = 0; this.pitchTo = 0; };
  private onDown = (e: PointerEvent) => { this.dragging = true; this.lastX = e.clientX; this.canvas.setPointerCapture(e.pointerId); };
  private onUp = () => { this.dragging = false; };
}
