import type {CampaignState,CombatLogEntry,MapToken,RollLogEntry,TacticalMap} from './types';
import {computeCharacterStats,consumeCombatantEconomy,doesStepCrossWall,doesTokenCollideAt,
  evaluateFormula,evaluateLineOfSightAndCover,getCombatantBonusActionsRemaining,getConditionVisualTransform,
  getEffectiveTerrainCells,getEffectiveWallMeta,getToken3DDistance,isTokenIncapacitated,isTokenNameHiddenFromPlayers} from './rulesEngine';
import {computeDarknessLitCells} from './mapLighting';
import {flipAttackedNpcsToHostile} from './npcHostility';

export type ShoveCommand={mapId:string;actorId:string;targetId:string;stamp:string};
const hero=(c:CampaignState,t:MapToken)=>t.type==='character'?c.characters.find(h=>h.id===t.referenceId):undefined;
function body(c:CampaignState,t:MapToken){
  const transform=getConditionVisualTransform(hero(c,t)?.activeConditionIds||t.activeConditionIds,c);
  const size=Math.max(1,transform.size??t.size??1);
  return size===t.size?t:{...t,size};
}
function tier(c:CampaignState,t:MapToken){
  const size=t.type==='monster'&&c.compendium.monsters.find(m=>m.id===t.referenceId)?.size;
  return Math.max(t.size,size==='Colossal'?4:size==='Enorme'?3:size==='Grande'?2:1);
}
function actorFor(c:CampaignState,t:MapToken){
  return c.combat.combatants.find(b=>b.tokenId===t.id||!b.tokenId&&t.type==='character'&&b.referenceId===t.referenceId);
}

export function shovePlan(c:CampaignState,map:TacticalMap,actor:MapToken,target:MapToken){
  const a=body(c,actor),b=body(c,target),cb=actorFor(c,a);
  const unit=c.settings.gridSquareMeters||1.5;
  const dx=Math.sign(b.x-a.x+(b.size-a.size)/2),dy=Math.sign(b.y-a.y+(b.size-a.size)/2);
  const x=b.x+dx,y=b.y+dy;
  const stamp=JSON.stringify([c.id,map.id,c.combat.openingId,c.combat.round,c.combat.combatants[c.combat.currentTurnIndex]?.id,
    cb?.id,cb?.lastShoveId,unit,...[a,b].map(t=>[t.id,t.referenceId,t.x,t.y,t.size,t.elevationMeters||0,t.shoveRevision??0])]);
  function problem(){
    if(!c.combat.active||map.id!==c.activeMapId||!cb)return 'Combate indisponível neste mapa.';
    if(cb.bonusActionAvailable===false||getCombatantBonusActionsRemaining(cb)<1)return 'Ação bônus já usada.';
    if(cb.hp<=0||isTokenIncapacitated(a,hero(c,a),c.compendium.conditions))return 'Sem condições de empurrar.';
    if(a.id===b.id||!dx&&!dy)return 'Escolha outro alvo ao lado.';
    if((hero(c,b)?.hp??b.hp)<=0)return 'Alvo sem pontos de vida.';
    if(getToken3DDistance(a,b,unit).squares3D>1)return 'Aproxime-se do alvo.';
    if(evaluateLineOfSightAndCover(map,a,b,false).blockedByWall)return 'Há uma barreira até o alvo.';
    if(tier(c,b)>tier(c,a)+1)return 'Alvo grande demais.';
    if(x<0||y<0||x+b.size>map.gridWidth||y+b.size>map.gridHeight)return 'Fim do mapa.';
    const terrain=getEffectiveTerrainCells(map),walls=getEffectiveWallMeta(map);
    for(let i=0;i<b.size;i++)for(let j=0;j<b.size;j++)
      if(doesStepCrossWall(terrain,walls,b.x+i,b.y+j,x+i,y+j))return 'Uma parede ou porta impede a passagem.';
    if(doesTokenCollideAt(map.tokens.map(t=>body(c,t)),x,y,b.size,b.id,true,terrain,walls))return 'Sem espaço para o deslocamento.';
    return '';
  }
  return {a,b,x,y,dx,dy,unit,stamp,reason:problem(),portrait:hero(c,b)?.portraitUrl||b.imageUrl,
    frame:hero(c,b)?.tokenFrameStyle||b.frameStyle,
    hostile:b.type==='npc'&&c.npcs.some(n=>n.id===b.referenceId&&n.disposition!=='Hostil')};
}
export type ShovePlan=ReturnType<typeof shovePlan>;

