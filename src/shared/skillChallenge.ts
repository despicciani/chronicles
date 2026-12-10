import type { CampaignState, RollLogEntry, SkillChallenge, SkillChallengeCommand } from './types';

export function passesRequestedCheck(dc: number, total: number, d20?: number, challengeId?: string) {
  return challengeId ? total >= dc : d20 === 20 || (d20 !== 1 && total >= dc);
}

export function challengeScore(challenge: SkillChallenge) {
  const counted = challenge.attempts.filter(a => a.decision === 'accepted');
  const successes = counted.filter(a => a.total >= challenge.dc).length;
  return { successes, failures: counted.length - successes };
}

function replace(state: CampaignState, next: SkillChallenge): CampaignState {
  return { ...state, skillChallenges: state.skillChallenges?.map(c => c.id === next.id ? next : c) };
}

export function applyChallengeCommand(state: CampaignState, cmd: SkillChallengeCommand): CampaignState {
  const challenges = state.skillChallenges || [];
  if (cmd.action === 'start') {
    if (challenges.some(c => c.id === cmd.id)) return state;
    if (challenges.some(c => c.status === 'active')) throw Error('Já existe um desafio em andamento.');
    const title = cmd.title?.trim();
    if (!cmd.id || !title || title.length > 100 || [cmd.dc, cmd.successGoal, cmd.failureLimit].some(
      n => !Number.isInteger(n) || n < 1 || n > 99
    )) throw Error('Informe um título e valores inteiros de 1 a 99.');
    const next: SkillChallenge = { id: cmd.id, title, dc: cmd.dc, successGoal: cmd.successGoal,
      failureLimit: cmd.failureLimit, attempts: [], status: 'active' };
    return { ...state, skillChallenges: [next, ...challenges] };
  }
  const current = challenges.find(c => c.id === cmd.id);
  if (!current || current.status !== 'active') return state;
  if (cmd.action === 'close') return replace(state, { ...current, status: 'closed' });
  if (cmd.action !== 'accept' && cmd.action !== 'ignore') return state;
  if (!current.attempts.some(a => a.rollId === cmd.rollId && a.decision === 'pending')) return state;
  const next: SkillChallenge = { ...current, attempts: current.attempts.map(a =>
    a.rollId === cmd.rollId ? { ...a, decision: cmd.action === 'accept' ? 'accepted' : 'ignored' } : a) };
  const { successes, failures } = challengeScore(next);
  if (successes >= next.successGoal) next.status = 'won';
  else if (failures >= next.failureLimit) next.status = 'lost';
  return replace(state, next);
}

export function recordChallengeRoll(state: CampaignState, roll: Pick<RollLogEntry, 'id' | 'total' | 'challengeRoll' | 'isSecret'>): CampaignState {
  const link = roll.challengeRoll;
  if (!link || roll.isSecret || !Number.isFinite(roll.total)) return state;
  const current = state.skillChallenges?.find(c => c.id === link.challengeId && c.status === 'active');
  if (!current || current.attempts.some(a => a.rollId === roll.id)) return state;
  const hero = state.characters.find(c => c.id === link.characterId);
  const skill = state.compendium.skills.find(s => s.id === link.skillId) || state.compendium.attributes.find(a => a.id === link.skillId);
  if (!hero || !skill) return state;
  return replace(state, { ...current, attempts: [...current.attempts, { rollId: roll.id,
    hero: hero.name, skill: skill.name, total: roll.total, decision: 'pending' }] });
}
