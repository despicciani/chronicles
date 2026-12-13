import {useEffect,useRef,useState} from 'react';
import {History,MessagesSquare} from 'lucide-react';
import type {RpSpotlightEntry} from '../../shared/types';

type Line={id:string;text:string};
type Props={entry:RpSpotlightEntry;live?:Line;fold:boolean};

/** Only text already shown on this client. Unmounting the speaker forgets the lines. */
export function SpokenLines({entry,live,fold}:Props){
  const [lines,setLines]=useState<Line[]>([]);
  const [open,setOpen]=useState(false);
  const [seen,setSeen]=useState<string>();
  const lastStage=useRef<string|undefined>(undefined);
  const id=live?'live:'+live.id:'stage:'+entry.id;
  const text=live?.text??entry.dialogue;
  useEffect(()=>{
    if(!text)return;
    // A map balloon can temporarily obscure a much older line.
    if(id.startsWith('stage:')){
      if(lastStage.current===id)return;
      lastStage.current=id;
    }
    setLines(previous=>previous.some(line=>line.id===id)?previous:[{id,text},...previous].slice(0,7));
  },[id,text]);
  const latest=lines[0]?.id;
  useEffect(()=>{
    if(fold)setOpen(false);
    else setSeen(latest);
  },[fold,latest]);
  const unread=latest!==seen;
  if(fold)return unread?<span role="status" className="stage-news"><MessagesSquare/>Nova fala</span>:null;
  const prior=lines.filter(line=>line.id!==id).slice(0,6);
  if(!prior.length)return null;
  return <div className="stage-recall">
    <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}><History/>
      {open?'Ocultar falas anteriores':'Falas anteriores'} · {prior.length}
    </button>
    {open&&<ol aria-label={'Falas anteriores de '+entry.speakerName}>
      {prior.map(line=><li key={line.id}>{line.text}</li>)}
    </ol>}
  </div>;
}
