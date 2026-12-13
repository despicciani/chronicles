import {recapLimit,type Memory,type RecapPage} from '../shared/interlude';
import {journeyLinks} from './journeyLinks';

export function caption(m:Memory){
  const choice=m.choice===undefined?'':m.options[m.choice];
  return choice?('O grupo escolheu “'+choice+'”.'+(m.nextTitle?'\nA seguir · '+m.nextTitle:'')):m.text;
}

export function recapPage(m:Memory):RecapPage{
  const text=caption(m);
  return {id:m.id,text,...(text!==m.text&&m.speaker?{narrated:true}:{})};
}

// Follow only recorded transitions. Repeated titles, separate sessions and cycles
// must never pull unrelated scenes into the cut.
function sequence(all:Memory[],start:Memory){
  const ids=new Set([start.id]);
  for(const direction of ['previous','next'] as const){
    let current=start;
    while(true){
      const adjacent=direction==='previous'?all.find(m=>m.nextId===current.id):all.find(m=>m.id===current.nextId);
      if(!adjacent||ids.has(adjacent.id))break;
      current=adjacent;
      ids.add(current.id);
    }
  }
  return all.filter(m=>ids.has(m.id));
}

export type RecapSource='chain'|'speaker'|'place'|'marks'|'search'|'choices'|'recent';
export type RecapSuggestion={kind:RecapSource;label:string;scenes:Memory[];total:number};
export function recapSuggestions(all:Memory[],anchor:Memory|undefined,marks:string[],results?:Memory[]){
  const cuts:RecapSuggestion[]=[];
  function add(kind:RecapSource,label:string,items:Memory[],focus?:Memory){
    if(!items.length)return;
    // With a long storyline, keep its selected scene and as much recent context as fits.
    const latest=Math.max(0,items.length-recapLimit);
    const first=focus?Math.min(latest,Math.max(0,items.indexOf(focus))):latest;
    cuts.push({kind,label,scenes:items.slice(first,first+recapLimit),total:items.length});
  }
  if(results)add('search','Resultados da busca',results);
  if(anchor){
    const chain=sequence(all,anchor);
    if(chain.length>1)add('chain','Sequência de “'+anchor.title+'”',chain,anchor);
    const links=journeyLinks(all,anchor);
    for(const field of ['speaker','place'] as const){
      if(links[field].length)add(field,anchor[field]!,all.filter(m=>m===anchor||links[field].includes(m)),anchor);
    }
  }
  add('marks','Marcadas neste computador',all.filter(m=>marks.includes(m.id)));
  add('choices','Decisões do grupo',all.filter(m=>m.choice!==undefined&&m.options[m.choice]));
  add('recent','Cenas recentes',all.slice(-3));
  return cuts;
}

export function assemble(scenes:Memory[],pages:RecapPage[]){
  return scenes.map(m=>pages.find(p=>p.id===m.id)??recapPage(m));
}
