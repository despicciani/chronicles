import type { CampaignState, Character } from './types';

export function deathSaveCheck(campaign: CampaignState, hero: Character) {
  const combat = campaign.combat;
  const actor = combat.active ? combat.combatants.find(c => c.type === 'character' && c.referenceId === hero.id) : undefined;
  const saves = hero.deathSaves;
  const key = JSON.stringify([campaign.id, campaign.activeMapId, actor?.id, actor && combat.round,
    actor && combat.combatants[combat.currentTurnIndex]?.id, Boolean(actor?.deathSaveRolledThisTurn),
    hero.hp, saves?.successes || 0, saves?.failures || 0, Boolean(saves?.dead), Boolean(saves?.stabilized),
    saves?.assistedBy || '', Boolean(campaign.settings.stabilizeOnThirdSave)]);
  return { key, actor };
}
