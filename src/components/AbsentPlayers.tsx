import {useEffect,useRef,useState} from 'react';
import {WifiOff,X} from 'lucide-react';
import type {ConnectedPlayerInfo} from '../shared/types';

type Away = {player:ConnectedPlayerInfo; since:number};
export function useAbsentPlayers(campaignId:string, online:ConnectedPlayerInfo[]){
  const previous=useRef({campaignId,online});
  const [away,setAway]=useState<Away[]>([]);
  useEffect(()=>{
    const last=previous.current;
    previous.current={campaignId,online};
    if(!campaignId || last.campaignId!==campaignId){
      setAway([]);
      return;
    }
    const here=new Set(online.map(p=>p.playerId));
    const missing=new Map(last.online.filter(p=>p.role==='player' && !here.has(p.playerId)).map(p=>[p.playerId,p]));
    const since=Date.now();
    setAway(current=>[
      ...Array.from(missing.values(),player=>({player,since})),
      ...current.filter(a=>!here.has(a.player.playerId) && !missing.has(a.player.playerId))
    ].slice(0,12));
  },[campaignId,online]);
  return {away,dismiss:(id:string)=>setAway(list=>list.filter(a=>a.player.playerId!==id))};
}

export function AbsentPlayers({away,dismiss}:ReturnType<typeof useAbsentPlayers>){
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const tick=window.setInterval(()=>setNow(Date.now()),1000);
    return ()=>window.clearInterval(tick);
  },[]);
  return <section className="v-away">
    <h4><WifiOff size={14}/> Fora da mesa</h4>
    {away.map(({player,since})=>{
      const seconds=Math.max(0,Math.floor((now-since)/1000));
      return <div key={player.playerId}>
        <span>{player.playerName}<small>{player.characterName}</small></span>
        <time>{seconds<60 ? seconds+' s' : Math.floor(seconds/60)+' min'}</time>
        <button aria-label={'Dispensar aviso de '+player.playerName} onClick={()=>dismiss(player.playerId)}><X size={14}/></button>
      </div>;
    })}
  </section>;
}
