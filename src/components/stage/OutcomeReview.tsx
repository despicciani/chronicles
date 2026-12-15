import {useEffect,useMemo,useRef,useState} from 'react';
import {Diamond,DiamondMinus,ShieldCheck,ShieldX,Shield,Heart} from 'lucide-react';
import type {CombatLogEntry,TacticalSavePrompt} from '../../shared/types';
import {eventOutcomes,outcomeText,type TargetOutcome} from '../../shared/combatOutcome';
import './outcome-review.css';

const reviewEvent='chronicles:review-outcome';
export function reviewOutcome(id:string){
  window.dispatchEvent(new CustomEvent(reviewEvent,{detail:id}));
}

export function useOutcomeReview(scope:string,prompt:TacticalSavePrompt|null,busy:boolean,rows?:CombatLogEntry[],mapId?:string){
  const waiting=useRef(new Set<string>());
  const [review,setReview]=useState<{scope:string;ids:string[];manual:boolean}>();
  const eventId=prompt?.parentEventId||prompt?.id;
  useEffect(()=>{
    waiting.current.clear();
    setReview(undefined);
  },[scope]);
  useEffect(()=>{
    if(eventId){
      waiting.current.add(eventId);
      setReview(undefined);
    }else if(!busy&&waiting.current.size){
      setReview({scope,ids:[...waiting.current],manual:false});
      waiting.current.clear();
    }
  },[scope,eventId,busy]);
  useEffect(()=>{
    function reviewLocal(e:Event){
      const id=(e as CustomEvent<string>).detail;
      if(!busy&&!eventId&&id)setReview({scope,ids:[id],manual:true});
    }
    window.addEventListener(reviewEvent,reviewLocal);
    return ()=>window.removeEventListener(reviewEvent,reviewLocal);
  },[scope,eventId,busy]);
  useEffect(()=>{
    if(!review)return;
    const timer=window.setTimeout(()=>setReview(undefined),review.manual?7000:4200);
    return ()=>window.clearTimeout(timer);
  },[review]);
  const outcomes=useMemo(()=>review&&review.scope===scope&&!busy&&!eventId?
    eventOutcomes(rows||[],review.ids,mapId):undefined,[rows,mapId,scope,review,eventId,busy]);
  return {outcomes,manual:!!review?.manual};
}

export function OutcomeMark({value,conceal,manual,size}:{value:TargetOutcome;conceal:boolean;manual:boolean;size:number}){
  const text=outcomeText(value,conceal);
  if(!text)return null;
  const Save=value.save==='passed'?ShieldCheck:ShieldX;
  const Focus=value.focus==='lost'?DiamondMinus:Diamond;
  return <div className="outcome-mark" role="img" aria-label={text} data-review={manual}
    style={{fontSize:Math.max(9,Math.min(size*.224,15))}}>
    {value.save&&<span data-save={value.save}><Save/></span>}
    {value.focus&&<span data-focus={value.focus}><Focus/></span>}
    {!conceal&&value.hp!==undefined&&<b data-hurt={value.hp>0}>
      <Heart/>{value.hp?'−'+value.hp:'0'}
      {!!value.ward&&<em><Shield/>{value.ward}</em>}
    </b>}
  </div>;
}
