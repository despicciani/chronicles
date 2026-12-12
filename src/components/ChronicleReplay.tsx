import {Clapperboard,ChevronUp} from 'lucide-react';
import {useLayoutEffect,useRef} from 'react';
import type {PixelStrikeCue} from '../shared/types';
import {sceneName,Viewer} from './StrikeGallery';
import './chronicle-replay.css';

export function ChronicleReplay({cue,expanded,toggle}:{
  cue:PixelStrikeCue;expanded:boolean;toggle:()=>void
}){
  const box=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(expanded)box.current?.scrollIntoView({block:'nearest'});
  },[expanded]);
  return <div className="chronicle-replay" ref={box} title="Reprodução privada do golpe original">
    <button type="button" aria-expanded={expanded} onClick={toggle}>
      {expanded?<ChevronUp size={14}/>:<Clapperboard size={14}/>}
      {expanded?'Recolher cena':'Rever golpe'}
      <span>{sceneName(cue)}</span>
    </button>
    {expanded&&<>
      <Viewer cue={cue}/>
      <small>Só você vê · Rolagem original {cue.damage} de {cue.max}</small>
    </>}
  </div>;
}
