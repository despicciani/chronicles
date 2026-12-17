import {resolveViewedMapId} from './rulesEngine';
import type { CampaignState, Character, RollLogEntry, UserRole } from './types';

export type FateMarks={successes:number;failures:number};
export type FateResult=FateMarks&{outcome:'revived'|'stable'|'dead'|'success'|'failure'|'double'};

export function deathSaveCheck(campaign: CampaignState, hero: Character,gm=false) {
  const combat=campaign.combat;
  const actor=combat.active?combat.combatants.find(c=>c.type==='character'&&c.referenceId===hero.id):undefined;
  const active=combat.combatants[combat.currentTurnIndex];
  const saves=hero.deathSaves;
  const successes=saves?.successes||0,failures=saves?.failures||0;
  const dead=!!saves?.dead||failures>=3;
  const stable=!dead&&(!!saves?.stabilized||successes>=3);
  const here=resolveViewedMapId(campaign,'player',hero.id)===campaign.activeMapId;
  const blocked=hero.hp>0?'Já recuperou PV':dead?'Morto':stable?'Estabilizado':
    actor?.deathSaveRolledThisTurn?'Já rolou neste turno':
    !gm&&combat.active&&here&&!actor?'Fora da iniciativa':
    !gm&&actor&&active?.id!==actor.id?'Aguarde seu turno':undefined;
  const key=JSON.stringify([campaign.id,campaign.activeMapId,hero.id,actor?.id,actor&&combat.round,
    actor&&active?.id,Boolean(actor?.deathSaveRolledThisTurn),hero.hp,successes,failures,dead,stable,
    saves?.assistedBy||'',saves?.assistanceId,Boolean(campaign.settings.stabilizeOnThirdSave)]);
  return {key,actor,blocked,dead,stable,successes,failures};
}

export function resolveFate(before:FateMarks,nat:number,stabilize:boolean):FateResult{
  const successes=before.successes+(nat>=10?1:0);
  const failures=Math.min(3,before.failures+(nat===1?2:nat<10?1:0));
  if(nat===20||successes===3&&!stabilize)return {successes:0,failures:0,outcome:'revived'};
  if(successes===3)return {successes,failures:0,outcome:'stable'};
  return {successes,failures,outcome:failures===3?'dead':nat===1?'double':nat>=10?'success':'failure'};
}

export const fateLabels={
  revived:'De volta com 1 PV', stable:'Estabilizado com 0 PV', dead:'Morte · 3 falhas',
  success:'Um sucesso', failure:'Uma falha', double:'Duas falhas'
};

export function deathRoll(c:CampaignState,hero:Character,role:UserRole,faces:number[]){
  const assisted=hero.deathSaves?.assistedBy;
  if(!Array.isArray(faces)||faces.length!==(assisted?2:1)||!faces.every(n=>Number.isInteger(n)&&n>=1&&n<=20))return;
  const nat=Math.max(...faces);
  const kept=faces.indexOf(nat);
  const before={successes:hero.deathSaves?.successes||0,failures:hero.deathSaves?.failures||0};
  const result=resolveFate(before,nat,!!c.settings.stabilizeOnThirdSave);
  const {successes,failures,outcome}=result;
  const hp=outcome==='revived'?1:0;
  const deathSaves={successes,failures,stabilized:outcome==='stable',dead:outcome==='dead',assistedBy:undefined};
  const log:Omit<RollLogEntry,'id'|'timestamp'>={
    rollerCharacterId:hero.id,rollerName:hero.name,rollerRole:role,rollerColor:hero.playerColor||hero.tokenColor,diceSkin:hero.diceSkin||'blood',
    title:assisted?'Teste contra a Morte (Ajuda: '+assisted+')':'Teste contra a Morte',
    formula:assisted?'2d20 (Vantagem)':'1d20',individualRolls:[faces.join(' · ')],
    rolledDice:faces.map((value,i)=>({sides:20,value,discarded:i!==kept,label:assisted?(i===kept?'Vantagem':'Descartado'):undefined})),
    d20Natural:nat,total:nat,difficulty:10,checkPassed:nat>=10,isCrit:nat===20,isFumble:nat===1,
    isSecret:false,deathResult:result,details:(nat===1||nat===20?nat+' natural · ':'')+fateLabels[outcome]+
      (outcome==='revived'||outcome==='stable'||outcome==='dead'?'':' · '+successes+'/3 sucessos · '+failures+'/3 falhas'),
  };
  return {hp,deathSaves,log};
}
