import type {CampaignState,GmMapMarker,MapToken,TacticalMap,TacticalSavePrompt} from './types';
import {consumeCombatantEconomy,evaluateFormula,getConditionVisualTransform,resolveViewedMapId} from './rulesEngine';
import {doorOptions} from './door';

export type FloorPath={mapId:string;tokenId:string;steps:{x:number;y:number}[]};
export type TrapCheck={mapId:string;id:string;revision:number;dc:number};
export type TrapResult={error?:string;die?:number;bonus?:number;passed?:boolean};
export const armed=(m:GmMapMarker)=>m.kind==='trap'&&!m.trapTriggered&&!m.trapDisarmed;

export function disarmOptions(c:CampaignState,map:TacticalMap,m:GmMapMarker,heroId:string){
  const opt=doorOptions(c,map,m,heroId);
  const token=map.tokens.find(t=>t.type==='character'&&t.referenceId===heroId);
  const reason=!armed(m)||!m.disarmDc?'Desarme indisponível.':opt.reason||
    ((token?.elevationMeters??0)>0?'Pouse para desarmar.':undefined);
  return {...opt,token,reason};
}

function trapPrompt(c:CampaignState,map:TacticalMap,m:GmMapMarker,t:MapToken,id:string):TacticalSavePrompt{
  const damageFormula=m.trapDamageFormula||'2d6';
  const amount=Math.max(1,evaluateFormula(damageFormula).total);
  const saveSkillId=m.trapSaveSkillId||'reflexos';
  const skill=c.compendium.skills.find(s=>s.id===saveSkillId);
  return {id,kind:'trap',mapId:map.id,title:'Armadilha: '+m.title,
    subtitle:m.description||t.name+' acionou uma armadilha!',saveSkillId,
    saveLabel:skill?skill.name+' ('+skill.defaultAttributeId.toUpperCase()+')':saveSkillId,
    dc:m.trapDc||13,damageFormula,damageType:m.trapDamageType||'Perfuração',halfOnSuccess:true,
    rolledRawDamage:amount,targets:[{tokenId:t.id,characterId:t.referenceId,name:t.name,
      type:t.type,color:t.color,imageUrl:t.imageUrl,status:'pending',damageToApply:amount,hpBeforeSave:t.hp,applied:false}]};
}

function mark(c:CampaignState,map:TacticalMap,traps:GmMapMarker[],safe=false):CampaignState{
  return {...c,maps:c.maps.map(m=>m===map?{...m,gmMarkers:m.gmMarkers?.map(p=>traps.includes(p)?
    {...p,trapTriggered:!safe,trapDisarmed:safe,trapRevision:(p.trapRevision??0)+1,revealed:true}:p)}:m)};
}

// Check only the submitted ground contacts, never interpolate a jump or a drag preview.
export function stepOnTraps(c:CampaignState,path:FloorPath,heroId:string|undefined,newId:()=>string){
  const none={state:c,prompts:[] as TacticalSavePrompt[]};
  const map=c.maps.find(m=>m.id===path.mapId);
  const token=map?.tokens.find(t=>t.id===path.tokenId&&t.type==='character');
  const hero=token&&c.characters.find(h=>h.id===token.referenceId);
  if(!map||!token||!hero||(token.elevationMeters??0)>0||heroId!==undefined&&heroId!==hero.id)return none;
  const cells=path.steps;
  if(!Array.isArray(cells)||!cells.length||cells.length>map.gridWidth*map.gridHeight||
    cells.some((p,i)=>!Number.isInteger(p?.x)||i>0&&Math.max(Math.abs(p.x-cells[i-1].x),Math.abs(p.y-cells[i-1].y))>1||!Number.isInteger(p?.y)||p.x<0||p.y<0||p.x>=map.gridWidth||p.y>=map.gridHeight))return none;
  const end=cells[cells.length-1];
  if(end.x!==token.x||end.y!==token.y)return none;
  const size=getConditionVisualTransform(hero.activeConditionIds||[],c).size??token.size??1;
  const traps=(map.gmMarkers||[]).filter(armed).map(m=>({m,index:cells.findIndex(p=>
    p.x<=m.x&&p.y<=m.y&&p.x+size>m.x&&p.y+size>m.y)}))
    .filter(hit=>hit.index>=0).sort((a,b)=>a.index-b.index).map(hit=>hit.m);
  return traps.length?{state:mark(c,map,traps),prompts:traps.map(m=>trapPrompt(c,map,m,token,newId()))}:none;
}

export function disarm(c:CampaignState,q:TrapCheck,heroId:string,id:string,random=Math.random):
 {state:CampaignState;result:TrapResult;prompt?:TacticalSavePrompt}{
  const reject=(error:string)=>({state:c,result:{error}});
  const map=c.maps.find(m=>m.id===q.mapId&&m.id===resolveViewedMapId(c,'player',heroId));
  const m=map?.gmMarkers?.find(d=>d.id===q.id&&armed(d));
  if(!map||!m||(!m.revealed&&!m.visibleToCharacterIds?.includes(heroId))||
    (m.trapRevision??0)!==q.revision||m.disarmDc!==q.dc)return reject('Armadilha indisponível. Confira o mapa.');
  const {hero,token,reason,bonus,cb}=disarmOptions(c,map,m,heroId);
  if(reason||!hero||!token)return reject(reason||'Escolha um herói.');
  const die=Math.floor(random()*20)+1,passed=die+bonus>=q.dc;
  const state=mark(c,map,[m],passed);
  if(cb)state.combat={...c.combat,combatants:c.combat.combatants.map(b=>b===cb?consumeCombatantEconomy(cb,'Padrão'):b)};
  state.combatLog=[...(c.combatLog||[]).slice(-119),{id,timestamp:new Date().toISOString(),category:'system',
    actorName:hero.name,actorKind:'hero',actorColor:hero.playerColor||hero.tokenColor,
    summary:(passed?'desarmou ':'acionou ')+m.title+' (Ladinagem '+(die+bonus)+' vs CD '+q.dc+').',
    detail:'d20 ('+die+') '+(bonus<0?'−':'+')+' '+Math.abs(bonus)+' = '+(die+bonus)}];
  return {state,result:{die,bonus,passed},prompt:passed?undefined:trapPrompt(c,map,m,token,id+'-trap')};
}
