import {tokenCenter,type SceneEffect} from './sceneEffects';
import type { CampaignState, Character } from './types';
import { normalizeAbilityKey, removeTrackedEffectsFromState } from './trackedEffects';

export function focusEffects(c:CampaignState,hero:Character,kind:'held'|'broken',id:string,tokenId?:string){
  const ids=new Set(hero.activeTrackedEffects?.filter(e=>e.isConcentration).flatMap(e=>e.targetTokenIds));
  const effects:SceneEffect[]=[];
  for(const map of c.maps){
    const caster=map.tokens.find(t=>t.type==='character'&&t.referenceId===hero.id&&(!tokenId||t.id===tokenId));
    if(caster)effects.push({kind,id:id+'-'+map.id,mapId:map.id,origin:tokenCenter(caster),
      color:hero.playerColor||'#e8c266',targets:map.tokens.filter(t=>ids.has(t.id)&&t.id!==caster.id).map(tokenCenter)});
  }
  return effects;
}

export function changeFocus(state:CampaignState, id:string, spell:string|null) {
  const hero = state.characters.find(c=>c.id===id);
  if (!hero || (spell && hero.concentratingSpell === spell)) return state;
  const old = (hero.activeTrackedEffects || []).filter(e=>e.isConcentration &&
    (!spell || e.abilityKey !== normalizeAbilityKey(spell)));
  const base = removeTrackedEffectsFromState(state,id,old);
  const sync = (combat:CampaignState['combat']) => ({
    ...combat, combatants:combat.combatants.map(cb=>cb.type==='character' && cb.referenceId===id
      ? {...cb,concentratingSpell:spell} : cb)
  });
  return {
    ...base,
    characters:base.characters.map(c=>c.id===id ? {...c,concentratingSpell:spell} : c),
    combat:sync(base.combat),
    pausedMapCombats:base.pausedMapCombats && Object.fromEntries(
      Object.entries(base.pausedMapCombats).map(([key,combat])=>[key,sync(combat)]))
  };
}

// Compare the actual cleanup result, including conditions sustained by a second caster.
export function focusChanges(state:CampaignState, hero:Character, next:string|null, gm=false) {
  const after=changeFocus(state,hero.id,next);
  const rows=new Map<string,{name:string;condition:string;kept:boolean}>();
  const tokens=state.maps.flatMap(m=>m.tokens);
  const updated=after.maps.flatMap(m=>m.tokens);
  for(const effect of hero.activeTrackedEffects || []) {
    const id=effect.conditionId;
    if(!effect.isConcentration || !id) continue;
    const condition=state.compendium.conditions.find(c=>c.id===id)?.name || effect.abilityName;
    const targets=new Set(effect.targetCharacterIds);
    for(const tid of effect.targetTokenIds) {
      const token=tokens.find(t=>t.id===tid);
      if(!token) continue;
      if(token.type==='character' && token.referenceId) targets.add(token.referenceId);
      else if(token.activeConditionIds?.includes(id)) {
        rows.set('t:'+tid+':'+id,{name:gm?token.name:'Criatura',condition,
          kept:!!updated.find(t=>t.id===tid)?.activeConditionIds?.includes(id)});
      }
    }
    for(const cid of targets) {
      const c=state.characters.find(h=>h.id===cid);
      if(!c?.activeConditionIds.includes(id)) continue;
      rows.set('c:'+cid+':'+id,{name:c.name,condition,
        kept:!!after.characters.find(h=>h.id===cid)?.activeConditionIds.includes(id)});
    }
  }
  return [...rows.values()];
}
