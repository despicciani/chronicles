import React,{useLayoutEffect,useRef} from 'react';
import type {MapProjectileVfx} from '../shared/types';
import {paintProjectile,projectileAnimation,type ActiveAnim} from './stage/projectileFrames';
import {impactRegions,layerLimit} from './stage/impactBounds';

interface ProjectileVfxCanvasProps {
  projectiles: MapProjectileVfx[];
  mapId:string;
  cellPx:number;
  gridWidth:number;
  gridHeight:number;
}

function retire(canvas:HTMLCanvasElement){
  if(canvas.hidden)return;
  canvas.hidden=true;
  canvas.width=canvas.height=1;
}

export const ProjectileVfxCanvas:React.FC<ProjectileVfxCanvasProps>=({
  projectiles,mapId,cellPx,gridWidth,gridHeight
})=>{
  const layers=useRef<(HTMLCanvasElement|null)[]>([]);
  const timeline=useRef(new Map<string,ActiveAnim>());

  useLayoutEffect(()=>{
    const now=performance.now();
    const pool=timeline.current;
    const incoming=new Set(projectiles.map(p=>p.id));
    for(const [id,a] of pool){
      if(!incoming.has(id)&&now-a.startTime>=a.flightMs+a.impactMs)pool.delete(id);
    }
    for(const p of projectiles){
      if(!pool.has(p.id))pool.set(p.id,projectileAnimation(p,now));
    }
    // An event keeps its original clock through a zoom or a map change.
    const visible=Array.from(pool.values()).filter(a=>a.proj.mapId===mapId&&now-a.startTime<a.flightMs+a.impactMs);
    const regions=impactRegions(visible,cellPx,gridWidth,gridHeight,window.devicePixelRatio||1);
    const surfaces=layers.current.flatMap((canvas,index)=>{
      if(!canvas)return [];
      const region=regions[index];
      if(!region){retire(canvas);return [];}
      const {left,top,width,height,pixelsX,pixelsY,events}=region;
      if(canvas.width!==pixelsX)canvas.width=pixelsX;
      if(canvas.height!==pixelsY)canvas.height=pixelsY;
      const ctx=canvas.getContext('2d');
      if(!ctx){retire(canvas);return [];}
      Object.assign(canvas.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
      canvas.hidden=false;
      const sx=pixelsX/width,sy=pixelsY/height;
      ctx.setTransform(sx,0,0,sy,-left*sx,-top*sy);
      return [{canvas,ctx,events,left,top,width,height}];
    });
    let frame=0;
    function render(time:number){
      let running=false;
      for(const {canvas,ctx,events,left,top,width,height} of surfaces){
        if(canvas.hidden)continue;
        ctx.clearRect(left,top,width,height);
        let active=false;
        for(const anim of events){
          const t=Math.max(0,time-anim.startTime);
          if(t>=anim.flightMs+anim.impactMs)continue;
          paintProjectile(ctx,anim,t,cellPx);
          active=true;
        }
        if(!active)retire(canvas);
        else running=true;
      }
      if(running)frame=requestAnimationFrame(render);
    }
    render(now);
    return ()=>cancelAnimationFrame(frame);
  },[projectiles,mapId,cellPx,gridWidth,gridHeight]);

  return <>{Array.from({length:layerLimit},(_,i)=>
    <canvas key={i} ref={el=>{layers.current[i]=el;}} width={1} height={1} hidden
      aria-hidden="true" className="absolute pointer-events-none z-35" data-strike-layer={i}/>
  )}</>;
};
