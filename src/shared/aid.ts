import type {CampaignState,MapToken,CombatLogEntry} from './types';
import {consumeCombatantEconomy,getCombatantActionsRemaining,isTokenIncapacitated,isTokenNameHiddenFromPlayers} from './rulesEngine';
import {helpRecipients} from './combatManeuvers';

export type AidChoice={mapId:string;helperId:string;stamp:string};
export type AidRequest=AidChoice&{allyId:string;revision:number};

export function aidChoice(c:CampaignState,mapId:string,t:MapToken):AidChoice{
  const combat=c.combat;
  const cb=combat.combatants.find(b=>b.tokenId===t.id||!b.tokenId&&t.type==='character'&&t.referenceId===b.referenceId);
  return {mapId,helperId:t.id,stamp:JSON.stringify([c.id,mapId,t.id,t.referenceId,cb?.id,cb?.lastAidId,
    combat.openingId,combat.round,combat.combatants[combat.currentTurnIndex]?.id])};
}

export function giveAid(c:CampaignState,q:AidRequest,owner:string|undefined,id:string):CampaignState{
  const map=c.maps.find(m=>m.id===q.mapId&&m.id===c.activeMapId);
  const t=map?.tokens.find(t=>t.id===q.helperId);
  const gm=owner===undefined;
  if(!map||!t||!c.combat.active)throw Error('O combate mudou. Confira o mapa.');
  const hero=t.type==='character'?c.characters.find(h=>h.id===t.referenceId):undefined;
  const cb=c.combat.combatants.find(b=>b.tokenId===t.id||!b.tokenId&&hero&&b.referenceId===hero.id);
  if(!cb||!gm&&((hero?.id!==owner&&t.controlledByCharacterId!==owner)||cb!==c.combat.combatants[c.combat.currentTurnIndex]))
    throw Error('Aguarde o turno do seu personagem.');
  if(aidChoice(c,map.id,t).stamp!==q.stamp||getCombatantActionsRemaining(cb)<1||!cb.actionAvailable)
    throw Error('A ação mudou. Confira a iniciativa.');
  if(cb.hp<=0||hero&&hero.hp<=0||isTokenIncapacitated(t,hero,c.compendium.conditions))
    throw Error('Sem condições de ajudar.');
  const ally=helpRecipients(c,map,t,gm).find(a=>a.token.id===q.allyId)?.token;
  if(!ally)throw Error('Escolha um aliado vivo e adjacente.');
  if(ally.helpedNextAttack)throw Error('Este aliado já tem ajuda.');
  if((ally.aidRevision??0)!==q.revision)throw Error('Confira o aliado novamente.');
  const kind=(token:MapToken)=>token.type==='character'?'hero' as const:token.type;
  const secret=[t,ally].some(a=>a.isHidden||isTokenNameHiddenFromPlayers(a,c));
  const entry:CombatLogEntry={id,timestamp:new Date().toISOString(),category:'system',actorName:cb.name,
    actorKind:kind(t),actorColor:cb.color,targetName:ally.name,targetKind:kind(ally),
    summary:'concedeu vantagem no próximo ataque de'};
  return {...c,combatLog:secret?c.combatLog:[...(c.combatLog||[]).slice(-119),entry],
    maps:c.maps.map(m=>m!==map?m:{...m,tokens:m.tokens.map(a=>a!==ally?a:
      {...a,helpedNextAttack:true,aidRevision:q.revision+1})}),
    combat:{...c.combat,combatants:c.combat.combatants.map(b=>b!==cb?b:
      {...consumeCombatantEconomy(b,'Padrão'),lastAidId:id})}};
}

export function spendAid(t:MapToken,revision:number|undefined){
  if(!t.helpedNextAttack||revision!==(t.aidRevision??0))return t;
  return {...t,helpedNextAttack:undefined,aidRevision:revision+1};
}

// A client may consume the exact grant captured when its attack opened.
// Only the server issues new grants. Stale sheet edits keep unrelated changes.
export function preserveAid(live:CampaignState,incoming:CampaignState){
  let changed=false;
  const maps=incoming.maps.map(m=>{
    const old=live.maps.find(v=>v.id===m.id);
    if(!old)return m;
    if(!old.tokens.some(t=>t.aidRevision||t.helpedNextAttack)&&!m.tokens.some(t=>t.aidRevision||t.helpedNextAttack))return m;
    const grants=new Map(old.tokens.map(t=>[t.id,t]));
    const tokens=m.tokens.map(t=>{
      const prev=grants.get(t.id);
      if(!prev||prev.referenceId!==t.referenceId)return t;
      const rev=prev.aidRevision??0;
      if(rev===(t.aidRevision??0)&&!!prev.helpedNextAttack===!!t.helpedNextAttack)return t;
      if(prev.helpedNextAttack&&!t.helpedNextAttack&&t.aidRevision===rev+1)return t;
      changed=true;
      return {...t,aidRevision:rev,helpedNextAttack:prev.helpedNextAttack};
    });
    return {...m,tokens};
  });
  const a=live.combat,b=incoming.combat;
  const sameTurn=a.round===b.round&&a.combatants[a.currentTurnIndex]?.id===b.combatants[b.currentTurnIndex]?.id;
  const combatants=b.combatants.map(cb=>{
    if(!a.active||!b.active||a.openingId!==b.openingId)return cb;
    const prev=a.combatants.find(v=>v.id===cb.id);
    if(!prev?.lastAidId||prev.lastAidId===cb.lastAidId)return cb;
    changed=true;
    return {...cb,lastAidId:prev.lastAidId,...(sameTurn?{actionsRemaining:prev.actionsRemaining,actionAvailable:prev.actionAvailable}:{})};
  });
  return changed?{...incoming,maps,combat:{...b,combatants}}:incoming;
}
