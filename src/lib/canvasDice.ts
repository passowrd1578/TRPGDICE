import * as THREE from "three";
import { faceLabel, type SimulatedDie, type Simulation } from "./dicePhysics";

const COLORS: Record<number,number>={4:0x936bd2,6:0xd25444,8:0x36a99d,10:0x3979ca,12:0x69aa5c,20:0xd99c38};
type Point={x:number;y:number};
type FaceDraw={depth:number;points:Point[];color:string;labels:{pos:THREE.Vector3;normal:THREE.Vector3;up?:THREE.Vector3;size:number;text:string}[]};
function shade(color:number,lighting:number){
  const channel=(shift:number)=>Math.min(255,Math.round(((color>>shift)&255)*lighting));
  return `rgb(${channel(16)},${channel(8)},${channel(0)})`;
}
function faceCenter(die:SimulatedDie,face:number[]){
  return face.reduce((v,i)=>v.add(die.hull.vertices[i]),new THREE.Vector3()).divideScalar(face.length);
}

/** Software renderer for the same rigid-body poses and convex 3D geometry.
 *  Orthographic projection + depth-sorted visible polygons does not need WebGL.
 */
export function startCanvasTray(host:HTMLElement,sim:Simulation,onDone:()=>void) {
  const canvas=document.createElement("canvas");
  canvas.setAttribute("aria-label","물리적으로 굴러가는 3D 주사위 (Canvas 렌더러)");
  const context=canvas.getContext("2d");
  if(!context)throw new Error("Canvas 2D is unavailable");
  const ctx=context;
  host.appendChild(canvas);
  const view=new THREE.Vector3(0,1.4,.72).normalize();
  const right=new THREE.Vector3(1,0,0);
  const up=view.clone().cross(right).normalize();
  const light=new THREE.Vector3(-.45,1,.55).normalize();
  const lastFrame=sim.dice[0].frames.length-1;
  let width=1,height=1,scale=1,ratio=1,last=0,raf=0,stopped=false,finished=false,start:number|undefined;

  function project(v:THREE.Vector3):Point{
    return {x:width/2+v.dot(right)*scale,y:height/2+(.45-v.dot(up))*scale};
  }
  function path(points:Point[]){
    ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();
  }
  function rectangle(x1:number,z1:number,x2:number,z2:number,y:number){
    return [new THREE.Vector3(x1,y,z1),new THREE.Vector3(x2,y,z1),new THREE.Vector3(x2,y,z2),new THREE.Vector3(x1,y,z2)].map(project);
  }
  function drawLabel(label:FaceDraw["labels"][number]){
    const normal=label.normal;const v=(label.up??new THREE.Vector3(0,1,0)).clone();
    v.addScaledVector(normal,-v.dot(normal));
    if(v.lengthSq()<.001)v.set(0,0,1).addScaledVector(normal,-normal.z);
    v.normalize();
    const u=v.clone().cross(normal).normalize();
    const p=project(label.pos.clone().addScaledVector(normal,.006));
    const dx=project(label.pos.clone().add(u)),dy=project(label.pos.clone().sub(v)),origin=project(label.pos);
    ctx.save();
    ctx.transform(dx.x-origin.x,dx.y-origin.y,dy.x-origin.x,dy.y-origin.y,p.x,p.y);
    ctx.fillStyle="#fff9e8";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font=`bold ${label.size*.72}px Arial, sans-serif`;
    ctx.lineWidth=.014;ctx.strokeStyle="rgba(0,0,0,.30)";
    ctx.strokeText(label.text,0,0);ctx.fillText(label.text,0,0);
    if(label.text==="6"||label.text==="9")ctx.fillRect(-label.size*.16,label.size*.34,label.size*.32,.026);
    ctx.restore();
  }
  function render(frame:number){
    if(stopped)return;
    last=frame;const a=Math.floor(frame),b=Math.min(a+1,lastFrame),t=frame-a;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.fillStyle="#131c19";ctx.fillRect(0,0,width,height);
    const outside=rectangle(-sim.width/2-.18,-sim.depth/2-.18,sim.width/2+.18,sim.depth/2+.18,.03);
    path(outside);ctx.fillStyle="#82603d";ctx.fill();ctx.strokeStyle="#332719";ctx.lineWidth=2;ctx.stroke();
    const inner=rectangle(-sim.width/2,-sim.depth/2,sim.width/2,sim.depth/2,0);
    path(inner);const gradient=ctx.createLinearGradient(0,height*.2,width,height*.9);gradient.addColorStop(0,"#375d48");gradient.addColorStop(1,"#223c30");
    ctx.fillStyle=gradient;ctx.fill();ctx.strokeStyle="#b08a5a";ctx.lineWidth=1.5;ctx.stroke();
    const faces:FaceDraw[]=[];
    for(const die of sim.dice){
      const fa=die.frames[a],fb=die.frames[b];
      const position=new THREE.Vector3(...fa.p).lerp(new THREE.Vector3(...fb.p),t);
      const q=new THREE.Quaternion(...fa.q).slerp(new THREE.Quaternion(...fb.q),t);
      const shadow=project(new THREE.Vector3(position.x,0,position.z));
      ctx.save();ctx.translate(shadow.x,shadow.y);ctx.scale(1,.54);
      const radius=scale*(.69+position.y*.13);
      const shadowGradient=ctx.createRadialGradient(0,0,0,0,0,radius);
      shadowGradient.addColorStop(0,`rgba(0,0,0,${Math.max(.10,.38-position.y*.06)})`);shadowGradient.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle=shadowGradient;ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fill();ctx.restore();
      const vertices=die.hull.vertices.map(v=>v.clone().applyQuaternion(q).add(position));
      const color=die.spec.labelMode==="tens"?0x329caf:die.spec.labelMode==="ones"?0x9669c7:COLORS[die.spec.sides];
      for(let i=0;i<die.hull.faces.length;i++){
        const face=die.hull.faces[i],localNormal=die.hull.normals[i],normal=localNormal.clone().applyQuaternion(q);
        if(normal.dot(view)<=0.008)continue; // hide back faces
        const localCenter=faceCenter(die,face),center=localCenter.clone().applyQuaternion(q).add(position);
        const labels:FaceDraw["labels"]=[];
        if(die.spec.sides===4){
          for(const index of face){
            const vertex=die.hull.vertices[index];
            const localPos=vertex.clone().lerp(localCenter,.45);
            labels.push({pos:localPos.applyQuaternion(q).add(position),normal,
              up:vertex.clone().sub(localCenter).applyQuaternion(q),size:.36,text:faceLabel(die.spec,die.labels[index])});
          }
        }else{
          let r=Infinity;
          for(let j=0;j<face.length;j++){
            const x=die.hull.vertices[face[j]],y=die.hull.vertices[face[(j+1)%face.length]],edge=y.clone().sub(x);
            r=Math.min(r,localCenter.clone().sub(x).cross(edge).length()/edge.length());
          }
          const localUp=new THREE.Vector3(0,1,0).addScaledVector(localNormal,-localNormal.y);
          if(localUp.lengthSq()<.001)localUp.set(0,0,1).addScaledVector(localNormal,-localNormal.z);
          labels.push({pos:center,normal,up:localUp.applyQuaternion(q),size:Math.min(1.38,r*2.15),text:faceLabel(die.spec,die.labels[i])});
        }
        const lighting=.60+Math.max(0,normal.dot(light))*.55;
        faces.push({depth:center.dot(view),points:face.map(idx=>project(vertices[idx])),color:shade(color,lighting),labels});
      }
    }
    faces.sort((a,b)=>a.depth-b.depth);
    for(const face of faces){
      path(face.points);ctx.fillStyle=face.color;ctx.fill();
      ctx.strokeStyle="rgba(20,15,12,.64)";ctx.lineWidth=.8;ctx.stroke();
      ctx.save();ctx.clip();for(const label of face.labels)drawLabel(label);ctx.restore();
    }
  }
  function resize(){
    if(stopped)return;
    width=Math.max(1,host.clientWidth);height=Math.max(1,host.clientHeight);ratio=Math.min(window.devicePixelRatio||1,1.75);
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    scale=Math.min(width/(sim.width+1),height/(sim.depth+3.0));render(last);
  }
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  function finish(){if(stopped||finished)return;finished=true;onDone();}
  function skip(){if(stopped)return;cancelAnimationFrame(raf);render(lastFrame);finish();}
  function tick(now:number){
    if(stopped||finished)return;
    start??=now;
    const frame=Math.min(lastFrame,(now-start)*sim.fps/1000);
    render(frame);
    if(frame>=lastFrame)finish();else raf=requestAnimationFrame(tick);
  }
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)queueMicrotask(skip);
  else raf=requestAnimationFrame(tick);
  return {skip,dispose:()=>{stopped=true;cancelAnimationFrame(raf);observer.disconnect();canvas.remove();}};
}
