import type { ConditionDef, MapToken } from './types';

export function hasFlight(ids: string[], conditions: ConditionDef[]) {
  return ids.some(id => id === 'cond-voando' ||
    conditions.some(c => c.id === id && /voando|voar|voo|levit/i.test(c.name)));
}

export function expireTokenConditions(token: MapToken, ids: string[], conditions: ConditionDef[], active = token.activeConditionIds || []) {
  const remaining = active.filter(id => !ids.includes(id));
  const lands = (token.elevationMeters || 0) > 0 && hasFlight(active, conditions) && !hasFlight(remaining, conditions);
  return { ...token, activeConditionIds: remaining, ...(lands ? { elevationMeters: 0 } : {}) };
}
