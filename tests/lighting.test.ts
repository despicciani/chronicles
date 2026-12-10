import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeDarknessLitCells,
  resolveTokenLightForViewer,
  revealFogCellsAroundToken,
} from '../src/shared/mapLighting';
import type { WallCellShape } from '../src/shared/types';
import { rotateWallShape } from '../src/shared/wallGeometry';
import { campaignFixture, tokenFixture } from './fixtures';

test('darkvision remains personal while torchlight is shared with the party', () => {
  const campaign = campaignFixture();
  const token = tokenFixture('hero', {
    type: 'character', referenceId: campaign.characters[0].id, lightSource: 'darkvision',
  });
  assert.equal(resolveTokenLightForViewer(token, campaign, 'player', token.referenceId).personalRadiusM, 18);
  assert.equal(resolveTokenLightForViewer(token, campaign, 'player', 'someone-else').personalRadiusM, 0);
  assert.equal(resolveTokenLightForViewer(token, campaign, 'gm').personalRadiusM, 18);
  token.lightSource = 'torch';
  assert.equal(resolveTokenLightForViewer(token, campaign, 'player', 'someone-else').sharedRadiusM, 6);
});

test('a hidden token or a personal light does not reveal shared fog', () => {
  const campaign = campaignFixture();
  const map = { ...campaign.maps[0], fogEnabled: true, revealedCells: ['0,0'] };
  const token = tokenFixture('torch', { lightSource: 'torch', isHidden: true });
  assert.equal(revealFogCellsAroundToken(map, token, 1.5), map.revealedCells);
  assert.equal(revealFogCellsAroundToken(map, { ...token, isHidden: false, lightSource: 'darkvision' }, 1.5), map.revealedCells);
});

test('walls block shared fog revelation and heavy rain reduces torch reach', () => {
  const campaign = campaignFixture();
  const map = { ...campaign.maps[0], gridWidth: 10, gridHeight: 10, fogEnabled: true, revealedCells: [] as string[], terrainCells: {} as Record<string, 'wall'>, gmMarkers: [] };
  for (let y = 0; y < 10; y++) map.terrainCells[`4,${y}`] = 'wall';
  const token = tokenFixture('torch', { lightSource: 'torch' });
  const revealed = revealFogCellsAroundToken(map, token, 1.5);
  assert.ok(revealed.includes('3,2'));
  assert.ok(!revealed.includes('5,2'));
  const clear = { ...map, terrainCells: {} };
  const normal = revealFogCellsAroundToken(clear, token, 1.5);
  const rain = revealFogCellsAroundToken({ ...clear, weather: 'rain', weatherEffectsEnabled: true }, token, 1.5);
  assert.ok(rain.length < normal.length);
});

test('static light behind unexplored fog does not reveal the map for players', () => {
  const campaign = campaignFixture();
  const map: typeof campaign.maps[number] = {
    ...campaign.maps[0], tokens: [], fogEnabled: true, revealedCells: [],
    gmMarkers: [{ id: 'light', title: 'Torch', revealed: true, kind: 'light', x: 3, y: 3, lightRadiusMeters: 6 }],
  };
  assert.equal(computeDarknessLitCells(map, 1.5, campaign, 'player').size, 0);
  assert.ok(computeDarknessLitCells(map, 1.5, campaign, 'gm').size > 0);
});

test('rotating wall shapes four times returns to the original geometry', () => {
  const shapes: WallCellShape[] = ['full', 'half-top', 'half-left', 'edge-top', 'bar-h', 'diag-tl', 'pillar'];
  for (const shape of shapes) {
    assert.equal(rotateWallShape(rotateWallShape(rotateWallShape(rotateWallShape(shape)))), shape);
  }
});
