import type {CampaignState,GmTableCommand,StoryClock} from './types';

export type ClockCommand=Extract<GmTableCommand,{kind:'clock'|'tick'}>;
export const maxSceneClocks=3;

export function changeStoryClock(c:CampaignState,cmd:ClockCommand,newId:()=>string):CampaignState{
  const clocks=c.storyClocks||[];
  if(cmd.kind==='clock'){
    if(!c.maps.some(m=>m.id===cmd.mapId)||typeof cmd.title!=='string'||!cmd.title.trim()||
      cmd.title.length>48||![4,6,8,12].includes(cmd.steps)||
      (cmd.automatic!==undefined&&typeof cmd.automatic!=='boolean')||
      (cmd.tone!==undefined&&cmd.tone!=='danger'&&cmd.tone!=='goal'))throw Error('Relógio inválido.');
    const title=cmd.title.trim();
    const local=clocks.filter(t=>t.mapId===cmd.mapId);
    if(local.length>=maxSceneClocks)throw Error('Este mapa já tem três relógios.');
    if(local.some(t=>t.title.localeCompare(title,'pt-BR',{sensitivity:'base'})===0))
      throw Error('Já existe um relógio com esse nome neste mapa.');
    const clock:StoryClock={id:newId(),mapId:cmd.mapId,title,steps:cmd.steps,filled:0,automatic:!!cmd.automatic,tone:cmd.tone??'danger',revision:0};
    return {...c,storyClocks:[...clocks,clock]};
  }
  const current=clocks.find(t=>t.id===cmd.id);
  if(!current||![1,-1,'remove','reset','auto','manual'].includes(cmd.delta))throw Error('Relógio indisponível.');
  const revision=current.revision??0;
  if(cmd.revision!==undefined&&cmd.revision!==revision)throw Error('O relógio mudou. Confira as etapas.');
  if(cmd.delta==='remove')return {...c,storyClocks:clocks.filter(t=>t!==current)};
  if(cmd.delta==='auto'||cmd.delta==='manual'){
    const automatic=cmd.delta==='auto';
    return {...c,storyClocks:clocks.map(t=>t===current?{...t,automatic,revision:revision+1}:t)};
  }
  const filled=cmd.delta==='reset'?0:Math.max(0,Math.min(current.steps,current.filled+cmd.delta));
  if(filled===current.filled)return c;
  return {...c,storyClocks:clocks.map(t=>t===current?{...t,filled,revision:revision+1}:t)};
}

// Only count a new round of the authoritative encounter, including hidden initiative entries.
export function roundClocks(before:CampaignState,after:CampaignState){
  const clocks=before.storyClocks;
  if(!clocks?.length||before.id!==after.id||before.activeMapId!==after.activeMapId)return clocks;
  const a=before.combat,b=after.combat;
  if(!b.active)return clocks;
  const fresh=!a.active||a.openingId!==b.openingId;
  const first=b.combatants[b.currentTurnIndex];
  const advance=!fresh&&first&&b.round===a.round+1&&
    !a.revisitedTurns?.includes(b.round+'/'+first.id);
  if(!fresh&&!advance)return clocks;
  let changed=false;
  const next=clocks.map(clock=>{
    if(clock.mapId!==after.activeMapId)return clock;
    if(fresh){
      if(clock.lastRound===undefined)return clock;
      changed=true;
      return {...clock,lastRound:undefined};
    }
    if(!clock.automatic||clock.filled>=clock.steps||(clock.lastRound??0)>=b.round)return clock;
    changed=true;
    return {...clock,lastRound:b.round,filled:clock.filled+1,revision:(clock.revision??0)+1};
  });
  return changed?next:clocks;
}
