import {useLayoutEffect,useRef,useState} from 'react';
import type {RpSpotlightTone} from '../../shared/types';
import {eventId} from '../../utils/eventId';

type Draft={text:string;tone:RpSpotlightTone;editing:string;revision:string};

function restore(key:string,tone:RpSpotlightTone,ids:string[]):Draft{
  const empty={text:'',tone,editing:'',revision:''};
  try{
    const data=JSON.parse(localStorage.getItem(key)||'null');
    if(typeof data?.text!=='string'||typeof data.revision!=='string'||
      !['serious','intense','normal','epic','whisper'].includes(data.tone))return empty;
    return {...data,editing:ids.includes(data.editing)?data.editing:''};
  }catch{return empty;}
}

// The portrait is keyed by campaign, player, role and actor. Never write on mount.
// Each edit gets a revision so a late receipt cannot erase a newer draft.
export function useSpeechDraft(key:string,tone:RpSpotlightTone,ids:string[]=[]){
  const [value,setValue]=useState(()=>restore(key,tone,ids));
  const [error,setError]=useState(false);
  const [restored,setRestored]=useState(!!value.revision);
  const dirty=useRef(false);
  const [discarded,setDiscarded]=useState<Draft>();
  useLayoutEffect(()=>{
    if(!dirty.current)return;
    dirty.current=false;
    try{
      if(value.text||value.editing)localStorage.setItem(key,JSON.stringify(value));
      else localStorage.removeItem(key);
      setError(false);
    }catch{setError(true);}
  },[key,value]);
  function change(patch:Partial<Draft>){
    dirty.current=true;
    setRestored(false);setDiscarded(undefined);
    const revision=eventId('draft');
    setValue(old=>({...old,...patch,revision}));
  }
  function reset(){change({text:'',editing:''});}
  function discard(){reset();setDiscarded(value);}
  function confirm(){
    try{
      const saved=localStorage.getItem(key);
      if(saved&&JSON.parse(saved).revision===value.revision)localStorage.removeItem(key);
      setError(false);
    }catch{setError(true);}
    setValue(old=>old.revision===value.revision?{...old,text:'',editing:'',revision:''}:old);
    setRestored(false);
  }
  return {draft:value.text,tone:value.tone,editing:value.editing,restored,error,confirm,reset,discard,
    undo:discarded?()=>change({...discarded,editing:ids.includes(discarded.editing)?discarded.editing:''}):undefined,
    setDraft:(text:string)=>change({text}),setTone:(tone:RpSpotlightTone)=>change({tone}),
    edit:(editing:string)=>change({editing})};
}
