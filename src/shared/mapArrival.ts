import type { CampaignState, MapToken, TacticalMap } from './types';
import { findNearestFreeGridCell } from './rulesEngine';
import { revealFogCellsAroundToken } from './mapLighting';

export function prepareMapArrival(dstMap: TacticalMap, movingTokens: MapToken[], campaign: CampaignState, dstAnchor?: {x:number; y:number}) {
  const nextDstTokens = [...dstMap.tokens];
  const relocatedTokens: MapToken[] = [];
  for (const [idx, tok] of movingTokens.entries()) {
    const alreadyIdx = nextDstTokens.findIndex(
      (existing) =>
        existing.id === tok.id ||
        (tok.type === 'character' &&
          tok.referenceId &&
          existing.type === 'character' &&
          existing.referenceId === tok.referenceId)
    );
    const anchorX = dstAnchor ? dstAnchor.x : Math.min(dstMap.gridWidth - 1, 2 + idx);
    const anchorY = dstAnchor ? dstAnchor.y : Math.min(dstMap.gridHeight - 1, 2);
    const spawnPos = findNearestFreeGridCell(
      { ...dstMap, tokens: nextDstTokens },
      anchorX,
      anchorY,
      tok.size,
      nextDstTokens[alreadyIdx]?.id
    );
    if (!spawnPos) return null;
    const relocated: MapToken = { ...tok, x: spawnPos.x, y: spawnPos.y };
    relocatedTokens.push(relocated);
    if (alreadyIdx >= 0) {
      nextDstTokens[alreadyIdx] = relocated;
    } else {
      nextDstTokens.push(relocated);
    }
  }

  const nextDstRevealed = relocatedTokens.reduce((revealedCells, token) =>
    revealFogCellsAroundToken({ ...dstMap, revealedCells }, token, campaign.settings.gridSquareMeters || 1.5, campaign),
    dstMap.revealedCells);

  return { tokens: nextDstTokens, revealedCells: nextDstRevealed };
}
