/**
 * Builds public/3d/civic.glb from "Honda civic" by Aldios (CC BY 4.0).
 *   node build-civic.mjs <honda-civic.glb> <out.glb>
 * Removes the maker's badges, fixes the scale to a real Civic (metres, nose = +z), gives every part one named
 * material the website code looks for, thins out the wheels and packs the file.
 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { weld, join, prune, dedup, meshopt, simplifyPrimitive, transformPrimitive, clearNodeTransform, flatten, unweldPrimitive } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
const [src, out] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(src);
const root = doc.getRoot();
const scene = root.listScenes()[0];

const DROP = /^(Plane\.031_chrom|Cylinder\.0(31|24|15)_chrom Honda|Cylinder\.004_chrom Honda|Plane\.028_black|Plane\.045)/; // badges, amber side markers (not on our cars)
const TYRE = /^Cylinder\.0(27|20|13|06)_black/;
const RULES = [
  [/^Plane\.038/, "taillens"],
  [/^Cube\.023_main/, "mirrorcap"], [/^Plane\.014_main/, "roof"], [/^Cube\.022_main/, "handle"],
  [/_main material/, "paint"], [/_spion/, "mirror"], [/_rem_/, "caliper"],
  [TYRE, "tyre"], [/^Cylinder\.0(28|21|19)_black|^Cylinder_black/, "black"],
  [/^Cylinder\.0(3[0-3]|2[2-9]|1[5-9]|0[1-5])_black/, "black"], [/^Cylinder\.0(32|25|18|01)_chrom/, "metal"], [/^Cylinder\.0(30|29|23|22|17|16|03|02)_chrom/, "rim"],
  [/^Cylinder\.00[78]_emiter/, "fog"], [/_emiter_/, "headlight"], [/^Plane\.025_chrom/, "lampcup"], [/^Plane\.027_chrom/, "lampcup"],
  [/^Cylinder\.00[78]_chrom/, "chrome"], [/_kaca lampu depan/, "lens"], [/_kaca kuning|_kuning/, "signal"],
  [/_emiter Back/, "tail"], [/_Lampu belakang/, "taillens"], [/^Plane\.0(02|36)_chrom/, "lampcup"], [/_kaca_/, "glass"],
  [/_black chrom/, "trim"], [/_chrom/, "chrome"], [/_jaring/, "mesh"], [/./, "black"],
];
const mats = new Map();
const mat = (name) => { if (!mats.has(name)) mats.set(name, doc.createMaterial(name).setDoubleSided(true).setBaseColorFactor([(mats.size + 1) / 30, 0, 0, 1])); return mats.get(name); };

const S = 0.00742, XC = 198.4, GROUND = -97.45;
// source: nose = -x, up = y, width = z  ->  site: nose = +z, up = y, left = +x
const FIX = [0, 0, -S, 0, 0, S, 0, 0, S, 0, 0, 0, 0, -GROUND * S, XC * S, 1];
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const made = [];
const car = doc.createNode("car");
for (const n of root.listNodes()) {
  const m = n.getMesh(); if (!m || DROP.test(n.getName())) continue;
  const name = RULES.find(([re]) => re.test(n.getName()))[1];
  const W = mul(FIX, n.getWorldMatrix());
  const mesh = doc.createMesh(name);
  for (const p of m.listPrimitives()) {
    for (const s of p.listSemantics()) if (s !== "POSITION" && s !== "NORMAL") p.setAttribute(s, null);
    const q = p.clone(); for (const s of q.listSemantics()) q.setAttribute(s, q.getAttribute(s).clone()); if (q.getIndices()) q.setIndices(q.getIndices().clone());
    transformPrimitive(q, W); q.setMaterial(mat(name)); for (const e of q.listExtensions()) q.setExtension(e.extensionName, null); mesh.addPrimitive(q);
  }
  made.push([doc.createNode(n.getName()).setMesh(mesh), name, n.getName()]);
}
for (const c of scene.listChildren()) scene.removeChild(c);
for (const n of root.listNodes()) if (n !== car && !made.some(([m]) => m === n)) n.dispose();
for (const [n] of made) car.addChild(n);
scene.addChild(car);
// Wheels carry hard-edged shading on every tread block; drop it so they can be thinned out, and shade them again after.
const WHEEL = /^Cylinder/;
for (const [n, , srcName] of made) if (WHEEL.test(srcName)) for (const p of n.getMesh().listPrimitives()) p.setAttribute("NORMAL", null);
await doc.transform(prune(), weld());
const PLAN = { tyre: [0.1, 0.014], paint: [0.7, 0.00012], roof: [0.7, 0.0002], rim: [0.25, 0.004], metal: [0.06, 0.01], black: [0.25, 0.004], caliper: [0.35, 0.01], chrome: [0.5, 0.001], lampcup: [0.3, 0.003], tail: [0.4, 0.002], mirrorcap: [0.7, 0.0006], taillens: [0.6, 0.001], handle: [0.5, 0.001] };
for (const [n, name, srcName] of made) {
  let plan = PLAN[name]; if (!plan || /^Plane\.0(01|03)_main/.test(srcName)) continue; // bonnet and wings keep every triangle
  if (/^Cylinder.*_black/.test(srcName) && name === "black") plan = [0.06, 0.02];
  for (const p of n.getMesh().listPrimitives()) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: plan[0], error: plan[1], lockBorder: false });
}
for (const [n, , srcName] of made) if (WHEEL.test(srcName)) for (const p of n.getMesh().listPrimitives()) { unweldPrimitive(p); crease(p, TYRE.test(srcName) ? 0.45 : 0.788); }
await doc.transform(weld());
const count = {}; for (const [n, name] of made) for (const p of n.getMesh().listPrimitives()) count[name] = (count[name] || 0) + p.getIndices().getCount() / 3;
await doc.transform(join({ keepNamed: false, keepMeshes: false }), prune({ keepLeaves: true }), dedup());
for (const m of root.listMeshes()) m.setName(m.listPrimitives().map((p) => p.getMaterial().getName()).join("+"));
for (const e of root.listExtensionsUsed()) e.dispose();
if (process.env.RAW) await io.write(process.env.RAW, doc);
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 13, quantizeNormal: 8 }));
root.getAsset().copyright = '"Honda civic" by Aldios (sketchfab.com/Aldios), CC BY 4.0. Modified: badges removed, simplified.';
root.getAsset().extras = undefined;
await io.write(out, doc);
console.log(count, Object.values(count).reduce((a, b) => a + b, 0));

/** Normals that stay smooth on round faces and sharp on edges (min = cosine of the widest smooth angle). */
function crease(p, min) {
  const a = p.getAttribute("POSITION").getArray(); const T = a.length / 9; const fn = []; const at = new Map();
  for (let t = 0; t < T; t++) {
    const v = (k) => [a[t * 9 + k * 3], a[t * 9 + k * 3 + 1], a[t * 9 + k * 3 + 2]]; const [A, B, C] = [v(0), v(1), v(2)];
    const u = B.map((x, i) => x - A[i]), w = C.map((x, i) => x - A[i]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; fn.push([n, Math.hypot(...n) || 1e-12]);
    [A, B, C].forEach((q) => { const k = q.map((x) => Math.round(x * 2e4)).join(); (at.get(k) || at.set(k, []).get(k)).push(t); });
  }
  const out = new Float32Array(a.length);
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) {
    const i = t * 9 + k * 3; const key = [a[i], a[i + 1], a[i + 2]].map((x) => Math.round(x * 2e4)).join(); const [n, l] = fn[t]; const s = [0, 0, 0];
    for (const o of new Set(at.get(key))) { const [m, ml] = fn[o]; if ((n[0] * m[0] + n[1] * m[1] + n[2] * m[2]) / (l * ml) > min) for (let j = 0; j < 3; j++) s[j] += m[j]; }
    const L = Math.hypot(...s) || 1; for (let j = 0; j < 3; j++) out[i + j] = s[j] / L;
  }
  p.setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(out).setBuffer(root.listBuffers()[0]));
}
