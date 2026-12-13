import type {CampaignState,MapToken,TacticalMap} from './types';
import type {practiceSheet} from './abilityRehearsal';
import {areaPlacement,areTokensAllied,castAreaSize,getCastAreaTargets,getEffectiveTerrainCells,
  getEffectiveWallMeta,hasContinuousWallLineOfSight,isTokenInsideAoE} from './rulesEngine';

type Area=NonNullable<NonNullable<ReturnType<typeof practiceSheet>>['area']>;
export type PracticePoint={x:number;y:number;angle:number};
export const tokenCenter=(t:MapToken)=>({x:t.x+(t.size||1)/2,y:t.y+(t.size||1)/2});

export function practiceArea(c:CampaignState,map:TacticalMap,source:MapToken,area:Area,point:PracticePoint,free:boolean){
  const unit=c.settings.gridSquareMeters||1.5;
  const terrain=getEffectiveTerrainCells(map),walls=getEffectiveWallMeta(map);
  const x=Math.max(0,Math.min(map.gridWidth,Math.round(point.x*2)/2));
  const y=Math.max(0,Math.min(map.gridHeight,Math.round(point.y*2)/2));
  const angle=(point.angle%360+360)%360;
  const placement=areaPlacement(source,area,x,y,unit,terrain,walls);
  const blocked=!free&&!!placement.problem;
  const {sizeMeters,radiusSquares:radius}=castAreaSize(area,unit);
  const choice={...area,attackerTokenId:source.id,attackerCharacterId:source.type==='character'?source.referenceId:undefined};
  const hits=blocked?[]:getCastAreaTargets(map,c.npcs,choice,x,y,radius,angle,terrain,walls,1,c.characters);
  const allies=hits.filter(t=>t.id===source.id||areTokensAllied(source,t,c.npcs));
  const excluded=blocked?[]:map.tokens.flatMap(t=>{
    if(t.isHidden||hits.includes(t)||!isTokenInsideAoE(t,area.aoeShape,x,y,radius,angle))return [];
    const center=tokenCenter(t);
    const reason=!hasContinuousWallLineOfSight(terrain,walls,x,y,center.x,center.y)?'Parede':
      t.hp<=0?'Sem vida':source.id===t.id?'Conjurador':'Aliado';
    return [{token:t,reason}];
  });
  return {x,y,angle,radius,sizeMeters,shape:area.aoeShape,filter:area.aoeTargetFilter,heal:area.damageType?.toLowerCase()==='cura',
    placement,blocked,free,hits,allies,excluded};
}
