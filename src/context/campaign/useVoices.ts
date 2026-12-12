import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {TokenSpeechEvent} from '../../shared/types';
import {advanceVoice,enqueueVoice,speechDuration,type SpeechQueue} from '../../shared/speech';

export function useVoices(campaign:string,lobby:boolean){
  const [queue,setQueue]=useState<SpeechQueue>({});
  const timers=useRef(new Map<string,{id:string;timer:number}>());
  const speak=useCallback((line:TokenSpeechEvent)=>{
    setQueue(old=>enqueueVoice(old,line));
  },[]);
  useEffect(()=>{
    setQueue({});
    return ()=>{
      for(const task of timers.current.values())window.clearTimeout(task.timer);
      timers.current.clear();
    };
  },[campaign,lobby]);
  useEffect(()=>{
    for(const [key,list] of Object.entries(queue)){
      const current=list[0];
      const task=timers.current.get(key);
      if(task?.id===current.id)continue;
      if(task)window.clearTimeout(task.timer);
      const timer=window.setTimeout(()=>{
        timers.current.delete(key);
        setQueue(old=>advanceVoice(old,key,current.id));
      },speechDuration(current));
      timers.current.set(key,{id:current.id,timer});
    }
  },[queue]);
  const tokenSpeeches=useMemo(()=>Object.fromEntries(Object.entries(queue).map(([key,list])=>
    [key,{...list[0],waiting:list.length-1}])),[queue]);
  return {speak,tokenSpeeches};
}
