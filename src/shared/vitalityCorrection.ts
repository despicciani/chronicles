import {originalToken} from './impactTarget';
import { removeTrackedEffectsFromState } from './trackedEffects';
import { adjustedDamage } from './damageAffinity';
import { computeCharacterStats } from './rulesEngine';
import type { CampaignState, CombatLogEntry } from './types';

export function previewVitality(state:CampaignState,entryId:string,revision:number,amount:number){
  const history = state.combatLog || [];
  const entry = history.find(row => row.id === entryId);
  const record = entry?.vitality;
  if (!entry || !record || (entry.category !== 'damage' && entry.category !== 'heal'))
    throw new Error('Este registro já não está disponível para correção.');
  if (record.revision !== revision) throw new Error('Este valor já foi corrigido. Abra o registro novamente.');
  if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('Informe um número inteiro a partir de zero.');


  const character = state.characters.find(c => c.id === record.characterId);
  const origin=originalToken(state,record);
  const token=origin?.token;
  if(!record.characterId&&!origin&&!record.mapId&&state.maps.filter(m=>m.tokens.some(t=>t.id===record.tokenId)).length>1)
    throw Error('Este registro antigo não indica o mapa e há mais de um alvo possível.');
  if (record.characterId ? !character : !token) throw new Error('O alvo original já não está na campanha.');

  // Price the replacement against the original hit, then settle only the difference today.
  const heal = entry.category === 'heal';
  const effective = heal ? amount : adjustedDamage(amount, record.affinity);
  if(!Number.isSafeInteger(effective))throw Error('O valor calculado excede o limite.');
  const tempUsed = heal ? 0 : Math.min(record.tempBefore, effective);
  const originalDelta = heal ? Math.min(record.maxHpBefore - record.hpBefore, effective)
    : -Math.min(record.hpBefore, effective - tempUsed);
  const currentHp = character?.hp ?? token!.hp;
  const currentMax = character ? computeCharacterStats(character, state).maxHp : token!.maxHp;
  const dead = character?.deathSaves?.dead || (character?.deathSaves?.failures ?? 0) >= 3;
  const hp = dead ? 0 : Math.max(0, Math.min(currentMax, currentHp + originalDelta - record.hpApplied));
  const tempBefore = character?.tempHp || 0;
  const tempHp = Math.max(0, tempBefore - tempUsed - record.tempApplied);
  const hpChange = hp - currentHp;
  const downed = currentHp > 0 && hp === 0;
  const waking = currentHp === 0 && hp > 0;
  const location=state.maps.find(m=>m.id===(origin?.mapId??record.mapId))?.name;
  const name=character?.name??token!.name;
  const focus=character?.concentratingSpell;
  const stamp=JSON.stringify([entryId,revision,amount,record.amount,record.characterId,record.tokenId,origin?.mapId,
    name,location,currentHp,currentMax,tempBefore,hp,tempHp,dead,focus,effective,character?.deathSaves?.successes,character?.deathSaves?.failures]);
  return {entry,record,origin,character,heal,effective,currentHp,currentMax,tempBefore,hp,tempHp,hpChange,
    downed,waking,dead,focus,location,name,stamp,originalDelta};
}

export function correctVitality(state:CampaignState,entryId:string,revision:number,amount:number,preview?:string):CampaignState{
  const plan=previewVitality(state,entryId,revision,amount);
  if(preview!==undefined&&preview!==plan.stamp)throw Error('Os dados do alvo mudaram. Confira a nova prévia antes de confirmar.');
  const {entry,record,origin,character,heal,effective,tempBefore,hp,tempHp,hpChange,
    downed,waking,dead,originalDelta}=plan;
  if(amount===record.amount)return state;
  const history=state.combatLog||[];
  if (downed && character) state = removeTrackedEffectsFromState(state,character.id,(character.activeTrackedEffects || []).filter(e => e.isConcentration));
  const conditions = (ids: string[] = []) => downed ? [...new Set([...ids,'cond-inconsciente'])] : ids.filter(id => id !== 'cond-inconsciente');
  const tempChange = tempHp - tempBefore;
  const updated = { ...record, mapId:origin?.mapId??record.mapId, amount, revision: revision + 1,
    hpApplied: dead ? originalDelta : record.hpApplied + hpChange, tempApplied: record.tempApplied + tempChange };
  const affected=(mapId:string,t:CampaignState['maps'][number]['tokens'][number])=>character
    ? t.type==='character'&&t.referenceId===character.id
    : mapId===origin?.mapId&&t.id===record.tokenId;
  const syncCombat = (combat: CampaignState['combat'],mapId:string) => ({
    ...combat, combatants: combat.combatants.map(cb =>
      (character ? cb.type==='character'&&cb.referenceId===character.id :
        mapId===origin?.mapId && cb.tokenId===record.tokenId)
        ? { ...cb, hp, ...(downed && {concentratingSpell:null}) } : cb),
  });
  const signed = (n: number) => n > 0 ? '+' + n : String(n);
  const correction: CombatLogEntry = {
    id: entry.id + '-correction-' + updated.revision, timestamp: new Date().toISOString(),
    category: entry.category, actorName: entry.actorName, actorColor: entry.actorColor, actorKind: entry.actorKind,
    eventId: entry.eventId, eventTargetId: entry.eventTargetId ?? record.tokenId,
    gmOnly:entry.gmOnly, mapId:updated.mapId, correctionOf: entry.id, turnEffect: entry.turnEffect,
    summary: `· correção de ${heal ? 'cura' : 'dano'} de ${record.amount} para ${amount} · ${signed(hpChange)} PV${tempChange ? ' · ' + signed(tempChange) + ' PV temporários' : ''}`,
  };
  return {
    ...state,
    combatLog: [...history.map(row => row.id === entryId ? { ...row, vitality: updated, actualDamage: heal ? undefined : effective } : row), correction].slice(-120),
    characters: state.characters.map(c => c.id === character?.id ? { ...c, hp, tempHp, ...(downed && {concentratingSpell:null,activeConditionIds:conditions(c.activeConditionIds)}), ...(waking && { deathSaves: { successes: 0, failures: 0 }, activeConditionIds: c.activeConditionIds.filter(id => id !== 'cond-inconsciente') }) } : c),
    maps: state.maps.map(map => ({ ...map, tokens: map.tokens.map(t => affected(map.id,t) ? { ...t, hp, ...(downed && {activeConditionIds:conditions(t.activeConditionIds)}), ...(waking && { activeConditionIds: t.activeConditionIds?.filter(id => id !== 'cond-inconsciente') }) } : t) })),
    activeBoss: state.activeBoss && origin?.mapId===state.activeMapId && record.tokenId===(state.activeBoss.tokenId||state.activeBoss.id) ? { ...state.activeBoss, hp } : state.activeBoss,
    combat: syncCombat(state.combat,state.activeMapId),
    pausedMapCombats: state.pausedMapCombats && Object.fromEntries(
      Object.entries(state.pausedMapCombats).map(([id, combat]) => [id, syncCombat(combat,id)])
    ),
  };
}
