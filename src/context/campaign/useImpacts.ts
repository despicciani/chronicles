import {useCallback,useEffect,useRef,useState} from 'react';
import type {Impact} from '../../shared/impact';
import type {FloatingCombatVfx} from './types';

export function useImpacts(){
  const [floatingVfx,setFloatingVfx]=useState<FloatingCombatVfx[]>([]);
  const timers=useRef(new Set<number>());
  const serial=useRef(0);
  const pending=useRef<{duelId:string;impact:Impact}|undefined>(undefined);
  const clear=useCallback(()=>{
    for(const timer of timers.current)window.clearTimeout(timer);
    timers.current.clear();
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
    function present(){
      setFloatingVfx(prev=>[...prev,{...impact,id}]);
      later(()=>setFloatingVfx(prev=>prev.filter(item=>item.id!==id)),2100);
    }
    if(impact.afterDuel)later(present,450);
    else present();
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
