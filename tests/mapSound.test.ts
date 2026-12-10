import assert from 'node:assert/strict';
import { test } from 'node:test';
import { audibleMapSources } from '../src/shared/mapSound';
import { campaignFixture, tokenFixture } from './fixtures';

test('sound follows the hero in meters, with stereo direction and door occlusion', () => {
  const map = campaignFixture().maps[0];
  map.mode = 'tactical';
  map.terrainCells = { '2,0': 'wall' };
  map.wallMeta = {};
  map.soundSources = [{ id: 'well', preset: 'chains', x: 4, y: 0, volume: 1, radiusMeters: 12, enabled: true }];
  map.gmMarkers = [{ kind: 'door', id: 'door', title: '', x: 2, y: 0, revealed: true, doorState: 'closed' }];
  const hero = tokenFixture('hero', { x: 0, y: 0 });
  const [closed] = audibleMapSources(map, hero, 1.5);
  assert.ok(closed.muffled && closed.pan > 0);
  map.gmMarkers[0].doorState = 'open';
  const [open] = audibleMapSources(map, hero, 1.5);
  assert.equal(open.gain, 0.5);
  assert.ok(!open.muffled && open.gain > closed.gain);
  assert.ok(audibleMapSources(map, { ...hero, x: 5 }, 1.5)[0].pan < 0);
  assert.equal(audibleMapSources(map, { ...hero, elevationMeters: 15 }, 1.5).length, 0);
  assert.equal(audibleMapSources(map, undefined, 1.5).length, 0);
  map.soundSources[0].enabled = false;
  assert.equal(audibleMapSources(map, hero, 1.5).length, 0);
});
