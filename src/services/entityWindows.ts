export interface EntitySheetTarget {
  kind: 'monster' | 'npc';
  id: string;
  tokenId?: string;
}

let entitySheetListener: ((target: EntitySheetTarget | null) => void) | null = null;

export function openEntitySheet(target: EntitySheetTarget) {
  entitySheetListener?.(target);
}

export function subscribeEntitySheet(listener: (target: EntitySheetTarget | null) => void): () => void {
  entitySheetListener = listener;
  return () => {
    if (entitySheetListener === listener) entitySheetListener = null;
  };
}

export function openInspectEntity(tokenId: string) {
  window.dispatchEvent(new CustomEvent('chronicle:inspect-entity', { detail: { tokenId } }));
}

export function openInspectNpc(npcId: string) {
  window.dispatchEvent(new CustomEvent('chronicle:inspect-entity', { detail: { npcId } }));
}

