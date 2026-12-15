import {conditionInstance} from './endTurnTests';
import {impactMap} from './impactTarget';
import type { CampaignState, CombatLogEntry, TacticalSavePrompt, TacticalSaveTargetEntry } from './types';

export interface SavePromptChange {
  previousId?: string;
  changedTargets?: string[];
}

export function originalTarget(c:CampaignState,p:TacticalSavePrompt,t:TacticalSaveTargetEntry){
  const token=impactMap(c,t.tokenId,p.mapId)?.tokens.find(row=>row.id===t.tokenId);
  if(p.kind==='condition-save' && p.removeConditionOnPassId){
    const instance=conditionInstance(c,t.tokenId,p.mapId,p.removeConditionOnPassId);
    if(instance===undefined || (t.conditionInstance!==undefined && instance!==t.conditionInstance))return false;
  }
  const ref=t.originalReferenceId??t.characterId;
  return !!token && token.type===t.type && (ref===undefined || token.referenceId===ref);
}

/** Keep one shared panel on screen while preserving follow-up saves and concurrent target rolls. */
export class SavePromptQueue {
  private items: TacticalSavePrompt[] = [];
  private closed = new Set<string>();
  get current() { return this.items[0] ?? null; }

  knows(id:string){return this.closed.has(id)||this.items.some(item=>item.id===id);}

  acceptsImpact(c:CampaignState,id:string,tokenId:string,mapId?:string){
    const p=this.items.find(item=>item.id===id);
    const target=p?.targets.find(t=>t.tokenId===tokenId);
    return !!p && !!target && (!p.mapId || p.mapId===mapId) && originalTarget(c,p,target);
  }

  // A resolved target is history. Only withdraw pending decisions, including
  // those waiting behind a different prompt. Never re-test the area geometry.
  reconcile(c:CampaignState,onRemoved:(prompt:TacticalSavePrompt,removed:string[])=>void,
    onClosed?:(entry:CombatLogEntry,prompt:TacticalSavePrompt)=>void){
    let changed=false;
    this.items=this.items.flatMap(p=>{
      if(p.kind==='concentration' && p.focusCheck){
        const target=p.targets[0];
        const hero=c.characters.find(h=>h.id===target?.characterId);
        if(target && !target.applied && target.characterId && hero?.concentratingSpell!==p.focusCheck.spell){
          this.rememberClosed(p.id);
          onRemoved({...p,targets:[]},[target.tokenId]);
          changed=true;
          return [];
        }
      }
      if(p.kind==='concentration')return [p];
      const removed=p.targets.filter(t=>!t.applied && !originalTarget(c,p,t)).map(t=>t.tokenId);
      if(!removed.length){
        // A boss may still spend resistance after a failed automatic roll.
        // Keep that roll in history if the original effect is no longer active.
        if(p.offerLegendary && p.targets.some(t=>t.status==='failed') &&
            !p.targets.some(t=>t.status==='failed'&&originalTarget(c,p,t))){
          changed=true;
          return [{...p,offerLegendary:false}];
        }
        return [p];
      }
      changed=true;
      const next={...p,targets:p.targets.filter(t=>!removed.includes(t.tokenId))};
      onRemoved(next,removed);
      if(!next.targets.length)this.rememberClosed(p.id);
      return next.targets.length?[next]:[];
    });
    if(changed)this.advanceCompleted(onClosed);
    return changed;
  }

