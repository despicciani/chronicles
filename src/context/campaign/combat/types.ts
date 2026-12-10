import type { MutableRefObject } from 'react';
import type { Socket } from 'socket.io-client';
import type { CampaignState, UserRole } from '../../../shared/types';
import type { CampaignContextValue } from '../types';

export interface CombatSession {
  campaignRef: MutableRefObject<CampaignState>;
  roleRef: MutableRefObject<UserRole>;
  socketRef: MutableRefObject<Socket | null>;
}

export type CombatActions = Pick<CampaignContextValue,
  | 'updateCampaign'
  | 'openManualRoll'
  | 'sendRoll'
  | 'pushCombatLog'
  | 'showTacticalAlert'
  | 'triggerSlashVfx'
  | 'applyDamage'
>;

export type FlyingTokenSnapshot = Map<string, {
  mapId: string;
  flying: boolean;
  elevation: number;
  hp: number;
}>;
