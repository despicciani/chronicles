import {withRewards} from '../src/shared/battleRewards';
import type {CampaignState,CombatLogEntry,MapToken} from '../src/shared/types';
import {buildCombatMvpSummary,type CombatStats} from '../src/shared/combatMvp';
import {isTokenNameHiddenFromPlayers} from '../src/shared/rulesEngine';

type Book=NonNullable<CampaignState['battleBooks']>[number];
type Source={sourceTokenId?:string;sourceCharacterId?:string;healerCharacterId?:string};

function value(entry:CombatLogEntry){
  const hit=entry.vitality!;
  return {damage:entry.category==='damage'?Math.max(0,-hit.hpApplied-hit.tempApplied):0,
    healing:entry.category==='heal'?Math.max(0,hit.hpApplied):0};
}

function credit(book:Book,source:string,entry:CombatLogEntry,critical:boolean){
  const old=book.receipts.find(r=>r.id===entry.id);
  const amount=value(entry);
  const prior=book.scores.find(s=>s.source===source);
  const score={source,damage:(prior?.damage??0)+amount.damage-(old?.damage??0),
    healing:(prior?.healing??0)+amount.healing-(old?.healing??0),
    crits:(prior?.crits??0)+Number(critical&&!old)};
  return {...book,scores:[...book.scores.filter(s=>s!==prior),score],
    receipts:[...book.receipts.filter(r=>r!==old),{id:entry.id,source,...amount}].slice(-120)};
}

function visible(t:MapToken,state:CampaignState){
  return !t.isHidden&&!state.combat.combatants.some(c=>c.tokenId===t.id&&c.isHidden);
}

// Only an attributed, settled change can score. Never guess from the active turn.
export function creditImpact(state:CampaignState,entry:CombatLogEntry|undefined,origin:Source,critical:boolean):CampaignState{
  if(!state.combat.active||!entry?.vitality||(entry.vitality.mapId&&entry.vitality.mapId!==state.activeMapId))return state;
  const map=state.maps.find(m=>m.id===state.activeMapId);
  if(!map?.tokens.some(t=>t.id===entry.vitality?.tokenId&&visible(t,state)))return state;
  const hero=origin.sourceCharacterId||origin.healerCharacterId;
  const actor=map.tokens.find(t=>origin.sourceTokenId?t.id===origin.sourceTokenId:
    hero&&t.type==='character'&&t.referenceId===hero);
  if(!actor||!visible(actor,state)||!state.combat.combatants.some(c=>c.tokenId===actor.id))return state;
  const books=state.battleBooks??[];
  const book=books.find(b=>b.mapId===map.id)??{mapId:map.id,scores:[],receipts:[]};
  return {...state,battleBooks:[...books.filter(b=>b!==book),credit(book,actor.id,entry,critical)]};
}

export function reviseCredit(state:CampaignState,id:string):CampaignState{
  const entry=state.combatLog?.find(e=>e.id===id);
  if(!entry?.vitality)return state;
  return {...state,battleBooks:state.battleBooks?.map(book=>{
    const old=book.receipts.find(r=>r.id===id);
    return old?credit(book,old.source,entry,false):book;
  })};
}

export function finalizeReport(state:CampaignState){
  const tokens=state.maps.find(m=>m.id===state.activeMapId)?.tokens??[];
  const book=state.battleBooks?.find(b=>b.mapId===state.activeMapId);
  const stats:CombatStats=Object.create(null);
  for(const {source,damage,healing,crits} of book?.scores??[]){
    const t=tokens.find(t=>t.id===source);
    if(!t||!visible(t,state)||!(damage||healing||crits))continue;
    const masked=isTokenNameHiddenFromPlayers(t,state);
    stats[source]={name:masked?'???':t.name,color:masked?'#cbb995':t.color,damage,healing,crits};
  }
  const report=buildCombatMvpSummary(state.combat,stats);
  report.enemiesDefeated=tokens.filter(t=>visible(t,state)&&t.hp<=0&&
    (t.faction==='enemy'||(!t.faction&&t.type==='monster'))&&state.combat.combatants.some(c=>c.tokenId===t.id)).length;
  return withRewards(state,report);
}
