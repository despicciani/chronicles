import type { CombatLogEntry, TacticalSavePrompt } from './types';

export interface SavePromptChange {
  previousId?: string;
  changedTargets?: string[];
}

/** Keep one shared panel on screen while preserving follow-up saves and concurrent target rolls. */
export class SavePromptQueue {
  private items: TacticalSavePrompt[] = [];
  private closed = new Set<string>();
  get current() { return this.items[0] ?? null; }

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
        this.items[index] = { ...prompt, strikeScene:previous.strikeScene, targets: previous.targets.map(target => {
          const incoming = prompt.targets.find(t => t.tokenId === target.tokenId);
          if (!incoming || (changed && !changed.includes(target.tokenId))) return target;
          if (!changed && target.status !== 'pending' && incoming.status === 'pending') return target;
          return incoming;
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
    while (this.items.length > 1 && this.current!.targets.every(t => t.status !== 'pending' && t.applied)) {
      // Let the GM decide whether to spend a legendary resistance before advancing.
      if(this.current!.offerLegendary && this.current!.targets.some(t=>t.status==='failed'))break;
      this.advance(onClosed);
    }
    return this.current;
  }

  private advance(onClosed?: (entry: CombatLogEntry, prompt:TacticalSavePrompt) => void) {
    const prompt = this.items.shift()!;
    this.closed.add(prompt.id);
    if (onClosed && prompt.targets.length) {
      onClosed(saveHistoryEntry(prompt),prompt);
    }
    if (this.closed.size > 256) this.closed.delete(this.closed.values().next().value!);
  }
}

export function saveHistoryEntry(prompt: TacticalSavePrompt): CombatLogEntry {
  return {
        conditionVerdict: prompt.kind==='condition-save' && prompt.targets[0]?.status!=='pending'
          ? prompt.targets[0]?.status==='passed'?'ended':prompt.targets[0]?.applied?'kept':'choice'
          : undefined,
        eventId: prompt.parentEventId || prompt.id,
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
