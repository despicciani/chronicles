import { resolveElementalSurfaceCombo } from './rulesEngine';
import type { MapToken, TacticalMap, ElementalSurfaceKind } from './types';

type Cell = {x:number; y:number};

export function tokenCells(token:MapToken) {
  const cells:Cell[]=[];
  const size=Math.max(1,token.size || 1);
  for(let dx=0;dx<size;dx++) for(let dy=0;dy<size;dy++){
    cells.push({x:Math.floor(token.x)+dx,y:Math.floor(token.y)+dy});
  }
  return cells;
}

// Preview and resolution both use the footprint, not the token centre. The preview
// restricts traversal itself so a hidden bridge cannot reveal a second puddle.
export function terrainReaction(map:Pick<TacticalMap,'tokens'|'elementalSurfaces'>,
  seeds:Cell[], damageType?:string, visible?:(key:string)=>boolean, paint?:ElementalSurfaceKind) {
  if(!damageType || !seeds.length) return;
  let surfaces=map.elementalSurfaces;
  if(paint){
    surfaces={...surfaces};
    for(const cell of seeds) surfaces[cell.x+','+cell.y]=paint;
  }
  const combo=resolveElementalSurfaceCombo(surfaces,seeds,damageType,visible);
  if(!combo?.triggered) return;
  const keys=new Set(combo.affectedCells.map(p=>p.x+','+p.y));
  const tokens=map.tokens.filter(t=>!t.isHidden && t.hp>0 && (t.elevationMeters||0)<=0 &&
    tokenCells(t).some(c=>keys.has(c.x+','+c.y)));
  return {combo,tokens};
}
