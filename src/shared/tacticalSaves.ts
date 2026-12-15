import {normalizeAbilityKey,upsertTrackedEffectOnCharacter} from './trackedEffects';
import {originalTarget} from './savePromptQueue';
import {impactMap} from './impactTarget';
import { checkCharacterResource, checkAbilityUsesRemaining } from './abilityResources';
import { adjustedDamage } from './damageAffinity';
import { computeCharacterStats, getHeroInspirationPoints, resolveDamageWithAffinities, type ComputedCharacterStats } from './rulesEngine';
import type { AbilityDef, CampaignState, ConnectedPlayerInfo, Character, CharacterCustomAbility, MapToken, TacticalSavePrompt } from './types';

export function usesSaveVerdict(p:TacticalSavePrompt){
  return p.kind==='aoe'||p.kind==='trap'||p.kind==='condition-save';
}

type SaveTarget=TacticalSavePrompt['targets'][number];

// Merge only the claimed die. A late copy of the panel must never restore old
// results, use another target's roll or change the original spell's damage.
export function settleSaveTarget(p:TacticalSavePrompt,t:SaveTarget,roll:SaveTarget,claimed:boolean,hold:boolean){
  if(t.applied || t.tokenId!==roll.tokenId || roll.status==='pending' ||
    (t.inspirationHistory?.length??0)!==(roll.inspirationHistory?.length??0))return;
  if(t.status!=='pending'){
    if(!roll.applied || (!claimed&&hold))return;
    return {...t,applied:true};
  }
  const {d20,total,bonus,extraDice}=roll;
  if(!claimed||d20===undefined||!Number.isInteger(d20)||d20<1||d20>20||total===undefined||!Number.isFinite(total))return;
  const passed=d20===20 || (d20!==1 && total>=p.dc);
  const raw=p.rolledRawDamage||0;
  const damageToApply=passed?(p.halfOnSuccess?Math.floor(raw/2):0):raw;
  return {...t,d20,total,bonus,extraDice,damageToApply,status:passed?'passed' as const:'failed' as const,
    applied:passed||!hold};
}

export function trackSaveConditions(c:CampaignState,p:TacticalSavePrompt,targets:SaveTarget[]){
  const failed=targets.filter(t=>t.applied&&t.status==='failed');
  if(!failed.length||!p.applyConditionId||!p.casterCharacterId||!(p.requiresConcentration||p.singleTargetOnly))return c;
  const key=normalizeAbilityKey(p.title);
  return {...c,characters:c.characters.map(hero=>{
    if(hero.id!==p.casterCharacterId)return hero;
    const old=hero.activeTrackedEffects?.find(e=>e.abilityKey===key);
    return upsertTrackedEffectOnCharacter(hero,{
      abilityKey:key,abilityName:p.title,conditionId:p.applyConditionId,
      isConcentration:p.requiresConcentration,singleTargetOnly:p.singleTargetOnly,
      targetTokenIds:[...new Set([...(old?.targetTokenIds||[]),...failed.map(t=>t.tokenId)])],
      targetCharacterIds:[...new Set([...(old?.targetCharacterIds||[]),...failed.flatMap(t=>t.characterId?[t.characterId]:[])])],
      targetNames:[...new Set([...(old?.targetNames||[]),...failed.map(t=>t.name)])]
    });
  })};
}

export function saveController(hero:Character|undefined,players:ConnectedPlayerInfo[]){
  if(!hero)return;
  return players.find(p=>p.role==='player'&&!p.inLobby&&(
    p.characterId===hero.id || (!!hero.ownerPlayerId && p.playerId===hero.ownerPlayerId)
  ));
}

type ShieldAbility = AbilityDef | CharacterCustomAbility;
export function grantsShield(ability: ShieldAbility) {
  return ability.arcaneShieldReaction ?? ('applyConditionId' in ability && ability.applyConditionId === 'cond-escudo-arcano');
}

export function findShield(hero: Character | undefined, camp: CampaignState) {
  if (!hero) return undefined;
  return [...hero.knownAbilityIds.map(id => camp.compendium.abilities.find(a => a.id === id)), ...hero.customAbilities]
    .find(a => a?.actionType === 'Reação' && grantsShield(a) &&
      checkCharacterResource(hero, a.costMp, a.costResourceId, camp).ok && checkAbilityUsesRemaining(hero, a).ok);
}

