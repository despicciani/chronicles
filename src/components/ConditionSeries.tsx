import {useLayoutEffect,useRef} from 'react';
import {Check, Shield, CircleDashed, Star, X, Minus} from 'lucide-react';
import {seriesResults} from '../shared/endTurnTests';
import type {CampaignState,TacticalSavePrompt} from '../shared/types';

const states={
  ended:[Check,'Encerrou'],kept:[X,'Continua'],choice:[Star,'Decisão'],
  skipped:[Minus,'Dispensado'],current:[Shield,'Agora'],next:[CircleDashed,'Na fila'],
} as const;

export function ConditionSeries({prompt,log}:{prompt:TacticalSavePrompt;log:CampaignState['combatLog']}){
  const list=useRef<HTMLOListElement>(null);
  useLayoutEffect(()=>{
    const el=list.current;
    const item=el?.querySelector<HTMLElement>('[aria-current]');
    if(el&&item)el.scrollLeft=item.offsetLeft-(el.clientWidth-item.offsetWidth)/2;
  },[prompt.id]);
  const rows=seriesResults(prompt,log);
  return <div className="condition-series" data-no-drag="true">
    <span role="status">Fim do turno · Teste {prompt.conditionSeries!.index+1} de {rows.length}</span>
    <ol ref={list}>
      {rows.map(({id,active,name,dc,verdict,total})=>{
        const [Icon,text]=states[verdict];
        return <li key={id} data-verdict={verdict} aria-current={active?'step':undefined}>
          <strong>{name}</strong>
          <small><Icon size={13}/>{text} · {total!==undefined?total+' / ':''}CD {dc}</small>
        </li>;
      })}
    </ol>
  </div>;
}
