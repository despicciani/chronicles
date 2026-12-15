import type {CampaignState} from './types';
import {resolveViewedMapId} from './rulesEngine';
import {combatOnMap} from './mapCombat';

export type Recovery =
  | {phase:'retrying'|'syncing'; since:number; attempt:number; joining?:boolean}
  | {phase:'back'; location:string; changes:string[]};

export function reportReturn(before: CampaignState, after: CampaignState, role:'player'|'gm', playerId:string): Recovery {
  const hero = role === 'player' ? after.characters.find(h => h.ownerPlayerId === playerId) : undefined;
  const old = before.characters.find(h => h.id === hero?.id && h.ownerPlayerId === playerId);
  const mapId = resolveViewedMapId(after, role, hero?.id);
  const map = after.maps.find(m => m.id === mapId);
  const combat = combatOnMap(after, mapId);
  const location = [map?.name, combat.active && 'Rodada ' + combat.round].filter(Boolean).join(' · ');
  const changes: string[] = [];
  if (hero && old) {
    for (const stat of ['hp','mp'] as const) {
      const difference = hero[stat] - old[stat];
      if (difference) changes.push((difference > 0 ? '+' : '−') + Math.abs(difference) + (stat === 'hp' ? ' PV' : ' mana'));
    }
  } else if (hero) changes.push(hero.name);
  else if (role === 'player' && before.characters.some(h => h.ownerPlayerId === playerId)) changes.push('Herói desvinculado');
  const prior = new Set(before.rollLog.map(r => r.id));
  const rolls = after.rollLog.filter(r => !prior.has(r.id)).length;
  if (rolls) changes.push(rolls === 1 ? '1 nova rolagem' : rolls + ' novas rolagens');
  return {phase:'back', location, changes};
}
