import type {MapToken,TacticalMap} from './types';
import {mergeEditedValue} from './sheetPatch';

type Edit<T>={fields:(keyof T)[];before:Partial<T>};
type Identity=Pick<MapToken,'id'|'type'|'referenceId'>;
type TokenEdits={
  added:string[];
  removed:Identity[];
  changed:(Identity & Edit<MapToken>)[];
  order?:string[];
};
export type MapPatch={
  added:string[];
  removed:string[];
  changed:({id:string;tokens?:TokenEdits} & Edit<TacticalMap>)[];
};

// Compare the sender's two snapshots, not its partial view with the GM's map.
// Only compound fields need their old values for three-way merges.
function describe<T extends object>(prev:T,next:T,skip?:keyof T):Edit<T>{
  const keys=Array.from(new Set([...Object.keys(prev),...Object.keys(next)])) as (keyof T)[];
  const fields=keys.filter(k=>k!==skip && prev[k]!==next[k] && JSON.stringify(prev[k])!==JSON.stringify(next[k]));
  const before:Partial<T>={};
  for(const k of fields)if(prev[k] && typeof prev[k]==='object')before[k]=prev[k];
  return {fields,before};
}

function apply<T extends object>(live:T,incoming:T,edit:Edit<T>):T{
  const result={...live};
  for(const k of edit.fields){
    if(!Object.hasOwn(incoming,k))delete result[k];
    else Object.defineProperty(result,k,{value:mergeEditedValue(live[k],edit.before[k],incoming[k]),
      enumerable:true,writable:true,configurable:true});
  }
  return result;
}

const identity=({id,type,referenceId}:MapToken)=>({id,type,referenceId});
const matches=(t:MapToken,old:Identity)=>t.id===old.id && t.type===old.type && t.referenceId===old.referenceId;

function describeTokens(prev:MapToken[],next:MapToken[]):TokenEdits|undefined{
  if(prev===next)return;
  const byId=new Map(prev.map(t=>[t.id,t]));
  const ids=new Set(next.map(t=>t.id));
  const removed=prev.filter(t=>!ids.has(t.id)).map(identity);
  const added=next.filter(t=>!byId.has(t.id)).map(t=>t.id);
  const changed=next.flatMap(t=>{
    const old=byId.get(t.id);
    if(!old||old===t)return [];
    const edit=describe(old,t);
    return edit.fields.length?[{...identity(old),...edit}]:[];
  });
  const order=next.some((t,i)=>t.id!==prev[i]?.id)?next.map(t=>t.id):undefined;
  if(added.length||removed.length||changed.length||order)return {added,removed,changed,order};
}

export function describeMapChanges(prev:TacticalMap[],next:TacticalMap[]):MapPatch{
  const byId=new Map(prev.map(m=>[m.id,m]));
  const ids=new Set(next.map(m=>m.id));
  return {
    removed:prev.filter(m=>!ids.has(m.id)).map(m=>m.id),
    added:next.filter(m=>!byId.has(m.id)).map(m=>m.id),
    changed:next.flatMap(m=>{
      const old=byId.get(m.id);
      if(!old||old===m)return [];
      const edit=describe(old,m,'tokens');
      const tokens=describeTokens(old.tokens,m.tokens);
      return edit.fields.length||tokens?[{...edit,id:m.id,tokens}]:[];
    }),
  };
}

function mergeTokens(live:MapToken[],incoming:MapToken[],patch:TokenEdits){
  const edits=new Map(patch.changed.map(e=>[e.id,e]));
  const byId=new Map(incoming.map(t=>[t.id,t]));
  const tokens=live.filter(t=>!patch.removed.some(r=>matches(t,r))).map(t=>{
    const edit=edits.get(t.id),source=byId.get(t.id);
    return edit && source && matches(t,edit)?apply(t,source,edit):t;
  });
  const existing=new Set(live.map(t=>t.id));
  for(const t of incoming)if(patch.added.includes(t.id)&&!existing.has(t.id))tokens.push(t);
  if(patch.order){
    const rank=new Map(patch.order.map((id,i)=>[id,i]));
    const sorted=tokens.filter(t=>rank.has(t.id)).sort((a,b)=>rank.get(a.id)!-rank.get(b.id)!);
    let i=0;
    return tokens.map(t=>rank.has(t.id)?sorted[i++]:t);
  }
  return tokens;
}

export function mergeMapChanges(live:TacticalMap[],incoming:TacticalMap[],patch:MapPatch){
  const changes=new Map(patch.changed.map(e=>[e.id,e]));
  const maps=live.filter(m=>!patch.removed.includes(m.id)).map(m=>{
    const edit=changes.get(m.id),source=incoming.find(n=>n.id===m.id);
    if(!edit||!source)return m;
    const next=apply(m,source,edit);
    if(edit.tokens)next.tokens=mergeTokens(m.tokens,source.tokens,edit.tokens);
    return next;
  });
  for(const m of incoming)if(patch.added.includes(m.id)&&!live.some(n=>n.id===m.id))maps.push(m);
  return maps.length?maps:live;
}
