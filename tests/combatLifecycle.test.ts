import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCombatInitiative } from '../src/shared/combatInitiative';
import { buildCombatMvpSummary } from '../src/shared/combatMvp';
import { campaignFixture, tokenFixture } from './fixtures';

test('initiative uses the opening attack map and keeps hidden tokens out of the ceremony', () => {
  const campaign = campaignFixture();
  campaign.activeMapId = campaign.maps[0].id;
  campaign.maps[0].tokens = [tokenFixture('other-map')];
  campaign.maps[1].tokens = [tokenFixture('opener'), tokenFixture('hidden', { isHidden: true })];
  const rolls = [0, 0.99];
  const initiative = buildCombatInitiative(campaign, { tokenId: 'opener', actionCost: 'Padrão' }, () => rolls.shift()!);
  assert.ok(initiative);
  assert.deepEqual(initiative.combatants.map(({ tokenId }) => tokenId), ['hidden', 'opener']);
  assert.deepEqual(initiative.ceremonyEntries.map(({ name }) => name), ['opener']);
  const opener = initiative.combatants[1];
  assert.equal(opener.actionsRemaining, 0);
  assert.equal(opener.pendingOpeningCost, 'Padrão');
});

test('an opening attacker who acts first has already spent the action without a deferred cost', () => {
  const campaign = campaignFixture();
  const map = campaign.maps.find((entry) => entry.id === campaign.activeMapId)!;
  map.tokens = [tokenFixture('opener')];
  const initiative = buildCombatInitiative(campaign, { tokenId: 'opener', actionCost: 'Bônus' }, () => 0.5);
  assert.ok(initiative);
  assert.equal(initiative.combatants[0].bonusActionsRemaining, 0);
  assert.equal(initiative.combatants[0].pendingOpeningCost, null);
  map.tokens = [];
  assert.equal(buildCombatInitiative(campaign, undefined), null);
});

test('the victory summary tallies defeats and chooses damage, healing and critical leaders', () => {
  const campaign = campaignFixture();
  const map = campaign.maps.find((entry) => entry.id === campaign.activeMapId)!;
  map.tokens = [tokenFixture('enemy', { hp: 0 }), tokenFixture('hero', { type: 'character', hp: 0 })];
  const initiative = buildCombatInitiative(campaign, undefined, () => 0.5);
  assert.ok(initiative);
  const summary = buildCombatMvpSummary({ ...campaign.combat, round: 3, combatants: initiative.combatants }, {
    a: { name: 'A', color: '#111', damage: 12, healing: 0, crits: 2 },
    b: { name: 'B', color: '#222', damage: 12, healing: 5, crits: 0 },
    c: { name: 'C', color: '#333', damage: 0, healing: 8, crits: 0 },
  });
  assert.equal(summary.rounds, 3);
  assert.equal(summary.enemiesDefeated, 1);
  assert.equal(summary.totalDamageDealt, 24);
  assert.equal(summary.totalHealingDone, 13);
  assert.deepEqual(summary.participants.map(({ name }) => name), ['B', 'A', 'C']);
  assert.equal(summary.topDamageDealer?.name, 'B');
  assert.equal(summary.topHealer?.name, 'C');
  assert.equal(summary.topCrits?.name, 'A');
});
