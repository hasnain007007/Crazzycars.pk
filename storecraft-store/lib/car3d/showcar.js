/**
 * The 3D show car: studio, lights, floor reflection, LED glow and add-on parts.
 * Plain three.js, no React. Loaded only in the browser and only when the page decides to
 * (components/store/car3d/useShowcar.js), so it never costs the first paint anything.
 *
 * Car model: "Car Concept" by Eric Chadwick, (c) 2024 Darmstadt Graphics Group GmbH, CC BY 4.0,
 * modified (logos and textures removed, simplified). Credit is shown next to the car.
 */
import {
  ACESFilmicToneMapping, AdditiveBlending, AmbientLight, BackSide, Box3, BoxGeometry, BufferGeometry, CanvasTexture, Color, DoubleSide, Euler,
  ExtrudeGeometry, Float32BufferAttribute, Group, MathUtils, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Quaternion, RepeatWrapping, Scene, Shape, SpotLight, SRGBColorSpace, Vector3, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { ALL_SPOTS, CAR_GLOWS, CAR_PAINTS, CAR_PARTS } from "./parts.js";

export const CAR_URL = "/3d/showcar.glb?v=1";
export const STAGE_BG = "#060608";
const HOME = { cam: [34, 8, 8.1], at: [0, 0.52, 0.05] };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const damp = MathUtils.damp;

function canvasTexture(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

const radial = (stops) =>
  canvasTexture(256, 256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (const [o, c] of stops) r.addColorStop(o, c);
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });

/** A dark photo studio with long soft lights, rendered once into a reflection map. No image download. */
function studioEnvironment(renderer) {
  const s = new Scene();
  const room = new Mesh(new BoxGeometry(22, 10, 22), new MeshBasicMaterial({ color: 0x0a0b0e, side: BackSide }));
  room.position.y = 4;
  s.add(room);
  const panel = (x, y, z, w, h, power, tint = 0xffffff, look = [0, 0.5, 0]) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power), side: DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(...look);
    s.add(m);
  };
  panel(0, 8.4, 0.5, 2.2, 13, 9); // long overhead box: the line that runs over the roof and bonnet
  panel(-5.2, 6.4, 0, 0.7, 12, 7);
  panel(5.2, 6.4, 0, 0.7, 12, 7);
  panel(9, 2.4, 3, 9, 1.1, 5, 0xeaf1ff);
  panel(-9, 2.2, -1, 10, 0.9, 4, 0xfff1e6);
  panel(3, 2.2, 10, 6, 0.8, 4);
  panel(0, 2.6, -10, 9, 0.8, 5, 0xffd9d9);
  const pm = new PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.02, 0.1, 60).texture;
  pm.dispose();
  s.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return env;
}

function makeMaterials() {
  const carbon = canvasTexture(64, 64, (g) => {
    g.fillStyle = "#0b0c0e";
    g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const up = (x + y) % 4 < 2;
        const l = up ? g.createLinearGradient(x * 16, 0, x * 16 + 16, 0) : g.createLinearGradient(0, y * 16, 0, y * 16 + 16);
        l.addColorStop(0, "#14161a");
        l.addColorStop(0.5, up ? "#3b3f47" : "#24272d");
        l.addColorStop(1, "#14161a");
        g.fillStyle = l;
        g.fillRect(x * 16, y * 16, 16, 16);
      }
  }, { repeat: [7, 7] });
  const plate = canvasTexture(512, 128, (g, w, h) => {
    g.fillStyle = "#f4f4f2";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#111";
    g.lineWidth = 8;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = "#111";
    g.font = "800 66px Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("CRAZZYCARS", w / 2, h / 2 + 4);
  });
  const std = (o) => new MeshStandardMaterial(o);
  return {
    paint: new MeshPhysicalMaterial({ color: "#eef0f2", metalness: 0.5, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.04, side: DoubleSide }),
    trim: new MeshPhysicalMaterial({ color: "#0c0d10", metalness: 0.4, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.08, side: DoubleSide }),
    glass: new MeshPhysicalMaterial({ color: "#05070a", metalness: 0, roughness: 0.03, transparent: true, opacity: 0.62, side: DoubleSide, depthWrite: false, envMapIntensity: 1.3 }),
    black: std({ color: "#0b0b0d", roughness: 0.72, side: DoubleSide }),
    seat: std({ color: "#7d0d12", roughness: 0.5, side: DoubleSide }),
    chrome: std({ color: "#c9ced6", metalness: 1, roughness: 0.12, side: DoubleSide }),
    rim: std({ color: "#15171b", metalness: 0.85, roughness: 0.3, side: DoubleSide }),
    caliper: std({ color: "#c8141f", metalness: 0.3, roughness: 0.32, side: DoubleSide }),
    metal: std({ color: "#7b8088", metalness: 0.95, roughness: 0.38, side: DoubleSide }),
    tyre: std({ color: "#0b0b0c", roughness: 0.86, side: DoubleSide }),
    plate: std({ map: plate, roughness: 0.6, side: DoubleSide }),
    screen: std({ color: "#020304", emissive: "#7fb4ff", emissiveIntensity: 0.7, side: DoubleSide }),
    headlight: std({ color: "#dfe9ff", emissive: "#e4eeff", emissiveIntensity: 7, side: DoubleSide }),
    tail: std({ color: "#3a0003", emissive: "#ff0a18", emissiveIntensity: 1.9, side: DoubleSide }),
    signal: std({ color: "#3a1a00", emissive: "#ff5a00", emissiveIntensity: 0.5, side: DoubleSide }),
    carbon: new MeshPhysicalMaterial({ map: carbon, metalness: 0.35, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.06, side: DoubleSide }),
    edge: std({ color: "#c8141f", metalness: 0.2, roughness: 0.35, side: DoubleSide }),
  };
}

