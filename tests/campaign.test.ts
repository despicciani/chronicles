import { applyCharacterRestToState, syncCampaignDerivedCharacterStats } from '../src/shared/rulesEngine';
import { switchCombatMap } from '../src/shared/mapCombat';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkAbilityUsesRemaining,
  checkCharacterResource,
  decrementAbilityUse,
  deductCharacterResource,
  deductChargedInventoryItem,
} from '../src/shared/abilityResources';
import { reconcileCampaignSnapshot } from '../src/shared/campaignSync';
import { addLateCombatants } from '../src/shared/lateCombatants';
import { changeFocus, focusChanges } from '../src/shared/focusChanges';
import { removeTrackedEffectsFromState } from '../src/shared/trackedEffects';
import { campaignFixture, tokenFixture } from './fixtures';

test('a remote snapshot keeps an ongoing local drag and accepts updates to other tokens', () => {
  const current = campaignFixture();
  current.maps[0].tokens = [tokenFixture('mine', { x: 8 }), tokenFixture('other')];
  const remote = structuredClone(current);
  remote.maps[0].tokens[0].x = 1;
  remote.maps[0].tokens[0].hp = 4;
  remote.maps[0].tokens[1].x = 9;
  const next = reconcileCampaignSnapshot(remote, current, new Set(['mine']));
  assert.equal(next.maps[0].tokens[0].x, 8);
  assert.equal(next.maps[0].tokens[0].hp, 4);
  assert.equal(next.maps[0].tokens[1].x, 9);
  assert.equal(remote.maps[0].tokens[0].x, 1);
});

test('changing campaigns does not carry over local rolls or token coordinates', () => {
  const current = campaignFixture();
  current.maps[0].tokens = [tokenFixture('mine', { x: 8 })];
  current.rollLog = [{ id: 'local' } as CampaignRoll];
  const remote = structuredClone(current);
  remote.id = 'another-campaign';
  remote.rollLog = [{ id: 'remote' } as CampaignRoll];
  remote.maps[0].tokens[0].x = 1;
  const next = reconcileCampaignSnapshot(remote, current, new Set(['mine']));
  assert.equal(next.maps[0].tokens[0].x, 1);
  assert.deepEqual(next.rollLog.map((roll) => roll.id), ['remote']);
});

type CampaignRoll = ReturnType<typeof campaignFixture>['rollLog'][number];
test('recent local rolls survive a same-campaign update, while an explicit clear stays cleared', () => {
  const current = campaignFixture();
  current.rollLog = [{ id: 'local' } as CampaignRoll, { id: 'shared' } as CampaignRoll];
  const remote = structuredClone(current);
  remote.rollLog = [{ id: 'shared', total: 20 } as CampaignRoll];
  const confirmed = reconcileCampaignSnapshot(remote, current, new Set());
  assert.deepEqual(confirmed.rollLog.map(r => r.id), ['shared']);
  const next = reconcileCampaignSnapshot(remote, current, new Set(), new Set(['local']));
  assert.deepEqual(next.rollLog.map((roll) => roll.id), ['local', 'shared']);
  assert.equal(next.rollLog[1].total, 20);
  remote.rollLog = [];
  assert.deepEqual(reconcileCampaignSnapshot(remote, current, new Set()).rollLog, []);
});

test('tokens added during combat roll initiative once and preserve the active combatant', () => {
  const prev = campaignFixture();
  prev.maps[0].tokens = [];
  prev.combat = {
    active: true, round: 2, currentTurnIndex: 0,
    combatants: [{ id: 'active', initiative: 5, d20Roll: 5, initBonus: 0 } as typeof prev.combat.combatants[number]],
  };
  const updated = structuredClone(prev);
  updated.maps[0].tokens.push(tokenFixture('new', { isHidden: true }));
  const { next, announcements } = addLateCombatants(prev, updated, () => 0.95);
  assert.equal(next.combat.combatants.length, 2);
  assert.equal(next.combat.combatants[next.combat.currentTurnIndex].id, 'active');
  assert.equal(announcements[0].d20, 20);
  assert.equal(announcements[0].isHidden, true);
  assert.equal(updated.combat.combatants.length, 1);
  assert.equal(addLateCombatants(next, next).announcements.length, 0);
});

test('spawning a token outside combat does not roll initiative', () => {
  const prev = campaignFixture();
  const updated = structuredClone(prev);
  updated.maps[0].tokens.push(tokenFixture('new'));
  const result = addLateCombatants(prev, updated, () => { throw Error('Should not roll'); });
  assert.equal(result.next, updated);
  assert.deepEqual(result.announcements, []);
});

test('ability costs preserve HP survival, mana and custom-resource behavior without mutating the hero', () => {
  const campaign = campaignFixture();
  const hero = { ...campaign.characters[0], hp: 4, mp: 3 };
  campaign.compendium.customResources = [{ id: 'ki', name: 'Ki', shortName: 'Ki', color: '#fff', baseMax: 5, perLevel: 0, resetOn: 'short' }];
  assert.equal(checkCharacterResource(hero, 4, 'hp', campaign).ok, false);
  assert.equal(checkCharacterResource(hero, 4, 'mp', campaign).ok, false);
  assert.equal(checkCharacterResource(hero, 3, 'ki', campaign).ok, true);
  assert.equal(checkCharacterResource(hero, 3, 'deleted', campaign).ok, false);
  assert.equal(deductCharacterResource(hero, 4, 'hp', []).hp, 1);
  assert.equal(deductCharacterResource(hero, 2, 'mp', []).mp, 1);
  assert.equal(deductCharacterResource(hero, 3, 'ki', campaign.compendium.customResources).customResourceValues?.ki.current, 2);
  assert.equal(hero.hp, 4);
  assert.equal(hero.customResourceValues?.ki, undefined);
});

