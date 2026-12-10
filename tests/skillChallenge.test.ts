import assert from 'node:assert/strict';
import { test } from 'node:test';
import { campaignFixture } from './fixtures';
import { applyChallengeCommand, challengeScore, recordChallengeRoll } from '../src/shared/skillChallenge';
import type { RollLogEntry } from '../src/shared/types';

for (const won of [true, false]) test('group challenge reaches ' + (won ? 'success' : 'failure') + ' only on GM approval', () => {
  const start = { kind: 'challenge', action: 'start', id: 'bridge', title: 'Ponte', dc: 14,
    successGoal: 1, failureLimit: 1 } as const;
  let state = applyChallengeCommand(campaignFixture(), start);
  assert.throws(() => applyChallengeCommand(state, { ...start, id: 'other' }));
  const hero = state.characters[0];
  const skill = state.compendium.skills.find(s => !s.isSavingThrow)!;
  const roll: RollLogEntry = { id: 'roll', timestamp: '', rollerName: hero.name, rollerColor: '', rollerRole: 'player',
    title: skill.name, formula: '1d20', individualRolls: [], total: won ? 14 : 13, details: '', isSecret: false,
    challengeRoll: { characterId: hero.id, challengeId: start.id, skillId: skill.id } };
  assert.equal(recordChallengeRoll(state, { ...roll, isSecret: true }), state);
  state = recordChallengeRoll(state, roll);
  assert.equal(recordChallengeRoll(state, roll), state);
  state = recordChallengeRoll(state, { ...roll, id: 'other' });
  state = applyChallengeCommand(state, { ...start, action: 'ignore', rollId: 'other' });
  assert.deepEqual(challengeScore(state.skillChallenges![0]), { successes: 0, failures: 0 });
  const accept = { ...start, action: 'accept', rollId: 'roll' } as const;
  state = applyChallengeCommand(state, accept);
  assert.equal(state.skillChallenges![0].status, won ? 'won' : 'lost');
  assert.equal(applyChallengeCommand(state, accept), state);
  assert.equal(recordChallengeRoll(state, { ...roll, id: 'late' }), state);
  const restarted = applyChallengeCommand(state, { ...start, id: 'other' });
  assert.equal(restarted.skillChallenges?.length, 2);
  assert.equal(recordChallengeRoll(restarted, roll), restarted);
});