export function waitsForInspiration(passed: boolean, hero?: Character) {
  return !passed && !!hero && getHeroInspirationPoints(hero) > 0;
}

const saveAttributes:Record<string,string>={
  fortitude:'con',reflexos:'des',vontade:'sab','salv-forca':'for','salv-inteligencia':'int','salv-carisma':'car',
  con:'con',des:'des',sab:'sab',for:'for',int:'int',car:'car',
};
const creatureSaves:Record<string,'fort'|'ref'|'von'|'for'|'int'|'car'>={
  con:'fort',des:'ref',sab:'von',for:'for',int:'int',car:'car',
};

export function tokenSaveBonus(c:CampaignState,token:MapToken,skillId:string,stats?:ComputedCharacterStats){
  const custom=c.compendium.skills.find(s=>s.id===skillId&&s.isSavingThrow);
  const attr=Object.hasOwn(saveAttributes,skillId)?saveAttributes[skillId]:custom?.defaultAttributeId;
  if(token.type==='character'){
    const hero=c.characters.find(h=>h.id===token.referenceId);
    if(!hero)return 0;
    const sheet=stats??computeCharacterStats(hero,c);
    return sheet.skills[skillId]?.total??(attr?sheet.attributes[attr]?.mod:undefined)??0;
  }
  const entity=(token.type==='monster'?c.compendium.monsters:c.npcs).find(e=>e.id===token.referenceId);
  if(!attr||!entity)return 0;
  const key=Object.hasOwn(creatureSaves,attr)?creatureSaves[attr]:undefined;
  const explicit=key?entity.saves?.[key]:undefined;
  return explicit??Math.floor(((entity.attributes?.[attr]??10)-10)/2);
}

export function tacticalSaveDice(stats: ComputedCharacterStats | undefined, skillId: string) {
  return stats?.skills[skillId]?.diceBonuses ?? stats?.saveDiceBonuses ?? [];
}

export function legendarySaveSnapshot(camp: CampaignState, token: MapToken, damageType?: string) {
  if (!token.isBoss) return {};
  const hero = token.type === 'character' ? camp.characters.find(c => c.id === token.referenceId) : undefined;
  const source = hero || (token.type === 'monster' ? camp.compendium.monsters : camp.npcs).find(c => c.id === token.referenceId);
  const affinity = resolveDamageWithAffinities(2, damageType, {
    immunities: source?.damageImmunities, resistances: source?.damageResistances, vulnerabilities: source?.damageVulnerabilities,
    activeConditionIds: [...(token.activeConditionIds || []), ...(hero?.activeConditionIds || [])], compendiumConditions: camp.compendium.conditions,
  }).affinity;
  const origin=camp.maps.find(m=>m.tokens.includes(token))??impactMap(camp,token.id);
  const initiative=origin&&origin.id!==camp.activeMapId?camp.pausedMapCombats?.[origin.id]:camp.combat;
  const effects = initiative?.combatants.find(c => c.tokenId === token.id)?.effects || [];
  const conditions = new Set([...(token.activeConditionIds || []), ...(hero?.activeConditionIds || [])]);
  for (const effect of effects) if (effect.conditionId) conditions.add(effect.conditionId);
  return { conditionsBeforeSave: [...conditions], effectsBeforeSave: effects.slice(), hpBeforeSave: hero?.hp ?? token.hp, tempBeforeSave: hero?.tempHp ?? 0, saveAffinity: affinity };
}

export function legendaryAdjustment(beforeHp: number, beforeTemp: number, priorDamage: number, replacement: number) {
  const hpLoss = (amount: number) => Math.min(beforeHp, Math.max(0, amount - beforeTemp));
  return { hp: hpLoss(priorDamage) - hpLoss(replacement), temp: Math.min(beforeTemp, priorDamage) - Math.min(beforeTemp, replacement) };
}

