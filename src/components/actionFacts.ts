import {attackRange} from '../shared/attackRange';
import {criticalFormula,criticalMultiplier} from '../shared/criticalDice';
import {formatFormulaForDisplay,teleportRange} from '../shared/rulesEngine';
import {planCost} from '../shared/turnPlan';
import type {CampaignState,Character,PendingAttackChoice} from '../shared/types';

type Source={
  name:string;range?:string;attackFormula?:string;saveSkillId?:string;damageFormula?:string;
  isTeleport?:boolean;aoeShape?:PendingAttackChoice['aoeShape'];aoeSizeMeters?:number;
  costMp?:number;costResourceId?:string;critMultiplier?:number;critRange?:number;
};
export function actionFacts(a:Source,hero:Character,campaign:CampaignState,kind:'weapon'|'ability'|'item'){
  const reach=attackRange(a.range,a.name);
  const mode=reach.mode==='mixed'?'Misto':reach.mode==='ranged'?'À distância':'Corpo a corpo';
  const shape=a.aoeShape&&({sphere:'Esfera',cone:'Cone',line:'Linha',cube:'Cubo'} as const)[a.aoeShape];
  const meters=a.isTeleport?teleportRange({range:a.range,actionTitle:a.name},campaign.settings.gridSquareMeters||1.5):reach.meters;
  const distance=meters.toLocaleString('pt-BR')+' m';
  const label=a.isTeleport?'Teleporte':shape?'Área':kind==='weapon'||a.attackFormula?mode:a.saveSkillId?'Salvaguarda':'';
  const tags:string[]=[];
  const hints:string[]=[];
  if(label){
    tags.push(label+' · '+distance);
    hints.push(label+' · Alcance de '+distance);
  }
  if(shape){
    const size=shape+' '+(a.aoeSizeMeters||6).toLocaleString('pt-BR')+' m';
    tags.push(size);
    hints.push(size);
  }
  if(kind==='weapon'&&a.damageFormula){
    const multiplier=criticalMultiplier(a.critMultiplier);
    const threshold=Math.max(15,Math.min(20,Math.floor(a.critRange||20)));
    const critical=criticalFormula(a.damageFormula,multiplier);
    if(critical!==a.damageFormula){
      tags.push('Crítico ×'+multiplier);
      hints.push('Crítico ('+(threshold===20?'20':threshold+'–20')+' no d20) · dados ×'+multiplier+' · '+formatFormulaForDisplay(critical));
    }
  }
  if(kind==='ability'&&a.costMp&&a.costMp>0){
    const cost=planCost(hero,campaign,a.costResourceId||'mp',a.costMp);
    if(cost.available!==undefined&&cost.label){
      hints.push(cost.warning?cost.warning+' · Saldo '+cost.available+' '+cost.label:
        'Após o custo · '+cost.available+' → '+(cost.available-a.costMp)+' '+cost.label);
    }
  }
  return {tags:tags.join(' · '),hint:hints.join(' • ')};
}
