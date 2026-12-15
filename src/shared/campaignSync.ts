import { syncCampaignDerivedCharacterStats } from './rulesEngine';
import type { CampaignState } from './types';

/** Reconciles a server snapshot with rolls and token drags still in progress locally. */
export function reconcileCampaignSnapshot(
  next: CampaignState,
  current: CampaignState,
  draggedTokenIds: ReadonlySet<string>,
  pendingRollIds: ReadonlySet<string> = new Set()
): CampaignState {
  let synced = syncCampaignDerivedCharacterStats(next);
  // Only keep unacknowledged rolls. Missing confirmed entries may have expired or become private.
  const curLocalRolls = current?.rollLog || [];
  if (
    synced.id === current?.id &&
    synced.rollLog.length > 0 &&
    pendingRollIds.size > 0
  ) {
    const syncedIds = new Set(synced.rollLog.map((r) => r.id));
    const missingLocal = curLocalRolls.filter((r) => pendingRollIds.has(r.id) && !syncedIds.has(r.id));
    if (missingLocal.length > 0) {
      synced = {
        ...synced,
        rollLog: [...missingLocal, ...synced.rollLog].slice(0, 120),
      };
    }
  }
  // Preserve coordinates of any tokens we are actively dragging locally so simultaneous edits never snap our token back
  if (draggedTokenIds.size > 0 && synced.id === current?.id) {
    const curLocal = current;
    const localMapById = new Map(curLocal.maps.map((m) => [m.id, m]));
    const preserved: CampaignState = {
      ...synced,
      maps: synced.maps.map((m) => {
        const lm = localMapById.get(m.id);
        if (!lm) return m;
        const localTokById = new Map(lm.tokens.map((t) => [t.id, t]));
        let patched = false;
        const nextTokens = m.tokens.map((t) => {
          if (!draggedTokenIds.has(t.id)) return t;
          const lt = localTokById.get(t.id);
          if (!lt || (lt.x === t.x && lt.y === t.y)) return t;
          patched = true;
          return { ...t, x: lt.x, y: lt.y };
        });
        return patched ? { ...m, tokens: nextTokens } : m;
      }),
    };
    return preserved;
  }
  return synced;
}
