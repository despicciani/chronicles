import type {CampaignState,CombatDuelState,CombatLogEntry} from './types';
import {getHeroInspirationPoints} from './rulesEngine';

export function inspireDuel(c:CampaignState,d:CombatDuelState,attempt:number){
  const history=d.inspiredAttacks??[];
  if(d.phase!=='attack-result'||d.hitSuccess||d.attackTotal===undefined||!d.deferredCostCommitted||
    d.damageApplied||attempt!==history.length)return;
  const hero=c.characters.find(h=>h.id===d.attackerCharacterId);
  if(!hero)return;
  const left=getHeroInspirationPoints(hero)-1;
  if(left<0)return;
  const log:CombatLogEntry={id:'inspire-duel-'+d.id+'-'+attempt,timestamp:new Date().toISOString(),
    category:'system',actorKind:'hero',actorName:hero.name,actorColor:hero.playerColor||hero.tokenColor,
    summary:'gastou 1 Inspiração para repetir o ataque após tirar '+d.attackTotal+' ('+left+'/3 restantes).'};
  const duel:CombatDuelState={...d,phase:'ready-attack',inspiredAttacks:[...history,d.attackTotal],
    isCrit:false,isFumble:false,attackTotal:undefined,d20Natural:undefined,criticalRevealId:undefined,
    defenderCanShieldReaction:false,defenderCanUncannyDodge:false,defenderReactionDismissed:false,
    pendingShieldEffects:false};
  return {duel,campaign:{...c,characters:c.characters.map(h=>h===hero?
    {...h,inspirationPoints:left,hasInspiration:left>0}:h),combatLog:[...(c.combatLog||[]).slice(-119),log]}};
}
