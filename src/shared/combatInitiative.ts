import {
  compareInitiativeOrder, computeCharacterStats, consumeCombatantEconomy,
  getCharacterAttacksPerAction, getConditionExtraEconomy, maskHiddenNameForRole,
} from './rulesEngine';
import type { ActionEconomyCost, CampaignState, Combatant, InitiativeCeremonyEntry } from './types';

export interface StartCombatOptions {
  forceReroll?: boolean;
  openingAttacker?: {
    tokenId?: string;
    characterId?: string;
    actionCost?: ActionEconomyCost;
    isWeaponAttack?: boolean;
  };
  reason?: string;
}

export function initiativeProfile(tok: CampaignState['maps'][number]['tokens'][number], curr: CampaignState) {
  let condIds = tok.activeConditionIds || [];
  let initBonus = 1;
  let speedMeters = 9;
  let portraitUrl = tok.imageUrl;
  let frameStyle = tok.frameStyle;
  let tokColor = tok.color;

  if (tok.type === 'character' && tok.referenceId) {
    const ch = curr.characters.find((c) => c.id === tok.referenceId);
    if (ch) {
      condIds = ch.activeConditionIds || [];
      const stats = computeCharacterStats(ch, curr);
      initBonus = stats.initiative;
      speedMeters = stats.speed ?? 9;
      portraitUrl = ch.portraitUrl || portraitUrl;
      frameStyle = ch.tokenFrameStyle || frameStyle;
      tokColor = ch.playerColor || ch.tokenColor;
    }
  } else if (tok.type === 'monster' && tok.referenceId) {
    const mon = curr.compendium.monsters.find((m) => m.id === tok.referenceId);
    if (mon) {
      initBonus = mon.initiativeBonus;
      speedMeters = mon.speed ?? 9;
    }
  } else if (tok.type === 'npc' && tok.referenceId) {
    const npc = curr.npcs.find((n) => n.id === tok.referenceId);
    if (npc) {
      initBonus =
        npc.initiativeBonus ?? Math.floor(((npc.attributes?.['des'] ?? 10) - 10) / 2);
      speedMeters = npc.speed ?? 9;
      portraitUrl = npc.imageUrl || portraitUrl;
    }
  }
  return { initBonus, speedMeters, portraitUrl, frameStyle, tokColor, condIds };
}

export function buildCombatInitiative(
  curr: CampaignState,
  openingAttacker: StartCombatOptions['openingAttacker'],
  random: () => number = Math.random
): { mapId: string; combatants: Combatant[]; ceremonyEntries: InitiativeCeremonyEntry[] } | null {
  const activeMap =
    (openingAttacker?.tokenId &&
      curr.maps.find((m) => m.tokens.some((t) => t.id === openingAttacker.tokenId))) ||
    (openingAttacker?.characterId &&
      curr.maps.find((m) =>
        m.tokens.some(
          (t) => t.type === 'character' && t.referenceId === openingAttacker.characterId
        )
      )) ||
    curr.maps.find((m) => m.id === curr.activeMapId);
  const tokens = activeMap?.tokens || [];
  if (!activeMap || tokens.length === 0) return null;
  const ceremonyEntries: InitiativeCeremonyEntry[] = [];

  const combatants = tokens.map((tok) => {
    const { initBonus, speedMeters, portraitUrl, frameStyle, tokColor, condIds } = initiativeProfile(tok, curr);
    const d20 = Math.floor(random() * 20) + 1;
    const total = d20 + initBonus;

    if (!tok.isHidden) {
      ceremonyEntries.push({
        id: `cer-${tok.id}`,
        name: maskHiddenNameForRole(tok.name,'player',curr,tok.id),
        type: tok.type === 'character' ? 'character' : 'monster',
        color: tokColor,
        imageUrl: portraitUrl,
        frameStyle,
        d20Roll: d20,
        bonus: initBonus,
        total,
      });
    }

    const extraEcon = getConditionExtraEconomy(condIds, curr);
    const maxActs = Math.max(0, 1 + extraEcon.extraActions);
    const maxBon = 1 + extraEcon.extraBonusActions;

    const previous=curr.combat.active && curr.combat.combatants.find(c=>c.tokenId===tok.id &&
      c.referenceId===tok.referenceId && (c.type==='character')===(tok.type==='character'));
    const baseCombatant: Combatant = {
      id: `comb-${tok.id}`,
      tokenId: tok.id,
      referenceId: tok.referenceId,
      controlledByCharacterId: tok.controlledByCharacterId,
      type: (tok.type === 'character' ? 'character' : 'monster') as 'character' | 'monster',
      name: tok.name,
      initiative: total,
      d20Roll: d20,
      initBonus,
      hp: tok.hp,
      maxHp: tok.maxHp,
      defense: tok.defense,
      speedMeters,
      remainingMoveMeters: speedMeters,
      actionsRemaining: maxActs,
      actionAvailable: maxActs > 0,
      bonusActionsRemaining: maxBon,
      bonusActionAvailable: maxBon > 0,
      reactionAvailable: true,
      disengaged: false,
      dodging: false,
      isHidden: tok.isHidden,
      color: tokColor,
      effects: previous ? previous.effects.map(e=>({...e})) : condIds.includes('cond-escudo-arcano') ? [{id: 'shield-' + tok.id, label: 'Escudo Arcano', conditionId: 'cond-escudo-arcano', remainingRounds: 1, sourceName: tok.name}] : [],
    };

    // BG3 Opening Strike Rule: mark the attacker's opening action cost as already spent in Round 1
    const isOpeningAttacker = Boolean(
      openingAttacker &&
        ((openingAttacker.tokenId && tok.id === openingAttacker.tokenId) ||
          (openingAttacker.characterId &&
            tok.type === 'character' &&
            tok.referenceId === openingAttacker.characterId))
    );
    if (isOpeningAttacker && openingAttacker?.actionCost && openingAttacker.actionCost !== 'Livre') {
      const chForOpening =
        tok.type === 'character' && tok.referenceId
          ? curr.characters.find((c) => c.id === tok.referenceId)
          : undefined;
      const attacksPerAction = chForOpening
        ? getCharacterAttacksPerAction(chForOpening)
        : 1;
      return {
        ...consumeCombatantEconomy(baseCombatant, openingAttacker.actionCost, {
          isWeaponAttack: Boolean(openingAttacker.isWeaponAttack),
          attacksPerAction,
        }),
        pendingOpeningCost: openingAttacker.actionCost,
        pendingOpeningIsWeaponAttack: Boolean(openingAttacker.isWeaponAttack),
      };
    }
    return baseCombatant;
  });

  combatants.sort(compareInitiativeOrder);
  // If the opening attacker happens to be 1st in initiative (index 0), their Round 1 turn starts right now
  // so clear `pendingOpeningCost` (the action is already spent on index 0); otherwise keep `pendingOpeningCost`
  // so InitiativeBar.changeTurn preserves the spent opening action when their actual Round 1 turn arrives!
  if (combatants[0]?.pendingOpeningCost) {
    combatants[0] = {
      ...combatants[0],
      pendingOpeningCost: null,
      pendingOpeningIsWeaponAttack: false,
    };
  }
  ceremonyEntries.sort((a, b) =>
    compareInitiativeOrder(
      { initiative: a.total, d20Roll: a.d20Roll, initBonus: a.bonus },
      { initiative: b.total, d20Roll: b.d20Roll, initBonus: b.bonus }
    )
  );
  return { mapId: activeMap.id, combatants, ceremonyEntries };
}