export function legendaryPreview(curr: CampaignState, prompt: TacticalSavePrompt, tokenId: string) {
  const activeMap = impactMap(curr,tokenId,prompt.mapId);
  const tok = activeMap?.tokens.find((t) => t.id === tokenId);
  if (!activeMap||!tok || !tok.isBoss) return;
  const rem = tok.legendaryResistancesRemaining ?? tok.legendaryResistancesMax ?? 0;
  if (rem <= 0) return;

  const entry = prompt.targets.find((t) => t.tokenId === tokenId);
  if (!entry || entry.status !== 'failed' || prompt.kind === 'concentration' || !originalTarget(curr,prompt,entry)) return;
  const rawDmg = prompt.rolledRawDamage || 0;
  const record=entry.applied?curr.combatLog?.find(row=>row.eventId===prompt.id&&row.eventTargetId===tokenId&&
    row.category==='damage'&&!row.correctionOf&&row.vitality)?.vitality:undefined;
  const prevAppliedDmg = entry.applied ? entry.damageToApply : 0;
  const newDmg =
    rawDmg > 0 ? (prompt.halfOnSuccess ? Math.floor(rawDmg / 2) : 0) : 0;
  const bossChar = tok.type === 'character' ? curr.characters.find(c => c.id === tok.referenceId) : undefined;
  const snapshot = legendarySaveSnapshot(curr, tok, prompt.damageType);
  const affinity = entry.applied ? record?.affinity ?? entry.saveAffinity ?? snapshot.saveAffinity : snapshot.saveAffinity;
  const effective=adjustedDamage(newDmg,affinity??'normal');
  // Corrections and intervening heals can cap the amount actually restored.
  const used=record?Math.min(effective,record.tempBefore):0;
  const change = record?{
    hp:-Math.min(record.hpBefore,effective-used)-record.hpApplied,
    temp:-used-record.tempApplied
  }:legendaryAdjustment(
    entry.applied ? entry.hpBeforeSave ?? tok.maxHp : tok.hp,
    entry.applied ? entry.tempBeforeSave ?? 0 : bossChar?.tempHp ?? 0,
    adjustedDamage(prevAppliedDmg, affinity ?? 'normal'), effective
  );
  const computeResolvedHp = (hp: number, max: number) => Math.max(0, Math.min(max, hp + change.hp));
  const failedCondition = prompt.applyConditionId;
  const here=activeMap.id===curr.activeMapId;
  const encounter=here?curr.combat:curr.pausedMapCombats?.[activeMap.id];
  const liveEffect = encounter?.combatants.find(cb => cb.tokenId === tokenId)?.effects.find(e => e.conditionId === failedCondition);
  const replacedSinceSave = Boolean(liveEffect?.sourceEventId && liveEffect.sourceEventId !== prompt.id);
  const undoFailure = Boolean(failedCondition && entry.applied && !replacedSinceSave && entry.conditionsBeforeSave);
  const condsToStrip = new Set<string>();
  if (prompt.removeConditionOnPassId) condsToStrip.add(prompt.removeConditionOnPassId);
  if (failedCondition && undoFailure && !entry.conditionsBeforeSave!.includes(failedCondition)) condsToStrip.add(failedCondition);
  const restoreTimer = undoFailure && failedCondition !== prompt.removeConditionOnPassId && liveEffect?.sourceEventId === prompt.id;
  const priorTimers = restoreTimer ? entry.effectsBeforeSave?.filter(ef => ef.conditionId === failedCondition) || [] : [];

  const hp=bossChar?.hp??tok.hp;
  const temp=bossChar?.tempHp??0;
  const hpAfter=computeResolvedHp(hp,tok.maxHp);
  const tempAfter=Math.max(0,temp+change.temp);
  const removed=[...condsToStrip].filter(id=>snapshot.conditionsBeforeSave?.includes(id));
  const restored=priorTimers.map(t=>[t.conditionId,t.remainingRounds]);
  const stamp=JSON.stringify([prompt.id,activeMap.id,tokenId,rem,entry.applied,hp,hpAfter,temp,tempAfter,
    newDmg,effective,removed,restored,record?.revision]);
  return {activeMap,tok,rem,newDmg,bossChar,change,computeResolvedHp,here,encounter,condsToStrip,
    restoreTimer,liveEffect,priorTimers,hp,hpAfter,temp,tempAfter,removed,effective,stamp};
}

