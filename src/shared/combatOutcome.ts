import {isTokenNameHiddenFromPlayers} from './rulesEngine';
import {damageShares} from './damageAffinity';
import type {CampaignState,CombatLogEntry,MapToken} from './types';

export interface TargetOutcome {
  save?:'passed'|'failed';
  focus?:CombatLogEntry['concentrationState'];
  hp?:number;
  ward?:number;
  calculated?:number;
}

// Each corrected receipt already includes the revision. Adding the correction lines
// a second time would disagree with the sheet, especially after a later heal.
function lossOf(row:CombatLogEntry){
  return row.vitality?{hp:Math.max(0,-row.vitality.hpApplied),ward:Math.max(0,-row.vitality.tempApplied)}:row.publicLoss;
}

export function targetOutcome(header:CombatLogEntry,linked:CombatLogEntry[],tokenId:string):TargetOutcome{
  const rows=linked.filter(r=>r.eventTargetId===tokenId&&!r.correctionOf);
  const focus=rows.filter(r=>r.concentrationState).at(-1)?.concentrationState;
  const save=header.concentrationState?undefined:header.saveResults?.find(s=>s.tokenId===tokenId);
  const hits=rows.filter(r=>r.category==='damage'&&(r.vitality||r.publicLoss||r.actualDamage!==undefined));
  const result:TargetOutcome={focus,save:save?.applied&&save.status!=='pending'?save.status:undefined};
  if(hits.length){
    result.calculated=hits.reduce((n,r)=>n+(r.actualDamage??0),0);
    const losses=hits.map(lossOf);
    if(losses.every(r=>r!==undefined)){
      result.hp=losses.reduce((n,r)=>n+r.hp,0);
      result.ward=losses.reduce((n,r)=>n+r.ward,0);
    }
  }else if(result.save&&save?.damageToApply===0)result.hp=0;
  return result;
}

export function concealHealth(token:MapToken|undefined,campaign:CampaignState,gm:boolean){
  if(gm)return false;
  if(!token||token.isHidden)return true;
  return token.hideHpFromPlayers??(token.type==='monster'
    ?campaign.compendium.monsters.find(m=>m.id===token.referenceId)?.hideHpFromPlayers
    :token.type==='npc'?campaign.npcs.find(n=>n.id===token.referenceId)?.hideHpFromPlayers:false)??false;
}

export function impactSummary(v:NonNullable<CombatLogEntry['vitality']>):NonNullable<CombatLogEntry['publicImpact']>{
  const portions=typeof v.affinity==='string'?[v.affinity]:v.affinity.portions.map(p=>p.affinity);
  const shares=typeof v.affinity==='object'&&portions.length>1?damageShares(v.amount,v.affinity.portions):undefined;
  return {amount:v.amount,hpApplied:v.hpApplied,tempApplied:v.tempApplied,...(shares&&{shares}),
    affinity:portions.length&&portions.every(p=>p===portions[0])?portions[0]:'mixed'};
}

// Give players the change, never the original HP snapshot or correction metadata.
export function playerHistory(state:CampaignState){
  if(!state.combatLog?.length)return state.combatLog;
  const byMap=new Map(state.maps.map(m=>[m.id,new Map(m.tokens.map(t=>[t.id,t]))]));
  const unique=new Map<string,MapToken|undefined>();
  for(const map of state.maps)for(const t of map.tokens)unique.set(t.id,unique.has(t.id)?undefined:t);
  const originals=new Map(state.combatLog.map(row=>[row.id,row]));
  return state.combatLog.filter(row=>!row.gmOnly && !(row.correctionOf && originals.get(row.correctionOf)?.gmOnly)).map(row=>{
    const {vitality,publicLoss,publicImpact,...entry}=row;
    const record=vitality??(row.correctionOf?originals.get(row.correctionOf)?.vitality:undefined);
    const mapId=record?.mapId??entry.mapId;
    if(mapId)entry.mapId=mapId;
    const findToken=(id:string)=>mapId?byMap.get(mapId)?.get(id):unique.get(id);
    const hidden=(id:string)=>{
      const token=findToken(id);
      const original=record?.originalTarget;
      return (original && (original.type!==token?.type || original.referenceId!==token?.referenceId)) ||
        concealHealth(token,state,false);
    };
    if(entry.saveResults)entry.saveResults=entry.saveResults.map(t=>hidden(t.tokenId)?{...t,damageToApply:0}:t);
    const id=entry.eventTargetId||record?.tokenId;
    const actorId=entry.actorTokenId ?? (['damage','heal','death','revive'].includes(entry.category) ? id : undefined);
    if(actorId && isTokenNameHiddenFromPlayers(findToken(actorId),state))entry.actorName='???';
    if(id && entry.category==='revive' && hidden(id))entry.summary='levantou / foi revivido!';
    if(entry.category!=='damage'&&entry.category!=='heal')return entry;
    if(!id)delete entry.duelRoll;
    if(id&&hidden(id)){
      delete entry.duelRoll;
      delete entry.detail;
      delete entry.actualDamage;
      entry.summary=entry.correctionOf?'teve os PV corrigidos':entry.category==='heal'?'recebeu cura':'sofreu dano';
    }else if(id&&entry.eventId&&vitality){
      const summary={...entry,publicImpact:impactSummary(vitality)};
      return entry.category==='heal'?summary:{...summary,publicLoss:lossOf(row)};
    }
    return entry;
  });
}

export function eventOutcomes(rows:CombatLogEntry[],events:string[],mapId?:string){
  const result=new Map<string,TargetOutcome>();
  for(const id of events){
    const group=rows.filter(r=>r.eventId===id);
    if(mapId && group.some(r=>(r.mapId??r.vitality?.mapId) && (r.mapId??r.vitality?.mapId)!==mapId))continue;
    const header=group.find(r=>!r.eventTargetId&&(r.saveResults||r.eventTargets))??group.find(r=>r.concentrationState);
    if(!header)continue;
    const ids=new Set((header.saveResults||header.eventTargets||[]).map(t=>t.tokenId));
    for(const row of group)if(row.eventTargetId&&row.concentrationState)ids.add(row.eventTargetId);
    for(const token of ids){
      const outcome=targetOutcome(header,group,token);
      if(outcome.save||outcome.focus||outcome.hp!==undefined||outcome.calculated!==undefined)result.set(token,outcome);
    }
  }
  return result;
}

export function outcomeText(value:TargetOutcome,conceal:boolean){
  return [
    value.save==='passed'?'Passou na salvaguarda':value.save==='failed'?'Falhou na salvaguarda':'',
    !conceal&&value.hp!==undefined?(value.hp?'−'+value.hp+' PV':'Sem perda de PV'):'',
    !conceal&&value.ward?'−'+value.ward+' PV temporários':'',
    value.focus==='lost'?'Perdeu a concentração':value.focus==='held'?'Manteve a concentração':value.focus==='pending'?'Concentração em teste':''
  ].filter(Boolean).join(' · ');
}
