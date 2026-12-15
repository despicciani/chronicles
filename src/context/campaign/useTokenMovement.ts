import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { useCallback, useEffect, useRef } from 'react';
import type { Socket } from 'socket.io-client';
import type { CampaignState } from '../../shared/types';

interface TokenMovementDependencies {
  socketRef: MutableRefObject<Socket | null>;
  campaignRef: MutableRefObject<CampaignState>;
  setCampaign: Dispatch<SetStateAction<CampaignState>>;
}

export function useTokenMovement({ socketRef, campaignRef, setCampaign }: TokenMovementDependencies) {
  const locallyDraggedTokensRef = useRef<Set<string>>(new Set());
  const pendingTokenMovesRef = useRef<{
    campaignId:string;
    mapId: string;
    moves: Map<string, { x: number; y: number }>;
  } | null>(null);
  const tokenMoveFlushTimerRef = useRef<number | null>(null);
  const lastTokenMoveEmitRef = useRef<number>(0);

  const setLocallyDraggedTokenIds = useCallback((ids: string[]) => {
    locallyDraggedTokensRef.current = new Set(ids);
  }, []);

  const flushPendingTokenMoves = useCallback(() => {
    if (tokenMoveFlushTimerRef.current !== null) {
      window.clearTimeout(tokenMoveFlushTimerRef.current);
      tokenMoveFlushTimerRef.current = null;
    }
    const pending = pendingTokenMovesRef.current;
    if (!pending || pending.moves.size === 0) {
      pendingTokenMovesRef.current = null;
      return;
    }
    const movesArr = Array.from(pending.moves.entries()).map(([id, pos]) => ({
      id,
      x: pos.x,
      y: pos.y,
    }));
    const mapId = pending.mapId;
    pendingTokenMovesRef.current = null;
    lastTokenMoveEmitRef.current = Date.now();
    if (socketRef.current?.connected) {
      socketRef.current.emit('token:move', { campaignId:pending.campaignId,mapId, moves: movesArr });
    }
  }, [socketRef]);

  const moveTokensLive = useCallback(
    (mapId: string, moves: Array<{ id: string; x: number; y: number }>, flushNow = false) => {
      if (!socketRef.current?.connected || !mapId || moves.length === 0) return;

      const campaignId=campaignRef.current.id;
      const moveById = new Map<string, { x: number; y: number }>();
      for (const mv of moves) {
        moveById.set(mv.id, { x: mv.x, y: mv.y });
      }

      // Immediate local UI update without emitting a 215KB campaign:patch
      setCampaign((prev) => {
        if(prev.id!==campaignId)return prev;
        let anyChanged = false;
        const nextMaps = prev.maps.map((m) => {
          if (m.id !== mapId) return m;
          let mapChanged = false;
          const nextTokens = m.tokens.map((t) => {
            const mv = moveById.get(t.id);
            if (!mv || (t.x === mv.x && t.y === mv.y)) return t;
            mapChanged = true;
            anyChanged = true;
            return { ...t, x: mv.x, y: mv.y };
          });
          return mapChanged ? { ...m, tokens: nextTokens } : m;
        });
        if (!anyChanged) return prev;
        const nextState = { ...prev, maps: nextMaps };
        campaignRef.current = nextState;
        return nextState;
      });

      // Merge into throttled ~45ms delta queue (or flush immediately on drop)
      if (!pendingTokenMovesRef.current || pendingTokenMovesRef.current.mapId !== mapId || pendingTokenMovesRef.current.campaignId!==campaignId) {
        if (pendingTokenMovesRef.current) {
          flushPendingTokenMoves();
        }
        pendingTokenMovesRef.current = { campaignId,mapId, moves: new Map() };
      }
      for (const mv of moves) {
        pendingTokenMovesRef.current.moves.set(mv.id, { x: mv.x, y: mv.y });
      }

      const elapsed = Date.now() - lastTokenMoveEmitRef.current;
      if (flushNow || elapsed >= 45) {
        flushPendingTokenMoves();
      } else if (tokenMoveFlushTimerRef.current === null) {
        tokenMoveFlushTimerRef.current = window.setTimeout(() => {
          flushPendingTokenMoves();
        }, Math.max(10, 45 - elapsed));
      }
    },
    [campaignRef, setCampaign, flushPendingTokenMoves, socketRef]
  );

  const cancelPendingMoves = useCallback(() => {
    locallyDraggedTokensRef.current.clear();
    pendingTokenMovesRef.current = null;
    if (tokenMoveFlushTimerRef.current !== null) {
      window.clearTimeout(tokenMoveFlushTimerRef.current);
      tokenMoveFlushTimerRef.current = null;
    }
  }, []);

  useEffect(() => cancelPendingMoves, [cancelPendingMoves]);

  return { cancelPendingMoves, moveTokensLive, setLocallyDraggedTokenIds, locallyDraggedTokensRef };
}
