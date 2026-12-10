import { createStarterCampaign } from '../src/shared/starterSeed';
import type { CampaignState, MapToken } from '../src/shared/types';

export function campaignFixture(): CampaignState {
  const campaign = createStarterCampaign();
  campaign.rollLog = [];
  return campaign;
}

export function tokenFixture(id: string, overrides: Partial<MapToken> = {}): MapToken {
  return {
    id, name: id, type: 'monster', x: 2, y: 2, size: 1,
    hp: 10, maxHp: 10, defense: 12, activeConditionIds: [], isHidden: false,
    color: '#ffffff', ...overrides,
  };
}
