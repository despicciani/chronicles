import assert from 'node:assert/strict';
import { test } from 'node:test';
import { syncCampaignDerivedCharacterStats } from '../src/shared/rulesEngine';
import { campaignFixture } from './fixtures';

function setup() {
  const camp = campaignFixture();
  const [hero] = camp.characters;
  const cls = camp.compendium.classes.find(c => c.id === hero.classId)!;
  const ultimate = { ...camp.compendium.abilities[0], id: 'suprema', name: 'Fúria da Lua', isUltimate: true };
  camp.compendium.abilities.push(ultimate);
  cls.levelFeatures = [{ level: 4, featureName: 'Despertar', description: '', abilityIds: [ultimate.id] }];
  hero.level = 3;
  return { camp, hero, cls, ultimate };
}

test('class techniques unlock at the threshold and across skipped levels, only for the eligible class', () => {
  for (const nextLevel of [4, 7]) {
    const { camp, ultimate } = setup();
    const before = syncCampaignDerivedCharacterStats(camp);
    assert.ok(!before.characters[0].knownAbilityIds.includes(ultimate.id));
    const after = syncCampaignDerivedCharacterStats({ ...before, characters: before.characters.map((c,i) =>
      i === 0 ? { ...c, level: nextLevel } : c) }, before);
    assert.ok(after.characters[0].knownAbilityIds.includes(ultimate.id));
    assert.ok(after.characters.slice(1).every(c => !c.knownAbilityIds.includes(ultimate.id)));
  }
});

test('an existing hero recovers a legacy uniquely named ultimate once and respects later manual removal', () => {
  const { camp, hero, cls, ultimate } = setup();
  hero.level = 8;
  cls.levelFeatures = [{ level: 4, featureName: '  FURIA DA LUA ', description: '' }];
  const recovered = syncCampaignDerivedCharacterStats(camp);
  const again = syncCampaignDerivedCharacterStats(recovered);
  assert.equal(again.characters[0].knownAbilityIds.filter(id => id === ultimate.id).length, 1);
  again.characters[0].knownAbilityIds = again.characters[0].knownAbilityIds.filter(id => id !== ultimate.id);
  assert.ok(!syncCampaignDerivedCharacterStats(again).characters[0].knownAbilityIds.includes(ultimate.id));
  camp.compendium.abilities.push({ ...ultimate, id: 'homonima' });
  assert.ok(!syncCampaignDerivedCharacterStats(camp).characters[0].knownAbilityIds.includes(ultimate.id));
  cls.levelFeatures[0].abilityIds = [ultimate.id];
  assert.ok(syncCampaignDerivedCharacterStats(camp).characters[0].knownAbilityIds.includes(ultimate.id));
});
