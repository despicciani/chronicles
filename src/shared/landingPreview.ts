import { checkJump } from './combatManeuvers';
import { teleportRange, validateTeleportDestination } from './rulesEngine';
import type { CampaignState, PendingAttackChoice, TacticalMap, MapToken } from './types';


type Point = {x:number; y:number};

export function previewLanding(campaign:CampaignState, map:TacticalMap, choice:Pick<PendingAttackChoice,'range'|'actionTitle'|'jumpMapId'|'teleportRequiresSight'|'teleportAoeOrigin'>,
  token:MapToken, point:Point, isGm:boolean) {
  const hero = token.type === 'character' ? campaign.characters.find(h => h.id === token.referenceId) : undefined;
  const unit = campaign.settings.gridSquareMeters || 1.5;
  const jumping = !!choice.jumpMapId;
  const jump = choice.jumpMapId && choice.jumpMapId === map.id
    ? checkJump(campaign, map.id, token.id, point.x, point.y, isGm) : undefined;
  const result = jumping ? jump?.landing : validateTeleportDestination({
    map, casterToken:token, casterChar:hero, targetX:point.x, targetY:point.y,
    maxRangeMeters:teleportRange(choice, unit), sqMeters:unit,
    requiresSight:choice.teleportRequiresSight !== false, isGm,
    compendiumConditions:campaign.compendium.conditions,
  });
  const size = Math.max(1, Math.round(token.size || 1));
  const from = {x:token.x + size/2, y:token.y + size/2};
  const to = {x:point.x + size/2, y:point.y + size/2};
  return {
    token, hero, from, to, size, point, jumping,
    valid:!!result?.valid, distance:result?.distanceMeters,
    reason: result?.valid ? undefined : jump?.error || result?.reason || 'Destino indisponível',
    origin: choice.teleportAoeOrigin === 'arrival' ? to : from,
  };
}

export type Landing = ReturnType<typeof previewLanding>;
