import type { AbilityDef, Character, ClassLevelFeature, Compendium } from './types';
import { searchText } from '../utils/searchText';

export function featureAbilityIds(feature: ClassLevelFeature, abilities: AbilityDef[]): string[] {
  if (Array.isArray(feature.abilityIds)) return feature.abilityIds;
  // Older class editors only stored the title. Recover a uniquely named ultimate.
  const name = searchText(feature.featureName || '');
  if (!name) return [];
  const matches = abilities.filter(a => searchText(a.name) === name);
  return matches.length === 1 && matches[0].isUltimate ? [matches[0].id] : [];
}

export function grantClassAbilities(hero: Character, compendium: Compendium): Character {
  const cls = compendium.classes?.find(c => c.id === hero.classId);
  if (!cls?.levelFeatures?.length) return hero;
  const seen = new Set(hero.classAbilityGrants);
  const additions = new Set<string>();
  for (const feature of cls.levelFeatures) {
    if (!(feature.level >= 1 && feature.level <= hero.level)) continue;
    for (const id of featureAbilityIds(feature, compendium.abilities)) {
      if (!seen.has(id) && compendium.abilities.some(a => a.id === id)) additions.add(id);
    }
  }
  if (!additions.size) return hero;
  return {
    ...hero,
    knownAbilityIds: [...new Set([...(hero.knownAbilityIds || []), ...additions])],
    // A GM can remove a granted ability later without every sync teaching it again.
    classAbilityGrants: [...seen, ...additions],
  };
}

export function techniquesLearnedOnLevelUp(before: Character, after: Character, compendium: Compendium) {
  if (before.id !== after.id || after.level <= before.level) return [];
  const known = new Set(before.knownAbilityIds);
  const grants = new Set(after.classAbilityGrants);
  return after.knownAbilityIds.flatMap(id => {
    if (known.has(id) || !grants.has(id)) return [];
    const ability = compendium.abilities.find(a => a.id === id);
    if (!ability) return [];
    const condition = compendium.conditions.find(c => c.id === ability.applyConditionId);
    const mechanics = [
      ability.damageFormula && [ability.damageFormula, ability.damageType].filter(Boolean).join(' · '),
      condition && ('Aplica ' + condition.name),
      ability.range, ability.duration,
    ].filter(Boolean).join(' · ');
    return [{ id, name: ability.name, description: ability.description?.trim() || mechanics || 'Sem descrição no compêndio.' }];
  });
}
