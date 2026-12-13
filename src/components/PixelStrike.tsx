import {useEffect,useRef,useState} from 'react';
import type {PixelStrikeCue} from '../shared/types';
import './duel-motion.css';

import {STRIKE_DURATION,STRIKE_STILL} from '../shared/strikeTiming';
import {paintStrike} from './stage/pixelStage';

export function PixelStrike({cue}:{cue:PixelStrikeCue}){
  const ref=useRef<HTMLCanvasElement>(null);
  const [done,finish]=useState(false);
  useEffect(()=>{
    const ctx=ref.current?.getContext('2d');
    if(!ctx)return;
    const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let frame=0;
    const start=performance.now();
    const tick=(now:number)=>{
      const t=Math.max(0,now-start);
      paintStrike(ctx,still?STRIKE_STILL:t,cue);
      if(!still&&t<STRIKE_DURATION)frame=requestAnimationFrame(tick);
    };
    tick(start);
    const timer=window.setTimeout(()=>finish(true),STRIKE_DURATION);
    return ()=>{window.clearTimeout(timer);cancelAnimationFrame(frame);};
  },[cue]);
  if(done)return null;
  return <figure className="v-pixel-strike" style={{animationDuration:STRIKE_DURATION+'ms'}} data-look={cue.heroLook||'auto'} data-foe={cue.defenderLook||cue.foe||'wraith'} data-melee={cue.melee} data-shot={cue.shot} data-style={cue.ranged?"ranged":"melee"} aria-hidden="true">
    <canvas width="224" height="104" ref={ref}/>
    <figcaption>Bom golpe <small>{cue.damage}/{cue.max}</small></figcaption>
  </figure>;
}