function modifier(c:CampaignState,t:MapToken,defend=false){
  const h=hero(c,t);
  if(h){
    const s=computeCharacterStats(h,c);
    const ath=s.skills.atletismo?.total??s.attributes.for?.mod??0;
    return defend?Math.max(ath,s.skills.acrobacia?.total??s.attributes.des?.mod??0):ath;
  }
  const stats=t.type==='monster'?c.compendium.monsters.find(m=>m.id===t.referenceId)?.attributes:
    t.type==='npc'?c.npcs.find(n=>n.id===t.referenceId)?.attributes:undefined;
  const str=stats?.for??stats?.FOR??(defend?10:12);
  return Math.floor(((defend?Math.max(str,stats?.des??stats?.DES??10):str)-10)/2);
}

export function shoveWins(atk:Pick<RollLogEntry,'total'|'isCrit'|'isFumble'>,def:typeof atk){
  if(atk.isCrit)return !def.isCrit||atk.total>=def.total;
  if(def.isCrit||atk.isFumble)return false;
  return !!def.isFumble||atk.total>=def.total;
}

function visible(c:CampaignState,map:TacticalMap,t:MapToken,owner:string){
  if(t.isHidden&&!t.visibleToCharacterIds?.includes(owner))return false;
  const fog=map.fogEnabled?new Set(map.revealedCells):null;
  const lit=map.darknessEnabled?computeDarknessLitCells(map,c.settings.gridSquareMeters||1.5,c,'player',owner):null;
  for(let i=0;i<t.size;i++)for(let j=0;j<t.size;j++){
    const key=(t.x+i)+','+(t.y+j);
    if((!fog||fog.has(key))&&(!lit||lit.has(key)))return true;
  }
  return false;
}

