import * as THREE from "three";
import * as CANNON from "cannon-es";
import type { RollResult } from "./dice";

export type VisualDie = { sides: number; value: number; labelMode?: "tens" | "ones"; origin: string };
export type Hull = { vertices: THREE.Vector3[]; faces: number[][]; normals: THREE.Vector3[] };
export const VISUAL_LIMIT = 24;
export const STANDARD = new Set([4, 6, 8, 10, 12, 20, 100]);

export function visualDice(result: RollResult) {
  const dice: VisualDie[] = [];
  let omitted = 0, nonstandard = 0;
  for (const group of result.groups) {
    const sides = Number(group.notation.split("d")[1]);
    for (const value of group.rolls) {
      if (!STANDARD.has(sides)) { nonstandard++; continue; }
      const pieces: VisualDie[] = sides === 100
        ? [{ sides: 10, value: Math.floor(value % 100 / 10), labelMode: "tens", origin: "d100" },
          { sides: 10, value: value % 10, labelMode: "ones", origin: "d100" }]
        : [{ sides, value, origin: `d${sides}` }];
      if (dice.length + pieces.length > VISUAL_LIMIT) { omitted++; continue; }
      dice.push(...pieces);
    }
  }
  return { dice, omitted, nonstandard };
}

function orderFace(vertices: THREE.Vector3[], indices: number[], normal: THREE.Vector3) {
  const center = indices.reduce((v, i) => v.add(vertices[i]), new THREE.Vector3()).multiplyScalar(1 / indices.length);
  const u = vertices[indices[0]].clone().sub(center).normalize();
  const v = normal.clone().cross(u).normalize();
  return indices.slice().sort((i, j) => {
    const a = vertices[i].clone().sub(center), b = vertices[j].clone().sub(center);
    return Math.atan2(a.dot(v), a.dot(u)) - Math.atan2(b.dot(v), b.dot(u));
  });
}

function makeD10(): Hull {
  const h = (1 - Math.cos(Math.PI / 5)) / (1 + Math.cos(Math.PI / 5));
  const vertices = Array.from({ length: 10 }, (_, i) => new THREE.Vector3(Math.cos(i * Math.PI / 5), i % 2 === 0 ? h : -h, Math.sin(i * Math.PI / 5)));
  vertices.push(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0));
  const faces: number[][] = [], normals: THREE.Vector3[] = [];
  for (let i = 0; i < 10; i++) {
    const indices = [i, (i + 9) % 10, i % 2 ? 10 : 11, (i + 1) % 10];
    const a = vertices[indices[0]], b = vertices[indices[1]], c = vertices[indices[2]];
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (n.dot(a) < 0) n.negate();
    faces.push(orderFace(vertices, indices, n)); normals.push(n);
  }
  return { vertices, faces, normals };
}

export function makeHull(sides: number): Hull {
  let hull: Hull;
  if (sides === 10) hull = makeD10();
  else {
    const geometry = sides === 4 ? new THREE.TetrahedronGeometry(1) : sides === 6 ? new THREE.BoxGeometry(1.5, 1.5, 1.5) :
      sides === 8 ? new THREE.OctahedronGeometry(1) : sides === 12 ? new THREE.DodecahedronGeometry(1) : new THREE.IcosahedronGeometry(1);
    const raw = geometry.index ? geometry.toNonIndexed() : geometry;
    const positions = raw.getAttribute("position");
    const vertices: THREE.Vector3[] = [], faces: number[][] = [], normals: THREE.Vector3[] = [];
    const keys = new Map<string, number>();
    const idx = (p: THREE.Vector3) => {
      const k = p.toArray().map(v => Math.round(v * 1e5)).join(",");
      if (!keys.has(k)) { keys.set(k, vertices.length); vertices.push(p); }
      return keys.get(k)!;
    };
    for (let i = 0; i < positions.count; i += 3) {
      const a = new THREE.Vector3().fromBufferAttribute(positions, i);
      const b = new THREE.Vector3().fromBufferAttribute(positions, i + 1);
      const c = new THREE.Vector3().fromBufferAttribute(positions, i + 2);
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      if (n.dot(a) < 0) n.negate();
      let f = normals.findIndex(v => v.dot(n) > 0.99999);
      if (f < 0) { f = normals.length; normals.push(n); faces.push([]); }
      for (const p of [a, b, c]) { const vi = idx(p); if (!faces[f].includes(vi)) faces[f].push(vi); }
    }
    for(let i=0; i<faces.length; i++) faces[i] = orderFace(vertices, faces[i], normals[i]);
    if(raw!==geometry) raw.dispose(); geometry.dispose();
    hull = { vertices, faces, normals };
  }
  const rad = Math.max(...hull.vertices.map(v => v.length()));
  hull.vertices.forEach(v => v.multiplyScalar(0.86 / rad));
  return hull;
}

