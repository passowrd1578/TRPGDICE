import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeHull, labelsFor, simulateDice, upperIndex, visualDice, faceLabel, VISUAL_LIMIT } from '../src/lib/dicePhysics.ts';

test('each standard die is a closed convex hull with correctly numbered faces', () => {
  for (const sides of [4,6,8,10,12,20]) {
    const hull = makeHull(sides);
    assert.equal(hull.faces.length, sides);
    const edges = new Map();
    for (const [i,face] of hull.faces.entries()) {
      const normal=hull.normals[i], base=hull.vertices[face[0]];
      assert.ok(normal.dot(base)>0);
      for(const vertex of face) assert.ok(Math.abs(hull.vertices[vertex].clone().sub(base).dot(normal))<1e-5);
      for(const vertex of hull.vertices) assert.ok(vertex.clone().sub(base).dot(normal)<1e-5);
      face.forEach((a,j)=>{
        const b=face[(j+1)%face.length],key=[a,b].sort((x,y)=>x-y).join(',');
        edges.set(key,(edges.get(key)||0)+1);
      });
    }
    assert.ok([...edges.values()].every(n=>n===2));
    for (let up=0;up<sides;up++) for(let value=1;value<=sides;value++){
      const labels=labelsFor(hull,{sides,value,origin:'test'},up);
      assert.equal(labels[up],value);
      assert.deepEqual([...labels].sort((a,b)=>a-b),Array.from({length:sides},(_,i)=>i+1));
    }
  }
});
test('physical simulation agrees with the selected random result on the landed face or d4 vertex', () => {
  const specs=[4,6,8,10,12,20].map(sides=>({sides,value:sides,origin:'d'+sides}));
  const sim=simulateDice(specs);
  assert.ok(sim.duration>=1.8 && sim.duration<=5);
  for(const d of sim.dice){
    const final=d.frames.at(-1);
    assert.notDeepEqual(final.q,d.frames[0].q);
    assert.equal(d.labels[upperIndex(d.hull,d.spec.sides,new THREE.Quaternion(...final.q))],d.spec.value);
    assert.ok(final.p.every(Number.isFinite));
    assert.ok(final.p[1]>0 && final.p[1]<2);
  }
});
test('d100 percentile dice include 00 + 0 for 100 and respect the visual cap',()=>{
  const result={total:100,groups:[{notation:'1d100',total:100,rolls:[100]}]};
  const batch=visualDice(result);
  assert.equal(batch.dice.length,2);
  assert.deepEqual(batch.dice.map(d=>faceLabel(d,d.value)),['00','0']);
  const large=visualDice({total:30,groups:[{notation:'30d6',rolls:Array(30).fill(1),total:30},{notation:'1d7',rolls:[1],total:1}]});
  assert.equal(large.dice.length,VISUAL_LIMIT);
  assert.equal(large.omitted,6);
  assert.equal(large.nonstandard,1);
});
