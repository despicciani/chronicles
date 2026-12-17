import type {CampaignState,MapToken,TacticalMap,RollLogEntry,CombatLogEntry} from './types';
import {computeCharacterStats,consumeCombatantEconomy,evaluateFormula,evaluateLineOfSightAndCover,
  getCombatantActionsRemaining,getCombatantBonusActionsRemaining,getConditionVisualTransform,getEffectiveTerrainCells,
  getGridSpanDistance,getTokenPassivePerception,isTokenHostileTo,isTokenIncapacitated,isTokenNameHiddenFromPlayers,
  type RollAdvantageMode} from './rulesEngine';
import {computeDarknessLitCells} from './mapLighting';

const heroFor=(c:CampaignState,t:MapToken)=>t.type==='character'?c.characters.find(h=>h.id===t.referenceId):undefined;

export function hidingPlace(c:CampaignState,map:TacticalMap,token:MapToken){
  const meters=c.settings.gridSquareMeters||1.5;
  const hero=heroFor(c,token);
  const size=getConditionVisualTransform(hero?.activeConditionIds||token.activeConditionIds,c).size??token.size??1;
  const terrain=getEffectiveTerrainCells(map);
  const lit=map.darknessEnabled?computeDarknessLitCells(map,meters,c,'player',hero?.id,true):undefined;
  let cover=false,shadow=!!lit;
  for(let x=token.x-1;x<=token.x+size;x++)for(let y=token.y-1;y<=token.y+size;y++){
    const key=x+','+y;
    if(terrain[key]==='wall'||terrain[key]==='cover')cover=true;
    if(x>=token.x&&x<token.x+size&&y>=token.y&&y<token.y+size&&lit?.has(key))shadow=false;
  }
  const observers=map.tokens.flatMap(other=>{
    if(other.id===token.id||other.isHidden||!isTokenHostileTo(token,other,c.npcs))return [];
    const ch=heroFor(c,other);
    if(ch&&ch.hp<=0||isTokenIncapacitated(other,ch,c.compendium.conditions))return [];
    const otherSize=getConditionVisualTransform(ch?.activeConditionIds||other.activeConditionIds,c).size??other.size??1;
    const adjacent=getGridSpanDistance(token.x,token.y,size,other.x,other.y,otherSize,meters).squares<=1;
    const blocked=evaluateLineOfSightAndCover(map,{...other,size:otherSize},{...token,size},false).blockedByWall;
    const pp=getTokenPassivePerception(other,c);
    return [{other,pp,size,otherSize,adjacent,blocked,detected:token.stealthTotal!=null&&pp>=token.stealthTotal}];
  });
  const near=observers.find(o=>o.adjacent&&!o.blocked);
  const exposed=!cover&&!shadow&&observers.find(o=>!o.blocked);
  const reason=near?'Um inimigo adjacente vê você. Afaste-se para se esconder.':
    exposed?'Você está à vista. Procure cobertura ou saia da luz.':'';
  return {cover,shadow,observers,reason};
}

