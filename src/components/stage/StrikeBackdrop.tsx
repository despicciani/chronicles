import {useEffect,useRef,useState} from 'react';
import {Play} from 'lucide-react';
import type {TacticalMap} from '../../shared/types';
import {strikePlaces,strikeSetting} from '../../shared/strikeSetting';
import {STRIKE_DURATION,STRIKE_STILL} from '../../shared/strikeTiming';
import {paintStrike} from './pixelStage';

export function StrikeBackdrop({map,change}:{map:TacticalMap;change:(place?:TacticalMap['strikeBackdrop'])=>void}){
  const {place,weather,timeOfDay}=strikeSetting(map);
  const canvas=useRef<HTMLCanvasElement>(null);
  const [play,replay]=useState(0);
  useEffect(()=>{
    const ctx=canvas.current?.getContext('2d');
    if(!ctx)return;
    const cue={id:'backdrop',place,weather,timeOfDay,damage:6,max:8,kind:'slash' as const,ranged:false};
    if(!play){paintStrike(ctx,STRIKE_STILL,cue);return;}
    const start=performance.now();
    let frame=0;
    const draw=(now:number)=>{
      if(now-start<STRIKE_DURATION){
        paintStrike(ctx,Math.max(0,now-start),cue);
        frame=requestAnimationFrame(draw);
      }else replay(0);
    };
    frame=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(frame);
  },[place,weather,timeOfDay,play]);
  return <div className="col-span-2 flex items-center gap-2">
    <label className="space-y-1 min-w-0 flex-1">
      <span className="text-[10px] text-[#a69b88] block">Fundo das cutscenes</span>
      <select className="rpg-input w-full py-1 text-[11px]" value={map.strikeBackdrop||''}
        onChange={e=>change((e.target.value||undefined) as TacticalMap['strikeBackdrop'])}>
        <option value="">Pelo cenário</option>
        {Object.entries(strikePlaces).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    <button type="button" className="relative overflow-hidden rounded border border-[#a8895666] cursor-pointer"
      aria-label={'Prévia local · '+strikePlaces[place]} title="Reproduzir só para mim"
      onClick={()=>replay(n=>n+1)}>
      <canvas ref={canvas} width={224} height={104} style={{width:100,imageRendering:'pixelated'}}/>
      {!play&&<Play size={14} className="absolute top-1 right-1 bg-black/65 text-amber-100 rounded-sm"/>}
    </button>
  </div>;
}
