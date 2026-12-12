import {consumeCombatantEconomy,getCharacterAttacksPerAction,getCombatantActionsRemaining,
  getCombatantBonusActionsRemaining,getCharacterCustomResourceState} from './rulesEngine';
import {checkCharacterResource} from './abilityResources';
import type {ActionEconomyCost,CampaignState,Character,Combatant} from './types';

export interface PlannedStep {
  economy: ActionEconomyCost;
  weapon?: boolean;
  surge?: boolean;
  amount?: number;
  resource?: string;
  blocked?: boolean;
}

function conflict(cb:Combatant,step:PlannedStep){
  switch(step.economy){
    case 'Padrão':
      if(step.weapon && (cb.extraAttacksRemaining??0)>0)return;
      if(!getCombatantActionsRemaining(cb))return 'Sem ação';
      break;
    case 'Bônus': if(!getCombatantBonusActionsRemaining(cb))return 'Sem ação bônus';break;
    case 'Reação': if(cb.reactionAvailable===false)return 'Sem reação';break;
    case 'Movimento': if((cb.remainingMoveMeters??cb.speedMeters??0)<=0)return 'Sem movimento';break;
  }
}

export function planCost(hero:Character,campaign:CampaignState,id:string,amount:number){
  const def=campaign.compendium.customResources?.find(r=>r.id===id);
  const available=id==='mp'?hero.mp:id==='hp'?hero.hp:def?getCharacterCustomResourceState(hero,def).current:undefined;
  const label=id==='mp'?campaign.settings.resourceShort:id==='hp'?'PV':def?.shortName;
  const status=checkCharacterResource(hero,amount,id,campaign);
  const shortfall=available===undefined?undefined:Math.max(0,amount-available+(id==='hp'?1:0));
  const warning=status.ok?undefined:shortfall===undefined?'Recurso removido':
    id==='hp'?'Preserve 1 PV':(shortfall===1?'Falta ':'Faltam ')+shortfall+' '+label;
  return {label,available,warning,title:status.ok?'Custo previsto e saldo atual':status.error};
}

// Simulate only the costs in the chosen order. Never predict hit effects or spend real resources.
export function previewTurn(steps:(PlannedStep|undefined)[],hero:Character,campaign:CampaignState,current?:Combatant){
  let cb=current;
  const totals=new Map<string,number>();
  const spent=new Map<string,number>();
  const attacksPerAction=getCharacterAttacksPerAction(hero);
  const warnings=steps.map(step=>{
    if(!step)return;
    const id=step.resource||'mp';
    const amount=Math.max(0,step.amount||0);
    if(amount)totals.set(id,(totals.get(id)||0)+amount);
    if(!cb || step.blocked)return;
    if(step.surge){
      if(cb.actionSurgeUsed||hero.actionSurgeUsed)return 'Surto já usado';
      cb={...cb,actionSurgeUsed:true,actionsRemaining:getCombatantActionsRemaining(cb)+1,actionAvailable:true};
      return;
    }
    const reason=conflict(cb,step);
    if(reason)return reason;
    if(amount){
      const next=(spent.get(id)||0)+amount;
      const {warning}=planCost(hero,campaign,id,next);
      if(warning)return warning;
      spent.set(id,next);
    }
    cb=consumeCombatantEconomy(cb,step.economy,{isWeaponAttack:step.weapon,attacksPerAction});
  });
  return {totals,warnings};
}
