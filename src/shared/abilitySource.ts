import type {CampaignState,Character,PendingAttackChoice} from './types';
import {normalizeAbilityKey} from './trackedEffects';

type Source=Pick<PendingAttackChoice,'actionTitle'|'sourceAbilityId'|'isWeaponAttack'|'chargedInventoryEntryId'>;

// Only legacy choices without an ID may resolve by title. An item always grants a compendium ability.
export function abilitySource(c:CampaignState,hero:Character|undefined,choice:Source){
  const matches=(a:{id:string;name:string})=>choice.sourceAbilityId
    ? a.id===choice.sourceAbilityId
    : normalizeAbilityKey(a.name)===normalizeAbilityKey(choice.actionTitle);
  const personal=choice.isWeaponAttack||choice.chargedInventoryEntryId?undefined:hero?.customAbilities?.find(matches);
  const definition=choice.isWeaponAttack||personal?undefined:c.compendium.abilities.find(matches);
  return {personal,definition,ability:personal??definition};
}
