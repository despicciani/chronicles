import type { CampaignState, MapToken } from './types';

export function isOffensiveCondition(condDef?: {
  name?: string;
  modifiers?: Array<{ value: number }>;
  tickEffect?: { mode?: 'damage' | 'heal' };
}): boolean {
  if (!condDef) return false;
  if (condDef.tickEffect?.mode === 'heal') return false;
  if (condDef.tickEffect?.mode === 'damage') return true;
  const name = condDef.name || '';
  if (
    /abencoad|abençoad|velocidade|inspirad|escudo|protegid|invis[ií]vel|voo|voando|regenera|f[uú]ria|fortalec|b[êe]n[çc][ãa]o|cura/i.test(
      name
    )
  ) {
    return false;
  }
  if (
    /envenenad|paralisad|atordoad|ceg|amedrontad|ca[ií]d|derrubad|imobilizad|agarrad|amaldic|amaldiç|petrificad|queimand|sangrand|corro[ií]d|congelad|surd|enfeiti[çc]ad|exausto|inconscient|incapacitad|vulner[aá]vel|lent/i.test(
      name
    )
  ) {
    return true;
  }
  const mods = condDef.modifiers || [];
  if (mods.length > 0 && mods.some((m) => m.value < 0) && !mods.some((m) => m.value > 0)) {
    return true;
  }
  return false;
}

export function flipAttackedNpcsToHostile(
  prev: CampaignState,
  targetTokens: MapToken[]
): { nextState: CampaignState; turnedHostileNames: string[] } {
  const npcIdsToFlip = new Set<string>();
  const turnedHostileNames: string[] = [];
  for (const tok of targetTokens) {
    if (tok.type === 'npc' && tok.referenceId) {
      const npc = prev.npcs.find((n) => n.id === tok.referenceId);
      if (npc && npc.disposition !== 'Hostil') {
        npcIdsToFlip.add(npc.id);
        turnedHostileNames.push(npc.name);
      }
    }
  }
  if (npcIdsToFlip.size === 0) {
    return { nextState: prev, turnedHostileNames };
  }
  return {
    turnedHostileNames,
    nextState: {
      ...prev,
      npcs: prev.npcs.map((n) =>
        npcIdsToFlip.has(n.id)
          ? { ...n, disposition: 'Hostil', combatEnabled: true }
          : n
      ),
      maps: prev.maps.map((m) => ({
        ...m,
        tokens: m.tokens.map((t) =>
          t.type === 'npc' && t.referenceId && npcIdsToFlip.has(t.referenceId)
            ? { ...t, frameStyle: 'crimson', color: '#ef4444' }
            : t
        ),
      })),
    },
  };
}