  update(prompt: TacticalSavePrompt | null, change: SavePromptChange = {}, onClosed?: (entry: CombatLogEntry, prompt:TacticalSavePrompt) => void, onSnapshot?: (entry: CombatLogEntry) => void) {
    if (!prompt) {
      if (this.current && (!change.previousId || this.current.id === change.previousId)) {
        if (this.current.kind==='condition-save' && this.current.targets[0]?.status==='pending') {
          onSnapshot?.({...saveHistoryEntry(this.current),conditionVerdict:'skipped'});
        }
        this.advance(onClosed);
      }
    } else if (!this.closed.has(prompt.id)) {
      const index = this.items.findIndex(item => item.id === prompt.id);
      if (index < 0) this.items.push(prompt);
      else {
        const changed = change.changedTargets;
        const previous = this.items[index];
        this.items[index] = { ...prompt, mapId:previous.mapId, kind:previous.kind, strikeScene:previous.strikeScene, targets: previous.targets.map(target => {
          const incoming = prompt.targets.find(t => t.tokenId === target.tokenId);
          if (!incoming || (changed && !changed.includes(target.tokenId))) return target;
          if (!changed && target.status !== 'pending' && incoming.status === 'pending') return target;
          return {...incoming,characterId:target.characterId,conditionInstance:target.conditionInstance,originalReferenceId:target.originalReferenceId,type:target.type};
        }) };
      }
      const saved = this.items[index < 0 ? this.items.length - 1 : index];
      const target = saved.targets[0];
      if (saved.kind === 'concentration' && target?.characterId && target.status === 'failed' && target.applied) {
        // Only discard subsequent checks for this spell, never other heroes or area saves.
        this.items = this.items.filter((item,i) => index < 0 || i <= index || item.kind !== 'concentration' ||
          item.title !== saved.title || item.targets[0]?.characterId !== target.characterId ||
          item.targets[0].status !== 'pending');
      }
      if (onSnapshot) onSnapshot(saveHistoryEntry(saved));
    }
    this.advanceCompleted(onClosed);
    return this.current;
  }

  private advanceCompleted(onClosed?: (entry: CombatLogEntry, prompt:TacticalSavePrompt) => void) {
    while (this.items.length > 1 && this.current!.targets.every(t => t.status !== 'pending' && t.applied)) {
      // Let the GM decide whether to spend a legendary resistance before advancing.
      if(this.current!.offerLegendary && this.current!.targets.some(t=>t.status==='failed'))break;
      this.advance(onClosed);
    }
  }

  private advance(onClosed?: (entry: CombatLogEntry, prompt:TacticalSavePrompt) => void) {
    const prompt = this.items.shift()!;
    this.rememberClosed(prompt.id);
    if (onClosed && prompt.targets.length) {
      onClosed(saveHistoryEntry(prompt),prompt);
    }
  }

  private rememberClosed(id:string){
    this.closed.add(id);
    if (this.closed.size > 256) this.closed.delete(this.closed.values().next().value!);
  }
}

export function saveHistoryEntry(prompt: TacticalSavePrompt): CombatLogEntry {
  return {
        conditionVerdict: prompt.kind==='condition-save' && prompt.targets[0]?.status!=='pending'
          ? prompt.targets[0]?.status==='passed'?'ended':prompt.targets[0]?.applied?'kept':'choice'
          : undefined,
        mapId:prompt.mapId, eventId: prompt.parentEventId || prompt.id,
        eventTargetId: prompt.parentEventId || prompt.kind === 'concentration' ? prompt.targets[0]?.tokenId : undefined,
        concentrationState: prompt.kind === 'concentration' ?
          prompt.targets[0]?.status === 'passed' ? 'held' : prompt.targets[0]?.status === 'failed' && prompt.targets[0].applied ? 'lost' : 'pending' : undefined,
        id: 'save-log-' + prompt.id, timestamp: new Date().toISOString(),
        category: prompt.kind === 'aoe' ? 'spell' : 'condition', actorKind: 'system',
        actorName: prompt.casterName || 'Mesa', summary: prompt.title + ' · ' + prompt.saveLabel + ' (CD ' + prompt.dc + ')',
        saveResults: prompt.targets.map(({ tokenId, name, status, total, damageToApply, applied, legendarySuccess, inspirationHistory }) =>
          ({ tokenId, name, status, total, damageToApply, applied, ...(legendarySuccess&&{legendarySuccess}), ...(inspirationHistory?.length&&{inspirationHistory}) })),
  };
}

export function upsertSaveHistory(history: CombatLogEntry[], entry: CombatLogEntry) {
  const index = history.findIndex(row => row.id === entry.id);
  if (index < 0) return [...history.slice(-119), entry];
  return history.map((row, i) => i === index ? {...entry, timestamp: row.timestamp} : row);
}
