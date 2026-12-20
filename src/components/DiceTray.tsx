"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { faceLabel, hullGeometry, simulateDice, visualDice, type SimulatedDie } from "@/lib/dicePhysics";
import type { RollResult } from "@/lib/dice";
import { startCanvasTray } from "@/lib/canvasDice";

let useSoftwareRenderer = false;

export type TrayRoll = { id: string; result: RollResult };
const colors: Record<number, number> = {4:0x6f4bb3,6:0xb4443d,8:0x268e88,10:0x265fa4,12:0x4e9250,20:0xb37926};
function makeLabel(text: string, materialCache: Map<string, THREE.MeshBasicMaterial>) {
  let material = materialCache.get(text);
  if (!material) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0,0,256,256);
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="bold 156px Arial, sans-serif"; ctx.fillStyle="#fff9e8";
    ctx.strokeStyle="rgba(0,0,0,.22)"; ctx.lineWidth=3;
    ctx.strokeText(text,128,130); ctx.fillText(text,128,130);
    if(text==="6" || text==="9"){ctx.fillRect(93,207,70,7);}
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    material = new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
    materialCache.set(text,material);
  }
  return material;
}
function addLabel(group: THREE.Group, position: THREE.Vector3, normal: THREE.Vector3, size:number, text:string, materials:Map<string,THREE.MeshBasicMaterial>, up?:THREE.Vector3) {
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(size,size),makeLabel(text,materials));
  plane.position.copy(position).addScaledVector(normal,.006);
  const y = (up ?? new THREE.Vector3(0,1,0)).clone().addScaledVector(normal,-(up ?? new THREE.Vector3(0,1,0)).dot(normal));
  if(y.lengthSq()<.001) y.set(0,0,1).addScaledVector(normal,-normal.z);
  y.normalize();
  const x=y.clone().cross(normal).normalize();
  plane.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,normal));
  group.add(plane);
}

function makeDie(die:SimulatedDie, materials:Map<string,THREE.MeshBasicMaterial>) {
  const g=new THREE.Group();
  const geo=hullGeometry(die.hull);
  const color = die.spec.labelMode==="tens" ? 0x207f9b : die.spec.labelMode==="ones" ? 0x7749b3 : colors[die.spec.sides];
  const body=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.44,metalness:.08,flatShading:true}));
  body.castShadow=true;body.receiveShadow=true;g.add(body);
  const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geo,12),new THREE.LineBasicMaterial({color:0x130e09,transparent:true,opacity:.30}));
  g.add(edges);
  const {hull,labels,spec}=die;
  hull.faces.forEach((face,i)=>{
    const normal=hull.normals[i];
    const center=face.reduce((v,idx)=>v.add(hull.vertices[idx]),new THREE.Vector3()).multiplyScalar(1/face.length);
    if(spec.sides===4) {
      for(const idx of face){
        const vertex=hull.vertices[idx], pos=vertex.clone().lerp(center,.45);
        addLabel(g,pos,normal,.36,faceLabel(spec,labels[idx]),materials,vertex.clone().sub(center));
      }
      return;
    }
    let radius=Infinity;
    for(let j=0;j<face.length;j++){
      const a=hull.vertices[face[j]], b=hull.vertices[face[(j+1)%face.length]];
      const edge=b.clone().sub(a); const dist=center.clone().sub(a).cross(edge).length()/edge.length();
      radius=Math.min(radius,dist);
    }
    addLabel(g,center,normal,Math.min(1.38,radius*2.15),faceLabel(spec,labels[i]),materials);
  });
  return g;
}

