/**
 * Builds public/3d/showcar.glb from Khronos "Car Concept" (CC BY 4.0, Eric Chadwick / DGG).
 * Removes logos, textures and hidden parts; simplifies; merges per group + material; quantizes + meshopt.
 *   node build-car.mjs <CarConcept.glb> <out.glb>
 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { weld, simplify, join, prune, dedup, meshopt, flatten, normals } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
const [src, out] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(src);
const root = doc.getRoot();
const scene = root.listScenes()[0];
const nodes = root.listNodes();
const by = (n) => nodes.find((x) => x.getName() === n);

// 1) Drop: logos (steering emblem), brake-hidden and never-seen parts.
const DROP = /^(InteriorSteeringEmblem|BodyHoodInterior01|BodyHoodInterior02|BodyHoodUnder|Engine|InteriorPedal.*|InteriorRearHatch|Axles|InteriorFloormats|InteriorSteeringCylinder_x)$/;
for (const n of nodes) if (DROP.test(n.getName())) n.setMesh(null);

// 2) One flat material per look. Names are what the website code looks for.
const MAT = [
  [/^Paint 1/, "paint"], [/^Paint 2/, "trim"], [/^Glass/, "glass"], [/^Headlight/, "headlight"], [/^Brakelight/, "tail"],
  [/^Signal/, "signal"], [/^Interior 3/, "seat"], [/^Mirror|^Rim2/, "chrome"], [/^Rim1/, "rim"], [/^Brake$/, "caliper"], [/^Disc|^Hardware/, "metal"],
  [/^Tire/, "tyre"], [/^License/, "plate"], [/^Dashboard/, "screen"],
];
const mats = new Map();
const slim = (m) => {
  const name = MAT.find(([re]) => re.test(m?.getName() || ""))?.[1] || "black";
  if (!mats.has(name)) mats.set(name, doc.createMaterial(name).setDoubleSided(true).setBaseColorFactor([(mats.size + 1) / 20, 0, 0, 1]));
  return mats.get(name);
};
for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
  p.setMaterial(slim(p.getMaterial()));
  for (const s of p.listSemantics()) if (s !== "POSITION" && s !== "NORMAL" && !(s === "TEXCOORD_0" && p.getMaterial().getName() === "plate")) p.setAttribute(s, null);
  for (const t of p.listTargets()) p.removeTarget(t);
  for (const e of p.listExtensions()) p.setExtension(e.extensionName, null);
}
for (const e of root.listExtensionsUsed()) e.dispose();

// 3) Regroup into: body, doorL, doorR, 4 wheels (each spinning part flat under its own pivot).
const groups = { doorL: by("BodyDoorLColor1"), doorR: by("BodyDoorRColor1"), wheelFL: by("WheelFrontL"), wheelFR: by("WheelFrontR"), wheelRL: by("WheelRearL"), wheelRR: by("WheelRearR") };
const rootNode = doc.createNode("car");
const G = { body: doc.createNode("body") };
for (const [k, n] of Object.entries(groups)) G[k] = doc.createNode(k).setMatrix(n.getWorldMatrix());
const owner = (n) => { for (let x = n; x; x = x.getParentNode?.()) for (const [k, g] of Object.entries(groups)) if (x === g) return k; return "body"; };
const inv = (m) => { // rigid/affine 4x4 inverse
  const a = Array.from(m), o = new Array(16).fill(0); const [a00,a01,a02,,a10,a11,a12,,a20,a21,a22,,x,y,z] = a;
  const b01=a22*a11-a12*a21,b11=-a22*a10+a12*a20,b21=a21*a10-a11*a20; const d=1/(a00*b01+a01*b11+a02*b21);
  o[0]=b01*d;o[1]=(-a22*a01+a02*a21)*d;o[2]=(a12*a01-a02*a11)*d;o[4]=b11*d;o[5]=(a22*a00-a02*a20)*d;o[6]=(-a12*a00+a02*a10)*d;o[8]=b21*d;o[9]=(-a21*a00+a01*a20)*d;o[10]=(a11*a00-a01*a10)*d;
  o[12]=-(x*o[0]+y*o[4]+z*o[8]);o[13]=-(x*o[1]+y*o[5]+z*o[9]);o[14]=-(x*o[2]+y*o[6]+z*o[10]);o[15]=1;return o; };
const mul = (a,b)=>{const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){o[c*4+r]=0;for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];}return o;};
const leaves = nodes.filter((n) => n.getMesh()).map((n) => ({ n, k: owner(n), w: n.getWorldMatrix(), name: n.getName() }));
const made = [];
for (const { n, k, w, name } of leaves) {
  const local = k === "body" ? w : mul(inv(G[k].getMatrix()), w);
  const c = doc.createNode(name || "part").setMatrix(local).setMesh(n.getMesh());
  // brake caliper must not turn with the wheel: keep it on the body
  if (/BrakePad/.test(name)) { c.setMatrix(w); G.body.addChild(c); } else G[k].addChild(c);
  made.push(c);
}
for (const c of scene.listChildren()) scene.removeChild(c);
for (const n of nodes) n.dispose();
for (const g of Object.values(G)) rootNode.addChild(g);
scene.addChild(rootNode);

// 4) Simplify: tiny busy parts hard, body gently.
await doc.transform(prune(), dedup(), weld());
const { simplifyPrimitive } = await import("@gltf-transform/functions");
const plan = [[/Wipers$/, 0.06, 0.02], [/Rim$/, 0.3, 0.004], [/BrakePad/, 0.18, 0.01], [/Seats|Cage|Pillar|Mid|RearPanels|SteeringC/, 0.35, 0.006], [/Window|Windshield$/, 0.6, 0.001], [/./, 0.5, 0.002]];
// Painted panels keep every triangle: simplifying them leaves ragged edges and dents in the reflections.
const KEEP = /Color1|Color2|BodyHood$|Pillars|Roof|Topgrill|Headlights|Taillights|Turnsignals|Plate/;
const doneMesh = new Set();
for (const c of made) { const m = c.getMesh(); if (doneMesh.has(m) || KEEP.test(c.getName())) continue; doneMesh.add(m); const [, ratio, error] = plan.find(([re]) => re.test(c.getName()));
  for (const p of m.listPrimitives()) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error, lockBorder: false }); }
await doc.transform(join({ keepNamed: false, keepMeshes: false }), prune({ keepLeaves: true }), dedup());
let tris = 0, prims = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { tris += p.getIndices().getCount() / 3; prims++; }
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 14, quantizeNormal: 10 }));
root.getAsset().copyright = "Car Concept (c) 2024 Darmstadt Graphics Group GmbH, by Eric Chadwick, CC BY 4.0. Modified: logos and textures removed, simplified.";
await io.write(out, doc);
for (const n of root.listNodes()) console.log(n.getName(), n.getMesh() ? n.getMesh().listPrimitives().map((p) => p.getMaterial().getName() + ":" + p.getIndices().getCount() / 3).join(" ") : "", n.getTranslation().map((x) => +x.toFixed(2)).join(","));
console.log({ tris, prims });
