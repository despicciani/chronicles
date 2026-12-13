import type {CampaignState,GmMapMarker,MapToken,TacticalMap} from './types';
import {computeCharacterStats,consumeCombatantEconomy,getCombatantActionsRemaining,getConditionVisualTransform,getGridSpanDistance,isTokenIncapacitated,resolveViewedMapId} from './rulesEngine';
import {combatOnMap} from './mapCombat';
import {revealFogCellsAroundToken,resolveTokenLightForViewer} from './mapLighting';

export type DoorState=NonNullable<GmMapMarker['doorState']>;
export type DoorCommand={mapId:string;id:string;revision:number;from:DoorState;to:DoorState;dc:number};
export type DoorResult={error?:string;opened?:boolean;roll?:{die:number;bonus:number;dc:number;passed:boolean}};
export const doorNames={closed:'Fechada',locked:'Trancada',open:'Aberta'};

function distance(c:CampaignState,t:MapToken,d:GmMapMarker){
  const h=t.type==='character'?c.characters.find(hero=>hero.id===t.referenceId):undefined;
  const size=getConditionVisualTransform(h?.activeConditionIds||t.activeConditionIds||[],c).size??t.size??1;
  return getGridSpanDistance(t.x,t.y,size,d.x,d.y,1,c.settings.gridSquareMeters||1.5);
}

export function doorOptions(c:CampaignState,map:TacticalMap,d:GmMapMarker,heroId?:string){
  const state=d.kind==='trap'?'locked':d.doorState??'closed';
  const occupied=state==='open'&&map.tokens.some(t=>distance(c,t,d).squares===0);
  const hero=c.characters.find(h=>h.id===heroId);
  const token=hero&&map.tokens.find(t=>t.type==='character'&&t.referenceId===hero.id);
  const reach=token&&distance(c,token,d);
  const combat=combatOnMap(c,map.id);
  const cb=combat.active&&token?combat.combatants.find(b=>b.tokenId===token.id):undefined;
  const reason=!hero||!token||!reach?'Seu herói precisa estar neste mapa.':
    hero.hp<=0?'Sem PV para interagir.':isTokenIncapacitated(token,hero,c.compendium.conditions)?'Incapacitado para interagir.':
    combat.active&&(!cb||cb!==combat.combatants[combat.currentTurnIndex])?'Aguarde seu turno.':
    reach.squares>1?(d.kind==='trap'?'Aproxime-se da armadilha.':'Aproxime-se da porta para interagir.'):
    occupied?'A passagem precisa estar livre.':
    state==='locked'&&cb&&getCombatantActionsRemaining(cb)<1?'Sem ação disponível neste turno.':undefined;
  const stats=state==='locked'&&hero?computeCharacterStats(hero,c):undefined;
  const bonus=stats?.skills.ladinagem?.total??stats?.skills.prestidigitacao?.total??stats?.attributes.des?.mod??0;
  return {state,hero,cb,occupied,reason,reach,bonus,dc:(d.kind==='trap'?d.disarmDc:d.lockDc)??13};
}

function reveal(c:CampaignState,map:TacticalMap){
  if(!map.fogEnabled)return map;
  for(const t of map.tokens){
    if(t.isHidden)continue;
    if(t.type==='character'||resolveTokenLightForViewer(t,c,'gm').sharedRadiusM>0)
      map={...map,revealedCells:revealFogCellsAroundToken(map,t,c.settings.gridSquareMeters||1.5,c)};
  }
  return map;
}

