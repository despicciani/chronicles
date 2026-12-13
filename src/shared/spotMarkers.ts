import type {CampaignState,Character,GmMapMarker,RollLogEntry,TacticalMap} from './types';
import {computeCharacterStats,resolveViewedMapId} from './rulesEngine';
import {computeDarknessLitCells} from './mapLighting';

export function canSeeMarker(marker:GmMapMarker,heroId:string|undefined,fog:Set<string>|null,lit:Set<string>|null){
  if(!marker.revealed&&!(heroId&&marker.visibleToCharacterIds?.includes(heroId)))return false;
  const cell=marker.x+','+marker.y;
  return (!fog||fog.has(cell))&&(!lit||lit.has(cell));
}

export function presentObservers(c:CampaignState,map:TacticalMap){
  const present=new Set(map.tokens.filter(t=>t.type==='character').map(t=>t.referenceId));
  return c.characters.filter(h=>present.has(h.id)&&resolveViewedMapId(c,'player',h.id)===map.id);
}

function discoverable(c:CampaignState,map:TacticalMap,hero:Character,markers:GmMapMarker[]){
  const fog=map.fogEnabled?new Set(map.revealedCells||[]):null;
  const lit=map.darknessEnabled&&markers.length?computeDarknessLitCells(map,c.settings.gridSquareMeters||1.5,c,'player',hero.id):null;
  return markers.filter(m=>canSeeMarker({...m,revealed:true},hero.id,fog,lit));
}

export function spotMarkers(c:CampaignState,hero:Character,roll:RollLogEntry){
  const names:string[]=[];
  if(roll.fromTray||roll.rollerName!==hero.name||!Number.isFinite(roll.total)||roll.isFumble||!/percep/i.test(roll.title))
    return {state:c,names};
  const id=resolveViewedMapId(c,'player',hero.id);
  const map=c.maps.find(m=>m.id===id);
  if(!map?.tokens.some(t=>t.type==='character'&&t.referenceId===hero.id))return {state:c,names};
  const possible=(map.gmMarkers||[]).filter(m=>!m.revealed&&(m.perceptionDc??0)>0&&
    !m.visibleToCharacterIds?.includes(hero.id)&&(roll.isCrit||roll.total>=m.perceptionDc!));
  const found=new Set(discoverable(c,map,hero,possible));
  const gmMarkers=map.gmMarkers?.map(marker=>{
    if(!found.has(marker))return marker;
    names.push(marker.title);
    return {...marker,visibleToCharacterIds:[...(marker.visibleToCharacterIds||[]),hero.id]};
  });
  return {state:names.length?{...c,maps:c.maps.map(m=>m===map?{...map,gmMarkers}:m)}:c,names};
}

export function groupPerception(c:CampaignState,map:TacticalMap,m:GmMapMarker,random=Math.random){
  if(!m.perceptionDc||m.revealed)return [];
  const dc=m.perceptionDc;
  return presentObservers(c,map).filter(h=>!m.visibleToCharacterIds?.includes(h.id)&&discoverable(c,map,h,[m]).length)
    .map(h=>{
      const stats=computeCharacterStats(h,c);
      const bonus=stats.skills.percepcao?.total??stats.attributes.sab?.mod??0;
      const die=1+Math.floor(random()*20);
      const total=die+bonus;
      return {id:h.id,name:h.name,die,bonus,total,passed:die===20||die!==1&&total>=dc};
    });
}
