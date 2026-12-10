import assert from 'node:assert/strict';
import { test } from 'node:test';
import { removeMap, renameMap } from '../src/shared/mapManagement';
import { switchCombatMap } from '../src/shared/mapCombat';
import { campaignFixture, tokenFixture } from './fixtures';

test('renaming keeps the same map and rejects blank names', () => {
  const c = campaignFixture(), map = c.maps[1];
  assert.equal(renameMap(c, map.id, '   '), c);
  const next = renameMap(c, map.id, '  Cripta  ');
  assert.equal(next.maps[1].name, 'Cripta');
  assert.equal(next.maps[1].id, map.id);
  assert.equal(next.maps[1].tokens, map.tokens);
  assert.equal(next.activeMapId, c.activeMapId);
});

test('deleting the active map retains sheets, redirects viewers and unlinks passage destinations', () => {
  const c = campaignFixture(), [first, second] = c.maps, hero = c.characters[0];
  c.activeMapId = first.id;
  c.settings.playerVisibleMapId = first.id;
  hero.tokenMapId = first.id;
  second.tokens = [tokenFixture('duplicate', {type:'character', referenceId:hero.id})];
  second.gmMarkers = [{id:'exit',x:1,y:1,kind:'door',title:'Porta',revealed:true,targetMapId:first.id,targetMarkerId:'entrance'}];
  c.pausedMapCombats = { [second.id]: {...c.combat, active:true, round:5} };
  const next = switchCombatMap(c, removeMap(c,first.id));
  assert.equal(next.activeMapId,second.id);
  assert.equal(next.settings.playerVisibleMapId,second.id);
  assert.equal(next.characters[0].tokenMapId,second.id);
  assert.equal(next.characters[0].inventory,hero.inventory);
  assert.equal(next.maps[0].gmMarkers?.[0].targetMapId,undefined);
  assert.equal(next.maps[0].gmMarkers?.[0].targetMarkerId,undefined);
  assert.equal(next.combat.round,5);
  assert.equal(removeMap(next,first.id),next);
  const last = {...next,maps:[next.maps[0]]};
  assert.equal(removeMap(last,second.id),last);
});
