import {eventId} from '../../../utils/eventId';
import {heroFallOrigin,fallTarget,fallDice,fallRoll,featherChoice,featherOptions,landWithFeather,fallQueueView} from '../../../shared/featherFall';
import { hasFlight } from '../../../shared/flight';
import { useCallback, useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import {
  buildPreviewDiceForFormula,
} from '../../../shared/rulesEngine';
import type { CampaignState, FallDamagePrompt, MapToken, UserRole } from '../../../shared/types';
import { soundEngine } from '../../../utils/soundEngine';
import type { CombatActions, CombatSession, FlyingTokenSnapshot } from './types';

type Dependencies = CombatSession & CombatActions & {
  campaign: CampaignState;
  role: UserRole;
  isConnected: boolean;
  fallDamagePromptRef: MutableRefObject<FallDamagePrompt | null>;
  setFallDamagePrompt: (prompt: FallDamagePrompt | null) => void;
  scheduleTableAction?: (action: () => void, delay: number) => number;
  prevFlyingTokensRef: MutableRefObject<FlyingTokenSnapshot>;
};

export function useFallDamage({
  campaign,
  role,
  isConnected,
  campaignRef,
  roleRef,
  socketRef,
  updateCampaign,
  openManualRoll,
  sendRoll,
  pushCombatLog,
  showTacticalAlert,
  triggerSlashVfx,
  applyDamage,
  fallDamagePromptRef,
  setFallDamagePrompt,
  prevFlyingTokensRef,
  scheduleTableAction = (action, delay) => window.setTimeout(action, delay),
}: Dependencies) {
  const localQueue = useRef<FallDamagePrompt[]>([]);
  const emitFallDamagePrompt = useCallback((prompt: FallDamagePrompt | null, previousId = fallDamagePromptRef.current?.id) => {
    const socket = socketRef.current;
    if (socket?.connected) { socket.emit('fall:prompt', prompt, previousId); return; }
    if (socket) return;
    if (prompt) localQueue.current.push(prompt);
    else if (localQueue.current[0]?.id === previousId) localQueue.current.shift();
    const next=fallQueueView(localQueue.current,roleRef.current==='gm');
    fallDamagePromptRef.current = next;
    setFallDamagePrompt(next);
  }, [fallDamagePromptRef, setFallDamagePrompt, socketRef,roleRef]);

  const claimFall = (id: string, casterId?: string) => {
    const socket = socketRef.current;
    if (!socket) return Promise.resolve(fallDamagePromptRef.current?.id === id);
    if (!socket.connected) return Promise.resolve(false);
    return new Promise<boolean>(resolve => socket.timeout(8000).emit('fall:claim',id,casterId,
      (error:Error|null,accepted:boolean)=>{
        if(error && fallDamagePromptRef.current?.id===id)showTacticalAlert('Queda sem confirmação. Confira a conexão e o painel de queda.');
        resolve(!error && accepted);
      }));
  };
  const setTokenElevation = useCallback(
    (mapId: string, tokenId: string, nextElevationMeters: number) => {
      if(!Number.isFinite(nextElevationMeters))return;
      const clamped = Math.max(0, Math.min(120, Math.round(nextElevationMeters * 10) / 10));
      updateCampaign((prev) => ({
        ...prev,
        maps: prev.maps.map((m) =>
          m.id !== mapId
            ? m
            : {
                ...m,
                tokens: m.tokens.map((t) =>
                  t.id === tokenId ? { ...t, elevationMeters: clamped } : t
                ),
              }
        ),
      }));
    },
    [updateCampaign]
  );

  const triggerFallDamageCheck = useCallback(
    (tokenId: string, mapId?: string, reason?: string, landingHero?:string) => {
      const curr = campaignRef.current;
      const targetMap =
        curr.maps.find((m) => m.id === (mapId || curr.activeMapId)) || (!mapId ? curr.maps[0] : undefined);
      const tok = targetMap?.tokens.find((t) => t.id === tokenId);
      if (!targetMap || !tok) return;
      const heightMeters = Math.max(0, tok.elevationMeters || 0);
      if (heightMeters <= 0 && !landingHero) return;

      // Automatic loss of flight affects the shared sheet. Ground all its copies
      // in one update. Explicit GM drops still address just the chosen miniature.
      updateCampaign(prev=>({
        ...prev,
        maps:prev.maps.map(m=>{
          const lands=(t:MapToken)=>landingHero
            ? t.type==='character' && t.referenceId===landingHero
            : m.id===targetMap.id && t.id===tok.id;
          if(!m.tokens.some(t=>lands(t)&&t.elevationMeters))return m;
          return {...m,tokens:m.tokens.map(t=>lands(t)?{...t,elevationMeters:0}:t)};
        }),
      }));
      if(heightMeters<=0)return;

      // D&D 5e: 1d6 bludgeoning per 3m (10 ft), max 20d6
      const diceCount = fallDice(heightMeters);
      if (diceCount <= 0) {
        pushCombatLog({
          category: 'system',
          actorName: tok.name,
          actorKind: tok.type === 'character' ? 'hero' : tok.type === 'npc' ? 'npc' : 'monster',
          actorColor: tok.color,
          summary: `pousou de ${heightMeters}m sem sofrer dano de queda.`,
        });
        return;
      }

      const options=featherOptions(curr,{mapId:targetMap.id,tokenId:tok.id,heightMeters}).filter(o=>!o.blocked);
      const featherCasters=options.map(({hero})=>({id:hero.id,name:hero.name}));

      emitFallDamagePrompt({
        id: eventId('fall'),
        originalTarget:{type:tok.type,referenceId:tok.referenceId},
        mapId: targetMap.id,
        tokenId: tok.id,
        characterId: tok.type === 'character' ? tok.referenceId : undefined,
        name: tok.name,
        color: tok.color,
        heightMeters,
        diceCount,
        canFeatherFall:!!options.length, featherCasters,
        featherFallMpCost:options[0]?.cost,
        reason,
      });
    },
    [campaignRef, emitFallDamagePrompt, pushCombatLog, updateCampaign]
  );

  const rollFallDamageNow = useCallback(() => {
    const prompt = fallDamagePromptRef.current;
    if (!prompt || !fallTarget(campaignRef.current,prompt)) return;
    const formula = String(prompt.diceCount)+'d6';
    const prone=campaignRef.current.compendium.conditions.some(c=>c.id==='cond-caido');
    const char = prompt.characterId
      ? campaignRef.current.characters.find((c) => c.id === prompt.characterId)
      : undefined;
    openManualRoll({
      fallId:prompt.id,
      title: `Dano de Queda (${prompt.heightMeters}m) — ${prompt.name}`,
      subtitle: formula+' de Contusão'+(prone?' + condição Caído':''),
      formula,
      displayFormula: formula,
      previewDice: buildPreviewDiceForFormula(formula, 'normal'),
      rollerName: prompt.name,
      rollerColor: prompt.color,
      diceSkin: char?.diceSkin || 'blood',
      allowAdvantageToggle: false,
      advantageMode: 'normal',
      onExecute: async () => {
        const remote=!!socketRef.current;
        if (!await claimFall(prompt.id)) return;
        if(remote){
          soundEngine.playSfxPreset('dice');
        }else{
          if(fallDamagePromptRef.current?.id!==prompt.id || !fallTarget(campaignRef.current,prompt))return;
          const roll=fallRoll(campaignRef.current,prompt,roleRef.current);
          applyDamage(prompt.tokenId,roll.total,false,undefined,'Contusão',prone?'cond-caido':undefined,
            undefined,false,{mapId:prompt.mapId,eventId:prompt.id,duelImpactId:prompt.id});
          sendRoll(roll);
          emitFallDamagePrompt(null,prompt.id);
        }
        triggerSlashVfx(prompt.tokenId,'hit');
        soundEngine.playSfxPreset('impact');
      },
    });
  }, [applyDamage, campaignRef, emitFallDamagePrompt, fallDamagePromptRef, openManualRoll, roleRef, sendRoll, triggerSlashVfx]);

  const useFeatherFallReaction = useCallback(async (casterId: string) => {
    const prompt = fallDamagePromptRef.current;
    if (!prompt) return;
    const curr = campaignRef.current;
    const choice=featherChoice(curr,prompt,casterId);
    if(!choice){
      showTacticalAlert('Queda Suave indisponível. Confira a reação, o custo e a distância.');
      return;
    }
    const remote=!!socketRef.current;
    if (!await claimFall(prompt.id, casterId)) return;
    if(!remote){
      if(fallDamagePromptRef.current?.id!==prompt.id)return;
      updateCampaign(prev=>landWithFeather(prev,prompt,casterId));
      emitFallDamagePrompt(null,prompt.id);
    }
    soundEngine.playSfxPreset('magic');
  }, [campaignRef, emitFallDamagePrompt, fallDamagePromptRef, showTacticalAlert, socketRef, updateCampaign]);

  const dismissFallDamagePrompt = useCallback(() => {
    emitFallDamagePrompt(null);
  }, [emitFallDamagePrompt]);

  useEffect(()=>{
    if(socketRef.current || !localQueue.current.length)return;
    const kept=localQueue.current.filter(p=>fallTarget(campaign,p));
    if(kept.length===localQueue.current.length)return;
    localQueue.current=kept;
    const next=fallQueueView(kept,roleRef.current==='gm');
    fallDamagePromptRef.current=next;
    setFallDamagePrompt(next);
  },[campaign.maps,fallDamagePromptRef,roleRef,setFallDamagePrompt,socketRef]);

  // Watch for elevated tokens losing flight or dropping to 0 HP.
  useEffect(() => {
    const canHostCheck = socketRef.current ? isConnected && role==='gm' : true;
    const prevMap = prevFlyingTokensRef.current;
    const nextSnapshot: FlyingTokenSnapshot = new Map();
    const scheduledHeroes=new Set<string>();

    for (const m of campaign.maps) {
      for (const tok of m.tokens) {
        const linkedChar =
          tok.type === 'character' && tok.referenceId
            ? campaign.characters.find((c) => c.id === tok.referenceId)
            : undefined;
        const condIds = linkedChar ? linkedChar.activeConditionIds : tok.activeConditionIds || [];
        const isFlying = hasFlight(condIds, campaign.compendium.conditions);
        const elevation = tok.elevationMeters || 0;
        const hp = linkedChar ? linkedChar.hp : tok.hp;

        const key = JSON.stringify([m.id, tok.id, tok.type, tok.referenceId]);
        const prevEntry = prevMap.get(key);
        if (canHostCheck && prevEntry && elevation > 0) {
          const lostFlight = prevEntry.flying && !isFlying;
          const droppedToZero = prevEntry.hp > 0 && hp <= 0;
          if ((lostFlight || droppedToZero) && (!linkedChar || !scheduledHeroes.has(linkedChar.id))) {
            if(linkedChar)scheduledHeroes.add(linkedChar.id);
            const origin=linkedChar?heroFallOrigin(campaign,linkedChar.id):undefined;
            const source=origin?.token??tok;
            const sourceMap=origin?.mapId??m.id;
            const sourceKey=JSON.stringify([sourceMap,source.id,source.type,source.referenceId]);
            const reason = droppedToZero ? 'Caiu a 0 PV no ar!' : 'Perdeu a condição Voando no ar!';
            scheduleTableAction(() => {
              const latest = prevFlyingTokensRef.current.get(sourceKey);
              if (!latest || (latest.flying && latest.hp > 0)) return;
              const current=campaignRef.current.maps.find(map=>map.id===sourceMap)?.tokens.find(t=>t.id===source.id);
              if(current?.type!==tok.type || current.referenceId!==tok.referenceId)return;
              triggerFallDamageCheck(source.id,sourceMap,reason,linkedChar?.id);
            }, 60);
          }
        }
        nextSnapshot.set(key, { mapId: m.id, flying: isFlying, elevation, hp });
      }
    }
    prevFlyingTokensRef.current = nextSnapshot;
  }, [campaign.characters, campaign.compendium.conditions, campaign.maps, fallDamagePromptRef,
    isConnected, prevFlyingTokensRef, role, scheduleTableAction, triggerFallDamageCheck, socketRef, campaignRef]);

  return {
    setTokenElevation,
    triggerFallDamageCheck,
    rollFallDamageNow,
    useFeatherFallReaction,
    dismissFallDamagePrompt,
  };
}