/** A ribbon that follows the car's outline: used for the splitter and the side skirts. */
function ribbon(points, depth, thick) {
  const pos = [];
  const uv = [];
  const idx = [];
  points.forEach(([x, z, nx, nz, d = 1], i) => {
    const ox = x + nx * depth * d;
    const oz = z + nz * depth * d;
    pos.push(x, thick, z, ox, thick * 0.55, oz, ox, 0, oz, x, 0, z);
    for (let k = 0; k < 4; k++) uv.push(i * 0.12, k * 0.08);
    if (!i) return;
    const a = (i - 1) * 4;
    const b = i * 4;
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      idx.push(a + k, b + k, b + k2, a + k, b + k2, a + k2);
    }
  });
  const last = (points.length - 1) * 4;
  idx.push(0, 1, 2, 0, 2, 3, last, last + 2, last + 1, last, last + 3, last + 2);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  g.dispose();
  return flat;
}

/** Carbon parts that fly in and bolt on. `from` is where each one starts. */
function makeAddons(M) {
  const add = {};
  // Rear wing: aerofoil + end plates + two stands
  const wing = new Group();
  const foil = new Shape();
  foil.moveTo(0.17, 0);
  foil.quadraticCurveTo(0.06, 0.055, -0.15, 0.052);
  foil.quadraticCurveTo(-0.02, 0.018, 0.17, 0);
  const blade = new ExtrudeGeometry(foil, { depth: 1.66, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 14 });
  blade.translate(0, 0, -0.83);
  blade.rotateY(-Math.PI / 2);
  wing.add(new Mesh(blade, M.carbon));
  for (const s of [-1, 1]) {
    const end = new Mesh(new BoxGeometry(0.014, 0.17, 0.36), M.carbon);
    end.position.set(s * 0.84, 0.0, 0);
    const lip = new Mesh(new BoxGeometry(0.016, 0.014, 0.362), M.edge);
    lip.position.set(s * 0.84, 0.09, 0);
    const stand = new Shape();
    stand.moveTo(-0.07, 0);
    stand.lineTo(0.09, 0);
    stand.lineTo(0.03, 0.2);
    stand.lineTo(-0.045, 0.2);
    const sg = new ExtrudeGeometry(stand, { depth: 0.016, bevelEnabled: false });
    sg.rotateY(-Math.PI / 2);
    const st = new Mesh(sg, M.trim);
    st.position.set(s * 0.46, -0.19, -0.02);
    wing.add(end, lip, st);
  }
  add.spoiler = { parts: [{ obj: wing, to: [0, 1.17, -1.82], from: [0, 2.3, -3.2], turn: [-0.7, 0, 0] }] };
  return add;
}

