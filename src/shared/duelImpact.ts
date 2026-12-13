import {impactSummary,concealHealth} from './combatOutcome';
import type {CombatDuelState,CombatLogEntry,RollLogEntry,CampaignState} from './types';

type Step={kind:'roll'|'dodge'|'revision'|'affinity'|'ward'|'overflow';label:string;value:number};
type ResultDuel=Pick<CombatDuelState,'id'|'defenderTokenId'|'damageType'|'damageTotal'|'preDodgeTotal'>;

// Only this event's receipt can describe its impact. Current HP may already
// include a different attack, a correction or a later healing spell.
export function duelImpact(d:ResultDuel,history:CombatLogEntry[]|undefined,concealed:boolean){
  const heal=d.damageType?.toLowerCase()==='cura';
  const total=d.damageTotal;
  const steps:Step[]=[];
  const row=!concealed?history?.find(e=>e.eventId===d.id&&!e.correctionOf&&
    e.category===(heal?'heal':'damage')&&(e.eventTargetId??e.vitality?.tokenId)===d.defenderTokenId):undefined;
  const receipt=row?.vitality?impactSummary(row.vitality):row?.publicImpact;
  const rolled=d.preDodgeTotal??total;
  if(!receipt||total===undefined)return {steps,heal,rolled,hp:undefined,ward:0,immune:false};
  const {amount,hpApplied:hp,affinity}=receipt;
  const ward=Math.max(0,-receipt.tempApplied);
  const adjusted=heal?amount:row?.actualDamage??amount;
  const immune=!heal&&affinity==='immune';
  const shares=!heal&&receipt.shares?.reduce((n,s)=>n+s.after,0)===adjusted?receipt.shares:undefined;
  steps.push({kind:'roll',label:shares?'Dano rolado':heal?'Cura rolada':d.damageType||'Dano rolado',value:rolled??total});
  if(d.preDodgeTotal!==undefined)steps.push({kind:'dodge',label:'Após esquiva',value:total});
  if(amount!==total)steps.push({kind:'revision',label:'Ajuste na Crônica',value:amount});
  if(!heal&&(shares||affinity!=='normal')){
    const label={normal:'Soma das parcelas',immune:'Imunidade',resistant:'Após resistência',vulnerable:'Após vulnerabilidade',mixed:'Após afinidades'}[affinity];
    steps.push({kind:'affinity',label:shares&&affinity!=='normal'?'Após defesas':label,value:adjusted});
  }
  if(ward)steps.push({kind:'ward',label:'PV temporários',value:-ward});
  const unused=adjusted-ward-Math.abs(hp);
  if(unused>0&&amount===total)
    steps.push({kind:'overflow',label:heal?'Cura excedente':'Dano excedente',value:unused});
  return {steps,heal,rolled,hp,ward,immune,shares};
}

export function healingResult(log:RollLogEntry|null,c:CampaignState,gm:boolean){
  if(!log?.targetTokenId||log.damageType?.toLowerCase()!=='cura')return;
  const target=c.maps.flatMap(m=>m.tokens).find(t=>t.id===log.targetTokenId);
  if(!target||concealHealth(target,c,gm))return;
  const row=c.combatLog?.find(e=>e.eventId===log.id&&e.eventTargetId===target.id&&e.category==='heal'&&!e.correctionOf);
  const record=row?.vitality??row?.publicImpact;
  if(!record)return;
  return {hp:record.hpApplied,excess:Math.max(0,record.amount-record.hpApplied)};
}