export default function DiceTray({roll,onComplete}:{roll:TrayRoll|null;onComplete:()=>void}) {
  const host=useRef<HTMLDivElement>(null);
  const complete=useRef(onComplete);
  const skipRef=useRef<()=>void>(()=>{});
  const [phase,setPhase]=useState<"idle"|"rolling"|"done"|"fallback">("idle");
  const [info,setInfo]=useState("");
  useEffect(()=>{complete.current=onComplete;},[onComplete]);
  useEffect(()=>{
    if(!roll||!host.current)return;
    const container=host.current;
    const batch=visualDice(roll.result);
    setPhase("rolling");
    const messages=[];
    if(batch.omitted)messages.push(`화면에는 최대 24개의 실제 모형만 표시 · ${batch.omitted}개는 결과 목록에서 확인`);
    if(batch.nonstandard)messages.push(`비표준 ${batch.nonstandard}개는 숫자 결과로만 표시`);
    if(batch.dice.some(d=>d.origin==="d100"))messages.push("d100: 청록색 십의 자리 + 보라색 일의 자리 (00·0 = 100)");
    setInfo(messages.join(" · "));
    let stop=false, raf=0, timer=0, renderer:THREE.WebGLRenderer|undefined, scene:THREE.Scene|undefined, resizeObserver:ResizeObserver|undefined;
    let finished=false;
    let software:ReturnType<typeof startCanvasTray>|undefined;
    const finish=(fallback=false)=>{
      if(stop||finished)return;
      finished=true;setPhase(fallback?"fallback":"done");complete.current();
    };
    // Give React a paint opportunity before precomputing rigid-body trajectories.
    timer=window.setTimeout(()=>{
      if(stop)return;
      if(!batch.dice.length){finish(true);return;}
      let sim:ReturnType<typeof simulateDice>;
      try { sim=simulateDice(batch.dice); } catch(err) { console.warn("Dice simulation failed",err); finish(true); return; }
      function softwareFallback(){
        try {
          software=startCanvasTray(container,sim,()=>finish());
          skipRef.current=software.skip;
        } catch(err) { console.warn("Canvas renderer unavailable",err); finish(true); }
      }
      if(useSoftwareRenderer){softwareFallback();return;}
      try {
        renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
        renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));
        renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
        renderer.outputColorSpace=THREE.SRGBColorSpace;
        renderer.toneMapping=THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure=1.30;
        renderer.domElement.setAttribute("aria-label","물리적으로 굴러가는 3D 주사위");
        container.appendChild(renderer.domElement);
        scene=new THREE.Scene();
        scene.background=new THREE.Color(0x131c19);
        const camera=new THREE.OrthographicCamera(-5,5,4,-4,.1,100);
        camera.position.set(0,Math.max(sim.width,sim.depth)*1.2,sim.depth*.62);camera.lookAt(0,.4,0);
        scene.add(new THREE.HemisphereLight(0xf0f6ee,0x4b3521,2.4));
        const key=new THREE.DirectionalLight(0xffedd3,3.2);
        key.position.set(-6,10,6);key.castShadow=true;
        key.shadow.mapSize.set(1024,1024);
        const span=Math.max(sim.width,sim.depth)*.8;
        key.shadow.camera.left=-span;key.shadow.camera.right=span;key.shadow.camera.top=span;key.shadow.camera.bottom=-span;
        key.shadow.camera.near=.1;key.shadow.camera.far=30;key.shadow.bias=-.0007;key.shadow.normalBias=.025;
        scene.add(key);
        const floor=new THREE.Mesh(new THREE.BoxGeometry(sim.width,.15,sim.depth),new THREE.MeshStandardMaterial({color:0x284a3b,roughness:1}));
        floor.position.y=-.075;floor.receiveShadow=true;scene.add(floor);
        const rimMaterial=new THREE.MeshStandardMaterial({color:0x6e4931,roughness:.68});
        for(const [x,z,w,d] of [[-sim.width/2,0,.23,sim.depth+.4],[sim.width/2,0,.23,sim.depth+.4],[0,-sim.depth/2,sim.width,.23],[0,sim.depth/2,sim.width,.23]]){
          const rim=new THREE.Mesh(new THREE.BoxGeometry(w,.35,d),rimMaterial);rim.position.set(x,.1,z);rim.receiveShadow=true;scene.add(rim);
        }
        const materials=new Map<string,THREE.MeshBasicMaterial>();
        const meshes=sim.dice.map(d=>makeDie(d,materials));
        meshes.forEach(g=>scene!.add(g));
        let last=0;
        function renderAt(frame:number){
          const a=Math.floor(frame),b=Math.min(a+1,sim.dice[0].frames.length-1),fraction=frame-a;
          for(let i=0;i<meshes.length;i++){
            const fa=sim.dice[i].frames[a],fb=sim.dice[i].frames[b];
            meshes[i].position.fromArray(fa.p).lerp(new THREE.Vector3().fromArray(fb.p),fraction);
            meshes[i].quaternion.fromArray(fa.q).slerp(new THREE.Quaternion().fromArray(fb.q),fraction);
          }
          last=frame; renderer!.render(scene!,camera);
        }
        const resize=()=>{
          if(stop||!renderer)return;
          const w=Math.max(1,container.clientWidth),h=Math.max(1,container.clientHeight),aspect=w/h;
          const ww=Math.max(sim.width+1.1,(sim.depth+2.6)*aspect);
          const hh=ww/aspect;camera.left=-ww/2;camera.right=ww/2;camera.top=hh/2;camera.bottom=-hh/2;
          camera.updateProjectionMatrix();renderer.setSize(w,h,false);renderAt(last);
        };
        resizeObserver=new ResizeObserver(resize);resizeObserver.observe(container);resize();
        const lastFrame=sim.dice[0].frames.length-1;
        skipRef.current=()=>{if(stop)return;cancelAnimationFrame(raf);renderAt(lastFrame);finish();};
        let start:number|undefined;
        const loop=(now:number)=>{
          if(stop||finished)return;
          start??=now;
          const frame=Math.min((now-start)*sim.fps/1000,lastFrame);
          renderAt(frame);
          if(frame>=lastFrame)finish();else raf=requestAnimationFrame(loop);
        };
        if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)skipRef.current();
        else raf=requestAnimationFrame(loop);
      }catch(err){
        console.warn("WebGL unavailable; switching to Canvas projection",err);
        cancelAnimationFrame(raf);resizeObserver?.disconnect();renderer?.dispose();renderer?.domElement.remove();
        useSoftwareRenderer=true;softwareFallback();
      }
    },30);
    skipRef.current=()=>{window.clearTimeout(timer);finish(true);};
    return ()=>{
      stop=true;window.clearTimeout(timer);cancelAnimationFrame(raf);resizeObserver?.disconnect();software?.dispose();skipRef.current=()=>{};
      if(scene){
        const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();
        scene.traverse(o=>{
          if(o instanceof THREE.Mesh||o instanceof THREE.LineSegments){
            geometries.add(o.geometry);
            (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{materials.add(m);const map=(m as THREE.MeshBasicMaterial).map;if(map)textures.add(map);});
          }
          if(o instanceof THREE.Light && "shadow" in o)(o as THREE.DirectionalLight).shadow?.dispose();
        });
        textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());
      }
      renderer?.dispose();renderer?.domElement.remove();
    };
  },[roll]);
  return <section className="panel tray-panel" aria-label="3D 주사위 굴림">
    <div className="history-top"><h2>주사위 트레이</h2><span className="tray-state" role="status">{phase==="rolling"?"굴리는 중…":phase==="done"?"굴림 완료":phase==="fallback"?"숫자 결과 표시":"대기 중"}</span></div>
    <div className="tray-viewport" ref={host}>
      {phase==="idle"&&<div className="tray-placeholder">판정식을 입력하고 주사위를 굴리세요.</div>}
      {phase==="fallback"&&<div className="tray-placeholder">이 굴림은 3D 모형 없이 결과 목록으로 표시됩니다.</div>}
    </div>
    {phase==="rolling"&&<button className="tag tray-skip" type="button" onClick={()=>skipRef.current()}>애니메이션 건너뛰기</button>}
    {info&&<p className="muted hint">{info}</p>}
  </section>;
}