export function resolveLegendaryResistance(curr:CampaignState,prompt:TacticalSavePrompt,tokenId:string,expected?:string){
  const plan=legendaryPreview(curr,prompt,tokenId);
  if(!plan||(expected!==undefined&&plan.stamp!==expected))return;
  const {activeMap,tok,rem,newDmg,bossChar,change,computeResolvedHp,here,encounter,condsToStrip,
    restoreTimer,liveEffect,priorTimers,effective:revisedDamage}=plan;
  const revised=encounter?{
      ...encounter,
      combatants: encounter.combatants.map((cb) =>
        cb.tokenId === tokenId
          ? {
              ...cb,
              hp: computeResolvedHp(cb.hp, cb.maxHp),
              effects: [...cb.effects.filter(ef => (!ef.conditionId || !condsToStrip.has(ef.conditionId)) &&
                !(restoreTimer && ef.id === liveEffect?.id)), ...priorTimers],
            }
          : cb
      ),
    }:undefined;
  const state: CampaignState = {
    ...curr,
    characters: bossChar ? curr.characters.map(c => c.id !== bossChar.id ? c : {
      ...c, hp: computeResolvedHp(c.hp, tok.maxHp), tempHp: Math.max(0, (c.tempHp || 0) + change.temp),
      activeConditionIds: c.activeConditionIds.filter(id => !condsToStrip.has(id))
    }) : curr.characters,
    maps: curr.maps.map((m) =>
      m.id !== activeMap?.id
        ? m
        : {
            ...m,
            tokens: m.tokens.map((t) => {
              if (t.id !== tokenId) return t;
              const nextConds =
                condsToStrip.size > 0
                  ? (t.activeConditionIds || []).filter((id) => !condsToStrip.has(id))
                  : t.activeConditionIds || [];
              return {
                ...t,
                hp: computeResolvedHp(t.hp, t.maxHp),
                activeConditionIds: nextConds,
                legendaryResistancesRemaining: Math.max(0, rem - 1),
              };
            }),
          }
    ),
    combat:here&&revised?revised:curr.combat,
    pausedMapCombats:!here&&revised?{...curr.pausedMapCombats,[activeMap.id]:revised}:curr.pausedMapCombats,
    activeBoss:
      here && curr.activeBoss && (curr.activeBoss.id === tokenId || curr.activeBoss.tokenId === tokenId)
        ? {
            ...curr.activeBoss,
            hp: computeResolvedHp(curr.activeBoss.hp, curr.activeBoss.maxHp),
          }
        : curr.activeBoss,
  };

  const nextPrompt: TacticalSavePrompt = {
    ...prompt,
    targets: prompt.targets.map((t) =>
      t.tokenId === tokenId
        ? { ...t, status: 'passed', legendarySuccess:true, damageToApply: newDmg, applied: true }
        : t
    ),
  };


  const history = (state.combatLog || []).map(row => {
    if (row.eventId !== prompt.id || row.eventTargetId !== tokenId || row.correctionOf || !row.vitality || row.category !== 'damage') return row;
    const v = row.vitality;
    return {...row, actualDamage: revisedDamage, detail: undefined,
      summary: 'sofreu ' + revisedDamage + ' de dano após Resistência Lendária',
      vitality: {...v, amount:newDmg, revision:v.revision + 1,
        hpApplied:v.hpApplied + computeResolvedHp(tok.hp, tok.maxHp) - tok.hp,
        tempApplied:v.tempApplied + Math.max(0,(bossChar?.tempHp || 0) + change.temp) - (bossChar?.tempHp || 0)}};
  });
  state.combatLog = [...history, { eventId: prompt.id, eventTargetId: tokenId, id: 'resistance-' + prompt.id + '-' + tokenId, timestamp: new Date().toISOString(),
    category: 'condition' as const,
    actorName: tok.name,
    actorKind: 'monster' as const,
    actorColor: tok.color || '#dc2626',
    summary: `usou ⚡ Resistência Lendária (${rem - 1} restante) e transformou a falha em SUCESSO automático!`,
  }].slice(-120);
  return { state, prompt: nextPrompt };
}
