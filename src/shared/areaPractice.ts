import type {CampaignState,MapToken,TacticalMap} from './types';
import {terrainReaction} from './terrainReaction';
import {previewLanding} from './landingPreview';
import {groundSurface,surfaceText} from './groundSurface';
import type {practiceSheet} from './abilityRehearsal';
import {areaPlacement,areTokensAllied,castAreaSize,getCastAreaTargets,getSpellAreaCells,getEffectiveTerrainCells,
  getEffectiveWallMeta,hasContinuousWallLineOfSight,isTokenInsideAoE,teleportRange} from './rulesEngine';

type Area=NonNullable<NonNullable<ReturnType<typeof practiceSheet>>['area']>;
export type PracticePoint={x:number;y:number;angle:number};
export const tokenCenter=(t:MapToken)=>({x:t.x+(t.size||1)/2,y:t.y+(t.size||1)/2});

export function practiceArea(c:CampaignState,map:TacticalMap,source:MapToken,area:Area,point:PracticePoint,free:boolean){
  const unit=c.settings.gridSquareMeters||1.5;
  const terrain=getEffectiveTerrainCells(map),walls=getEffectiveWallMeta(map);
  const landing=area.isTeleport?previewLanding(c,map,area,source,{x:Math.floor(point.x),y:Math.floor(point.y)},free):undefined;
  const floor=landing?.valid?groundSurface(map,source,[landing.point]):undefined;
  const hazard=floor?surfaceText(floor,map.surfaceConfig,true):undefined;
  const moved=landing?.valid?{...source,...landing.point}:source;
  const projected=landing?.valid?{...map,tokens:map.tokens.map(t=>t.id===source.id?moved:t)}:map;
  const x=landing?.origin.x??Math.max(0,Math.min(map.gridWidth,Math.round(point.x*2)/2));
  const y=landing?.origin.y??Math.max(0,Math.min(map.gridHeight,Math.round(point.y*2)/2));
  const angle=landing?0:(point.angle%360+360)%360;
  const placement=landing?{distance:landing.distance??0,limit:teleportRange(area,unit),problem:undefined}:
    areaPlacement(source,area,x,y,unit,terrain,walls);
  const blocked=landing?!landing.valid:!free&&!!placement.problem;
  const {sizeMeters,radiusSquares:radius}=castAreaSize(area,unit);
  const choice={...area,attackerTokenId:source.id,attackerCharacterId:source.type==='character'?source.referenceId:undefined};
  const hits=blocked||!area.aoeShape?[]:getCastAreaTargets(projected,c.npcs,choice,x,y,radius,angle,terrain,walls,1,c.characters);
  const allies=hits.filter(t=>t.id===source.id||areTokensAllied(source,t,c.npcs));
  const excluded=blocked?[]:projected.tokens.flatMap(t=>{
    if(!area.aoeShape||t.isHidden||hits.includes(t)||!isTokenInsideAoE(t,area.aoeShape,x,y,radius,angle))return [];
    const center=tokenCenter(t);
    const reason=!hasContinuousWallLineOfSight(terrain,walls,x,y,center.x,center.y)?'Parede':
      t.hp<=0?'Sem vida':source.id===t.id?'Conjurador':'Aliado';
    return [{token:t,reason}];
  });
  const heal=area.damageType?.toLowerCase()==='cura';
  const seeds=!blocked&&area.aoeShape&&(area.createsSurface||(!heal&&area.damageType&&map.elementalSurfaces))
    ?getSpellAreaCells(projected,area.aoeShape,x,y,radius,angle,terrain,walls):[];
  const reaction=heal?undefined:terrainReaction(projected,seeds,area.damageType,undefined,area.createsSurface);
  // Sparse overlay keeps unchanged water visible and marks a shock even when the water stays water.
  const overlay:NonNullable<TacticalMap['elementalSurfaces']>={};
  if(area.createsSurface)for(const p of seeds)overlay[p.x+','+p.y]=area.createsSurface;
  if(reaction)for(const p of reaction.combo.affectedCells)overlay[p.x+','+p.y]=reaction.combo.nextSurface;
  const condition=c.compendium.conditions.find(def=>def.id===reaction?.combo.applyConditionId)?.name;
  const after=Object.keys(overlay).length?{elementalSurfaces:{...map.elementalSurfaces,...overlay}}:undefined;
  const exposure=after?projected.tokens.flatMap(t=>{
    if(t.isHidden||t.hp<=0||!groundSurface({elementalSurfaces:overlay},t,[t]))return [];
    const kind=groundSurface(after,t,[t]);
    return kind==='fire'||kind==='acid'?[{token:t,label:surfaceText(kind,map.surfaceConfig,true)}]:[];
  }):[];
  return {reaction,condition,overlay,exposure,x,y,angle,radius,sizeMeters,shape:area.aoeShape,filter:area.aoeTargetFilter,heal,
    placement,blocked,free,hits,allies,excluded,landing,hazard,tokens:projected.tokens,
    arrival:area.teleportAoeOrigin==='arrival'};
}
