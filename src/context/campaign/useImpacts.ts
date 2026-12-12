import {useCallback,useEffect,useRef,useState} from 'react';
import type {Impact} from '../../shared/impact';
import type {FloatingCombatVfx} from './types';

export function useImpacts(){
  const [floatingVfx,setFloatingVfx]=useState<FloatingCombatVfx[]>([]);
  const timers=useRef(new Set<number>());
  const serial=useRef(0);
  const queues=useRef(new Map<string,FloatingCombatVfx[]>());
  const pending=useRef<{duelId:string;impact:Impact}|undefined>(undefined);
  const clear=useCallback(()=>{
    for(const timer of timers.current)window.clearTimeout(timer);
    timers.current.clear();
    queues.current.clear();
    pending.current=undefined;
  },[]);
  useEffect(()=>clear,[clear]);
  const resetImpacts=useCallback(()=>{clear();setFloatingVfx([]);},[clear]);
  const showImpact=useCallback((impact:Impact)=>{
    const id='impact-'+ ++serial.current;
    function later(fn:()=>void,ms:number){
      const timer=window.setTimeout(()=>{timers.current.delete(timer);fn();},ms);
      timers.current.add(timer);
    }
    // Separate visual beats for the same miniature only. HP and the log stay synchronous.
    function enqueue(){
      const key=impact.tokenId;
      const next={...impact,id};
      const waiting=queues.current.get(key);
      if(waiting){waiting.push(next);return;}
      const queue=[next];
      queues.current.set(key,queue);
      function present(){
        const hit=queue.shift();
        if(!hit){queues.current.delete(key);return;}
        setFloatingVfx(prev=>[...prev,hit]);
        later(()=>setFloatingVfx(prev=>prev.filter(item=>item.id!==hit.id)),2100);
        // Speed up unusually long bursts while keeping each number legible.
        later(present,Math.max(240,440-40*queue.length));
      }
      present();
    }
    if(impact.afterDuel)later(enqueue,450);
    else enqueue();
  },[]);
  const stageImpact=useCallback((impact:Impact,duelId?:string)=>{
    if(duelId)pending.current={duelId,impact};
    else showImpact(impact);
  },[showImpact]);
  const finishImpact=useCallback((id:string)=>{
    if(pending.current?.duelId!==id)return;
    showImpact({...pending.current.impact,afterDuel:true});
    pending.current=undefined;
  },[showImpact]);
  return {floatingVfx,resetImpacts,showImpact,stageImpact,finishImpact};
}
