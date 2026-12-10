import React, { useEffect, useRef } from 'react';
import { MapProjectileVfx } from '../shared/types';

import { paintProjectile, projectileAnimation, type ActiveAnim } from './stage/projectileFrames';

interface ProjectileVfxCanvasProps {
  projectiles: MapProjectileVfx[];
  cellPx: number;
  gridWidth: number;
  gridHeight: number;
}

export const ProjectileVfxCanvas: React.FC<ProjectileVfxCanvasProps> = ({
  projectiles,
  cellPx,
  gridWidth,
  gridHeight,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeMapRef = useRef<Map<string, ActiveAnim>>(new Map());
  const seenIdsRef = useRef<Set<string>>(new Set());
  const rafRef = useRef<number | null>(null);
  const startLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const now = performance.now();
    const currentIds = new Set(projectiles.map((p) => p.id));
    seenIdsRef.current.forEach((id) => {
      if (!currentIds.has(id)) {
        seenIdsRef.current.delete(id);
      }
    });
    let addedAny = false;
    projectiles.forEach((p) => {
      if (!seenIdsRef.current.has(p.id)) {
        seenIdsRef.current.add(p.id);
        activeMapRef.current.set(p.id, projectileAnimation(p, now));
        addedAny = true;
      }
    });
    if (addedAny) {
      startLoopRef.current?.();
    }
  }, [projectiles]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = Math.max(1, Math.round(gridWidth * cellPx));
    const height = Math.max(1, Math.round(gridHeight * cellPx));
    const maxDim = Math.max(width, height, 1);
    const scale = Math.min(1, 4096 / maxDim);
    canvas.width = Math.max(1, Math.ceil(width * scale));
    canvas.height = Math.max(1, Math.ceil(height * scale));
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    let hadActiveLastFrame = false;

    const render = (now: number) => {
      if (activeMapRef.current.size === 0) {
        if (hadActiveLastFrame) {
          ctx.clearRect(0, 0, width, height);
          hadActiveLastFrame = false;
        }
        rafRef.current = null;
        return;
      }
      hadActiveLastFrame = true;
      ctx.clearRect(0, 0, width, height);

      activeMapRef.current.forEach((anim, id) => {
        const elapsed = now - anim.startTime;
        const total = anim.flightMs + anim.impactMs;
        if (elapsed >= total) {
          activeMapRef.current.delete(id);
          return;
        }

        paintProjectile(ctx, anim, elapsed, cellPx);
      });

      if (activeMapRef.current.size > 0) {
        rafRef.current = window.requestAnimationFrame(render);
      } else {
        // Schedule one final frame to clear canvas cleanly, then go completely idle (0% CPU!)
        rafRef.current = window.requestAnimationFrame(render);
      }
    };

    const startLoop = () => {
      if (rafRef.current === null && activeMapRef.current.size > 0) {
        rafRef.current = window.requestAnimationFrame(render);
      }
    };
    startLoopRef.current = startLoop;
    startLoop();
    return () => {
      startLoopRef.current = null;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cellPx, gridHeight, gridWidth]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none z-35"
      style={{ width: gridWidth * cellPx, height: gridHeight * cellPx }}
    />
  );
};
