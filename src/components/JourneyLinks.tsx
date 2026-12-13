import {useState} from 'react';
import {ArrowLeft,ArrowRight,ChevronDown,CornerDownRight,MapPin,VenetianMask} from 'lucide-react';
import type {Memory} from '../shared/interlude';
import {journeyLinks} from '../utils/journeyLinks';
import './journey-links.css';

type Props={archive:Memory[];entry:Memory;visit:(id:string)=>void};
export function JourneyLinks({archive,entry,visit}:Props){
  const links=journeyLinks(archive,entry);
  const {previous,next}=links;
  const decision=previous?.choice===undefined?undefined:previous.options[previous.choice];
  const [expanded,expand]=useState<'speaker'|'place'>();
  const list=expanded?links[expanded]:[];
  return <>
    {(previous||next||entry.nextTitle)&&<div className="journey-path">
      {previous&&<button onClick={()=>visit(previous.id)}><ArrowLeft/><span>
        <small>Anterior</small>{previous.title}{decision&&<small>“{decision}”</small>}</span></button>}
      {next?<button onClick={()=>visit(next.id)}><span><small>A seguir</small>{next.title}{next.place&&<small>{next.place}</small>}</span><ArrowRight/></button>
        :entry.nextTitle&&<p className="v-line"><CornerDownRight/>A seguir · {entry.nextTitle}</p>}
    </div>}
    {(links.speaker.length>0||links.place.length>0)&&<section className="journey-related">
      <small>Outras cenas</small>
      <div>{(['speaker','place'] as const).map(field=>links[field].length>0&&
        <button key={field} aria-expanded={expanded===field} onClick={()=>expand(field===expanded?undefined:field)}>
          {field==='speaker'?<VenetianMask/>:<MapPin/>}
          <span>{entry[field]}</span><b>{links[field].length}</b><ChevronDown/>
        </button>)}</div>
      {list.length>0&&<ol>{list.map(m=><li key={m.id}>
        <button onClick={()=>visit(m.id)}>
          <time dateTime={m.timestamp}>{new Date(m.timestamp).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</time>
          <span>{m.title}<small>{expanded==='speaker'?m.place:m.speaker}</small></span>
          <ArrowRight/>
        </button>
      </li>)}</ol>}
    </section>}
  </>;
}
