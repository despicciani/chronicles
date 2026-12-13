import type {CampaignState,CombatMvpSummary,BattlePayment} from './types';
import {eligibleForPartyReward,applyXp} from './partyRewards';
import {computeLevelForXp,syncCampaignDerivedCharacterStats} from './rulesEngine';

export function withRewards(state:CampaignState,report:CombatMvpSummary):CombatMvpSummary{
  const eligible=state.characters.filter(eligibleForPartyReward).map(h=>h.id);
  const participants=eligible.filter(id=>state.combat.combatants.some(c=>c.type==='character'&&c.referenceId===id));
  return {...report,endedAt:new Date().toISOString(),reward:{eligible,participants}};
}

export function battlePreview(state:CampaignState,report:CombatMvpSummary,ids:string[],amount:number){
  const selected=new Set(ids);
  const rows=state.characters.filter(h=>report.reward?.eligible.includes(h.id)&&eligibleForPartyReward(h)).map(h=>{
    const xp=h.xp??0;
    const level=Math.max(h.level,computeLevelForXp(xp+amount,state.settings.xpThresholds));
    return {id:h.id,name:h.name,xp,before:h.level,level,down:h.hp<=0};
  });
  const recipients=rows.filter(r=>selected.has(r.id));
  const valid=Number.isSafeInteger(amount)&&amount>0&&Number.isSafeInteger(amount*ids.length)&&
    recipients.length>0&&recipients.length===ids.length&&recipients.every(r=>Number.isSafeInteger(r.xp+amount));
  return {rows,recipients,valid,stamp:JSON.stringify([report.id,amount,recipients])};
}

export function payBattle(state:CampaignState,cmd:BattlePayment):CampaignState{
  const report=state.battleReports?.find(r=>r.id===cmd.reportId);
  if(!report?.reward)throw Error('Este combate não está disponível para entrega de XP.');
  if(report.reward.paid)return state;
  if(report.reward.skipXp)throw Error('Este encontro foi marcado sem XP. Reabra a entrega na Crônica.');
  if(!Array.isArray(cmd.heroIds))throw Error('Escolha os heróis.');
  const plan=battlePreview(state,report,cmd.heroIds,cmd.amount);
  if(!plan.valid||plan.stamp!==cmd.preview)throw Error('A lista ou os valores mudaram. Revise a entrega.');
  const paid={amount:cmd.amount,recipients:plan.recipients.map(({name,before,level})=>({name,before,level}))};
  const result=applyXp(state,new Set(cmd.heroIds),cmd.amount);
  const next=syncCampaignDerivedCharacterStats(result.state,state);
  return {...next,battleReports:state.battleReports?.map(r=>r===report?{...report,reward:{...report.reward!,paid}}:r)};
}
