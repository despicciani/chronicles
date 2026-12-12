import {useEffect,useRef,useState} from 'react';
import type {PixelStrikeCue} from '../shared/types';
import './duel-motion.css';

import {paintStrike} from './stage/pixelStage';

export function PixelStrike({cue}:{cue:PixelStrikeCue}){
  const ref=useRef<HTMLCanvasElement>(null);
  const [done,finish]=useState(false);
  useEffect(()=>{
    const ctx=ref.current?.getContext('2d');
    if(!ctx)return;
    const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let frame=0,last=-1;
    const start=performance.now();
    const tick=(now:number)=>{
      const t=Math.max(0,now-start);
      if(Math.floor(t/42)!==last){
        last=Math.floor(t/42);
        paintStrike(ctx,still?525:t,cue);
      }
      if(!still&&t<1550)frame=requestAnimationFrame(tick);
    };
    tick(start);
    const timer=window.setTimeout(()=>finish(true),1650);
    return ()=>{window.clearTimeout(timer);cancelAnimationFrame(frame);};
  },[cue]);
  if(done)return null;
  return <figure className="v-pixel-strike" data-style={cue.ranged?"ranged":"melee"} aria-hidden="true">
    <canvas width="112" height="52" ref={ref}/>
    <figcaption>Bom golpe <small>{cue.damage}/{cue.max}</small></figcaption>
  </figure>;
}
