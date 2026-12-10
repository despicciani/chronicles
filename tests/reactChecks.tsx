import { checkMapControls } from './mapControlChecks';
import { CreatureActionList } from '../src/components/CreatureActionList';
import { checkSessionDesk } from './sessionDeskChecks';
import { checkTablePresentation } from './tablePresentationChecks';
import { RequestTest, SendClue } from '../src/components/shield/SessionTools';
import { checkLevelUpNotice } from './levelUpNoticeChecks';
import { CreateEntry } from '../src/components/compendium/CreateEntry';
import { AbilityIcon } from '../src/components/AbilityIcon';
import { checkSceneEffects } from './sceneEffectChecks';
import React, { act, StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Socket } from 'socket.io-client';
import type { CampaignContextValue } from '../src/context/campaign/types';
import { CampaignBindingsProvider, useCampaignFields } from '../src/context/campaign/useCampaign';
import { useTokenMovement } from '../src/context/campaign/useTokenMovement';
import { checkCombatActions } from './combatReactChecks';
import { checkSheetRolls } from './sheetRollChecks';
import { campaignFixture, tokenFixture } from './fixtures';

/** Runs in a hidden Chromium window, against real React effects and StrictMode. */
export async function runReactChecks() {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const passed: string[] = [];
  function check(condition: boolean, label: string) {
    if (!condition) throw new Error(label);
    passed.push(label);
  }
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const renders = { session: 0, pings: 0, action: 0, dynamic: 0 };
  let setBindings!: React.Dispatch<React.SetStateAction<CampaignContextValue>>;
  let setField!: React.Dispatch<React.SetStateAction<'role' | 'theme'>>;
  let selectedValue: unknown;
  let selectedAction!: CampaignContextValue['resolveAssetUrl'];

  function SessionProbe() {
    const { role } = useCampaignFields('role');
    renders.session++;
    return <span>{role}</span>;
  }
  function PingProbe() {
    useCampaignFields('pings');
    renders.pings++;
    return null;
  }
  function ActionProbe() {
    selectedAction = useCampaignFields('resolveAssetUrl').resolveAssetUrl;
    renders.action++;
    return null;
  }
  function DynamicProbe() {
    const [field, changeField] = useState<'role' | 'theme'>('theme');
    setField = changeField;
    selectedValue = useCampaignFields(field)[field];
    renders.dynamic++;
    return null;
  }
  const consumers = <><SessionProbe /><PingProbe /><ActionProbe /><DynamicProbe /></>;
  function Harness() {
    const [bindings, update] = useState({
      role: 'player', theme: 'dark-fantasy', pings: [], resolveAssetUrl: (url: string = '') => url,
    } as unknown as CampaignContextValue);
    setBindings = update;
    return <CampaignBindingsProvider value={bindings}>{consumers}</CampaignBindingsProvider>;
  }

  try {
    const camp = campaignFixture();
    const skill = { ...camp.compendium.abilities[0], name: 'Centelha de teste', costMp: 3, costResourceId: 'mp' };
    const attack = { name: skill.name, attackBonus: 1, damageFormula: '1d4', damageType: 'Fogo' };
    let uses = 0;
    const repertoire = (mp: number) => <CreatureActionList npc={{ ...camp.npcs[0], mp, maxMp: 3 }}
      attacks={[attack, { ...attack, name: 'Ataque gratuito de teste' }]} traits={[]}
      compendium={{ ...camp.compendium, abilities: [skill] }} roll={() => { uses++; }} resolveAssetUrl={s => s}/>;
    await act(async () => root.render(repertoire(0)));
    const [spell, free] = Array.from(container.querySelectorAll('button'));
    spell.click();
    check(spell.disabled && spell.textContent!.includes('3 PM') && uses === 0, 'NPC skill shows its mana cost and blocks an unaffordable click');
    check(!free.disabled && free.textContent!.includes('0 PM'), 'free NPC attack stays available at zero mana');
    await act(async () => root.render(repertoire(3)));
    spell.click();
    check(!spell.disabled && uses === 1, 'recovering exactly the skill cost enables the same NPC button');
    const recipients = camp.characters.slice(0, 2).map(hero => hero.id);
    let requestedIds: string[] | undefined;
    let clue: { recipientCharacterIds?: string[]; presentation?: string } | undefined;
    const testBindings = { campaign: camp, resolveAssetUrl: (url?: string) => url || '',
      sendHandout: (payload: NonNullable<typeof clue>) => { clue = payload; },
      requestSkillCheck: (_id: string, _label: string, _dc: number,
      options: { targetCharacterIds?: string[] }) => { requestedIds = options.targetCharacterIds; } } as unknown as CampaignContextValue;
    await act(async () => root.render(<CampaignBindingsProvider value={testBindings}>
      <RequestTest initialRecipients={recipients} onClose={() => {}}/>
    </CampaignBindingsProvider>));
    await act(async () => container.querySelector('form')!.requestSubmit());
    check(recipients.length === 2 && requestedIds?.join(',') === recipients.join(','),
      'requesting a check from map selection addresses only the selected heroes');
    await act(async () => root.render(<CampaignBindingsProvider value={testBindings}><SendClue/></CampaignBindingsProvider>));
    check(!!container.querySelector('.clue-proof [data-style="letter"]'), 'the clue opens with a live letter proof');
    await act(async () => container.querySelector<HTMLInputElement>('.clue-formats label:last-child input')!.click());
    await act(async () => container.querySelector<HTMLButtonElement>('.shield-options button:last-child')!.click());
    check(!!container.querySelector('.clue-proof [data-style="engraving"]') && container.querySelector<HTMLButtonElement>('footer button')!.disabled,
      'changing the clue format updates the proof and private delivery requires recipients');
    await act(async () => container.querySelector<HTMLButtonElement>('.shield-heroes button')!.click());
    await act(async () => container.querySelector('form')!.requestSubmit());
    check(clue?.recipientCharacterIds?.join() === recipients[0] && clue?.presentation === 'engraving',
      'private engraving addresses only the hero selected by portrait');
    let savedIcon: string | undefined;
    await act(async () => root.render(<CreateEntry label="Criar poder" abilityIcons
      onCreate={(_name, _code, iconId) => { savedIcon = iconId; }} />));
    await act(async () => container.querySelector('button')!.click());
    const fire = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Fogo')!;
    await act(async () => fire.click());
    check(fire.getAttribute('aria-pressed') === 'true', 'the ability palette marks the selected symbol');
    container.querySelector('input')!.value = 'Segundo Fôlego';
    await act(async () => container.querySelector('form')!.requestSubmit());
    check(savedIcon === 'fire', 'creating a power saves the selected symbol');
    const ability = { name: 'Segundo Fôlego', imageUrl: 'portrait.png', iconId: savedIcon };
    await act(async () => root.render(<AbilityIcon ability={ability} resolveAssetUrl={url => url} />));
    check(!!container.querySelector('svg.lucide-flame'), 'an explicit symbol overrides artwork and the default technique symbol');
    await act(async () => root.render(<AbilityIcon ability={{ ...ability, iconId: undefined }} resolveAssetUrl={url => url} />));
    check(!!container.querySelector('img'), 'automatic mode restores the original ability artwork');
    await act(async () => { root.render(<StrictMode><Harness /></StrictMode>); });
    const initial = { ...renders };
    await act(async () => { setBindings((value) => ({ ...value, pings: [{ id: 'ping' } as CampaignContextValue['pings'][number]] })); });
    check(renders.session === initial.session && renders.action === initial.action && renders.dynamic === initial.dynamic,
      'unrelated pings do not rerender session, action or theme consumers');
    check(renders.pings > initial.pings, 'ping consumers update under StrictMode');
    const beforeRole = { ...renders };
    await act(async () => { setBindings((value) => ({ ...value, role: 'gm' })); });
    check(renders.session > beforeRole.session && renders.pings === beforeRole.pings, 'role changes update only their consumers');
    await act(async () => { setField('role'); });
    check(selectedValue === 'gm', 'changing selected keys reads the latest committed snapshot');
    await act(async () => { setBindings((value) => ({ ...value, role: 'player' })); });
    check(selectedValue === 'player', 'a changed selection subscribes to its new fields');
    const nextAction = (url: string = '') => `remote:${url}`;
    await act(async () => { setBindings((value) => ({ ...value, resolveAssetUrl: nextAction })); });
    check(selectedAction('asset') === 'remote:asset', 'consumers receive replaced actions without stale closures');
  } finally {
    await act(async () => { root.unmount(); });
    container.remove();
  }

  const movementContainer = document.createElement('div');
  document.body.appendChild(movementContainer);
  const movementRoot = createRoot(movementContainer);
  const emitted: Array<{ event: string; payload: { mapId: string; moves: Array<{ id: string; x: number; y: number }> } }> = [];
  const initialCampaign = campaignFixture();
  initialCampaign.maps[0].tokens = [tokenFixture('moving')];
  const mapId = initialCampaign.maps[0].id;
  let movement!: ReturnType<typeof useTokenMovement>;
  let currentCampaign = initialCampaign;
  function MovementHarness() {
    const [campaign, setCampaign] = useState(initialCampaign);
    const campaignRef = useRef(campaign);
    const socketRef = useRef({ connected: true, emit: (event: string, payload: typeof emitted[number]['payload']) => { emitted.push({ event, payload }); } } as unknown as Socket);
    movement = useTokenMovement({ campaignRef, setCampaign, socketRef });
    currentCampaign = campaign;
    return null;
  }
  await act(async () => { movementRoot.render(<StrictMode><MovementHarness /></StrictMode>); });
  try {
    await act(async () => {
      movement.setLocallyDraggedTokenIds(['moving']);
      movement.moveTokensLive(mapId, [{ id: 'moving', x: 3, y: 2 }]);
      movement.moveTokensLive(mapId, [{ id: 'moving', x: 4, y: 2 }]);
      movement.moveTokensLive(mapId, [{ id: 'moving', x: 5, y: 2 }], true);
    });
    check(currentCampaign.maps[0].tokens[0].x === 5, 'live movement immediately updates local coordinates');
    check(emitted.length === 2 && emitted[1].payload.moves[0].x === 5 && emitted.every((item) => item.event === 'token:move'),
      'rapid movement coalesces deltas and flushes the final drop without full snapshots');
    check(movement.locallyDraggedTokensRef.current.has('moving'), 'drag ownership is shared with snapshot reconciliation');
    await act(async () => { movement.moveTokensLive(mapId, [{ id: 'moving', x: 6, y: 2 }]); });
  } finally {
    await act(async () => { movementRoot.unmount(); });
    movementContainer.remove();
  }
  const countAfterUnmount = emitted.length;
  await new Promise((resolve) => setTimeout(resolve, 80));
  check(emitted.length === countAfterUnmount, 'unmount cancels the pending token-movement timer');
  await checkCombatActions(check);
  await checkSheetRolls(check);
  await checkSceneEffects(check);
  await checkTablePresentation(check);
  await checkLevelUpNotice(check);
  await checkSessionDesk(check);
  await checkMapControls(check);
  return passed;
}