export function hullGeometry(hull: Hull) {
  const positions: number[] = [];
  for (const face of hull.faces) for (let i=1; i<face.length-1; i++) {
    for (const idx of [face[0],face[i],face[i+1]]) positions.push(...hull.vertices[idx].toArray());
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals(); return geo;
}

export type Pose = { p: [number, number, number]; q: [number, number, number, number] };
export type SimulatedDie = { spec: VisualDie; hull: Hull; frames: Pose[]; labels: number[]; upIndex: number };
export type Simulation = { dice: SimulatedDie[]; width: number; depth: number; fps: number; duration: number };

export function upperIndex(hull: Hull, sides: number, q: THREE.Quaternion) {
  const candidates = sides === 4 ? hull.vertices : hull.normals;
  let best = 0, bestY = -Infinity;
  candidates.forEach((v,i) => { const y = v.clone().applyQuaternion(q).y; if (y > bestY) { bestY = y; best = i; } });
  return best;
}

export function labelsFor(hull: Hull, spec: VisualDie, upIndex: number) {
  const count = spec.sides, min = spec.labelMode ? 0 : 1, max = min + count - 1;
  const labels = Array<number>(count).fill(-1);
  labels[upIndex] = spec.value;
  const used = new Set([spec.value]);
  // For opposite faces, keep complementary values when the shape has pairs.
  if (spec.sides !== 4) {
    function pair(i: number) { return hull.normals.findIndex((n,j) => j !== i && n.dot(hull.normals[i]) < -0.9999); }
    const opposite = pair(upIndex);
    if (opposite !== -1) {
      labels[opposite] = min + max - spec.value; used.add(labels[opposite]);
    }
    for (let i=0; i<count; i++) if (labels[i] === -1) {
      const j = pair(i);
      const v = Array.from({length:count},(_,k)=>k+min).find(x => !used.has(x) && (j === -1 || labels[j] !== -1 || !used.has(min + max - x)));
      if (v === undefined) continue;
      labels[i] = v; used.add(v);
      if (j !== -1 && labels[j] === -1) { labels[j] = min + max - v; used.add(labels[j]); }
    }
  }
  for (let i=0; i<count; i++) if (labels[i] === -1) {
    const v = Array.from({length:count},(_,k)=>k+min).find(x=>!used.has(x))!;
    labels[i] = v; used.add(v);
  }
  return labels;
}

export function simulateDice(specs: VisualDie[]): Simulation {
  const fps = 60, timestep = 1 / 120;
  const columns = Math.min(6, Math.max(1, Math.ceil(Math.sqrt(specs.length * 1.45))));
  const rows = Math.max(1, Math.ceil(specs.length / columns));
  const width = Math.max(8, columns * 2.25 + 2), depth = Math.max(6, rows * 2.25 + 2);
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -18, 0), allowSleep: true });
  world.defaultContactMaterial.friction = 0.48;
  world.defaultContactMaterial.restitution = 0.33;
  (world.solver as CANNON.GSSolver).iterations = 15;
  const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(ground);
  function wall(x: number,z: number,hx: number,hz: number) {
    world.addBody(new CANNON.Body({ mass:0, position:new CANNON.Vec3(x,2.5,z), shape:new CANNON.Box(new CANNON.Vec3(hx,2.5,hz)) }));
  }
  wall(width/2+.1,0,.1,depth/2+.2); wall(-width/2-.1,0,.1,depth/2+.2);
  wall(0,depth/2+.1,width/2+.2,.1); wall(0,-depth/2-.1,width/2+.2,.1);
  const physical = specs.map((spec,i) => {
    const hull = makeHull(spec.sides);
    const shape = new CANNON.ConvexPolyhedron({ vertices:hull.vertices.map(v=>new CANNON.Vec3(v.x,v.y,v.z)), faces:hull.faces });
    const body = new CANNON.Body({ mass:1, shape, linearDamping:.38, angularDamping:.37, sleepSpeedLimit:.14, sleepTimeLimit:.35 });
    const col=i%columns, row=Math.floor(i/columns);
    body.position.set((col-(columns-1)/2)*2.15, 2.7+Math.random()*1.15, (row-(rows-1)/2)*2.15);
    body.quaternion.setFromEuler(Math.random()*6.28,Math.random()*6.28,Math.random()*6.28);
    body.velocity.set((Math.random()-.5)*4.2, -0.8-Math.random()*2.4,(Math.random()-.5)*4.2);
    body.angularVelocity.set((Math.random()-.5)*22,(Math.random()-.5)*22,(Math.random()-.5)*22);
    world.addBody(body);
    return { spec,hull,body,frames:[] as Pose[] };
  });
  function capture() {
    for(const {body,frames} of physical) {
      frames.push({ p:[body.position.x,body.position.y,body.position.z],q:[body.quaternion.x,body.quaternion.y,body.quaternion.z,body.quaternion.w] });
    }
  }
  capture();
  const maxFrames = 300;
  for(let frame=1; frame<=maxFrames;frame++) {
    world.step(timestep); world.step(timestep); capture();
    if(frame>110 && physical.every(d=>d.body.sleepState===CANNON.Body.SLEEPING)) break;
  }
  const dice = physical.map(({spec,hull,body,frames})=>{
    const q = new THREE.Quaternion(body.quaternion.x,body.quaternion.y,body.quaternion.z,body.quaternion.w);
    const upIndex=upperIndex(hull,spec.sides,q);
    return {spec,hull,frames,upIndex,labels:labelsFor(hull,spec,upIndex)};
  });
  return { dice,width,depth,fps,duration:(dice[0]?.frames.length-1 || 0)/fps };
}

export function faceLabel(spec: VisualDie, label: number) {
  return spec.labelMode === "tens" ? String(label * 10).padStart(2,"0") : String(label);
}
