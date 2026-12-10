import { buildCombatInitiative } from '../src/shared/combatInitiative';
import { switchCombatMap } from '../src/shared/mapCombat';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { correctVitality } from '../src/shared/vitalityCorrection';
import { campaignFixture, tokenFixture } from './fixtures';
import type { CombatLogEntry } from '../src/shared/types';

function scenario(category: 'damage' | 'heal') {
  const state = campaignFixture();
  const target = tokenFixture('target', { hp: 3, referenceId: 'shared-definition' });
  state.maps[0].tokens = [target, { ...target, id: 'other' }];
  const event: CombatLogEntry = {
    id: 'event', timestamp: '', category, actorKind: 'monster', actorName: 'Alvo', summary: 'original',
    vitality: { tokenId: target.id, revision: 0, affinity: 'normal', hpBefore: 8, maxHpBefore: 10,
      tempBefore: 0, amount: 6, hpApplied: category === 'heal' ? 2 : -6, tempApplied: 0 },
  };
  state.combatLog = [event, { ...event, id: 'later', vitality: undefined }];
  return state;
}

test('corrects an old hit by difference, keeps subsequent entries and rejects a stale correction', () => {
  const state = scenario('damage');
  const next = correctVitality(state, 'event', 0, 4);
  assert.deepEqual(next.maps[0].tokens.map(t => t.hp), [5, 3]);
  assert.deepEqual(next.combat, state.combat);
  assert.equal(next.combatLog![1], state.combatLog![1]);
  assert.equal(next.combatLog![0].summary, 'original');
  assert.equal(next.combatLog![2].correctionOf, 'event');
  assert.throws(() => correctVitality(next, 'event', 0, 1));
  assert.equal(correctVitality(next, 'event', 1, 5).maps[0].tokens[0].hp, 4);
});

test('correcting overhealing charges only the healing originally received', () => {
  const state = scenario('heal');
  assert.equal(correctVitality(state, 'event', 0, 0).maps[0].tokens[0].hp, 1);
});

test('uses the original resistance and temporary HP before adjusting current resources', () => {
  const state = scenario('damage');
  const hero = state.characters[0];
  hero.hp = 3;
  hero.tempHp = 0;
  Object.assign(state.combatLog![0].vitality!, { characterId: hero.id, amount: 12,
    affinity: 'resistant', tempBefore: 4, hpApplied: -2, tempApplied: -4 });
  const next = correctVitality(state, 'event', 0, 6);
  assert.equal(next.characters[0].hp, 5);
  assert.equal(next.characters[0].tempHp, 1);
});

test('old monster damage corrections survive pausing and resuming its encounter', () => {
  const state = scenario('damage');
  const first = state.activeMapId;
  state.combat = {...state.combat, active:true, combatants:buildCombatInitiative(state, undefined)!.combatants};
  const away = switchCombatMap(state, {...state, activeMapId:state.maps.find(m=>m.id!==first)!.id});
  const corrected = correctVitality(away,'event',0,4);
  const resumed = switchCombatMap(corrected,{...corrected,activeMapId:first});
  assert.equal(resumed.combat.combatants.find(c=>c.tokenId==='target')?.hp,5);
  assert.equal(resumed.combat.combatants.find(c=>c.tokenId==='other')?.hp,3);
});

test('correcting an earlier hit respects a later death and clears death saves for a living hero who wakes', () => {
  for (const dead of [true,false]) {
    const state = scenario('damage');
    const hero = state.characters[0];
    Object.assign(hero,{hp:0,deathSaves:{successes:1,failures:dead?3:1,dead},activeConditionIds:['cond-inconsciente']});
    Object.assign(state.combatLog![0].vitality!,{ characterId:hero.id,hpBefore:8,amount:8,hpApplied:-8 });
    const next = correctVitality(state,'event',0,3);
    const result = next.characters[0];
    assert.equal(result.hp,dead?0:5);
    assert.equal(result.deathSaves.failures,dead?3:0);
    assert.equal(result.activeConditionIds.includes('cond-inconsciente'),dead);
    assert.equal(next.combatLog![1],state.combatLog![1]);
  }
});
