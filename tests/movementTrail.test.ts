import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extendMovementTrail, snapDragOffset, startMovementTrail, trimDiagonalCorner } from '../src/shared/movementTrail';
import { resolveDragTargetCell } from '../src/shared/rulesEngine';
import { tokenFixture } from './fixtures';

test('dragging near a diagonal moves both axes together in all four directions', () => {
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    assert.deepEqual(snapDragOffset(x * 0.59, y * 0.46), {x, y});
    assert.deepEqual(snapDragOffset(x * 1.48, y * 1.57), {x: 2*x, y: 2*y});
  }
  assert.deepEqual(snapDragOffset(0.58, 0.1), {x:1, y:0});
  assert.deepEqual(snapDragOffset(-0.15, 0.56), {x:0, y:1});
  assert.deepEqual(snapDragOffset(0.05, -0.06), {x:0, y:0});
});

test('a staggered pointer crossing spends one metre for a diagonal on a one-metre grid', () => {
  const trail = extendMovementTrail(startMovementTrail({x:0,y:0}), {x:1,y:0}, undefined, 1, 1, 1, () => true);
  const end = {x:1,y:1};
  assert.equal(trimDiagonalCorner(trail, end, 1, () => false), trail);
  const result = extendMovementTrail(trimDiagonalCorner(trail, end, 1, () => true), end, undefined, 1, 1, 1, () => true);
  assert.deepEqual(result.cells, [{x:0,y:0}, end]);
  assert.equal(result.meters, 1);
});

test('a flying token can move over a grounded token but cannot finish on another at its altitude', () => {
  const flyer = tokenFixture('flyer', {x:0,y:0,elevationMeters:3});
  const other = tokenFixture('other', {x:1,y:1});
  const map = {gridWidth:8, gridHeight:8, tokens:[flyer, other]};
  assert.deepEqual(resolveDragTargetCell(map, flyer, 1, 1), {x:1,y:1});
  other.elevationMeters = 3;
  assert.notDeepEqual(resolveDragTargetCell(map, flyer, 1, 1), {x:1,y:1});
});

test('a curved route and a return to origin spend each square already walked', () => {
  let trail = startMovementTrail({ x: 0, y: 0 });
  for (const destination of [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 0 }]) {
    trail = extendMovementTrail(trail, destination, undefined, 1.5, 1, 4.5, () => true);
  }
  assert.equal(trail.meters, 4.5);
  assert.equal(trail.cells.length, 4);
  assert.equal(extendMovementTrail(trail, { x: 1, y: 0 }, undefined, 1.5, 1, 4.5, () => true), trail);
});

test('a fast drag accounts for difficult ground under the whole footprint', () => {
  const start = startMovementTrail({ x: 0, y: 0 });
  const ground = extendMovementTrail(start, { x: 5, y: 0 }, { '2,1': 'difficult' }, 1.5, 2, 6, () => true);
  assert.deepEqual(ground.cells.at(-1), { x: 2, y: 0 });
  assert.equal(ground.difficultSquares, 2);
  assert.deepEqual(ground.difficultSteps, [false, true, true]);
  assert.equal(ground.meters, 6);
  const flight = extendMovementTrail(start, { x: 5, y: 0 }, undefined, 1.5, 2, 6, () => true);
  assert.deepEqual(flight.cells.at(-1), { x: 4, y: 0 });
  assert.equal(flight.difficultSquares, 0);
  assert.equal(flight.difficultSteps.some(Boolean), false);
});

test('a budget-limited drag stops on the last affordable unoccupied cell', () => {
  const trail = extendMovementTrail(startMovementTrail({ x: 0, y: 0 }), { x: 9, y: 0 },
    undefined, 2, 1, 6, cell => cell.x !== 3);
  assert.deepEqual(trail.cells.at(-1), { x: 2, y: 0 });
  assert.equal(trail.meters, 4);
});
