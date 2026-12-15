import {getCharacterCustomResourceState} from './rulesEngine';
import type { Character,CustomResourceDef } from './types';

const record = (v: unknown): v is Record<string, unknown> => Boolean(v && typeof v === 'object' && !Array.isArray(v));
const keyed = (v: unknown[]): v is Array<Record<string, unknown> & {id: string}> =>
  v.every(item => record(item) && typeof item.id === 'string');

export function mergeEditedValue(live: unknown, before: unknown, after: unknown): unknown {
  if (JSON.stringify(before) === JSON.stringify(after)) return live;
  if (record(before) && record(after) && record(live)) {
    const result = { ...live };
    for (const key of Object.keys(before)) if (!Object.prototype.hasOwnProperty.call(after,key)) delete result[key];
    for (const key of Object.keys(after)) {
      if (JSON.stringify(before[key]) === JSON.stringify(after[key])) continue;
      Object.defineProperty(result, key, {value: mergeEditedValue(live[key], before[key], after[key]), enumerable: true, configurable: true, writable: true});
    }
    return result;
  }
  if (Array.isArray(before) && Array.isArray(after) && Array.isArray(live) &&
      [...before,...after,...live].every(v => typeof v === 'string')) {
    const previous = new Set(before);
    const current = new Set(live);
    return [...after.filter(v => !previous.has(v) || current.has(v)), ...live.filter(v => !previous.has(v) && !after.includes(v))];
  }
  if (Array.isArray(before) && Array.isArray(after) && Array.isArray(live) && keyed(before) && keyed(after) && keyed(live)) {
    const original = new Map(before.map(v => [v.id, v]));
    const incoming = new Map(after.map(v => [v.id, v]));
    const ids = new Set(live.map(v => v.id));
    const common = new Set(after.filter(v => original.has(v.id)).map(v => v.id));
    const reordered = before.filter(v => common.has(v.id)).map(v => v.id).join('\0') !== after.filter(v => common.has(v.id)).map(v => v.id).join('\0');
    if (reordered) {
      const current = new Map(live.map(v => [v.id,v]));
      return [...after.filter(v => current.has(v.id) || !original.has(v.id)).map(v => mergeEditedValue(current.get(v.id),original.get(v.id),v)),
        ...live.filter(v => !original.has(v.id) && !incoming.has(v.id))];
    }
    return [...live.filter(v => !original.has(v.id) || incoming.has(v.id)).map(v =>
      incoming.has(v.id) ? mergeEditedValue(v, original.get(v.id), incoming.get(v.id)) : v),
      ...after.filter(v => !original.has(v.id) && !ids.has(v.id))];
  }
  return after;
}

export interface SheetPatch {
  baseline?: Record<string, Record<string, unknown>>;
  removed: string[];
  added: string[];
  changed: Record<string, string[]>;
}

export function describeSheetChanges(before: Character[], after: Character[]): SheetPatch {
  const original = new Map(before.map(hero => [hero.id, hero]));
  const ids = new Set(after.map(hero => hero.id));
  const patch: SheetPatch = { removed: before.filter(hero => !ids.has(hero.id)).map(hero => hero.id), added: [], changed: {} };
  for (const hero of after) {
    const prev = original.get(hero.id);
    if (!prev) { patch.added.push(hero.id); continue; }
    if (prev === hero) continue;
    const fields = [...new Set([...Object.keys(prev), ...Object.keys(hero)])] as (keyof Character)[];
    const dirty = fields.filter(key => prev[key] !== hero[key] && JSON.stringify(prev[key]) !== JSON.stringify(hero[key]));
    if (dirty.length) {
      patch.changed[hero.id] = dirty;
      (patch.baseline ??= {})[hero.id] = Object.fromEntries(dirty.filter(k => k === 'gold' || k === 'mp' || (prev[k] && typeof prev[k] === 'object')).map(k => [k, prev[k]]));
    }
  }
  return patch;
}

function mergeInventory(live: Character['inventory'], before: Character['inventory'], edited: Character['inventory']) {
  const merged = mergeEditedValue(live, before, edited) as Character['inventory'];
  for (const original of before) {
    const current = live.find(item => item.id === original.id);
    if (current?.quantity === original.quantity) continue;
    const incoming = edited.find(item => item.id === original.id);
    // A consumed stack may be gone. Only the newly added copies survive.
    const quantity = Math.max(0, (current?.quantity ?? 0) + (incoming?.quantity ?? 0) - original.quantity);
    const index = merged.findIndex(item => item.id === original.id);
    if (index >= 0) merged[index] = {...merged[index], quantity};
    else if (quantity > 0 && current) merged.push({...current, quantity});
    else if (quantity > 0 && incoming) merged.push({id:incoming.id,itemId:incoming.itemId,quantity,equipped:false});
  }
  return merged.filter(item => item.quantity > 0);
}

// A missing entry means a full resource pool, including on the very first cast.
function mergeResources(hero:Character,source:Character,before:Character['customResourceValues'],defs:CustomResourceDef[]){
  const values={...mergeEditedValue(hero.customResourceValues??{},before??{},source.customResourceValues??{}) as NonNullable<Character['customResourceValues']>};
  for(const def of defs){
    const id=def.id;
    const edit=source.customResourceValues?.[id];
    const live=hero.customResourceValues?.[id];
    if(!edit || !live || !values[id])continue;
    const old=getCharacterCustomResourceState({level:hero.level,customResourceValues:before},def);
    if(!before?.[id] && edit.maxOverride===undefined && live.maxOverride!==undefined){
      values[id]={...values[id],maxOverride:live.maxOverride};
    }
    if(live.current===old.current)continue;
    const max=getCharacterCustomResourceState({level:source.level,customResourceValues:values},def).max;
    const current=Math.max(0,Math.min(max,live.current+edit.current-old.current));
    values[id]={...values[id],current};
  }
  return values;
}

export function mergeSheetChanges(current: Character[], incoming: Character[], patch: SheetPatch, _staleLoot = false, resources:CustomResourceDef[]=[]): Character[] {
  const byId = new Map(incoming.map(hero => [hero.id, hero]));
  const merged = current.filter(hero => !patch.removed.includes(hero.id)).map(hero => {
    const source = byId.get(hero.id);
    const fields = patch.changed[hero.id];
    if (!source || !fields?.length) return hero;
    const next = { ...hero };
    for (const field of fields as (keyof Character)[]) {
      const previous = patch.baseline?.[hero.id]?.[field];
      if ((field==='gold'||field==='mp') && typeof previous==='number' && hero[field]!==previous) {
        next[field]=Math.max(0,(hero[field]??0)+(source[field]??0)-previous);
        continue;
      }
      if(field==='customResourceValues' && source.customResourceValues){
        next.customResourceValues=mergeResources(hero,source,previous as Character['customResourceValues'],resources);
        continue;
      }
      if (field === 'inventory' && Array.isArray(previous) && Array.isArray(source.inventory)) {
        next.inventory = mergeInventory(hero.inventory,previous,source.inventory);
        continue;
      }
      if (!Object.prototype.hasOwnProperty.call(hero, field) && !Object.prototype.hasOwnProperty.call(source, field)) continue;
      if (Object.prototype.hasOwnProperty.call(source, field)) Object.assign(next, { [field]: mergeEditedValue(hero[field], patch.baseline?.[hero.id]?.[field], source[field]) });
      else delete next[field];
    }
    return next;
  });
  const retained = new Set(merged.map(hero => hero.id));
  return merged.concat(incoming.filter(hero => patch.added.includes(hero.id) && !retained.has(hero.id)));
}