export async function createShowcar(canvas, opts = {}) {
  const { quality = "high", still = false, onReady, onFrame, onSlow } = opts;
  const high = quality === "high";
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: high ? "high-performance" : "default", failIfMajorPerformanceCaveat: !opts.allowSoftware });
  let dprCap = high ? 1.75 : 1.5;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(STAGE_BG, 1);

  const scene = new Scene();
  const camera = new PerspectiveCamera(27, 1, 0.1, 60);
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.8;
  scene.add(new AmbientLight(0xffffff, 0.12));
  const key = new SpotLight(0xffffff, 26, 14, 0.5, 0.9);
  key.position.set(3.2, 5.4, 4.4);
  key.target.position.set(0, 0.4, 0.4);
  scene.add(key, key.target);

  const M = makeMaterials();
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(opts.url || CAR_URL);
  const car = new Group();
  car.add(gltf.scene);
  gltf.scene.traverse((o) => {
    if (o.isMesh) {
      const old = o.material;
      o.material = M[old.name] || M.black;
      old.dispose();
      if (o.material === M.glass) o.renderOrder = 5;
    }
  });
  const node = (n) => gltf.scene.getObjectByName(n);
  const wheels = ["wheelFL", "wheelFR", "wheelRL", "wheelRR"].map(node);
  const doorL = node("doorL");
  const doorShut = doorL ? doorL.quaternion.clone() : new Quaternion();
  const swing = new Quaternion();
  scene.add(car);
  // The model's plate has no usable texture layout, so lay our own number plate over it.
  const plateAt = new Box3();
  gltf.scene.traverse((o) => {
    if (o.isMesh && o.material === M.plate) {
      plateAt.setFromObject(o);
      o.visible = false;
    }
  });
  if (!plateAt.isEmpty()) {
    const c = plateAt.getCenter(new Vector3());
    const z = plateAt.getSize(new Vector3());
    const pl = new Mesh(new PlaneGeometry(z.x, Math.hypot(z.y, z.z)), M.plate);
    pl.position.set(c.x, c.y, c.z - 0.012);
    pl.rotation.set(0, Math.PI, 0);
    pl.rotateX(-Math.atan2(z.z, z.y));
    car.add(pl);
  }

  const addons = makeAddons(M);
  const box = new Box3().setFromObject(car);

  // Splitter and skirts follow the body outline measured from the model itself.
  const lowPoints = outline(gltf.scene);
  addons.splitter = {
    parts: [
      { obj: new Mesh(ribbon(lowPoints.front, 0.12, 0.03), M.carbon), to: [0, 0.115, 0], from: [0, 0.1, 1.7], turn: [0, 0, 0] },
      { obj: new Mesh(ribbon(lowPoints.front.map(([x, z, a, b, d]) => [x + a * 0.118 * d, z + b * 0.118 * d, a, b, d]), 0.012, 0.018), M.edge), to: [0, 0.115, 0], from: [0, 0.1, 1.9], turn: [0, 0, 0] },
      { obj: new Mesh(ribbon(lowPoints.left, 0.1, 0.035), M.carbon), to: [0, 0.15, 0], from: [1.5, 0.15, 0], turn: [0, 0, 0] },
      { obj: new Mesh(ribbon(lowPoints.right, 0.1, 0.035), M.carbon), to: [0, 0.15, 0], from: [-1.5, 0.15, 0], turn: [0, 0, 0] },
    ],
  };
  for (const a of Object.values(addons)) {
    a.t = 0;
    a.want = 0;
    for (const p of a.parts) car.add(p.obj);
  }

  // Floor: mirrored car under dark glass, then the LED glow on top.
  let mirror = null;
  const floorMat = new MeshBasicMaterial({
    map: null,
    color: STAGE_BG,
    toneMapped: false,
    transparent: true,
    opacity: high ? 0.84 : 1,
    depthWrite: false,
  });
  const floor = new Mesh(new PlaneGeometry(40, 40), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -2;
  scene.add(floor);

  const soft = radial([[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,.42)"], [0.7, "rgba(255,255,255,.08)"], [1, "rgba(255,255,255,0)"]]);
  const pool = new Mesh(new PlaneGeometry(11, 13), new MeshBasicMaterial({ map: soft, color: "#23262e", transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false }));
  const glowMat = new MeshBasicMaterial({ map: soft, color: "#ff1f2d", transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false });
  const glow = new Mesh(new PlaneGeometry(4.3, 7), glowMat);
  const shade = new Mesh(new PlaneGeometry(2.5, 5.2), new MeshBasicMaterial({ map: radial([[0, "rgba(0,0,0,.95)"], [0.6, "rgba(0,0,0,.6)"], [1, "rgba(0,0,0,0)"]]), transparent: true, depthWrite: false }));
  [pool, glow, shade].forEach((m, i) => {
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.002 + i * 0.002;
    m.renderOrder = -1 + i * 0.1;
    scene.add(m);
  });

  // LED strips under the doors (the product itself) and the light they throw.
  const strip = new MeshBasicMaterial({ color: "#ff1f2d", toneMapped: false });
  for (const s of [-1, 1]) {
    const b = new Mesh(new BoxGeometry(0.018, 0.012, 1.7), strip);
    b.position.set(s * 0.86, 0.135, 0.08);
    car.add(b);
  }
  // Two soft lights per side, well away from the sill, so the glow has no hot spot.
  const under = [[-1, 0.75], [-1, -0.65], [1, 0.75], [1, -0.65]].map(([s, z]) => {
    const l = new PointLight("#ff1f2d", 2.1, 3.2, 1.2);
    l.position.set(s * 1.75, 0.06, z);
    scene.add(l);
    return l;
  });
  const cabin = new PointLight("#ff1f2d", 0.5, 2.2, 1.4);
  cabin.position.set(0.1, 0.72, 0.35);
  car.add(cabin);
  const cabinStripMat = new MeshBasicMaterial({ color: "#ff1f2d", toneMapped: false });

  // Headlight flares
  const flareMat = new MeshBasicMaterial({ map: radial([[0, "rgba(255,255,255,1)"], [0.12, "rgba(214,230,255,.55)"], [0.45, "rgba(150,185,255,.10)"], [1, "rgba(120,160,255,0)"]]), transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false });
  const flares = [-1, 1].map((s) => {
    const f = new Mesh(new PlaneGeometry(0.85, 0.85), flareMat);
    f.position.set(s * 0.72, 0.655, 2.06);
    f.renderOrder = 8;
    car.add(f);
    return f;
  });

  if (high) {
    mirror = car.clone();
    mirror.traverse((o) => {
      if (o.isLight) o.visible = false;
    });
    mirror.scale.y = -1;
    mirror.renderOrder = -5;
    mirror.traverse((o) => {
      if (o.isMesh) o.renderOrder = -10 + (o.material === M.glass ? 1 : 0);
    });
    scene.add(mirror);
  }

  // ---- state -------------------------------------------------------------------------------
  const st = { yaw: HOME.cam[0], pitch: HOME.cam[1], dist: HOME.cam[2], at: new Vector3(...HOME.at) };
  let goal = { yaw: st.yaw, pitch: st.pitch, dist: st.dist, at: st.at.clone() };
  let flight = null;
  let spin = 0; // drag momentum, degrees per second
  let dragging = false;
  let focus = null;
  let scroll = 0;
  let fit = 1;
  let shiftX = 0;
  let door = 0;
  const paintNow = new Color(CAR_PAINTS[0].hex);
  const paintGoal = paintNow.clone();
  const glowNow = new Color(CAR_GLOWS[0].hex);
  const glowGoal = glowNow.clone();
  let sweep = still ? 1 : 0;
  let time = 0;
  let idleFor = 0;
  let running = false;
  let dead = false;
  let raf = 0;
  let last = 0;
  let slowFrames = 0;
  let frames = 0;
  const tmp = new Vector3();

  function place(a) {
    const k = ease(MathUtils.clamp(a.t, 0, 1));
    for (const p of a.parts) {
      p.obj.visible = a.t > 0.001;
      p.obj.position.set(...p.from.map((f, i) => f + (p.to[i] - f) * k));
      p.obj.rotation.set(...p.turn.map((r) => r * (1 - k)));
    }
  }
  function syncMirror() {
    if (!mirror) return;
    // Same tree order as `car`, so copy the few things that move.
    const a = car.children;
    const b = mirror.children;
    for (let i = 0; i < a.length; i++) {
      b[i].position.copy(a[i].position);
      b[i].quaternion.copy(a[i].quaternion);
      if (!a[i].isLight) b[i].visible = a[i].visible;
    }
    const md = mirror.getObjectByName("doorL");
    if (md && doorL) md.quaternion.copy(doorL.quaternion);
  }

  function resize() {
    // Never bigger than the window: if the styles are late, an unsized canvas would otherwise keep growing.
    const w = Math.min(canvas.clientWidth || 1, window.innerWidth + 40);
    const h = Math.min(canvas.clientHeight || 1, Math.max(700, window.innerHeight));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Narrow stage (phones): step back so the whole car stays in frame.
    fit = MathUtils.clamp(1.5 / camera.aspect, 1, 1.75);
    shiftX = typeof opts.shift === "function" ? opts.shift(w, h) : 0;
    camera.setViewOffset(w, h, -shiftX * w, (opts.shiftY || 0) * h, w, h);
    camera.updateProjectionMatrix();
    draw();
  }

  function step(dt) {
    time += dt;
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / flight.time);
      const k = ease(flight.t);
      st.yaw = flight.from.yaw + (flight.to.yaw - flight.from.yaw) * k;
      st.pitch = flight.from.pitch + (flight.to.pitch - flight.from.pitch) * k;
      st.dist = flight.from.dist + (flight.to.dist - flight.from.dist) * k;
      st.at.lerpVectors(flight.from.at, flight.to.at, k);
      if (flight.t >= 1) {
        goal = { yaw: st.yaw, pitch: st.pitch, dist: st.dist, at: st.at.clone() };
        flight = null;
      }
    } else {
      if (!dragging) {
        goal.yaw += spin * dt;
        spin = damp(spin, 0, 2.6, dt);
        idleFor += dt;
      }
      st.yaw = damp(st.yaw, goal.yaw, 9, dt);
      st.pitch = damp(st.pitch, goal.pitch, 9, dt);
    }
    for (const a of Object.values(addons)) {
      const to = a.want;
      if (a.t !== to) {
        a.t = to > a.t ? Math.min(to, a.t + dt / 1.25) : Math.max(to, a.t - dt / 0.6);
        place(a);
      }
    }
    const doorGoal = focus === "cabin" ? 1 : 0;
    door = damp(door, doorGoal, 3.2, dt);
    if (doorL) {
      // Scissor door: swings up on its front hinge and leans out a little.
      swing.setFromEuler(new Euler(door * 0.92, 0, -door * 0.2, "XYZ"));
      doorL.quaternion.copy(swing).multiply(doorShut);
    }
    paintNow.lerp(paintGoal, 1 - Math.exp(-5 * dt));
    glowNow.lerp(glowGoal, 1 - Math.exp(-5 * dt));
    applyColours();
    if (sweep < 1) sweep = Math.min(1, sweep + dt / 2.6);
  }

  function applyColours() {
    M.paint.color.copy(paintNow);
    glowMat.color.copy(glowNow).multiplyScalar(0.62);
    strip.color.copy(glowNow).multiplyScalar(1.6);
    cabinStripMat.color.copy(strip.color);
    for (const l of under) l.color.copy(glowNow);
    cabin.color.copy(glowNow);
    cabin.intensity = 0.45 + door * 3.2;
  }

  function draw() {
    const sway = still || dragging || focus ? 0 : Math.sin(Math.max(0, idleFor - 0.6) * 0.32) * 9 * Math.min(1, idleFor / 4);
    const yaw = MathUtils.degToRad(st.yaw + sway + scroll * 46);
    const pitch = MathUtils.degToRad(MathUtils.clamp(st.pitch + scroll * 9, 2, 60));
    const d = st.dist * fit * (1 + scroll * 0.12);
    tmp.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(d);
    camera.position.copy(st.at).add(tmp);
    camera.lookAt(st.at);
    // Reflections glide over the paint: once on arrival, then very slowly.
    scene.environmentRotation.y = (1 - ease(sweep)) * -2.4 + (still ? 0 : Math.sin(time * 0.16) * 0.22);
    const front = MathUtils.clamp(Math.cos(yaw), 0, 1);
    flareMat.opacity = 0.7 * front;
    for (const f of flares) f.quaternion.copy(camera.quaternion);
    syncMirror();
    renderer.render(scene, camera);
    onFrame?.(api);
  }

  function loop(now) {
    raf = 0;
    if (!running || dead) return;
    const gap = last ? now - last : 16;
    last = now;
    step(Math.min(0.05, gap / 1000));
    draw();
    // Struggling device: first drop resolution, then hand back the still picture.
    if (++frames > 20 && gap < 400) {
      slowFrames = gap > 45 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames > 24) {
        slowFrames = 0;
        if (dprCap > 1) {
          dprCap = 1;
          renderer.setPixelRatio(1);
          resize();
        } else onSlow?.();
      }
    }
    raf = requestAnimationFrame(loop);
  }

  function fly(cam, at, time2 = 1.5) {
    // Take the short way round.
    let to = cam[0];
    const from = { yaw: st.yaw, pitch: st.pitch, dist: st.dist, at: st.at.clone() };
    to += Math.round((from.yaw - to) / 360) * 360;
    flight = { t: 0, time: still ? 0.001 : time2, from, to: { yaw: to, pitch: cam[1], dist: cam[2], at: new Vector3(...at) } };
    spin = 0;
    idleFor = 0;
  }

  const api = {
    canvas,
    camera,
    parts: CAR_PARTS,
    size: box.getSize(new Vector3()).toArray(),
    get focused() {
      return focus;
    },
    setPaint(id) {
      const p = CAR_PAINTS.find((x) => x.id === id);
      if (p) paintGoal.set(p.hex);
    },
    setGlow(id) {
      const p = CAR_GLOWS.find((x) => x.id === id);
      if (p) glowGoal.set(p.hex);
    },
    /** Fly to a part (and bolt on its add-on); null goes back to the whole car. */
    focus(id) {
      const p = ALL_SPOTS.find((x) => x.id === id) || null;
      focus = p?.id || null;
      if (p) {
        if (addons[p.id]) addons[p.id].want = 1;
        fly(p.cam, p.at);
      } else fly([HOME.cam[0], HOME.cam[1], HOME.cam[2] * (opts.homeZoom || 1)], HOME.at, 1.3);
      // Where text sits beside the car (desktop banner), close-ups stay a little further away.
      if (p && shiftX) flight.to.dist *= 1.22;
    },
    fit(ids) {
      for (const id of ids) if (addons[id]) addons[id].want = 1;
    },
    dragStart() {
      dragging = true;
      spin = 0;
      if (flight) {
        goal = { yaw: st.yaw, pitch: st.pitch, dist: st.dist, at: st.at.clone() };
        flight = null;
      }
    },
    drag(dx, dy, dt) {
      goal.yaw -= dx * 0.34;
      goal.pitch = MathUtils.clamp(goal.pitch + dy * 0.12, 3, 42);
      spin = MathUtils.clamp((-dx * 0.34) / Math.max(0.008, dt), -260, 260);
      idleFor = 0;
    },
    dragEnd() {
      dragging = false;
      idleFor = 0;
    },
    nudge(deg) {
      goal.yaw += deg;
      idleFor = 0;
    },
    setScroll(v) {
      scroll = still ? 0 : MathUtils.clamp(v, 0, 1);
    },
    /** Screen position (0..1) of a tap point, and whether it faces the camera. */
    project(id) {
      const p = ALL_SPOTS.find((x) => x.id === id);
      tmp.set(...p.dot);
      const toCam = camera.position.clone().sub(tmp).normalize();
      const out = p.id === "spoiler" ? new Vector3(0, 0.6, -0.8) : p.id === "lights" ? new Vector3(0.25, 0.1, 0.96) : new Vector3(0.96, 0.25, 0.1);
      const facing = toCam.dot(out) > 0.12;
      tmp.project(camera);
      return { x: (tmp.x + 1) / 2, y: (1 - tmp.y) / 2, visible: facing && tmp.z < 1 };
    },
    start() {
      if (running || dead) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    /** One finished frame with every animation settled (used for the still pictures). */
    settle() {
      sweep = 1;
      for (const a of Object.values(addons)) {
        a.t = a.want;
        place(a);
      }
      if (flight) flight.t = 1;
      for (let i = 0; i < 60; i++) step(0.05);
      idleFor = 0;
      draw();
    },
    resize,
    dispose() {
      if (dead) return;
      dead = true;
      api.stop();
      scene.traverse((o) => o.geometry?.dispose());
      for (const m of Object.values(M)) {
        m.map?.dispose();
        m.dispose();
      }
      [floorMat, glowMat, pool.material, shade.material, strip, cabinStripMat, flareMat].forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      scene.environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    info: () => ({ ...renderer.info.render, dpr: renderer.getPixelRatio() }),
  };

  for (const a of Object.values(addons)) place(a);
  applyColours();
  resize();
  await renderer.compileAsync(scene, camera);
  if (!dead) {
    draw();
    onReady?.(api);
  }
  return api;
}

/** Measure the car's outline near the ground so add-ons sit flush whatever the model is. */
function outline(model) {
  model.updateMatrixWorld(true);
  const v = new Vector3();
  const N = 48;
  const front = new Array(N + 1).fill(-9); // max z for each x
  const side = new Array(25).fill(0); // max x for each z between the wheels
  const xAt = (i) => -0.96 + (1.92 * i) / N;
  const zAt = (i) => -0.86 + (1.88 * i) / 24;
  model.traverse((o) => {
    if (!o.isMesh || !/^(paint|trim|black)$/.test(matName(o))) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      if (v.y < 0.34 && v.z > 1.2) {
        const k = Math.round(((v.x + 0.96) / 1.92) * N);
        if (k >= 0 && k <= N) front[k] = Math.max(front[k], v.z);
      }
      if (v.y < 0.4 && v.z > -0.95 && v.z < 1.1) {
        const k = Math.round(((v.z + 0.86) / 1.88) * 24);
        if (k >= 0 && k <= 24) side[k] = Math.max(side[k], Math.abs(v.x));
      }
    }
  });
  const smooth = (a, bad) => {
    const b = a.map((x, i) => {
      if (x !== bad) return x;
      for (let d = 1; d < a.length; d++) {
        if (a[i - d] !== undefined && a[i - d] !== bad) return a[i - d];
        if (a[i + d] !== undefined && a[i + d] !== bad) return a[i + d];
      }
      return 0;
    });
    for (let r = 0; r < 4; r++) for (let i = 1; i < b.length - 1; i++) b[i] = (b[i - 1] + b[i] * 2 + b[i + 1]) / 4;
    return b;
  };
  // The bumper has intakes cut into it; the splitter should bridge them in one clean curve,
  // so fit z = a + b·x² + c·x⁴ and lift it until it clears the bumper everywhere.
  const raw = smooth(front, -9);
  const P = raw.map((z, i) => [xAt(i), Math.max(z, raw[N - i])]);
  const sum = (fn) => P.reduce((t, p) => t + fn(p), 0);
  const m = [0, 2, 4].map((a) => [...[0, 2, 4].map((b) => sum(([x]) => x ** (a + b))), sum(([x, z]) => z * x ** a)]);
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) {
      if (k === i) continue;
      const q = m[k][i] / m[i][i];
      for (let j = i; j < 4; j++) m[k][j] -= q * m[i][j];
    }
  }
  const [a0, b0, c0] = m.map((row, i) => row[3] / row[i]);
  const curve = (x) => a0 + b0 * x * x + c0 * x ** 4;
  const lift = Math.max(...P.filter(([x]) => Math.abs(x) < 0.9).map(([x, z]) => z - curve(x)));
  const f = P.map(([x]) => curve(x) + lift * 0.6);
  const fp = f.map((z, i) => {
    const a = f[Math.max(0, i - 1)];
    const b = f[Math.min(N, i + 1)];
    const t = new Vector3(xAt(Math.min(N, i + 1)) - xAt(Math.max(0, i - 1)), 0, b - a).normalize();
    return [xAt(i), z - 0.02, -t.z, t.x, Math.min(1, 0.35 + Math.min(i, N - i) * 0.14)];
  });
  const s = smooth(side, 0);
  const left = s.map((x, i) => [x - 0.02, zAt(i), 1, 0, Math.min(1, 0.3 + Math.min(i, 24 - i) * 0.25)]);
  return { front: fp, left, right: left.map(([x, z, , , d]) => [-x, z, -1, 0, d]) };
}

function matName(o) {
  // Materials are swapped before this runs; the model's mesh names are not reliable, so tag by colour role.
  const m = o.material;
  if (m.clearcoat === 1) return "paint";
  if (m.isMeshPhysicalMaterial && m.clearcoat > 0) return "trim";
  return m.metalness ? "other" : "black";
}