export function operateDoor(c:CampaignState,cmd:DoorCommand,gm:boolean,heroId:string|undefined,logId:string,random=Math.random):{state:CampaignState;result:DoorResult}{
  const reject=(error='A porta mudou. Confira o estado atual.')=>({state:c,result:{error}});
  const viewed=resolveViewedMapId(c,gm?'gm':'player',heroId);
  const map=c.maps.find(m=>m.id===cmd.mapId&&m.id===viewed);
  const door=map?.gmMarkers?.find(d=>d.kind==='door'&&d.id===cmd.id);
  if(!door||!map||(!gm&&(!heroId||(!door.revealed&&!door.visibleToCharacterIds?.includes(heroId)))))return reject('Porta indisponível.');
  const opt=doorOptions(c,map,door,heroId);
  if(cmd.revision!==(door.doorRevision??0)||cmd.from!==opt.state||cmd.dc!==opt.dc||
    !['open','closed','locked'].includes(cmd.to)||cmd.to===cmd.from)return reject();
  if(!gm){
    if(cmd.to!==(cmd.from==='open'?'closed':'open'))return reject();
    if(opt.reason)return reject(opt.reason);
  }
  if(opt.occupied)return reject('A passagem precisa estar livre.');
  const die=!gm&&opt.state==='locked'?Math.floor(random()*20)+1:0;
  const total=die+opt.bonus;
  const passed=!die||total>=opt.dc;
  const opened=passed&&cmd.to==='open';
  const updated:TacticalMap={...map,gmMarkers:map.gmMarkers?.map(d=>d===door?{...d,
    doorRevision:cmd.revision+1,doorState:passed?cmd.to:opt.state,revealed:opened||door.revealed}:d)};
  const next=opened?reveal(c,updated):updated;
  const combat=die&&opt.cb?{...c.combat,combatants:c.combat.combatants.map(cb=>cb===opt.cb?consumeCombatantEconomy(cb,'Padrão'):cb)}:c.combat;
  const result:DoorResult={opened,roll:die?{die,bonus:opt.bonus,dc:opt.dc,passed}:undefined};
  const state={...c,combat,maps:c.maps.map(m=>m===map?next:m)};
  if(!gm&&opt.hero&&(door.revealed||opened)){
    const action=die?(passed?'destrancou e abriu':'falhou ao tentar arrombar'):opened?'abriu':'fechou';
    state.combatLog=[...(c.combatLog||[]).slice(-119),{id:logId,timestamp:new Date().toISOString(),category:'system',
      actorName:opt.hero.name,actorKind:'hero',actorColor:opt.hero.playerColor||opt.hero.tokenColor,
      summary:action+' '+door.title+(die?' (Ladinagem '+total+' vs CD '+opt.dc+')':'')+'.',
      detail:die?'d20 ('+die+') '+(opt.bonus<0?'−':'+')+' '+Math.abs(opt.bonus)+' = '+total:undefined}];
  }
  return {state,result};
}

// A concurrent sheet edit must not put an open door back under lock or refund
// the action. Preserve unrelated edits, including discoveries and GM notes.
export function preserveDoors(live:CampaignState,incoming:CampaignState,gm:boolean){
  let stale=false;
  const maps=incoming.maps.map(map=>{
    const old=live.maps.find(m=>m.id===map.id);
    const doors=old?.gmMarkers?.filter(d=>d.kind==='door'||d.kind==='trap');
    if(!old||!doors?.length)return map;
    let changed=false,outdatedMap=false;
    const markers=(map.gmMarkers||[]).map(m=>{
      const d=doors.find(v=>v.id===m.id);
      if(!d)return m;
      const outdated=d.kind==='trap'?(m.trapRevision??0)!==(d.trapRevision??0):(m.doorRevision??0)!==(d.doorRevision??0);
      outdatedMap ||=outdated;
      if(!gm){
        if(JSON.stringify(d)===JSON.stringify(m))return m;
        changed=true;
        stale ||=outdated&&map.id===live.activeMapId;
        return d;
      }
      if(!outdated){
        if(d.kind==='trap'&&(!!m.trapTriggered!==!!d.trapTriggered||!!m.trapDisarmed!==!!d.trapDisarmed)){
          changed=true;
          return {...m,trapRevision:(d.trapRevision??0)+1};
        }
        return m;
      }
      changed=true;
      stale ||=map.id===live.activeMapId;
      if(d.kind==='trap')return {...m,trapTriggered:d.trapTriggered,trapDisarmed:d.trapDisarmed,trapRevision:d.trapRevision,revealed:d.revealed};
      return {...m,doorState:d.doorState,doorRevision:d.doorRevision,revealed:d.revealed};
    });
    if(!gm)for(const d of doors)if(!markers.some(m=>m.id===d.id)){changed=true;markers.push(d)}
    return changed?{...map,gmMarkers:markers,revealedCells:outdatedMap?[...new Set([...(map.revealedCells||[]),...(old.revealedCells||[])])]:map.revealedCells}:map;
  });
  const a=live.combat,b=incoming.combat;
  if(stale&&a.active&&b.active&&a.round===b.round&&live.activeMapId===incoming.activeMapId&&a.currentTurnIndex===b.currentTurnIndex){
    const current=a.combatants[a.currentTurnIndex];
    if(current)return {...incoming,maps,combat:{...b,combatants:b.combatants.map(cb=>cb.id===current.id&&getCombatantActionsRemaining(cb)>getCombatantActionsRemaining(current)?
      {...cb,actionsRemaining:current.actionsRemaining,actionAvailable:current.actionAvailable}:cb)}};
  }
  return maps.some((m,i)=>m!==incoming.maps[i])?{...incoming,maps}:incoming;
}
