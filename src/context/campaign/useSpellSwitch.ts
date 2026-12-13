import {useCallback,useEffect,useRef,useState} from 'react';
import { castChange, castReview, type CastStamp, type SpellSwitch } from '../../shared/castReview';
import type {CampaignState,TacticalSavePrompt} from '../../shared/types';


export type SpellSwitchRequest={cast:SpellSwitch;stamp:CastStamp;finish:(accepted:boolean)=>void};
type Ref<T>={current:T};

export function useSpellSwitch(state:Ref<CampaignState>,role:Ref<'player'|'gm'>,save:Ref<TacticalSavePrompt|null>){
  const [request,setRequest]=useState<SpellSwitchRequest>();
  const current=useRef<SpellSwitchRequest|undefined>(undefined);
  useEffect(()=>()=>{current.current?.finish(false)},[]);
  const ask=useCallback((cast:SpellSwitch)=>new Promise<boolean>(resolve=>{
    const hero=state.current.characters.find(c=>c.id===cast.id);
    if(!hero || current.current || hero.concentratingSpell!==cast.from) return resolve(false);
    const {stamp}=castReview(state.current,hero,role.current,cast);
    const next:SpellSwitchRequest={cast,stamp,finish:accepted=>{
      if(current.current!==next)return;
      current.current=undefined;
      setRequest(undefined);
      const live=state.current.characters.find(c=>c.id===cast.id);
      const pending=save.current?.kind==='concentration' && save.current.targets.some(t=>t.characterId===cast.id&&!t.applied);
      resolve(!!(accepted && live && !pending && !castChange(stamp,castReview(state.current,live,role.current,cast).stamp)));
    }};
    current.current=next;
    setRequest(next);
  }),[state,role,save]);
  return {ask,review:request};
}
