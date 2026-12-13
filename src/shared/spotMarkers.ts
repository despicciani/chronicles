import type {CampaignState,Character,RollLogEntry} from './types';
import {resolveViewedMapId} from './rulesEngine';

export function spotMarkers(c:CampaignState,hero:Character,roll:RollLogEntry){
  const names:string[]=[];
  if(roll.fromTray||roll.rollerName!==hero.name||!Number.isFinite(roll.total)||roll.isFumble||!/percep/i.test(roll.title))
    return {state:c,names};
  const id=resolveViewedMapId(c,'player',hero.id);
  const map=c.maps.find(m=>m.id===id);
  if(!map?.tokens.some(t=>t.type==='character'&&t.referenceId===hero.id))return {state:c,names};
  const gmMarkers=map.gmMarkers?.map(marker=>{
    const seen=marker.visibleToCharacterIds||[];
    if(marker.revealed||!marker.perceptionDc||marker.perceptionDc<=0||seen.includes(hero.id)||
      (!roll.isCrit&&roll.total<marker.perceptionDc))return marker;
    names.push(marker.title);
    return {...marker,visibleToCharacterIds:[...seen,hero.id]};
  });
  return {state:names.length?{...c,maps:c.maps.map(m=>m===map?{...map,gmMarkers}:m)}:c,names};
}
