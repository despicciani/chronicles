import {getHeroInspirationPoints} from './rulesEngine';
import type {CampaignState,TacticalSavePrompt,CombatLogEntry} from './types';

export function inspireSave(c:CampaignState,p:TacticalSavePrompt,tokenId:string,attempt:number){
  const t=p.targets.find(t=>t.tokenId===tokenId);
  if(!t?.characterId||t.applied||t.status!=='failed'||t.total===undefined)return;
  const history=t.inspirationHistory||[];
  if(attempt!==history.length)return;
  const hero=c.characters.find(h=>h.id===t.characterId);
  if(!hero)return;
  const left=getHeroInspirationPoints(hero)-1;
  if(left<0)return;
  const next={...t,status:'pending' as const,applied:false,inspirationHistory:[...history,t.total],
    d20:undefined,total:undefined,bonus:undefined,extraDice:undefined,damageToApply:0};
  const log:CombatLogEntry={
    id:'inspire-'+p.id+'-'+tokenId+'-'+attempt,timestamp:new Date().toISOString(),category:'system',
    actorName:hero.name,actorKind:'hero',actorColor:hero.playerColor||hero.tokenColor,
    summary:'gastou 1 Inspiração para repetir '+p.saveLabel+' ('+left+'/3 restantes).'
  };
  return {
    campaign:{...c,characters:c.characters.map(h=>h!==hero?h:{...h,inspirationPoints:left,hasInspiration:left>0}),
      combatLog:[...(c.combatLog||[]).slice(-119),log]},
    prompt:{...p,targets:p.targets.map(entry=>entry===t?next:entry)}
  };
}