export function resolveShove(c:CampaignState,q:ShoveCommand,owner:string|undefined,playerId:string,id:string){
  const map=c.maps.find(m=>m.id===q.mapId&&c.activeMapId===m.id);
  const actor=map?.tokens.find(t=>t.id===q.actorId),target=map?.tokens.find(t=>t.id===q.targetId);
  if(!map||!actor||!target)throw Error('O mapa mudou. Escolha o alvo novamente.');
  const cb=actorFor(c,actor),h=hero(c,actor);
  if(!cb||owner!==undefined&&((h?.id!==owner&&actor.controlledByCharacterId!==owner)||
    cb!==c.combat.combatants[c.combat.currentTurnIndex]||!visible(c,map,body(c,target),owner)))
    throw Error('Turno ou alvo indisponível.');
  const {stamp,x,y,unit,reason,dx,dy}=shovePlan(c,map,actor,target);
  if(reason)throw Error(reason);
  if(stamp!==q.stamp)throw Error('A posição ou o turno mudou. Confira o destino.');
  const roll=(bonus:number)=>evaluateFormula('1d20 '+(bonus<0?'- ':'+ ')+Math.abs(bonus));
  const atk=roll(modifier(c,actor)),def=roll(modifier(c,target,true));
  const moved=shoveWins(atk,def);
  const distance=unit.toLocaleString('pt-BR')+' m';
  const masked=[actor,target].some(t=>isTokenNameHiddenFromPlayers(t,c));
  const secret=[actor,target].some(t=>t.isHidden)||masked&&!owner;
  const name=(t:MapToken)=>masked&&owner&&isTokenNameHiddenFromPlayers(t,c)?'???':t.name;
  const entry:RollLogEntry={id,timestamp:new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),
    rollerCharacterId:h?.id,rollerName:name(actor),rollerRole:owner===undefined?'gm':'player',rollerPlayerId:playerId,rollerColor:actor.color,diceSkin:h?.diceSkin||'gold',
    title:'Empurrar · '+name(target),formula:atk.resolvedFormula,individualRolls:atk.individualRolls,rolledDice:atk.rolledDice,
    d20Natural:atk.d20Natural,total:atk.total,isCrit:atk.isCrit,isFumble:atk.isFumble,isSecret:secret,
    shoveResult:{defense:def.rolledDice[0],total:def.total,moved,distance},
    details:(moved?'Empurrado '+distance:'Resistiu')+' · Atletismo '+atk.total+' × Defesa '+def.total};
  const kind=(t:MapToken)=>t.type==='character'?'hero' as const:t.type;
  const timestamp=new Date().toISOString();
  const history:CombatLogEntry={id,timestamp,category:'attack',actorName:name(actor),actorKind:kind(actor),actorColor:actor.color,
    targetKind:kind(target),targetName:name(target),targetColor:target.color,
    summary:moved?'empurrou '+distance:'tentou empurrar',detail:entry.details};
  const {nextState:base,turnedHostileNames}=flipAttackedNpcsToHostile(c,[target]);
  const extra:CombatLogEntry[]=turnedHostileNames.map((_,i)=>({id:id+'-'+i,timestamp,category:'system',actorName:name(target),
    actorKind:'npc',summary:'tornou-se hostil.'}));
  const state:CampaignState={...base,rollLog:[entry,...base.rollLog].slice(0,120),
    combatLog:secret?base.combatLog:[...(base.combatLog||[]),...extra,history].slice(-120),
    combat:{...base.combat,combatants:base.combat.combatants.map(b=>b.id!==cb.id?b:
      {...consumeCombatantEconomy(b,'Bônus'),lastShoveId:id})},
    maps:base.maps.map(m=>m.id!==map.id||!moved?m:{...m,tokens:m.tokens.map(t=>t.id!==target.id?t:
      {...t,x,y,shoveRevision:(t.shoveRevision??0)+1})})};
  return {state,entry,moved,shoveAngle:Math.atan2(dy,dx)*180/Math.PI};
}

export function preserveShove(live:CampaignState,incoming:CampaignState){
  let changed=false;
  const maps=incoming.maps.map(m=>{
    const old=live.maps.find(v=>v.id===m.id);
    if(!old?.tokens.some(t=>t.shoveRevision))return m;
    const tokens=m.tokens.map(t=>{
      const prev=old.tokens.find(v=>v.id===t.id&&v.referenceId===t.referenceId);
      if(!prev?.shoveRevision||prev.shoveRevision===(t.shoveRevision??0))return t;
      changed=true;
      return {...t,x:prev.x,y:prev.y,shoveRevision:prev.shoveRevision};
    });
    return {...m,tokens};
  });
  const a=live.combat,b=incoming.combat;
  const same=a.round===b.round&&a.combatants[a.currentTurnIndex]?.id===b.combatants[b.currentTurnIndex]?.id;
  const combatants=b.combatants.map(cb=>{
    if(!a.active||!b.active||a.openingId!==b.openingId)return cb;
    const prev=a.combatants.find(v=>v.id===cb.id);
    if(!prev?.lastShoveId||prev.lastShoveId===cb.lastShoveId)return cb;
    changed=true;
    return {...cb,lastShoveId:prev.lastShoveId,...(same?{bonusActionsRemaining:prev.bonusActionsRemaining,
      bonusActionAvailable:prev.bonusActionAvailable}:{})};
  });
  return changed?{...incoming,maps,combat:{...b,combatants}}:incoming;
}