test('limited abilities and stacked consumables retain their recharge semantics', () => {
  const campaign = campaignFixture();
  const hero = { ...campaign.characters[0], abilityUsesRemaining: { power: 1 } };
  const ability = { id: 'power', name: 'Power', maxUsesPerRest: 2 };
  assert.equal(checkAbilityUsesRemaining(hero, ability).ok, true);
  const remaining = decrementAbilityUse(hero, ability);
  assert.equal(remaining.power, 0);
  assert.equal(checkAbilityUsesRemaining({ ...hero, abilityUsesRemaining: remaining }, ability).ok, false);
  hero.inventory = [{ id: 'stack', itemId: 'potion', quantity: 2, equipped: false, chargesRemaining: 1 }];
  const item = { id: 'potion', maxCharges: 3, rechargeType: 'consumable' } as typeof campaign.compendium.items[number];
  const overfilled = { ...hero, inventory: [{ ...hero.inventory[0], chargesRemaining: 9 }] };
  assert.equal(deductChargedInventoryItem(overfilled, 'stack', [item])[0].chargesRemaining, 2);
  const inventory = deductChargedInventoryItem(hero, 'stack', [item]);
  assert.equal(inventory[0].quantity, 1);
  assert.equal(inventory[0].chargesRemaining, 3);
  assert.equal(hero.inventory[0].quantity, 2);
  assert.deepEqual(deductChargedInventoryItem({ ...hero, inventory: [{ ...hero.inventory[0], quantity: 1 }] }, 'stack', [item]), []);
});

test('ending a tracked effect removes it from character, token and initiative together', () => {
  const campaign = campaignFixture();
  const caster = campaign.characters[0];
  const effect = { abilityKey: 'spell', conditionId: 'cond-test', targetCharacterIds: [caster.id], targetTokenIds: ['target'], targetNames: ['Target'] } as NonNullable<typeof caster.activeTrackedEffects>[number];
  caster.activeConditionIds = ['cond-test', 'keep'];
  caster.activeTrackedEffects = [effect];
  campaign.maps[0].tokens = [tokenFixture('target', { activeConditionIds: ['cond-test', 'keep'] })];
  campaign.combat.active = true;
  campaign.combat.combatants = [{ tokenId: 'target', referenceId: caster.id, effects: [{ id: 'effect', conditionId: 'cond-test' }, { id: 'keep' }] } as typeof campaign.combat.combatants[number]];
  const next = removeTrackedEffectsFromState(campaign, caster.id, [effect]);
  assert.deepEqual(next.characters[0].activeConditionIds, ['keep']);
  assert.deepEqual(next.characters[0].activeTrackedEffects, []);
  assert.deepEqual(next.maps[0].tokens[0].activeConditionIds, ['keep']);
  assert.equal(next.combat.combatants[0].effects.length, 1);
  assert.equal(caster.activeTrackedEffects.length, 1);
});

test('a reinforcement joins the parked encounter exactly once and preserves its acting token', () => {
  const state = campaignFixture();
  const parkedMap = state.maps[1];
  const active = tokenFixture('guard');
  parkedMap.tokens = [active];
  state.pausedMapCombats = { [parkedMap.id]: { active:true, round:2, currentTurnIndex:0,
    combatants:[{id:'guard', tokenId:active.id, initiative:3} as typeof state.combat.combatants[number]] } };
  const updated = structuredClone(state);
  updated.maps[1].tokens.push(tokenFixture('arrival'));
  const parked = addLateCombatants(state, updated, () => .95).next;
  const resumed = switchCombatMap(parked, {...parked,activeMapId:parkedMap.id});
  assert.deepEqual(resumed.combat.combatants.map(c => c.tokenId), ['arrival','guard']);
  assert.equal(resumed.combat.combatants[resumed.combat.currentTurnIndex].tokenId,'guard');
});

test('ending one of two blessings preserves the other caster, including on long rest', () => {
  const state = campaignFixture();
  const [first,second,target] = state.characters;
  const effect = {abilityKey:'bênção', conditionId:'cond-abencoado', targetCharacterIds:[target.id],
    targetTokenIds:[], targetNames:[target.name], isConcentration:true, abilityName:'Bênção',singleTargetOnly:false};
  for (const caster of [first,second]) {
    caster.concentratingSpell = effect.abilityName;
    caster.activeTrackedEffects = [effect];
  }
  target.activeConditionIds = [effect.conditionId];
  assert.equal(focusChanges(state,first,null)[0].kept,true);
  const changed=changeFocus(state,first.id,'Voo');
  assert.equal(changed.characters[0].concentratingSpell,'Voo');
  assert.deepEqual(changed.characters[0].activeTrackedEffects,[]);
  assert.equal(focusChanges(changed,changed.characters[1],null)[0].kept,false);
  assert.ok(!changeFocus(changed,second.id,'Voo').characters[2].activeConditionIds.includes(effect.conditionId));
  for (const next of [removeTrackedEffectsFromState(state,first.id,[effect]),applyCharacterRestToState(state,first.id,'long')!.nextState]) {
    const synced = syncCampaignDerivedCharacterStats(next,state);
    assert.equal(synced.characters[1].concentratingSpell,effect.abilityName);
    assert.ok(synced.characters[2].activeConditionIds.includes(effect.conditionId));
    assert.ok(!removeTrackedEffectsFromState(synced,second.id,[effect]).characters[2].activeConditionIds.includes(effect.conditionId));
  }
});