export function hidePreview(c:CampaignState,map:TacticalMap,t:MapToken){
  const hero=heroFor(c,t);
  const monster=t.type==='monster'?c.compendium.monsters.find(m=>m.id===t.referenceId):
    t.type==='npc'?c.npcs.find(n=>n.id===t.referenceId):undefined;
  const stats=hero?computeCharacterStats(hero,c):undefined;
  const dex=monster?.attributes?.des??monster?.attributes?.DES;
  const bonus=stats?.skills.furtividade?.total??stats?.attributes.des?.mod??(dex==null?2:Math.floor((dex-10)/2));
  const extra=stats?.skills.furtividade?.diceBonuses||[];
  const formula='1d20 '+(bonus>=0?'+ ':'- ')+Math.abs(bonus)+(extra.length?' + '+extra.join(' + '):'');
  const cost=hero?.classId==='classe-ladino'&&hero.level>=2?'Bônus' as const:'Padrão' as const;
  const cb=c.combat.combatants.find(b=>b.tokenId===t.id||!b.tokenId&&hero&&b.referenceId===hero.id);
  const stamp=JSON.stringify([c.id,map.id,t.id,t.referenceId,t.stealthRevision??0,t.x,t.y,c.combat.openingId,
    c.combat.round,c.combat.combatants[c.combat.currentTurnIndex]?.id,cb?.id,cost,formula]);
  return {hero,stats,cb,cost,formula,stamp};
}
export type HideCommand={mapId:string;tokenId:string;stamp:string;mode:RollAdvantageMode};
export function resolveHide(c:CampaignState,q:HideCommand,owner:string|undefined,playerId:string,id:string){
  const map=c.maps.find(m=>m.id===q.mapId&&m.id===c.activeMapId);
  const token=map?.tokens.find(t=>t.id===q.tokenId);
  if(!map||!token||!c.combat.active)throw Error('O combate mudou. Confira o mapa.');
  const {hero,stats,cb,cost,formula,stamp}=hidePreview(c,map,token);
  const gm=owner===undefined;
  if(!cb||!gm&&(!hero||hero.id!==owner||cb!==c.combat.combatants[c.combat.currentTurnIndex]))
    throw Error('Aguarde o turno do seu herói.');
  if(token.stealthTotal!=null&&token.stealthRevision&&q.stamp===hidePreview(c,map,{...token,stealthRevision:token.stealthRevision-1}).stamp)
    throw Error('Teste já resolvido. Furtividade '+token.stealthTotal+'.');
  if(q.stamp!==stamp||!['normal','advantage','disadvantage'].includes(q.mode))throw Error('A situação mudou. Abra o teste de novo.');
  if(cb.hp<=0||hero&&hero.hp<=0||isTokenIncapacitated(token,hero,c.compendium.conditions))throw Error('Sem condições de se esconder.');
  if((cost==='Bônus'?getCombatantBonusActionsRemaining(cb):getCombatantActionsRemaining(cb))<1)
    throw Error('A ação já foi usada neste turno.');
  const {reason}=hidingPlace(c,map,token);
  if(reason)throw Error(reason);
  const roll=evaluateFormula(formula,stats,hero,{advantageMode:q.mode});
  const isSecret=!!token.isHidden||isTokenNameHiddenFromPlayers(token,c);
  const entry:RollLogEntry={id,timestamp:new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),
    rollerCharacterId:hero?.id,rollerName:cb.name,rollerRole:gm?'gm':'player',rollerPlayerId:playerId,rollerColor:cb.color,diceSkin:hero?.diceSkin||'gold',
    title:'Esconder-se / Furtividade ('+cost+')',formula:roll.resolvedFormula,individualRolls:roll.individualRolls,
    rolledDice:roll.rolledDice,d20Natural:roll.d20Natural,total:roll.total,isCrit:roll.isCrit,isFumble:roll.isFumble,
    isSecret,details:'Furtividade '+roll.total+' · Vantagem contra quem não percebeu.'};
  const log:CombatLogEntry={id,timestamp:new Date().toISOString(),category:'condition',actorName:cb.name,
    actorKind:hero?'hero':token.type==='npc'?'npc':'monster',actorColor:cb.color,summary:'usou Esconder-se · Furtividade '+roll.total};
  const state:CampaignState={...c,rollLog:[entry,...c.rollLog].slice(0,120),
    combatLog:isSecret?c.combatLog:[...(c.combatLog||[]).slice(-119),log],
    combat:{...c.combat,combatants:c.combat.combatants.map(b=>b===cb?consumeCombatantEconomy(b,cost):b)},
    maps:c.maps.map(m=>m===map?{...m,tokens:m.tokens.map(t=>t===token?
      {...t,stealthTotal:roll.total,stealthRevision:(t.stealthRevision??0)+1}:t)}:m)};
  return {state,entry};
}

// A cleared result needs its own revision, including for legacy totals without one.
export function revealStealth(t:MapToken):MapToken{
  return t.stealthTotal==null?t:{...t,stealthTotal:null,stealthRevision:(t.stealthRevision??0)+1};
}

export function preserveStealth(live:CampaignState,incoming:CampaignState){
  const stale=new Set<string>();
  const maps=incoming.maps.map(map=>{
    const old=live.maps.find(m=>m.id===map.id);
    if(!old)return map;
    const tokens=map.tokens.map(t=>{
      const before=old.tokens.find(o=>o.id===t.id&&o.referenceId===t.referenceId);
      if(!before)return t;
      const current=before.stealthRevision??0,revision=t.stealthRevision??0;
      if(current===revision&&(before.stealthTotal??null)===(t.stealthTotal??null))return t;
      if(before.stealthTotal!=null&&revision===current+1&&t.stealthTotal===null)return t;
      if(!current&&!revision&&before.stealthTotal==null)return t;
      stale.add(t.id);
      return {...t,stealthRevision:before.stealthRevision,stealthTotal:before.stealthTotal};
    });
    return {...map,tokens};
  });
  if(!stale.size)return incoming;
  const a=live.combat,b=incoming.combat;
  if(a.openingId!==b.openingId||a.round!==b.round||a.combatants[a.currentTurnIndex]?.id!==b.combatants[b.currentTurnIndex]?.id)
    return {...incoming,maps};
  const combatants=b.combatants.map(cb=>{
    const prev=a.combatants.find(v=>v.id===cb.id);
    if(!prev?.tokenId||!stale.has(prev.tokenId))return cb;
    return {...cb,actionsRemaining:prev.actionsRemaining,actionAvailable:prev.actionAvailable,
      bonusActionsRemaining:prev.bonusActionsRemaining,bonusActionAvailable:prev.bonusActionAvailable};
  });
  return {...incoming,maps,combat:{...b,combatants}};
}
