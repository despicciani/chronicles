import {useCallback,useEffect,useState} from 'react';
import {emptyReels,rememberStrike} from '../../shared/strikeReels';
import {STRIKE_DURATION} from '../../shared/strikeTiming';
import type {PixelStrikeCue} from '../../shared/types';

export function useStrikeReels(campaignId:string,inLobby:boolean,role:string){
  const [state,setState]=useState(emptyReels);
  const pixelStrike=state.playing[0]??null;
  const clearReels=useCallback(()=>setState(emptyReels),[]);
  const playStrike=useCallback((cue:PixelStrikeCue|null)=>{
    if(cue)setState(previous=>rememberStrike(previous,cue));
  },[]);
  useEffect(clearReels,[campaignId,inLobby,role,clearReels]);
  useEffect(()=>{
    if(!pixelStrike)return;
    const timer=window.setTimeout(()=>setState(previous=>
      previous.playing[0]===pixelStrike?{...previous,playing:previous.playing.slice(1)}:previous
    ),STRIKE_DURATION+50);
    return ()=>window.clearTimeout(timer);
  },[pixelStrike]);
  return {pixelStrike,playStrike,clearReels,strikeReels:state.recent};
}
