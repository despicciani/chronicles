import type {CampaignState,CounterspellPrompt,CounterspellReactorEntry} from './types';
import {checkAbilityUsesRemaining,checkCharacterResource} from './abilityResources';
import {evaluateLineOfSightAndCover,getToken3DDistance,isTokenIncapacitated} from './rulesEngine';

export function grantsCounterspell(ability: { id: string; name: string; counterspellReaction?: boolean }) {
  return ability.counterspellReaction ?? (ability.id === 'dnd-mag-contramagica' || ability.id === 'counterspell' || /contram[aá]gica|counterspell/i.test(ability.name));
}

// A reaction can remain open while the GM edits the sheet or moves either miniature.
export function counterspellBlock(c:CampaignState,p:CounterspellPrompt,r:CounterspellReactorEntry){
  const hero=c.characters.find(h=>h.id===r.characterId);
  const map=c.maps.find(m=>m.tokens.some(t=>t.id===p.casterTokenId));
  const caster=map?.tokens.find(t=>t.id===p.casterTokenId);
  const token=map?.tokens.find(t=>t.id===r.tokenId && t.type==='character' && t.referenceId===r.characterId);
  if(!hero||!map||!token||!caster)return 'Fora do mapa da magia';
  if(hero.hp<=0||isTokenIncapacitated(token,hero,c.compendium.conditions))return 'Sem condições de reagir';
  if(map.id===c.activeMapId&&c.combat.active&&c.combat.combatants.some(t=>t.tokenId===r.tokenId&&t.reactionAvailable===false))return 'Reação já usada';
  const ability=hero.customAbilities.find(a=>a.id===r.abilityId)||
    c.compendium.abilities.find(a=>a.id===r.abilityId&&hero.knownAbilityIds.includes(a.id));
  if(!ability||!grantsCounterspell(ability))return 'Técnica indisponível';
  if(!checkAbilityUsesRemaining(hero,ability).ok)return 'Sem usos restantes';
  const resource=checkCharacterResource(hero,r.mpCost,r.costResourceId,c);
  if(!resource.ok)return resource.error;
  if(getToken3DDistance(token,caster,c.settings.gridSquareMeters||1.5).meters3D>18.05)return 'Fora de alcance · 18 m';
  if(evaluateLineOfSightAndCover(map,token,caster,false).blockedByWall)return 'Sem linha de visão';
}
