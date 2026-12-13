import type { ElementalSurfaceConfig, ElementalSurfaceKind, MapToken, TacticalMap } from './types';

type Cell = { x:number; y:number };
type SurfaceMap = Pick<TacticalMap,'elementalSurfaces'>;
type Body = Pick<MapToken,'elevationMeters'|'size'>;
const priority = {water:1, ice:2, acid:3, fire:3};

// Callers pass only the cells entered, or a single position for landing and turn start.
// A creature suffers one contact. Equally strong hazards keep their encounter order.
export function groundSurface(map:SurfaceMap, token:Body, cells:readonly Cell[], visible?:(key:string)=>boolean) {
  if (!map.elementalSurfaces || (token.elevationMeters || 0)>0) return;
  const size = Math.max(1,token.size || 1);
  let chosen:ElementalSurfaceKind | undefined;
  for (const {x,y} of cells) {
    for (let dx=0; dx<size; dx++) for(let dy=0; dy<size; dy++) {
      const key = (x+dx)+','+(y+dy);
      const kind = map.elementalSurfaces[key];
      if (!kind || (visible && !visible(key))) continue;
      if (kind==='fire' || kind==='acid') return kind;
      if (!chosen || priority[kind]>priority[chosen]) chosen=kind;
    }
  }
  return chosen;
}

export function surfaceFormula(kind:'fire'|'acid', config?:ElementalSurfaceConfig) {
  return kind==='fire' ? config?.fireDamageFormula || '1d6' : config?.acidDamageFormula || '1d4';
}

export function surfaceText(kind:ElementalSurfaceKind, config?:ElementalSurfaceConfig, teleport=false) {
  if (kind==='ice') return teleport ? 'Gelo' : 'Gelo · Reflexos CD '+(config?.iceSaveDc ?? 12)+' ou queda';
  if (kind==='water') return teleport ? 'Água' : 'Água · Molhado, apaga chamas';
  const name = kind==='fire' ? 'Fogo' : 'Ácido';
  return name+' · Dano base '+surfaceFormula(kind,config)+(teleport ? ' no início do turno' : kind==='acid' ? ' + Corroído' : '');
}

export type SurfaceTrigger = 'entry'|'turn';

export function surfaceSummary(trigger:SurfaceTrigger | undefined, type:string | undefined, lost:number, absorbed:number, fallback:string) {
  if ((trigger!=='entry' && trigger!=='turn') || (type!=='Fogo' && type!=='Ácido')) return fallback;
  const source = trigger==='entry' ? 'entrou em' : 'iniciou o turno sobre';
  return source+' '+type+' · '+Math.max(0,lost)+' PV '+(lost===1?'perdido':'perdidos')+
    (absorbed ? ' · '+absorbed+(absorbed===1?' PV temporário absorvido':' PV temporários absorvidos') : '');
}
