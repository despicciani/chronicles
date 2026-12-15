import React, { act, StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Socket } from 'socket.io-client';
import type { CombatActions, FlyingTokenSnapshot } from '../src/context/campaign/combat/types';
import { useCounterspell } from '../src/context/campaign/combat/useCounterspell';
import { useDeathSaves } from '../src/context/campaign/combat/useDeathSaves';
import { useFallDamage } from '../src/context/campaign/combat/useFallDamage';
import type {
  CampaignState, CounterspellPrompt, FallDamagePrompt, UserRole,
} from '../src/shared/types';
import { campaignFixture, tokenFixture } from './fixtures';

export async function checkCombatActions(check: (condition: boolean, label: string) => void) {
  const campaign = campaignFixture();
  const hero = campaign.characters[0];
  hero.hp = 0;
  hero.mp = 10;
  hero.activeConditionIds = ['cond-inconsciente'];
  hero.customAbilities = [{
    id: 'counterspell', name: 'Contramágica', actionType: 'Reação', costMp: 3,
    range: '18m', rarity: 'comum', description: '',
  }];
  const heroToken = tokenFixture('hero', { type: 'character', referenceId: hero.id, hp: 0 });
  const enemyToken = tokenFixture('caster', { x: 3, elevationMeters: 9 });
  const map = campaign.maps.find((entry) => entry.id === campaign.activeMapId)!;
  map.tokens = [heroToken, enemyToken];
  map.terrainCells = {};
  map.wallMeta = {};
  map.gmMarkers = [];

  const events: Array<{ event: string; payload: unknown }> = [];
  const socket = { connected: true, emit: (event: string, payload: unknown, _tokenId?: string | null, confirm?: (ok: boolean) => void) => { events.push({ event, payload }); if (event === 'counterspell:claim') confirm?.(true); } };
  const damage: Parameters<CombatActions['applyDamage']>[] = [];
  const rolls: Parameters<CombatActions['openManualRoll']>[0][] = [];
  let actions!: ReturnType<typeof useDeathSaves> & ReturnType<typeof useFallDamage> & ReturnType<typeof useCounterspell>;
  let currentCampaign: CampaignState = campaign;
  let pendingFall: FallDamagePrompt | null = null;
  let pendingCounterspell: CounterspellPrompt | null = null;
  let clearedPrompts = 0;
  let resumedCast = 0;

  let resetForThirdSave!: (stable: boolean) => void;
  function Harness() {
    const [current, setCampaign] = useState(campaign);
    resetForThirdSave = stable => setCampaign(prev => ({ ...prev, settings: { ...prev.settings, stabilizeOnThirdSave: stable || undefined },
      characters: prev.characters.map(c => c.id === hero.id ? { ...c, hp: 0, deathSaves: { successes: 2, failures: 0 } } : c) }));
    const [fall, setFallDamagePrompt] = useState<FallDamagePrompt | null>(null);
    const [counterspell, setCounterspellPrompt] = useState<CounterspellPrompt | null>(null);
    const campaignRef = useRef(current);
    const roleRef = useRef<UserRole>('gm');
    const socketRef = useRef(socket as unknown as Socket);
    const fallDamagePromptRef = useRef(fall);
    const counterspellPromptRef = useRef(counterspell);
    const pendingCounterspellActionRef = useRef<(() => void) | null>(null);
    const prevFlyingTokensRef = useRef<FlyingTokenSnapshot>(new Map());
    campaignRef.current = current;
    const deps = {
      campaignRef, roleRef, socketRef,
      updateCampaign: setCampaign,
      openManualRoll: (roll: typeof rolls[number]) => { rolls.push(roll); },
      sendRoll: () => {}, pushCombatLog: () => {}, showTacticalAlert: () => {}, triggerSlashVfx: () => {},
      applyDamage: (...args: Parameters<CombatActions['applyDamage']>) => { damage.push(args); },
    };
    const deathSaves = useDeathSaves({ ...deps, socketRef: {current: socket.connected ? socketRef.current : null}, setCampaign });
    const fallDamage = useFallDamage({
      ...deps, socketRef: { current: null }, campaign: current, role: roleRef.current, isConnected: socket.connected,
      fallDamagePromptRef, setFallDamagePrompt, prevFlyingTokensRef,
    });
    const counterspellActions = useCounterspell({
      ...deps, counterspellPromptRef, setCounterspellPrompt, pendingCounterspellActionRef,
      clearInterruptedCombatPrompts: () => { clearedPrompts++; },
    });
    actions = { ...deathSaves, ...fallDamage, ...counterspellActions };
    currentCampaign = current;
    pendingFall = fall;
    pendingCounterspell = counterspell;
    return null;
  }

  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  try {
    await act(async () => { root.render(<StrictMode><Harness /></StrictMode>); });
    await act(async () => { actions.setDeathSaveManual(hero.id, { hp: 1 }); });
    check(currentCampaign.characters[0].hp === 1 &&
      !currentCampaign.characters[0].activeConditionIds.includes('cond-inconsciente') &&
      currentCampaign.maps.find((entry) => entry.id === map.id)?.tokens[0].hp === 1 &&
      events.filter(({ event }) => event === 'character:deathSave').length === 1,
    'manual death-save changes sync the hero and token and emit one authoritative event');

    await act(async () => { actions.triggerFallDamageCheck(enemyToken.id, 'removed-map'); });
    check(pendingFall === null, 'a missing map must never drop an identically named token on the first map');
    await act(async () => { actions.triggerFallDamageCheck(enemyToken.id, map.id); });
    const fall = pendingFall as FallDamagePrompt | null;
    check(fall?.diceCount === 3 && currentCampaign.maps.find((entry) => entry.id === map.id)?.tokens[1].elevationMeters === 0,
      'fall damage grounds the token before resolving a roll and uses one die per three meters');
    await act(async () => { actions.rollFallDamageNow(); });
    await act(async () => { rolls[0].onExecute('normal'); });
    check(damage[0]?.[0] === enemyToken.id && damage[0]?.[4] === 'Contusão' && pendingFall === null,
      'resolving the fall roll applies damage and clears the prompt');

    const cast = {
      casterToken: enemyToken, casterName: 'Caster', casterColor: '#fff', spellName: 'Test spell', costMp: 3,
      activeMap: currentCampaign.maps.find((entry) => entry.id === map.id)!,
      onProceedIfNotCountered: () => { resumedCast++; },
    };
    await act(async () => { actions.checkAndTriggerCounterspell(cast); });
    check((pendingCounterspell as CounterspellPrompt | null)?.reactors[0]?.characterId === hero.id,
      'an eligible enemy of the caster receives the counterspell prompt');
    await act(async () => { actions.dismissCounterspellPrompt(); });
    await new Promise((resolve) => setTimeout(resolve, 90));
    check(resumedCast === 1 && pendingCounterspell === null && currentCampaign.characters[0].mp === 10,
      'dismissing counterspell resumes the cast once without spending mana');

    await act(async () => { actions.checkAndTriggerCounterspell(cast); });
    await act(async () => { actions.triggerCounterspellReaction(heroToken.id); });
    check((pendingCounterspell as CounterspellPrompt | null)?.resolved?.countered === true &&
      clearedPrompts === 1 && resumedCast === 1 && currentCampaign.characters[0].mp === 7,
    'countering a low-level spell spends mana and clears interrupted prompts without resuming the cast');
    socket.connected = false;
    for (const stabilize of [false, true]) {
      await act(async () => resetForThirdSave(stabilize));
      await act(async () => actions.rollDeathSave(hero.id));
      const random = Math.random;
      try {
        Math.random = () => 0.6;
        await act(async () => { rolls[rolls.length - 1].onExecute('normal'); });
      } finally { Math.random = random; }
      const result = currentCampaign.characters[0];
      check(result.hp === (stabilize ? 0 : 1) && result.deathSaves.stabilized === stabilize,
        stabilize ? 'third success stabilizes under the campaign variant' : 'third success restores one HP in existing campaigns');
    }
  } finally {
    await act(async () => { root.unmount(); });
    container.remove();
  }
}
