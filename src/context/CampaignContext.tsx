import {areaStrike,saveStrike} from '../shared/weaponRules';
import {useStrikeReels} from './campaign/useStrikeReels';
import { npcMana, npcManaError } from '../shared/npcMana';
import { collectTreasure } from '../shared/collectTreasure';
import { duelUnavailable } from '../shared/duelAvailability';
import { claimLoot, type LootClaim } from '../shared/lootClaims';
import {eventId as newEventId} from '../utils/eventId';
import {audience,planMessage,visibleMessage} from '../shared/chat';
import { forecast } from '../shared/rollForecast';
import { validDiceFormula } from '../shared/rulesEngine';
import {impactOf, type Impact} from '../shared/impact';
import {changeStage,type StageChange} from '../shared/spotlight';
import {useVoices} from './campaign/useVoices';
import {counterspellBlock} from '../shared/counterspell';
import {useImpacts} from './campaign/useImpacts';
import { duelProjectile, completedStrike, weaponAccess, weaponAttackFormula } from '../shared/weaponRules';
import { prepareMapArrival } from '../shared/mapArrival';
import { compatibleVersion, TABLE_VERSION, versionMessage } from '../shared/version';
import { findHelpRecipient, resolveJump } from '../shared/combatManeuvers';
import { applyXp, eligibleForPartyReward } from '../shared/partyRewards';
import { findShield, resolveLegendaryResistance, legendarySaveSnapshot, tacticalSaveDice, waitsForInspiration } from '../shared/tacticalSaves';
import { combatOnMap, switchCombatMap } from '../shared/mapCombat';
import { SavePromptQueue, upsertSaveHistory } from '../shared/savePromptQueue';
import { criticalCinematic } from '../shared/criticalCinematic';
import { applyChallengeCommand, recordChallengeRoll } from '../shared/skillChallenge';
import { completeQuest } from '../shared/partyRewards';
import { correctVitality } from '../shared/vitalityCorrection';
import type { GmTableCommand, VitalityRecord } from '../shared/types';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { publishCampaignSnapshot } from '../services/campaignTransport';
import { openAlertDialog, openConfirmDialog, openTextPrompt } from '../services/dialogs';
import { mergeSavedHeroLists, readLocalHeroVault, writeLocalHeroVault } from '../services/heroVaultStorage';
import {
  checkAbilityUsesRemaining,
  checkCharacterResource,
  decrementAbilityUse,
  deductCharacterResource,
  deductChargedInventoryItem,
} from '../shared/abilityResources';
import { reconcileCampaignSnapshot } from '../shared/campaignSync';
import type { CombatStats } from '../shared/combatMvp';
import {placeGroup} from '../shared/encounter';
import { addLateCombatants } from '../shared/lateCombatants';
import { flipAttackedNpcsToHostile, isOffensiveCondition } from '../shared/npcHostility';
import {
  applyBg3ReviveActionPenalty,
  applyCharacterRestToState,
  buildPreviewDiceForFormula,
  computeCharacterStats,
  computeSyntheticEntityStats,
  consumeCombatantEconomy,
  doesStepCrossWall,
  doesTokenCollideAt,
  evaluateFormula,
  evaluateLineOfSightAndCover,
  evaluateTacticalAttackModifiers,
  findNearestFreeGridCell,
  formatFormulaForDisplay,
  getCharacterAttacksPerAction,
  getCharacterCustomResourceState,
  getCombatantActionsRemaining,
  getConditionExtraEconomy,
  getEffectiveFlankingMode,
  getEffectiveTerrainCells,
  getEffectiveWallMeta,
  getGridSpanDistance,
  getHeroInspirationPoints,
  getToken3DDistance,
  getTokenPassivePerception,
  getTokensInsideTemplate,
  hasContinuousWallLineOfSight,
  isThinEdgeWall,
  isTokenHostileTo,
  isTokenIncapacitated,
  isTokenInsideAoE,
  getCastAreaTargets,
  getSpellAreaCells,
  describeDamage,
  isTokenNameHiddenFromPlayers,
  maskHiddenNamesInText,
  normalizeActionEconomyCost,
  normalizeHeroCharacter,
  parseAbilityDuration,
  parseAttackRangeMeters,
  duelReach,
  pickRandomPlayerColor,
  resolveDamageWithAffinities,
  resolveElementalSurfaceCombo,
  resolveFormulaVariablesToRaw,
  formatSigned,
  resolveViewedMapId,
  RollAdvantageMode,
  syncCampaignDerivedCharacterStats,
  validateTeleportDestination,
} from '../shared/rulesEngine';
import { createStarterCampaign } from '../shared/starterSeed';
import {
  normalizeAbilityKey,
  removeTrackedEffectsFromState,
  upsertTrackedEffectOnCharacter,
} from '../shared/trackedEffects';
import {
  ActionEconomyCost,
  ActiveDomainState,
  ActiveTrackedAbilityEffect,
  BattleScar,
  BattleScarKind,
  PixelStrikeCue,
  BlackFlashCinematicEvent,
  BossBannerState,
  CampaignState,
  CampaignSummary,
  CardRewardNotification,
  Character,
  ChatMessageEntry,
  CombatDuelState,
  CombatLogEntry,
  CombatMvpSummary,
  ConnectedPlayerInfo,
  CounterspellPrompt,
  CutInCinematicEvent,
  CutInStylePreset,
  DiceSkin,
  DomainThemePreset,
  ExecutionCinematicEvent,
  FallDamagePrompt,
  GmMapMarker,
  HandoutPayload,
  InitiativeCeremonyState,
  MapDrawingStroke,
  MapPointerState,
  MapProjectileVfx,
  MapToken,
  OpportunityAttackPrompt,
  PendingAttackChoice,
  PendingManualRoll,
  PlayerRequest,
  ProjectileVfxKind,
  RolledDieVisual,
  RollLogEntry,
  RpSpotlightEntry,
  RpSpotlightState,
  SavedHeroEntry,
  SecretPassageAlert,
  SkillCheckRequest,
  TacticalSavePrompt,
  TacticalSaveTargetEntry,
  ThemeMode,
  TokenSpeechEvent,
  UltimateSfxPreset,
  UserRole,
} from '../shared/types';
import { showSceneEffect, tokenCenter, type SceneEffect } from '../shared/sceneEffects';
import { detectProjectileKind } from '../utils/projectileKind';
import { resolveAbilitySfxPreset, soundEngine } from '../utils/soundEngine';
import type { FlyingTokenSnapshot } from './campaign/combat/types';
import { useCombatLifecycle } from './campaign/combat/useCombatLifecycle';
import { useCounterspell, type CheckAndTriggerCounterspell } from './campaign/combat/useCounterspell';
import { useDeathSaves } from './campaign/combat/useDeathSaves';
import { useFallDamage } from './campaign/combat/useFallDamage';
import type {
  CampaignContextValue,
  MapPing,
  NetworkAddress,
  RestBannerState,
  SlashVfxEvent,
  ThemeMusicBanner,
} from './campaign/types';
import { CampaignBindingsProvider } from './campaign/useCampaign';
import { reportReturn, type Recovery } from '../shared/sessionRecovery';
import { useTokenMovement } from './campaign/useTokenMovement';
export { triggerHeroJsonDownload } from '../services/heroVaultStorage';
export type {
  FloatingCombatVfx, MapPing, NetworkAddress, RestBannerState, SlashVfxEvent, ThemeMusicBanner,
} from './campaign/types';
export { useCampaign, useCampaignFields } from './campaign/useCampaign';

async function confirmAbilityConflictIfNeeded(
  char: Character | undefined,
  params: {
    abilityName: string;
    requiresConcentration?: boolean;
    singleTargetOnly?: boolean;
    newTargetTokenId?: string;
    newTargetName?: string;
  }
): Promise<{ proceed: boolean; effectsToClear: ActiveTrackedAbilityEffect[] }> {
  if (!char) return { proceed: true, effectsToClear: [] };
  const tracked = char.activeTrackedEffects || [];
  const key = normalizeAbilityKey(params.abilityName);
  const effectsToClear: ActiveTrackedAbilityEffect[] = [];

  // 1. Single-target exclusive check (same ability already active on another target)
  if (params.singleTargetOnly) {
    const existingSame = tracked.find((e) => e.abilityKey === key);
    if (existingSame && existingSame.targetTokenIds.length > 0) {
      const isDifferentTarget =
        !params.newTargetTokenId || !existingSame.targetTokenIds.includes(params.newTargetTokenId);
      if (isDifferentTarget) {
        const oldTargetsStr = existingSame.targetNames.join(', ') || 'alvo anterior';
        const newTargetLabel = params.newTargetName ? ` para ${params.newTargetName}` : '';
        const ok = await openConfirmDialog(
          `"${params.abilityName}" já está ativa em ${oldTargetsStr}. Deseja mover${newTargetLabel}? O efeito será removido do alvo anterior.`,
          'Trocar Alvo da Habilidade',
          { confirmLabel: 'Trocar Alvo', cancelLabel: 'Cancelar' }
        );
        if (!ok) return { proceed: false, effectsToClear: [] };
        effectsToClear.push(existingSame);
      }
    }
  }

  // 2. Concentration conflict check (already concentrating on a DIFFERENT spell)
  if (params.requiresConcentration && char.concentratingSpell) {
    const currentConcKey = normalizeAbilityKey(char.concentratingSpell);
    if (currentConcKey !== key) {
      const ok = await openConfirmDialog(
        `Você já está mantendo concentração em "${char.concentratingSpell}". Conjurar "${params.abilityName}" encerrará a concentração anterior e removerá seus efeitos ativos. Continuar?`,
        'Substituir Concentração',
        { confirmLabel: 'Substituir', cancelLabel: 'Cancelar' }
      );
      if (!ok) return { proceed: false, effectsToClear: [] };
      tracked
        .filter((e) => e.isConcentration && e.abilityKey !== key)
        .forEach((e) => {
          if (!effectsToClear.some((x) => x.abilityKey === e.abilityKey)) {
            effectsToClear.push(e);
          }
        });
    }
  }

  return { proceed: true, effectsToClear };
}

function getOrCreatePlayerId(): string {
  const existing = localStorage.getItem('rpg_player_id');
  if (existing) return existing;
  const fresh = `plr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  localStorage.setItem('rpg_player_id', fresh);
  return fresh;
}

export const CampaignProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [campaign, setCampaign] = useState<CampaignState>(() => createStarterCampaign());
  const [savedCampaigns, setSavedCampaigns] = useState<CampaignSummary[]>([]);
  const [savedHeroes, setSavedHeroes] = useState<SavedHeroEntry[]>(() => readLocalHeroVault());
  const [lastSavedHeroFeedback, setLastSavedHeroFeedback] = useState<{
    id: string;
    name: string;
    syncedAt: string;
  } | null>(null);
  const isRemoteTunnelSession =
    typeof window !== 'undefined' &&
    window.location.hostname.toLowerCase().includes('trycloudflare.com');
  const [inLobby, setInLobbyState] = useState<boolean>(true);
  const inLobbyRef = useRef<boolean>(inLobby);
  const [isGmHostSession, setIsGmHostSessionState] = useState<boolean>(() => {
    const saved = localStorage.getItem('rpg_role');
    return saved !== 'player';
  });
  const isGmHostSessionRef = useRef<boolean>(isGmHostSession);
  const setIsGmHostSession = useCallback((next: boolean) => {
    isGmHostSessionRef.current = next;
    setIsGmHostSessionState(next);
  }, []);

  const [connectionId, setConnectionId] = useState('');
  const [recovery, setRecovery] = useState<Recovery | null>(null);
  const deletedHeroIdsRef = useRef<Set<string>>(new Set());
  const lastChatCampaignIdRef = useRef<string>('');
  const resumeSpellRef = useRef<(id:string,effect: NonNullable<CounterspellPrompt['paidEffect']>) => void>(()=>{});
  const resumePaidDuelRef = useRef<() => void>(() => {});
  const pendingCounterspellActionRef = useRef<(() => void) | null>(null);
  const resetLocalEphemeralStateRef = useRef<(() => void) | null>(null);
  const setInLobby = useCallback((nextInLobby: boolean) => {
    if (nextInLobby) setRecovery(null);
    inLobbyRef.current = nextInLobby;
    const isGmOrHost = roleRef.current === 'gm' || isGmHostSessionRef.current;
    if (nextInLobby && isGmOrHost && socketRef.current?.connected) {
      socketRef.current.emit('room:gm-leave');
    } else if (!nextInLobby && isGmOrHost && socketRef.current?.connected) {
      socketRef.current.emit('room:gm-open');
    }
    setInLobbyState(nextInLobby);
  }, []);
  const [loading, setLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [connectedClients, setConnectedClients] = useState(1);
  const [connectedPlayers, setConnectedPlayers] = useState<ConnectedPlayerInfo[]>([]);
  const connectedPlayersRef = useRef<ConnectedPlayerInfo[]>([]);
  connectedPlayersRef.current = connectedPlayers;
  const [activeSecretPassage, setActiveSecretPassage] = useState<SecretPassageAlert | null>(null);
  const [networkAddresses, setNetworkAddresses] = useState<NetworkAddress[]>([]);
  const [publicTunnel, setPublicTunnel] = useState<{
    status: 'idle' | 'starting' | 'active' | 'error';
    url: string;
    error?: string;
  }>({ status: 'idle', url: '' });

  const [serverUrl, setServerUrlState] = useState<string>(() => {
    return localStorage.getItem('rpg_server_url') || '';
  });

  const [myPlayerId] = useState<string>(() => getOrCreatePlayerId());
  const [myPlayerName, setMyPlayerNameState] = useState<string>(() => {
    return localStorage.getItem('rpg_player_name') || 'Aventureiro';
  });
  const [myPlayerColor, setMyPlayerColorState] = useState<string>(() => {
    const saved = localStorage.getItem('rpg_player_color');
    if (saved) return saved;
    const picked = pickRandomPlayerColor();
    localStorage.setItem('rpg_player_color', picked);
    return picked;
  });

  const [theme, setThemeState] = useState<ThemeMode>('dark-fantasy');

  const [role, setRoleState] = useState<UserRole>(() => {
    const saved = localStorage.getItem('rpg_role');
    return saved === 'player' ? 'player' : 'gm';
  });

  const [activeCharacterId, setActiveCharacterIdState] = useState<string>(() => {
    return localStorage.getItem('rpg_active_char') || 'char-ragnar';
  });

  const [targetTokenId, setTargetTokenId] = useState<string | null>(null);
  const [advantageMode, setAdvantageMode] = useState<RollAdvantageMode>('normal');
  const [secretRoll, setSecretRoll] = useState(false);
  const [handouts, setHandouts] = useState<HandoutPayload[]>([]);
  const activeHandout = handouts[0] ?? null;
  const [latestRollForOverlay, setLatestRollForOverlay] = useState<RollLogEntry | null>(null);
  const lastShownOverlayRollIdRef = useRef<string | null>(null);
  const [recentRollToasts, setRecentRollToasts] = useState<RollLogEntry[]>([]);
  const [pendingManualRoll, setPendingManualRoll] = useState<PendingManualRoll | null>(null);
  const [activeAmbientName, setActiveAmbientName] = useState<string | null>(null);
  const [activeThemeBanner, setActiveThemeBanner] = useState<ThemeMusicBanner | null>(null);
  const [activeRestBanner, setActiveRestBanner] = useState<RestBannerState | null>(null);
  const dismissRestBanner = useCallback(() => setActiveRestBanner(null), []);
  const [pings, setPings] = useState<MapPing[]>([]);
  const {tokenSpeeches,speak}=useVoices(campaign.id,inLobby);
  const [tempDrawings, setTempDrawings] = useState<MapDrawingStroke[]>([]);
  const [activePointers, setActivePointers] = useState<Record<string, MapPointerState>>({});
  const [activeSkillCheck, setActiveSkillCheck] = useState<SkillCheckRequest | null>(null);
  const [fallDamagePrompt, setFallDamagePrompt] = useState<FallDamagePrompt | null>(null);
  const fallDamagePromptRef = useRef<FallDamagePrompt | null>(null);
  fallDamagePromptRef.current = fallDamagePrompt;
  useEffect(()=>{
    if(pendingManualRoll?.fallId && pendingManualRoll.fallId!==fallDamagePrompt?.id)
      setPendingManualRoll(prev=>prev?.id===pendingManualRoll.id?null:prev);
  },[pendingManualRoll,fallDamagePrompt]);
  const [counterspellPrompt, setCounterspellPrompt] = useState<CounterspellPrompt | null>(null);
  const counterspellPromptRef = useRef<CounterspellPrompt | null>(null);
  counterspellPromptRef.current = counterspellPrompt;
  useEffect(()=>{
    const cs=pendingManualRoll?.counterspell;
    if(!cs)return;
    const p=counterspellPrompt;
    const reactor=p?.reactors.find(r=>r.tokenId===cs.tokenId);
    if(!p || p.id!==cs.promptId || p.resolved || !reactor || counterspellBlock(campaign,p,reactor)){
      setPendingManualRoll(prev=>prev?.id===pendingManualRoll.id?null:prev);
    }
  },[campaign,counterspellPrompt,pendingManualRoll]);
  const [activeCutIn, setActiveCutIn] = useState<CutInCinematicEvent | null>(null);
  const activeCutInRef = useRef<CutInCinematicEvent | null>(null);
  activeCutInRef.current = activeCutIn;
  const cutInTimerRef = useRef<number | null>(null);
  const [activeBlackFlash, setActiveBlackFlash] = useState<BlackFlashCinematicEvent | null>(null);
  const blackFlashTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (blackFlashTimerRef.current) window.clearTimeout(blackFlashTimerRef.current);
  }, []);
  const seenBlackFlashIdsRef = useRef<Set<string>>(new Set());
  const playBlackFlashLocalRef = useRef<((evt: BlackFlashCinematicEvent) => void) | null>(null);
  const [activeExecution, setActiveExecution] = useState<ExecutionCinematicEvent | null>(null);
  const executionTimerRef = useRef<number | null>(null);
  const queuedExecutionRef = useRef<ExecutionCinematicEvent | null>(null);
  const launchExecutionLocalRef = useRef<((evt: ExecutionCinematicEvent) => void) | null>(null);
  const [sceneView, setSceneView] = useState<import('../shared/interlude').SceneView | null>(null);
  const [rpSpotlight, setRpSpotlight] = useState<RpSpotlightState>({ left: null, right: null });
  const rpSpotlightRef = useRef<RpSpotlightState>({ left: null, right: null });
  rpSpotlightRef.current = rpSpotlight;
  const triggerUltimateCutInRef = useRef<CampaignContextValue['triggerUltimateCutIn'] | null>(null);
  const checkAndTriggerCounterspellRef = useRef<CheckAndTriggerCounterspell | null>(null);
  const prevFlyingTokensRef = useRef<FlyingTokenSnapshot>(new Map());
  const [pendingRequests, setPendingRequests] = useState<PlayerRequest[]>([]);
  const [pendingHeroJoinRequest, setPendingHeroJoinRequest] = useState<PlayerRequest | null>(null);
  const [heroJoinFeedback, setHeroJoinFeedback] = useState<{
    status: 'approved' | 'rejected';
    message: string;
  } | null>(null);
  const [requestToast, setRequestToast] = useState<{
    id: string;
    label: string;
    approved: boolean;
  } | null>(null);
  const [activeReward, setActiveReward] = useState<CardRewardNotification | null>(null);
  const {floatingVfx,showImpact,stageImpact,finishImpact,resetImpacts}=useImpacts();
  const [slashVfx, setSlashVfx] = useState<SlashVfxEvent[]>([]);
  const [projectileVfx, setProjectileVfx] = useState<MapProjectileVfx[]>([]);
  const [screenShakeActive, setScreenShakeActive] = useState(false);
  const [screenShakeIntensity, setScreenShakeIntensity] = useState<'none' | 'light' | 'heavy'>('none');
  const [autoCameraFocus, setAutoCameraFocusState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('chronicle_auto_camera') !== '0';
    } catch {
      return true;
    }
  });
  const setAutoCameraFocus = useCallback((enabled: boolean) => {
    setAutoCameraFocusState(enabled);
    try {
      localStorage.setItem('chronicle_auto_camera', enabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, []);

  const [shockwaves, setShockwaves] = useState<
    Array<{ id: string; mapId: string; x: number; y: number; color: string; sizePx?: number }>
  >([]);
  const [cameraFocusSignal, setCameraFocusSignal] = useState<{
    id: string;
    mapId: string;
    x: number;
    y: number;
    label?: string;
  } | null>(null);

  const triggerScreenShake = useCallback((intensity: 'light' | 'heavy' = 'light') => {
    setScreenShakeActive(true);
    setScreenShakeIntensity(intensity);
    window.setTimeout(
      () => {
        setScreenShakeActive(false);
        setScreenShakeIntensity('none');
      },
      intensity === 'heavy' ? 500 : 300
    );
  }, []);

  const triggerShockwave = useCallback(
    (x: number, y: number, color = '#f59e0b', sizePx = 110, explicitMapId?: string) => {
      const mapId = explicitMapId || campaignRef.current.activeMapId;
      if (!mapId) return;
      const id = `sw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setShockwaves((prev) => [...prev.slice(-8), { id, mapId, x, y, color, sizePx }]);
      window.setTimeout(() => {
        setShockwaves((prev) => prev.filter((s) => s.id !== id));
      }, 760);
    },
    []
  );

  const launchExecutionLocal = useCallback(
    (evt: ExecutionCinematicEvent) => {
      if (inLobbyRef.current) return;
      if (executionTimerRef.current) {
        window.clearTimeout(executionTimerRef.current);
        executionTimerRef.current = null;
      }
      setActiveExecution(evt);
      soundEngine.playExecutionSfx(Boolean(evt.isBoss));
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) triggerScreenShake('heavy');
      const curCamp = campaignRef.current;
      const m =
        curCamp.maps.find((mp) => mp.id === evt.mapId) ||
        curCamp.maps.find((mp) => mp.id === curCamp.activeMapId);
      const tok = evt.victimTokenId
        ? m?.tokens.find((t) => t.id === evt.victimTokenId)
        : undefined;
      if (tok) {
        const cx = tok.x + (tok.size || 1) / 2;
        const cy = tok.y + (tok.size || 1) / 2;
        triggerShockwave(
          cx,
          cy,
          evt.isBoss ? '#f59e0b' : '#dc2626',
          evt.isBoss ? 220 : 155,
          m?.id
        );
      }
      executionTimerRef.current = window.setTimeout(
        () => setActiveExecution((cur) => (cur?.id === evt.id ? null : cur)),
        evt.isBoss ? 2850 : 2150
      );
    },
    [triggerScreenShake, triggerShockwave]
  );
  launchExecutionLocalRef.current = launchExecutionLocal;

  // Flush any Execution cinematic queued behind an Ultimate Cut-In as soon as the Cut-In finishes
  useEffect(() => {
    if (activeCutIn) return;
    const queued = queuedExecutionRef.current;
    if (!queued) return;
    queuedExecutionRef.current = null;
    const timer = window.setTimeout(() => {
      launchExecutionLocalRef.current?.(queued);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [activeCutIn]);

  const broadcastCameraFocus = useCallback((x: number, y: number, label?: string) => {
    const mapId = campaignRef.current.activeMapId;
    if (!mapId) return;
    const payload = {
      id: `cam-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      mapId,
      x,
      y,
      label,
    };
    if (socketRef.current?.connected) {
      socketRef.current.emit('camera:focus', payload);
    } else {
      setCameraFocusSignal(payload);
    }
  }, []);

  const [activeMvpSummary, setActiveMvpSummary] = useState<CombatMvpSummary | null>(null);
  const dismissMvpSummary = useCallback(() => setActiveMvpSummary(null), []);
  const combatStatsRef = useRef<CombatStats>({});
  const [mapBannerName, setMapBannerName] = useState<string | null>(null);
  const [pendingAttackChoice, setPendingAttackChoice] = useState<PendingAttackChoice | null>(null);
  const [tacticalAlert, setTacticalAlert] = useState<{ id: string; message: string } | null>(null);
  const [opportunityQueue, setOpportunityQueue] = useState<OpportunityAttackPrompt[]>([]);
  const opportunityQueueRef = useRef<OpportunityAttackPrompt[]>([]);
  opportunityQueueRef.current = opportunityQueue;
  const opportunityPrompt = opportunityQueue[0] || null;
  const [activeSavePrompt, setActiveSavePrompt] = useState<TacticalSavePrompt | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessageEntry[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const {pixelStrike,playStrike,clearReels,strikeReels}=useStrikeReels(campaign.id,inLobby,role);
  const [activeDuel, setActiveDuel] = useState<CombatDuelState | null>(null);
  const [initiativeCeremony, setInitiativeCeremony] = useState<InitiativeCeremonyState | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const emitSceneEffect = useCallback((effect: SceneEffect) => {
    showSceneEffect(effect);
    if (socketRef.current?.connected) socketRef.current.emit('vfx:scene', effect);
  }, []);
  const roleRef = useRef(role);
  const activeCharRef = useRef(activeCharacterId);
  const campaignRef = useRef(campaign);
  const { cancelPendingMoves, moveTokensLive, setLocallyDraggedTokenIds, locallyDraggedTokensRef } =
    useTokenMovement({ socketRef, campaignRef, setCampaign });
  const serverUrlRef = useRef(serverUrl);
  const prevMapIdRef = useRef<string>(campaign.activeMapId);
  const activeDuelRef = useRef<CombatDuelState | null>(null);
  const offlineSaveQueue = useRef(new SavePromptQueue());
  const activeSavePromptRef = useRef<TacticalSavePrompt | null>(null);
  const startConcentrationPromptRef = useRef<
    | ((payload: {
        tokenId: string;
        characterId?: string;
        name: string;
        spellName: string;
        dc: number;
        damageTaken: number;
        focusCheck?: TacticalSavePrompt['focusCheck'];
        eventId?: string;
      }) => void)
    | null
  >(null);
  const pendingAttackRef = useRef<PendingAttackChoice | null>(null);
  const hasPlayerCharRef = useRef<boolean>(false);

  const startDuelRef = useRef<((choice: PendingAttackChoice, tok: MapToken) => void) | null>(null);
  const startCombatFromMapRef = useRef<CampaignContextValue['startCombatFromMap'] | null>(null);
  const pendingAutoCombatOnSaveRef = useRef<{
    tokenId?: string;
    characterId?: string;
    actionCost?: ActionEconomyCost;
    reason?: string;
  } | null>(null);

  useEffect(() => {
    activeDuelRef.current = activeDuel;
  }, [activeDuel]);

  useEffect(() => {
    pendingAttackRef.current = pendingAttackChoice;
  }, [pendingAttackChoice]);

  useEffect(() => {
    roleRef.current = role;
  }, [role]);

  useEffect(() => {
    activeCharRef.current = activeCharacterId;
  }, [activeCharacterId]);

  useEffect(() => {
    campaignRef.current = campaign;
  }, [campaign]);

  useEffect(() => {
    serverUrlRef.current = serverUrl;
  }, [serverUrl]);

  useEffect(() => {
    inLobbyRef.current = inLobby;
  }, [inLobby]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('rpg_theme', theme);
  }, [theme]);

  // Isolated auto-dismiss timer so campaign:updated state patches never cancel the timeout
  useEffect(() => {
    if (!mapBannerName) return;
    const t = window.setTimeout(() => setMapBannerName(null), 2800);
    return () => window.clearTimeout(t);
  }, [mapBannerName]);

  const dismissMapBanner = useCallback(() => {
    setMapBannerName(null);
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
  }, []);

  const setRole = useCallback((next: UserRole) => {
    roleRef.current = next;
    setRoleState(next);
    localStorage.setItem('rpg_role', next);
  }, []);

  const setActiveCharacterId = useCallback((id: string) => {
    setActiveCharacterIdState(id);
    localStorage.setItem('rpg_active_char', id);
    const camp = campaignRef.current;
    const activeMap = camp.maps.find((m) => m.id === camp.activeMapId) || camp.maps[0];
    const charTok = activeMap?.tokens.find(
      (t) => t.type === 'character' && t.referenceId === id
    );
    if (charTok) {
      setTargetTokenId(charTok.id);
    } else if (roleRef.current === 'gm') {
      setTargetTokenId(null);
    }
  }, []);

  const setMyPlayerName = useCallback((name: string) => {
    setMyPlayerNameState(name);
    localStorage.setItem('rpg_player_name', name);
  }, []);

  const setServerUrl = useCallback((rawUrl: string) => {
    let cleaned = rawUrl.trim().replace(/\/+$/, '');
    if (cleaned && !cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
      cleaned = `http://${cleaned}`;
    }
    setServerUrlState(cleaned);
    localStorage.setItem('rpg_server_url', cleaned);
  }, []);

  const startPublicTunnel = useCallback(async () => {
    setPublicTunnel((prev) => ({ ...prev, status: 'starting', error: undefined }));
    try {
      const res = await fetch('/api/tunnel/start', { method: 'POST' });
      const data = await res.json();
      if (data?.status) {
        setPublicTunnel(data);
      }
    } catch (err) {
      setPublicTunnel({
        status: 'error',
        url: '',
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }, []);

  const stopPublicTunnel = useCallback(async () => {
    try {
      const res = await fetch('/api/tunnel/stop', { method: 'POST' });
      const data = await res.json();
      if (data?.status) setPublicTunnel(data);
      else setPublicTunnel({ status: 'idle', url: '' });
    } catch {
      setPublicTunnel({ status: 'idle', url: '' });
    }
  }, []);

  const resolveAssetUrl = useCallback(
    (url?: string) => {
      if (!url) return '';
      if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
        return url;
      }
      if (url.startsWith('/uploads/') && serverUrl) {
        return `${serverUrl}${url}`;
      }
      return url;
    },
    [serverUrl]
  );

  // Sync Domain Expansion music across ALL connected clients (and auto-restore when Domain ends)
  const activeDomainMusicSyncedRef = useRef<string>('');
  useEffect(() => {
    const rawUrl = !inLobby ? campaign.activeDomain?.musicUrl : undefined;
    const resolved = rawUrl ? resolveAssetUrl(rawUrl) : '';
    if (resolved) {
      if (resolved === activeDomainMusicSyncedRef.current) return;
      activeDomainMusicSyncedRef.current = resolved;
      const delayMs = activeCutInRef.current ? 2900 : 80;
      const timer = window.setTimeout(() => {
        if (activeDomainMusicSyncedRef.current === resolved && !inLobbyRef.current) {
          soundEngine.pushDomainMusic(resolved);
        }
      }, delayMs);
      return () => window.clearTimeout(timer);
    }
    if (activeDomainMusicSyncedRef.current) {
      activeDomainMusicSyncedRef.current = '';
      soundEngine.popDomainMusic();
    }
  }, [campaign.activeDomain?.musicUrl, inLobby, resolveAssetUrl]);

  // Locate player's single character STRICTLY by ownerPlayerId (never hijack another player's hero by matching playerName!)
  const myCharacter = campaign.characters.find((c) => c.ownerPlayerId === myPlayerId);
  useEffect(() => setHandouts([]), [campaign.id, role, myPlayerId, myCharacter?.id, inLobby]);
  const viewedMapId = resolveViewedMapId(campaign, role, myCharacter?.id);
  useEffect(resetImpacts,[resetImpacts,viewedMapId,campaign.id,inLobby]);

  const viewedCampaign = useMemo(() => viewedMapId === campaign.activeMapId ? campaign
    : { ...campaign, combat: combatOnMap(campaign, viewedMapId) }, [campaign, viewedMapId]);

  // Show cinematic location banner + arrival sound when the user's OWN viewed map changes
  useEffect(() => {
    if (!inLobby && viewedMapId && viewedMapId !== prevMapIdRef.current) {
      prevMapIdRef.current = viewedMapId;
      pendingAttackRef.current = null;
      setPendingAttackChoice(null);
      setTargetTokenId(null);
      const m = campaignRef.current.maps.find((x) => x.id === viewedMapId);
      if (m) {
        setMapBannerName(m.name);
        soundEngine.playSfxPreset('scene-transition');
      }
      return;
    }
    prevMapIdRef.current = viewedMapId;
  }, [viewedMapId, inLobby]);

  useEffect(() => {
    hasPlayerCharRef.current = Boolean(myCharacter);
    if (role === 'player' && myCharacter && activeCharacterId !== myCharacter.id) {
      setActiveCharacterId(myCharacter.id);
    }
  }, [role, myCharacter, activeCharacterId, setActiveCharacterId]);

  const refreshSavedCampaigns = useCallback(async () => {
    try {
      const res = await fetch('/api/campaigns');
      if (res.ok) {
        const data = (await res.json()) as { campaigns: CampaignSummary[] };
        setSavedCampaigns(data.campaigns || []);
      }
    } catch {
      // ignore
    }
  }, []);

  const savedHeroesRef = useRef<SavedHeroEntry[]>(savedHeroes);
  useEffect(() => {
    savedHeroesRef.current = savedHeroes;
  }, [savedHeroes]);

  const refreshSavedHeroes = useCallback(async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    let localServerList: SavedHeroEntry[] | null = null;
    let remoteServerList: SavedHeroEntry[] | null = null;

    try {
      const resLocal = await fetch('/api/characters/saved');
      if (resLocal.ok) {
        const data = (await resLocal.json()) as { characters: SavedHeroEntry[] };
        if (Array.isArray(data.characters)) localServerList = data.characters;
      }
    } catch {
      // ignore
    }

    const remoteBase = serverUrlRef.current?.trim().replace(/\/+$/, '');
    if (remoteBase && remoteBase !== origin) {
      try {
        const resRemote = await fetch(`${remoteBase}/api/characters/saved`);
        if (resRemote.ok) {
          const data = (await resRemote.json()) as { characters: SavedHeroEntry[] };
          if (Array.isArray(data.characters)) remoteServerList = data.characters;
        }
      } catch {
        // ignore
      }
    }

    const collected: SavedHeroEntry[][] = [];
    if (localServerList) collected.push(localServerList);
    if (remoteServerList) collected.push(remoteServerList);
    // Only fall back to localStorage cache when neither server responded (prevents resurrecting server-deleted heroes!)
    if (collected.length === 0) {
      collected.push(readLocalHeroVault());
    }

    const merged = mergeSavedHeroLists(...collected).filter(
      (h) => !deletedHeroIdsRef.current.has(h.id)
    );
    writeLocalHeroVault(merged);
    setSavedHeroes(merged);
  }, []);

  useEffect(() => {
    let mounted = true;
    const base = serverUrl || '';
    let receivedSnapshot = false;
    let interrupted: CampaignState | null = null;
    let session = '';
    setConnectionId('');
    setIsConnected(false);
    setRecovery(null);
    const initRole = roleRef.current === 'gm' || isGmHostSessionRef.current ? 'gm' : 'player';

    fetch(`${base}/api/campaign?version=${TABLE_VERSION}&role=${initRole}&playerId=${encodeURIComponent(myPlayerId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CampaignState | null) => {
        if (mounted && !receivedSnapshot && data && data.compendium) {
          const synced = syncCampaignDerivedCharacterStats(data);
          campaignRef.current = synced;
          setCampaign(synced);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });

    refreshSavedCampaigns();
    refreshSavedHeroes();

    fetch('/api/network-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((info) => {
        if (mounted && info?.addresses) {
          setNetworkAddresses(info.addresses);
        }
      })
      .catch(() => {});

    fetch('/api/tunnel/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((st) => {
        if (mounted && st?.status) {
          setPublicTunnel(st);
        }
      })
      .catch(() => {});

    const socketOpts = {
      auth: { version: TABLE_VERSION },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
      timeout: 25000,
    };
    const socket = base ? io(base, socketOpts) : io(socketOpts);
    socketRef.current = socket;
    setSceneView(null);
    socket.on('scene:view', view => { if (mounted) setSceneView(view); });

    socket.on('connect_error', (error: Error & { data?: { version?: string } }) => {
      if (!mounted || error.message !== 'VERSION_MISMATCH') return;
      setRecovery(null);
      if (!inLobbyRef.current || base) {
        resetLocalEphemeralStateRef.current?.();
        setServerUrl(''); serverUrlRef.current = '';
        setInLobbyState(true); inLobbyRef.current = true;
        void openAlertDialog(versionMessage(error.data?.version), 'Versões diferentes');
      }
    });
    socket.on('connect', () => {
      if (!mounted) return;
      setConnectionId(socket.id || '');
      if (interrupted) setRecovery(prev => prev && prev.phase !== 'back' ? {...prev,phase:'syncing'} : prev);
      if ((roleRef.current === 'gm' || isGmHostSessionRef.current) && !inLobbyRef.current) {
        socket.emit('room:gm-open');
      }
    });

    const countRetry = () => {
      if (mounted && interrupted) setRecovery(prev => prev && prev.phase !== 'back'
        ? {...prev,attempt:prev.attempt + 1,phase:'retrying'} : prev);
    };
    socket.io.on('reconnect_attempt', countRetry);
    socket.on('disconnect', () => {
      if (!mounted) return;
      setConnectionId('');
      setIsConnected(false);
      cancelPendingMoves();
      if (inLobbyRef.current) return;
      interrupted ??= campaignRef.current;
      setRecovery(prev => prev && prev.phase !== 'back'
        ? {...prev,phase:'retrying'} : {phase:'retrying',since:Date.now(),attempt:0});
    });

    socket.on('parcel:received', (p:{name:string;detail:string;heroId:string})=>{
      if(!mounted||inLobbyRef.current||!campaignRef.current.characters.some(h=>h.id===p.heroId && h.ownerPlayerId===myPlayerId))return;
      soundEngine.playSfxPreset('coin');
      showTacticalAlertRef.current?.('Você recebeu de '+p.name+' · '+p.detail);
    });

    socket.on('room:assigned', ({ characterId }: { characterId: string }) => {
      if (!mounted) return;
      pendingAttackRef.current = null;
      setPendingAttackChoice(null);
      setPendingManualRoll(null);
      setTargetTokenId(null);
      setPendingHeroJoinRequest(null);
      setActiveCharacterId(characterId);
    });

    const closeRoom = (payload?: { reason?: string; title?: string }) => {
      interrupted = null;
      setRecovery(null);
      if (!mounted) return;
      if (roleRef.current === 'player' && !isGmHostSessionRef.current && !inLobbyRef.current) {
        resetLocalEphemeralStateRef.current?.();
        setServerUrl('');
        serverUrlRef.current = '';
        setInLobbyState(true);
        inLobbyRef.current = true;
        openAlertDialog(
          payload?.reason || 'O Mestre saiu da mesa — a sala foi encerrada automaticamente.',
          payload?.title || 'Sala Encerrada'
        );
      }
    };
    socket.on('room:closed', closeRoom);

    socket.on('presence:count', (count: number) => {
      if (mounted) setConnectedClients(count);
    });

    socket.on('presence:list', (list: ConnectedPlayerInfo[]) => {
      if (mounted && Array.isArray(list)) setConnectedPlayers(list);
    });

    socket.on('characters:saved-updated', (serverList: SavedHeroEntry[]) => {
      if (!mounted || !Array.isArray(serverList)) return;
      const filtered = serverList.filter((h) => !deletedHeroIdsRef.current.has(h.id));
      writeLocalHeroVault(filtered);
      setSavedHeroes(filtered);
    });

    socket.on('tunnel:status', (st: { status: 'idle' | 'starting' | 'active' | 'error'; url: string; error?: string }) => {
      if (mounted && st?.status) setPublicTunnel(st);
    });

    socket.on('campaign:updated', (next: CampaignState, identity?: {identified:string; session:string}) => {
      if (mounted && next && next.compendium) {
        // Until presence is confirmed, the handshake only contains the anonymous view.
        const identified = Boolean(socket.id && identity?.identified === socket.id);
        if (interrupted && !identified) return;
        receivedSnapshot = true;
        setLoading(false);
        if (identified && identity) {
          setIsConnected(true);
          if (interrupted && !inLobbyRef.current && roleRef.current === 'player'
              && (interrupted.id !== next.id || (session && session !== identity.session))) {
            closeRoom({title:'Sessão encerrada',reason:'A sessão anterior terminou enquanto você estava sem conexão.'});
            return;
          }
          session = identity.session;
        }
        const synced = interrupted ? syncCampaignDerivedCharacterStats(next)
          : reconcileCampaignSnapshot(next, campaignRef.current, locallyDraggedTokensRef.current);
        if (interrupted) {
          if (!inLobbyRef.current) setRecovery(reportReturn(interrupted, synced, roleRef.current, myPlayerId));
          interrupted = null;
        }
        campaignRef.current = synced;
        setCampaign(synced);
      }
    });

    socket.on('passage:triggered', (alertPayload: SecretPassageAlert) => {
      if (!mounted || !alertPayload) return;
      if (roleRef.current === 'gm') {
        setActiveSecretPassage(alertPayload);
        soundEngine.playSfxPreset('magic');
        showTacticalAlertRef.current?.(
          `🚪 ${alertPayload.tokenName || 'Um herói'} pisou na passagem secreta "${alertPayload.markerTitle}"!`
        );
      }
    });

    socket.on(
      'token:moved',
      (payload: { mapId: string; moves: Array<{ id: string; x: number; y: number }> }) => {
        if (!mounted || !payload?.mapId || !Array.isArray(payload.moves) || payload.moves.length === 0) {
          return;
        }
        const moveById = new Map<string, { x: number; y: number }>();
        for (const mv of payload.moves) {
          if (!mv?.id || locallyDraggedTokensRef.current.has(mv.id)) continue;
          moveById.set(mv.id, { x: mv.x, y: mv.y });
        }
        if (moveById.size === 0) return;

        setCampaign((prev) => {
          let anyChanged = false;
          const nextMaps = prev.maps.map((m) => {
            if (m.id !== payload.mapId) return m;
            let mapChanged = false;
            const nextTokens = m.tokens.map((t) => {
              const mv = moveById.get(t.id);
              if (!mv || (t.x === mv.x && t.y === mv.y)) return t;
              mapChanged = true;
              anyChanged = true;
              return { ...t, x: mv.x, y: mv.y };
            });
            return mapChanged ? { ...m, tokens: nextTokens } : m;
          });
          if (!anyChanged) return prev;
          const nextState = { ...prev, maps: nextMaps };
          campaignRef.current = nextState;
          return nextState;
        });
      }
    );

    socket.on('roll:new', (entry: RollLogEntry) => {
      if (!mounted) return;
      // Sync rollLog incrementally so roll:send never overwrites combat economy / movement with a stale campaign snapshot
      setCampaign((prev) => {
        if (prev.rollLog.some((r) => r.id === entry.id)) return prev;
        const nextState = { ...prev, rollLog: [entry, ...prev.rollLog].slice(0, 120) };
        campaignRef.current = nextState;
        return nextState;
      });
      if (inLobbyRef.current) return;
      if (roleRef.current === 'player' && !hasPlayerCharRef.current) return;
      if (entry.isSecret && roleRef.current !== 'gm') return;

      const critical = criticalCinematic(entry, campaignRef.current.activeMapId);
      if (critical) window.setTimeout(() => {
        if (mounted) playBlackFlashLocalRef.current?.(critical);
      }, 720);

      const isMyRoll = Boolean(entry.rollerPlayerId && entry.rollerPlayerId === myPlayerId);
      if (isMyRoll) {
        if (activeDuelRef.current && !entry.saveDecision) return;
        if (
          entry.rolledDice &&
          entry.rolledDice.length > 0 &&
          lastShownOverlayRollIdRef.current !== entry.id
        ) {
          lastShownOverlayRollIdRef.current = entry.id;
          setLatestRollForOverlay(entry);
        }
        return;
      }
      // For other players' rolls, never hijack screen with fullscreen 3D dice — show a discreet corner toast instead
      if (entry.rolledDice?.length && (!activeDuelRef.current || entry.saveDecision)) soundEngine.playSfxPreset('dice');
      setRecentRollToasts((prev) => [
        ...prev.filter((r) => r.id !== entry.id).slice(-3),
        entry,
      ]);
      window.setTimeout(() => {
        setRecentRollToasts((prev) => prev.filter((r) => r.id !== entry.id));
      }, 4500);
    });

    socket.on('cinematic:strong-hit',(cue:PixelStrikeCue)=>{
      if(mounted && !inLobbyRef.current)playStrike(cue);
    });
    socket.on('duel:updated', (duel: CombatDuelState | null) => {
      if (!mounted) return;
      const previous = activeDuelRef.current;
      if (duel && (duel.id !== previous?.id || duel.phase !== previous.phase) &&
          !inLobbyRef.current && (roleRef.current === 'gm' || hasPlayerCharRef.current)) {
        if (duel.phase === 'rolling-attack' || duel.phase === 'rolling-damage') soundEngine.playSfxPreset('dice');
        if (duel.phase === 'attack-result' && previous?.id === duel.id && previous.phase === 'rolling-attack') {
          soundEngine.playSfxPreset(duel.hitSuccess ? 'sword' : 'shield');
        }
      }
      activeDuelRef.current = duel;
      setActiveDuel(duel);
    });

    socket.on('initiative:ceremony', (ceremony: InitiativeCeremonyState | null) => {
      if (!mounted) return;
      setInitiativeCeremony(ceremony);
    });

    socket.on('vfx:slash', (payload: { tokenId: string; kind: 'hit' | 'miss' | 'block' | 'heal' }) => {
      if (!mounted) return;
      const id = `svfx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setSlashVfx((prev) => [...prev, { ...payload, id }]);
      window.setTimeout(() => {
        setSlashVfx((prev) => prev.filter((x) => x.id !== id));
      }, 800);
    });

    socket.on('opportunity:queue', (queue: OpportunityAttackPrompt[]) => {
      if (mounted) setOpportunityQueue(queue);
    });

    socket.on('spell:ready',(id:string) => {
      socket.emit('spell:take',id,(effect:CounterspellPrompt['paidEffect']) => {
        if (effect) resumeSpellRef.current(id,effect);
      });
    });
    socket.on('duel:resume-paid', (id: string) => {
      if (roleRef.current === 'gm') window.setTimeout(() => { if (activeDuelRef.current?.id === id && activeDuelRef.current.deferredCostCommitted) resumePaidDuelRef.current(); }, 150);
    });
    socket.on('fall:prompt', (prompt: FallDamagePrompt | null) => {
      if (!mounted) return;
      fallDamagePromptRef.current = prompt;
      setFallDamagePrompt(prompt);
    });

    socket.on('counterspell:prompt', (prompt: CounterspellPrompt | null) => {
      if (!mounted) return;
      const previous = counterspellPromptRef.current;
      if (previous && (!prompt || (prompt.id === previous.id && prompt.resolved))) {
        const resume = pendingCounterspellActionRef.current;
        pendingCounterspellActionRef.current = null;
        if (resume && !prompt?.resolved?.countered && !previous.resolved) window.setTimeout(resume, 60);
      }
      counterspellPromptRef.current = prompt;
      setCounterspellPrompt(prompt);
    });

    socket.on('cinematic:cutin', (evt: CutInCinematicEvent | null) => {
      if (!mounted) return;
      if (cutInTimerRef.current) {
        window.clearTimeout(cutInTimerRef.current);
        cutInTimerRef.current = null;
      }
      setActiveCutIn(evt);
      if (evt) {
        const resolvedAudioUrl = evt.sfxUrl ? resolveAssetUrl(evt.sfxUrl) : undefined;
        const defaultSfx: UltimateSfxPreset =
          evt.sfxPreset ||
          (evt.style === 'dimension-rift'
            ? 'dimension-rift'
            : evt.style === 'persona-slash'
              ? 'anime-slash'
              : evt.domainTheme === 'sonic'
                ? 'sonic-boom'
                : 'bass-drop');
        soundEngine.playUltimateSfx(defaultSfx, resolvedAudioUrl);

        // Schedule Map Climax Impact right as the Cut-In dissolves back to the battlemap!
        cutInTimerRef.current = window.setTimeout(() => {
          setActiveCutIn((cur) => (cur?.id === evt.id ? null : cur));
          triggerScreenShake('heavy');
          const curCamp = campaignRef.current;
          const m =
            curCamp.maps.find((mp) => mp.id === evt.mapId) ||
            curCamp.maps.find((mp) => mp.id === curCamp.activeMapId);
          const tok =
            (evt.casterTokenId && m?.tokens.find((t) => t.id === evt.casterTokenId)) ||
            m?.tokens.find((t) => t.name === evt.actorName);
          if (tok) {
            const cx = tok.x + (tok.size || 1) / 2;
            const cy = tok.y + (tok.size || 1) / 2;
            triggerShockwave(cx, cy, evt.color || '#38bdf8', 190);
            window.setTimeout(() => triggerShockwave(cx, cy, '#ffffff', 120), 120);
          }
        }, 3150);
      }
    });

    socket.on('cinematic:blackflash', (evt: BlackFlashCinematicEvent | null) => {
      if (!mounted) return;
      if (!evt) {
        if (blackFlashTimerRef.current) {
          window.clearTimeout(blackFlashTimerRef.current);
          blackFlashTimerRef.current = null;
        }
        setActiveBlackFlash(null);
        return;
      }
      playBlackFlashLocalRef.current?.(evt);
    });

    socket.on('cinematic:execution', (evt: ExecutionCinematicEvent | null) => {
      if (!mounted) return;
      if (!evt) {
        queuedExecutionRef.current = null;
        if (executionTimerRef.current) {
          window.clearTimeout(executionTimerRef.current);
          executionTimerRef.current = null;
        }
        setActiveExecution(null);
        return;
      }
      if (inLobbyRef.current) return;
      // Queue behind active Ultimate Cut-In so Execution is never swallowed!
      if (activeCutInRef.current) {
        queuedExecutionRef.current = evt;
        return;
      }
      launchExecutionLocalRef.current?.(evt);
    });

    socket.on('spotlight:updated', (state: RpSpotlightState) => {
      if (!mounted) return;
      const safeState = state || { left: null, right: null };
      rpSpotlightRef.current = safeState;
      setRpSpotlight(safeState);
    });

    socket.on('save-prompt:updated', (prompt: TacticalSavePrompt | null) => {
      if (!mounted) return;
      activeSavePromptRef.current = prompt;
      setActiveSavePrompt(prompt);
    });

    socket.on('chat:new', (msg: ChatMessageEntry) => {
      if (!mounted || !msg?.id) return;
      if(!visibleMessage(msg,myPlayerId,roleRef.current==='gm'))return;
      setChatMessages((prev) =>
        prev.some((m) => m.id === msg.id) ? prev : [...prev, msg].slice(-150)
      );
      if (msg.senderPlayerId !== myPlayerId) {
        setUnreadChatCount((c) => c + 1);
      }
    });

    socket.on(
      'concentration:trigger',
      (payload: {
        tokenId: string;
        characterId?: string;
        name: string;
        spellName: string;
        dc: number;
        damageTaken: number;
        focusCheck?: TacticalSavePrompt['focusCheck'];
        eventId?: string;
      }) => {
        if (!mounted) return;
        // Deterministic single initiator to prevent GM & Player racing with duplicate Save Prompt IDs!
        const ownerConnected = Boolean(
          payload.characterId &&
            connectedPlayersRef.current.some(
              (p) => p.role === 'player' && p.characterId === payload.characterId
            )
        );
        const isTargetPlayer = Boolean(
          roleRef.current === 'player' &&
            payload.characterId &&
            payload.characterId === activeCharRef.current
        );
        const shouldInitiate = ownerConnected
          ? isTargetPlayer
          : roleRef.current === 'gm' || isTargetPlayer;
        if (!shouldInitiate) return;
        if (!payload.eventId && activeSavePromptRef.current?.kind === 'concentration' && activeSavePromptRef.current.targets.some((t) => t.tokenId === payload.tokenId)) {
          return;
        }
        startConcentrationPromptRef.current?.(payload);
      }
    );

    socket.on('floating:vfx',(impact:Impact)=>{
      if(mounted && !inLobbyRef.current)showImpact(impact);
    });

    socket.on('rest:banner', (banner: RestBannerState) => {
      if (!mounted || !banner?.id) return;
      setActiveRestBanner(banner);
      soundEngine.playSfxPreset('campfire');
      window.setTimeout(() => {
        setActiveRestBanner((curr) => (curr?.id === banner.id ? null : curr));
      }, 4200);
    });

    socket.on('vfx:scene', showSceneEffect);
    socket.on('vfx:projectile', (proj: MapProjectileVfx) => {
      if (!mounted || !proj?.id) return;
      setProjectileVfx((prev) => [...prev, proj]);
      if (proj.isCrit) {
        setScreenShakeActive(true);
        setScreenShakeIntensity('heavy');
        window.setTimeout(() => {
          setScreenShakeActive(false);
          setScreenShakeIntensity('none');
        }, 520);
        soundEngine.playSfxPreset('crit');
        if (proj.toX !== undefined && proj.toY !== undefined) {
          triggerShockwave(proj.toX, proj.toY, '#facc15', 145);
        }
      }
      window.setTimeout(() => {
        setProjectileVfx((prev) => prev.filter((p) => p.id !== proj.id));
      }, 1300);
    });

    socket.on('combat:mvp-summary', (summary: CombatMvpSummary) => {
      if (!mounted || !summary?.id) return;
      setActiveMvpSummary(summary);
      soundEngine.playSfxPreset('levelup');
    });

    socket.on('pointer:bulk', (list: MapPointerState[]) => {
      if (!mounted) return;
      const rec: Record<string, MapPointerState> = {};
      list.forEach((p) => {
        rec[p.playerId] = p;
      });
      setActivePointers(rec);
    });

    socket.on('pointer:update', (pointer: MapPointerState) => {
      if (!mounted) return;
      setActivePointers((prev) => ({ ...prev, [pointer.playerId]: pointer }));
    });

    socket.on('pointer:remove', (playerId: string) => {
      if (!mounted) return;
      setActivePointers((prev) => {
        const copy = { ...prev };
        delete copy[playerId];
        return copy;
      });
    });

    socket.on('check:updated', (reqState: SkillCheckRequest | null) => {
      if (!mounted) return;
      setActiveSkillCheck(reqState);
    });

    socket.on('request:list', (list: PlayerRequest[]) => {
      if (!mounted) return;
      const safeList = list || [];
      setPendingRequests(safeList);
      if (roleRef.current === 'player') {
        const myPending =
          safeList.find(
            (r) =>
              (r.type === 'claim-hero' || r.type === 'import-hero') &&
              r.requesterPlayerId === myPlayerId
          ) || null;
        setPendingHeroJoinRequest(myPending);
      } else if (
        safeList.some((r) => r.type === 'claim-hero' || r.type === 'import-hero')
      ) {
        soundEngine.playSfxPreset('dice');
      }
    });

    socket.on(
      'request:resolved',
      (res: {
        type?: PlayerRequest['type'];
        requesterPlayerId?: string;
        characterId: string;
        characterName: string;
        label: string;
        approved: boolean;
      }) => {
        if (!mounted) return;
        if (
          roleRef.current === 'player' &&
          (res.type === 'claim-hero' || res.type === 'import-hero') &&
          res.requesterPlayerId === myPlayerId
        ) {
          setPendingHeroJoinRequest(null);
          if (res.approved) {
            setActiveCharacterId(res.characterId);
            setHeroJoinFeedback({
              status: 'approved',
              message: `O Mestre permitiu sua entrada como ${res.characterName}!`,
            });
            soundEngine.playSfxPreset('heal');
            const id = `rtoast-${Date.now()}`;
            setRequestToast({
              id,
              label: `Entrada permitida: ${res.characterName}`,
              approved: true,
            });
            window.setTimeout(() => {
              setRequestToast((curr) => (curr?.id === id ? null : curr));
            }, 4200);
          } else {
            setHeroJoinFeedback({
              status: 'rejected',
              message: `O Mestre não permitiu sua entrada como ${res.characterName}. Escolha outro herói ou crie um novo.`,
            });
          }
          return;
        }
        if (roleRef.current === 'player' && res.characterId === activeCharRef.current) {
          const id = `rtoast-${Date.now()}`;
          setRequestToast({ id, label: res.label, approved: res.approved });
          if (res.approved) soundEngine.playSfxPreset('heal');
          window.setTimeout(() => {
            setRequestToast((curr) => (curr?.id === id ? null : curr));
          }, 4200);
        }
      }
    );

    socket.on('reward:received', (reward: CardRewardNotification) => {
      if (!mounted) return;
      if (
        roleRef.current === 'player' &&
        reward.targetCharacterId &&
        reward.targetCharacterId !== activeCharRef.current
      ) {
        return;
      }
      setActiveReward(reward);
      soundEngine.playSfxPreset('heal');
    });

    socket.on(
      'camera:focus',
      (payload: { id: string; mapId: string; x: number; y: number; label?: string }) => {
        if (!mounted) return;
        setCameraFocusSignal(payload);
      }
    );

    socket.on('handout:received', (handout: HandoutPayload) => {
      if (!mounted || inLobbyRef.current) return;
      if (roleRef.current === 'player') {
        const myChar = campaignRef.current.characters.find((c) => c.id === activeCharRef.current);
        if (handout.recipientCharacterIds && handout.recipientCharacterIds.length > 0) {
          if (!myChar || !handout.recipientCharacterIds.includes(myChar.id)) {
            return;
          }
        } else if (handout.targetPlayerName) {
          if (
            !myChar ||
            (myChar.playerName.toLowerCase() !== handout.targetPlayerName.toLowerCase() &&
              myChar.name.toLowerCase() !== handout.targetPlayerName.toLowerCase())
          ) {
            return;
          }
        }
      }
      setHandouts(prev => prev.some(c => c.id === handout.id) ? prev : [...prev, handout]);
    });

    socket.on(
      'sound:play',
      (payload: {
        action: 'ambient' | 'sfx' | 'stop-ambient';
        presetKey: string;
        name: string;
        customUrl?: string;
      }) => {
        if (!mounted) return;
        const resolvedUrl =
          payload.customUrl && payload.customUrl.startsWith('/uploads/') && serverUrlRef.current
            ? `${serverUrlRef.current}${payload.customUrl}`
            : payload.customUrl;

        if (payload.action === 'stop-ambient') {
          soundEngine.stopAmbient();
          setActiveAmbientName(null);
        } else if (payload.action === 'ambient') {
          setActiveAmbientName(payload.name);
          if (resolvedUrl) {
            soundEngine.playCustomUrl(resolvedUrl, true);
          } else {
            soundEngine.playAmbientPreset(payload.presetKey);
          }
        } else {
          if (resolvedUrl) {
            soundEngine.playCustomUrl(resolvedUrl, false);
          } else {
            soundEngine.playSfxPreset(payload.presetKey);
          }
        }
      }
    );

    socket.on(
      'music:theme-playing',
      (payload: { characterName: string; characterColor: string; title: string; url: string }) => {
        if (!mounted) return;
        const resolvedUrl =
          payload.url.startsWith('/uploads/') && serverUrlRef.current
            ? `${serverUrlRef.current}${payload.url}`
            : payload.url;
        setActiveAmbientName(`Tema: ${payload.characterName}`);
        soundEngine.playCustomUrl(resolvedUrl, true);
        const bannerId = `tb-${Date.now()}`;
        setActiveThemeBanner({
          id: bannerId,
          characterName: payload.characterName,
          characterColor: payload.characterColor,
          title: payload.title,
        });
        window.setTimeout(() => {
          setActiveThemeBanner((curr) => (curr?.id === bannerId ? null : curr));
        }, 5000);
      }
    );

    socket.on('map:ping', (payload: Omit<MapPing, 'id'>) => {
      if (!mounted) return;
      const id = `ping-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setPings((prev) => [...prev.slice(-7), { ...payload, id }]);
      window.setTimeout(() => {
        setPings((prev) => prev.filter((p) => p.id !== id));
      }, payload.signal ? 5500 : 1250);
    });

    socket.on('token:speech', (payload: TokenSpeechEvent) => {
      if (!mounted || !payload?.id || !payload?.tokenId) return;
      if(!inLobbyRef.current)speak(payload);
    });

    socket.on('map:draw', (stroke: MapDrawingStroke) => {
      if (!mounted || !stroke?.id || !stroke?.mapId || !Array.isArray(stroke.points)) return;
      setTempDrawings((prev) => [...prev.filter((d) => d.id !== stroke.id).slice(-45), stroke]);
      window.setTimeout(() => {
        setTempDrawings((prev) => prev.filter((d) => d.id !== stroke.id));
      }, 8200);
    });

    socket.on('map:draw-clear', (payload: { mapId: string }) => {
      if (!mounted || !payload?.mapId) return;
      setTempDrawings((prev) => prev.filter((d) => d.mapId !== payload.mapId));
    });

    return () => {
      mounted = false;
      socket.io.off('reconnect_attempt',countRetry);
      socket.disconnect();
    };
  }, [serverUrl, refreshSavedCampaigns, refreshSavedHeroes, cancelPendingMoves]);

  useEffect(() => {
    if (!connectionId || socketRef.current?.id !== connectionId) return;
    const controlledChar = role === 'player' ? myCharacter : undefined;
    socketRef.current.emit('presence:identify', {
      playerId: myPlayerId,
      playerName: role === 'gm' ? campaign.gmName || 'Mestre' : myPlayerName || 'Aventureiro',
      playerColor:
        role === 'gm'
          ? '#f59e0b'
          : myCharacter?.playerColor || myPlayerColor || '#38bdf8',
      role,
      inLobby,
      characterId: role === 'player' ? controlledChar?.id : undefined,
      characterName: role === 'player' ? controlledChar?.name : undefined,
    });
  }, [
    connectionId,
    inLobby,
    myPlayerId,
    myPlayerName,
    myPlayerColor,
    role,
    myCharacter?.id,
    myCharacter?.name,
    myCharacter?.playerColor,
    activeCharacterId,
    campaign.gmName,
  ]);

  const autoSyncTimerRef = useRef<number | null>(null);

  useEffect(()=>()=>{
    if(autoSyncTimerRef.current!==null)window.clearTimeout(autoSyncTimerRef.current);
  },[serverUrl,campaign.id,inLobby]);

  const persistHeroToVault = useCallback(
    async (char: Character, opts?: { silent?: boolean; localMirror?:boolean }) => {
      const now = new Date().toISOString();
      const vaultId = char.vaultId || char.id;
      const stampedChar: Character = {
        ...char,
        vaultId,
        lastSyncedAt: now,
      };
      const newEntry: SavedHeroEntry = {
        id: vaultId,
        character: stampedChar,
        savedAt: now,
        updatedAt: now,
        originCampaignId: campaignRef.current.id,
        originCampaignName: campaignRef.current.name,
      };

      setSavedHeroes((prev) => {
        const existing = prev.find((x) => x.id === vaultId);
        const merged = mergeSavedHeroLists(prev, [
          { ...newEntry, savedAt: existing?.savedAt || now },
        ]);
        writeLocalHeroVault(merged);
        return merged;
      });

      const payload = JSON.stringify({
        character: stampedChar,
        originCampaignId: campaignRef.current.id,
        originCampaignName: campaignRef.current.name,
      });

      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      // Campaign persistence already updates the host vault in order. Only mirror to a distinct local vault.
      if(opts?.localMirror&&(!serverUrlRef.current||serverUrlRef.current.replace(/\/+$/, '')===origin))return;
      try {
        await fetch('/api/characters/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
        });
      } catch {
        // ignore
      }

      const remoteBase = serverUrlRef.current?.trim().replace(/\/+$/, '');
      if (!opts?.localMirror && remoteBase && remoteBase !== origin) {
        try {
          await fetch(`${remoteBase}/api/characters/save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
          });
        } catch {
          // ignore
        }
      }

      if (!opts?.silent) {
        setLastSavedHeroFeedback({ id: vaultId, name: char.name, syncedAt: now });
        window.setTimeout(() => {
          setLastSavedHeroFeedback((curr) => (curr?.syncedAt === now ? null : curr));
        }, 3200);
      }
    },
    []
  );

  const undoHistoryRef = useRef<CampaignState[]>([]);
  const lastUndoPushMsRef = useRef<number>(0);
  const [undoCount, setUndoCount] = useState(0);

  const pushUndoSnapshot = useCallback((snapshot: CampaignState, force = false) => {
    if (roleRef.current !== 'gm') return;
    const now = Date.now();
    if (!force && now - lastUndoPushMsRef.current < 450) return;
    lastUndoPushMsRef.current = now;
    try {
      const cloned = JSON.parse(JSON.stringify(snapshot)) as CampaignState;
      undoHistoryRef.current = [...undoHistoryRef.current.slice(-14), cloned];
      setUndoCount(undoHistoryRef.current.length);
    } catch {
      // ignore clone errors
    }
  }, []);

  const pushCombatLogRef = useRef<
    ((entry: Omit<CombatLogEntry, 'id' | 'timestamp'>) => void) | null
  >(null);
  const showTacticalAlertRef = useRef<((message: string) => void) | null>(null);

  const resetLocalEphemeralState = useCallback(() => {
    undoHistoryRef.current = [];
    setUndoCount(0);
    clearReels();
    resetImpacts();
    activeDuelRef.current = null;
    setActiveDuel(null);
    offlineSaveQueue.current = new SavePromptQueue();
    activeSavePromptRef.current = null;
    setActiveSavePrompt(null);
    fallDamagePromptRef.current = null;
    setFallDamagePrompt(null);
    counterspellPromptRef.current = null;
    setCounterspellPrompt(null);
    pendingCounterspellActionRef.current = null;
    pendingAttackRef.current = null;
    setPendingAttackChoice(null);
    setPendingManualRoll(null);
    setTargetTokenId(null);
    setHandouts([]);
    setActiveSecretPassage(null);
    setActiveSkillCheck(null);
    setOpportunityQueue([]);
    setActiveCutIn(null);
    if (blackFlashTimerRef.current) window.clearTimeout(blackFlashTimerRef.current);
    setActiveBlackFlash(null);
    setActiveExecution(null);
    setActiveMvpSummary(null);
    setActiveAmbientName(null);
    setLatestRollForOverlay(null);
    setRecentRollToasts([]);
    combatStatsRef.current = {};
    prevFlyingTokensRef.current = new Map();
    soundEngine.stopAmbient();
  }, []);
  resetLocalEphemeralStateRef.current = resetLocalEphemeralState;

  const updateCampaign = useCallback(
    (updater: (prev: CampaignState) => CampaignState) => {
      if (socketRef.current && !socketRef.current.connected) { showTacticalAlertRef.current?.('Conexão interrompida. Aguarde a reconexão para alterar a mesa.'); return; }
      const prev = campaignRef.current;
      const view = resolveViewedMapId(prev, roleRef.current, prev.characters.find(c => c.ownerPlayerId === myPlayerId)?.id);
      const local = view === prev.activeMapId ? prev : { ...prev, combat: combatOnMap(prev, view) };
      const change = updater(local);
      if (change === local) return;
      const updatedRaw = local === prev ? change : { ...change, combat: prev.combat };

      pushUndoSnapshot(prev);
      const { next, announcements: lateJoinAnnouncements } = addLateCombatants(
        prev, syncCampaignDerivedCharacterStats(switchCombatMap(prev, updatedRaw), prev)
      );

      // Synchronous ref update + pure React state commit (StrictMode-safe: zero side effects inside setCampaign!)
      campaignRef.current = next;
      setCampaign(next);

      publishCampaignSnapshot(next, socketRef.current, serverUrlRef.current, fetch, prev);

      const knownIds = new Set(savedHeroesRef.current.map((h) => h.id));
      const charsToSync = next.characters.filter(
        (ch) =>
          !deletedHeroIdsRef.current.has(ch.vaultId || ch.id) &&
          (Boolean(ch.vaultId) || knownIds.has(ch.id))
      );
      if(autoSyncTimerRef.current!==null)window.clearTimeout(autoSyncTimerRef.current);
      if (charsToSync.length > 0) {
        const ids=new Set(charsToSync.map(h=>h.id));
        autoSyncTimerRef.current = window.setTimeout(() => {
          autoSyncTimerRef.current=null;
          const latest=campaignRef.current;
          if(latest.id!==next.id)return;
          for(const h of latest.characters){
            if(ids.has(h.id)&&!deletedHeroIdsRef.current.has(h.vaultId||h.id)){
              persistHeroToVault(h,{silent:true,localMirror:true}).catch(()=>{});
            }
          }
        }, 800);
      }

      if (lateJoinAnnouncements.length > 0) {
        window.setTimeout(() => {
          lateJoinAnnouncements.forEach((ann) => {
            if (ann.isHidden && roleRef.current !== 'gm') return;
            const bonusText = ann.bonus >= 0 ? `+${ann.bonus}` : `${ann.bonus}`;
            const msg = `⚔️ ${ann.name} entrou no combate! Iniciativa: ${ann.total} (1d20=${ann.d20} ${bonusText})`;
            if (!ann.isHidden) {
              pushCombatLogRef.current?.({
                category: 'system',
                actorName: ann.name,
                actorKind: ann.kind,
                actorColor: ann.color,
                summary: `entrou no combate com Iniciativa ${ann.total} (1d20=${ann.d20} ${bonusText})`,
              });
            }
            showTacticalAlertRef.current?.(msg);
          });
        }, 40);
      }
    },
    [myPlayerId, persistHeroToVault, pushUndoSnapshot]
  );

  const undoLastAction = useCallback(() => {
    if (roleRef.current !== 'gm' || undoHistoryRef.current.length === 0) return;
    if (socketRef.current && !socketRef.current.connected) { showTacticalAlertRef.current?.('Conexão interrompida. Aguarde a reconexão para alterar a mesa.'); return; }
    const previous = undoHistoryRef.current[undoHistoryRef.current.length - 1];
    undoHistoryRef.current = undoHistoryRef.current.slice(0, -1);
    setUndoCount(undoHistoryRef.current.length);
    const restored = syncCampaignDerivedCharacterStats(previous);
    setCampaign(restored);
    publishCampaignSnapshot(restored, socketRef.current, serverUrlRef.current);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (roleRef.current !== 'gm') return;
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (undoHistoryRef.current.length > 0) {
        e.preventDefault();
        undoLastAction();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undoLastAction]);

  const setCharacterNextAttackOverride = useCallback(
    (characterId: string, override: 'advantage' | 'disadvantage' | null) => {
      updateCampaign((prev) => ({
        ...prev,
        characters: prev.characters.map((c) =>
          c.id === characterId
            ? {
                ...c,
                nextAttackRollOverride: c.nextAttackRollOverride === override ? null : override,
              }
            : c
        ),
      }));
    },
    [updateCampaign]
  );

  const saveCharacterToVault = useCallback(
    async (char: Character, opts?: { silent?: boolean }) => {
      await persistHeroToVault(char, opts);
      // Stamp vaultId on campaign character if not yet linked so future edits auto-sync
      if (!char.vaultId) {
        const targetVaultId = char.id;
        const inCamp = campaignRef.current.characters.some((c) => c.id === char.id);
        if (inCamp) {
          updateCampaign((prev) => ({
            ...prev,
            characters: prev.characters.map((c) =>
              c.id === char.id
                ? { ...c, vaultId: targetVaultId, lastSyncedAt: new Date().toISOString() }
                : c
            ),
          }));
        }
      }
    },
    [persistHeroToVault, updateCampaign]
  );

  const deleteSavedHero = useCallback(async (heroId: string) => {
    deletedHeroIdsRef.current.add(heroId);
    setSavedHeroes((prev) => {
      const next = prev.filter((h) => h.id !== heroId);
      writeLocalHeroVault(next);
      return next;
    });
    try {
      await fetch(`/api/characters/saved/${encodeURIComponent(heroId)}`, {
        method: 'DELETE',
      });
    } catch {
      // ignore
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const remoteBase = serverUrlRef.current?.trim().replace(/\/+$/, '');
    if (remoteBase && remoteBase !== origin) {
      try {
        await fetch(`${remoteBase}/api/characters/saved/${encodeURIComponent(heroId)}`, {
          method: 'DELETE',
        });
      } catch {
        // ignore
      }
    }
  }, []);

  const clearHeroJoinFeedback = useCallback(() => {
    setHeroJoinFeedback(null);
  }, []);

  const cancelHeroJoinRequest = useCallback(() => {
    setPendingHeroJoinRequest((curr) => {
      if (socketRef.current?.connected) {
        socketRef.current.emit('request:cancel', {
          requestId: curr?.id,
          requesterPlayerId: myPlayerId,
        });
      }
      return null;
    });
  }, [myPlayerId]);

  const importSavedHeroIntoCampaign = useCallback(
    (rawHero: Character) => {
      const camp = campaignRef.current;
      const normalized = normalizeHeroCharacter(rawHero, camp);
      const vaultId = normalized.vaultId || normalized.id;

      // Players entering with a previously created/saved hero require GM approval ONLY when a GM is online
      const hasOnlineGm = connectedPlayersRef.current.some((p) => p.role === 'gm');
      if (roleRef.current === 'player' && socketRef.current?.connected && hasOnlineGm) {
        setHeroJoinFeedback(null);
        const reqPayload: PlayerRequest = {
          id: newEventId('req-join'),
          characterId: normalized.id,
          characterName: normalized.name,
          characterPortraitUrl: normalized.portraitUrl,
          playerColor: myPlayerColor || normalized.playerColor || '#38bdf8',
          requesterPlayerId: myPlayerId,
          requesterPlayerName: myPlayerName.trim() || 'Jogador',
          type: 'import-hero',
          label: `Entrar como ${normalized.name} (Nv ${normalized.level})`,
          note: `${myPlayerName.trim() || 'Jogador'} quer entrar na mesa trazendo o herói salvo "${normalized.name}" (Nível ${normalized.level}).`,
          heroPayload: { ...normalized, vaultId },
          createdAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        };
        setPendingHeroJoinRequest(reqPayload);
        socketRef.current.emit('request:send', reqPayload);
        return;
      }

      // Avoid ID collision if importing an independent copy, or reclaim same hero if present
      const existingMatch = camp.characters.find(
        (c) => c.id === normalized.id || (c.vaultId && c.vaultId === vaultId)
      );
      const finalCharId = existingMatch ? existingMatch.id : normalized.id;
      const ownerUpdate =
        roleRef.current === 'player'
          ? {
              ownerPlayerId: myPlayerId,
              playerName: myPlayerName || normalized.playerName,
              playerColor: myPlayerColor || normalized.playerColor,
              tokenColor: myPlayerColor || normalized.tokenColor,
            }
          : {};

      const finalChar: Character = {
        ...normalized,
        ...ownerUpdate,
        id: finalCharId,
        vaultId,
        lastSyncedAt: new Date().toISOString(),
      };
      const stats = computeCharacterStats(finalChar, camp);
      const clampedHp = Math.max(0, Math.min(stats.maxHp, finalChar.hp ?? stats.maxHp));
      const clampedMp = Math.max(0, Math.min(stats.maxMp, finalChar.mp ?? stats.maxMp));
      finalChar.hp = clampedHp;
      finalChar.mp = clampedMp;

      updateCampaign((prev) => {
        const hasChar = prev.characters.some((c) => c.id === finalChar.id);
        const nextChars = hasChar
          ? prev.characters.map((c) => (c.id === finalChar.id ? finalChar : c))
          : [...prev.characters, finalChar];

        const nextMaps = prev.maps.map((m) => {
          if (m.id !== prev.activeMapId) return m;
          const existingTok = m.tokens.find(
            (t) => t.type === 'character' && t.referenceId === finalChar.id
          );
          if (existingTok) {
            return {
              ...m,
              tokens: m.tokens.map((t) =>
                t.id === existingTok.id
                  ? {
                      ...t,
                      name: finalChar.name.split(' ')[0],
                      color: finalChar.playerColor || finalChar.tokenColor,
                      frameStyle: finalChar.tokenFrameStyle || t.frameStyle,
                      imageUrl: finalChar.portraitUrl || t.imageUrl,
                      hp: finalChar.hp,
                      maxHp: stats.maxHp,
                      defense: stats.defense,
                    }
                  : t
              ),
            };
          }
          const spawnPos = findNearestFreeGridCell(
            m,
            2 + (prev.characters.length % 3),
            4 + (prev.characters.length % 4),
            1
          );
          if (!spawnPos) return m;
          return {
            ...m,
            tokens: [
              ...m.tokens,
              {
                id: `tok-${finalChar.id}`,
                name: finalChar.name.split(' ')[0],
                type: 'character' as const,
                referenceId: finalChar.id,
                x: spawnPos.x,
                y: spawnPos.y,
                size: 1,
                hp: finalChar.hp,
                maxHp: stats.maxHp,
                defense: stats.defense,
                activeConditionIds: finalChar.activeConditionIds,
                isHidden: false,
                color: finalChar.playerColor || finalChar.tokenColor,
                frameStyle: finalChar.tokenFrameStyle || 'gold',
                imageUrl: finalChar.portraitUrl,
              },
            ],
          };
        });

        return {
          ...prev,
          characters: nextChars,
          maps: nextMaps,
        };
      });

      persistHeroToVault(finalChar, { silent: false }).catch(() => {});
      setActiveCharacterId(finalChar.id);
    },
    [myPlayerColor, myPlayerId, myPlayerName, persistHeroToVault, setActiveCharacterId, updateCampaign]
  );

  const claimCampaignCharacter = useCallback(
    (characterId: string) => {
      const target = campaignRef.current.characters.find((c) => c.id === characterId);
      if (!target) return;
      if (roleRef.current === 'player' && target.ownerPlayerId && target.ownerPlayerId !== myPlayerId) {
        showTacticalAlertRef.current?.('Este herói já pertence a outro jogador.'); return;
      }

      // Players claiming an existing campaign hero require GM approval ONLY when a GM is online
      if (roleRef.current === 'player' && socketRef.current?.connected) {
        setHeroJoinFeedback(null);
        const reqPayload: PlayerRequest = {
          id: newEventId('req-claim'),
          characterId: target.id,
          characterName: target.name,
          characterPortraitUrl: target.portraitUrl,
          playerColor: myPlayerColor || target.playerColor || '#38bdf8',
          requesterPlayerId: myPlayerId,
          requesterPlayerName: myPlayerName.trim() || 'Jogador',
          type: 'claim-hero',
          label: `Entrar como ${target.name} (Nv ${target.level})`,
          note: `${myPlayerName.trim() || 'Jogador'} quer assumir o controle de "${target.name}" nesta mesa.`,
          createdAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        };
        setPendingHeroJoinRequest(reqPayload);
        socketRef.current.emit('request:send', reqPayload);
        return;
      }

      const claimed: Character = {
        ...target,
        ownerPlayerId: myPlayerId,
        playerName: myPlayerName.trim() || target.playerName,
        vaultId: target.vaultId || target.id,
        lastSyncedAt: new Date().toISOString(),
      };
      updateCampaign((prev) => ({
        ...prev,
        characters: prev.characters.map((c) => (c.id === characterId ? claimed : c)),
      }));
      persistHeroToVault(claimed, { silent: false }).catch(() => {});
      setActiveCharacterId(characterId);
    },
    [myPlayerColor, myPlayerId, myPlayerName, persistHeroToVault, setActiveCharacterId, updateCampaign]
  );

  const setMyPlayerColor = useCallback(
    (color: string) => {
      setMyPlayerColorState(color);
      localStorage.setItem('rpg_player_color', color);
      // Sync color to player's character & map tokens
      updateCampaign((prev) => {
        const targetChar = prev.characters.find(
          (c) => c.ownerPlayerId === myPlayerId || c.id === activeCharRef.current
        );
        if (!targetChar || roleRef.current === 'gm') return prev;
        return {
          ...prev,
          characters: prev.characters.map((c) =>
            c.id === targetChar.id ? { ...c, playerColor: color, tokenColor: color } : c
          ),
          maps: prev.maps.map((m) => ({
            ...m,
            tokens: m.tokens.map((t) =>
              t.referenceId === targetChar.id ? { ...t, color } : t
            ),
          })),
        };
      });
    },
    [myPlayerId, updateCampaign]
  );

  const sendRoll = useCallback((entry: Omit<RollLogEntry, 'id' | 'timestamp'>, playDiceSound = true, strikeCasterId?:string, linkedEventId?:string) => {
    const full: RollLogEntry = {
      ...entry,
      rollerPlayerId: entry.rollerPlayerId || myPlayerId,
      id: linkedEventId ?? newEventId('roll'),
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    };
    if (playDiceSound) soundEngine.playSfxPreset('dice');
    if(!socketRef.current?.connected && !serverUrlRef.current && full.strikeScene && !full.isCrit && !full.isSecret){
      const c=campaignRef.current;
      const cue=areaStrike(full.id,full.strikeScene,full.damageTotal,full.formula,full.damageType,c.maps.find(m=>m.id===c.activeMapId),c.characters,strikeCasterId);
      if(cue)playStrike(cue);
    }

    // Optimistically prepend to local rollLog immediately (0ms lag — never waits for next turn or round-trip!)
    setCampaign((prev) => {
      if (prev.rollLog.some((r) => r.id === full.id)) return prev;
      const base = !socketRef.current?.connected && !serverUrlRef.current ? recordChallengeRoll(prev, full) : prev;
      const nextState = { ...base, rollLog: [full, ...prev.rollLog].slice(0, 120) };
      campaignRef.current = nextState;
      return nextState;
    });

    // Show 3D polyhedral dice immediately for the roller whenever dice were rolled (and no fullscreen duel is open)
    if (
      (!activeDuelRef.current || full.saveDecision) &&
      full.rolledDice &&
      full.rolledDice.length > 0 &&
      (!full.isSecret || roleRef.current === 'gm')
    ) {
      lastShownOverlayRollIdRef.current = full.id;
      setLatestRollForOverlay(full);
    }

    if (socketRef.current?.connected) {
      socketRef.current.emit('roll:send', full, strikeCasterId);
    }

    const critical = criticalCinematic(full, campaignRef.current.activeMapId);
    if (critical && (!full.isSecret || roleRef.current === 'gm')) {
      window.setTimeout(() => playBlackFlashLocalRef.current?.(critical), 680);
    }

    // Auto-reveal hidden GM markers with perceptionDc when a hero rolls Percepção >= perceptionDc!
    if (!full.fromTray && /percep/i.test(full.title) && typeof full.total === 'number') {
      const currCamp = campaignRef.current;
      const rollingHero =
        currCamp.characters.find((c) => c.id === activeCharRef.current && c.name === full.rollerName) ||
        currCamp.characters.find((c) => c.name === full.rollerName);
      // Locate the rolling hero's ACTUAL map (supports split-party token-map mode!)
      const heroMap =
        (rollingHero &&
          currCamp.maps.find((m) =>
            m.tokens.some((t) => t.type === 'character' && t.referenceId === rollingHero.id)
          )) ||
        currCamp.maps.find((m) => m.id === currCamp.activeMapId);
      if (rollingHero && heroMap?.gmMarkers?.length) {
        const newlySpotted = heroMap.gmMarkers.filter(
          (mk) =>
            !mk.revealed &&
            typeof mk.perceptionDc === 'number' &&
            mk.perceptionDc > 0 &&
            (full.isCrit || (!full.isFumble && full.total >= mk.perceptionDc)) &&
            !(mk.visibleToCharacterIds || []).includes(rollingHero.id)
        );
        if (newlySpotted.length > 0) {
          const spottedIds = new Set(newlySpotted.map((m) => m.id));
          window.setTimeout(() => {
            updateCampaign((prev) => ({
              ...prev,
              maps: prev.maps.map((m) =>
                m.id !== heroMap.id
                  ? m
                  : {
                      ...m,
                      gmMarkers: (m.gmMarkers || []).map((mk) =>
                        spottedIds.has(mk.id)
                          ? {
                              ...mk,
                              visibleToCharacterIds: Array.from(
                                new Set([...(mk.visibleToCharacterIds || []), rollingHero.id])
                              ),
                            }
                          : mk
                      ),
                    }
              ),
            }));
            const names = newlySpotted.map((m) => m.title).join(', ');
            showTacticalAlertRef.current?.(
              `👁️ Percepção (${full.total}) de ${rollingHero.name} revelou: ${names}!`
            );
          }, 80);
        }
      }
    }
  }, [updateCampaign]);

  const openManualRoll = useCallback((req: Omit<PendingManualRoll, 'id'>) => {
    setLatestRollForOverlay(null);
    setPendingManualRoll({
      ...req,
      id: newEventId('mroll'),
    });
  }, []);

  const cancelManualRoll = useCallback(() => {
    setPendingManualRoll((curr) => {
      if (curr?.onCancel) {
        const cancelFn = curr.onCancel;
        window.setTimeout(() => {
          cancelFn();
        }, 0);
      }
      return null;
    });
  }, []);

  const executeManualRoll = useCallback((chosenMode?: RollAdvantageMode, optionalDc?: number) => {
    setPendingManualRoll((curr) => {
      if (!curr) return null;
      const modeToUse = chosenMode ?? curr.advantageMode;
      window.setTimeout(() => {
        curr.onExecute(modeToUse, curr.allowOptionalDc && Number.isSafeInteger(optionalDc) ? optionalDc : undefined);
      }, 0);
      return null;
    });
  }, []);

  const spendNpcMana = useCallback(async (npcId: string | undefined, cost = 0) => {
    if (cost <= 0) return true;
    const socket = socketRef.current;
    if (socket) {
      if (socket.connected) {
        try {
          const error = await socket.timeout(5000).emitWithAck('npc:spend-mana', npcId, cost);
          if (!error) return true;
          showTacticalAlertRef.current?.(error);
          return false;
        } catch { /* The session will restore the authoritative balance on reconnection. */ }
      }
      showTacticalAlertRef.current?.('Aguarde a reconexão para usar a habilidade.');
      return false;
    }
    let spent = false;
    updateCampaign(prev => {
      const npc = prev.npcs.find(n => n.id === npcId);
      const error = npcManaError(npc, cost);
      if (!npc || error) {
        showTacticalAlertRef.current?.(error || 'Ficha do NPC indisponível.');
        return prev;
      }
      spent = true;
      return { ...prev, npcs: prev.npcs.map(n => n === npc ? { ...n, mp: npcMana(n).current - cost } : n) };
    });
    return spent;
  }, [updateCampaign]);

  const quickRollFormula = useCallback(
    (
      title: string,
      formula: string,
      rollerName?: string,
      damageFormula?: string,
      damageType?: string,
      difficulty?: number,
      beforeRoll?: () => Promise<boolean>,
      tray?: { characterId?:string }
    ) => {
      const sourceId = tray ? tray.characterId : activeCharRef.current;
      const activeChar = campaignRef.current.characters.find(c => c.id === sourceId);
      const stats = activeChar ? computeCharacterStats(activeChar, campaignRef.current) : undefined;
      const resolvedRollerName =
        rollerName || (roleRef.current === 'gm' ? 'Mestre' : activeChar?.name || myPlayerName);
      const resolvedRollerColor =
        roleRef.current === 'gm' ? '#e0b84c' : activeChar?.playerColor || myPlayerColor;
      const resolvedSkin = (activeChar?.diceSkin || 'gold') as DiceSkin;
      if ([formula, damageFormula].some(f => f?.trim() && !validDiceFormula(f))) {
        showTacticalAlertRef.current?.('Fórmula inválida. Use dados e modificadores inteiros, como 2d6 + FOR.');
        return;
      }
      const numeric = resolveFormulaVariablesToRaw(formula,stats,activeChar).replace(/\(-(\d+)\)/g,'-$1');
      const preview = tray ? forecast(numeric,advantageMode) : undefined;
      if(tray&&!preview){
        showTacticalAlertRef.current?.('Confira a fórmula e a ficha de origem.');
        return;
      }
      const isD20Roll = preview?.hasMode ?? formula.toLowerCase().includes('d20');

      openManualRoll({
        title,
        difficulty,
        tray:tray?{formula:numeric,secret:roleRef.current==='gm'&&secretRoll,
          source:/[a-ce-z_]/i.test(formula)?activeChar?.name:undefined}:undefined,
        allowOptionalDc: difficulty === undefined && !(isD20Roll && targetTokenId) && !damageFormula,
        defenseTargetId: difficulty === undefined && isD20Roll ? targetTokenId || undefined : undefined,
        subtitle: damageFormula ? `Com rolagem secundária: ${formatFormulaForDisplay(damageFormula, stats, activeChar)}` : undefined,
        formula,
        displayFormula: formatFormulaForDisplay(formula, stats, activeChar),
        previewDice: buildPreviewDiceForFormula(formula, advantageMode),
        rollerName: resolvedRollerName,
        rollerColor: resolvedRollerColor,
        diceSkin: resolvedSkin,
        allowAdvantageToggle: isD20Roll,
        advantageMode,
        onExecute: async (chosenMode, optionalDc) => {
          if (beforeRoll && !await beforeRoll()) return;
          const testDc = difficulty ?? optionalDc;
          const currChar = campaignRef.current.characters.find((c) => c.id === activeCharRef.current);
          const currStats = currChar ? computeCharacterStats(currChar, campaignRef.current) : undefined;
          const res = evaluateFormula(tray ? numeric : formula, currStats, currChar, { advantageMode: chosenMode });

          let dmgTotal: number | undefined;
          let details = `${res.individualRolls.join(' | ')}`;
          const allRolledDice: RolledDieVisual[] = [...res.rolledDice];

          if (damageFormula) {
            const dmgRes = evaluateFormula(damageFormula, currStats, currChar, {
              isCritDamage: res.isCrit,
            });
            dmgTotal = Math.max(1, dmgRes.total);
            details += ` | Dano: ${dmgTotal} (${dmgRes.details})`;
            allRolledDice.push(...dmgRes.rolledDice);
          }

          const activeMap = campaignRef.current.maps.find(
            (m) => m.id === campaignRef.current.activeMapId
          );
          const targetToken = activeMap?.tokens.find((t) => t.id === targetTokenId);
          let hitStatus: 'hit' | 'miss' | null = null;
          if (targetToken && isD20Roll && testDc === undefined) {
            hitStatus =
              res.isCrit || (!res.isFumble && res.total >= targetToken.defense) ? 'hit' : 'miss';
          }

          sendRoll({
            rollerName: resolvedRollerName,
            rollerRole: roleRef.current,
            rollerColor: resolvedRollerColor,
            diceSkin: resolvedSkin,
            difficulty: testDc,
            checkPassed: testDc === undefined ? undefined : res.total >= testDc,
            title,
            fromTray: tray ? true : undefined,
            formula: res.resolvedFormula,
            individualRolls: res.individualRolls,
            rolledDice: allRolledDice,
            hasNatural20InPool: res.rolledDice.some(die => die.sides === 20 && die.value === 20 && !die.discarded),
            d20Natural: res.d20Natural,
            total: res.total,
            isCrit: res.isCrit,
            isFumble: res.isFumble,
            damageTotal: dmgTotal,
            damageType,
            targetName: targetToken?.name,
            targetTokenId: targetToken?.id,
            targetDefense: targetToken?.defense,
            hitStatus,
            isAttackRoll: Boolean(isD20Roll && (targetToken || (damageFormula && damageFormula.trim()))),
            isSecret: roleRef.current === 'gm' && secretRoll,
            details,
          });
        },
      });
    },
    [advantageMode, myPlayerColor, myPlayerName, openManualRoll, secretRoll, sendRoll, targetTokenId]
  );

  const startTacticalSavePromptRef = useRef<
    | ((params: {
        kind: TacticalSavePrompt['kind'];
      strikeScene?: TacticalSavePrompt['strikeScene'];
      focusCheck?: TacticalSavePrompt['focusCheck'];
      parentEventId?: string;
        title: string;
        subtitle?: string;
        saveSkillId: string;
        saveLabel: string;
        dc: number;
        damageFormula?: string;
        damageType?: string;
        halfOnSuccess?: boolean;
        applyConditionId?: string;
        conditionDurationRounds?: number;
        casterCharacterId?: string;
        casterName?: string;
        requiresConcentration?: boolean;
        singleTargetOnly?: boolean;
        tokens: MapToken[];
      }) => void)
    | null
  >(null);

  const playSyncedAbilitySfx = useCallback(
    (params: {
      explicitSfxPreset?: string;
      title?: string;
      damageType?: string;
      range?: string;
      applyConditionId?: string;
      isAttack?: boolean;
    }) => {
      const condName = params.applyConditionId
        ? campaignRef.current.compendium.conditions.find((c) => c.id === params.applyConditionId)?.name
        : undefined;
      const presetKey = resolveAbilitySfxPreset({
        explicitSfxPreset: params.explicitSfxPreset,
        title: params.title,
        damageType: params.damageType,
        range: params.range,
        applyConditionId: params.applyConditionId,
        conditionName: condName,
        isAttack: params.isAttack,
      });
      const payload = { action: 'sfx' as const, presetKey, name: params.title || presetKey };
      if (socketRef.current?.connected) {
        socketRef.current.emit('sound:trigger', payload);
      } else {
        soundEngine.playSfxPreset(presetKey);
      }
    },
    []
  );

  const rollCharacterAction: CampaignContextValue['rollCharacterAction'] = useCallback(
    ({
      weaponItemId,
      characterId,
      title,
      attackFormula,
      damageFormula,
      damageType,
      range,
      actionCost = 'Padrão',
      saveSkillId,
      saveDcFormula,
      costMp,
      costResourceId,
      chargedInventoryEntryId,
      applyConditionId,
      conditionDurationRounds,
      aoeShape,
      aoeSizeMeters,
      aoeColor,
      aoePersistent,
      isTeleport,
      teleportRequiresSight,
      teleportAoeOrigin,
      isWeaponAttack,
      critRange,
      critMultiplier,
      extraBonus,
      extraDice,
    }) => {
      if ([attackFormula, damageFormula, saveDcFormula].some(f => f?.trim() && !validDiceFormula(f))) {
        showTacticalAlertRef.current?.('Fórmula inválida. Use dados e modificadores inteiros, como 2d6 + FOR.');
        return;
      }
      // Toggle off if clicking the same skill/attack that is already selected for targeting!
      if (
        pendingAttackRef.current &&
        pendingAttackRef.current.actionTitle === title &&
        pendingAttackRef.current.attackerCharacterId === characterId
      ) {
        setPendingAttackChoice(null);
        return;
      }

      const char = campaignRef.current.characters.find((c) => c.id === characterId);
      if (!char) return;

      const access = weaponAccess(char, weaponItemId, campaignRef.current.compendium);
      if (access.blocked) { showTacticalAlert(access.blocked); return; }

      // Guarantee Bonus/Reaction/Free abilities NEVER accidentally spend a Standard Action
      const titleKey = normalizeAbilityKey(title);
      const matchedAbilityForCost =
        char.customAbilities?.find((ab) => !isWeaponAttack && normalizeAbilityKey(ab.name) === titleKey) ||
        campaignRef.current.compendium.abilities.find(
          (ab) => !isWeaponAttack && normalizeAbilityKey(ab.name) === titleKey
        );
      const normalizedPassedCost = normalizeActionEconomyCost(actionCost);
      const effectiveActionCost: ActionEconomyCost =
        normalizedPassedCost !== 'Reação' && matchedAbilityForCost?.actionType
          ? normalizeActionEconomyCost(matchedAbilityForCost.actionType)
          : normalizedPassedCost;
      actionCost = effectiveActionCost;

      const activeMap =
        campaignRef.current.maps.find(
          (m) =>
            m.id ===
            resolveViewedMapId(
              campaignRef.current,
              roleRef.current,
              roleRef.current === 'player' ? char.id : undefined
            )
        ) || campaignRef.current.maps.find((m) => m.id === campaignRef.current.activeMapId);
      const myToken = activeMap?.tokens.find(
        (t) => t.type === 'character' && t.referenceId === char.id
      );

      // Dead / Downed Character Guard (0 PV)
      if (char.hp <= 0 || (myToken && myToken.hp <= 0)) {
        setPendingAttackChoice(null);
        showTacticalAlert(
          `${char.name} está caído (0 PV) e não pode atacar ou usar habilidades! Abra a Ficha para o Teste contra a Morte.`
        );
        return;
      }

      // Incapacitated Condition Guard for Players (Paralisado / Atordoado / Petrificado / Inconsciente / Incapacitado)
      if (roleRef.current === 'player') {
        const incapCond = (char.activeConditionIds || [])
          .map((cid) => campaignRef.current.compendium.conditions.find((c) => c.id === cid))
          .find(
            (c) =>
              c &&
              /paralisad|atordoad|petrificad|inconscient|incapacitad/i.test(c.name)
          );
        if (incapCond) {
          setPendingAttackChoice(null);
          showTacticalAlert(
            `${char.name} está ${incapCond.icon} ${incapCond.name} e não pode realizar ações!`
          );
          return;
        }
      }

      const combat = combatOnMap(campaignRef.current, activeMap?.id);
      const activeTurnCb = combat.active ? combat.combatants[combat.currentTurnIndex] : undefined;
      const charCb = combat.active
        ? combat.combatants.find((cb) => cb.referenceId === char.id)
        : undefined;

      if (combat.active && !charCb && roleRef.current === 'player' && actionCost !== 'Livre') {
        showTacticalAlert(
          activeTurnCb
            ? `Aguarde seu turno na iniciativa (${activeTurnCb.name} está agindo).`
            : 'Seu personagem ainda não está na fila de iniciativa.'
        );
        return;
      }

      const isReadyTrigger = Boolean(
        combat.active &&
          charCb &&
          actionCost === 'Padrão' &&
          charCb.readyAction &&
          charCb.reactionAvailable !== false &&
          activeTurnCb &&
          activeTurnCb.id !== charCb.id
      );
      const hasExtraAtkSlot = Boolean(
        combat.active &&
          charCb &&
          isWeaponAttack &&
          actionCost === 'Padrão' &&
          (charCb.extraAttacksRemaining ?? 0) > 0
      );

      if (combat.active && charCb) {
        if (charCb.hp <= 0) {
          setPendingAttackChoice(null);
          showTacticalAlert(`${char.name} está caído (0 PV) e não pode agir!`);
          return;
        }
        if (
          roleRef.current === 'player' &&
          actionCost !== 'Reação' &&
          actionCost !== 'Livre' &&
          !isReadyTrigger &&
          activeTurnCb &&
          activeTurnCb.id !== charCb.id
        ) {
          showTacticalAlert(`Aguarde seu turno na iniciativa (${activeTurnCb.name} está agindo).`);
          return;
        }
        if (
          actionCost === 'Padrão' &&
          !isReadyTrigger &&
          !hasExtraAtkSlot &&
          charCb.actionAvailable === false
        ) {
          showTacticalAlert('Você já usou sua Ação Padrão neste turno! Use uma Ação Bônus ou encerre o turno.');
          return;
        }
        if (actionCost === 'Movimento' && (charCb.remainingMoveMeters ?? charCb.speedMeters ?? 0) <= 0) { showTacticalAlert('Movimento esgotado.'); return; }
        if (actionCost === 'Bônus' && charCb.bonusActionAvailable === false) {
          showTacticalAlert('Você já usou sua Ação Bônus neste turno!');
          return;
        }
        if (actionCost === 'Reação' && charCb.reactionAvailable === false) {
          showTacticalAlert('Você já usou sua Reação nesta rodada!');
          return;
        }
      }

      const matchingAbilityForAoe = campaignRef.current.compendium.abilities.find(
        (ab) => !isWeaponAttack && ab.name.trim().toLowerCase() === title.trim().toLowerCase()
      );
      const matchingCustomAbEarly = char.customAbilities?.find(
        (ab) => !isWeaponAttack && ab.name.trim().toLowerCase() === title.trim().toLowerCase()
      );
      const usesCheck = checkAbilityUsesRemaining(char, matchingAbilityForAoe);
      if (!usesCheck.ok) {
        showTacticalAlert(usesCheck.error);
        return;
      }
      const resolvedCostResId =
        costResourceId ||
        matchingCustomAbEarly?.costResourceId ||
        matchingAbilityForAoe?.costResourceId ||
        'mp';

      const resourceCheck = checkCharacterResource(char, costMp, resolvedCostResId, campaignRef.current);
      if (!resourceCheck.ok) {
        showTacticalAlert(resourceCheck.error);
        return;
      }

      const targetToken = activeMap?.tokens.find((t) => t.id === targetTokenId);
      const matchingCustomAb = char.customAbilities?.find(
        (ab) => !isWeaponAttack && ab.name.trim().toLowerCase() === title.trim().toLowerCase()
      );
      const resolvedIsTeleport = Boolean(
        isTeleport ?? matchingAbilityForAoe?.isTeleport ?? matchingCustomAb?.isTeleport
      );
      const resolvedTeleportRequiresSight =
        teleportRequiresSight ??
        matchingAbilityForAoe?.teleportRequiresSight ??
        matchingCustomAb?.teleportRequiresSight ??
        true;
      const resolvedTeleportAoeOrigin =
        teleportAoeOrigin ?? matchingAbilityForAoe?.teleportAoeOrigin ?? 'departure';
      const resolvedAoeShape = aoeShape || matchingAbilityForAoe?.aoeShape;
      const resolvedAoeSize = aoeSizeMeters || matchingAbilityForAoe?.aoeSizeMeters;
      const resolvedAoeColor = aoeColor || matchingAbilityForAoe?.aoeColor;
      const resolvedAoePersistent =
        aoePersistent !== undefined
          ? aoePersistent
          : matchingAbilityForAoe?.aoePersistent;
      const resolvedCreatesSurface = matchingAbilityForAoe?.createsSurface;
      const resolvedAoeTargetFilter = matchingAbilityForAoe?.aoeTargetFilter;
      const isSelfRange = Boolean(range && range.trim().toLowerCase().includes('pessoal'));
      // When a compendium ability has Tipo de Dano = Nenhum (empty), ignore any hidden/stale attack/damage formula left in older saves
      const isAbilityWithNoDamageType = Boolean(
        matchingAbilityForAoe && (!damageType || !damageType.trim())
      );
      let cleanAttackFormula =
        !isAbilityWithNoDamageType && attackFormula && /\d*d\d+/i.test(attackFormula.trim())
          ? attackFormula.trim()
          : undefined;
      const cleanDamageFormula =
        !isAbilityWithNoDamageType &&
        damageFormula &&
        (/\d*d\d+/i.test(damageFormula.trim()) ||
          /[1-9]/.test(damageFormula.trim()) ||
          /\b(FOR|DES|CON|INT|SAB|CAR|PROF|NIVEL)\b/i.test(damageFormula.trim()))
          ? damageFormula.trim()
          : undefined;
      const isHealingAction = Boolean(
        cleanDamageFormula && /cura/i.test(damageType || '')
      );
      const isTargetedAction = Boolean(
        resolvedIsTeleport ||
          resolvedAoeShape ||
          (!isSelfRange &&
            (isHealingAction ||
              cleanAttackFormula ||
              cleanDamageFormula ||
              saveSkillId ||
              applyConditionId))
      );

      const resolvedParsedDuration = parseAbilityDuration(
        matchingAbilityForAoe?.duration,
        conditionDurationRounds ?? matchingAbilityForAoe?.conditionDurationRounds
      );
      const resolvedStaticDurationRounds = resolvedParsedDuration.isDiceFormula
        ? undefined
        : resolvedParsedDuration.rounds;

      if (isTargetedAction) {
        const choice: PendingAttackChoice = {
          weaponItemId,
          attackerTokenId: myToken?.id,
          attackerName: char.name,
          attackerColor: char.playerColor || char.tokenColor,
          attackerImageUrl: char.portraitUrl,
          attackerFrame: char.tokenFrameStyle || 'gold',
          attackerCharacterId: char.id,
          diceSkin: char.diceSkin || 'gold',
          actionTitle: title,
          attackFormula: isHealingAction ? undefined : cleanAttackFormula,
          damageFormula: cleanDamageFormula,
          damageType,
          range,
          actionCost,
          costMp,
          costResourceId: resolvedCostResId,
          chargedInventoryEntryId,
          applyConditionId,
          conditionDurationRounds: resolvedStaticDurationRounds,
          conditionDurationFormula: resolvedParsedDuration.isDiceFormula
            ? resolvedParsedDuration.formula
            : undefined,
          requiresConcentration: Boolean(matchingAbilityForAoe?.requiresConcentration),
          singleTargetOnly: Boolean(matchingAbilityForAoe?.singleTargetOnly),
          sfxPreset: matchingAbilityForAoe?.sfxPreset,
          vfxKind: matchingAbilityForAoe?.vfxKind,
          strikeScene: matchingAbilityForAoe?.strikeScene,
          saveSkillId,
          saveDcFormula,
          halfOnSuccess: matchingAbilityForAoe?.halfOnSuccess,
          aoeShape: resolvedAoeShape,
          aoeSizeMeters: resolvedAoeSize,
          aoeColor: resolvedAoeColor,
          aoePersistent: resolvedAoePersistent,
          aoeTargetFilter: resolvedAoeTargetFilter,
          createsSurface: resolvedCreatesSurface,
          isTeleport: resolvedIsTeleport || undefined,
          teleportRequiresSight: resolvedIsTeleport ? resolvedTeleportRequiresSight : undefined,
          teleportAoeOrigin: resolvedIsTeleport ? resolvedTeleportAoeOrigin : undefined,
          isWeaponAttack: isWeaponAttack || undefined,
          critRange,
          critMultiplier,
          isReadyReactionTrigger: isReadyTrigger || undefined,
        };
        if (activeMap && (activeMap.tokens.length > 0 || resolvedAoeShape || resolvedIsTeleport)) {
          // Always require explicit target selection, AoE placement, or Teleport destination on map
          setTargetTokenId(null);
          setPendingAttackChoice(choice);
          return;
        }
      }

      const stats = computeCharacterStats(char, campaignRef.current);
      if (cleanAttackFormula && weaponItemId) cleanAttackFormula = weaponAttackFormula(cleanAttackFormula, stats, char, access.untrained);
      const matchingAbility = matchingAbilityForAoe;
      const shouldSetConcentration = Boolean(matchingAbility?.requiresConcentration);
      const isSingleTargetOnly = Boolean(matchingAbility?.singleTargetOnly);
      const targetCharIdForSelf =
        !isSelfRange && targetToken?.type === 'character' ? targetToken.referenceId : char.id;
      const targetTokIdForSelf = !isSelfRange && targetToken ? targetToken.id : myToken?.id;
      const targetNameForSelf = !isSelfRange && targetToken ? targetToken.name : char.name;

      const applySelfConditionWithRounds = (roundsCount: number) => {
        if (!applyConditionId) return;
        const condDef = campaignRef.current.compendium.conditions.find(
          (c) => c.id === applyConditionId
        );
        if (!condDef) return;
        const targetMapIdForSelf = activeMap?.id || campaignRef.current.activeMapId;
        updateCampaign((prev) => ({
          ...prev,
          characters: prev.characters.map((c) => {
            if (c.id !== targetCharIdForSelf) return c;
            if (c.activeConditionIds.includes(applyConditionId)) return c;
            return { ...c, activeConditionIds: [...c.activeConditionIds, applyConditionId] };
          }),
          maps: targetTokIdForSelf
            ? prev.maps.map((m) =>
                m.id !== targetMapIdForSelf
                  ? m
                  : {
                      ...m,
                      tokens: m.tokens.map((t) => {
                        if (t.id !== targetTokIdForSelf) return t;
                        if (t.activeConditionIds.includes(applyConditionId)) return t;
                        return {
                          ...t,
                          activeConditionIds: [...t.activeConditionIds, applyConditionId],
                        };
                      }),
                    }
              )
            : prev.maps,
          combat: prev.combat.active
            ? {
                ...prev.combat,
                combatants: prev.combat.combatants.map((cb) => {
                  if (
                    (targetTokIdForSelf && cb.tokenId === targetTokIdForSelf) ||
                    (!targetTokIdForSelf && cb.referenceId === char.id)
                  ) {
                    return {
                      ...cb,
                      effects: [
                        ...cb.effects.filter((ef) => ef.conditionId !== applyConditionId),
                        {
                          id: `eff-${Date.now()}`,
                          label: condDef.name,
                          conditionId: applyConditionId,
                          remainingRounds: Math.max(1, roundsCount),
                          sourceName: char.name,
                        },
                      ],
                    };
                  }
                  return cb;
                }),
              }
            : prev.combat,
        }));
      };

      const needsDurationDiceRoll = Boolean(
        applyConditionId &&
          resolvedParsedDuration.isDiceFormula &&
          !(cleanAttackFormula || cleanDamageFormula)
      );

      void (async () => {
        const conflict = await confirmAbilityConflictIfNeeded(char, {
          abilityName: title,
          requiresConcentration: shouldSetConcentration,
          singleTargetOnly: isSingleTargetOnly,
          newTargetTokenId: targetTokIdForSelf,
          newTargetName: targetNameForSelf,
        });
        if (!conflict.proceed) return;

        if (
          matchingCustomAb?.isUltimate ||
          matchingCustomAb?.isDomainExpansion ||
          matchingAbility?.isUltimate ||
          matchingAbility?.isDomainExpansion
        ) {
          triggerUltimateCutInRef.current?.({
            actorName: char.name,
            techniqueName: title,
            catchphrase:
              matchingCustomAb?.ultimateCatchphrase || matchingAbility?.ultimateCatchphrase,
            color:
              matchingCustomAb?.ultimateColor ||
              matchingAbility?.ultimateColor ||
              char.playerColor ||
              char.tokenColor,
            portraitUrl:
              matchingCustomAb?.ultimateImageUrl ||
              matchingCustomAb?.imageUrl ||
              matchingAbility?.ultimateImageUrl ||
              matchingAbility?.imageUrl ||
              char.portraitUrl,
            style: matchingCustomAb?.ultimateStyle || matchingAbility?.ultimateStyle,
            sfxPreset: matchingCustomAb?.ultimateSfxPreset || matchingAbility?.ultimateSfxPreset,
            sfxUrl: matchingCustomAb?.ultimateSfxUrl || matchingAbility?.ultimateSfxUrl,
            activateDomain: Boolean(
              matchingCustomAb?.isDomainExpansion || matchingAbility?.isDomainExpansion
            ),
            domainTheme:
              matchingCustomAb?.domainTheme || matchingAbility?.domainTheme || 'sonic',
            domainDurationRounds:
              matchingCustomAb?.domainDurationRounds || matchingAbility?.domainDurationRounds,
            domainMusicUrl:
              matchingCustomAb?.domainMusicUrl || matchingAbility?.domainMusicUrl,
            domainMapId: activeMap?.id,
            casterCharacterId: char.id,
            casterTokenId: myToken?.id,
          });
        }

        const commitSelfCostAndEffects = (finalDurationRounds: number) => {
          playSyncedAbilitySfx({
            explicitSfxPreset: matchingAbility?.sfxPreset,
            title,
            damageType,
            range,
            applyConditionId,
            isAttack: Boolean(cleanAttackFormula),
          });
          if (myToken) {
            fireProjectileVfx({
              fromToken: myToken,
              toToken: targetToken || myToken,
              title,
              damageType,
              applyConditionId,
              range,
              kind: matchingAbility?.vfxKind,
            });
          }

          updateCampaign((prev) => {
            const base = removeTrackedEffectsFromState(prev, char.id, conflict.effectsToClear);
            return {
              ...base,
              characters: base.characters.map((c) => {
                if (c.id !== char.id) return c;
                const res = deductCharacterResource(
                  c,
                  costMp,
                  resolvedCostResId,
                  base.compendium.customResources
                );
                let nextChar: Character = {
                  ...c,
                  ...res,
                  inventory: deductChargedInventoryItem(
                    c,
                    chargedInventoryEntryId,
                    base.compendium.items
                  ),
                  abilityUsesRemaining: decrementAbilityUse(c, matchingAbility),
                  ...(shouldSetConcentration ? { concentratingSpell: title } : {}),
                };
                if (applyConditionId && (shouldSetConcentration || isSingleTargetOnly)) {
                  nextChar = upsertTrackedEffectOnCharacter(nextChar, {
                    abilityKey: normalizeAbilityKey(title),
                    abilityName: title,
                    conditionId: applyConditionId,
                    targetTokenIds: targetTokIdForSelf ? [targetTokIdForSelf] : [],
                    targetCharacterIds: targetCharIdForSelf ? [targetCharIdForSelf] : [],
                    targetNames: [targetNameForSelf],
                    isConcentration: shouldSetConcentration,
                    singleTargetOnly: isSingleTargetOnly,
                  });
                }
                return nextChar;
              }),
              combat:
                base.combat.active && charCb && (actionCost !== 'Livre' || shouldSetConcentration || isReadyTrigger)
                  ? {
                      ...base.combat,
                      combatants: base.combat.combatants.map((cb) =>
                        cb.id !== charCb.id
                          ? cb
                          : {
                              ...consumeCombatantEconomy(cb, actionCost, {
                                isReadyReaction: isReadyTrigger,
                              }),
                              ...(shouldSetConcentration ? { concentratingSpell: title } : {}),
                            }
                      ),
                    }
                  : base.combat,
            };
          });

          if (applyConditionId) {
            applySelfConditionWithRounds(finalDurationRounds);
          }
        };

        if (needsDurationDiceRoll && resolvedParsedDuration.isDiceFormula) {
          const condDef = campaignRef.current.compendium.conditions.find(
            (c) => c.id === applyConditionId
          );
          const durFormula = resolvedParsedDuration.formula;
          openManualRoll({
            title: `Duração: ${title}`,
            subtitle: condDef
              ? `Turnos completos de ${condDef.icon} ${condDef.name}`
              : 'Turnos completos de duração',
            formula: durFormula,
            displayFormula: formatFormulaForDisplay(durFormula, stats, char),
            previewDice: buildPreviewDiceForFormula(durFormula, 'normal'),
            rollerName: char.name,
            rollerColor: char.playerColor || char.tokenColor,
            diceSkin: char.diceSkin || 'gold',
            allowAdvantageToggle: false,
            advantageMode: 'normal',
            onExecute: () => {
              const durRes = evaluateFormula(durFormula, stats, char);
              const rolledTurns = Math.max(1, durRes.total);
              commitSelfCostAndEffects(rolledTurns);
              sendRoll({
                rollerName: char.name,
                rollerRole: roleRef.current,
                rollerColor: char.playerColor || char.tokenColor,
                diceSkin: char.diceSkin || 'gold',
                title: `Duração: ${title}`,
                formula: durRes.resolvedFormula,
                individualRolls: durRes.individualRolls,
                rolledDice: durRes.rolledDice,
                total: rolledTurns,
                isSecret: roleRef.current === 'gm' && secretRoll,
                details: `${condDef?.icon || '✨'} ${condDef?.name || title} ativo por ${rolledTurns} ${rolledTurns === 1 ? 'turno completo' : 'turnos completos'}!`,
              });
              pushCombatLog({
                category: 'condition',
                actorName: char.name,
                actorKind: 'hero',
                actorColor: char.playerColor || char.tokenColor,
                summary: `ativou ${title} (${condDef?.name || 'Efeito'} por ${rolledTurns} ${rolledTurns === 1 ? 'turno' : 'turnos'})`,
              });
              showTacticalAlert(
                `✨ ${char.name} ativou ${title} por ${rolledTurns} ${rolledTurns === 1 ? 'turno completo' : 'turnos completos'}!`
              );
            },
          });
          return;
        }

        const combinedExtraBonus =
          (extraBonus || 0) + (cleanAttackFormula ? stats.attackBonusExtra : 0);
        const combinedDice = [
          ...(extraDice || []),
          ...(cleanAttackFormula ? stats.attackDiceBonuses : []),
        ];

        const untrainedRoll = Boolean(cleanAttackFormula && access.untrained);
        const attackMode = untrainedRoll
          ? evaluateTacticalAttackModifiers({ untrainedWeapon: true, manualAdvantageMode: advantageMode }).effectiveAdvantageMode
          : advantageMode;
        const executeActionRoll = (chosenMode: RollAdvantageMode) => {
          // Commit MP/Action/Uses/Charges ONLY when roll is confirmed (canceling dice modal burns zero resources!)
          commitSelfCostAndEffects(resolvedStaticDurationRounds ?? 3);

          const attackRes = cleanAttackFormula
            ? evaluateFormula(cleanAttackFormula, stats, char, {
                advantageMode: untrainedRoll ? attackMode : chosenMode,
                extraFlatBonus: combinedExtraBonus,
                extraDiceBonuses: combinedDice,
                critRange,
              })
            : null;

          const allRolledDice: RolledDieVisual[] = [...(attackRes?.rolledDice || [])];

          let dmgTotal: number | undefined;
          let dmgDetails = '';
          if (cleanDamageFormula) {
            const isHealing = damageType?.toLowerCase() === 'cura';
            const dmgRes = evaluateFormula(cleanDamageFormula, stats, char, {
              extraFlatBonus: !isHealing ? stats.damageBonusExtra : 0,
              extraDiceBonuses: !isHealing ? stats.damageDiceBonuses : undefined,
              isCritDamage: attackRes?.isCrit,
              critMultiplier,
            });
            dmgTotal = Math.max(1, dmgRes.total);
            dmgDetails = `${damageType || 'Dano'}: ${dmgTotal} (${dmgRes.details})`;
            allRolledDice.push(...dmgRes.rolledDice);
            // Apply self-healing directly when using Pessoal healing skills or healing potions!
            if (isHealing && isSelfRange && dmgTotal > 0) {
              const healTargetId = targetTokIdForSelf || char.id;
              window.setTimeout(() => {
                applyDamage(healTargetId, dmgTotal!, true, undefined, 'Cura', undefined, undefined, false, {healerCharacterId:char.id});
                if (targetTokIdForSelf) triggerSlashVfx(targetTokIdForSelf, 'heal');
              }, 60);
            }
          }

          let hitStatus: 'hit' | 'miss' | null = null;
          if (attackRes && targetToken) {
            hitStatus =
              attackRes.isCrit || (!attackRes.isFumble && attackRes.total >= targetToken.defense)
                ? 'hit'
                : 'miss';
          }

          let saveText = '';
          if (saveSkillId && saveDcFormula) {
            const dcRes = evaluateFormula(saveDcFormula, stats, char);
            const skillName =
              campaignRef.current.compendium.skills.find((s) => s.id === saveSkillId)?.name ||
              saveSkillId;
            saveText = `CD ${dcRes.total} (${skillName})`;
          }

          const detailsParts = [
            attackRes ? `Ataque: ${attackRes.individualRolls.join(' ')}` : '',
            dmgDetails,
            saveText,
            costMp ? `-${costMp} ${campaignRef.current.settings.resourceShort}` : '',
          ].filter(Boolean);

          sendRoll({
            rollerName: char.name,
            rollerRole: roleRef.current,
            rollerColor: char.playerColor || char.tokenColor,
            diceSkin: char.diceSkin || 'gold',
            title,
            formula: attackRes ? attackRes.resolvedFormula : cleanDamageFormula || 'Efeito',
            individualRolls: attackRes ? attackRes.individualRolls : [],
            rolledDice: allRolledDice,
            d20Natural: attackRes?.d20Natural,
            total: attackRes ? attackRes.total : dmgTotal || 0,
            isCrit: attackRes?.isCrit,
            isFumble: attackRes?.isFumble,
            damageTotal: dmgTotal,
            damageType,
            targetName: targetToken?.name,
            targetTokenId: targetToken?.id,
            targetDefense: targetToken?.defense,
            hitStatus,
            isAttackRoll: Boolean(attackRes),
            isSecret: roleRef.current === 'gm' && secretRoll,
            details: detailsParts.join(' • ') || 'Habilidade ativada.',
          });
        };

        const activeFormula = cleanAttackFormula || cleanDamageFormula;
        if (activeFormula && /\d*d\d+/i.test(activeFormula)) {
          const isDirectDmgPreview = !cleanAttackFormula && Boolean(cleanDamageFormula) && !isHealingAction;
          const previewFormulaWithBonuses =
            isDirectDmgPreview && stats.damageDiceBonuses.length > 0
              ? `${activeFormula} + ${stats.damageDiceBonuses.join(' + ')}`
              : activeFormula;
          openManualRoll({
            title,
            subtitle: damageType?.toLowerCase() === 'cura' ? 'Rolagem de Cura' : undefined,
            formula: previewFormulaWithBonuses,
            displayFormula: formatFormulaForDisplay(previewFormulaWithBonuses, stats, char),
            previewDice: buildPreviewDiceForFormula(
              previewFormulaWithBonuses,
              cleanAttackFormula ? attackMode : 'normal'
            ),
            rollerName: char.name,
            rollerColor: char.playerColor || char.tokenColor,
            diceSkin: char.diceSkin || 'gold',
            allowAdvantageToggle: Boolean(
              !untrainedRoll && cleanAttackFormula && cleanAttackFormula.toLowerCase().includes('d20')
            ),
            advantageMode: cleanAttackFormula ? attackMode : 'normal',
            onExecute: executeActionRoll,
          });
        } else if (!needsDurationDiceRoll) {
          commitSelfCostAndEffects(resolvedStaticDurationRounds ?? 3);
          // Skill without dice (utility / buff / condition / flat effect): activate directly without opening any dice roller!
          const condName = applyConditionId
            ? campaignRef.current.compendium.conditions.find((c) => c.id === applyConditionId)?.name
            : undefined;
          const costNote =
            costMp && costMp > 0 ? ` (-${costMp} ${campaignRef.current.settings.resourceShort})` : '';
          const durNote =
            applyConditionId && resolvedStaticDurationRounds
              ? ` (${resolvedStaticDurationRounds} ${resolvedStaticDurationRounds === 1 ? 'turno' : 'turnos'})`
              : '';
          const effectNote = condName
            ? ` • Aplicou ${condName}${durNote}`
            : shouldSetConcentration
              ? ' • Concentração ativa'
              : '';
          pushCombatLog({
            category: applyConditionId ? 'condition' : 'spell',
            actorName: char.name,
            actorKind: 'hero',
            actorColor: char.playerColor || char.tokenColor,
            summary: `ativou ${title}${costNote}${effectNote}`,
          });
          showTacticalAlert(`✨ ${char.name} usou ${title}${effectNote}!`);
        }
      })();
    },
    [advantageMode, openManualRoll, secretRoll, sendRoll, targetTokenId, updateCampaign]
  );

  const pushCombatLog = useCallback(
    (entry: Omit<CombatLogEntry, 'id' | 'timestamp'>) => {
      const full: CombatLogEntry = {
        ...entry,
        id: newEventId('clog'),
        timestamp: new Date().toISOString(),
      };
      updateCampaign((prev) => ({
        ...prev,
        combatLog: [...(prev.combatLog || []).slice(-119), full],
      }));
    },
    [updateCampaign]
  );
  pushCombatLogRef.current = pushCombatLog;

  const awardXp = useCallback(
    (characterIds: string[] | 'all', amount: number) => {
      const cleanAmt = Math.round(amount);
      if (!Number.isFinite(cleanAmt) || cleanAmt === 0) return;
      const curr = campaignRef.current;
      const targetIds = new Set(
        characterIds === 'all'
          ? curr.characters
              .filter(eligibleForPartyReward)
              .map((c) => c.id)
          : characterIds
      );
      if (targetIds.size === 0) return;

      let leveledUpNames: string[] = [];
      updateCampaign(prev => {
        const result = applyXp(prev, targetIds, cleanAmt);
        leveledUpNames = result.leveled;
        return result.state;
      });

      if (leveledUpNames.length > 0) {
        soundEngine.playSfxPreset('levelup');
        setTacticalAlert({
          id: `xp-lv-${Date.now()}`,
          message: `✨ Level Up Automático: ${leveledUpNames.join(' • ')}!`,
        });
        setTimeout(() => setTacticalAlert(null), 5000);
      }
    },
    [updateCampaign]
  );

  const applyDamage = useCallback(
    (
      targetTokenIdParam: string,
      amount: number,
      isHeal = false,
      rollId?: string,
      damageType?: string,
      applyConditionId?: string,
      conditionDurationRounds?: number,
      isCrit = false,
      options?: {
        duelImpactId?: string;
        suppressExecution?: boolean;
        skipRevivePenalty?: boolean;
        eventId?: string;
        healerCharacterId?: string;
        killerName?: string;
        killerColor?: string;
        killerPortraitUrl?: string;
      }
    ) => {
      pushUndoSnapshot(campaignRef.current, true);
      const currSnapshot = campaignRef.current;
      const duelSnap = activeDuelRef.current;
      const activeTurnCbSnap = currSnapshot.combat.active
        ? currSnapshot.combat.combatants[currSnapshot.combat.currentTurnIndex]
        : undefined;
      const activeCharSnap = currSnapshot.characters.find(
        (c) =>
          c.id === duelSnap?.attackerCharacterId ||
          c.id === activeTurnCbSnap?.referenceId ||
          c.id === activeCharRef.current
      );
      const resolvedKillerName =
        options?.killerName ||
        duelSnap?.attackerName ||
        activeTurnCbSnap?.name ||
        activeCharSnap?.name ||
        'Golpe Fatal';
      const resolvedKillerColor =
        options?.killerColor ||
        duelSnap?.attackerColor ||
        activeCharSnap?.playerColor ||
        activeTurnCbSnap?.color ||
        '#f59e0b';
      const resolvedKillerPortrait =
        options?.killerPortraitUrl || duelSnap?.attackerImageUrl || activeCharSnap?.portraitUrl;

      if (socketRef.current?.connected) {
        socketRef.current.emit('combat:apply-damage', {
          duelImpactId: options?.duelImpactId,
          targetTokenId: targetTokenIdParam,
          amount,
          isHeal,
          rollId,
          damageType,
          applyConditionId,
          conditionDurationRounds,
          isCrit,
          suppressExecution: options?.suppressExecution,
          skipRevivePenalty: options?.skipRevivePenalty,
          eventId: options?.eventId,
          healerCharacterId: options?.healerCharacterId,
          killerName: resolvedKillerName,
          killerColor: resolvedKillerColor,
          killerPortraitUrl: resolvedKillerPortrait,
        });
      } else {
        const curr = campaignRef.current;
        const tok = curr.maps.flatMap((m) => m.tokens).find((t) => t.id === targetTokenIdParam);
        const char = curr.characters.find(
          (c) => c.id === tok?.referenceId || c.id === targetTokenIdParam
        );
        const mon =
          tok?.type === 'monster' && tok.referenceId
            ? curr.compendium.monsters.find((m) => m.id === tok.referenceId)
            : undefined;
        const targetNpc =
          tok?.type === 'npc' && tok.referenceId
            ? curr.npcs.find((n) => n.id === tok.referenceId)
            : undefined;
        const isTargetPermanentlyDead = Boolean(
          char && (char.deathSaves?.dead || (char.deathSaves?.failures ?? 0) >= 3)
        );
        if (isHeal && isTargetPermanentlyDead) {
          stageImpact({tokenId:targetTokenIdParam,amount:0,isHeal:true,state:'dead'});
          return;
        }
        let affinity: VitalityRecord['affinity'] = 'normal';
        let modifier: string | undefined;
        let finalAmt = Math.abs(amount);
        if (!isHeal && damageType) {
          const resolved = resolveDamageWithAffinities(finalAmt, damageType, {
            immunities:
              char?.damageImmunities || mon?.damageImmunities || targetNpc?.damageImmunities,
            resistances:
              char?.damageResistances || mon?.damageResistances || targetNpc?.damageResistances,
            vulnerabilities:
              char?.damageVulnerabilities ||
              mon?.damageVulnerabilities ||
              targetNpc?.damageVulnerabilities,
            activeConditionIds: [
              ...(tok?.activeConditionIds || []),
              ...(char?.activeConditionIds || []),
            ],
            compendiumConditions: curr.compendium.conditions,
          });
          finalAmt = resolved.finalAmount;
          affinity = resolved.affinity;
          modifier = resolved.modifierLabel;
        }
        let tempAbsorbed = 0;
        let dmgAfterTemp = finalAmt;
        if (!isHeal && finalAmt > 0 && char && (char.tempHp || 0) > 0) {
          tempAbsorbed = Math.min(char.tempHp || 0, finalAmt);
          dmgAfterTemp = finalAmt - tempAbsorbed;
        }
        const delta = isHeal ? finalAmt : -dmgAfterTemp;
        if ((char || tok) && !(applyConditionId && !amount && !isHeal)) {
          const previous = char?.hp ?? tok!.hp;
          const max = Math.max(1,char ? computeCharacterStats(char,curr).maxHp : tok!.maxHp);
          const next = Math.max(0,Math.min(max,previous+delta));
          // Saves and falls also carry deduplication IDs, but have no duel to close.
          const duelId = duelSnap?.id === options?.duelImpactId ? duelSnap?.id : undefined;
          stageImpact(impactOf(targetTokenIdParam,previous,next,isHeal,tempAbsorbed,affinity,modifier),duelId);
        }
        const condDef = applyConditionId
          ? curr.compendium.conditions.find((c) => c.id === applyConditionId)
          : undefined;
        const suppressExec = Boolean(options?.suppressExecution);

        updateCampaign((prev) => {
          let working = prev;
          let bossPhaseTitleUpdate: string | undefined;
          let concBrokenForChar = false;
          if (char && !isHeal && char.hp + delta <= 0 && char.concentratingSpell) {
            concBrokenForChar = true;
            const concEffs = (char.activeTrackedEffects || []).filter((e) => e.isConcentration);
            if (concEffs.length > 0) {
              working = removeTrackedEffectsFromState(working, char.id, concEffs);
            }
          }

          const nextChars = working.characters.map((c) => {
            if (c.id !== tok?.referenceId && c.id !== targetTokenIdParam) return c;
            const maxHp = Math.max(1, computeCharacterStats(c, working).maxHp);
            const nextHp = Math.max(0, Math.min(maxHp, c.hp + delta));
            const nextTempHp = Math.max(0, (c.tempHp || 0) - tempAbsorbed);
            let nextConds =
              applyConditionId && !c.activeConditionIds.includes(applyConditionId)
                ? [...c.activeConditionIds, applyConditionId]
                : [...c.activeConditionIds];
            let nextDeathSaves = c.deathSaves;
            if (isHeal && nextHp > 0) {
              nextConds = nextConds.filter((id) => id !== 'cond-inconsciente');
              nextDeathSaves = { successes: 0, failures: 0, stabilized: false, dead: false };
            } else if (!isHeal && c.hp <= 0 && dmgAfterTemp > 0) {
              const prevFail = c.deathSaves?.failures ?? 0;
              const nextFail = Math.min(3, prevFail + (isCrit ? 2 : 1));
              nextDeathSaves = {
                ...(c.deathSaves || { successes: 0, failures: 0 }),
                successes: c.deathSaves?.stabilized ? 0 : c.deathSaves?.successes ?? 0,
                failures: nextFail,
                stabilized: false,
                dead: nextFail >= 3,
              };
            }
            return {
              ...c,
              hp: nextHp,
              tempHp: nextTempHp,
              activeConditionIds: nextConds,
              deathSaves: nextDeathSaves,
              ...(concBrokenForChar ? { concentratingSpell: null } : {}),
            };
          });

          const nextMaps = working.maps.map((m) => {
            const autoLootMarkers: GmMapMarker[] = [];
            const newScars: BattleScar[] = [];
            const resolveLocalScarKind = (dt?: string, crit?: boolean): BattleScarKind => {
              if (crit) return 'black-flash';
              const l = (dt || '').toLowerCase();
              if (/fogo|chama|radiant|solar|calor/.test(l)) return 'scorch';
              if (/frio|gelo|gélid/.test(l)) return 'frost-shatter';
              if (/ácid|acid|venen|necrót|necrot|tóxic/.test(l)) return 'acid-pool';
              if (/concuss|impact|trov|força|forca|elétric|eletric/.test(l)) return 'crater';
              return 'blood-slash';
            };
            const nextTokens = m.tokens.map((t) => {
              const isLinkedCharToken =
                Boolean(char && t.type === 'character' && t.referenceId === char.id);
              if (t.id !== targetTokenIdParam && !isLinkedCharToken) return t;
              const nextHp = Math.max(0, Math.min(t.maxHp, t.hp + delta));
              const killedOffline = !isHeal && t.hp > 0 && nextHp <= 0;
              if (
                t.id === targetTokenIdParam &&
                !isHeal &&
                !suppressExec &&
                !t.isHidden &&
                finalAmt > 0 &&
                (isCrit || killedOffline)
              ) {
                newScars.push({
                  id: `scar-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  x: t.x,
                  y: t.y,
                  size: Math.max(1, t.size || 1),
                  kind: resolveLocalScarKind(damageType, Boolean(isCrit)),
                  rotation: Math.floor(Math.random() * 360),
                  createdAt: Date.now(),
                });
              }
              if (
                t.id === targetTokenIdParam &&
                killedOffline &&
                !suppressExec &&
                !t.isHidden &&
                finalAmt > 0 &&
                t.type !== 'character'
              ) {
                const execEvt: ExecutionCinematicEvent = {
                  id: `exec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  killerName: resolvedKillerName,
                  killerColor: resolvedKillerColor,
                  killerPortraitUrl: resolvedKillerPortrait,
                  victimName: t.name,
                  victimTokenId: t.id,
                  isBoss: Boolean(t.isBoss || (t.size || 1) >= 2),
                  damageType,
                  mapId: m.id,
                  createdAt: Date.now(),
                };
                window.setTimeout(() => {
                  if (activeCutInRef.current) {
                    queuedExecutionRef.current = execEvt;
                  } else {
                    launchExecutionLocalRef.current?.(execEvt);
                  }
                }, 40);
              }
              let nextConds =
                applyConditionId && !(t.activeConditionIds || []).includes(applyConditionId)
                  ? [...(t.activeConditionIds || []), applyConditionId]
                  : [...(t.activeConditionIds || [])];
              if (isHeal && nextHp > 0) {
                nextConds = nextConds.filter((id) => id !== 'cond-inconsciente');
              }
              let nextPhase = t.bossPhase || 1;
              let nextPhaseTitle = t.bossPhase2Title;
              let nextTriggeredIds = t.triggeredBossPhaseIds ? [...t.triggeredBossPhaseIds] : [];
              let restoreLegActions = false;
              if (t.isBoss && t.maxHp > 0 && nextHp > 0) {
                const hpPct = (nextHp / t.maxHp) * 100;
                if (t.bossPhases && t.bossPhases.length > 0) {
                  const sorted = [...t.bossPhases].sort(
                    (a, b) => b.hpThresholdPct - a.hpThresholdPct
                  );
                  sorted.forEach((ph, idx) => {
                    if (hpPct <= ph.hpThresholdPct && !nextTriggeredIds.includes(ph.id)) {
                      nextTriggeredIds.push(ph.id);
                      nextPhase = Math.max(nextPhase, idx + 2);
                      nextPhaseTitle = ph.title;
                      if (ph.restoreLegendaryActions) restoreLegActions = true;
                    }
                  });
                } else if (t.bossPhase2Title && (t.bossPhase || 1) < 2) {
                  const phase2Pct = t.bossPhase2HpPct ?? 50;
                  if (hpPct <= phase2Pct) {
                    nextPhase = 2;
                    restoreLegActions = true;
                  }
                }
              }
              if (nextPhase !== (t.bossPhase || 1) && nextPhaseTitle) {
                bossPhaseTitleUpdate = nextPhaseTitle;
              }
              let droppedNow = false;
              if (
                t.type === 'monster' &&
                t.hp > 0 &&
                nextHp === 0 &&
                !t.lootDropped &&
                mon &&
                ((mon.lootGoldFormula && mon.lootGoldFormula.trim()) ||
                  (mon.lootItems && mon.lootItems.length > 0))
              ) {
                droppedNow = true;
                const goldVal = mon.lootGoldFormula?.trim()
                  ? Math.max(0, evaluateFormula(mon.lootGoldFormula.trim()).total)
                  : 0;
                const lootDisplayName = isTokenNameHiddenFromPlayers(t, working)
                  ? 'Inimigo Desconhecido'
                  : t.name;
                autoLootMarkers.push({
                  id: `loot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  x: t.x,
                  y: t.y,
                  kind: 'chest',
                  title: `Espólio: ${lootDisplayName}`,
                  description: `Itens e moedas deixados por ${lootDisplayName}.`,
                  revealed: true,
                  lootGold: goldVal > 0 ? goldVal : undefined,
                  lootItems: mon.lootItems?.map((li) => ({ ...li })),
                });
              }
              return {
                ...t,
                hp: nextHp,
                activeConditionIds: nextConds,
                ...(droppedNow ? { lootDropped: true } : {}),
                ...(nextPhase !== (t.bossPhase || 1)
                  ? {
                      bossPhase: nextPhase,
                      bossPhase2Title: nextPhaseTitle,
                      triggeredBossPhaseIds: nextTriggeredIds,
                      ...(restoreLegActions
                        ? {
                            legendaryActionsRemaining:
                              t.legendaryActionsMax ?? t.legendaryActionsRemaining,
                          }
                        : {}),
                    }
                  : {}),
              };
            });
            return {
              ...m,
              tokens: nextTokens,
              ...(autoLootMarkers.length > 0
                ? { gmMarkers: [...(m.gmMarkers || []), ...autoLootMarkers] }
                : {}),
              ...(newScars.length > 0
                ? { battleScars: [...(m.battleScars || []), ...newScars].slice(-60) }
                : {}),
            };
          });

          const previousHp = char?.hp ?? tok?.hp ?? 0;
          const appliedHp = (char ? nextChars.find(c=>c.id===char.id)?.hp
            : nextMaps.flatMap(m=>m.tokens).find(t=>t.id===tok?.id)?.hp) ?? previousHp;
          const hpChange = appliedHp - previousHp;
          return {
            ...working,
            characters: nextChars,
            maps: nextMaps,
            combatLog: !tok?.isHidden && (char || tok) && amount !== 0
              ? [...(working.combatLog || []).slice(-119), {
                  id: `damage-${Date.now()}-${Math.random().toString(36).slice(2,7)}`, timestamp: new Date().toISOString(),
                  category: isHeal ? 'heal' as const : 'damage' as const, actorName: char?.name || tok!.name, actorKind: char ? 'hero' as const : tok!.type === 'npc' ? 'npc' as const : 'monster' as const,
                  recovery: isHeal && char && char.hp <= 0 && nextChars.some(c=>c.id===char.id && c.hp>0) ? {characterId:char.id, healerName:working.characters.find(c=>c.id===options?.healerCharacterId)?.name} : undefined,
                  eventId: options?.eventId, eventTargetId: tok?.id || targetTokenIdParam,
                  concentrationState: concBrokenForChar ? 'lost' as const : undefined,
                  actualDamage: !isHeal ? finalAmt : undefined,
                  vitality: { characterId: char?.id, tokenId: tok?.id, amount: Math.abs(amount), revision: 0, affinity,
                    hpBefore: char?.hp ?? tok!.hp, maxHpBefore: char ? computeCharacterStats(char, working).maxHp : tok!.maxHp,
                    tempBefore: char?.tempHp || 0, tempApplied: -tempAbsorbed,
                    hpApplied: hpChange },
                  summary: isHeal ? `recuperou +${Math.max(0,hpChange)} PV` : `perdeu ${Math.min(char?.hp ?? tok?.hp ?? 0, dmgAfterTemp)} PV`,
                  detail: isHeal ? undefined : describeDamage(amount, damageType, finalAmt, modifier, tempAbsorbed, Math.min(char?.hp ?? tok?.hp ?? 0, dmgAfterTemp)),
                }]
              : working.combatLog,
            activeBoss:
              working.activeBoss && working.activeBoss.id === targetTokenIdParam
                ? {
                    ...working.activeBoss,
                    hp: Math.max(0, Math.min(working.activeBoss.maxHp, working.activeBoss.hp + delta)),
                    ...(bossPhaseTitleUpdate ? { title: bossPhaseTitleUpdate } : {}),
                  }
                : working.activeBoss,
            combat: working.combat.active
              ? {
                  ...working.combat,
                  combatants: working.combat.combatants.map((cb) => {
                    const matches =
                      (cb.tokenId && cb.tokenId === targetTokenIdParam) ||
                      Boolean(
                        cb.type === 'character' &&
                          char &&
                          cb.referenceId === char.id
                      );
                    if (!matches) return cb;
                    const wasDownCb = cb.hp <= 0;
                    const nextCbHp = Math.max(0, Math.min(cb.maxHp, cb.hp + delta));
                    const nextEffects =
                      applyConditionId && condDef
                        ? [
                            ...cb.effects.filter((ef) => ef.conditionId !== applyConditionId),
                            {
                              id: `eff-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                              label: condDef.name,
                              conditionId: applyConditionId,
                              remainingRounds: conditionDurationRounds || 3,
                              sourceEventId: options?.eventId,
                              sourceName: 'Combate',
                            },
                          ]
                        : cb.effects;
                    const baseCb = {
                      ...cb,
                      hp: nextCbHp,
                      effects: nextEffects,
                      ...(concBrokenForChar ? { concentratingSpell: null } : {}),
                    };
                    // BG3 Revive Rule: healing a downed combatant from 0 PV spends their Standard Action (unless GM manual +1/+5)
                    if (isHeal && !options?.skipRevivePenalty && wasDownCb && nextCbHp > 0) {
                      const activeTurnCb =
                        working.combat.combatants[working.combat.currentTurnIndex];
                      return applyBg3ReviveActionPenalty(
                        baseCb,
                        Boolean(activeTurnCb && activeTurnCb.id === cb.id)
                      );
                    }
                    return baseCb;
                  }),
                }
              : working.combat,
            rollLog: rollId
              ? working.rollLog.map((r) => (r.id === rollId ? { ...r, applied: true } : r))
              : working.rollLog,
          };
        });

        // Offline D&D 5e Concentration Save Trigger when concentrating character takes damage and stays > 0 PV!
        if (!isHeal && finalAmt > 0 && char && char.concentratingSpell && char.hp + delta > 0) {
          const concDc = Math.max(10, Math.floor(finalAmt / 2));
          const charTok = tok || curr.maps.flatMap((m) => m.tokens).find((t) => t.type === 'character' && t.referenceId === char.id);
          window.setTimeout(() => {
            startConcentrationPromptRef.current?.({
              tokenId: charTok?.id || targetTokenIdParam,
              characterId: char.id,
              name: char.name,
              spellName: char.concentratingSpell!,
              dc: concDc,
              damageTaken: finalAmt,
              focusCheck: {spell:char.concentratingSpell!,damage:finalAmt,absorbed:Math.min(finalAmt,char.tempHp||0),element:damageType},
              eventId: options?.eventId,
            });
          }, 90);
        }
      }
    },
    [pushUndoSnapshot, updateCampaign]
  );

  const partyRest = useCallback(
    (kind: 'short' | 'long') => {
      const curr = campaignRef.current;
      const livingChars = curr.characters.filter(
        (c) => c.hp > 0 && !c.deathSaves?.dead && (c.deathSaves?.failures || 0) < 3
      );
      if (livingChars.length === 0) {
        const id = `rest-empty-${Date.now()}`;
        setTacticalAlert({ id, message: 'Nenhum herói vivo disponível para descansar.' });
        window.setTimeout(() => {
          setTacticalAlert((curr) => (curr?.id === id ? null : curr));
        }, 3500);
        return;
      }

      updateCampaign((prev) => {
        let working = prev;
        for (const c of prev.characters) {
          if (c.hp <= 0 || c.deathSaves?.dead || (c.deathSaves?.failures || 0) >= 3) {
            continue;
          }
          const res = applyCharacterRestToState(working, c.id, kind);
          if (res) {
            working = res.nextState;
          }
        }

        const logEntry: CombatLogEntry = {
          id: `clog-rest-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          category: 'heal',
          actorName: 'Grupo',
          actorKind: 'system',
          actorColor: kind === 'long' ? '#a78bfa' : '#f59e0b',
          summary:
            kind === 'long'
              ? `concluiu um Descanso Longo (${livingChars.length} heróis com PV, recursos e cargas restaurados!)`
              : `concluiu um Descanso Curto (${livingChars.length} heróis recuperaram fôlego e cargas curtas!)`,
        };

        return {
          ...working,
          combatLog: [...(working.combatLog || []).slice(-119), logEntry],
        };
      });

      const banner: RestBannerState = {
        id: `rest-${Date.now()}`,
        kind,
        summary:
          kind === 'long'
            ? `${livingChars.length} heróis restauraram 100% de PV, recursos e cargas de habilidades.`
            : `${livingChars.length} heróis recuperaram PV (Dado de Vida), 1/3 de energia e cargas curtas.`,
        affectedCount: livingChars.length,
      };
      if (socketRef.current?.connected) {
        socketRef.current.emit('rest:announce', banner);
      } else {
        setActiveRestBanner(banner);
        soundEngine.playSfxPreset('campfire');
        window.setTimeout(() => {
          setActiveRestBanner((b) => (b?.id === banner.id ? null : b));
        }, 4200);
      }
    },
    [updateCampaign]
  );

  const { recordCombatStat, endCombatWithSummary, startCombatFromMap, showInitiativeCeremony } =
    useCombatLifecycle({
      campaignRef, socketRef, combatStatsRef, updateCampaign, pushCombatLog, sendRoll,
      setOpportunityQueue, setActiveMvpSummary, setInitiativeCeremony,
    });

  const fireProjectileVfx = useCallback(
    (params: {
      fromToken?: MapToken;
      toToken?: MapToken;
      toX?: number;
      toY?: number;
      title?: string;
      damageType?: string;
      applyConditionId?: string;
      range?: string;
      kind?: ProjectileVfxKind;
      melee?: MapProjectileVfx['melee'];
      shot?: MapProjectileVfx['shot'];
      impactKind?: ProjectileVfxKind;
      isCrit?: boolean;
      outcome?: MapProjectileVfx['outcome'];
      flightMs?: number;
    }) => {
      const curr = campaignRef.current;
      const activeMap =
        (params.toToken && curr.maps.find((m) => m.tokens.some((t) => t.id === params.toToken!.id))) ||
        (params.fromToken && curr.maps.find((m) => m.tokens.some((t) => t.id === params.fromToken!.id))) ||
        curr.maps.find((m) => m.id === curr.activeMapId);
      if (!activeMap) return;
      const toX =
        typeof params.toX === 'number'
          ? params.toX
          : params.toToken
            ? params.toToken.x + (params.toToken.size || 1) / 2
            : undefined;
      const toY =
        typeof params.toY === 'number'
          ? params.toY
          : params.toToken
            ? params.toToken.y + (params.toToken.size || 1) / 2
            : undefined;
      if (toX === undefined || toY === undefined) return;
      const fromX = params.fromToken
        ? params.fromToken.x + (params.fromToken.size || 1) / 2
        : toX;
      const fromY = params.fromToken
        ? params.fromToken.y + (params.fromToken.size || 1) / 2
        : toY;

      const proj: MapProjectileVfx = {
        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        mapId: activeMap.id,
        fromX,
        fromY,
        toX,
        toY,
        kind:
          params.kind ||
          detectProjectileKind({
            title: params.title,
            damageType: params.damageType,
            applyConditionId: params.applyConditionId,
            range: params.range,
          }),
        melee: params.melee,
        shot: params.shot,
        impactKind: params.impactKind,
        isCrit: params.isCrit,
        outcome: params.outcome,
        targetSize: params.toToken?.size,
        flightMs: params.flightMs,
        label: params.title,
      };
      if (socketRef.current?.connected) {
        socketRef.current.emit('vfx:projectile', proj);
      } else {
        setProjectileVfx((prev) => [...prev, proj]);
        if (proj.isCrit) {
          setScreenShakeActive(true);
          setScreenShakeIntensity('heavy');
          window.setTimeout(() => {
            setScreenShakeActive(false);
            setScreenShakeIntensity('none');
          }, 520);
          soundEngine.playSfxPreset('crit');
          triggerShockwave(proj.toX, proj.toY, '#facc15', 145);
        }
        window.setTimeout(() => {
          setProjectileVfx((prev) => prev.filter((p) => p.id !== proj.id));
        }, 1300);
      }
    },
    []
  );

  const triggerElementalComboAtCells = useCallback(
    (
      seedCells: Array<{ x: number; y: number }>,
      damageType: string | undefined,
      actorName: string,
      actorColor: string,
      explicitMapId?: string
    ) => {
      const curr = campaignRef.current;
      const activeMap =
        (explicitMapId && curr.maps.find((m) => m.id === explicitMapId)) ||
        curr.maps.find((m) => m.id === curr.activeMapId);
      if (!activeMap || !activeMap.elementalSurfaces || seedCells.length === 0) return;
      const combo = resolveElementalSurfaceCombo(activeMap.elementalSurfaces, seedCells, damageType);
      if (!combo || !combo.triggered) return;

      const cellKeySet = new Set(combo.affectedCells.map((c) => `${c.x},${c.y}`));
      // 1. Find all living, grounded visible tokens standing on any connected puddle cell (flying tokens > 0m are immune!)
      const affectedTokens = activeMap.tokens.filter((tok) => {
        if (tok.isHidden || tok.hp <= 0 || (tok.elevationMeters || 0) > 0) return false;
        const size = Math.max(1, tok.size || 1);
        for (let dx = 0; dx < size; dx++) {
          for (let dy = 0; dy < size; dy++) {
            if (cellKeySet.has(`${Math.floor(tok.x) + dx},${Math.floor(tok.y) + dy}`)) {
              return true;
            }
          }
        }
        return false;
      });

      const comboRoll = evaluateFormula(combo.bonusDamageFormula);
      const bonusDmg = Math.max(1, comboRoll.total);

      // 2. Atomically transform connected puddle cells AND append BG3 combat log in ONE updateCampaign call
      const logEntry: CombatLogEntry = {
        id: `clog-combo-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        category: 'spell',
        actorName: actorName || 'Terreno',
        actorKind: 'system',
        actorColor: actorColor || '#38bdf8',
        summary: `COMBO ELEMENTAL: ${combo.comboName} propagou por ${combo.affectedCells.length} células e atingiu ${affectedTokens.length} alvo(s)!`,
        detail: `${combo.bonusDamageFormula} = ${bonusDmg} (${combo.bonusDamageType})`,
      };
      updateCampaign((prev) => ({
        ...prev,
        maps: prev.maps.map((m) => {
          if (m.id !== activeMap.id) return m;
          const nextSurfaces = { ...(m.elementalSurfaces || {}) };
          combo.affectedCells.forEach((c) => {
            nextSurfaces[`${c.x},${c.y}`] = combo.nextSurface;
          });
          return { ...m, elementalSurfaces: nextSurfaces };
        }),
        combatLog: [...(prev.combatLog || []).slice(-119), logEntry],
      }));

      // 3. Play synced SFX + VFX burst at puddle center
      const centerCell = combo.affectedCells[Math.floor(combo.affectedCells.length / 2)];
      if (socketRef.current?.connected) {
        socketRef.current.emit('sound:trigger', {
          action: 'sfx',
          presetKey: combo.sfx,
          name: combo.comboName,
        });
      } else {
        soundEngine.playSfxPreset(combo.sfx);
      }
      fireProjectileVfx({
        toX: centerCell.x + 0.5,
        toY: centerCell.y + 0.5,
        kind: combo.vfxKind,
        isCrit: true,
        title: combo.comboName,
      });

      // 4. Apply bonus damage/condition safely after surface update lands
      if (affectedTokens.length > 0) {
        recordCombatStat(actorName, actorColor, { damage: bonusDmg * affectedTokens.length });
        window.setTimeout(() => {
          affectedTokens.forEach((tok) => {
            applyDamage(
              tok.id,
              bonusDmg,
              false,
              undefined,
              combo.bonusDamageType,
              combo.applyConditionId,
              2
            );
          });
        }, 160);
      }
    },
    [applyDamage, fireProjectileVfx, recordCombatStat, updateCampaign]
  );

  const sendHandout = useCallback((handout: Omit<HandoutPayload, 'id' | 'sentAt'>) => {
    const payload: HandoutPayload = {
      ...handout,
      id: `handout-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      sentAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    };
    if (socketRef.current?.connected) {
      socketRef.current.emit('handout:show', payload);
    } else {
      setHandouts(prev => [...prev, payload]);
    }
  }, []);

  const triggerSound = useCallback(
    (payload: {
      action: 'ambient' | 'sfx' | 'stop-ambient';
      presetKey: string;
      name: string;
      customUrl?: string;
    }) => {
      if (socketRef.current?.connected) {
        socketRef.current.emit('sound:trigger', payload);
      } else {
        const resolvedUrl = payload.customUrl ? resolveAssetUrl(payload.customUrl) : undefined;
        if (payload.action === 'stop-ambient') {
          soundEngine.stopAmbient();
          setActiveAmbientName(null);
        } else if (payload.action === 'ambient') {
          setActiveAmbientName(payload.name);
          if (resolvedUrl) {
            soundEngine.playCustomUrl(resolvedUrl, true);
          } else {
            soundEngine.playAmbientPreset(payload.presetKey);
          }
        } else {
          if (resolvedUrl) {
            soundEngine.playCustomUrl(resolvedUrl, false);
          } else {
            soundEngine.playSfxPreset(payload.presetKey);
          }
        }
      }
    },
    [resolveAssetUrl]
  );

  const playCharacterTheme = useCallback((char: Character) => {
    if (!char.themeMusicUrl) return;
    const payload = {
      characterName: char.name,
      characterColor: char.playerColor || char.tokenColor || '#e0b84c',
      title: char.themeMusicTitle || `Tema de ${char.name}`,
      url: char.themeMusicUrl,
    };
    if (socketRef.current?.connected) {
      socketRef.current.emit('music:play-character-theme', payload);
    } else {
      soundEngine.playCustomUrl(resolveAssetUrl(payload.url), true);
      setActiveAmbientName(`Tema: ${char.name}`);
    }
  }, [resolveAssetUrl]);

  const announceBoss = useCallback(
    (boss: BossBannerState | null) => {
      if (socketRef.current?.connected) {
        socketRef.current.emit('boss:announce', boss);
      } else {
        updateCampaign((prev) => ({ ...prev, activeBoss: boss }));
      }
      if (boss) {
        soundEngine.playSfxPreset('roar');
      }
    },
    [updateCampaign]
  );

  const emitPointerMove = useCallback(
    (mapId: string, xPct: number, yPct: number) => {
      const char = campaignRef.current.characters.find((c) => c.id === activeCharRef.current);
      const pointer: MapPointerState = {
        playerId: myPlayerId,
        playerName: roleRef.current === 'gm' ? 'Mestre' : char?.name || myPlayerName,
        color:
          roleRef.current === 'gm'
            ? myPlayerColor || '#e0b84c'
            : char?.playerColor || myPlayerColor,
        mapId,
        xPct,
        yPct,
        active: true,
        updatedAt: Date.now(),
      };
      setActivePointers((prev) => ({ ...prev, [myPlayerId]: pointer }));
      if (socketRef.current?.connected) {
        socketRef.current.emit('pointer:move', pointer);
      }
    },
    [myPlayerColor, myPlayerId, myPlayerName]
  );

  const emitPointerHide = useCallback(() => {
    setActivePointers((prev) => {
      const copy = { ...prev };
      delete copy[myPlayerId];
      return copy;
    });
    if (socketRef.current?.connected) {
      socketRef.current.emit('pointer:hide', myPlayerId);
    }
  }, [myPlayerId]);

  const requestSkillCheck = useCallback(
    (
      skillOrAttrId: string,
      label: string,
      dc: number,
      options?: {
        targetCharacterIds?: string[];
        targetScopeLabel?: string;
        assignments?: Record<string, string>;
        challengeId?: string;
        hideDc?: boolean;
        isGroupCheck?: boolean;
      }
    ) => {
      const req: SkillCheckRequest = {
        id: `chk-${Date.now()}`,
        skillOrAttrId,
        label,
        dc,
        targetCharacterIds:
          options?.targetCharacterIds && options.targetCharacterIds.length > 0
            ? options.targetCharacterIds
            : undefined,
        assignments: options?.assignments,
        challengeId: options?.challengeId,
        targetScopeLabel: options?.targetScopeLabel,
        hideDc: Boolean(options?.hideDc),
        isGroupCheck: Boolean(options?.isGroupCheck),
        createdAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        results: [],
      };
      if (socketRef.current?.connected) {
        socketRef.current.emit('check:request', req);
      } else {
        setActiveSkillCheck(current => current ?? req);
      }
    },
    []
  );

  const submitSkillCheckResult = useCallback(
    (res: {
      checkId: string;
      characterId: string;
      characterName: string;
      playerColor: string;
      total: number;
      d20?: number;
      passed: boolean;
    }) => {
      if (socketRef.current?.connected) {
        socketRef.current.emit('check:submit-result', res);
      } else {
        setActiveSkillCheck((prev) =>
          prev && prev.id === res.checkId
            ? { ...prev, results: [...prev.results.filter((x) => x.characterId !== res.characterId), res] }
            : prev
        );
      }
    },
    []
  );

  const dismissSkillCheck = useCallback(() => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('check:dismiss');
    } else {
      setActiveSkillCheck(null);
    }
  }, []);

  const grantCardReward = useCallback((reward: Omit<CardRewardNotification, 'id'>) => {
    const full: CardRewardNotification = {
      ...reward,
      id: `rew-${Date.now()}`,
    };
    if (socketRef.current?.connected) {
      socketRef.current.emit('reward:grant', full);
    } else {
      setActiveReward(full);
    }
  }, []);

  const sendPing = useCallback(
    (mapId: string, x: number, y: number, color: string, signal?:MapPing['signal']) => {
      const ownChar =
        roleRef.current === 'player'
          ? campaignRef.current.characters.find((c) => c.ownerPlayerId === myPlayerId) ||
            campaignRef.current.characters.find((c) => c.id === activeCharRef.current)
          : undefined;
      const sender =
        roleRef.current === 'gm'
          ? campaignRef.current.gmName || 'Mestre'
          : ownChar?.name || myPlayerName || 'Jogador';
      if (socketRef.current?.connected) {
        socketRef.current.emit('map:ping', { mapId, x, y, color, sender, signal });
      } else {
        const id = `ping-${Date.now()}`;
        setPings((prev) => [...prev.slice(-7), { id, mapId, x, y, color, sender, signal }]);
        window.setTimeout(() => {
          setPings((prev) => prev.filter((p) => p.id !== id));
        }, signal ? 5500 : 1250);
      }
    },
    [myPlayerId, myPlayerName]
  );

  const emitTokenSpeech = useCallback((payload: Omit<TokenSpeechEvent, 'id' | 'createdAt'>) => {
    const full: TokenSpeechEvent = {
      ...payload,
      id: newEventId('sp'),
      createdAt: Date.now(),
    };
    if (socketRef.current?.connected) {
      socketRef.current.emit('token:speech', full);
    } else {
      speak(full);
    }
  }, [speak]);

  const emitTempDrawing = useCallback((stroke: Omit<MapDrawingStroke, 'id' | 'createdAt'>) => {
    if (!stroke.mapId || !stroke.points || stroke.points.length < 2) return;
    const full: MapDrawingStroke = {
      ...stroke,
      permanent: false,
      id: `drw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
    };
    if (socketRef.current?.connected) {
      socketRef.current.emit('map:draw', full);
    } else {
      setTempDrawings((prev) => [...prev.slice(-45), full]);
      window.setTimeout(() => {
        setTempDrawings((prev) => prev.filter((d) => d.id !== full.id));
      }, 8200);
    }
  }, []);

  const clearMapDrawings = useCallback(
    (mapId: string) => {
      if (!mapId) return;
      setTempDrawings((prev) => prev.filter((d) => d.mapId !== mapId));
      if (socketRef.current?.connected) {
        socketRef.current.emit('map:draw-clear', { mapId });
      }
      updateCampaign((prev) => ({
        ...prev,
        maps: prev.maps.map((m) => (m.id === mapId ? { ...m, drawings: [] } : m)),
      }));
    },
    [updateCampaign]
  );

  const createNewCampaign = useCallback(
    async (params: {
      name: string;
      description: string;
      coverUrl?: string;
      gmName?: string;
      attributePointBudget?: number;
      maxTrainedSkills?: number;
    }) => {
      setServerUrl('');
      serverUrlRef.current = '';
      try {
        const res = await fetch('/api/campaigns/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        if (!res.ok) {
          let errMsg = `Erro do servidor (${res.status})`;
          try {
            const payload = (await res.json()) as { error?: string };
            if (payload?.error) errMsg = payload.error;
          } catch {
            // keep default status message
          }
          await openAlertDialog(
            `Não foi possível criar a campanha: ${errMsg}`,
            'Erro ao Criar Campanha'
          );
          return;
        }
        const next = (await res.json()) as CampaignState;
        resetLocalEphemeralState();
        const synced = syncCampaignDerivedCharacterStats(next);
        campaignRef.current = synced;
        setCampaign(synced);
        setIsGmHostSession(true);
        setRole('gm');
        await refreshSavedCampaigns();
        setInLobby(false);
      } catch (err) {
        await openAlertDialog(
          `Não foi possível conectar ao servidor local para criar a campanha. (${String(err)})`,
          'Erro de Conexão'
        );
      }
    },
    [refreshSavedCampaigns, resetLocalEphemeralState, setInLobby, setIsGmHostSession, setRole, setServerUrl]
  );

  const loadSavedCampaign = useCallback(
    async (id: string): Promise<boolean> => {
      setServerUrl('');
      serverUrlRef.current = '';
      try {
        const res = await fetch(`/api/campaigns/load/${encodeURIComponent(id)}`, {
          method: 'POST',
        });
        if (!res.ok) {
          let errMsg = `Erro do servidor (${res.status})`;
          try {
            const payload = (await res.json()) as { error?: string };
            if (payload?.error) errMsg = payload.error;
          } catch {
            // keep default
          }
          await openAlertDialog(
            `Não foi possível abrir a campanha salva: ${errMsg}`,
            'Erro ao Abrir Campanha'
          );
          return false;
        }
        const next = (await res.json()) as CampaignState;
        resetLocalEphemeralState();
        const synced = syncCampaignDerivedCharacterStats(next);
        campaignRef.current = synced;
        setCampaign(synced);
        setIsGmHostSession(true);
        setRole('gm');
        setInLobby(false);
        return true;
      } catch (err) {
        await openAlertDialog(
          `Não foi possível conectar ao servidor local para abrir a campanha. (${String(err)})`,
          'Erro de Conexão'
        );
        return false;
      }
    },
    [resetLocalEphemeralState, setInLobby, setIsGmHostSession, setRole, setServerUrl]
  );

  const deleteSavedCampaign = useCallback(
    async (id: string) => {
      try {
        const res = await fetch(`/api/campaigns/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          await openAlertDialog('Não foi possível excluir a campanha salva.', 'Erro ao Excluir');
          return;
        }
        await refreshSavedCampaigns();
      } catch {
        await openAlertDialog('Erro de conexão ao excluir a campanha.', 'Erro de Conexão');
      }
    },
    [refreshSavedCampaigns]
  );

  const enterTableAsPlayer = useCallback(
    async (params: { targetServerUrl: string; playerName: string; playerColor: string }) => {
      const base = params.targetServerUrl.trim().replace(/\/+$/, '');
      let joined: CampaignState;
      try {
        const statusRes = await fetch(`${base}/api/room-status?version=${TABLE_VERSION}`);
        if (!statusRes.ok) {
          await openAlertDialog(versionMessage(undefined), 'Versão da mesa não confirmada');
          return;
        }
        const status = (await statusRes.json()) as { version?: string; open?: boolean; hasGm?: boolean };
        if (!compatibleVersion(status?.version)) {
          await openAlertDialog(versionMessage(status?.version), 'Versões diferentes');
          return;
        }
        if (status && status.open === false) {
          await openAlertDialog(
            'A sala está fechada no momento porque o Mestre não está na mesa. Aguarde o Mestre abrir a sessão para entrar.',
            'Sala Fechada'
          );
          return;
        }
        const snapshot = await fetch(`${base}/api/campaign?version=${TABLE_VERSION}&role=player&playerId=${encodeURIComponent(myPlayerId)}`);
        if (snapshot.status === 426) {
          await openAlertDialog(versionMessage((await snapshot.json()).version), 'Versões diferentes');
          return;
        }
        if (!snapshot.ok) throw new Error('campaign unavailable');
        joined = syncCampaignDerivedCharacterStats(await snapshot.json());
      } catch {
        await openAlertDialog(
          `Não foi possível alcançar o servidor "${base || 'local'}". Verifique o endereço/link da sala e se o Mestre abriu a mesa.`,
          'Servidor Inacessível'
        );
        return;
      }
      resetLocalEphemeralState();
      setMyPlayerName(params.playerName.trim() || 'Aventureiro');
      setMyPlayerColorState(params.playerColor);
      localStorage.setItem('rpg_player_color', params.playerColor);
      setIsGmHostSession(false);
      setRole('player');
      if (base === serverUrlRef.current && !socketRef.current?.connected) socketRef.current?.connect();
      setServerUrl(base);
      serverUrlRef.current = base;
      campaignRef.current = joined;
      setCampaign(joined);
      refreshSavedHeroes().catch(() => {});
      setInLobby(false);
    },
    [myPlayerId, refreshSavedHeroes, resetLocalEphemeralState, setInLobby, setIsGmHostSession, setMyPlayerName, setRole, setServerUrl]
  );

  const resetCampaign = useCallback(async () => {
    if (roleRef.current !== 'gm' && !isGmHostSessionRef.current) return;
    resetLocalEphemeralState();
    try {
      const base = serverUrlRef.current || '';
      const res = await fetch(`${base}/api/campaign/reset`, { method: 'POST' });
      if (res.ok) {
        const next = await res.json();
        const synced = syncCampaignDerivedCharacterStats(next);
        campaignRef.current = synced;
        setCampaign(synced);
        return;
      }
    } catch {
      // ignore
    }
    const starter = createStarterCampaign();
    campaignRef.current = starter;
    setCampaign(starter);
  }, [resetLocalEphemeralState]);

  const importCampaign = useCallback(async (next: CampaignState) => {
    if (roleRef.current !== 'gm' && !isGmHostSessionRef.current) return;
    resetLocalEphemeralState();
    try {
      const base = serverUrlRef.current || '';
      const res = await fetch(`${base}/api/campaign/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      if (res.ok) {
        const updated = await res.json();
        const synced = syncCampaignDerivedCharacterStats(updated);
        campaignRef.current = synced;
        setCampaign(synced);
        return;
      }
    } catch {
      // ignore
    }
    const synced = syncCampaignDerivedCharacterStats(next);
    campaignRef.current = synced;
    setCampaign(synced);
  }, [resetLocalEphemeralState]);

  const dismissHandout = useCallback(() => setHandouts(prev => prev.slice(1)), []);
  const dismissRollOverlay = useCallback(() => setLatestRollForOverlay(null), []);
  const dismissRollToast = useCallback((id: string) => {
    setRecentRollToasts((prev) => prev.filter((r) => r.id !== id));
  }, []);
  const dismissReward = useCallback(() => setActiveReward(null), []);

  const sendPlayerRequest = useCallback(
    (type: PlayerRequest['type'], label: string, note?: string) => {
      const char =
        roleRef.current === 'player'
          ? campaignRef.current.characters.find(
              (c) =>
                c.ownerPlayerId === myPlayerId ||
                c.id === activeCharRef.current
            )
          : campaignRef.current.characters.find((c) => c.id === activeCharRef.current) ||
            campaignRef.current.characters[0];
      if (!char) return;
      if (
        (type === 'short-rest' || type === 'long-rest' || type === 'heal-mp') &&
        (char.hp <= 0 || char.deathSaves?.dead || (char.deathSaves?.failures || 0) >= 3)
      ) {
        showTacticalAlert('Personagens caídos ou mortos (0 PV) não podem pedir descanso ou cura!');
        return;
      }
      const reqPayload: PlayerRequest = {
        id: newEventId('preq'),
        characterId: char.id,
        characterName: char.name,
        playerColor: char.playerColor || char.tokenColor || '#38bdf8',
        type,
        label,
        note,
        createdAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      };
      if (socketRef.current?.connected) {
        socketRef.current.emit('request:send', reqPayload);
      } else {
        setPendingRequests((prev) => [...prev, reqPayload]);
      }
      const id = `rtoast-${Date.now()}`;
      setRequestToast({ id, label: `Solicitação enviada: ${label}`, approved: true });
      window.setTimeout(() => {
        setRequestToast((curr) => (curr?.id === id ? null : curr));
      }, 3000);
    },
    []
  );

  const resolvePlayerRequest = useCallback((requestId: string, approved: boolean) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('request:resolve', { requestId, approved });
    } else {
      setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));
    }
  }, []);

  const showTacticalAlert = useCallback((message: string) => {
    const id = `tact-${Date.now()}`;
    const safeMsg = maskHiddenNamesInText(message, roleRef.current, campaignRef.current);
    setTacticalAlert({ id, message: safeMsg });
    window.setTimeout(() => {
      setTacticalAlert((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }, []);
  showTacticalAlertRef.current = showTacticalAlert;

  const enqueueOpportunityPrompts = useCallback((prompts: OpportunityAttackPrompt[]) => {
    if (!prompts.length) return;
    const socket = socketRef.current;
    if (socket) { if (socket.connected) socket.emit('opportunity:enqueue', prompts); return; }
    setOpportunityQueue(previous => [...previous, ...prompts.filter(p => !previous.some(old => old.id === p.id))]);
  }, []);

  const triggerOpportunityPrompt = useCallback((prompt: OpportunityAttackPrompt | null, expectedId?:string) => {
    if (prompt) { enqueueOpportunityPrompts([prompt]); return; }
    const first = opportunityQueueRef.current[0];
    if (!first || (expectedId && expectedId!==first.id)) return;
    const socket = socketRef.current;
    if (socket) { if (socket.connected) socket.emit('opportunity:advance', first.id); return; }
    setOpportunityQueue(previous => previous[0]?.id === first.id ? previous.slice(1) : previous);
  }, [enqueueOpportunityPrompts]);

  const performCombatManeuver = useCallback(
    (
      maneuver:
        | 'dash'
        | 'disengage'
        | 'dodge'
        | 'action-surge'
        | 'shove'
        | 'grapple'
        | 'escape-grapple'
        | 'release-grapple'
        | 'ready'
        | 'hide'
        | 'help'
        | 'jump',
      actorTokenId?: string
    ) => {
      const curr = campaignRef.current;
      const viewedIdForManeuver = resolveViewedMapId(
        curr,
        roleRef.current,
        roleRef.current === 'player' ? activeCharRef.current : undefined
      );
      const activeMap =
        (actorTokenId && curr.maps.find((m) => m.tokens.some((t) => t.id === actorTokenId))) ||
        curr.maps.find((m) => m.id === viewedIdForManeuver) ||
        curr.maps.find((m) => m.id === curr.activeMapId);
      const explicitToken = actorTokenId
        ? activeMap?.tokens.find((t) => t.id === actorTokenId)
        : undefined;

      const char =
        explicitToken
          ? explicitToken.type === 'character' && explicitToken.referenceId
            ? curr.characters.find((c) => c.id === explicitToken.referenceId)
            : undefined
          : roleRef.current === 'player'
            ? curr.characters.find((c) => c.ownerPlayerId === myPlayerId) ||
              curr.characters.find((c) => c.id === activeCharRef.current)
            : curr.characters.find((c) => c.id === activeCharRef.current) ||
              curr.characters[0];

      const combat = combatOnMap(curr, activeMap?.id);
      if (!combat.active) {
        showTacticalAlert('As manobras de combate ficam ativas durante o combate.');
        return;
      }

      const activeTurnCb = combat.combatants[combat.currentTurnIndex];
      const targetCb =
        (explicitToken &&
          combat.combatants.find(
            (cb) =>
              cb.tokenId === explicitToken.id ||
              (explicitToken.type === 'character' &&
                explicitToken.referenceId &&
                cb.type === 'character' &&
                cb.referenceId === explicitToken.referenceId)
          )) ||
        (char && combat.combatants.find((cb) => cb.type === 'character' && cb.referenceId === char.id)) ||
        (roleRef.current === 'gm' ? activeTurnCb : undefined);

      if (!targetCb) {
        showTacticalAlert('Combatente não encontrado no rastreador de iniciativa.');
        return;
      }
      if ((char && char.hp <= 0) || targetCb.hp <= 0) {
        showTacticalAlert(`${targetCb.name} está caído (0 PV) e não pode realizar manobras!`);
        return;
      }
      const actorTokForIncap =
        explicitToken ||
        curr.maps
          .flatMap((m) => m.tokens)
          .find(
            (t) =>
              (targetCb.tokenId && t.id === targetCb.tokenId) ||
              (char && t.type === 'character' && t.referenceId === char.id)
          );
      if (
        actorTokForIncap &&
        isTokenIncapacitated(actorTokForIncap, char, curr.compendium.conditions)
      ) {
        showTacticalAlert(
          `${targetCb.name} está incapacitado (Paralisado/Atordoado/Inconsciente) e não pode realizar manobras!`
        );
        return;
      }

      const isRogueCunningAction = Boolean(
        char && char.classId === 'classe-ladino' && (char.level ?? 1) >= 2
      );

      // D&D 5e Grapple / Escape Grapple / Release Grapple / Ready Action
      if (
        maneuver === 'grapple' ||
        maneuver === 'escape-grapple' ||
        maneuver === 'release-grapple' ||
        maneuver === 'ready'
      ) {
        if (roleRef.current === 'player' && activeTurnCb?.id !== targetCb.id) {
          showTacticalAlert(`Aguarde seu turno (${activeTurnCb?.name || 'outro combatente'}).`);
          return;
        }
        const myTok =
          explicitToken ||
          activeMap?.tokens.find(
            (t) =>
              (targetCb.tokenId && t.id === targetCb.tokenId) ||
              (char && t.type === 'character' && t.referenceId === char.id)
          );
        const actorKind: 'hero' | 'monster' | 'npc' = char
          ? 'hero'
          : myTok?.type === 'npc'
            ? 'npc'
            : 'monster';

        if (maneuver === 'release-grapple') {
          if (!myTok || !activeMap) return;
          const heldTokens = activeMap.tokens.filter((t) => t.grappledByTokenId === myTok.id);
          if (heldTokens.length === 0) {
            showTacticalAlert(`${targetCb.name} não está agarrando nenhum alvo.`);
            return;
          }
          const heldCharIds = new Set(
            heldTokens
              .filter((t) => t.type === 'character' && t.referenceId)
              .map((t) => t.referenceId!)
          );
          const heldTokIds = new Set(heldTokens.map((t) => t.id));
          updateCampaign((prev) => ({
            ...prev,
            characters: prev.characters.map((c) =>
              heldCharIds.has(c.id)
                ? { ...c, activeConditionIds: c.activeConditionIds.filter((id) => id !== 'cond-agarrado') }
                : c
            ),
            maps: prev.maps.map((m) =>
              m.id !== activeMap.id
                ? m
                : {
                    ...m,
                    tokens: m.tokens.map((t) =>
                      heldTokIds.has(t.id)
                        ? {
                            ...t,
                            grappledByTokenId: null,
                            activeConditionIds: (t.activeConditionIds || []).filter(
                              (id) => id !== 'cond-agarrado'
                            ),
                          }
                        : t
                    ),
                  }
            ),
          }));
          pushCombatLog({
            category: 'condition',
            actorName: targetCb.name,
            actorKind,
            actorColor: targetCb.color,
            summary: `soltou ${heldTokens.map((t) => t.name).join(', ')} (Ação Livre)`,
          });
          showTacticalAlert(`${targetCb.name} soltou ${heldTokens.map((t) => t.name).join(', ')}.`);
          return;
        }

        if (maneuver === 'grapple') {
          const hasAtk = targetCb.actionAvailable !== false || (targetCb.extraAttacksRemaining ?? 0) > 0;
          if (!hasAtk) {
            showTacticalAlert(`${targetCb.name} já gastou a Ação Padrão (e Ataques Extras) neste turno!`);
            return;
          }
          if (!myTok) {
            showTacticalAlert(`${targetCb.name} precisa estar no mapa para usar Agarrar!`);
            return;
          }
          setTargetTokenId(null);
          setPendingAttackChoice({
            attackerTokenId: myTok.id,
            attackerName: char?.name || myTok.name || targetCb.name,
            attackerColor: char?.playerColor || myTok.color || targetCb.color || '#e0b84c',
            attackerImageUrl: char?.portraitUrl || myTok.imageUrl,
            attackerFrame: char?.tokenFrameStyle || myTok.frameStyle || 'gold',
            attackerCharacterId: char?.id,
            diceSkin: char?.diceSkin || 'gold',
            actionTitle: 'Agarrar (Grapple)',
            range: 'Corpo a Corpo (1,5m)',
            actionCost: 'Padrão',
            isGrappleManeuver: true,
            isWeaponAttack: true,
          });
          showTacticalAlert(
            `Clique em um alvo adjacente (1,5m) no mapa para Agarrar com ${char?.name || myTok.name}!`
          );
          return;
        }

        if (maneuver === 'escape-grapple') {
          if (targetCb.actionAvailable === false) {
            showTacticalAlert(`${targetCb.name} já gastou a Ação Padrão neste turno!`);
            return;
          }
          const curConds = char ? char.activeConditionIds : myTok?.activeConditionIds || [];
          if (!curConds.includes('cond-agarrado')) {
            showTacticalAlert(`${targetCb.name} não está Agarrado!`);
            return;
          }
          const grapplerTok =
            myTok?.grappledByTokenId && activeMap
              ? activeMap.tokens.find((t) => t.id === myTok.grappledByTokenId)
              : undefined;
          const grapplerChar =
            grapplerTok?.type === 'character' && grapplerTok.referenceId
              ? curr.characters.find((c) => c.id === grapplerTok.referenceId)
              : undefined;

          const getEscapeBonus = (): number => {
            if (char) {
              const st = computeCharacterStats(char, curr);
              const ath = st.skills['atletismo']?.total ?? st.attributes['for']?.mod ?? 0;
              const acr = st.skills['acrobacia']?.total ?? st.attributes['des']?.mod ?? 0;
              return Math.max(ath, acr);
            }
            if (myTok?.type === 'monster' && myTok.referenceId) {
              const mon = curr.compendium.monsters.find((m) => m.id === myTok.referenceId);
              const strMod = Math.floor(((mon?.attributes?.['for'] ?? 10) - 10) / 2);
              const dexMod = Math.floor(((mon?.attributes?.['des'] ?? 10) - 10) / 2);
              return Math.max(strMod, dexMod);
            }
            return 0;
          };
          const getGrapplerBonus = (): number => {
            if (grapplerChar) {
              const st = computeCharacterStats(grapplerChar, curr);
              return st.skills['atletismo']?.total ?? st.attributes['for']?.mod ?? 0;
            }
            if (grapplerTok?.type === 'monster' && grapplerTok.referenceId) {
              const mon = curr.compendium.monsters.find((m) => m.id === grapplerTok.referenceId);
              return Math.floor(((mon?.attributes?.['for'] ?? 12) - 10) / 2);
            }
            return 2;
          };

          const escRoll = evaluateFormula(`1d20 + ${getEscapeBonus()}`);
          const oppRoll = grapplerTok ? evaluateFormula(`1d20 + ${getGrapplerBonus()}`) : null;
          const escaped = oppRoll
            ? escRoll.isCrit
              ? !oppRoll.isCrit || escRoll.total >= oppRoll.total
              : oppRoll.isCrit
                ? false
                : escRoll.isFumble
                  ? false
                  : oppRoll.isFumble
                    ? true
                    : escRoll.total >= oppRoll.total
            : escRoll.isCrit || (!escRoll.isFumble && escRoll.total >= 12);

          updateCampaign((prev) => ({
            ...prev,
            characters:
              escaped && char
                ? prev.characters.map((c) =>
                    c.id === char.id
                      ? { ...c, activeConditionIds: c.activeConditionIds.filter((id) => id !== 'cond-agarrado') }
                      : c
                  )
                : prev.characters,
            maps:
              escaped && myTok && activeMap
                ? prev.maps.map((m) =>
                    m.id !== activeMap.id
                      ? m
                      : {
                          ...m,
                          tokens: m.tokens.map((t) =>
                            t.id === myTok.id
                              ? {
                                  ...t,
                                  grappledByTokenId: null,
                                  activeConditionIds: (t.activeConditionIds || []).filter(
                                    (id) => id !== 'cond-agarrado'
                                  ),
                                }
                              : t
                          ),
                        }
                  )
                : prev.maps,
            combat: {
              ...prev.combat,
              combatants: prev.combat.combatants.map((cb) =>
                cb.id === targetCb.id ? consumeCombatantEconomy(cb, 'Padrão') : cb
              ),
            },
          }));

          const detailTxt = oppRoll
            ? `${escaped ? 'ESCAPOU!' : 'CONTINUA AGARRADO!'} (${escRoll.total} vs ${grapplerTok?.name} ${oppRoll.total})`
            : `${escaped ? 'ESCAPOU!' : 'CONTINUA AGARRADO!'} (${escRoll.total} vs CD 12)`;
          sendRoll({
            rollerName: targetCb.name,
            rollerRole: roleRef.current,
            rollerColor: targetCb.color,
            diceSkin: (char?.diceSkin || 'gold') as DiceSkin,
            title: 'Escapar de Agarrado (Atletismo/Acrobacia)',
            formula: escRoll.resolvedFormula,
            individualRolls: escRoll.individualRolls,
            rolledDice: escRoll.rolledDice,
            d20Natural: escRoll.d20Natural,
            total: escRoll.total,
            isCrit: escRoll.isCrit,
            isFumble: escRoll.isFumble,
            isSecret: false,
            details: detailTxt,
          });
          pushCombatLog({
            category: 'condition',
            actorName: targetCb.name,
            actorKind,
            actorColor: targetCb.color,
            summary: escaped
              ? `escapou de Agarrado! (${escRoll.total}${oppRoll ? ` vs ${oppRoll.total}` : ' vs CD 12'})`
              : `tentou escapar de Agarrado e falhou (${escRoll.total}${oppRoll ? ` vs ${oppRoll.total}` : ' vs CD 12'})`,
          });
          showTacticalAlert(detailTxt);
          return;
        }

        if (maneuver === 'ready') {
          if (targetCb.actionAvailable === false) {
            showTacticalAlert(`${targetCb.name} já gastou a Ação Padrão neste turno!`);
            return;
          }
          if (targetCb.reactionAvailable === false) {
            showTacticalAlert(`${targetCb.name} não possui Reação disponível nesta rodada para disparar uma Ação Preparada!`);
            return;
          }
          void (async () => {
            const trigger = await openTextPrompt('Preparar Ação (D&D 5e)', '', {
              description:
                'Gasta sua Ação Padrão agora. Fora do seu turno, seus ataques e habilidades Padrão ficarão liberados para disparar gastando sua Reação.',
              placeholder: 'Gatilho opcional (ex: Se o inimigo passar pela porta)...',
              confirmLabel: 'Preparar Ação',
            });
            if (trigger === null) return;
            const cleanTrigger = trigger.trim();
            updateCampaign((prev) => ({
              ...prev,
              combat: {
                ...prev.combat,
                combatants: prev.combat.combatants.map((cb) =>
                  cb.id === targetCb.id
                    ? {
                        ...consumeCombatantEconomy(cb, 'Padrão'),
                        readyAction: {
                          trigger: cleanTrigger || undefined,
                          preparedAtRound: prev.combat.round,
                        },
                      }
                    : cb
                ),
              },
            }));
            soundEngine.playSfxPreset('shield');
            pushCombatLog({
              category: 'system',
              actorName: targetCb.name,
              actorKind,
              actorColor: targetCb.color,
              summary: cleanTrigger
                ? `preparou uma Ação (Gatilho: "${cleanTrigger}") — pronta p/ Reação fora do turno!`
                : 'preparou uma Ação — pronta p/ disparar como Reação fora do turno!',
            });
            showTacticalAlert(
              `${targetCb.name} está com Ação Preparada! Fora do turno, clique num ataque/magia Padrão para usar sua Reação.`
            );
          })();
          return;
        }
      }

      // BG3 / D&D 5e Universal Maneuvers: Shove, Hide, Help, Jump
      if (maneuver === 'shove' || maneuver === 'hide' || maneuver === 'help' || maneuver === 'jump') {
        const isBonus =
          maneuver === 'shove' ||
          maneuver === 'jump' ||
          (maneuver === 'hide' && isRogueCunningAction);
        if (isBonus && targetCb.bonusActionAvailable === false) {
          showTacticalAlert(`${targetCb.name} já gastou a Ação Bônus neste turno!`);
          return;
        }
        if (!isBonus && targetCb.actionAvailable === false) {
          showTacticalAlert(`${targetCb.name} já gastou a Ação Padrão neste turno!`);
          return;
        }
        if (roleRef.current === 'player' && activeTurnCb?.id !== targetCb.id) {
          showTacticalAlert(`Aguarde seu turno (${activeTurnCb?.name || 'outro combatente'}).`);
          return;
        }
        const myTok =
          explicitToken ||
          activeMap?.tokens.find(
            (t) =>
              (targetCb.tokenId && t.id === targetCb.tokenId) ||
              (char && t.type === 'character' && t.referenceId === char.id)
          );
        const stats = char ? computeCharacterStats(char, curr) : undefined;

        if (maneuver === 'shove') {
          if (!myTok) {
            showTacticalAlert(`${targetCb.name} precisa estar no mapa para usar Empurrar!`);
            return;
          }
          setTargetTokenId(null);
          setPendingAttackChoice({
            attackerTokenId: myTok.id,
            attackerName: char?.name || myTok.name || targetCb.name,
            attackerColor: char?.playerColor || myTok.color || targetCb.color || '#e0b84c',
            attackerImageUrl: char?.portraitUrl || myTok.imageUrl,
            attackerFrame: char?.tokenFrameStyle || myTok.frameStyle || 'gold',
            attackerCharacterId: char?.id,
            diceSkin: char?.diceSkin || 'gold',
            actionTitle: 'Empurrar (Shove)',
            range: 'Corpo a Corpo (1,5m)',
            actionCost: 'Bônus',
            isShoveManeuver: true,
          });
          showTacticalAlert(
            `Clique em um alvo adjacente (1,5m) no mapa para Empurrar com ${char?.name || myTok.name}!`
          );
          return;
        }

        const maneuverActorKind: 'hero' | 'monster' | 'npc' = char
          ? 'hero'
          : myTok?.type === 'npc'
            ? 'npc'
            : 'monster';

        if (maneuver === 'hide') {
          const hideCost: ActionEconomyCost = isRogueCunningAction ? 'Bônus' : 'Padrão';
          const sqM = curr.settings.gridSquareMeters || 1.5;

          // D&D 5e Hide Rule: cannot hide while an aware hostile enemy is adjacent or has unobstructed LoS in open light
          if (myTok && activeMap) {
            const effTerrain = getEffectiveTerrainCells(activeMap);
            const hasNearbyCoverOrWall = (() => {
              const sz = Math.max(1, myTok.size || 1);
              for (let x = myTok.x - 1; x <= myTok.x + sz; x++) {
                for (let y = myTok.y - 1; y <= myTok.y + sz; y++) {
                  const tk = effTerrain[`${x},${y}`];
                  if (tk === 'cover' || tk === 'wall') return true;
                }
              }
              return false;
            })();
            const isInDarkness = Boolean(activeMap.darknessEnabled);
            const awareHostiles = activeMap.tokens.filter((other) => {
              if (other.id === myTok.id || other.hp <= 0 || other.isHidden) return false;
              if (!isTokenHostileTo(myTok, other, curr.npcs)) return false;
              const otherChar =
                other.type === 'character' && other.referenceId
                  ? curr.characters.find((c) => c.id === other.referenceId)
                  : undefined;
              return !isTokenIncapacitated(other, otherChar, curr.compendium.conditions);
            });

            const adjacentSpotter = awareHostiles.find((other) => {
              const distSq = getGridSpanDistance(
                myTok.x,
                myTok.y,
                myTok.size,
                other.x,
                other.y,
                other.size,
                sqM
              ).squares;
              if (distSq > 1) return false;
              return !evaluateLineOfSightAndCover(activeMap, other, myTok, false).blockedByWall;
            });
            if (adjacentSpotter) {
              showTacticalAlert(
                `Não é possível Esconder! ${adjacentSpotter.name} está adjacente (1,5m) vendo você.`
              );
              return;
            }

            if (!hasNearbyCoverOrWall && !isInDarkness) {
              const openSpotter = awareHostiles.find(
                (other) => !evaluateLineOfSightAndCover(activeMap, other, myTok, false).blockedByWall
              );
              if (openSpotter) {
                showTacticalAlert(
                  `Sem cobertura! ${openSpotter.name} tem linha de visão limpa — fique atrás de parede/cobertura ou no escuro para se Esconder.`
                );
                return;
              }
            }
          }

          // Real D&D 5e Stealth: compare roll individually against EVERY hostile creature's Passive Perception!
          const hostileObservers: Array<{ token: MapToken; pp: number }> = [];
          if (myTok && activeMap) {
            for (const other of activeMap.tokens) {
              if (other.id === myTok.id || other.hp <= 0 || other.isHidden) continue;
              if (!isTokenHostileTo(myTok, other, curr.npcs)) continue;
              hostileObservers.push({ token: other, pp: getTokenPassivePerception(other, curr) });
            }
          }

          const monDef =
            !char && myTok?.type === 'monster' && myTok.referenceId
              ? curr.compendium.monsters.find((m) => m.id === myTok.referenceId)
              : undefined;
          const monDexMod = monDef
            ? Math.floor(((monDef.attributes?.des ?? monDef.attributes?.DES ?? 12) - 10) / 2)
            : 2;
          const stealthBonus = stats?.skills['furtividade']?.total ?? monDexMod;
          const extraStealthDice = stats?.skills['furtividade']?.diceBonuses || [];
          const stealthFormula = `1d20 ${stealthBonus >= 0 ? `+ ${stealthBonus}` : `- ${Math.abs(stealthBonus)}`}${
            extraStealthDice.length > 0 ? ` + ${extraStealthDice.join(' + ')}` : ''
          }`;

          openManualRoll({
            title: `Esconder-se / Furtividade (${hideCost})`,
            subtitle:
              hostileObservers.length > 0
                ? `Comparado à Percepção Passiva de ${hostileObservers.length} inimigo(s)`
                : 'Define seu valor de Furtividade no token',
            formula: stealthFormula,
            displayFormula: stealthFormula,
            previewDice: buildPreviewDiceForFormula(stealthFormula, advantageMode),
            rollerName: targetCb.name,
            rollerColor: targetCb.color,
            diceSkin: (char?.diceSkin || 'gold') as DiceSkin,
            allowAdvantageToggle: true,
            advantageMode,
            onExecute: (chosenMode) => {
              const roll = evaluateFormula(stealthFormula, stats, char, {
                advantageMode: chosenMode,
              });
              const hiddenFrom = hostileObservers.filter((o) => roll.total > o.pp);
              const spottedBy = hostileObservers.filter((o) => roll.total <= o.pp);
              const hideValue = roll.total;

              updateCampaign((prev) => ({
                ...prev,
                maps: myTok
                  ? prev.maps.map((m) =>
                      m.id !== activeMap?.id
                        ? m
                        : {
                            ...m,
                            tokens: m.tokens.map((t) =>
                              t.id === myTok.id ? { ...t, stealthTotal: hideValue } : t
                            ),
                          }
                    )
                  : prev.maps,
                combat: {
                  ...prev.combat,
                  combatants: prev.combat.combatants.map((cb) =>
                    cb.id === targetCb.id ? consumeCombatantEconomy(cb, hideCost) : cb
                  ),
                },
              }));

              // Never leak enemy names or Passive Perception (PP) values in public rolls/combat logs!
              const publicStealthSummary =
                hostileObservers.length > 0
                  ? hiddenFrom.length > 0
                    ? `Oculto de ${hiddenFrom.length}/${hostileObservers.length} inimigo(s) no mapa`
                    : 'Inimigos atentos perceberam o movimento'
                  : `Valor de Furtividade ${hideValue} gravado no token`;

              sendRoll({
                rollerName: targetCb.name,
                rollerRole: roleRef.current,
                rollerColor: targetCb.color,
                diceSkin: (char?.diceSkin || 'gold') as DiceSkin,
                title: `Esconder-se / Furtividade (${hideCost})`,
                formula: roll.resolvedFormula,
                individualRolls: roll.individualRolls,
                rolledDice: roll.rolledDice,
                d20Natural: roll.d20Natural,
                total: roll.total,
                isCrit: roll.isCrit,
                isFumble: roll.isFumble,
                isSecret: false,
                details: `Furtivo: ${hideValue} — ${publicStealthSummary} (Vantagem automática contra quem não percebeu).`,
              });
              pushCombatLog({
                category: 'condition',
                actorName: targetCb.name,
                actorKind: maneuverActorKind,
                actorColor: targetCb.color,
                summary: `usou Esconder-se (Furtivo: ${hideValue}) — ${publicStealthSummary}`,
              });
              showTacticalAlert(
                `Furtivo: ${hideValue}${
                  hiddenFrom.length > 0
                    ? ` • Oculto de ${hiddenFrom.length}/${hostileObservers.length} inimigo(s)!`
                    : spottedBy.length > 0
                      ? ' • Inimigos atentos perceberam!'
                      : ''
                }`
              );
            },
          });
          return;
        }

        if (maneuver === 'help') {
          const ally = activeMap && myTok && findHelpRecipient(curr, activeMap, myTok, roleRef.current === 'gm');
          if (!activeMap || !ally) {
            showTacticalAlert('Ajudar exige um aliado vivo e adjacente no mapa.');
            return;
          }
          updateCampaign(prev => ({
            ...prev,
            maps: prev.maps.map(m => m.id !== activeMap.id ? m : { ...m,
              tokens: m.tokens.map(t => t.id === ally.id ? { ...t, helpedNextAttack: true } : t) }),
            combat: { ...prev.combat, combatants: prev.combat.combatants.map(cb =>
              cb.id === targetCb.id ? consumeCombatantEconomy(cb, 'Padrão') : cb) },
          }));
          pushCombatLog({ category: 'system', actorName: targetCb.name, actorKind: maneuverActorKind,
            actorColor: targetCb.color, targetName: ally.name, targetKind: ally.type === 'character' ? 'hero' : ally.type === 'npc' ? 'npc' : 'monster',
            summary: 'concedeu vantagem no próximo ataque com Ajudar para' });
          showTacticalAlert(ally.name + ' recebeu vantagem no próximo ataque.');
          return;
        }

        if (maneuver === 'jump') {
          if (!activeMap || !myTok) {
            showTacticalAlert('Coloque o combatente no mapa para saltar.');
            return;
          }
          setTargetTokenId(null);
          setPendingAttackChoice({ jumpMapId: activeMap.id, attackerTokenId: myTok.id, attackerCharacterId: char?.id,
            attackerName: myTok.name, attackerColor: myTok.color, diceSkin: char?.diceSkin || 'gold',
            actionTitle: 'Saltar', range: '3m', actionCost: 'Bônus' });
          return;
        }
      }
      if (roleRef.current === 'player' && activeTurnCb?.id !== targetCb.id) {
        showTacticalAlert(`Aguarde seu turno (${activeTurnCb?.name || 'outro combatente'}).`);
        return;
      }

      const isRogueBonusManeuver =
        (maneuver === 'disengage' || maneuver === 'dash') &&
        char?.classId === 'classe-ladino' &&
        (char?.level ?? 1) >= 2;

      if (maneuver === 'action-surge') {
        if (char) {
          const isFighter2Plus =
            (char.classId === 'classe-guerreiro' ||
              /guerreiro|fighter/i.test(
                curr.compendium.classes.find((cl) => cl.id === char.classId)?.name || ''
              )) &&
            (char.level ?? 1) >= 2;
          if (!isFighter2Plus && roleRef.current !== 'gm') {
            showTacticalAlert('Surto de Ação exige Guerreiro nível 2+!');
            return;
          }
        }
        if (char?.actionSurgeUsed || targetCb.actionSurgeUsed) {
          showTacticalAlert('Surto de Ação já foi usado! Recarrega em Descanso Curto ou Longo.');
          return;
        }
        updateCampaign((prev) => ({
          ...prev,
          characters: char
            ? prev.characters.map((c) => (c.id === char.id ? { ...c, actionSurgeUsed: true } : c))
            : prev.characters,
          combat: {
            ...prev.combat,
            combatants: prev.combat.combatants.map((cb) =>
              cb.id === targetCb.id
                ? {
                    ...cb,
                    actionsRemaining: getCombatantActionsRemaining(cb) + 1,
                    actionAvailable: true,
                    actionSurgeUsed: true,
                  }
                : cb
            ),
          },
        }));
        sendRoll({
          rollerName: targetCb.name,
          rollerRole: roleRef.current,
          rollerColor: targetCb.color,
          title: 'Surto de Ação',
          formula: '+1 Ação',
          individualRolls: [],
          total: 1,
          isSecret: false,
          details: `${targetCb.name} ativou Surto de Ação e recuperou +1 Ação Padrão neste turno!`,
        });
        return;
      }

      if (isRogueBonusManeuver) {
        if (targetCb.bonusActionAvailable === false) {
          showTacticalAlert('Sua Ação Bônus já foi gasta neste turno!');
          return;
        }
      } else if (targetCb.actionAvailable === false) {
        showTacticalAlert('Você já gastou sua Ação Padrão neste turno!');
        return;
      }

      updateCampaign((prev) => ({
        ...prev,
        combat: {
          ...prev.combat,
          combatants: prev.combat.combatants.map((cb) => {
            if (cb.id !== targetCb.id) return cb;
            const speed = cb.speedMeters ?? 9;
            return {
              ...consumeCombatantEconomy(cb, isRogueBonusManeuver ? 'Bônus' : 'Padrão'),
              remainingMoveMeters:
                maneuver === 'dash' ? (cb.remainingMoveMeters ?? speed) + speed : cb.remainingMoveMeters,
              disengaged: maneuver === 'disengage' ? true : cb.disengaged,
              dodging: maneuver === 'dodge' ? true : cb.dodging,
            };
          }),
        },
      }));

      const descMap: Record<'dash' | 'disengage' | 'dodge', { title: string; details: string }> = {
        dash: {
          title: isRogueBonusManeuver ? 'Disparada (Ação Ardilosa)' : 'Disparada (Dash)',
          details: `${targetCb.name} dobrou seu deslocamento restante (+${targetCb.speedMeters ?? 9}m).`,
        },
        disengage: {
          title: isRogueBonusManeuver ? 'Desengajar (Ação Ardilosa)' : 'Desengajar',
          details: `${targetCb.name} recuou cautelosamente e não provocará Ataques de Oportunidade neste turno.`,
        },
        dodge: {
          title: 'Esquivar (Dodge)',
          details: `${targetCb.name} assumiu postura defensiva: ataques contra ele têm Desvantagem até seu próximo turno.`,
        },
      };

      sendRoll({
        rollerName: targetCb.name,
        rollerRole: roleRef.current,
        rollerColor: targetCb.color,
        title: descMap[maneuver].title,
        formula: isRogueBonusManeuver ? 'Ação Bônus' : 'Ação Padrão',
        individualRolls: [],
        total: 0,
        isSecret: false,
        details: descMap[maneuver].details,
      });
    },
    [myPlayerId, sendRoll, showTacticalAlert, updateCampaign]
  );

  const triggerSlashVfx = useCallback((tokenId: string, kind: 'hit' | 'miss' | 'block' | 'heal') => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('vfx:slash', { tokenId, kind });
    } else {
      const id = `svfx-${Date.now()}`;
      setSlashVfx((prev) => [...prev, { id, tokenId, kind }]);
      window.setTimeout(() => {
        setSlashVfx((prev) => prev.filter((x) => x.id !== id));
      }, 800);
    }
  }, []);

  const emitDuelState = useCallback((duel: CombatDuelState | null, onClosed?:()=>void) => {
    const previous=activeDuelRef.current;
    activeDuelRef.current = duel;
    setActiveDuel(duel);
    if (socketRef.current?.connected) {
      if(duel)socketRef.current.emit('duel:show',duel);
      else if(previous)socketRef.current.emit('duel:close',previous.id,(accepted:boolean)=>{
        if(accepted)onClosed?.();
      });
    }
  }, []);

  const startDuelEffects = useCallback((duel: CombatDuelState) => {
    const cost = duel.cost;
    if (!cost || (!cost.trackedEntry && !duel.requiresConcentration && !cost.effectsToClear?.length)) return;
    updateCampaign(prev => {
      const base = duel.attackerCharacterId ? removeTrackedEffectsFromState(prev, duel.attackerCharacterId, cost.effectsToClear) : prev;
      return {...base, characters: base.characters.map(hero => {
        if (hero.id !== duel.attackerCharacterId) return hero;
        const caster = duel.requiresConcentration ? {...hero, concentratingSpell: duel.actionTitle} : hero;
        return cost.trackedEntry ? upsertTrackedEffectOnCharacter(caster, cost.trackedEntry) : caster;
      }), combat: duel.requiresConcentration ? {...base.combat, combatants: base.combat.combatants.map(cb => cb.id === cost.combatantId ? {...cb, concentratingSpell: duel.actionTitle} : cb)} : base.combat};
    });
  }, [updateCampaign]);

  const commitDuelCost = useCallback(async (duel: CombatDuelState) => {
    const cost = duel.cost;
    if (!cost) return true;
    const map = campaignRef.current.maps.find(m => m.id === cost.mapId);
    const caster = map?.tokens.find(t => t.id === duel.attackerTokenId);
    if (caster?.type === 'npc' && !await spendNpcMana(caster.referenceId, duel.costMp)) return false;
    const actionCost = duel.actionCost || 'Padrão';
    const hasAttackRoll = Boolean(duel.rawAttackFormula);

    const isReadyTriggerDuel = duel.isReadyReactionTrigger;

    let duelTurnedHostile: string[] = [];
    updateCampaign((prev) => {
      const activeMap = prev.maps.find(m => m.id === cost.mapId);
      const defenderToken = activeMap?.tokens.find(t => t.id === duel.defenderTokenId);
      const attackerToken = activeMap?.tokens.find(t => t.id === duel.attackerTokenId);
      const attackerCb = prev.combat.combatants.find(c => c.id === cost.combatantId);
      const char = prev.characters.find(c => c.id === duel.attackerCharacterId);
      const matchingAbilityDef = prev.compendium.abilities.find(a => a.id === cost.abilityId);
      const afterFlip =
        cost.offensive && defenderToken
          ? flipAttackedNpcsToHostile(prev, [defenderToken])
          : { nextState: prev, turnedHostileNames: [] };
      duelTurnedHostile = afterFlip.turnedHostileNames;
      const base = afterFlip.nextState;
      return {
        ...base,
        characters: base.characters.map((c) => {
          if (!char || c.id !== char.id) return c;
          const res = deductCharacterResource(
            c,
            duel.costMp,
            duel.costResourceId,
            base.compendium.customResources
          );
          const clearGmOverride = cost.clearOverride;
          let next: Character = {
            ...c,
            ...res,
            // D&D 5e: attacking reveals hidden/invisible attacker after Vantagem is applied
            activeConditionIds:
              cost.offensive
                ? c.activeConditionIds.filter((cid) => cid !== 'cond-invisivel')
                : c.activeConditionIds,
            inventory: deductChargedInventoryItem(
              c,
              duel.chargedInventoryEntryId,
              base.compendium.items
            ),
            abilityUsesRemaining: decrementAbilityUse(c, matchingAbilityDef),
            nextAttackRollOverride: clearGmOverride ? null : c.nextAttackRollOverride,

          };

          return next;
        }),
        maps:
          cost.offensive && attackerToken && activeMap
            ? base.maps.map((m) =>
                m.id !== activeMap.id
                  ? m
                  : {
                      ...m,
                      tokens: m.tokens.map((t) =>
                        t.id === attackerToken.id
                          ? {
                              ...t,
                              helpedNextAttack: hasAttackRoll ? undefined : t.helpedNextAttack,
                              // D&D 5e: attacking reveals hidden/stealthed attacker after Ambush Advantage is applied
                              stealthTotal: null,
                              activeConditionIds: (t.activeConditionIds || []).filter(
                                (cid) => cid !== 'cond-invisivel'
                              ),
                              ...(duel.isLegendaryAction && t.isBoss
                                ? {
                                    legendaryActionsRemaining: Math.max(
                                      0,
                                      (t.legendaryActionsRemaining ?? t.legendaryActionsMax ?? 3) - 1
                                    ),
                                  }
                                : {}),
                            }
                          : t
                      ),
                    }
              )
            : base.maps,
        activeBoss:
          duel.isLegendaryAction && base.activeBoss
            ? {
                ...base.activeBoss,
                legendaryActionsRemaining: Math.max(
                  0,
                  (base.activeBoss.legendaryActionsRemaining ??
                    base.activeBoss.legendaryActionsMax ??
                    3) - 1
                ),
              }
            : base.activeBoss,
        combat:
          !duel.isLegendaryAction &&
          base.combat.active &&
          attackerCb &&
          (actionCost !== 'Livre' || isReadyTriggerDuel)
            ? {
                ...base.combat,
                combatants: base.combat.combatants.map((cb) =>
                  cb.id !== attackerCb.id
                    ? cb
                    : {
                        ...consumeCombatantEconomy(cb, actionCost, {
                          isWeaponAttack: Boolean(duel.isWeaponAttack),
                          attacksPerAction: getCharacterAttacksPerAction(char),
                          isReadyReaction: isReadyTriggerDuel,
                        }),

                      }
                ),
              }
            : base.combat,
      };
    });

    duelTurnedHostile.forEach((npcName) => {
      pushCombatLog({
        category: 'system',
        actorName: npcName,
        actorKind: 'npc',
        actorColor: '#ef4444',
        summary: 'tornou-se Hostil ao ser atacado!',
      });
    });
    return true;
  }, [updateCampaign, pushCombatLog, spendNpcMana]);

  const startCombatDuel = useCallback(
    (choice: PendingAttackChoice, defenderToken: MapToken, paid?: {mapId:string; rounds?:number}) => {
      const currCampaign = campaignRef.current;
      if (choice.opportunityId) {
        const first=opportunityQueueRef.current[0];
        if (!first || first.id!==choice.opportunityId || activeDuelRef.current ||
          choice.actionCost!=='Reação' || first.reactorTokenId!==choice.attackerTokenId ||
          first.targetTokenId!==defenderToken.id || !choice.attackFormula?.trim()) return;
      }
      const viewedIdForDuel = resolveViewedMapId(
        currCampaign,
        roleRef.current,
        roleRef.current === 'player' ? choice.attackerCharacterId || activeCharRef.current : undefined
      );
      const activeMap =
        currCampaign.maps.find((m) => m.id === (paid?.mapId || viewedIdForDuel)) ||
        currCampaign.maps.find((m) => m.id === currCampaign.activeMapId);
      const attackerToken =
        (choice.attackerTokenId && activeMap?.tokens.find((t) => t.id === choice.attackerTokenId)) ||
        (choice.attackerCharacterId &&
          activeMap?.tokens.find(
            (t) => t.type === 'character' && t.referenceId === choice.attackerCharacterId
          )) ||
        undefined;

      const char = choice.attackerCharacterId
        ? currCampaign.characters.find((c) => c.id === choice.attackerCharacterId)
        : undefined;

      if ([choice.attackFormula, choice.damageFormula, choice.saveDcFormula].some(f => f?.trim() && !validDiceFormula(f))) {
        showTacticalAlertRef.current?.('Fórmula inválida. Use dados e modificadores inteiros, como 2d6 + FOR.');
        return;
      }
      let proficiencyPenalty = 0;
      let untrainedWeapon = false;
      if (char && choice.weaponItemId) {
        const access = weaponAccess(char, choice.weaponItemId, currCampaign.compendium);
        if (access.blocked) { setPendingAttackChoice(null); showTacticalAlert(access.blocked); return; }
        if (choice.attackFormula) {
          untrainedWeapon = access.untrained;
          const stats = computeCharacterStats(char, currCampaign);
          proficiencyPenalty = access.untrained && /(?:^|[^a-z0-9_])@?prof\b/i.test(choice.attackFormula) ? stats.proficiencyBonus : 0;
          choice = { ...choice, attackFormula: weaponAttackFormula(choice.attackFormula, stats, char, access.untrained) };
        }
      }

      // 1. Dead / 0 HP Attacker Guard & Incapacitated Condition Guard (Heroes AND Summons/Monsters!)
      if ((char && char.hp <= 0) || (attackerToken && attackerToken.hp <= 0)) {
        setPendingAttackChoice(null);
        showTacticalAlert(
          `${choice.attackerName} está caído (0 PV) e não pode atacar!`
        );
        return;
      }
      const atkCondIds = char?.activeConditionIds || attackerToken?.activeConditionIds || [];
      const atkIncapCond = atkCondIds
        .map((cid) => currCampaign.compendium.conditions.find((c) => c.id === cid))
        .find(
          (c) =>
            c &&
            /paralisad|atordoad|petrificad|inconscient|incapacitad/i.test(c.name)
        );
      if (atkIncapCond && roleRef.current === 'player') {
        setPendingAttackChoice(null);
        showTacticalAlert(
          `${choice.attackerName} está ${atkIncapCond.icon} ${atkIncapCond.name} e não pode agir!`
        );
        return;
      }

      // 2. Self-Attack Guard (prevent attacking own token unless healing, self-range, or condition-only)
      const hasAttackOrDamageFormula = Boolean(
        choice.attackFormula?.trim() || choice.damageFormula?.trim()
      );
      const isHealingAction = Boolean(
        choice.damageFormula?.trim() && choice.damageType?.toLowerCase() === 'cura'
      );
      const isConditionOnlyAction = Boolean(
        !hasAttackOrDamageFormula && !choice.saveSkillId && choice.applyConditionId
      );
      const isSelfRangeChoice = Boolean(
        choice.range && choice.range.trim().toLowerCase().includes('pessoal')
      );
      const isSelfTarget =
        (attackerToken && attackerToken.id === defenderToken.id) ||
        Boolean(
          choice.attackerCharacterId &&
            defenderToken.type === 'character' &&
            defenderToken.referenceId === choice.attackerCharacterId
        );
      if (isSelfTarget && !isHealingAction && !isSelfRangeChoice && !isConditionOnlyAction) {
        showTacticalAlert('Você não pode atacar a si mesmo! Clique em um inimigo no mapa.');
        return;
      }

      // 3. 3D Range Validation (horizontal grid + vertical elevation in meters!)
      if (
        choice.actionCost !== 'Reação' &&
        attackerToken &&
        attackerToken.id !== defenderToken.id
      ) {
        const sqM = currCampaign.settings.gridSquareMeters || 1.5;
        const {limit:maxSq,maxMeters:maxRangeMeters,distance:dist3D,within}=duelReach(attackerToken,defenderToken,choice,sqM);
        if (!within) {
          const elevNote =
            dist3D.verticalMeters > 0 ? ` (diferença de altura: ${dist3D.verticalMeters}m)` : '';
          showTacticalAlert(
            `Alvo fora de alcance! ${defenderToken.name} está a ${dist3D.meters3D}m${elevNote}, mas "${choice.actionTitle}" alcança até ${maxRangeMeters}m (${maxSq} quad.).`
          );
          return;
        }
      }

      // 4. Action Economy Validation (always cross-check ability definition so Bonus abilities NEVER spend Standard Action!)
      const matchedAbilityForDuelCost =
        char?.customAbilities?.find(
          (ab) => !choice.isWeaponAttack && normalizeAbilityKey(ab.name) === normalizeAbilityKey(choice.actionTitle)
        ) ||
        currCampaign.compendium.abilities.find(
          (ab) => !choice.isWeaponAttack && normalizeAbilityKey(ab.name) === normalizeAbilityKey(choice.actionTitle)
        );
      const rawPassedDuelCost = normalizeActionEconomyCost(choice.actionCost);
      const actionCost: ActionEconomyCost =
        rawPassedDuelCost !== 'Reação' && matchedAbilityForDuelCost?.actionType
          ? normalizeActionEconomyCost(matchedAbilityForDuelCost.actionType)
          : rawPassedDuelCost;
      const combat = combatOnMap(currCampaign, activeMap?.id);
      const activeTurnCb = combat.active ? combat.combatants[combat.currentTurnIndex] : undefined;
      const attackerCb = combat.active
        ? combat.combatants.find(
            (cb) =>
              (attackerToken && cb.tokenId === attackerToken.id) ||
              (choice.attackerCharacterId && cb.referenceId === choice.attackerCharacterId)
          )
        : undefined;
      const defenderCb = combat.active
        ? combat.combatants.find((cb) => cb.tokenId === defenderToken.id)
        : undefined;

      if (combat.active && !attackerCb && roleRef.current === 'player' && actionCost !== 'Livre') {
        setPendingAttackChoice(null);
        showTacticalAlert(
          activeTurnCb
            ? `Aguarde seu turno! Turno atual: ${activeTurnCb.name}.`
            : 'Seu personagem ainda não está na fila de iniciativa.'
        );
        return;
      }

      const isReadyTriggerDuel = Boolean(
        combat.active &&
          attackerCb &&
          (choice.isReadyReactionTrigger ||
            (actionCost === 'Padrão' &&
              attackerCb.readyAction &&
              attackerCb.reactionAvailable !== false &&
              activeTurnCb &&
              activeTurnCb.id !== attackerCb.id))
      );
      const hasExtraAtkSlotDuel = Boolean(
        combat.active &&
          attackerCb &&
          choice.isWeaponAttack &&
          actionCost === 'Padrão' &&
          (attackerCb.extraAttacksRemaining ?? 0) > 0
      );

      if (!paid && combat.active && attackerCb) {
        if (attackerCb.hp <= 0) {
          setPendingAttackChoice(null);
          showTacticalAlert(`${attackerCb.name} está caído (0 PV) e não pode atacar!`);
          return;
        }
        if (
          roleRef.current === 'player' &&
          actionCost !== 'Reação' &&
          actionCost !== 'Livre' &&
          !isReadyTriggerDuel &&
          activeTurnCb &&
          activeTurnCb.id !== attackerCb.id
        ) {
          showTacticalAlert(`Aguarde seu turno! Turno atual: ${activeTurnCb.name}.`);
          return;
        }
        if (
          actionCost === 'Padrão' &&
          !isReadyTriggerDuel &&
          !hasExtraAtkSlotDuel &&
          attackerCb.actionAvailable === false
        ) {
          showTacticalAlert(`${attackerCb.name} já gastou a Ação Padrão neste turno!`);
          return;
        }
        if (actionCost === 'Movimento' && (attackerCb.remainingMoveMeters ?? attackerCb.speedMeters ?? 0) <= 0) { showTacticalAlert('Movimento esgotado.'); return; }
        if (actionCost === 'Bônus' && attackerCb.bonusActionAvailable === false) {
          showTacticalAlert(`${attackerCb.name} já gastou a Ação Bônus neste turno!`);
          return;
        }
        if (
          (actionCost === 'Reação' || isReadyTriggerDuel) &&
          attackerCb.reactionAvailable === false
        ) {
          showTacticalAlert(`${attackerCb.name} já gastou a Reação nesta rodada!`);
          return;
        }
      }

      if (!paid && attackerToken?.type === 'npc') {
        const error = npcManaError(currCampaign.npcs.find(n => n.id === attackerToken.referenceId), choice.costMp ?? 0);
        if (error) { showTacticalAlert(error); return; }
      }

      if (!paid && char) {
        const resCheck = checkCharacterResource(
          char,
          choice.costMp,
          choice.costResourceId,
          currCampaign
        );
        if (!resCheck.ok) {
          showTacticalAlert(resCheck.error);
          return;
        }
      }

      setPendingAttackChoice(null);
      setTargetTokenId(null);


      // 4.0 BG3 / D&D 5e Targeted Shove (Empurrar): Size limit + Opposed Strength/Athletics test + collision-safe 1,5m push!
      if (choice.isShoveManeuver) {
        if (!attackerToken || !activeMap) {
          showTacticalAlert('Token do atacante não encontrado no mapa.');
          return;
        }
        if (defenderToken.hp <= 0) {
          showTacticalAlert(`${defenderToken.name} já está caído (0 PV).`);
          return;
        }
        if (evaluateLineOfSightAndCover(activeMap, attackerToken, defenderToken, false).blockedByWall) {
          showTacticalAlert('Uma parede ou porta fechada impede Empurrar este alvo!');
          return;
        }
        const getTokenSizeTier = (tok: MapToken): number => {
          if (tok.type === 'monster' && tok.referenceId) {
            const mon = currCampaign.compendium.monsters.find((m) => m.id === tok.referenceId);
            if (mon?.size === 'Pequeno') return 1;
            if (mon?.size === 'Médio') return 1;
            if (mon?.size === 'Grande') return 2;
            if (mon?.size === 'Enorme') return 3;
            if (mon?.size === 'Colossal') return 4;
          }
          return Math.max(1, tok.size || 1);
        };
        const atkSizeTier = getTokenSizeTier(attackerToken);
        const defSizeTier = getTokenSizeTier(defenderToken);
        if (defSizeTier >= atkSizeTier + 2) {
          showTacticalAlert(
            `Alvo grande demais! ${choice.attackerName} não consegue empurrar ${defenderToken.name} (2+ categorias de tamanho maior).`
          );
          return;
        }

        const getTokenShoveAttackBonus = (tok: MapToken, linkedCh?: Character): number => {
          if (linkedCh) {
            const st = computeCharacterStats(linkedCh, currCampaign);
            return st.skills['atletismo']?.total ?? st.attributes['for']?.mod ?? 0;
          }
          if (tok.type === 'monster' && tok.referenceId) {
            const mon = currCampaign.compendium.monsters.find((m) => m.id === tok.referenceId);
            const strVal = mon?.attributes?.['for'] ?? 12;
            return Math.floor((strVal - 10) / 2);
          }
          return 1;
        };
        const getTokenShoveDefenseBonus = (tok: MapToken): number => {
          if (tok.type === 'character' && tok.referenceId) {
            const defCh = currCampaign.characters.find((c) => c.id === tok.referenceId);
            if (defCh) {
              const st = computeCharacterStats(defCh, currCampaign);
              const ath = st.skills['atletismo']?.total ?? st.attributes['for']?.mod ?? 0;
              const acr = st.skills['acrobacia']?.total ?? st.attributes['des']?.mod ?? 0;
              return Math.max(ath, acr);
            }
          }
          if (tok.type === 'monster' && tok.referenceId) {
            const mon = currCampaign.compendium.monsters.find((m) => m.id === tok.referenceId);
            const strMod = Math.floor(((mon?.attributes?.['for'] ?? 10) - 10) / 2);
            const dexMod = Math.floor(((mon?.attributes?.['des'] ?? 10) - 10) / 2);
            return Math.max(strMod, dexMod);
          }
          return 0;
        };

        const atkBonus = getTokenShoveAttackBonus(attackerToken, char);
        const defBonus = getTokenShoveDefenseBonus(defenderToken);
        const atkRoll = evaluateFormula(`1d20 + ${atkBonus}`);
        const defRoll = evaluateFormula(`1d20 + ${defBonus}`);
        const shoveSucceeded = atkRoll.isCrit
          ? !defRoll.isCrit || atkRoll.total >= defRoll.total
          : defRoll.isCrit
            ? false
            : atkRoll.isFumble
              ? false
              : defRoll.isFumble
                ? true
                : atkRoll.total >= defRoll.total;

        // Compute push destination (1 square away from attacker, respecting map bounds & walls/collisions)
        const atkCx = attackerToken.x + (attackerToken.size || 1) / 2;
        const atkCy = attackerToken.y + (attackerToken.size || 1) / 2;
        const defCx = defenderToken.x + (defenderToken.size || 1) / 2;
        const defCy = defenderToken.y + (defenderToken.size || 1) / 2;
        const rawDx = defCx - atkCx;
        const rawDy = defCy - atkCy;
        const stepX = Math.abs(rawDx) >= 0.35 ? Math.sign(rawDx) : 0;
        const stepY = Math.abs(rawDy) >= 0.35 ? Math.sign(rawDy) : 0;
        const pushX = Math.max(0, Math.min(activeMap.gridWidth - defenderToken.size, defenderToken.x + stepX));
        const pushY = Math.max(0, Math.min(activeMap.gridHeight - defenderToken.size, defenderToken.y + stepY));
        const effShoveTerrain = getEffectiveTerrainCells(activeMap);
        const effShoveWallMeta = getEffectiveWallMeta(activeMap);
        const stepBlockedByWall =
          stepX !== 0 || stepY !== 0
            ? (() => {
                const sz = Math.max(1, defenderToken.size || 1);
                for (let ox = 0; ox < sz; ox++) {
                  for (let oy = 0; oy < sz; oy++) {
                    if (
                      doesStepCrossWall(
                        effShoveTerrain,
                        effShoveWallMeta,
                        defenderToken.x + ox,
                        defenderToken.y + oy,
                        pushX + ox,
                        pushY + oy
                      )
                    ) {
                      return true;
                    }
                  }
                }
                return false;
              })()
            : true;
        const blockedByObstacle =
          (pushX === defenderToken.x && pushY === defenderToken.y) ||
          stepBlockedByWall ||
          doesTokenCollideAt(
            activeMap.tokens,
            pushX,
            pushY,
            defenderToken.size,
            defenderToken.id,
            true,
            effShoveTerrain,
            effShoveWallMeta
          );
        const actuallyMoved = shoveSucceeded && !blockedByObstacle;
        const shouldAutoStartShoveCombat = !combat.active && !isSelfTarget;
        let shoveTurnedHostile: string[] = [];

        updateCampaign((prev) => {
          const flipped = flipAttackedNpcsToHostile(prev, [defenderToken]);
          shoveTurnedHostile = flipped.turnedHostileNames;
          const base = flipped.nextState;
          return {
            ...base,
            combat:
              base.combat.active && attackerCb
                ? {
                    ...base.combat,
                    combatants: base.combat.combatants.map((cb) =>
                      cb.id === attackerCb.id ? consumeCombatantEconomy(cb, 'Bônus') : cb
                    ),
                  }
                : base.combat,
            maps: actuallyMoved
              ? base.maps.map((m) =>
                  m.id !== activeMap.id
                    ? m
                    : {
                        ...m,
                        tokens: m.tokens.map((t) =>
                          t.id === defenderToken.id ? { ...t, x: pushX, y: pushY } : t
                        ),
                      }
                )
              : base.maps,
          };
        });

        shoveTurnedHostile.forEach((npcName) => {
          pushCombatLog({
            category: 'system',
            actorName: npcName,
            actorKind: 'npc',
            actorColor: '#ef4444',
            summary: 'tornou-se Hostil ao ser atacado!',
          });
        });

        if (shouldAutoStartShoveCombat) {
          window.setTimeout(() => {
            startCombatFromMapRef.current?.({
              openingAttacker: {
                tokenId: attackerToken.id,
                characterId: choice.attackerCharacterId,
                actionCost: 'Bônus',
              },
              reason: `${choice.attackerName} empurrou ${defenderToken.name}`,
            });
          }, 520);
        }

        playSyncedAbilitySfx({
          explicitSfxPreset: shoveSucceeded ? 'shield' : 'sword',
          title: 'Empurrar',
        });
        fireProjectileVfx({
          fromToken: attackerToken,
          toToken: defenderToken,
          kind: 'slash',
          title: 'Empurrar',
        });
        triggerSlashVfx(defenderToken.id, shoveSucceeded ? 'hit' : 'block');

        const outcomeText = actuallyMoved
          ? `EMPURRADO 1,5m! (FOR ${atkRoll.total} vs Defesa ${defRoll.total})`
          : shoveSucceeded && blockedByObstacle
            ? `VENCEU O TESTE (FOR ${atkRoll.total} vs ${defRoll.total}), mas há um obstáculo atrás de ${defenderToken.name}!`
            : `RESISTIU AO EMPURRÃO! (FOR ${atkRoll.total} vs Defesa ${defRoll.total})`;

        sendRoll({
          rollerName: choice.attackerName,
          rollerRole: roleRef.current,
          rollerColor: choice.attackerColor,
          diceSkin: choice.diceSkin || 'gold',
          title: `Empurrar (Força/Atletismo) → ${defenderToken.name}`,
          formula: atkRoll.resolvedFormula,
          individualRolls: atkRoll.individualRolls,
          rolledDice: atkRoll.rolledDice,
          d20Natural: atkRoll.d20Natural,
          total: atkRoll.total,
          isCrit: atkRoll.isCrit,
          isFumble: atkRoll.isFumble,
          isSecret: false,
          details: outcomeText,
        });
        pushCombatLog({
          category: 'attack',
          actorName: choice.attackerName,
          actorKind: char ? 'hero' : attackerToken.type === 'npc' ? 'npc' : 'monster',
          actorColor: choice.attackerColor,
          targetName: defenderToken.name,
          targetKind:
            defenderToken.type === 'character'
              ? 'hero'
              : defenderToken.type === 'npc'
                ? 'npc'
                : 'monster',
          targetColor: defenderToken.color,
          summary: actuallyMoved
            ? `empurrou (${atkRoll.total} vs ${defRoll.total}) 1,5m para trás`
            : `tentou empurrar (${atkRoll.total} vs ${defRoll.total})`,
          detail: blockedByObstacle && shoveSucceeded ? 'Bloqueado por obstáculo' : undefined,
        });
        return;
      }

      // 4.0B D&D 5e Targeted Grapple (Agarrar): Size limit + Opposed Athletics vs Athletics/Acrobatics + tracks grappledByTokenId!
      if (choice.isGrappleManeuver) {
        if (!attackerToken || !activeMap) {
          showTacticalAlert('Token do atacante não encontrado no mapa.');
          return;
        }
        if (defenderToken.id === attackerToken.id) {
          showTacticalAlert('Você não pode agarrar a si mesmo.');
          return;
        }
        if (defenderToken.hp <= 0) {
          showTacticalAlert(`${defenderToken.name} já está caído (0 PV).`);
          return;
        }
        const distGrapSq = getToken3DDistance(
          attackerToken,
          defenderToken,
          currCampaign.settings.gridSquareMeters || 1.5
        ).squares3D;
        if (distGrapSq > 1) {
          showTacticalAlert(
            `Alvo fora de alcance! Agarrar exige estar adjacente (1,5m, mesma altura) a ${defenderToken.name}.`
          );
          return;
        }
        if (evaluateLineOfSightAndCover(activeMap, attackerToken, defenderToken, false).blockedByWall) {
          showTacticalAlert('Uma parede ou porta fechada impede Agarrar este alvo!');
          return;
        }
        const getGrapSizeTier = (tok: MapToken): number => {
          if (tok.type === 'monster' && tok.referenceId) {
            const mon = currCampaign.compendium.monsters.find((m) => m.id === tok.referenceId);
            if (mon?.size === 'Pequeno' || mon?.size === 'Médio') return 1;
            if (mon?.size === 'Grande') return 2;
            if (mon?.size === 'Enorme') return 3;
            if (mon?.size === 'Colossal') return 4;
          }
          return Math.max(1, tok.size || 1);
        };
        if (getGrapSizeTier(defenderToken) >= getGrapSizeTier(attackerToken) + 2) {
          showTacticalAlert(
            `Alvo grande demais! ${choice.attackerName} não consegue agarrar ${defenderToken.name} (2+ categorias de tamanho maior).`
          );
          return;
        }
        const atkAth = char
          ? (() => {
              const st = computeCharacterStats(char, currCampaign);
              return st.skills['atletismo']?.total ?? st.attributes['for']?.mod ?? 0;
            })()
          : attackerToken.type === 'monster' && attackerToken.referenceId
            ? Math.floor(
                ((currCampaign.compendium.monsters.find((m) => m.id === attackerToken.referenceId)
                  ?.attributes?.['for'] ?? 12) -
                  10) /
                  2
              )
            : 1;
        const defBest =
          defenderToken.type === 'character' && defenderToken.referenceId
            ? (() => {
                const dCh = currCampaign.characters.find((c) => c.id === defenderToken.referenceId);
                if (!dCh) return 0;
                const st = computeCharacterStats(dCh, currCampaign);
                return Math.max(
                  st.skills['atletismo']?.total ?? st.attributes['for']?.mod ?? 0,
                  st.skills['acrobacia']?.total ?? st.attributes['des']?.mod ?? 0
                );
              })()
            : defenderToken.type === 'monster' && defenderToken.referenceId
              ? (() => {
                  const mon = currCampaign.compendium.monsters.find(
                    (m) => m.id === defenderToken.referenceId
                  );
                  return Math.max(
                    Math.floor(((mon?.attributes?.['for'] ?? 10) - 10) / 2),
                    Math.floor(((mon?.attributes?.['des'] ?? 10) - 10) / 2)
                  );
                })()
              : 0;

        const atkRoll = evaluateFormula(`1d20 + ${atkAth}`);
        const defRoll = evaluateFormula(`1d20 + ${defBest}`);
        const grappleSucceeded = atkRoll.isCrit
          ? !defRoll.isCrit || atkRoll.total >= defRoll.total
          : defRoll.isCrit
            ? false
            : atkRoll.isFumble
              ? false
              : defRoll.isFumble
                ? true
                : atkRoll.total >= defRoll.total;

        const attacksPerAct = getCharacterAttacksPerAction(char);
        let grapTurnedHostile: string[] = [];

        updateCampaign((prev) => {
          const flipped = flipAttackedNpcsToHostile(prev, [defenderToken]);
          grapTurnedHostile = flipped.turnedHostileNames;
          const base = flipped.nextState;
          return {
            ...base,
            characters:
              grappleSucceeded && defenderToken.type === 'character' && defenderToken.referenceId
                ? base.characters.map((c) =>
                    c.id === defenderToken.referenceId && !c.activeConditionIds.includes('cond-agarrado')
                      ? { ...c, activeConditionIds: [...c.activeConditionIds, 'cond-agarrado'] }
                      : c
                  )
                : base.characters,
            maps: grappleSucceeded
              ? base.maps.map((m) =>
                  m.id !== activeMap.id
                    ? m
                    : {
                        ...m,
                        tokens: m.tokens.map((t) =>
                          t.id === defenderToken.id
                            ? {
                                ...t,
                                grappledByTokenId: attackerToken.id,
                                activeConditionIds: (t.activeConditionIds || []).includes('cond-agarrado')
                                  ? t.activeConditionIds
                                  : [...(t.activeConditionIds || []), 'cond-agarrado'],
                              }
                            : t
                        ),
                      }
                )
              : base.maps,
            combat:
              base.combat.active && attackerCb
                ? {
                    ...base.combat,
                    combatants: base.combat.combatants.map((cb) =>
                      cb.id === attackerCb.id
                        ? consumeCombatantEconomy(cb, 'Padrão', {
                            isWeaponAttack: true,
                            attacksPerAction: attacksPerAct,
                            isReadyReaction: isReadyTriggerDuel,
                          })
                        : cb
                    ),
                  }
                : base.combat,
          };
        });

        grapTurnedHostile.forEach((npcName) => {
          pushCombatLog({
            category: 'system',
            actorName: npcName,
            actorKind: 'npc',
            actorColor: '#ef4444',
            summary: 'tornou-se Hostil ao ser agarrado!',
          });
        });

        playSyncedAbilitySfx({
          explicitSfxPreset: grappleSucceeded ? 'shield' : 'sword',
          title: 'Agarrar',
        });
        triggerSlashVfx(defenderToken.id, grappleSucceeded ? 'hit' : 'block');

        const outcomeText = grappleSucceeded
          ? `AGARROU ${defenderToken.name}! (Atletismo ${atkRoll.total} vs ${defRoll.total} • deslocamento 0m)`
          : `${defenderToken.name} ESCAPOU DA TENTATIVA! (Atletismo ${atkRoll.total} vs ${defRoll.total})`;

        sendRoll({
          rollerName: choice.attackerName,
          rollerRole: roleRef.current,
          rollerColor: choice.attackerColor,
          diceSkin: choice.diceSkin || 'gold',
          title: `Agarrar (Atletismo) → ${defenderToken.name}`,
          formula: atkRoll.resolvedFormula,
          individualRolls: atkRoll.individualRolls,
          rolledDice: atkRoll.rolledDice,
          d20Natural: atkRoll.d20Natural,
          total: atkRoll.total,
          isCrit: atkRoll.isCrit,
          isFumble: atkRoll.isFumble,
          isSecret: false,
          details: outcomeText,
        });
        pushCombatLog({
          category: 'condition',
          actorName: choice.attackerName,
          actorKind: char ? 'hero' : attackerToken.type === 'npc' ? 'npc' : 'monster',
          actorColor: choice.attackerColor,
          targetName: defenderToken.name,
          targetKind:
            defenderToken.type === 'character'
              ? 'hero'
              : defenderToken.type === 'npc'
                ? 'npc'
                : 'monster',
          targetColor: defenderToken.color,
          summary: grappleSucceeded
            ? `agarrou (${atkRoll.total} vs ${defRoll.total})`
            : `tentou agarrar e falhou (${atkRoll.total} vs ${defRoll.total}) em`,
        });
        showTacticalAlert(outcomeText);
        return;
      }

      const matchingAbilityDef = currCampaign.compendium.abilities.find(
        (ab) => !choice.isWeaponAttack && normalizeAbilityKey(ab.name) === normalizeAbilityKey(choice.actionTitle)
      );
      if (!paid && char) {
        const usesCheck = checkAbilityUsesRemaining(char, matchingAbilityDef);
        if (!usesCheck.ok) {
          showTacticalAlert(usesCheck.error);
          return;
        }
      }
      const shouldSetConcentration = Boolean(
        choice.requiresConcentration ?? matchingAbilityDef?.requiresConcentration
      );
      const isSingleTargetOnly = Boolean(
        choice.singleTargetOnly ?? matchingAbilityDef?.singleTargetOnly
      );
      const resolvedSfxPreset = choice.sfxPreset || matchingAbilityDef?.sfxPreset;

      void (async () => {
        const conflict = paid ? {proceed:true,effectsToClear:[]} : await confirmAbilityConflictIfNeeded(char, {
          abilityName: choice.actionTitle,
          requiresConcentration: shouldSetConcentration,
          singleTargetOnly: isSingleTargetOnly,
          newTargetTokenId: defenderToken.id,
          newTargetName: defenderToken.name,
        });
        if (!conflict.proceed) return;

        const stats = char ? computeCharacterStats(char, currCampaign) : undefined;
        const matchedCustomUlt = char?.customAbilities?.find(
          (ab) => !choice.isWeaponAttack && normalizeAbilityKey(ab.name) === normalizeAbilityKey(choice.actionTitle)
        );
        const isUltAct = Boolean(
          choice.isUltimate ||
            choice.isDomainExpansion ||
            matchedCustomUlt?.isUltimate ||
            matchedCustomUlt?.isDomainExpansion ||
            matchingAbilityDef?.isUltimate ||
            matchingAbilityDef?.isDomainExpansion
        );
        if (!paid && isUltAct) {
          triggerUltimateCutInRef.current?.({
            actorName: choice.attackerName,
            techniqueName: choice.actionTitle,
            catchphrase:
              choice.ultimateCatchphrase ||
              matchedCustomUlt?.ultimateCatchphrase ||
              matchingAbilityDef?.ultimateCatchphrase,
            color:
              choice.ultimateColor ||
              matchedCustomUlt?.ultimateColor ||
              matchingAbilityDef?.ultimateColor ||
              choice.attackerColor,
            portraitUrl:
              choice.ultimateImageUrl ||
              matchedCustomUlt?.ultimateImageUrl ||
              matchingAbilityDef?.ultimateImageUrl ||
              matchingAbilityDef?.imageUrl ||
              char?.portraitUrl ||
              choice.attackerImageUrl,
            style:
              choice.ultimateStyle ||
              matchedCustomUlt?.ultimateStyle ||
              matchingAbilityDef?.ultimateStyle,
            sfxPreset:
              choice.ultimateSfxPreset ||
              matchedCustomUlt?.ultimateSfxPreset ||
              matchingAbilityDef?.ultimateSfxPreset,
            sfxUrl:
              choice.ultimateSfxUrl ||
              matchedCustomUlt?.ultimateSfxUrl ||
              matchingAbilityDef?.ultimateSfxUrl,
            activateDomain: Boolean(
              choice.isDomainExpansion ||
                matchedCustomUlt?.isDomainExpansion ||
                matchingAbilityDef?.isDomainExpansion
            ),
            domainTheme:
              choice.domainTheme ||
              matchedCustomUlt?.domainTheme ||
              matchingAbilityDef?.domainTheme ||
              'sonic',
            domainDurationRounds:
              choice.domainDurationRounds ||
              matchedCustomUlt?.domainDurationRounds ||
              matchingAbilityDef?.domainDurationRounds,
            domainMusicUrl:
              choice.domainMusicUrl ||
              matchedCustomUlt?.domainMusicUrl ||
              matchingAbilityDef?.domainMusicUrl,
            domainMapId: activeMap?.id,
            casterCharacterId: char?.id,
            casterTokenId: attackerToken?.id,
          });
        }
        const defenderCharId =
          defenderToken.type === 'character' && defenderToken.referenceId
            ? defenderToken.referenceId
            : undefined;

        const buildCasterTrackedEffect = (): ActiveTrackedAbilityEffect | null => {
          if (!shouldSetConcentration && !isSingleTargetOnly) return null;
          return {
            abilityKey: normalizeAbilityKey(choice.actionTitle),
            abilityName: choice.actionTitle,
            conditionId: choice.applyConditionId,
            targetTokenIds: [defenderToken.id],
            targetCharacterIds: defenderCharId ? [defenderCharId] : [],
            targetNames: [defenderToken.name],
            isConcentration: shouldSetConcentration,
            singleTargetOnly: isSingleTargetOnly,
          };
        };

        // Line of Sight (Walls/Closed Doors) enforced BEFORE Sections 4A, 4B, 4C AND Attack Duels (skipping self-target)!
        const sqMetersVal = currCampaign.settings.gridSquareMeters || 1.5;
        const isRangedForLos =
          actionCost !== 'Reação' &&
          parseAttackRangeMeters(choice.range, choice.actionTitle) > sqMetersVal + 0.05;
        const losResult =
          !isSelfTarget && activeMap && attackerToken
            ? evaluateLineOfSightAndCover(activeMap, attackerToken, defenderToken, isRangedForLos)
            : { blockedByWall: false, coverAcBonus: 0, coverLabel: null };
        if (losResult.blockedByWall) {
          showTacticalAlert(
            `Alvo sem linha de visão! Uma parede ou porta fechada bloqueia "${choice.actionTitle}" contra ${defenderToken.name}.`
          );
          return;
        }
        const isSpellAction = Boolean(
          matchingAbilityDef?.category === 'Magia' ||
            (choice.costMp && choice.costMp > 0 && !choice.isWeaponAttack)
        );

        // 4A. Single-Target Saving Throw Ability (e.g., Imobilizar Pessoa, Maldição) — no attack roll vs AC, target must roll Save!
        const isSingleTargetSaveAction = Boolean(
          !isHealingAction &&
            choice.saveSkillId &&
            (!choice.attackFormula || !choice.attackFormula.trim())
        );
        if (isSingleTargetSaveAction && choice.saveSkillId) {
          const saveSkill = currCampaign.compendium.skills.find((s) => s.id === choice.saveSkillId);
          const dcVal = choice.saveDcFormula
            ? Math.max(5, evaluateFormula(choice.saveDcFormula, stats, char).total)
            : 12;

          const commitSingleSaveCosts = (): string[] => {
            let saveTurnedHostile: string[] = [];
            updateCampaign((prev) => {
              const afterFlip = !isSelfTarget
                ? flipAttackedNpcsToHostile(prev, [defenderToken])
                : { nextState: prev, turnedHostileNames: [] };
              saveTurnedHostile = afterFlip.turnedHostileNames;
              const base = char
                ? removeTrackedEffectsFromState(afterFlip.nextState, char.id, conflict.effectsToClear)
                : afterFlip.nextState;
              return {
                ...base,
                characters: base.characters.map((c) => {
                  if (!char || c.id !== char.id) return c;
                  const res = deductCharacterResource(
                    c,
                    choice.costMp,
                    choice.costResourceId,
                    base.compendium.customResources
                  );
                  return {
                    ...c,
                    ...res,
                    inventory: deductChargedInventoryItem(
                      c,
                      choice.chargedInventoryEntryId,
                      base.compendium.items
                    ),
                    abilityUsesRemaining: decrementAbilityUse(c, matchingAbilityDef),
                    ...(shouldSetConcentration ? { concentratingSpell: choice.actionTitle } : {}),
                  };
                }),
                maps:
                  !isSelfTarget && attackerToken && activeMap
                    ? base.maps.map((m) =>
                        m.id !== activeMap.id
                          ? m
                          : {
                              ...m,
                              tokens: m.tokens.map((t) =>
                                t.id === attackerToken.id
                                  ? {
                                      ...t,
                                      stealthTotal: null,
                                      ...(choice.isLegendaryAction && t.isBoss
                                        ? {
                                            legendaryActionsRemaining: Math.max(
                                              0,
                                              (t.legendaryActionsRemaining ?? t.legendaryActionsMax ?? 3) - 1
                                            ),
                                          }
                                        : {}),
                                    }
                                  : t
                              ),
                            }
                      )
                    : base.maps,
                activeBoss:
                  choice.isLegendaryAction && base.activeBoss
                    ? {
                        ...base.activeBoss,
                        legendaryActionsRemaining: Math.max(
                          0,
                          (base.activeBoss.legendaryActionsRemaining ??
                            base.activeBoss.legendaryActionsMax ??
                            3) - 1
                        ),
                      }
                    : base.activeBoss,
                combat:
                  !choice.isLegendaryAction &&
                  base.combat.active &&
                  attackerCb &&
                  (actionCost !== 'Livre' || shouldSetConcentration)
                    ? {
                        ...base.combat,
                        combatants: base.combat.combatants.map((cb) =>
                          cb.id !== attackerCb.id
                            ? cb
                            : {
                                ...consumeCombatantEconomy(cb, actionCost, {
                                  isReadyReaction: isReadyTriggerDuel,
                                }),
                                ...(shouldSetConcentration
                                  ? { concentratingSpell: choice.actionTitle }
                                  : {}),
                              }
                        ),
                      }
                    : base.combat,
              };
            });
            return saveTurnedHostile;
          };

          const executeSingleSaveAfterCounterspell = (finalDurRounds?: number) => {
            playSyncedAbilitySfx({
              explicitSfxPreset: resolvedSfxPreset,
              title: choice.actionTitle,
              damageType: choice.damageType,
              range: choice.range,
              applyConditionId: choice.applyConditionId,
            });
            fireProjectileVfx({
              fromToken: attackerToken,
              toToken: defenderToken,
              title: choice.actionTitle,
              damageType: choice.damageType,
              applyConditionId: choice.applyConditionId,
              range: choice.range,
            });
            
            if (!combat.active && !isSelfTarget) {
              pendingAutoCombatOnSaveRef.current = {
                tokenId: attackerToken?.id || choice.attackerTokenId,
                characterId: choice.attackerCharacterId,
                actionCost,
                reason: `${choice.attackerName} conjurou ${choice.actionTitle} em ${defenderToken.name}`,
              };
            }
            window.setTimeout(() => {
              startTacticalSavePromptRef.current?.({
                kind: 'aoe',
                strikeScene: choice.strikeScene ?? matchingAbilityDef?.strikeScene,
                title: choice.actionTitle,
                subtitle: `Alvo: ${defenderToken.name}`,
                saveSkillId: choice.saveSkillId!,
                saveLabel: saveSkill?.name || 'Salvaguarda',
                dc: dcVal,
                damageFormula: choice.damageFormula
                  ? resolveFormulaVariablesToRaw(choice.damageFormula, stats, char)
                  : '',
                damageType: choice.damageType || undefined,
                halfOnSuccess:
                  choice.halfOnSuccess !== false &&
                  matchingAbilityDef?.halfOnSuccess !== false &&
                  Boolean(choice.damageFormula),
                applyConditionId: choice.applyConditionId,
                conditionDurationRounds: finalDurRounds,
                casterCharacterId: char?.id,
                casterName: choice.attackerName,
                requiresConcentration: shouldSetConcentration,
                singleTargetOnly: isSingleTargetOnly,
                tokens: [defenderToken],
              });
            }, 80);
          };

          const commitAndGateSingleSave = async (finalDurRounds?: number) => {
            if (attackerToken?.type === 'npc' && !await spendNpcMana(attackerToken.referenceId, choice.costMp)) return;
            const turnedHostile = commitSingleSaveCosts();
            turnedHostile.forEach((npcName) => {
              pushCombatLog({
                category: 'system',
                actorName: npcName,
                actorKind: 'npc',
                actorColor: '#ef4444',
                summary: 'tornou-se Hostil ao ser atacado!',
              });
            });
            if (isSpellAction && attackerToken && activeMap) {
              const pausedByCs = checkAndTriggerCounterspellRef.current?.({
                casterToken: attackerToken,
                casterName: choice.attackerName,
                casterColor: choice.attackerColor,
                spellName: choice.actionTitle,
                costMp: choice.costMp || matchingAbilityDef?.costMp || 2,
                activeMap,
                paidEffect:{kind:'target',mapId:activeMap.id,choice,targetId:defenderToken.id,rounds:finalDurRounds},
                onProceedIfNotCountered: () => executeSingleSaveAfterCounterspell(finalDurRounds),
              });
              if (pausedByCs) return;
            }
            executeSingleSaveAfterCounterspell(finalDurRounds);
          };

          if (paid) { executeSingleSaveAfterCounterspell(paid.rounds); return; }
          if (choice.applyConditionId && choice.conditionDurationFormula) {
            const condDef = currCampaign.compendium.conditions.find(
              (c) => c.id === choice.applyConditionId
            );
            const durFormula = choice.conditionDurationFormula;
            openManualRoll({
              title: `Duração: ${choice.actionTitle}`,
              subtitle: condDef
                ? `Turnos completos de ${condDef.icon} ${condDef.name}`
                : 'Turnos completos de duração',
              formula: durFormula,
              displayFormula: formatFormulaForDisplay(durFormula, stats, char),
              previewDice: buildPreviewDiceForFormula(durFormula, 'normal'),
              rollerName: choice.attackerName,
              rollerColor: choice.attackerColor,
              diceSkin: choice.diceSkin || 'gold',
              allowAdvantageToggle: false,
              advantageMode: 'normal',
              onExecute: () => {
                const durRes = evaluateFormula(durFormula, stats, char);
                const rolledTurns = Math.max(1, durRes.total);
                sendRoll({
                  rollerName: choice.attackerName,
                  rollerRole: roleRef.current,
                  rollerColor: choice.attackerColor,
                  diceSkin: choice.diceSkin || 'gold',
                  title: `Duração: ${choice.actionTitle}`,
                  formula: durRes.resolvedFormula,
                  individualRolls: durRes.individualRolls,
                  rolledDice: durRes.rolledDice,
                  total: rolledTurns,
                  isSecret: false,
                  details: `${condDef?.icon || '✨'} ${condDef?.name || choice.actionTitle} por ${rolledTurns} ${rolledTurns === 1 ? 'turno completo' : 'turnos completos'}!`,
                });
                commitAndGateSingleSave(rolledTurns);
              },
            });
            return;
          }

          commitAndGateSingleSave(choice.conditionDurationRounds);
          return;
        }

        // 4B. Condition-Only Skill (e.g., Bênção, Velocidade): skip AC roll/damage, apply condition directly to target token (rolls duration dice if Duração is a dice formula!)
        if (isConditionOnlyAction && choice.applyConditionId) {
          const condId = choice.applyConditionId;
          const condDef = currCampaign.compendium.conditions.find((c) => c.id === condId);
          const trackedEntry = buildCasterTrackedEffect();
          const parsedDur = parseAbilityDuration(
            matchingAbilityDef?.duration,
            choice.conditionDurationRounds ?? matchingAbilityDef?.conditionDurationRounds
          );

          const isOffensiveDebuffTarget = !isSelfTarget && isOffensiveCondition(condDef);

          const applyTargetedConditionEffect = (finalRounds: number) => {
            let condTurnedHostile: string[] = [];
            updateCampaign((prev) => {
              const afterFlip = isOffensiveDebuffTarget
                ? flipAttackedNpcsToHostile(prev, [defenderToken])
                : { nextState: prev, turnedHostileNames: [] };
              condTurnedHostile = afterFlip.turnedHostileNames;
              const base = char
                ? removeTrackedEffectsFromState(afterFlip.nextState, char.id, conflict.effectsToClear)
                : afterFlip.nextState;
              return {
                ...base,
                characters: base.characters.map((c) => {
                  let next = c;
                  if (char && c.id === char.id && trackedEntry) {
                    next = upsertTrackedEffectOnCharacter(next, trackedEntry);
                  }
                  if (
                    defenderToken.type === 'character' &&
                    defenderToken.referenceId === c.id &&
                    !next.activeConditionIds.includes(condId)
                  ) {
                    next = { ...next, activeConditionIds: [...next.activeConditionIds, condId] };
                  }
                  return next;
                }),
                maps: base.maps.map((m) =>
                  m.id !== (activeMap?.id || base.activeMapId)
                    ? m
                    : {
                        ...m,
                        tokens: m.tokens.map((t) => {
                          if (t.id !== defenderToken.id) return t;
                          if ((t.activeConditionIds || []).includes(condId)) return t;
                          return {
                            ...t,
                            activeConditionIds: [...(t.activeConditionIds || []), condId],
                          };
                        }),
                      }
                ),
                combat: base.combat.active
                  ? {
                      ...base.combat,
                      combatants: base.combat.combatants.map((cb) => {
                        if (cb.tokenId === defenderToken.id && condDef) {
                          return {
                            ...cb,
                            effects: [
                              ...cb.effects.filter((ef) => ef.conditionId !== condId),
                              {
                                id: `eff-${Date.now()}`,
                                label: condDef.name,
                                conditionId: condId,
                                remainingRounds: Math.max(1, finalRounds),
                                sourceName: choice.attackerName,
                              },
                            ],
                          };
                        }
                        return cb;
                      }),
                    }
                  : base.combat,
              };
            });
            playSyncedAbilitySfx({
              explicitSfxPreset: resolvedSfxPreset,
              title: choice.actionTitle,
              damageType: choice.damageType,
              range: choice.range,
              applyConditionId: condId,
            });
            fireProjectileVfx({
              fromToken: attackerToken,
              toToken: defenderToken,
              title: choice.actionTitle,
              damageType: choice.damageType,
              applyConditionId: condId,
              range: choice.range,
              kind: choice.vfxKind || matchingAbilityDef?.vfxKind,
            });
            pushCombatLog({
              category: 'condition',
              actorName: choice.attackerName,
              actorKind: char ? 'hero' : attackerToken?.type === 'npc' ? 'npc' : 'monster',
              actorColor: choice.attackerColor,
              targetName: defenderToken.name,
              targetKind:
                defenderToken.type === 'character'
                  ? 'hero'
                  : defenderToken.type === 'npc'
                    ? 'npc'
                    : 'monster',
              targetColor: defenderToken.color,
              summary: `usou ${choice.actionTitle}${shouldSetConcentration ? ' (Concentração)' : ''} e aplicou ${condDef?.icon || ''} ${condDef?.name || 'Condição'} (${finalRounds} ${finalRounds === 1 ? 'turno' : 'turnos'}) em`,
            });
            condTurnedHostile.forEach((npcName) => {
              pushCombatLog({
                category: 'system',
                actorName: npcName,
                actorKind: 'npc',
                actorColor: '#ef4444',
                summary: 'tornou-se Hostil ao ser atacado!',
              });
            });
            if (isOffensiveDebuffTarget && !campaignRef.current.combat.active) {
              window.setTimeout(() => {
                startCombatFromMapRef.current?.({
                  openingAttacker: {
                    tokenId: attackerToken?.id || choice.attackerTokenId,
                    characterId: choice.attackerCharacterId,
                    actionCost,
                  },
                  reason: `${choice.attackerName} lançou ${choice.actionTitle} em ${defenderToken.name}`,
                });
              }, 480);
            }
          };

          const commitTargetedCondition = async (finalRounds: number) => {
            if (attackerToken?.type === 'npc' && !await spendNpcMana(attackerToken.referenceId, choice.costMp)) return;
            // Spend caster cost & action immediately
            updateCampaign((prev) => ({
              ...prev,
              characters: prev.characters.map((c) => {
                if (!char || c.id !== char.id) return c;
                const res = deductCharacterResource(
                  c,
                  choice.costMp,
                  choice.costResourceId,
                  prev.compendium.customResources
                );
                return {
                  ...c,
                  ...res,
                  inventory: deductChargedInventoryItem(
                    c,
                    choice.chargedInventoryEntryId,
                    prev.compendium.items
                  ),
                  abilityUsesRemaining: decrementAbilityUse(c, matchingAbilityDef),
                  ...(shouldSetConcentration ? { concentratingSpell: choice.actionTitle } : {}),
                };
              }),
              combat:
                prev.combat.active && attackerCb
                  ? {
                      ...prev.combat,
                      combatants: prev.combat.combatants.map((cb) =>
                        cb.id !== attackerCb.id
                          ? cb
                          : {
                              ...consumeCombatantEconomy(cb, actionCost, {
                                isReadyReaction: isReadyTriggerDuel,
                              }),
                              ...(shouldSetConcentration
                                ? { concentratingSpell: choice.actionTitle }
                                : {}),
                            }
                      ),
                    }
                  : prev.combat,
            }));
            if (isSpellAction && attackerToken && activeMap) {
              const pausedByCs = checkAndTriggerCounterspellRef.current?.({
                casterToken: attackerToken,
                casterName: choice.attackerName,
                casterColor: choice.attackerColor,
                spellName: choice.actionTitle,
                costMp: choice.costMp || matchingAbilityDef?.costMp || 2,
                activeMap,
                paidEffect:{kind:'target',mapId:activeMap.id,choice,targetId:defenderToken.id,rounds:finalRounds},
                onProceedIfNotCountered: () => applyTargetedConditionEffect(finalRounds),
              });
              if (pausedByCs) return;
            }
            applyTargetedConditionEffect(finalRounds);
          };

          if (paid) { applyTargetedConditionEffect(paid.rounds ?? (parsedDur.isDiceFormula ? 1 : parsedDur.rounds)); return; }
          if (parsedDur.isDiceFormula) {
            const durFormula = parsedDur.formula;
            openManualRoll({
              title: `Duração: ${choice.actionTitle}`,
              subtitle: `Turnos completos de ${condDef?.icon || '✨'} ${condDef?.name || 'Condição'} em ${defenderToken.name}`,
              formula: durFormula,
              displayFormula: formatFormulaForDisplay(durFormula, stats, char),
              previewDice: buildPreviewDiceForFormula(durFormula, 'normal'),
              rollerName: choice.attackerName,
              rollerColor: choice.attackerColor,
              diceSkin: choice.diceSkin || 'gold',
              allowAdvantageToggle: false,
              advantageMode: 'normal',
              onExecute: () => {
                const durRes = evaluateFormula(durFormula, stats, char);
                const rolledTurns = Math.max(1, durRes.total);
                commitTargetedCondition(rolledTurns);
                sendRoll({
                  rollerName: choice.attackerName,
                  rollerRole: roleRef.current,
                  rollerColor: choice.attackerColor,
                  diceSkin: choice.diceSkin || 'gold',
                  title: `Duração: ${choice.actionTitle} → ${defenderToken.name}`,
                  formula: durRes.resolvedFormula,
                  individualRolls: durRes.individualRolls,
                  rolledDice: durRes.rolledDice,
                  total: rolledTurns,
                  isSecret: false,
                  details: `${condDef?.icon || '✨'} ${condDef?.name || choice.actionTitle} em ${defenderToken.name} por ${rolledTurns} ${rolledTurns === 1 ? 'turno completo' : 'turnos completos'}!`,
                });
              },
            });
            return;
          }

          commitTargetedCondition(parsedDur.rounds);
          return;
        }

        // 4C. Guaranteed Direct Healing: never roll vs AC / never miss! Roll ONLY the healing dice & heal target directly.
        if (isHealingAction) {
          const healFormula = choice.damageFormula?.trim() || '1d8';
          const trackedEntry = choice.applyConditionId ? buildCasterTrackedEffect() : null;

          if (!paid && attackerToken?.type === 'npc' && !await spendNpcMana(attackerToken.referenceId, choice.costMp)) return;
          // Always deduct MP / Charges / Ability Uses / Economy (even at 0 MP out of combat!)
          if (
            !paid && (char || (combat.active && attackerCb && (actionCost !== 'Livre' || shouldSetConcentration)))
          ) {
            updateCampaign((prev) => {
              const base = char
                ? removeTrackedEffectsFromState(prev, char.id, conflict.effectsToClear)
                : prev;
              return {
                ...base,
                characters: base.characters.map((c) => {
                  if (!char || c.id !== char.id) return c;
                  const res = deductCharacterResource(
                    c,
                    choice.costMp,
                    choice.costResourceId,
                    base.compendium.customResources
                  );
                  let next: Character = {
                    ...c,
                    ...res,
                    inventory: deductChargedInventoryItem(
                      c,
                      choice.chargedInventoryEntryId,
                      base.compendium.items
                    ),
                    abilityUsesRemaining: decrementAbilityUse(c, matchingAbilityDef),
                    ...(shouldSetConcentration ? { concentratingSpell: choice.actionTitle } : {}),
                  };
                  if (trackedEntry) {
                    next = upsertTrackedEffectOnCharacter(next, trackedEntry);
                  }
                  return next;
                }),
                combat:
                  base.combat.active && attackerCb && (actionCost !== 'Livre' || shouldSetConcentration)
                    ? {
                        ...base.combat,
                        combatants: base.combat.combatants.map((cb) => {
                          if (cb.id !== attackerCb.id) return cb;
                          return {
                            ...consumeCombatantEconomy(cb, actionCost, {
                              isReadyReaction: isReadyTriggerDuel,
                            }),
                            ...(shouldSetConcentration
                              ? { concentratingSpell: choice.actionTitle }
                              : {}),
                          };
                        }),
                      }
                    : base.combat,
              };
            });
          }

          const executeDirectHealEffect = () => {
            const healRoll = evaluateFormula(healFormula, stats, char);
            const healAmount = Math.max(1, healRoll.total);
            window.setTimeout(() => {
              applyDamage(
                defenderToken.id,
                healAmount,
                true,
                undefined,
                'Cura',
                choice.applyConditionId,
                choice.conditionDurationRounds, false, {healerCharacterId:choice.attackerCharacterId}
              );
              triggerSlashVfx(defenderToken.id, 'heal');
            }, 80);
            playSyncedAbilitySfx({
              explicitSfxPreset: resolvedSfxPreset,
              title: choice.actionTitle,
              damageType: 'Cura',
              range: choice.range,
              applyConditionId: choice.applyConditionId,
            });
            fireProjectileVfx({
              fromToken: attackerToken,
              toToken: defenderToken,
              title: choice.actionTitle,
              damageType: 'Cura',
              kind: 'heal',
            });
            recordCombatStat(choice.attackerName, choice.attackerColor, { healing: healAmount });
            sendRoll({
              rollerName: choice.attackerName,
              rollerRole: roleRef.current,
              rollerColor: choice.attackerColor,
              diceSkin: choice.diceSkin || 'gold',
              title: `${choice.actionTitle} → ${defenderToken.name}`,
              formula: healRoll.resolvedFormula,
              total: healAmount,
              individualRolls: healRoll.individualRolls,
              rolledDice: healRoll.rolledDice,
              damageTotal: healAmount,
              applied: true,
              damageType: 'Cura',
              targetName: defenderToken.name,
              targetTokenId: defenderToken.id,
              isSecret: false,
              details: `Cura garantida (sem teste de CA): +${healAmount} PV • ${healRoll.details}`,
              isCrit: false,
              isFumble: false,
            });
          };

          if (!paid && isSpellAction && attackerToken && activeMap) {
            const pausedByCs = checkAndTriggerCounterspellRef.current?.({
              casterToken: attackerToken,
              casterName: choice.attackerName,
              casterColor: choice.attackerColor,
              spellName: choice.actionTitle,
              costMp: choice.costMp || matchingAbilityDef?.costMp || 2,
              activeMap,
              paidEffect:{kind:'target',mapId:activeMap.id,choice,targetId:defenderToken.id,rounds:undefined},
                onProceedIfNotCountered: executeDirectHealEffect,
            });
            if (pausedByCs) return;
          }

          executeDirectHealEffect();
          return;
        }

      const defenderChar =
        defenderToken.type === 'character' && defenderToken.referenceId
          ? currCampaign.characters.find((c) => c.id === defenderToken.referenceId)
          : undefined;

      const effectiveDefenderAc = defenderToken.defense + losResult.coverAcBonus;

      // Full D&D 5e situational attack modifiers:
      // Ranged in melee (1.5m), GM next-attack grant, Flanking (Off/Advantage/+2), Adjacent Ally, Real Stealth, 3D Elevation, Dodge, Conditions
      const tacticalMods = evaluateTacticalAttackModifiers({
        map: activeMap,
        attackerToken,
        defenderToken,
        attackerChar: char,
        defenderChar,
        characters: currCampaign.characters,
        npcs: currCampaign.npcs,
        campaign: currCampaign,
        range: choice.range,
        actionTitle: choice.actionTitle,
        sqMeters: sqMetersVal,
        flankingMode: getEffectiveFlankingMode(currCampaign.settings),
        manualAdvantageMode: advantageMode,
        untrainedWeapon,
        defenderDodging: Boolean(defenderCb?.dodging),
        isReaction: actionCost === 'Reação',
      });
      const allSituationalBadges = losResult.coverLabel
        ? [...tacticalMods.summaryBadges, losResult.coverLabel]
        : tacticalMods.summaryBadges;

      const trackedEntry = buildCasterTrackedEffect();
      const hasAttackRoll = Boolean(choice.attackFormula && choice.attackFormula.trim());
      const previewAttackDice = hasAttackRoll
        ? buildPreviewDiceForFormula(choice.attackFormula!, tacticalMods.effectiveAdvantageMode)
        : [];
      const displayAtkFormula = hasAttackRoll
        ? formatFormulaForDisplay(choice.attackFormula!, stats, char)
        : undefined;

      const baseDamage = choice.damageFormula && resolveFormulaVariablesToRaw(choice.damageFormula, stats, char);
      const damageExtras = !isHealingAction && stats ? [...stats.damageDiceBonuses, ...(stats.damageBonusExtra ? [String(stats.damageBonusExtra)] : [])] : [];
      const effectiveDuelDamageFormula =
        baseDamage && damageExtras.length > 0
          ? `${baseDamage} + ${damageExtras.join(' + ')}`
          : baseDamage;

      // D&D 5e Shield reaction for auto-hit spells (e.g. Mísseis Mágicos) when attack roll is skipped
      let autoHitCanShieldReaction = false;
      let blockedByActiveShield = false;
      if (!hasAttackRoll && !isHealingAction && effectiveDuelDamageFormula && defenderChar &&
          (matchingAbilityDef?.id === 'mag-misseis-magicos' || matchingAbilityDef?.id === 'dnd-mag-misseis-magicos') && !choice.isWeaponAttack) {
        blockedByActiveShield = defenderChar.activeConditionIds.includes('cond-escudo-arcano');
        const defShieldAb = findShield(defenderChar, currCampaign);
        const defIncapAuto = isTokenIncapacitated(
          defenderToken,
          defenderChar,
          currCampaign.compendium.conditions
        );
        autoHitCanShieldReaction = Boolean(
          defShieldAb &&
            !defIncapAuto &&
            (!defenderCb || defenderCb.reactionAvailable !== false)
        );
      }

      const matchedWeaponDef = char
        ? char.inventory
            .filter((inv) => inv.equipped)
            .map((inv) => currCampaign.compendium.items.find((i) => i.id === inv.itemId))
            .find(
              (item) =>
                item &&
                item.type === 'Arma' &&
                normalizeAbilityKey(item.name) === normalizeAbilityKey(choice.actionTitle)
            )
        : undefined;
      const resolvedCritRange = choice.critRange ?? matchedWeaponDef?.critRange ?? 20;
      const resolvedCritMultiplier = choice.critMultiplier ?? matchedWeaponDef?.critMultiplier ?? 2;

      const duel: CombatDuelState = {
        opportunityId: choice.opportunityId,
        range: choice.range,
        rangedStrike: tacticalMods.isRangedAttack,
        strikeScene: choice.strikeScene ?? matchingAbilityDef?.strikeScene,
        weaponItemId: choice.weaponItemId,
        cost: { mapId: activeMap?.id, combatantId: attackerCb?.id, abilityId: matchingAbilityDef?.id,
          effectsToClear: conflict.effectsToClear, trackedEntry, clearOverride: Boolean(tacticalMods.gmOverrideUsed),
          openedTurn: combat.active ? combat.round + '/' + combat.combatants[combat.currentTurnIndex]?.id : 'idle',
          offensive: !isSelfTarget && !isHealingAction, spell: Boolean(isSpellAction) },
        costMp: choice.costMp, costResourceId: choice.costResourceId, chargedInventoryEntryId: choice.chargedInventoryEntryId,
        isReadyReactionTrigger: Boolean(isReadyTriggerDuel), requiresConcentration: shouldSetConcentration,
        id: `duel-${Date.now()}`,
        attackerTokenId: attackerToken?.id || choice.attackerTokenId,
        attackerCharacterId: choice.attackerCharacterId,
        attackerName: choice.attackerName,
        attackerColor: choice.attackerColor,
        attackerImageUrl: choice.attackerImageUrl,
        attackerFrame: choice.attackerFrame,
        defenderTokenId: defenderToken.id,
        defenderCharacterId: defenderChar?.id,
        defenderType: defenderToken.type,
        defenderName: defenderToken.name,
        defenderColor: defenderToken.color,
        defenderImageUrl: defenderToken.imageUrl,
        defenderFrame: defenderToken.frameStyle,
        defenderDefense: effectiveDefenderAc,
        defenderHpBefore: defenderToken.hp,
        defenderMaxHp: defenderToken.maxHp,
        actionTitle: choice.actionTitle,
        diceSkin: choice.diceSkin,
        applyConditionId: choice.applyConditionId,
        conditionDurationRounds: choice.conditionDurationRounds,
        conditionDurationFormula: choice.conditionDurationFormula,
        sfxPreset: resolvedSfxPreset,
        vfxKind: choice.vfxKind || matchingAbilityDef?.vfxKind,
        rawAttackFormula: hasAttackRoll ? choice.attackFormula : undefined,
        attackFormula: displayAtkFormula,
        attackRolledDice: previewAttackDice,
        isCrit: false,
        isFumble: false,
        hitSuccess: !hasAttackRoll && !blockedByActiveShield,
        pendingShieldEffects:autoHitCanShieldReaction && !blockedByActiveShield,
        damageFormula: effectiveDuelDamageFormula,
        damageType: choice.damageType,
        situationalModifiers: proficiencyPenalty ? [...allSituationalBadges, 'Sem proficiência: −' + proficiencyPenalty + ' no acerto'] : allSituationalBadges,
        effectiveAdvantageMode: tacticalMods.effectiveAdvantageMode,
        flankingAttackBonus: tacticalMods.flankingAttackBonus || 0,
        hasAdjacentAllyForSneak: tacticalMods.hasAdjacentAllyForSneak,
        adjacentAllyName: tacticalMods.adjacentAllyName,
        defenderCanShieldReaction: autoHitCanShieldReaction && !blockedByActiveShield,
        autoCritOnHit: tacticalMods.autoCritOnHit,
        critRange: resolvedCritRange,
        critMultiplier: resolvedCritMultiplier,
        actionCost,
        isWeaponAttack: choice.isWeaponAttack,
        isLegendaryAction: choice.isLegendaryAction,
        deferredCostCommitted: !hasAttackRoll,
        autoStartCombatOnClose: Boolean(!combat.active && !isSelfTarget && !isHealingAction),
        // Wait for manual click on "Rolar Ataque" (or "Rolar Dano" for direct auto-hit spells!)
        phase: hasAttackRoll ? 'ready-attack' : 'attack-result',
      };

      const spellMetaForDuel =
        isSpellAction && attackerToken && activeMap
          ? {
              casterToken: attackerToken,
              casterName: choice.attackerName,
              casterColor: choice.attackerColor,
              spellName: choice.actionTitle,
              costMp: choice.costMp || matchingAbilityDef?.costMp || 2,
              activeMap,
            }
          : undefined;

      if (hasAttackRoll) {
        if (duel.opportunityId && !socketRef.current) triggerOpportunityPrompt(null,duel.opportunityId);
        // Defer MP/Action/Uses/Charges/LegendaryAction deduction until "Rolar Ataque" is clicked (canceling in ready-attack refunds 100%!)

        activeDuelRef.current = duel;
        emitDuelState(duel);
      } else {
        // Auto-hit spell (e.g., Mísseis Mágicos): commit cost and gate duel behind Counterspell if eligible reactors exist
        if (!await commitDuelCost(duel)) return;
        if (spellMetaForDuel) {
          const pausedByCs = checkAndTriggerCounterspellRef.current?.({
            ...spellMetaForDuel, paidEffect:{kind:'duel',duel},
            onProceedIfNotCountered: () => {
              if (duel.hitSuccess && !duel.pendingShieldEffects) startDuelEffects(duel);
              activeDuelRef.current = duel;
              emitDuelState(duel);
            },
          });
          if (pausedByCs) return;
        }
        if (duel.hitSuccess && !duel.pendingShieldEffects) startDuelEffects(duel);
        activeDuelRef.current = duel;
        emitDuelState(duel);
      }
      })();
    },
    [advantageMode, applyDamage, emitDuelState, playSyncedAbilitySfx, pushCombatLog, sendRoll, showTacticalAlert, triggerOpportunityPrompt, triggerSlashVfx, updateCampaign]
  );

  const executeRollDuelAttackCore = useCallback(
    (duel: CombatDuelState) => {
      const rawFormula = duel.rawAttackFormula || duel.attackFormula;
      if (!rawFormula) return;

      const currCampaign = campaignRef.current;
      // Strict ID match only (never match homonymous hero by attackerName!)
      const char = duel.attackerCharacterId
        ? currCampaign.characters.find((c) => c.id === duel.attackerCharacterId)
        : undefined;
      const stats = char ? computeCharacterStats(char, currCampaign) : undefined;

      const attackRes = evaluateFormula(rawFormula, stats, char, {
        advantageMode: duel.effectiveAdvantageMode || 'normal',
        extraFlatBonus: (stats?.attackBonusExtra || 0) + (duel.flankingAttackBonus || 0),
        extraDiceBonuses: stats?.attackDiceBonuses,
        critRange: duel.critRange,
      });

      const hitSuccess =
        attackRes.isCrit || (!attackRes.isFumble && attackRes.total >= duel.defenderDefense);

      const effectiveIsCrit = Boolean(attackRes.isCrit || (hitSuccess && duel.autoCritOnHit));

      // D&D 5e Defensive Reaction Checks: Escudo Arcano (+5 CA) & Esquiva Sobrenatural (½ Dano)
      const activeMapForDef =
        currCampaign.maps.find((m) => m.tokens.some((t) => t.id === duel.defenderTokenId)) ||
        currCampaign.maps.find((m) => m.id === currCampaign.activeMapId);
      const defTok = activeMapForDef?.tokens.find((t) => t.id === duel.defenderTokenId);
      const defChar =
        defTok?.type === 'character' && defTok.referenceId
          ? currCampaign.characters.find((c) => c.id === defTok.referenceId)
          : undefined;
      const defCb = currCampaign.combat.active
        ? currCampaign.combat.combatants.find((cb) => cb.tokenId === duel.defenderTokenId)
        : undefined;
      const defShieldAbility = findShield(defChar, currCampaign);
      const defIsIncapacitated = Boolean(
        defTok && isTokenIncapacitated(defTok, defChar, currCampaign.compendium.conditions)
      );
      const defHasReaction = !defCb || defCb.reactionAvailable !== false;
      const defenderCanShieldReaction = Boolean(
        hitSuccess &&
          !attackRes.isCrit &&
          !duel.reactionShieldApplied && !defChar?.activeConditionIds.includes('cond-escudo-arcano') &&
          !defIsIncapacitated &&
          defChar &&
          !defChar.activeConditionIds.includes('cond-escudo-arcano') &&
          defShieldAbility &&
          defHasReaction
      );

      const defClassDef = defChar
        ? currCampaign.compendium.classes.find((cl) => cl.id === defChar.classId)
        : undefined;
      const isRogue5Plus = Boolean(
        defChar &&
          defChar.level >= 5 &&
          defClassDef &&
          /ladin|rogue/i.test(`${defClassDef.id} ${defClassDef.name}`)
      );
      const hasUncannyDodgeAbility = Boolean(
        defChar &&
          (defChar.knownAbilityIds
            .map((id) => currCampaign.compendium.abilities.find((a) => a.id === id))
            .some((ab) => ab && /esquiva sobrenatural|uncanny dodge/i.test(ab.name)) ||
            defChar.customAbilities.some((ab) =>
              /esquiva sobrenatural|uncanny dodge/i.test(ab.name)
            ))
      );
      const isHealingDuel = duel.damageType?.toLowerCase() === 'cura';
      const defenderCanUncannyDodge = Boolean(
        hitSuccess &&
          !isHealingDuel &&
          Boolean(duel.damageFormula) &&
          !defIsIncapacitated &&
          defChar &&
          defHasReaction &&
          (isRogue5Plus || hasUncannyDodgeAbility)
      );

      if (hitSuccess && !defenderCanShieldReaction) startDuelEffects(duel);
      const rollingDuel: CombatDuelState = {
        ...duel,
        pendingShieldEffects: hitSuccess && defenderCanShieldReaction,
        deferredCostCommitted: true,
        criticalRevealId: effectiveIsCrit ? crypto.randomUUID?.() || `crit-${Date.now()}-${Math.random()}` : undefined,
        attackFormula: attackRes.resolvedFormula,
        attackRolledDice: attackRes.rolledDice,
        defenderCanShieldReaction,
        defenderCanUncannyDodge,
        defenderReactionDismissed: false,
        attackTotal: attackRes.total,
        d20Natural: attackRes.d20Natural,
        isCrit: effectiveIsCrit,
        isFumble: attackRes.isFumble,
        hitSuccess,
        phase: 'rolling-attack',
      };

      emitDuelState(rollingDuel);
      soundEngine.playSfxPreset('dice');

      const modSuffix =
        duel.situationalModifiers && duel.situationalModifiers.length > 0
          ? ` • ${duel.situationalModifiers.join(' | ')}`
          : '';

      sendRoll({
        rollerName: duel.attackerName,
        rollerRole: roleRef.current,
        rollerColor: duel.attackerColor,
        diceSkin: duel.diceSkin,
        title: `${duel.actionTitle} → ${duel.defenderName}`,
        formula: attackRes.resolvedFormula,
        individualRolls: attackRes.individualRolls,
        rolledDice: attackRes.rolledDice,
        d20Natural: attackRes.d20Natural,
        total: attackRes.total,
        isCrit: effectiveIsCrit,
        criticalShownByDuel: Boolean(rollingDuel.criticalRevealId),
        isFumble: attackRes.isFumble,
        isAttackRoll: true,
        targetName: duel.defenderName,
        targetTokenId: duel.defenderTokenId,
        targetDefense: duel.defenderDefense,
        hitStatus: hitSuccess ? 'hit' : 'miss',
        isSecret: false,
        details: `${
          hitSuccess
            ? `ACERTOU! (${attackRes.total} vs CA ${duel.defenderDefense})`
            : `BLOQUEADO! (${attackRes.total} vs CA ${duel.defenderDefense})`
        }${modSuffix}`,
      }, false);

      window.setTimeout(() => {
        if (activeDuelRef.current?.id === rollingDuel.id) {
          emitDuelState({ ...rollingDuel, phase: 'attack-result' });
        }
        if (effectiveIsCrit) {
          recordCombatStat(duel.attackerName, duel.attackerColor, { crits: 1 });
        }
        soundEngine.playSfxPreset(hitSuccess ? 'sword' : 'shield');
      }, 680);
    },
    [emitDuelState, recordCombatStat, sendRoll, startDuelEffects]
  );

  const rollDuelAttack = useCallback(() => {
    const duel = activeDuelRef.current;
    if (!duel || duel.phase !== 'ready-attack') return;
    const unavailable = duelUnavailable(campaignRef.current, duel);
    if (unavailable) { showTacticalAlert(unavailable); return; }
    if (socketRef.current && !socketRef.current.connected) { showTacticalAlert('Aguarde a reconexão.'); return; }
    const proceed = async () => {
      if (activeDuelRef.current?.id !== duel.id || activeDuelRef.current.phase !== 'ready-attack') return;
      const paid = { ...duel, deferredCostCommitted: true };
      if (!duel.deferredCostCommitted) {
        if (!await commitDuelCost(duel)) return;
        emitDuelState(paid);
        const map = campaignRef.current.maps.find(m => m.id === duel.cost?.mapId);
        const caster = map?.tokens.find(t => t.id === duel.attackerTokenId);
        if (duel.cost?.spell && map && caster && checkAndTriggerCounterspellRef.current?.({
          duelId: duel.id, casterToken: caster, casterName: duel.attackerName, casterColor: duel.attackerColor,
          spellName: duel.actionTitle, costMp: duel.costMp || 0, activeMap: map,
          onProceedIfNotCountered: () => { if (activeDuelRef.current?.id !== duel.id) return;
            if (socketRef.current?.connected) socketRef.current.emit('duel:claim-roll', duel.id, (ok: boolean) => { if (ok) executeRollDuelAttackCore(paid); });
            else executeRollDuelAttackCore(paid); },
        })) return;
      }
      executeRollDuelAttackCore(paid);
    };
    const socket = socketRef.current;
    if (socket?.connected) socket.emit('duel:claim-roll', duel.id, (granted: boolean) => { if (granted) proceed(); });
    else if (!counterspellPromptRef.current || counterspellPromptRef.current.resolved) proceed();
  }, [commitDuelCost, executeRollDuelAttackCore, showTacticalAlert]);

  resumePaidDuelRef.current = rollDuelAttack;

  const rollDuelDamage = useCallback(() => {
    const duel = activeDuelRef.current;
    if (!duel || duel.phase !== 'attack-result' || !duel.hitSuccess || !duel.damageFormula) return;
    if (socketRef.current) {
      if (socketRef.current.connected) socketRef.current.emit('duel:roll-damage', duel.id);
      return;
    }

    const char = duel.attackerCharacterId
      ? campaignRef.current.characters.find((c) => c.id === duel.attackerCharacterId)
      : undefined;
    const stats = char ? computeCharacterStats(char, campaignRef.current) : undefined;
    const isHealing = duel.damageType?.toLowerCase() === 'cura';

    const dmgRes = evaluateFormula(duel.damageFormula, stats, char, {
      isCritDamage: duel.isCrit,
      critMultiplier: duel.critMultiplier,
    });
    const rawDmgTotal = Math.max(1, dmgRes.total);
    const dmgTotal =
      !isHealing && duel.reactionUncannyDodgeApplied
        ? Math.max(1, Math.floor(rawDmgTotal / 2))
        : rawDmgTotal;

    const needsDiceDur = Boolean(duel.applyConditionId && duel.conditionDurationFormula);
    applyDamage(
      duel.defenderTokenId,
      dmgTotal,
      isHealing,
      undefined,
      duel.damageType,
      needsDiceDur ? undefined : duel.applyConditionId,
      duel.conditionDurationRounds,
      Boolean(duel.isCrit),
      {
        eventId: duel.id, duelImpactId: duel.id,
        healerCharacterId: isHealing ? duel.attackerCharacterId : undefined,
        killerName: duel.attackerName,
        killerColor: duel.attackerColor,
        killerPortraitUrl: duel.attackerImageUrl,
      }
    );
    const nextDuel: CombatDuelState = {
      ...duel,
      damageRolledDice: dmgRes.rolledDice,
      resolvedDamageFormula: dmgRes.resolvedFormula,
      damageTotal: dmgTotal,
      damageApplied: true,
      phase: 'rolling-damage',
    };
    emitDuelState(nextDuel);
    soundEngine.playSfxPreset('dice');

    window.setTimeout(() => {
      if (activeDuelRef.current?.id === nextDuel.id) {
        emitDuelState({ ...nextDuel, phase: 'damage-result', damageApplied: true });
      }
      sendRoll({
        rollerName: duel.attackerName,
        rollerRole: roleRef.current,
        rollerColor: duel.attackerColor,
        diceSkin: duel.diceSkin,
        title: `Dano: ${duel.actionTitle} → ${duel.defenderName}`,
        formula: dmgRes.resolvedFormula,
        individualRolls: dmgRes.individualRolls,
        rolledDice: dmgRes.rolledDice,
        total: dmgTotal,
        damageTotal: dmgTotal,
        damageType: duel.damageType,
        targetName: duel.defenderName,
        targetTokenId: duel.defenderTokenId,
        isSecret: false,
        details: `${dmgTotal} de ${duel.damageType || 'Dano'} rolado contra ${duel.defenderName}${
          duel.reactionUncannyDodgeApplied ? ` (Esquiva Sobrenatural: metade de ${rawDmgTotal})` : ''
        }.`,
        applied: true,
      }, false);
    }, 680);
  }, [applyDamage, emitDuelState, sendRoll]);

  const advanceDuelPhase = useCallback((phase: CombatDuelState['phase']) => {
    const current = activeDuelRef.current;
    if (!current || !((phase === 'attack-result' && current.phase === 'rolling-attack') ||
        (phase === 'damage-result' && current.phase === 'rolling-damage'))) return;
    activeDuelRef.current = { ...current, phase };
    setActiveDuel(activeDuelRef.current);
  }, []);

  const presentDuel = useCallback((duel:CombatDuelState) => {
    if (!socketRef.current) {
      finishImpact(duel.id);
      playStrike(completedStrike(duel,campaignRef.current.maps,campaignRef.current.compendium.items,campaignRef.current.compendium.monsters,campaignRef.current.characters));
    }
    if (duel.phase === 'ready-attack' && !duel.deferredCostCommitted) return;

    const currCampaign = campaignRef.current;
    const curMap =
      currCampaign.maps.find((m) => m.tokens.some((t) => t.id === duel.defenderTokenId)) ||
      currCampaign.maps.find((m) => m.id === currCampaign.activeMapId);
    const defTok = curMap?.tokens.find((t) => t.id === duel.defenderTokenId);
    const atkTok =
      (duel.attackerTokenId && curMap?.tokens.find((t) => t.id === duel.attackerTokenId)) ||
      (duel.attackerCharacterId &&
        curMap?.tokens.find(
          (t) => t.type === 'character' && t.referenceId === duel.attackerCharacterId
        )) ||
      curMap?.tokens.find((t) => t.name === duel.attackerName);
    const isHealing = duel.damageType?.toLowerCase() === 'cura';

    const scheduleAutoCombatAfterDuel = (delayMs: number) => {
      if (!duel.autoStartCombatOnClose || campaignRef.current.combat.active) return;
      window.setTimeout(() => {
        if (campaignRef.current.combat.active) return;
        startCombatFromMapRef.current?.({
          openingAttacker: {
            tokenId: duel.attackerTokenId || atkTok?.id,
            characterId: duel.attackerCharacterId,
            actionCost: duel.actionCost || 'Padrão',
            isWeaponAttack: Boolean(duel.isWeaponAttack),
          },
          reason: `${duel.attackerName} atacou ${duel.defenderName}`,
        });
      }, delayMs);
    };

    const duelFlightMs = 360;
    const mapAttack = duelProjectile(duel,currCampaign.compendium.items);
    // Case 1: Damage / Healing rolled — close modal first, fly projectile across unobstructed map, then apply damage & combo at exact impact!
    if (
      (duel.phase === 'damage-result' || duel.phase === 'rolling-damage') &&
      duel.damageTotal &&
      duel.damageTotal > 0
    ) {
      const dmgTotal = duel.damageTotal;
      if (!defTok?.isHidden && !atkTok?.isHidden) {
        pushCombatLogRef.current?.({
          eventId: duel.id, eventTargets: [{tokenId:duel.defenderTokenId, name:duel.defenderName}],
          category: isHealing ? 'heal' : 'attack', actorName:duel.attackerName,
          actorKind:duel.attackerCharacterId ? 'hero' : atkTok?.type === 'npc' ? 'npc' : 'monster',
          actorColor:duel.attackerColor, summary:duel.actionTitle,
        });
      }
      window.setTimeout(() => {
        if (defTok) {
          fireProjectileVfx({
            flightMs: duelFlightMs,
            fromToken: atkTok,
            toToken: defTok,
            title: duel.actionTitle,
            damageType: duel.damageType,
            applyConditionId: duel.applyConditionId,
            ...mapAttack,
            isCrit: duel.isCrit,
          });
        }
        playSyncedAbilitySfx({
          explicitSfxPreset: duel.sfxPreset,
          title: duel.actionTitle,
          damageType: duel.damageType,
          applyConditionId: duel.applyConditionId,
          isAttack: !isHealing,
        });

        // Apply HP damage + slash VFX + elemental combo right when the projectile hits the target!
        window.setTimeout(() => {
          const needsDiceDur = Boolean(duel.applyConditionId && duel.conditionDurationFormula);
          if (needsDiceDur && duel.applyConditionId && duel.conditionDurationFormula) {
            const condDef = campaignRef.current.compendium.conditions.find(
              (c) => c.id === duel.applyConditionId
            );
            const durFormula = duel.conditionDurationFormula;
            const atkChar = duel.attackerCharacterId
              ? campaignRef.current.characters.find((c) => c.id === duel.attackerCharacterId)
              : undefined;
            const atkStats = atkChar
              ? computeCharacterStats(atkChar, campaignRef.current)
              : undefined;
            openManualRoll({
              title: `Duração: ${duel.actionTitle}`,
              subtitle: condDef
                ? `Turnos completos de ${condDef.icon} ${condDef.name} em ${duel.defenderName}`
                : `Turnos completos em ${duel.defenderName}`,
              formula: durFormula,
              displayFormula: formatFormulaForDisplay(durFormula, atkStats, atkChar),
              previewDice: buildPreviewDiceForFormula(durFormula, 'normal'),
              rollerName: duel.attackerName,
              rollerColor: duel.attackerColor,
              diceSkin: duel.diceSkin || 'gold',
              allowAdvantageToggle: false,
              advantageMode: 'normal',
              onExecute: () => {
                const durRes = evaluateFormula(durFormula, atkStats, atkChar);
                const rolledTurns = Math.max(1, durRes.total);
                applyDamage(
                  duel.defenderTokenId,
                  0,
                  false,
                  undefined,
                  undefined,
                  duel.applyConditionId,
                  rolledTurns
                );
                sendRoll({
                  rollerName: duel.attackerName,
                  rollerRole: roleRef.current,
                  rollerColor: duel.attackerColor,
                  diceSkin: duel.diceSkin || 'gold',
                  title: `Duração: ${duel.actionTitle} → ${duel.defenderName}`,
                  formula: durRes.resolvedFormula,
                  individualRolls: durRes.individualRolls,
                  rolledDice: durRes.rolledDice,
                  total: rolledTurns,
                  isSecret: false,
                  details: `${condDef?.icon || '✨'} ${condDef?.name || duel.actionTitle} em ${duel.defenderName} por ${rolledTurns} ${rolledTurns === 1 ? 'turno completo' : 'turnos completos'}!`,
                });
                scheduleAutoCombatAfterDuel(240);
              },
            });
          }
          recordCombatStat(
            duel.attackerName,
            duel.attackerColor,
            isHealing ? { healing: dmgTotal } : { damage: dmgTotal }
          );
          triggerSlashVfx(duel.defenderTokenId, isHealing ? 'heal' : 'hit');

          if (!isHealing && duel.damageType && defTok) {
            const sz = Math.max(1, defTok.size || 1);
            const seedCells: Array<{ x: number; y: number }> = [];
            for (let dx = 0; dx < sz; dx++) {
              for (let dy = 0; dy < sz; dy++) {
                seedCells.push({ x: Math.floor(defTok.x) + dx, y: Math.floor(defTok.y) + dy });
              }
            }
            window.setTimeout(() => {
              triggerElementalComboAtCells(
                seedCells,
                duel.damageType,
                duel.attackerName,
                duel.attackerColor,
                curMap?.id
              );
            }, 240);
          }
          if (!needsDiceDur) {
            scheduleAutoCombatAfterDuel(260);
          }
        }, duelFlightMs);
      }, 90);
      return;
    }

    // Case 2: Attack missed — close modal, fly projectile and show blue Shield Block VFX on map!
    if (duel.phase === 'attack-result' && !duel.hitSuccess && defTok) {
      window.setTimeout(() => {
        fireProjectileVfx({
          flightMs: duelFlightMs,
          fromToken: atkTok,
          toToken: defTok,
          title: duel.actionTitle,
          damageType: duel.damageType,
          applyConditionId: duel.applyConditionId,
          ...mapAttack,
          outcome: duel.reactionShieldApplied ? 'block' : 'miss',
          isCrit: false,
        });
        window.setTimeout(() => {
          triggerSlashVfx(duel.defenderTokenId, duel.reactionShieldApplied ? 'block' : 'miss');
          if (duel.reactionShieldApplied) playSyncedAbilitySfx({ explicitSfxPreset: 'shield', title: 'Bloqueado' });
          scheduleAutoCombatAfterDuel(220);
        }, duelFlightMs);
      }, 90);
      return;
    }

    // Case 3: Attack hit with NO damage formula (utility/condition hit) — fly projectile and apply condition on impact!
    if (
      duel.phase === 'attack-result' &&
      duel.hitSuccess &&
      !duel.damageFormula &&
      defTok
    ) {
      window.setTimeout(() => {
        fireProjectileVfx({
          flightMs: duelFlightMs,
          fromToken: atkTok,
          toToken: defTok,
          title: duel.actionTitle,
          damageType: duel.damageType,
          applyConditionId: duel.applyConditionId,
          ...mapAttack,
          isCrit: duel.isCrit,
        });
        playSyncedAbilitySfx({
          explicitSfxPreset: duel.sfxPreset,
          title: duel.actionTitle,
          damageType: duel.damageType,
          applyConditionId: duel.applyConditionId,
        });
        if (duel.applyConditionId) {
          window.setTimeout(() => {
            if (duel.conditionDurationFormula) {
              const condDef = campaignRef.current.compendium.conditions.find(
                (c) => c.id === duel.applyConditionId
              );
              const durFormula = duel.conditionDurationFormula;
              const atkChar = duel.attackerCharacterId
                ? campaignRef.current.characters.find((c) => c.id === duel.attackerCharacterId)
                : undefined;
              const atkStats = atkChar
                ? computeCharacterStats(atkChar, campaignRef.current)
                : undefined;
              openManualRoll({
                title: `Duração: ${duel.actionTitle}`,
                subtitle: condDef
                  ? `Turnos completos de ${condDef.icon} ${condDef.name} em ${duel.defenderName}`
                  : `Turnos completos em ${duel.defenderName}`,
                formula: durFormula,
                displayFormula: formatFormulaForDisplay(durFormula, atkStats, atkChar),
                previewDice: buildPreviewDiceForFormula(durFormula, 'normal'),
                rollerName: duel.attackerName,
                rollerColor: duel.attackerColor,
                diceSkin: duel.diceSkin || 'gold',
                allowAdvantageToggle: false,
                advantageMode: 'normal',
                onExecute: () => {
                  const durRes = evaluateFormula(durFormula, atkStats, atkChar);
                  const rolledTurns = Math.max(1, durRes.total);
                  applyDamage(
                    duel.defenderTokenId,
                    0,
                    false,
                    undefined,
                    undefined,
                    duel.applyConditionId,
                    rolledTurns
                  );
                  sendRoll({
                    rollerName: duel.attackerName,
                    rollerRole: roleRef.current,
                    rollerColor: duel.attackerColor,
                    diceSkin: duel.diceSkin || 'gold',
                    title: `Duração: ${duel.actionTitle} → ${duel.defenderName}`,
                    formula: durRes.resolvedFormula,
                    individualRolls: durRes.individualRolls,
                    rolledDice: durRes.rolledDice,
                    total: rolledTurns,
                    isSecret: false,
                    details: `${condDef?.icon || '✨'} ${condDef?.name || duel.actionTitle} em ${duel.defenderName} por ${rolledTurns} ${rolledTurns === 1 ? 'turno completo' : 'turnos completos'}!`,
                  });
                  scheduleAutoCombatAfterDuel(240);
                },
              });
            } else {
              applyDamage(
                duel.defenderTokenId,
                0,
                false,
                undefined,
                undefined,
                duel.applyConditionId,
                duel.conditionDurationRounds
              );
              scheduleAutoCombatAfterDuel(240);
            }
            triggerSlashVfx(duel.defenderTokenId, 'hit');
          }, duelFlightMs);
        } else {
          scheduleAutoCombatAfterDuel(420);
        }
      }, 90);
    }
  }, [
    applyDamage,
    fireProjectileVfx,
    openManualRoll,
    playSyncedAbilitySfx,
    recordCombatStat,
    sendRoll,
    triggerElementalComboAtCells,
    triggerSlashVfx,
  ]);

  const dismissDuel = useCallback(() => {
    const duel=activeDuelRef.current;
    setTargetTokenId(null);
    if(!duel)return;
    // Everyone closes their overlay immediately. Only the first close presents the shared effects.
    const online=socketRef.current?.connected;
    emitDuelState(null,()=>presentDuel(duel));
    if(!online)presentDuel(duel);
  },[emitDuelState,presentDuel]);

  const deleteCharacter = useCallback(
    (characterId: string) => {
      updateCampaign((prev) => {
        const remainingChars = prev.characters.filter((c) => c.id !== characterId);
        const remainingCombatants = prev.combat.combatants.filter(
          (cb) => cb.referenceId !== characterId
        );
        const nextTurnIdx = Math.min(
          prev.combat.currentTurnIndex,
          Math.max(0, remainingCombatants.length - 1)
        );
        return {
          ...prev,
          characters: remainingChars,
          maps: prev.maps.map((m) => ({
            ...m,
            tokens: m.tokens.filter((t) => t.referenceId !== characterId),
          })),
          combat: {
            ...prev.combat,
            combatants: remainingCombatants,
            currentTurnIndex: nextTurnIdx,
          },
        };
      });
      const fallbackChar = campaignRef.current.characters.find((c) => c.id !== characterId);
      setActiveCharacterId(fallbackChar?.id || '');
      setTargetTokenId(null);
    },
    [setActiveCharacterId, updateCampaign]
  );

  const { rollDeathSave, setDeathSaveManual, assistDeathSave, gmResolveDeathSave } = useDeathSaves({
    campaignRef,
    roleRef,
    socketRef,
    setCampaign,
    updateCampaign,
    openManualRoll,
    sendRoll,
    showTacticalAlert,
    triggerSlashVfx,
  });

  const emitSavePromptState = useCallback((prompt: TacticalSavePrompt | null) => {
    const previous = activeSavePromptRef.current;
    const change = { previousId: previous?.id, changedTargets: previous?.id === prompt?.id
      ? prompt?.targets.filter(t => previous?.targets.find(p => p.tokenId === t.tokenId) !== t).map(t => t.tokenId)
      : undefined };
    const connected = socketRef.current?.connected;
    const visible = connected && prompt && previous && previous.id !== prompt.id
      ? previous : connected ? prompt : offlineSaveQueue.current.update(prompt, change, (_,resolved)=>{
        const cue=saveStrike(resolved,campaignRef.current);
        if(cue)playStrike(cue);
      }, entry => updateCampaign(prev => ({...prev, combatLog: upsertSaveHistory(prev.combatLog || [], entry)})));
    activeSavePromptRef.current = visible;
    setActiveSavePrompt(visible);
    if (connected) socketRef.current!.emit('save-prompt:update', prompt, change);
  }, [updateCampaign]);

  const useBossLegendaryResistance = useCallback(
    (tokenId: string) => {
      const prompt = activeSavePromptRef.current;
      if (!prompt) return;
      if (socketRef.current?.connected) {
        socketRef.current.emit('save-prompt:legendary', { promptId: prompt.id, tokenId }, (ok: boolean) => {
          if (ok) playSyncedAbilitySfx({ explicitSfxPreset: 'shield', title: 'Resistência Lendária' });
        });
        return;
      }
      const result = resolveLegendaryResistance(campaignRef.current, prompt, tokenId);
      if (!result) return;
      updateCampaign(() => result.state);
      emitSavePromptState(result.prompt);
      playSyncedAbilitySfx({ explicitSfxPreset: 'shield', title: 'Resistência Lendária' });
    },
    [emitSavePromptState, playSyncedAbilitySfx, updateCampaign]
  );

  const claimTreasureMarker = useCallback(
    (markerId: string) => {
      const camp = campaignRef.current;
      const activeMap =
        camp.maps.find((m) => (m.gmMarkers || []).some((gm) => gm.id === markerId)) ||
        camp.maps.find((m) => m.id === camp.activeMapId);
      if (!activeMap) return;
      const marker = (activeMap.gmMarkers || []).find((gm) => gm.id === markerId);
      if (!marker) return;

      const char =
        roleRef.current === 'player'
          ? camp.characters.find((c) => c.ownerPlayerId === myPlayerId) ||
            camp.characters.find((c) => c.id === activeCharRef.current)
          : camp.characters.find((c) => c.id === activeCharRef.current) || camp.characters[0];

      const isSpottedByChar = Boolean(char && marker.visibleToCharacterIds?.includes(char.id));
      if (!marker.revealed && roleRef.current !== 'gm' && !isSpottedByChar) return;

      if (!char) {
        showTacticalAlert('Nenhum herói selecionado para pegar o tesouro.');
        return;
      }
      if (char.hp <= 0) {
        showTacticalAlert(`${char.name} está caído (0 PV) e não pode pegar o tesouro!`);
        return;
      }

      const heroTok = activeMap.tokens.find(
        (t) => t.type === 'character' && t.referenceId === char.id
      );
      if (heroTok && roleRef.current !== 'gm') {
        const sqMeters = camp.settings.gridSquareMeters || 1.5;
        const dist = getGridSpanDistance(
          heroTok.x,
          heroTok.y,
          heroTok.size,
          marker.x,
          marker.y,
          1,
          sqMeters
        );
        if (dist.squares > 1) {
          showTacticalAlert(
            `Aproxime-se de "${marker.title}" (${dist.meters}m — fique a até 1,5m para pegar o tesouro).`
          );
          return;
        }
      }

      const lootItems = marker.lootItems || [];
      const lootGold = Math.max(0, marker.lootGold || 0);
      if (lootItems.length === 0 && lootGold === 0) {
        showTacticalAlert(`"${marker.title}" já está vazio.`);
        return;
      }

      const logCollection = () => {
      soundEngine.playSfxPreset('heal');
      const itemLabels = lootItems
        .map((li) => {
          const def = camp.compendium.items.find((i) => i.id === li.itemId);
          return `${li.quantity}x ${def?.name || 'Item'}`;
        })
        .concat(lootGold > 0 ? [`${lootGold} PO`] : []);

      sendRoll({
        rollerName: char.name,
        rollerRole: roleRef.current,
        rollerColor: char.playerColor || char.tokenColor,
        diceSkin: char.diceSkin || 'gold',
        title: `Tesouro Coletado: ${marker.title}`,
        formula: 'Saque',
        individualRolls: [],
        total: lootGold,
        isSecret: false,
        details: `${char.name} pegou: ${itemLabels.join(', ')}.`,
      });
      };
      const socket = socketRef.current;
      if (socket) {
        if (!socket.connected) { showTacticalAlert('Aguarde a reconexão.'); return; }
        socket.emit('treasure:collect', activeMap.id, markerId, char.id, (ok: boolean) => {
          if (ok) logCollection();
          else showTacticalAlert('Tesouro indisponível. Confira o mapa e a distância do herói.');
        });
        return;
      }
      const next = collectTreasure(camp, activeMap.id, markerId, char.id, roleRef.current === 'gm');
      if (next !== camp) { updateCampaign(() => next); logCollection(); }

    },
    [myPlayerId, sendRoll, showTacticalAlert, updateCampaign]
  );

  // Sync visible chat history from campaign.chatLog (strictly hiding other players' private whispers)
  useEffect(() => {
    const rawChat = campaign.chatLog || [];
    const canSeeMsg=(m:ChatMessageEntry)=>visibleMessage(m,myPlayerId,role==='gm');
    const visible = rawChat.filter(canSeeMsg);
    const switchedCampaign = lastChatCampaignIdRef.current !== campaign.id;
    lastChatCampaignIdRef.current = campaign.id;
    setChatMessages((prev) => {
      if (switchedCampaign) {
        return visible.slice(-150);
      }
      const byId = new Map<string, ChatMessageEntry>();
      visible.forEach((m) => byId.set(m.id, m));
      prev.filter(canSeeMsg).forEach((m) => {
        if (!byId.has(m.id)) byId.set(m.id, m);
      });
      return Array.from(byId.values()).slice(-150);
    });
  }, [campaign.chatLog, campaign.id, myCharacter?.name, myPlayerId, myPlayerName, role]);

  const getTokenSaveBonus = useCallback(
    (tok: MapToken, saveSkillId: string): number => {
      const camp = campaignRef.current;
      if (tok.type === 'character' && tok.referenceId) {
        const ch = camp.characters.find((c) => c.id === tok.referenceId);
        if (ch) {
          const st = computeCharacterStats(ch, camp);
          if (st.skills[saveSkillId]) return st.skills[saveSkillId].total;
          if (saveSkillId === 'fortitude' || saveSkillId === 'con') return st.attributes['con']?.mod ?? 0;
          if (saveSkillId === 'reflexos' || saveSkillId === 'des') return st.attributes['des']?.mod ?? 0;
          if (saveSkillId === 'vontade' || saveSkillId === 'sab') return st.attributes['sab']?.mod ?? 0;
          if (saveSkillId === 'salv-forca' || saveSkillId === 'for') return st.attributes['for']?.mod ?? 0;
          if (saveSkillId === 'salv-inteligencia' || saveSkillId === 'int') return st.attributes['int']?.mod ?? 0;
          if (saveSkillId === 'salv-carisma' || saveSkillId === 'car') return st.attributes['car']?.mod ?? 0;
          return 0;
        }
      }
      if (tok.type === 'monster' && tok.referenceId) {
        const mon = camp.compendium.monsters.find((m) => m.id === tok.referenceId);
        if (mon) {
          if (saveSkillId === 'fortitude' || saveSkillId === 'con') return mon.saves.fort;
          if (saveSkillId === 'reflexos' || saveSkillId === 'des') return mon.saves.ref;
          if (saveSkillId === 'vontade' || saveSkillId === 'sab') return mon.saves.von;
          if (saveSkillId === 'salv-forca' || saveSkillId === 'for')
            return mon.saves.for ?? Math.floor(((mon.attributes['for'] ?? 10) - 10) / 2);
          if (saveSkillId === 'salv-inteligencia' || saveSkillId === 'int')
            return mon.saves.int ?? Math.floor(((mon.attributes['int'] ?? 10) - 10) / 2);
          if (saveSkillId === 'salv-carisma' || saveSkillId === 'car')
            return mon.saves.car ?? Math.floor(((mon.attributes['car'] ?? 10) - 10) / 2);
        }
      }
      if (tok.type === 'npc' && tok.referenceId) {
        const npc = camp.npcs.find((n) => n.id === tok.referenceId);
        if (npc) {
          if (saveSkillId === 'fortitude' || saveSkillId === 'con')
            return npc.saves?.fort ?? Math.floor(((npc.attributes?.['con'] ?? 10) - 10) / 2);
          if (saveSkillId === 'reflexos' || saveSkillId === 'des')
            return npc.saves?.ref ?? Math.floor(((npc.attributes?.['des'] ?? 10) - 10) / 2);
          if (saveSkillId === 'vontade' || saveSkillId === 'sab')
            return npc.saves?.von ?? Math.floor(((npc.attributes?.['sab'] ?? 10) - 10) / 2);
          if (saveSkillId === 'salv-forca' || saveSkillId === 'for')
            return npc.saves?.for ?? Math.floor(((npc.attributes?.['for'] ?? 10) - 10) / 2);
          if (saveSkillId === 'salv-inteligencia' || saveSkillId === 'int')
            return npc.saves?.int ?? Math.floor(((npc.attributes?.['int'] ?? 10) - 10) / 2);
          if (saveSkillId === 'salv-carisma' || saveSkillId === 'car')
            return npc.saves?.car ?? Math.floor(((npc.attributes?.['car'] ?? 10) - 10) / 2);
        }
      }
      return 0;
    },
    []
  );

  const showConcentrationResult = useCallback((characterId: string, kind: 'broken' | 'held', tokenId?: string) => {
    const camp = campaignRef.current;
    const hero = camp.characters.find(c => c.id === characterId);
    if (!hero?.concentratingSpell) return;
    for (const map of camp.maps) {
      const caster = map.tokens.find(t => t.type === 'character' && t.referenceId === characterId && (!tokenId || t.id === tokenId));
      if (!caster) continue;
      const ids = new Set(hero.activeTrackedEffects?.filter(e => e.isConcentration).flatMap(e => e.targetTokenIds));
      emitSceneEffect({ kind, id: crypto.randomUUID?.() || Math.random().toString(36), mapId: map.id,
        origin: tokenCenter(caster), color: hero.playerColor || '#e8c266',
        targets: map.tokens.filter(t => ids.has(t.id) && t.id !== caster.id).map(tokenCenter) });
    }
  }, [emitSceneEffect]);

  const setCharacterConcentration = useCallback(
    (characterId: string, spellName: string | null, broken = false, source?:TacticalSavePrompt, abandoned=false) => {
      if (broken) showConcentrationResult(characterId, 'broken');
      const currChar = campaignRef.current.characters.find((c) => c.id === characterId);
      const prevSpell = currChar?.concentratingSpell || null;
      const concEffectsToClear =
        spellName === null
          ? (currChar?.activeTrackedEffects || []).filter((e) => e.isConcentration)
          : [];

      updateCampaign((prev) => {
        const base =
          concEffectsToClear.length > 0
            ? removeTrackedEffectsFromState(prev, characterId, concEffectsToClear)
            : prev;
        return {
          ...base,
          characters: base.characters.map((c) =>
            c.id === characterId ? { ...c, concentratingSpell: spellName } : c
          ),
          combat: {
            ...base.combat,
            combatants: base.combat.combatants.map((cb) =>
              cb.referenceId === characterId ? { ...cb, concentratingSpell: spellName } : cb
            ),
          },
        };
      });

      if (spellName === null && prevSpell && currChar) {
        const affectedNames = concEffectsToClear.flatMap((e) => e.targetNames).filter(Boolean);
        const sourceToken=source?.targets.find(t=>t.characterId===characterId);
        const loss=abandoned?'abandonou o teste de concentração em ':broken?'perdeu a concentração em ':'encerrou concentração em ';
        pushCombatLog({
          eventId:source?.parentEventId,
          eventTargetId:source?.parentEventId?sourceToken?.tokenId:undefined,
          category: 'condition',
          actorName: currChar.name,
          actorKind: 'hero',
          actorColor: currChar.playerColor || currChar.tokenColor,
          summary: loss+prevSpell+(affectedNames.length?' — efeito removido de '+affectedNames.join(', '):''),
        });
      }
    },
    [pushCombatLog, updateCampaign]
  );

  const startTacticalSavePrompt = useCallback(
    (params: {
      kind: TacticalSavePrompt['kind'];
      strikeScene?: TacticalSavePrompt['strikeScene'];
      focusCheck?: TacticalSavePrompt['focusCheck'];
      parentEventId?: string;
      title: string;
      subtitle?: string;
      saveSkillId: string;
      saveLabel: string;
      dc: number;
      damageFormula?: string;
      damageType?: string;
      halfOnSuccess?: boolean;
      applyConditionId?: string;
      removeConditionOnPassId?: string;
      conditionDurationRounds?: number;
      casterCharacterId?: string;
      casterName?: string;
      requiresConcentration?: boolean;
      singleTargetOnly?: boolean;
      tokens: MapToken[];
    }) => {
      if (params.tokens.length === 0) return;
      const rawDamage =
        params.damageFormula && params.damageFormula.trim()
          ? Math.max(1, evaluateFormula(params.damageFormula).total)
          : 0;

      const autoApplyTargets: Array<{ tokenId: string; dmg: number; applyCond: boolean }> = [];
      const failedAutoTokens: MapToken[] = [];
      const passedRemoveCondTokens: MapToken[] = [];
      const shouldAutoApplyKind = params.kind === 'aoe' || params.kind === 'trap';

      const entries: TacticalSaveTargetEntry[] = params.tokens.map((tok) => {
        const isMonsterOrNpc = tok.type !== 'character';
        if (isMonsterOrNpc) {
          const bonus = getTokenSaveBonus(tok, params.saveSkillId);
          const d20 = Math.floor(Math.random() * 20) + 1;
          const total = d20 + bonus;
          const passed = d20 === 20 || (d20 !== 1 && total >= params.dc);
          const dmg =
            rawDamage > 0
              ? passed
                ? params.halfOnSuccess
                  ? Math.floor(rawDamage / 2)
                  : 0
                : rawDamage
              : 0;
          const applyCond = Boolean(!passed && params.applyConditionId);
          if (passed && params.removeConditionOnPassId) {
            passedRemoveCondTokens.push(tok);
          }
          const willAutoApply = shouldAutoApplyKind && (dmg > 0 || applyCond);
          if (willAutoApply) {
            autoApplyTargets.push({ tokenId: tok.id, dmg, applyCond });
          }
          if (applyCond) {
            failedAutoTokens.push(tok);
          }
          return {
            tokenId: tok.id,
            characterId: tok.type === 'character' ? tok.referenceId : undefined,
            name: tok.name,
            type: tok.type,
            color: tok.color,
            imageUrl: tok.imageUrl,
            status: passed ? 'passed' : 'failed',
            d20,
            bonus,
            total,
            damageToApply: dmg,
            hpBeforeSave: tok.hp,
            ...legendarySaveSnapshot(campaignRef.current, tok, params.damageType),
            applied: willAutoApply || (!dmg && !applyCond),
          };
        }

        // Hybrid Mode: Player characters stay pending so the player clicks & rolls their own d20!
        return {
          tokenId: tok.id,
          characterId: tok.referenceId,
          name: tok.name,
          type: tok.type,
          color: tok.color,
          imageUrl: tok.imageUrl,
          status: 'pending',
          damageToApply: rawDamage,
          hpBeforeSave: tok.hp,
            ...legendarySaveSnapshot(campaignRef.current, tok, params.damageType),
          applied: false,
        };
      });

      const prompt: TacticalSavePrompt = {
        id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: params.kind,
        parentEventId: params.parentEventId,
        focusCheck: params.focusCheck,
        title: params.title,
        subtitle: params.subtitle,
        saveSkillId: params.saveSkillId,
        saveLabel: params.saveLabel,
        dc: params.dc,
        damageFormula: params.damageFormula,
        damageType: params.damageType,
        halfOnSuccess: params.halfOnSuccess,
        rolledRawDamage: rawDamage,
        strikeScene: params.strikeScene,
        applyConditionId: params.applyConditionId,
        removeConditionOnPassId: params.removeConditionOnPassId,
        conditionDurationRounds: params.conditionDurationRounds,
        casterCharacterId: params.casterCharacterId,
        casterName: params.casterName,
        requiresConcentration: params.requiresConcentration,
        singleTargetOnly: params.singleTargetOnly,
        targets: entries,
      };
      emitSavePromptState(prompt);
      soundEngine.playSfxPreset(params.kind === 'trap' ? 'sword' : 'dice');

      if (
        failedAutoTokens.length > 0 &&
        params.casterCharacterId &&
        params.applyConditionId &&
        (params.requiresConcentration || params.singleTargetOnly)
      ) {
        updateCampaign((prev) => ({
          ...prev,
          characters: prev.characters.map((c) => {
            if (c.id !== params.casterCharacterId) return c;
            return upsertTrackedEffectOnCharacter(c, {
              abilityKey: normalizeAbilityKey(params.title),
              abilityName: params.title,
              conditionId: params.applyConditionId,
              targetTokenIds: failedAutoTokens.map((t) => t.id),
              targetCharacterIds: failedAutoTokens
                .filter((t) => t.type === 'character' && t.referenceId)
                .map((t) => t.referenceId!),
              targetNames: failedAutoTokens.map((t) => t.name),
              isConcentration: params.requiresConcentration,
              singleTargetOnly: params.singleTargetOnly,
            });
          }),
        }));
      }

      if (passedRemoveCondTokens.length > 0 && params.removeConditionOnPassId) {
        const condToRemove = params.removeConditionOnPassId;
        const tokIds = new Set(passedRemoveCondTokens.map((t) => t.id));
        updateCampaign((prev) => ({
          ...prev,
          maps: prev.maps.map((m) =>
            !m.tokens.some((t) => tokIds.has(t.id))
              ? m
              : {
                  ...m,
                  tokens: m.tokens.map((t) =>
                    tokIds.has(t.id)
                      ? {
                          ...t,
                          activeConditionIds: (t.activeConditionIds || []).filter(
                            (cid) => cid !== condToRemove
                          ),
                        }
                      : t
                  ),
                }
          ),
          combat: prev.combat.active
            ? {
                ...prev.combat,
                combatants: prev.combat.combatants.map((cb) =>
                  cb.tokenId && tokIds.has(cb.tokenId)
                    ? {
                        ...cb,
                        effects: cb.effects.filter((ef) => ef.conditionId !== condToRemove),
                      }
                    : cb
                ),
              }
            : prev.combat,
        }));
      }

      if (autoApplyTargets.length > 0) {
        if (params.casterName) {
          const totalAutoDmg = autoApplyTargets.reduce((sum, x) => sum + x.dmg, 0);
          if (totalAutoDmg > 0) {
            recordCombatStat(params.casterName, '#e0b84c', { damage: totalAutoDmg });
          }
        }
        autoApplyTargets.forEach(({ tokenId, dmg, applyCond }) => {
          applyDamage(
            tokenId,
            dmg,
            false,
            undefined,
            params.damageType,
            applyCond ? params.applyConditionId : undefined,
            params.conditionDurationRounds, false, {eventId: prompt.id, duelImpactId: `save:${prompt.id}:${tokenId}`}
          );
          if (dmg > 0) triggerSlashVfx(tokenId, 'hit');
        });
      }
    },
    [applyDamage, emitSavePromptState, getTokenSaveBonus, triggerSlashVfx, updateCampaign]
  );

  startTacticalSavePromptRef.current = startTacticalSavePrompt;

  const claimSaveTargets = (promptId: string, ids: string[]) => {
    const socket = socketRef.current;
    if (!socket) return Promise.resolve(ids);
    if (!socket.connected) return Promise.resolve<string[]>([]);
    return new Promise<string[]>(resolve => socket.emit('save-prompt:claim', promptId, ids, resolve));
  };
  const rollSavePromptTarget = useCallback(
    (tokenId: string) => {
      const prompt = activeSavePromptRef.current;
      if (!prompt) return;
      const camp = campaignRef.current;
      const tok = camp.maps.flatMap((m) => m.tokens).find((t) => t.id === tokenId);
      const entry = prompt.targets.find((t) => t.tokenId === tokenId);
      if (!entry || entry.status !== 'pending') return;

      const bonus = tok ? getTokenSaveBonus(tok, prompt.saveSkillId) : 0;
      const ch = entry.characterId
        ? camp.characters.find((c) => c.id === entry.characterId)
        : undefined;
      const chStats = ch ? computeCharacterStats(ch, camp) : undefined;
      const saveDiceBonuses = tacticalSaveDice(chStats, prompt.saveSkillId);
      const saveFormula = `1d20 ${bonus >= 0 ? `+ ${bonus}` : `- ${Math.abs(bonus)}`}${
        saveDiceBonuses.length > 0 ? ` + ${saveDiceBonuses.join(' + ')}` : ''
      }`;

      openManualRoll({
        title: `${prompt.title} — ${prompt.saveLabel}`,
        difficulty: prompt.dc,
        formula: saveFormula,
        displayFormula: saveFormula,
        previewDice: buildPreviewDiceForFormula(saveFormula, 'normal'),
        rollerName: entry.name,
        rollerColor: entry.color,
        diceSkin: (ch?.diceSkin || 'gold') as DiceSkin,
        allowAdvantageToggle: true,
        advantageMode: 'normal',
        onCancel:
          prompt.kind === 'concentration'
            ? () => {
                const livePrompt = activeSavePromptRef.current;
                const liveEntry = livePrompt?.targets.find((t) => t.tokenId === tokenId);
                if (!livePrompt || livePrompt.id!==prompt.id || !liveEntry || liveEntry.status !== 'pending') return;
                if (liveEntry.characterId) {
                  setCharacterConcentration(liveEntry.characterId, null, true,livePrompt,true);
                }
                const nextPrompt: TacticalSavePrompt = {
                  ...livePrompt,
                  targets: livePrompt.targets.map((t) =>
                    t.tokenId === tokenId ? { ...t, status: 'failed', applied: true } : t
                  ),
                };
                emitSavePromptState(nextPrompt);
                showTacticalAlert(
                  `⚠️ ${liveEntry.name} fechou o teste sem rolar e perdeu a Concentração!`
                );
              }
            : undefined,
        onExecute: async (chosenMode) => {
          if (!(await claimSaveTargets(prompt.id, [tokenId])).length) return;
          const livePrompt = activeSavePromptRef.current;
          if (!livePrompt || livePrompt.id !== prompt.id) return;
          const liveEntry = livePrompt.targets.find((t) => t.tokenId === tokenId);
          if (!liveEntry || liveEntry.status !== 'pending') return;

          const r1 = Math.floor(Math.random() * 20) + 1;
          const r2 = chosenMode !== 'normal' ? Math.floor(Math.random() * 20) + 1 : undefined;
          const d20 =
            r2 === undefined
              ? r1
              : chosenMode === 'advantage'
                ? Math.max(r1, r2)
                : Math.min(r1, r2);
          const rolledDice: RolledDieVisual[] =
            r2 === undefined
              ? [{ sides: 20, value: r1 }]
              : [
                  { sides: 20, value: r1, discarded: r1 !== d20 },
                  { sides: 20, value: r2, discarded: r2 !== d20 || r1 === r2 },
                ];

          const extraDice: { formula: string; value: number }[] = [];
          let extraSaveDiceTotal = 0;
          for (const db of saveDiceBonuses) {
            const extraRes = evaluateFormula(db, chStats, ch);
            extraDice.push({ formula: db, value: extraRes.total });
            extraSaveDiceTotal += extraRes.total;
            rolledDice.push(...extraRes.rolledDice);
          }

          const total = d20 + bonus + extraSaveDiceTotal;
          const passed = d20 === 20 || (d20 !== 1 && total >= livePrompt.dc);
          if (passed && livePrompt.kind === 'concentration' && liveEntry.characterId)
            showConcentrationResult(liveEntry.characterId, 'held', tokenId);
          const rawDmg = livePrompt.rolledRawDamage || 0;
          const dmgToApply =
            rawDmg > 0
              ? passed
                ? livePrompt.halfOnSuccess
                  ? Math.floor(rawDmg / 2)
                  : 0
                : rawDmg
              : 0;
          const applyCond = Boolean(!passed && livePrompt.applyConditionId);
          // If a hero failed AND still has Heroic Inspiration points, hold off auto-applying so they can choose ★ Re-rolar or Aceitar Falha!
          const canHoldForInspiration = waitsForInspiration(passed, ch);

          const shouldAutoApply =
            !canHoldForInspiration &&
            (livePrompt.kind === 'trap' || livePrompt.kind === 'aoe') &&
            (dmgToApply > 0 || applyCond);
          if (shouldAutoApply) {
            if (livePrompt.casterName && dmgToApply > 0) {
              recordCombatStat(livePrompt.casterName, '#e0b84c', { damage: dmgToApply });
            }
            applyDamage(
              tokenId,
              dmgToApply,
              false,
              undefined,
              livePrompt.damageType,
              applyCond ? livePrompt.applyConditionId : undefined,
              livePrompt.conditionDurationRounds, false, {eventId: livePrompt.id, duelImpactId: `save:${livePrompt.id}:${tokenId}`}
            );
            if (dmgToApply > 0) triggerSlashVfx(tokenId, 'hit');
          }
          if (
            !canHoldForInspiration &&
            applyCond &&
            livePrompt.casterCharacterId &&
            (livePrompt.requiresConcentration || livePrompt.singleTargetOnly)
          ) {
            updateCampaign((prev) => ({
              ...prev,
              characters: prev.characters.map((c) => {
                if (c.id !== livePrompt.casterCharacterId) return c;
                const key = normalizeAbilityKey(livePrompt.title);
                const prevEff = (c.activeTrackedEffects || []).find((e) => e.abilityKey === key);
                const nextTokenIds = Array.from(new Set([...(prevEff?.targetTokenIds || []), tokenId]));
                const nextCharIds = Array.from(
                  new Set([
                    ...(prevEff?.targetCharacterIds || []),
                    ...(liveEntry.characterId ? [liveEntry.characterId] : []),
                  ])
                );
                const nextNames = Array.from(new Set([...(prevEff?.targetNames || []), liveEntry.name]));
                return upsertTrackedEffectOnCharacter(c, {
                  abilityKey: key,
                  abilityName: livePrompt.title,
                  conditionId: livePrompt.applyConditionId,
                  targetTokenIds: nextTokenIds,
                  targetCharacterIds: nextCharIds,
                  targetNames: nextNames,
                  isConcentration: livePrompt.requiresConcentration,
                  singleTargetOnly: livePrompt.singleTargetOnly,
                });
              }),
            }));
          }

          const updated: TacticalSavePrompt = {
            ...livePrompt,
            targets: livePrompt.targets.map((t) =>
              t.tokenId === tokenId
                ? {
                    ...t,
                    ...(tok?.isBoss ? legendarySaveSnapshot(camp, tok, livePrompt.damageType) : {}),
                    status: passed ? 'passed' : 'failed',
                    d20,
                    bonus,
                    extraDice,
                    total,
                    damageToApply: dmgToApply,
                    applied: shouldAutoApply || (!canHoldForInspiration && !dmgToApply),
                  }
                : t
            ),
          };
          emitSavePromptState(updated);

          sendRoll({
            rollerName: liveEntry.name,
            rollerRole: liveEntry.type === 'character' ? 'player' : 'gm',
            rollerColor: liveEntry.color,
            diceSkin: (ch?.diceSkin || 'gold') as DiceSkin,
            title: `${livePrompt.title} — ${livePrompt.saveLabel}`,
            saveDecision: canHoldForInspiration ? {promptId: livePrompt.id, tokenId} : undefined,
            difficulty: livePrompt.dc,
            checkPassed: passed,
            formula: saveFormula,
            individualRolls: [
              r2 !== undefined
                ? `2d20: [${r1}, ${r2}] → ${d20} ${bonus >= 0 ? `+ ${bonus}` : `- ${Math.abs(bonus)}`}`
                : `1d20: [${d20}] ${bonus >= 0 ? `+ ${bonus}` : `- ${Math.abs(bonus)}`}`,
            ],
            rolledDice,
            d20Natural: d20,
            total,
            isCrit: d20 === 20,
            isFumble: d20 === 1,
            isSecret: false,
            details:
              livePrompt.kind === 'concentration'
                ? passed
                  ? `CONCENTRAÇÃO MANTIDA! (${total} vs CD ${livePrompt.dc})`
                  : canHoldForInspiration ? 'Falha de concentração · aguardando Inspiração' : `CONCENTRAÇÃO QUEBRADA! (${total} vs CD ${livePrompt.dc})`
                : passed
                  ? `PASSOU NA SALVAGUARDA! (${total} vs CD ${livePrompt.dc})${dmgToApply > 0 ? ` • Metade: ${dmgToApply}` : ' • Sem dano'}`
                  : `FALHOU NA SALVAGUARDA! (${total} vs CD ${livePrompt.dc})${dmgToApply > 0 ? ` • Dano: ${dmgToApply}` : ''}${applyCond ? ' • Condição aplicada!' : ''}`,
          });

          if (
            !canHoldForInspiration &&
            livePrompt.kind === 'concentration' &&
            !passed &&
            liveEntry.characterId
          ) {
            setCharacterConcentration(liveEntry.characterId, null, true,livePrompt);
          }
          if (passed && livePrompt.removeConditionOnPassId) {
            const condToRemove = livePrompt.removeConditionOnPassId;
            updateCampaign((prev) => ({
              ...prev,
              characters: liveEntry.characterId
                ? prev.characters.map((c) =>
                    c.id === liveEntry.characterId
                      ? {
                          ...c,
                          activeConditionIds: c.activeConditionIds.filter(
                            (cid) => cid !== condToRemove
                          ),
                        }
                      : c
                  )
                : prev.characters,
              maps: prev.maps.map((m) =>
                !m.tokens.some((t) => t.id === tokenId)
                  ? m
                  : {
                      ...m,
                      tokens: m.tokens.map((t) =>
                        t.id === tokenId
                          ? {
                              ...t,
                              activeConditionIds: (t.activeConditionIds || []).filter(
                                (cid) => cid !== condToRemove
                              ),
                            }
                          : t
                      ),
                    }
              ),
              combat: prev.combat.active
                ? {
                    ...prev.combat,
                    combatants: prev.combat.combatants.map((cb) =>
                      cb.tokenId === tokenId ||
                      (liveEntry.characterId && cb.referenceId === liveEntry.characterId)
                        ? {
                            ...cb,
                            effects: cb.effects.filter((ef) => ef.conditionId !== condToRemove),
                          }
                        : cb
                    ),
                  }
                : prev.combat,
            }));
            showTacticalAlert(`✨ ${liveEntry.name} passou na salvaguarda e se livrou da condição!`);
          }
        },
      });
    },
    [applyDamage, emitSavePromptState, getTokenSaveBonus, openManualRoll, sendRoll, setCharacterConcentration, triggerSlashVfx, updateCampaign]
  );

  const rollAllPendingSaveTargets = useCallback(async () => {
    const original = activeSavePromptRef.current;
    if (!original) return;
    const granted = await claimSaveTargets(original.id, original.targets.filter(t => t.status === 'pending').map(t => t.tokenId));
    const prompt = activeSavePromptRef.current;
    if (!granted.length || !prompt || prompt.id !== original.id) return;
    const camp = campaignRef.current;
    const allTokensById = new Map(camp.maps.flatMap((m) => m.tokens).map((x) => [x.id, x]));
    const rawDmg = prompt.rolledRawDamage || 0;
    const brokenConcCharIds: string[] = [];
    const passedRemoveCondEntries: TacticalSaveTargetEntry[] = [];
    const failedTrackedEntries: TacticalSaveTargetEntry[] = [];

    const nextTargets = prompt.targets.map((t) => {
      if (t.status !== 'pending' || !granted.includes(t.tokenId)) return t;
      const tok = allTokensById.get(t.tokenId);
      const bonus = tok ? getTokenSaveBonus(tok, prompt.saveSkillId) : 0;
      const targetChar = t.characterId
        ? camp.characters.find((c) => c.id === t.characterId)
        : undefined;
      const targetCharStats = targetChar ? computeCharacterStats(targetChar, camp) : undefined;
      const extraDice = tacticalSaveDice(targetCharStats, prompt.saveSkillId).map(formula => ({
        formula, value: evaluateFormula(formula, targetCharStats, targetChar).total,
      }));
      const extraSaveDiceTotal = extraDice.reduce((sum, die) => sum + die.value, 0);
      const d20 = Math.floor(Math.random() * 20) + 1;
      const total = d20 + bonus + extraSaveDiceTotal;
      const passed = d20 === 20 || (d20 !== 1 && total >= prompt.dc);
      const dmgToApply =
        rawDmg > 0
          ? passed
            ? prompt.halfOnSuccess
              ? Math.floor(rawDmg / 2)
              : 0
            : rawDmg
          : 0;
      const held = waitsForInspiration(passed, targetChar);
      if (prompt.kind === 'concentration' && passed && t.characterId) showConcentrationResult(t.characterId, 'held', t.tokenId);
      if (!held && prompt.kind === 'concentration' && !passed && t.characterId) {
        brokenConcCharIds.push(t.characterId);
      }
      if (passed && prompt.removeConditionOnPassId) {
        passedRemoveCondEntries.push(t);
      }
      const applyCond = Boolean(!passed && prompt.applyConditionId);
      if (!held && applyCond) {
        failedTrackedEntries.push(t);
      }
      const shouldAutoApply =
        !held && (prompt.kind === 'trap' || prompt.kind === 'aoe') && (dmgToApply > 0 || applyCond);
      if (shouldAutoApply) {
        applyDamage(
          t.tokenId,
          dmgToApply,
          false,
          undefined,
          prompt.damageType,
          applyCond ? prompt.applyConditionId : undefined,
          prompt.conditionDurationRounds, false, {eventId: prompt.id, duelImpactId: `save:${prompt.id}:${t.tokenId}`}
        );
        if (dmgToApply > 0) triggerSlashVfx(t.tokenId, 'hit');
      }
      return {
        ...t,
        ...(tok?.isBoss ? legendarySaveSnapshot(camp, tok, prompt.damageType) : {}),
        status: (passed ? 'passed' : 'failed') as 'passed' | 'failed',
        extraDice,
        d20,
        bonus,
        total,
        damageToApply: dmgToApply,
        applied: !held && (shouldAutoApply || (!dmgToApply && !applyCond)),
      };
    });

    if (passedRemoveCondEntries.length > 0 && prompt.removeConditionOnPassId) {
      const condToRemove = prompt.removeConditionOnPassId;
      const tokIds = new Set(passedRemoveCondEntries.map((e) => e.tokenId));
      const charIds = new Set(
        passedRemoveCondEntries.map((e) => e.characterId).filter((id): id is string => Boolean(id))
      );
      updateCampaign((prev) => ({
        ...prev,
        characters: prev.characters.map((c) =>
          charIds.has(c.id)
            ? { ...c, activeConditionIds: c.activeConditionIds.filter((cid) => cid !== condToRemove) }
            : c
        ),
        maps: prev.maps.map((m) =>
          !m.tokens.some((t) => tokIds.has(t.id))
            ? m
            : {
                ...m,
                tokens: m.tokens.map((t) =>
                  tokIds.has(t.id)
                    ? {
                        ...t,
                        activeConditionIds: (t.activeConditionIds || []).filter(
                          (cid) => cid !== condToRemove
                        ),
                      }
                    : t
                ),
              }
        ),
        combat: prev.combat.active
          ? {
              ...prev.combat,
              combatants: prev.combat.combatants.map((cb) =>
                (cb.tokenId && tokIds.has(cb.tokenId)) ||
                (cb.type === 'character' && cb.referenceId && charIds.has(cb.referenceId))
                  ? { ...cb, effects: cb.effects.filter((ef) => ef.conditionId !== condToRemove) }
                  : cb
              ),
            }
          : prev.combat,
      }));
    }

    if (
      failedTrackedEntries.length > 0 &&
      prompt.casterCharacterId &&
      prompt.applyConditionId &&
      (prompt.requiresConcentration || prompt.singleTargetOnly)
    ) {
      updateCampaign((prev) => ({
        ...prev,
        characters: prev.characters.map((c) => {
          if (c.id !== prompt.casterCharacterId) return c;
          const key = normalizeAbilityKey(prompt.title);
          const prevEff = (c.activeTrackedEffects || []).find((e) => e.abilityKey === key);
          return upsertTrackedEffectOnCharacter(c, {
            abilityKey: key,
            abilityName: prompt.title,
            conditionId: prompt.applyConditionId,
            targetTokenIds: Array.from(
              new Set([...(prevEff?.targetTokenIds || []), ...failedTrackedEntries.map((e) => e.tokenId)])
            ),
            targetCharacterIds: Array.from(
              new Set([
                ...(prevEff?.targetCharacterIds || []),
                ...failedTrackedEntries
                  .map((e) => e.characterId)
                  .filter((id): id is string => Boolean(id)),
              ])
            ),
            targetNames: Array.from(
              new Set([...(prevEff?.targetNames || []), ...failedTrackedEntries.map((e) => e.name)])
            ),
            isConcentration: prompt.requiresConcentration,
            singleTargetOnly: prompt.singleTargetOnly,
          });
        }),
      }));
    }

    emitSavePromptState({ ...prompt, targets: nextTargets });
    soundEngine.playSfxPreset('dice');
    brokenConcCharIds.forEach((cid) => setCharacterConcentration(cid, null, true,prompt));
  }, [applyDamage, emitSavePromptState, getTokenSaveBonus, setCharacterConcentration, triggerSlashVfx, updateCampaign]);

  const acceptFailedSaveTarget = useCallback(
    (tokenId: string) => {
      const prompt = activeSavePromptRef.current;
      if (!prompt) return;
      const entry = prompt.targets.find((t) => t.tokenId === tokenId);
      if (!entry || entry.status !== 'failed' || entry.applied) return;

      const applyCond = Boolean(prompt.applyConditionId);
      if (prompt.kind === 'concentration' && entry.characterId) {
        setCharacterConcentration(entry.characterId, null, true,prompt);
      } else if (entry.damageToApply > 0 || applyCond) {
        if (prompt.casterName && entry.damageToApply > 0) {
          recordCombatStat(prompt.casterName, '#e0b84c', { damage: entry.damageToApply });
        }
        applyDamage(
          tokenId,
          entry.damageToApply,
          false,
          undefined,
          prompt.damageType,
          applyCond ? prompt.applyConditionId : undefined,
          prompt.conditionDurationRounds, false, {eventId: prompt.id, duelImpactId: `save:${prompt.id}:${tokenId}`}
        );
        if (entry.damageToApply > 0) triggerSlashVfx(tokenId, 'hit');
        if (
          applyCond &&
          prompt.casterCharacterId &&
          (prompt.requiresConcentration || prompt.singleTargetOnly)
        ) {
          updateCampaign((prev) => ({
            ...prev,
            characters: prev.characters.map((c) => {
              if (c.id !== prompt.casterCharacterId) return c;
              const key = normalizeAbilityKey(prompt.title);
              const prevEff = (c.activeTrackedEffects || []).find((e) => e.abilityKey === key);
              return upsertTrackedEffectOnCharacter(c, {
                abilityKey: key,
                abilityName: prompt.title,
                conditionId: prompt.applyConditionId,
                targetTokenIds: Array.from(new Set([...(prevEff?.targetTokenIds || []), tokenId])),
                targetCharacterIds: Array.from(
                  new Set([
                    ...(prevEff?.targetCharacterIds || []),
                    ...(entry.characterId ? [entry.characterId] : []),
                  ])
                ),
                targetNames: Array.from(new Set([...(prevEff?.targetNames || []), entry.name])),
                isConcentration: prompt.requiresConcentration,
                singleTargetOnly: prompt.singleTargetOnly,
              });
            }),
          }));
        }
      }

      emitSavePromptState({
        ...prompt,
        targets: prompt.targets.map((t) =>
          t.tokenId === tokenId ? { ...t, applied: true } : t
        ),
      });
    },
    [applyDamage, emitSavePromptState, setCharacterConcentration, triggerSlashVfx, updateCampaign]
  );

  const applySavePromptDamages = useCallback(() => {
    const prompt = activeSavePromptRef.current;
    if (!prompt) return;
    const failedTracked: TacticalSaveTargetEntry[] = [];
    const nextTargets = prompt.targets.map((t) => {
      if (t.status === 'pending' || t.applied || waitsForInspiration(t.status === 'passed',
        campaignRef.current.characters.find(c => c.id === t.characterId))) return t;
      const applyCond = Boolean(t.status === 'failed' && prompt.applyConditionId);
      if (prompt.kind === 'concentration' && t.status === 'failed' && t.characterId) {
        setCharacterConcentration(t.characterId, null, true,prompt);
      } else if (t.damageToApply > 0 || applyCond) {
        applyDamage(
          t.tokenId,
          t.damageToApply,
          false,
          undefined,
          prompt.damageType,
          applyCond ? prompt.applyConditionId : undefined,
          prompt.conditionDurationRounds, false, {eventId: prompt.id, duelImpactId: `save:${prompt.id}:${t.tokenId}`}
        );
        if (t.damageToApply > 0) triggerSlashVfx(t.tokenId, 'hit');
        if (applyCond) failedTracked.push(t);
      }
      return { ...t, applied: true };
    });
    if (
      failedTracked.length > 0 &&
      prompt.casterCharacterId &&
      prompt.applyConditionId &&
      (prompt.requiresConcentration || prompt.singleTargetOnly)
    ) {
      updateCampaign((prev) => ({
        ...prev,
        characters: prev.characters.map((c) => {
          if (c.id !== prompt.casterCharacterId) return c;
          const key = normalizeAbilityKey(prompt.title);
          const prevEff = (c.activeTrackedEffects || []).find((e) => e.abilityKey === key);
          return upsertTrackedEffectOnCharacter(c, {
            abilityKey: key,
            abilityName: prompt.title,
            conditionId: prompt.applyConditionId,
            targetTokenIds: Array.from(
              new Set([...(prevEff?.targetTokenIds || []), ...failedTracked.map((e) => e.tokenId)])
            ),
            targetCharacterIds: Array.from(
              new Set([
                ...(prevEff?.targetCharacterIds || []),
                ...failedTracked
                  .map((e) => e.characterId)
                  .filter((id): id is string => Boolean(id)),
              ])
            ),
            targetNames: Array.from(
              new Set([...(prevEff?.targetNames || []), ...failedTracked.map((e) => e.name)])
            ),
            isConcentration: prompt.requiresConcentration,
            singleTargetOnly: prompt.singleTargetOnly,
          });
        }),
      }));
    }
    emitSavePromptState({ ...prompt, targets: nextTargets });
    soundEngine.playSfxPreset('fireball');

    const queuedAuto = pendingAutoCombatOnSaveRef.current;
    if (queuedAuto && prompt.kind === 'aoe') {
      pendingAutoCombatOnSaveRef.current = null;
      if (!campaignRef.current.combat.active) {
        window.setTimeout(() => {
          startCombatFromMapRef.current?.({
            openingAttacker: {
              tokenId: queuedAuto.tokenId,
              characterId: queuedAuto.characterId,
              actionCost: queuedAuto.actionCost,
            },
            reason: queuedAuto.reason,
          });
        }, 420);
      }
    }
  }, [applyDamage, emitSavePromptState, setCharacterConcentration, triggerSlashVfx, updateCampaign]);

  const triggerSecretPassage = useCallback((markerId: string, token?: MapToken) => {
    const camp = campaignRef.current;
    // Search ALL maps (not just global activeMapId) so split-party players still trigger passages after another hero crossed!
    const sourceMap =
      camp.maps.find((m) => (m.gmMarkers || []).some((gm) => gm.id === markerId && gm.kind === 'secret')) ||
      camp.maps.find((m) => m.id === camp.activeMapId) ||
      camp.maps[0];
    const marker = sourceMap?.gmMarkers?.find((gm) => gm.id === markerId);
    if (!sourceMap || !marker || marker.kind !== 'secret') return;
    const targetMap = marker.targetMapId
      ? camp.maps.find((m) => m.id === marker.targetMapId)
      : undefined;
    const targetMarker =
      targetMap && marker.targetMarkerId
        ? (targetMap.gmMarkers || []).find((gm) => gm.id === marker.targetMarkerId)
        : undefined;

    const myChar =
      roleRef.current === 'player'
        ? camp.characters.find((c) => c.ownerPlayerId === myPlayerId || c.id === activeCharRef.current)
        : undefined;
    const isSpottedByMe = Boolean(myChar && marker.visibleToCharacterIds?.includes(myChar.id));

    const alertPayload: SecretPassageAlert = {
      id: `passage-${Date.now()}`,
      markerId: marker.id,
      markerTitle: marker.title,
      markerDescription: marker.description,
      sourceMapId: sourceMap.id,
      targetMapId: targetMap?.id,
      targetMapName: targetMap?.name,
      targetMarkerId: targetMarker?.id,
      targetMarkerTitle: targetMarker?.title,
      tokenId: token?.id,
      tokenName: token?.name,
      revealed: marker.revealed,
      visibleToCharacterIds: marker.visibleToCharacterIds,
    };

    if (roleRef.current === 'gm' || marker.revealed || isSpottedByMe) {
      setActiveSecretPassage(alertPayload);
      soundEngine.playSfxPreset('magic');
    }
    if (roleRef.current !== 'gm' && socketRef.current?.connected) {
      socketRef.current.emit('passage:triggered', alertPayload);
    }
  }, [myPlayerId]);

  const dismissSecretPassage = useCallback(() => {
    setActiveSecretPassage(null);
  }, []);

  const moveTokensToMap = useCallback(
    (
      sourceMapId: string,
      targetMapId: string,
      tokenIds: string[] | 'all-heroes',
      targetMarkerId?: string
    ) => {
      if (sourceMapId === targetMapId) return;
      let transferBlocked = false;
      updateCampaign((prev) => {
        const srcMap = prev.maps.find((m) => m.id === sourceMapId);
        const dstMap = prev.maps.find((m) => m.id === targetMapId);
        if (!srcMap || !dstMap) return prev;

        const isMovingWholeParty = tokenIds === 'all-heroes';
        const movingTokens = isMovingWholeParty
          ? srcMap.tokens.filter((t) => t.type === 'character')
          : srcMap.tokens.filter((t) => tokenIds.includes(t.id));
        if (movingTokens.length === 0) {
          return isMovingWholeParty ? { ...prev, activeMapId: targetMapId } : prev;
        }

        const dstAnchor = targetMarkerId
          ? (dstMap.gmMarkers || []).find((gm) => gm.id === targetMarkerId)
          : undefined;
        const movingIds = new Set(movingTokens.map((t) => t.id));
        const movingCharRefIds = new Set(
          movingTokens
            .filter((t) => t.type === 'character' && t.referenceId)
            .map((t) => t.referenceId!)
        );

        const arrival = prepareMapArrival(dstMap, movingTokens, prev, dstAnchor);
        if (!arrival) {
          transferBlocked = true;
          return prev;
        }

        // Individual hero crossing: keep global activeMapId untouched for GM & other players,
        // and auto-enable 'token-map' view mode so the crossing player's camera follows their token to the destination!
        const movedAnyHeroIndividually =
          !isMovingWholeParty && movingTokens.some((t) => t.type === 'character');

        return {
          ...prev,
          activeMapId: isMovingWholeParty ? targetMapId : prev.activeMapId,
          characters: prev.characters.map(c => movingCharRefIds.has(c.id) ? { ...c, tokenMapId: targetMapId } : c),
          settings: isMovingWholeParty
            ? { ...prev.settings, playerVisibleMapId: targetMapId }
            : movedAnyHeroIndividually
              ? { ...prev.settings, mapViewMode: 'token-map' }
              : prev.settings,
          maps: prev.maps.map((m) => {
            if (m.id === sourceMapId) {
              return {
                ...m,
                tokens: m.tokens.filter(
                  (t) =>
                    !movingIds.has(t.id) &&
                    !(t.type === 'character' && t.referenceId && movingCharRefIds.has(t.referenceId))
                ),
              };
            }
            if (m.id === targetMapId) {
              return { ...m, ...arrival };
            }
            return m;
          }),
        };
      });
      if (transferBlocked) {
        showTacticalAlert('Não há espaço no mapa de destino para esta transferência.');
        return;
      }
      setActiveSecretPassage(null);
    },
    [updateCampaign, showTacticalAlert]
  );

  const dismissSavePrompt = useCallback(() => {
    const livePrompt = activeSavePromptRef.current;
    let updatedPrompt: TacticalSavePrompt | null = null;
    if (livePrompt) {
      const isOwnedByMe = (t: TacticalSaveTargetEntry) =>
        roleRef.current === 'gm' ||
        (t.characterId &&
          (campaignRef.current.characters.some(
            (c) => c.id === t.characterId && c.ownerPlayerId === myPlayerId
          ) ||
            t.characterId === activeCharRef.current));

      if (livePrompt.targets.some(t => t.status === 'failed' && !t.applied &&
          waitsForInspiration(false, campaignRef.current.characters.find(c => c.id === t.characterId)))) {
        showTacticalAlert('Aguardando a escolha de Inspiração: re-rolar ou aceitar a falha.');
        return;
      }
      if (livePrompt.kind === 'concentration') {
        const pendingTargets = livePrompt.targets.filter(
          (t) => t.status === 'pending' && t.characterId && isOwnedByMe(t)
        );
        if (pendingTargets.length > 0) {
          const failedIds = new Set(pendingTargets.map((t) => t.tokenId));
          pendingTargets.forEach((t) => {
            if (t.characterId) {
              setCharacterConcentration(t.characterId, null, true,livePrompt,true);
            }
          });
          showTacticalAlert(
            `⚠️ ${pendingTargets.map((t) => t.name).join(', ')} fechou o teste sem rolar e perdeu a Concentração!`
          );
          updatedPrompt = {
            ...livePrompt,
            targets: livePrompt.targets.map((t) =>
              failedIds.has(t.tokenId) ? { ...t, status: 'failed', applied: true } : t
            ),
          };
        }
      } else if (livePrompt.kind === 'aoe' || livePrompt.kind === 'trap') {
        // Anti-exploit: if closing while an AoE/Trap failed save is still unapplied (held for Inspiration), auto-apply its damage/condition now!
        const unappliedOwned = livePrompt.targets.filter(
          (t) => t.status === 'failed' && !t.applied && isOwnedByMe(t)
        );
        if (unappliedOwned.length > 0) {
          const appliedIds = new Set(unappliedOwned.map((t) => t.tokenId));
          unappliedOwned.forEach((t) => {
            const applyCond = Boolean(livePrompt.applyConditionId);
            if (t.damageToApply > 0 || applyCond) {
              applyDamage(
                t.tokenId,
                t.damageToApply,
                false,
                undefined,
                livePrompt.damageType,
                applyCond ? livePrompt.applyConditionId : undefined,
                livePrompt.conditionDurationRounds, false, {eventId: livePrompt.id, duelImpactId: `save:${livePrompt.id}:${t.tokenId}`}
              );
              if (t.damageToApply > 0) triggerSlashVfx(t.tokenId, 'hit');
            }
          });
          updatedPrompt = {
            ...livePrompt,
            targets: livePrompt.targets.map((t) =>
              appliedIds.has(t.tokenId) ? { ...t, applied: true } : t
            ),
          };
        }
        // Block non-GM players from dismissing while they STILL have a pending unrolled AoE/Trap save!
        if (
          roleRef.current !== 'gm' &&
          livePrompt.targets.some((t) => t.status === 'pending' && isOwnedByMe(t))
        ) {
          showTacticalAlert('Role sua Salvaguarda antes de fechar este painel!');
          return;
        }
      }
    }
    if (roleRef.current === 'gm') {
      if (updatedPrompt) emitSavePromptState(updatedPrompt);
      if (activeSavePromptRef.current?.id === livePrompt?.id) emitSavePromptState(null);
    } else if (
      updatedPrompt &&
      updatedPrompt.targets.every((t) => t.status !== 'pending' && t.applied)
    ) {
      emitSavePromptState(updatedPrompt);
      if (activeSavePromptRef.current?.id === livePrompt?.id) emitSavePromptState(null);
    } else {
      if (updatedPrompt) {
        emitSavePromptState(updatedPrompt);
      }
      // Players closing a shared multi-target save prompt only dismiss it locally without wiping GM/other players
      activeSavePromptRef.current = null;
      setActiveSavePrompt(null);
    }
    const queuedAuto = pendingAutoCombatOnSaveRef.current;
    if (queuedAuto && livePrompt?.kind === 'aoe') {
      pendingAutoCombatOnSaveRef.current = null;
      if (!campaignRef.current.combat.active) {
        window.setTimeout(() => {
          startCombatFromMapRef.current?.({
            openingAttacker: {
              tokenId: queuedAuto.tokenId,
              characterId: queuedAuto.characterId,
              actionCost: queuedAuto.actionCost,
            },
            reason: queuedAuto.reason,
          });
        }, 280);
      }
    }
  }, [applyDamage, emitSavePromptState, myPlayerId, pushCombatLog, setCharacterConcentration, showTacticalAlert, triggerSlashVfx]);

  const triggerTrapOnToken = useCallback(
    (markerId: string, token: MapToken) => {
      const camp = campaignRef.current;
      const activeMap =
        camp.maps.find((m) => (m.gmMarkers || []).some((gm) => gm.id === markerId)) ||
        camp.maps.find((m) => m.id === camp.activeMapId) ||
        camp.maps[0];
      const marker = activeMap?.gmMarkers?.find((gm) => gm.id === markerId);
      if (!marker || marker.kind !== 'trap' || marker.trapTriggered) return;

      // Reveal & mark triggered so it does not double-fire
      updateCampaign((prev) => ({
        ...prev,
        maps: prev.maps.map((m) =>
          m.id === activeMap.id
            ? {
                ...m,
                gmMarkers: (m.gmMarkers || []).map((gm) =>
                  gm.id === markerId ? { ...gm, revealed: true, trapTriggered: true } : gm
                ),
              }
            : m
        ),
      }));

      const saveSkillId = marker.trapSaveSkillId || 'reflexos';
      const skill = camp.compendium.skills.find(s => s.id === saveSkillId);
      const saveLabel = skill ? skill.name + ' (' + skill.defaultAttributeId.toUpperCase() + ')' : saveSkillId;

      startTacticalSavePrompt({
        kind: 'trap',
        title: `Armadilha: ${marker.title}`,
        subtitle: marker.description || `${token.name} acionou uma armadilha oculta!`,
        saveSkillId,
        saveLabel,
        dc: marker.trapDc || 13,
        damageFormula: marker.trapDamageFormula || '2d6',
        damageType: marker.trapDamageType || 'Perfuração',
        halfOnSuccess: true,
        tokens: [token],
      });
    },
    [startTacticalSavePrompt, updateCampaign]
  );

  const triggerAoESavePrompt = useCallback(
    (
      templateId: string,
      params: {
        title: string;
        saveSkillId: string;
        saveLabel: string;
        dc: number;
        damageFormula: string;
        damageType: string;
        halfOnSuccess: boolean;
      }
    ) => {
      const camp = campaignRef.current;
      const activeMap =
        camp.maps.find((m) => m.templates.some((t) => t.id === templateId)) ||
        camp.maps.find((m) => m.id === camp.activeMapId) ||
        camp.maps[0];
      const tmpl = activeMap?.templates.find((t) => t.id === templateId);
      if (!activeMap || !tmpl) return;
      const affected = getTokensInsideTemplate(activeMap, tmpl, camp.npcs);
      if (affected.length === 0) {
        showTacticalAlert('Nenhum token vivo encontrado dentro desta área AoE.');
        return;
      }
      startTacticalSavePrompt({
        kind: 'aoe',
        title: params.title || tmpl.label,
        subtitle: `${affected.length} ${affected.length === 1 ? 'alvo' : 'alvos'} na área de ${tmpl.label}`,
        saveSkillId: params.saveSkillId,
        saveLabel: params.saveLabel,
        dc: params.dc,
        damageFormula: params.damageFormula,
        damageType: params.damageType,
        halfOnSuccess: params.halfOnSuccess,
        tokens: affected,
      });
    },
    [showTacticalAlert, startTacticalSavePrompt]
  );

  useEffect(() => {
    startConcentrationPromptRef.current = (payload) => {
      const camp = campaignRef.current;
      const tok = camp.maps.flatMap(m => m.tokens).find(t => t.id === payload.tokenId);
      const syntheticToken: MapToken = tok || {
        id: payload.tokenId,
        referenceId: payload.characterId,
        name: payload.name,
        type: payload.characterId ? 'character' : 'monster',
        x: 0,
        y: 0,
        size: 1,
        hp: 1,
        maxHp: 1,
        defense: 10,
        activeConditionIds: [],
        isHidden: false,
        color: '#a855f7',
      };
      startTacticalSavePrompt({
        kind: 'concentration',
        parentEventId: payload.eventId,
        focusCheck: payload.focusCheck,
        title: `Concentração: ${payload.spellName}`,
        subtitle: `${payload.name} sofreu ${payload.damageTaken} de dano — teste de Constituição para manter a magia!`,
        saveSkillId: 'fortitude',
        saveLabel: 'Constituição / Fortitude',
        dc: payload.dc,
        tokens: [syntheticToken],
      });
    };
  }, [startTacticalSavePrompt]);

  const sendChatMessage = useCallback(
    async (
      rawText: string,
      explicitRecipient?: string,
      imageUrl?: string,
      options?: {
        recipientKey?:string;
        speakerOverride?: {
          name: string;
          color: string;
          tokenId?: string;
          npcId?: string;
          fireBubble?: boolean;
        };
      }
    ) => {
      const cleanImageUrl=imageUrl?.trim()||undefined;
      const current=campaignRef.current;
      const targets=audience(connectedPlayersRef.current,current.characters,myPlayerId,roleRef.current==='gm',current.gmName);
      const plan=planMessage(rawText,!!cleanImageUrl,targets,options?.recipientKey,explicitRecipient);
      if(plan.error)return plan.error;
      const {text,whisper:isWhisper,to}=plan;
      if(!text&&!cleanImageUrl)return 'Escreva a mensagem.';
      const triggerSpeechBubble=!!(plan.say||options?.speakerOverride?.fireBubble);

      const activeChar =
        roleRef.current === 'player'
          ? campaignRef.current.characters.find((c) => c.ownerPlayerId === myPlayerId) ||
            campaignRef.current.characters.find((c) => c.id === activeCharRef.current)
          : undefined;

      const override = options?.speakerOverride;
      const resolvedSenderName = override
        ? override.name
        : roleRef.current === 'gm'
          ? campaignRef.current.gmName || 'Mestre'
          : activeChar?.name || myPlayerName || 'Aventureiro';
      const resolvedSenderColor = override
        ? override.color
        : roleRef.current === 'gm'
          ? '#f59e0b'
          : activeChar?.playerColor || myPlayerColor || '#38bdf8';

      const msg: ChatMessageEntry = {
        id: newEventId('chat'),
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        senderName: resolvedSenderName,
        senderRole: roleRef.current,
        senderColor: resolvedSenderColor,
        senderPlayerId: myPlayerId,
        characterName: activeChar?.name,
        recipientName: to?.name,
        recipientPlayerId: to?.playerId,
        isWhisper,
        text,
        imageUrl: cleanImageUrl,
        speakerTokenId: override?.tokenId,
      };

      if (socketRef.current?.connected) {
        try{
          const error=await socketRef.current.timeout(5000).emitWithAck('chat:send',msg,current.id);
          if(error)return String(error);
        }catch{return 'Envio sem confirmação. Confira o histórico antes de repetir.';}
      } else if(serverUrlRef.current||isWhisper){
        return 'Sem conexão. A mensagem continua no campo de texto.';
      } else {
        setChatMessages(prev=>[...prev,msg].slice(-150));
      }

      // Trigger floating RP Speech Bubble on map token when /falar was used or GM spoke as NPC/Monster
      if (!isWhisper && triggerSpeechBubble && text) {
        const curr = campaignRef.current;
        const mapsByPriority=[...curr.maps].sort((a,b)=>Number(b.id===curr.activeMapId)-Number(a.id===curr.activeMapId));
        const speechMap =
          (override?.tokenId &&
            mapsByPriority.find((m) => m.tokens.some((t) => t.id === override.tokenId))) ||
          (activeChar &&
            mapsByPriority.find((m) =>
              m.tokens.some((t) => t.type === 'character' && t.referenceId === activeChar.id)
            )) ||
          curr.maps.find((m) => m.id === curr.activeMapId) ||
          curr.maps[0];
        if (speechMap) {
          let targetTokId = override?.tokenId;
          if (!targetTokId && activeChar) {
            targetTokId = speechMap.tokens.find(
              (t) => t.type === 'character' && t.referenceId === activeChar.id
            )?.id;
          }
          if (targetTokId) {
            emitTokenSpeech({
              mapId: speechMap.id,
              tokenId: targetTokId,
              speakerName: resolvedSenderName,
              color: resolvedSenderColor,
              text: text.slice(0, 140),
            });
          }
        }
      }
      return null;
    },
    [emitTokenSpeech, myPlayerColor, myPlayerId, myPlayerName]
  );

  const markChatRead = useCallback(() => {
    setUnreadChatCount(0);
  }, []);

  useEffect(() => {
    startCombatFromMapRef.current = startCombatFromMap;
  }, [startCombatFromMap]);

  useEffect(() => {
    startDuelRef.current = startCombatDuel;
  }, [startCombatDuel]);

  const castAoEAbility = useCallback(
    (
      choice: PendingAttackChoice,
      originX: number,
      originY: number,
      angleDeg: number,
      options?: { skipCostAndEconomy?: boolean; paidMapId?:string }
    ) => {
      if ([choice.damageFormula, choice.saveDcFormula].some(f => f?.trim() && !validDiceFormula(f))) {
        showTacticalAlert('Fórmula inválida. Use dados e modificadores inteiros, como 2d6 + FOR.');
        return;
      }
      const skipCost = Boolean(options?.skipCostAndEconomy);
      const curr = campaignRef.current;
      const viewedIdForAoe = resolveViewedMapId(
        curr,
        roleRef.current,
        roleRef.current === 'player' ? choice.attackerCharacterId || activeCharRef.current : undefined
      );
      const activeMap =
        curr.maps.find((m) => m.id === (options?.paidMapId || viewedIdForAoe)) ||
        curr.maps.find((m) => m.id === curr.activeMapId) ||
        curr.maps[0];
      if (!activeMap || !choice.aoeShape) return;

      const sqM = curr.settings.gridSquareMeters || 1.5;
      const sizeMeters = choice.aoeSizeMeters || 6;
      // Sphere uses diameter (radius = diameter / 2); cube/cone/line use full width/length
      const totalSquares = Math.max(1, sizeMeters / sqM);
      const radiusSquares =
        choice.aoeShape === 'sphere' ? Math.max(0.5, totalSquares / 2) : totalSquares;
      const tmplId = `aoe-cast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const baseHex =
        choice.aoeColor ||
        (choice.damageType?.toLowerCase().includes('fogo')
          ? '#f97316'
          : choice.damageType?.toLowerCase().includes('gelo') || choice.damageType?.toLowerCase().includes('frio')
            ? '#38bdf8'
            : choice.damageType?.toLowerCase().includes('veneno') || choice.damageType?.toLowerCase().includes('ácido')
              ? '#22c55e'
              : choice.damageType?.toLowerCase() === 'cura'
                ? '#10b981'
                : '#a855f7');
      // Soft translucent fill (~20% opacity) so tokens & grid stay crystal clear underneath
      const tmplColor = baseHex.startsWith('#') && baseHex.length === 7 ? `${baseHex}33` : baseHex;

      const char = choice.attackerCharacterId
        ? curr.characters.find((c) => c.id === choice.attackerCharacterId)
        : undefined;
      const aoeCasterTokLookup =
        (choice.attackerTokenId && activeMap.tokens.find((t) => t.id === choice.attackerTokenId)) ||
        (choice.attackerCharacterId &&
          activeMap.tokens.find(
            (t) => t.type === 'character' && t.referenceId === choice.attackerCharacterId
          )) ||
        undefined;
      const casterMonsterDef =
        !char && aoeCasterTokLookup?.type === 'monster' && aoeCasterTokLookup.referenceId
          ? curr.compendium.monsters.find((m) => m.id === aoeCasterTokLookup.referenceId)
          : undefined;
      const casterNpcDef =
        !char && aoeCasterTokLookup?.type === 'npc' && aoeCasterTokLookup.referenceId
          ? curr.npcs.find((n) => n.id === aoeCasterTokLookup.referenceId)
          : undefined;
      const stats = char
        ? computeCharacterStats(char, curr)
        : computeSyntheticEntityStats(casterMonsterDef || casterNpcDef, curr);
      const matchingAbilityForAoeCost =
        char?.customAbilities?.find(
          (ab) => !choice.isWeaponAttack && normalizeAbilityKey(ab.name) === normalizeAbilityKey(choice.actionTitle)
        ) ||
        curr.compendium.abilities.find(
          (ab) => !choice.isWeaponAttack && normalizeAbilityKey(ab.name) === normalizeAbilityKey(choice.actionTitle)
        );
      const rawAoeCost = normalizeActionEconomyCost(choice.actionCost);
      const actionCost: ActionEconomyCost =
        rawAoeCost !== 'Reação' && matchingAbilityForAoeCost?.actionType
          ? normalizeActionEconomyCost(matchingAbilityForAoeCost.actionType)
          : rawAoeCost;
      const combat = combatOnMap(curr, activeMap?.id);
      const attackerCb = combat.active
        ? combat.combatants.find(
            (cb) =>
              (choice.attackerTokenId && cb.tokenId === choice.attackerTokenId) ||
              (choice.attackerCharacterId && cb.referenceId === choice.attackerCharacterId)
          )
        : undefined;

      const aoeEffTerrain = getEffectiveTerrainCells(activeMap);
      const aoeEffWallMeta = getEffectiveWallMeta(activeMap);
      const aoeCasterTokPre =
        (choice.attackerTokenId && activeMap.tokens.find((t) => t.id === choice.attackerTokenId)) ||
        (choice.attackerCharacterId &&
          activeMap.tokens.find(
            (t) => t.type === 'character' && t.referenceId === choice.attackerCharacterId
          )) ||
        undefined;

      // Dead / Incapacitated / Combat Turn / Action Economy / Resource Guards (matching startCombatDuel!)
      if ((char && char.hp <= 0) || (aoeCasterTokPre && aoeCasterTokPre.hp <= 0)) {
        setPendingAttackChoice(null);
        showTacticalAlert(`${choice.attackerName} está caído (0 PV) e não pode conjurar!`);
        return;
      }
      const aoeCondIds = char?.activeConditionIds || aoeCasterTokPre?.activeConditionIds || [];
      const aoeIncap = aoeCondIds
        .map((cid) => curr.compendium.conditions.find((c) => c.id === cid))
        .find((c) => c && /paralisad|atordoad|petrificad|inconscient|incapacitad/i.test(c.name));
      if (aoeIncap && roleRef.current === 'player') {
        setPendingAttackChoice(null);
        showTacticalAlert(
          `${choice.attackerName} está ${aoeIncap.icon} ${aoeIncap.name} e não pode agir!`
        );
        return;
      }
      const isReadyTriggerAoe = Boolean(
        combat.active &&
          attackerCb &&
          (choice.isReadyReactionTrigger ||
            (actionCost === 'Padrão' &&
              attackerCb.readyAction &&
              attackerCb.reactionAvailable !== false &&
              combat.combatants[combat.currentTurnIndex]?.id !== attackerCb.id))
      );
      if (!skipCost && combat.active && attackerCb) {
        const activeTurnCb = combat.combatants[combat.currentTurnIndex];
        if (
          roleRef.current === 'player' &&
          actionCost !== 'Reação' &&
          actionCost !== 'Livre' &&
          !isReadyTriggerAoe &&
          activeTurnCb &&
          activeTurnCb.id !== attackerCb.id
        ) {
          showTacticalAlert(`Aguarde seu turno! Turno atual: ${activeTurnCb.name}.`);
          return;
        }
        if (actionCost === 'Padrão' && !isReadyTriggerAoe && attackerCb.actionAvailable === false) {
          showTacticalAlert(`${attackerCb.name} já gastou a Ação Padrão neste turno!`);
          return;
        }
        if (actionCost === 'Movimento' && (attackerCb.remainingMoveMeters ?? attackerCb.speedMeters ?? 0) <= 0) { showTacticalAlert('Movimento esgotado.'); return; }
        if (actionCost === 'Bônus' && attackerCb.bonusActionAvailable === false) {
          showTacticalAlert(`${attackerCb.name} já gastou a Ação Bônus neste turno!`);
          return;
        }
        if (
          (actionCost === 'Reação' || isReadyTriggerAoe) &&
          attackerCb.reactionAvailable === false
        ) {
          showTacticalAlert(`${attackerCb.name} já gastou a Reação nesta rodada!`);
          return;
        }
      }
      if (!skipCost && char) {
        const resCheck = checkCharacterResource(char, choice.costMp, choice.costResourceId, curr);
        if (!resCheck.ok) {
          showTacticalAlert(resCheck.error);
          return;
        }
      }

      if (!skipCost && aoeCasterTokPre && roleRef.current === 'player') {
        const casterCx = aoeCasterTokPre.x + (aoeCasterTokPre.size || 1) / 2;
        const casterCy = aoeCasterTokPre.y + (aoeCasterTokPre.size || 1) / 2;
        if (choice.range && !/pessoal|self/i.test(choice.range)) {
          const maxRangeM = parseAttackRangeMeters(choice.range, choice.actionTitle);
          if (maxRangeM > 0) {
            const edgeDistM = Math.max(
              0,
              (Math.hypot(originX - casterCx, originY - casterCy) -
                (aoeCasterTokPre.size || 1) / 2) *
                sqM
            );
            if (edgeDistM > maxRangeM + 0.5) {
              showTacticalAlert(
                `Fora de alcance! "${choice.actionTitle}" alcança até ${maxRangeM}m (ponto clicado: ${edgeDistM.toFixed(1)}m).`
              );
              return;
            }
          }
        }
        const origCellX = Math.floor(originX);
        const origCellY = Math.floor(originY);
        const origCellKey = `${origCellX},${origCellY}`;
        const origBlockedSolid =
          aoeEffTerrain[origCellKey] === 'wall' &&
          !isThinEdgeWall(aoeEffWallMeta[origCellKey]?.shape || 'full');
        if (
          origBlockedSolid ||
          !hasContinuousWallLineOfSight(
            aoeEffTerrain,
            aoeEffWallMeta,
            casterCx,
            casterCy,
            originX,
            originY
          )
        ) {
          showTacticalAlert(
            `Sem linha de visão! Uma parede ou porta fechada bloqueia conjurar "${choice.actionTitle}" nesse ponto.`
          );
          return;
        }
      }

      setPendingAttackChoice(null);

      const matchingAbilityDef = curr.compendium.abilities.find(
        (ab) => !choice.isWeaponAttack && normalizeAbilityKey(ab.name) === normalizeAbilityKey(choice.actionTitle)
      );
      if (!skipCost && char) {
        const usesCheck = checkAbilityUsesRemaining(char, matchingAbilityDef);
        if (!usesCheck.ok) {
          showTacticalAlert(usesCheck.error);
          return;
        }
      }
      const shouldSetConcentration = Boolean(
        choice.requiresConcentration ?? matchingAbilityDef?.requiresConcentration
      );
      const resolvedSfxPreset = choice.sfxPreset || matchingAbilityDef?.sfxPreset;

      void (async () => {
        const conflict = skipCost
          ? { proceed: true, effectsToClear: [] as ActiveTrackedAbilityEffect[] }
          : await confirmAbilityConflictIfNeeded(char, {
              abilityName: choice.actionTitle,
              requiresConcentration: shouldSetConcentration,
              singleTargetOnly: false,
            });
        if (!conflict.proceed) return;

        if (!skipCost && aoeCasterTokLookup?.type === 'npc' && !await spendNpcMana(aoeCasterTokLookup.referenceId, choice.costMp)) return;
        // 1. Place geometric template + optional Elemental Surface on map + spend MP & action economy + concentration + break invisibility on offensive AoE
        const surfaceToPaint = choice.createsSurface;
        const isHealPre = choice.damageType?.toLowerCase() === 'cura';
        updateCampaign((prev) => {
          const base = char
            ? removeTrackedEffectsFromState(prev, char.id, conflict.effectsToClear)
            : prev;
          return {
            ...base,
            characters: base.characters.map((c) => {
              if (!char || c.id !== char.id) return c;
              const res = skipCost
                ? {}
                : deductCharacterResource(
                    c,
                    choice.costMp,
                    choice.costResourceId,
                    base.compendium.customResources
                  );
              return {
                ...c,
                ...res,
                activeConditionIds: !isHealPre
                  ? c.activeConditionIds.filter((cid) => cid !== 'cond-invisivel')
                  : c.activeConditionIds,
                inventory: skipCost
                  ? c.inventory
                  : deductChargedInventoryItem(
                      c,
                      choice.chargedInventoryEntryId,
                      base.compendium.items
                    ),
                abilityUsesRemaining: skipCost
                  ? c.abilityUsesRemaining
                  : decrementAbilityUse(c, matchingAbilityDef),
                ...(shouldSetConcentration ? { concentratingSpell: choice.actionTitle } : {}),
              };
            }),
            maps:
              !isHealPre && aoeCasterTokPre
                ? base.maps.map((m) =>
                    m.id !== activeMap.id
                      ? m
                      : {
                          ...m,
                          tokens: m.tokens.map((t) =>
                            t.id === aoeCasterTokPre.id
                              ? {
                                  ...t,
                                  stealthTotal: null,
                                  activeConditionIds: (t.activeConditionIds || []).filter(
                                    (cid) => cid !== 'cond-invisivel'
                                  ),
                                  ...(choice.isLegendaryAction && t.isBoss
                                    ? {
                                        legendaryActionsRemaining: Math.max(
                                          0,
                                          (t.legendaryActionsRemaining ?? t.legendaryActionsMax ?? 3) - 1
                                        ),
                                      }
                                    : {}),
                                }
                              : t
                          ),
                        }
                  )
                : base.maps,
            activeBoss:
              choice.isLegendaryAction && base.activeBoss
                ? {
                    ...base.activeBoss,
                    legendaryActionsRemaining: Math.max(
                      0,
                      (base.activeBoss.legendaryActionsRemaining ??
                        base.activeBoss.legendaryActionsMax ??
                        3) - 1
                    ),
                  }
                : base.activeBoss,
            combat:
              !skipCost &&
              !choice.isLegendaryAction &&
              base.combat.active &&
              attackerCb &&
              (actionCost !== 'Livre' || shouldSetConcentration || isReadyTriggerAoe)
                ? {
                    ...base.combat,
                    combatants: base.combat.combatants.map((cb) =>
                      cb.id !== attackerCb.id
                        ? cb
                        : {
                            ...consumeCombatantEconomy(cb, actionCost, {
                              isReadyReaction: isReadyTriggerAoe,
                            }),
                            ...(shouldSetConcentration
                              ? { concentratingSpell: choice.actionTitle }
                              : {}),
                          }
                    ),
                  }
                : base.combat,
          };
        });

        const executeAoeSpellBody = () => {
          // Paint elemental surfaces & place AoE template ONLY if not Counterspelled!
          updateCampaign((prev) => ({
            ...prev,
            maps: prev.maps.map((m) => {
              if (m.id !== activeMap.id) return m;
              const nextSurfaces = { ...(m.elementalSurfaces || {}) };
              if (surfaceToPaint) {
                const paintTerrain = getEffectiveTerrainCells(m);
                const paintWallMeta = getEffectiveWallMeta(m);
                const minGx = Math.max(0, Math.floor(originX - radiusSquares - 2));
                const maxGx = Math.min(m.gridWidth - 1, Math.ceil(originX + radiusSquares + 2));
                const minGy = Math.max(0, Math.floor(originY - radiusSquares - 2));
                const maxGy = Math.min(m.gridHeight - 1, Math.ceil(originY + radiusSquares + 2));
                for (let gx = minGx; gx <= maxGx; gx++) {
                  for (let gy = minGy; gy <= maxGy; gy++) {
                    const pKey = `${gx},${gy}`;
                    if (
                      paintTerrain[pKey] === 'wall' &&
                      !isThinEdgeWall(paintWallMeta[pKey]?.shape || 'full')
                    ) {
                      continue;
                    }
                    if (
                      isTokenInsideAoE(
                        { x: gx, y: gy, size: 1 },
                        choice.aoeShape!,
                        originX,
                        originY,
                        radiusSquares,
                        angleDeg
                      ) &&
                      hasContinuousWallLineOfSight(
                        paintTerrain,
                        paintWallMeta,
                        originX,
                        originY,
                        gx + 0.5,
                        gy + 0.5
                      )
                    ) {
                      nextSurfaces[pKey] = surfaceToPaint;
                    }
                  }
                }
              }
              return {
                ...m,
                elementalSurfaces: nextSurfaces,
                templates: [
                  ...m.templates,
                  {
                    id: tmplId,
                    shape: choice.aoeShape!,
                    ...(choice.aoeShape === 'line' && { widthSquares: 1 }),
                    castSource: { damageType: choice.damageType, attackerTokenId: choice.attackerTokenId, attackerCharacterId: choice.attackerCharacterId, aoeTargetFilter: choice.aoeTargetFilter },
                    x: originX - 0.5,
                    y: originY - 0.5,
                    radiusSquares:
                      choice.aoeShape === 'cube' || choice.aoeShape === 'line'
                        ? Math.max(0.5, radiusSquares / 2)
                        : radiusSquares,
                    angleDeg,
                    color: tmplColor,
                    label: choice.actionTitle,
                  },
                ],
              };
            }),
          }));

          // Auto-remove transient AoE template after 4.5s unless persistent
          if (!choice.aoePersistent) {
            setTimeout(() => {
              updateCampaign((prev) => ({
                ...prev,
                maps: prev.maps.map((m) =>
                  m.id !== activeMap.id
                    ? m
                    : { ...m, templates: m.templates.filter((t) => t.id !== tmplId) }
                ),
              }));
            }, 4500);
          }

          const liveMap = campaignRef.current.maps.find((m) => m.id === activeMap.id) || activeMap;
          const hitTokens = getCastAreaTargets(liveMap, curr.npcs, choice, originX, originY, radiusSquares, angleDeg, aoeEffTerrain, aoeEffWallMeta, 1, curr.characters);

          emitSceneEffect({ kind: 'area', id: tmplId, mapId: liveMap.id, origin: { x: originX, y: originY },
            color: baseHex, shape: choice.aoeShape!, radius: radiusSquares, angle: angleDeg,
            frost: (choice.vfxKind || matchingAbilityDef?.vfxKind || detectProjectileKind({ title: choice.actionTitle, damageType: choice.damageType })) === 'frost',
            targets: hitTokens.map(tokenCenter) });
          const isHeal = choice.damageType?.toLowerCase() === 'cura';
          const hasDamage = Boolean(choice.damageFormula && choice.damageType);
          const aoeCondDef = choice.applyConditionId
            ? curr.compendium.conditions.find((c) => c.id === choice.applyConditionId)
            : undefined;
          const isOffensiveAoE =
            !isHeal && (hasDamage || Boolean(choice.saveSkillId) || isOffensiveCondition(aoeCondDef));
          const hitOtherTokens = hitTokens.filter((t) => {
            const isCaster =
              (choice.attackerTokenId && t.id === choice.attackerTokenId) ||
              (choice.attackerCharacterId &&
                t.type === 'character' &&
                t.referenceId === choice.attackerCharacterId);
            return !isCaster;
          });
          const aoeCasterTok = aoeCasterTokPre;

          if (isOffensiveAoE && hitOtherTokens.length > 0) {
            let aoeTurnedHostile: string[] = [];
            updateCampaign((prev) => {
              const flipped = flipAttackedNpcsToHostile(prev, hitOtherTokens);
              aoeTurnedHostile = flipped.turnedHostileNames;
              return flipped.nextState;
            });
            aoeTurnedHostile.forEach((npcName) => {
              pushCombatLog({
                category: 'system',
                actorName: npcName,
                actorKind: 'npc',
                actorColor: '#ef4444',
                summary: 'tornou-se Hostil ao ser atingido em área!',
              });
            });
          }

          const aoeCells = !isHeal && choice.damageType && liveMap.elementalSurfaces
            ? getSpellAreaCells(liveMap, choice.aoeShape!, originX, originY, radiusSquares, angleDeg, aoeEffTerrain, aoeEffWallMeta)
            : [];

          fireProjectileVfx({
            fromToken: aoeCasterTok,
            toX: originX,
            toY: originY,
            title: choice.actionTitle,
            damageType: choice.damageType,
            applyConditionId: choice.applyConditionId,
            range: choice.range,
            kind: choice.vfxKind || matchingAbilityDef?.vfxKind,
          });
          triggerScreenShake('light');
          triggerShockwave(originX, originY, tmplColor, 150, activeMap.id);

          if (hitTokens.length === 0) {
            showTacticalAlert(`Nenhum alvo encontrado dentro da área de ${choice.actionTitle}.`);
          }

          const resolveAoeWithDuration = (finalDurationRounds: number | undefined) => {
            if (choice.saveSkillId && hitTokens.length > 0 && !isHeal) {
              const saveSkill = curr.compendium.skills.find((s) => s.id === choice.saveSkillId);
              const dcVal = choice.saveDcFormula
                ? Math.max(5, evaluateFormula(choice.saveDcFormula, stats, char).total)
                : 12;
              playSyncedAbilitySfx({
                explicitSfxPreset: resolvedSfxPreset,
                title: choice.actionTitle,
                damageType: choice.damageType,
                range: choice.range,
                applyConditionId: choice.applyConditionId,
              });
              
              if (aoeCells.length > 0) {
                window.setTimeout(() => {
                  triggerElementalComboAtCells(
                    aoeCells,
                    choice.damageType,
                    choice.attackerName,
                    choice.attackerColor,
                    activeMap.id
                  );
                }, 220);
              }
              if (isOffensiveAoE && hitOtherTokens.length > 0 && !campaignRef.current.combat.active) {
                pendingAutoCombatOnSaveRef.current = {
                  tokenId: aoeCasterTok?.id || choice.attackerTokenId,
                  characterId: choice.attackerCharacterId,
                  actionCost,
                  reason: `${choice.attackerName} conjurou ${choice.actionTitle}`,
                };
              }
              window.setTimeout(() => {
                startTacticalSavePrompt({
                  kind: 'aoe',
                  strikeScene: choice.strikeScene ?? matchingAbilityDef?.strikeScene,
                  title: choice.actionTitle,
                  subtitle: `${hitTokens.length} ${hitTokens.length === 1 ? 'alvo' : 'alvos'} na área (${sizeMeters}m)`,
                  saveSkillId: choice.saveSkillId!,
                  saveLabel: saveSkill?.name || 'Salvaguarda',
                  dc: dcVal,
                  damageFormula: choice.damageFormula
                    ? resolveFormulaVariablesToRaw(choice.damageFormula, stats, char)
                    : '',
                  damageType: choice.damageType || 'Arcano',
                  halfOnSuccess: choice.halfOnSuccess ?? matchingAbilityDef?.halfOnSuccess ?? true,
                  applyConditionId: choice.applyConditionId,
                  conditionDurationRounds: finalDurationRounds,
                  casterCharacterId: char?.id,
                  casterName: choice.attackerName,
                  requiresConcentration: shouldSetConcentration,
                  tokens: hitTokens,
                });
              }, 80);
              return;
            }

            const roll = hasDamage
              ? evaluateFormula(choice.damageFormula!, stats, char)
              : null;
            const totalVal = roll ? Math.max(1, roll.total) : 0;

            playSyncedAbilitySfx({
              explicitSfxPreset: resolvedSfxPreset,
              title: choice.actionTitle,
              damageType: choice.damageType,
              range: choice.range,
              applyConditionId: choice.applyConditionId,
            });

            if (totalVal > 0 && hitTokens.length > 0) {
              recordCombatStat(
                choice.attackerName,
                choice.attackerColor,
                isHeal
                  ? { healing: totalVal * hitTokens.length }
                  : { damage: totalVal * hitTokens.length }
              );
            }

            if (aoeCells.length > 0) {
              window.setTimeout(() => {
                triggerElementalComboAtCells(
                  aoeCells,
                  choice.damageType,
                  choice.attackerName,
                  choice.attackerColor,
                  activeMap.id
                );
              }, 340);
            }

            const eventId = newEventId('area');
            pushCombatLog({
              eventId, eventTargets: hitTokens.map(t => ({tokenId:t.id, name:t.name})),
              category: 'spell',
              actorName: choice.attackerName,
              actorKind: char ? 'hero' : 'monster',
              actorColor: choice.attackerColor,
              summary: `conjurou ${choice.actionTitle} (${sizeMeters}m) atingindo ${hitTokens.length} alvo(s)`,
              detail: roll ? `${roll.resolvedFormula} = ${totalVal} (${choice.damageType})` : undefined,
            });

            if (roll) {
              sendRoll({
                rollerName: choice.attackerName,
                rollerRole: roleRef.current,
                rollerColor: choice.attackerColor,
                diceSkin: choice.diceSkin || 'gold',
                title: `${choice.actionTitle} (Área ${sizeMeters}m • ${hitTokens.length} alvo(s))`,
                formula: roll.resolvedFormula,
                total: totalVal,
                individualRolls: roll.individualRolls,
                rolledDice: roll.rolledDice,
                damageTotal: totalVal,
                strikeScene: hitTokens.length && !isHeal ? choice.strikeScene ?? matchingAbilityDef?.strikeScene : undefined,
                damageType: choice.damageType,
                isSecret: false,
                details: `${hitTokens.map((t) => t.name).join(', ') || 'Nenhum alvo na área'} • ${roll.details}`,
                isCrit: false,
                isFumble: false,
              }, true, char?.id, eventId);
            }

            if (
              char &&
              shouldSetConcentration &&
              choice.applyConditionId &&
              hitTokens.length > 0
            ) {
              updateCampaign((prev) => ({
                ...prev,
                characters: prev.characters.map((c) => {
                  if (c.id !== char.id) return c;
                  return upsertTrackedEffectOnCharacter(c, {
                    abilityKey: normalizeAbilityKey(choice.actionTitle),
                    abilityName: choice.actionTitle,
                    conditionId: choice.applyConditionId,
                    targetTokenIds: hitTokens.map((t) => t.id),
                    targetCharacterIds: hitTokens
                      .filter((t) => t.type === 'character' && t.referenceId)
                      .map((t) => t.referenceId!),
                    targetNames: hitTokens.map((t) => t.name),
                    isConcentration: true,
                  });
                }),
              }));
            }

            if (hitTokens.length > 0) {
              window.setTimeout(() => {
                hitTokens.forEach((tok) => {
                  if (hasDamage && totalVal > 0) {
                    applyDamage(
                      tok.id,
                      totalVal,
                      isHeal,
                      undefined,
                      choice.damageType,
                      choice.applyConditionId,
                      finalDurationRounds, false, {eventId, healerCharacterId:isHeal ? choice.attackerCharacterId : undefined}
                    );
                    triggerSlashVfx(tok.id, isHeal ? 'heal' : 'hit');
                  } else if (choice.applyConditionId) {
                    applyDamage(
                      tok.id,
                      0,
                      false,
                      undefined,
                      undefined,
                      choice.applyConditionId,
                      finalDurationRounds
                    );
                  }
                });
              }, 120);
            }

            if (isOffensiveAoE && hitOtherTokens.length > 0 && !campaignRef.current.combat.active) {
              window.setTimeout(() => {
                startCombatFromMapRef.current?.({
                  openingAttacker: {
                    tokenId: aoeCasterTok?.id || choice.attackerTokenId,
                    characterId: choice.attackerCharacterId,
                    actionCost,
                  },
                  reason: `${choice.attackerName} conjurou ${choice.actionTitle}`,
                });
              }, 680);
            }
          };

          if (choice.applyConditionId && choice.conditionDurationFormula && hitTokens.length > 0) {
            const condDef = curr.compendium.conditions.find(
              (c) => c.id === choice.applyConditionId
            );
            const durFormula = choice.conditionDurationFormula;
            openManualRoll({
              title: `Duração: ${choice.actionTitle}`,
              subtitle: condDef
                ? `Turnos completos de ${condDef.icon} ${condDef.name} (${hitTokens.length} alvo(s))`
                : `Turnos completos (${hitTokens.length} alvo(s))`,
              formula: durFormula,
              displayFormula: formatFormulaForDisplay(durFormula, stats, char),
              previewDice: buildPreviewDiceForFormula(durFormula, 'normal'),
              rollerName: choice.attackerName,
              rollerColor: choice.attackerColor,
              diceSkin: choice.diceSkin || 'gold',
              allowAdvantageToggle: false,
              advantageMode: 'normal',
              onExecute: () => {
                const durRes = evaluateFormula(durFormula, stats, char);
                const rolledTurns = Math.max(1, durRes.total);
                sendRoll({
                  rollerName: choice.attackerName,
                  rollerRole: roleRef.current,
                  rollerColor: choice.attackerColor,
                  diceSkin: choice.diceSkin || 'gold',
                  title: `Duração: ${choice.actionTitle} (Área)`,
                  formula: durRes.resolvedFormula,
                  individualRolls: durRes.individualRolls,
                  rolledDice: durRes.rolledDice,
                  total: rolledTurns,
                  isSecret: false,
                  details: `${condDef?.icon || '✨'} ${condDef?.name || choice.actionTitle} em área por ${rolledTurns} ${rolledTurns === 1 ? 'turno completo' : 'turnos completos'}!`,
                });
                resolveAoeWithDuration(rolledTurns);
              },
            });
            return;
          }

          resolveAoeWithDuration(choice.conditionDurationRounds);
        };

        // D&D 5e Counterspell Gate on AoE spells: pauses surfaces, templates, saves & damage until resolved!
        const isAoeSpellCast = Boolean(
          matchingAbilityDef?.category === 'Magia' || (choice.costMp && choice.costMp > 0)
        );
        const matchedCustomAoeUlt = char?.customAbilities?.find(
          (ab) => !choice.isWeaponAttack && normalizeAbilityKey(ab.name) === normalizeAbilityKey(choice.actionTitle)
        );
        if (
          !skipCost &&
          (choice.isUltimate ||
            choice.isDomainExpansion ||
            matchedCustomAoeUlt?.isUltimate ||
            matchedCustomAoeUlt?.isDomainExpansion ||
            matchingAbilityDef?.isUltimate ||
            matchingAbilityDef?.isDomainExpansion)
        ) {
          triggerUltimateCutInRef.current?.({
            actorName: choice.attackerName,
            techniqueName: choice.actionTitle,
            catchphrase:
              choice.ultimateCatchphrase ||
              matchedCustomAoeUlt?.ultimateCatchphrase ||
              matchingAbilityDef?.ultimateCatchphrase,
            color:
              choice.ultimateColor ||
              matchedCustomAoeUlt?.ultimateColor ||
              matchingAbilityDef?.ultimateColor ||
              choice.aoeColor ||
              choice.attackerColor,
            portraitUrl:
              choice.ultimateImageUrl ||
              matchedCustomAoeUlt?.ultimateImageUrl ||
              matchingAbilityDef?.ultimateImageUrl ||
              matchingAbilityDef?.imageUrl ||
              char?.portraitUrl ||
              choice.attackerImageUrl,
            style:
              choice.ultimateStyle ||
              matchedCustomAoeUlt?.ultimateStyle ||
              matchingAbilityDef?.ultimateStyle,
            sfxPreset:
              choice.ultimateSfxPreset ||
              matchedCustomAoeUlt?.ultimateSfxPreset ||
              matchingAbilityDef?.ultimateSfxPreset,
            sfxUrl:
              choice.ultimateSfxUrl ||
              matchedCustomAoeUlt?.ultimateSfxUrl ||
              matchingAbilityDef?.ultimateSfxUrl,
            activateDomain: Boolean(
              choice.isDomainExpansion ||
                matchedCustomAoeUlt?.isDomainExpansion ||
                matchingAbilityDef?.isDomainExpansion
            ),
            domainTheme:
              choice.domainTheme ||
              matchedCustomAoeUlt?.domainTheme ||
              matchingAbilityDef?.domainTheme ||
              'sonic',
            domainDurationRounds:
              choice.domainDurationRounds ||
              matchedCustomAoeUlt?.domainDurationRounds ||
              matchingAbilityDef?.domainDurationRounds,
            domainMusicUrl:
              choice.domainMusicUrl ||
              matchedCustomAoeUlt?.domainMusicUrl ||
              matchingAbilityDef?.domainMusicUrl,
            domainMapId: activeMap.id,
            casterCharacterId: char?.id,
            casterTokenId: aoeCasterTokPre?.id,
          });
        }
        if (isAoeSpellCast && aoeCasterTokPre && !skipCost) {
          const pausedByCs = checkAndTriggerCounterspellRef.current?.({
            casterToken: aoeCasterTokPre,
            casterName: choice.attackerName,
            casterColor: choice.attackerColor,
            spellName: choice.actionTitle,
            costMp: choice.costMp || matchingAbilityDef?.costMp || 3,
            activeMap,
            paidEffect:{kind:'area',mapId:activeMap.id,choice,x:originX,y:originY,angle:angleDeg},
            onProceedIfNotCountered: executeAoeSpellBody,
          });
          if (pausedByCs) return;
        }

        executeAoeSpellBody();
      })();
    },
    [applyDamage, pushCombatLog, sendRoll, showTacticalAlert, startTacticalSavePrompt, triggerSlashVfx, updateCampaign]
  );

  const executeCombatJump = useCallback((choice: PendingAttackChoice, x: number, y: number) => {
    if (!choice.jumpMapId || !choice.attackerTokenId) return false;
    const { jumpMapId, attackerTokenId } = choice;
    const result = resolveJump(campaignRef.current, jumpMapId, attackerTokenId, x, y, roleRef.current === 'gm');
    if (!result.state) {
      showTacticalAlert(result.error || 'Destino inválido.');
      return false;
    }
    updateCampaign(() => result.state);
    moveTokensLive(jumpMapId, [{ id: attackerTokenId, x, y }], true);
    setPendingAttackChoice(null);
    pushCombatLog({ category: 'system', actorName: choice.attackerName, actorColor: choice.attackerColor,
      actorKind: result.actorKind,
      summary: 'saltou ' + result.distance + ' m' });
    return true;
  }, [moveTokensLive, pushCombatLog, showTacticalAlert, updateCampaign]);

  const executeTeleportAbility = useCallback(
    async (choice: PendingAttackChoice, targetX: number, targetY: number, paidMapId?:string) => {
      const curr = campaignRef.current;
      const viewedIdForTp = resolveViewedMapId(
        curr,
        roleRef.current,
        roleRef.current === 'player' ? choice.attackerCharacterId || activeCharRef.current : undefined
      );
      const activeMap =
        curr.maps.find((m) => m.id === (paidMapId || viewedIdForTp)) ||
        curr.maps.find((m) => m.id === curr.activeMapId) ||
        curr.maps[0];
      if (!activeMap || !choice.isTeleport) return;

      const char = choice.attackerCharacterId
        ? curr.characters.find((c) => c.id === choice.attackerCharacterId)
        : undefined;
      const casterTok =
        (choice.attackerTokenId && activeMap.tokens.find((t) => t.id === choice.attackerTokenId)) ||
        (choice.attackerCharacterId &&
          activeMap.tokens.find(
            (t) => t.type === 'character' && t.referenceId === choice.attackerCharacterId
          )) ||
        undefined;

      if (!casterTok) {
        setPendingAttackChoice(null);
        showTacticalAlert(`Coloque o token de ${choice.attackerName} no mapa para teletransportar.`);
        return;
      }

      const actionCost = choice.actionCost || 'Bônus';
      const combat = combatOnMap(curr, activeMap?.id);
      const attackerCb = combat.active
        ? combat.combatants.find(
            (cb) =>
              cb.tokenId === casterTok.id ||
              (choice.attackerCharacterId && cb.referenceId === choice.attackerCharacterId)
          )
        : undefined;

      const isReadyTriggerTp = Boolean(
        combat.active &&
          attackerCb &&
          (choice.isReadyReactionTrigger ||
            (actionCost === 'Padrão' &&
              attackerCb.readyAction &&
              attackerCb.reactionAvailable !== false &&
              combat.combatants[combat.currentTurnIndex]?.id !== attackerCb.id))
      );
      if (!paidMapId && combat.active && attackerCb) {
        const activeTurnCb = combat.combatants[combat.currentTurnIndex];
        if (
          roleRef.current === 'player' &&
          actionCost !== 'Reação' &&
          actionCost !== 'Livre' &&
          !isReadyTriggerTp &&
          activeTurnCb &&
          activeTurnCb.id !== attackerCb.id
        ) {
          showTacticalAlert(`Aguarde seu turno! Turno atual: ${activeTurnCb.name}.`);
          return;
        }
        if (actionCost === 'Padrão' && !isReadyTriggerTp && attackerCb.actionAvailable === false) {
          showTacticalAlert(`${attackerCb.name} já gastou a Ação Padrão neste turno!`);
          return;
        }
        if (actionCost === 'Movimento' && (attackerCb.remainingMoveMeters ?? attackerCb.speedMeters ?? 0) <= 0) { showTacticalAlert('Movimento esgotado.'); return; }
        if (actionCost === 'Bônus' && attackerCb.bonusActionAvailable === false) {
          showTacticalAlert(`${attackerCb.name} já gastou a Ação Bônus neste turno!`);
          return;
        }
        if (
          (actionCost === 'Reação' || isReadyTriggerTp) &&
          attackerCb.reactionAvailable === false
        ) {
          showTacticalAlert(`${attackerCb.name} já gastou a Reação nesta rodada!`);
          return;
        }
      }

      const matchingAbilityDef = curr.compendium.abilities.find(
        (ab) => !choice.isWeaponAttack && normalizeAbilityKey(ab.name) === normalizeAbilityKey(choice.actionTitle)
      );
      if (!paidMapId && char) {
        const usesCheck = checkAbilityUsesRemaining(char, matchingAbilityDef);
        if (!usesCheck.ok) {
          showTacticalAlert(usesCheck.error);
          return;
        }
        const resCheck = checkCharacterResource(char, choice.costMp, choice.costResourceId, curr);
        if (!resCheck.ok) {
          showTacticalAlert(resCheck.error);
          return;
        }
      }

      const sqM = curr.settings.gridSquareMeters || 1.5;
      const parsedRange = parseAttackRangeMeters(choice.range, choice.actionTitle);
      const maxRangeMeters = parsedRange > sqM ? parsedRange : 9;
      const requiresSight = choice.teleportRequiresSight !== false;

      const validation = validateTeleportDestination({
        map: activeMap,
        casterToken: casterTok,
        casterChar: char,
        targetX,
        targetY,
        maxRangeMeters,
        sqMeters: sqM,
        requiresSight,
        isGm: roleRef.current === 'gm',
        compendiumConditions: curr.compendium.conditions,
      });

      if (!validation.valid) {
        showTacticalAlert(validation.reason || 'Destino de teletransporte inválido.');
        return;
      }

      setPendingAttackChoice(null);

      if (!paidMapId && casterTok.type === 'npc' && !await spendNpcMana(casterTok.referenceId, choice.costMp)) return;
      // D&D 5e Counterspell check on teleport spells (e.g. Passo Nebuloso, Porta Dimensional)
      const matchedCustomTpUlt = char?.customAbilities?.find(
        (ab) => !choice.isWeaponAttack && normalizeAbilityKey(ab.name) === normalizeAbilityKey(choice.actionTitle)
      );
      if (!paidMapId && (
        choice.isUltimate ||
        choice.isDomainExpansion ||
        matchedCustomTpUlt?.isUltimate ||
        matchedCustomTpUlt?.isDomainExpansion ||
        matchingAbilityDef?.isUltimate ||
        matchingAbilityDef?.isDomainExpansion
      )) {
        triggerUltimateCutInRef.current?.({
          actorName: choice.attackerName,
          techniqueName: choice.actionTitle,
          catchphrase:
            choice.ultimateCatchphrase ||
            matchedCustomTpUlt?.ultimateCatchphrase ||
            matchingAbilityDef?.ultimateCatchphrase,
          color:
            choice.ultimateColor ||
            matchedCustomTpUlt?.ultimateColor ||
            matchingAbilityDef?.ultimateColor ||
            choice.attackerColor,
          portraitUrl:
            choice.ultimateImageUrl ||
            matchedCustomTpUlt?.ultimateImageUrl ||
            matchingAbilityDef?.ultimateImageUrl ||
            matchingAbilityDef?.imageUrl ||
            char?.portraitUrl ||
            choice.attackerImageUrl,
          style:
            choice.ultimateStyle ||
            matchedCustomTpUlt?.ultimateStyle ||
            matchingAbilityDef?.ultimateStyle,
          sfxPreset:
            choice.ultimateSfxPreset ||
            matchedCustomTpUlt?.ultimateSfxPreset ||
            matchingAbilityDef?.ultimateSfxPreset,
          sfxUrl:
            choice.ultimateSfxUrl ||
            matchedCustomTpUlt?.ultimateSfxUrl ||
            matchingAbilityDef?.ultimateSfxUrl,
          activateDomain: Boolean(
            choice.isDomainExpansion ||
              matchedCustomTpUlt?.isDomainExpansion ||
              matchingAbilityDef?.isDomainExpansion
          ),
          domainTheme:
            choice.domainTheme ||
            matchedCustomTpUlt?.domainTheme ||
            matchingAbilityDef?.domainTheme ||
            'void',
          domainDurationRounds:
            choice.domainDurationRounds ||
            matchedCustomTpUlt?.domainDurationRounds ||
            matchingAbilityDef?.domainDurationRounds,
          domainMusicUrl:
            choice.domainMusicUrl ||
            matchedCustomTpUlt?.domainMusicUrl ||
            matchingAbilityDef?.domainMusicUrl,
          domainMapId: activeMap.id,
          casterCharacterId: char?.id,
          casterTokenId: casterTok.id,
        });
      }
      const tokSize = Math.max(1, Math.round(casterTok.size || 1));
      const origCx = casterTok.x + tokSize / 2;
      const origCy = casterTok.y + tokSize / 2;
      const destCx = targetX + tokSize / 2;
      const destCy = targetY + tokSize / 2;

      const hadGrappled = Boolean(
        (char?.activeConditionIds || casterTok.activeConditionIds || []).includes('cond-agarrado')
      );
      const selfCondToApply = !choice.aoeShape ? choice.applyConditionId : undefined;
      const selfCondDef = selfCondToApply
        ? curr.compendium.conditions.find((c) => c.id === selfCondToApply)
        : undefined;
      const shouldSetConcentration = Boolean(
        choice.requiresConcentration ?? matchingAbilityDef?.requiresConcentration
      );

      // Spend caster Action/MP/Uses/Charges immediately (D&D 5e: countered teleport still consumes caster's action & slot!)
      if (!paidMapId) updateCampaign((prev) => ({
        ...prev,
        characters: prev.characters.map((c) => {
          if (!char || c.id !== char.id) return c;
          const res = deductCharacterResource(
            c,
            choice.costMp,
            choice.costResourceId,
            prev.compendium.customResources
          );
          return {
            ...c,
            ...res,
            inventory: deductChargedInventoryItem(
              c,
              choice.chargedInventoryEntryId,
              prev.compendium.items
            ),
            abilityUsesRemaining: decrementAbilityUse(c, matchingAbilityDef),
            ...(shouldSetConcentration ? { concentratingSpell: choice.actionTitle } : {}),
          };
        }),
        combat:
          prev.combat.active && attackerCb
            ? {
                ...prev.combat,
                combatants: prev.combat.combatants.map((cb) => {
                  if (cb.id !== attackerCb.id) return cb;
                  const spentCb =
                    isReadyTriggerTp || actionCost !== 'Livre'
                      ? consumeCombatantEconomy(cb, actionCost, {
                          isReadyReaction: isReadyTriggerTp,
                        })
                      : cb;
                  return {
                    ...spentCb,
                    ...(shouldSetConcentration ? { concentratingSpell: choice.actionTitle } : {}),
                  };
                }),
              }
            : prev.combat,
      }));

      const executeTeleportMove = () => {
        updateCampaign((prev) => ({
          ...prev,
          characters: prev.characters.map((c) => {
            if (!char || c.id !== char.id) return c;
            let nextConds = c.activeConditionIds.filter((cid) => cid !== 'cond-agarrado');
            if (selfCondToApply && !nextConds.includes(selfCondToApply)) {
              nextConds = [...nextConds, selfCondToApply];
            }
            return { ...c, activeConditionIds: nextConds };
          }),
          maps: prev.maps.map((m) =>
            m.id !== activeMap.id
              ? m
              : {
                  ...m,
                  tokens: m.tokens.map((t) => {
                    if (t.id !== casterTok.id) return t;
                    let nextConds = (t.activeConditionIds || []).filter(
                      (cid) => cid !== 'cond-agarrado'
                    );
                    if (selfCondToApply && !nextConds.includes(selfCondToApply)) {
                      nextConds = [...nextConds, selfCondToApply];
                    }
                    return {
                      ...t,
                      x: targetX,
                      y: targetY,
                      activeConditionIds: nextConds,
                    };
                  }),
                }
          ),
          combat:
            prev.combat.active && attackerCb && selfCondToApply && selfCondDef
              ? {
                  ...prev.combat,
                  combatants: prev.combat.combatants.map((cb) => {
                    if (cb.id !== attackerCb.id) return cb;
                    return {
                      ...cb,
                      effects: [
                        ...cb.effects.filter((ef) => ef.conditionId !== selfCondToApply),
                        {
                          id: `eff-tp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                          label: selfCondDef.name,
                          conditionId: selfCondToApply,
                          remainingRounds: choice.conditionDurationRounds || 3,
                          sourceName: choice.actionTitle,
                        },
                      ],
                    };
                  }),
                }
              : prev.combat,
        }));

        // Ethereal Misty Step VFX (departure mist + blink streak + arrival portal) & synced SFX
        triggerShockwave(origCx, origCy, '#38bdf8', 115, activeMap.id);
        fireProjectileVfx({
          fromToken: casterTok,
          toX: destCx,
          toY: destCy,
          title: choice.actionTitle,
          kind: choice.vfxKind || 'arcane',
          range: choice.range,
        });
        window.setTimeout(() => {
          triggerShockwave(destCx, destCy, '#a855f7', 125, activeMap.id);
        }, 130);
        playSyncedAbilitySfx({
          explicitSfxPreset: choice.sfxPreset || matchingAbilityDef?.sfxPreset || 'teleport',
          title: choice.actionTitle,
          damageType: choice.damageType,
          range: choice.range,
        });

        const actorKind: 'hero' | 'monster' | 'npc' =
          casterTok.type === 'character' ? 'hero' : casterTok.type === 'npc' ? 'npc' : 'monster';
        const distM = Math.round(Math.hypot(targetX - casterTok.x, targetY - casterTok.y) * sqM * 10) / 10;
        pushCombatLog({
          category: 'spell',
          actorName: choice.attackerName,
          actorKind,
          actorColor: choice.attackerColor,
          summary: `teletransportou ${distM}m com ${choice.actionTitle}${hadGrappled ? ' (escapou de Agarrado!)' : ''}`,
        });
        showTacticalAlert(
          `✨ ${choice.attackerName} teletransportou com ${choice.actionTitle}!${hadGrappled ? ' (Livre de Agarrado)' : ''}`
        );

        if (choice.aoeShape) {
          const aoeCx = choice.teleportAoeOrigin === 'arrival' ? destCx : origCx;
          const aoeCy = choice.teleportAoeOrigin === 'arrival' ? destCy : origCy;
          window.setTimeout(() => {
            castAoEAbility(choice, aoeCx, aoeCy, 0, { skipCostAndEconomy: true });
          }, 180);
        }
      };

      if (!paidMapId && (matchingAbilityDef?.category === 'Magia' || (choice.costMp && choice.costMp > 0))) {
        const pausedByCs = checkAndTriggerCounterspellRef.current?.({
          casterToken: casterTok,
          casterName: choice.attackerName,
          casterColor: choice.attackerColor,
          spellName: choice.actionTitle,
          costMp: choice.costMp || matchingAbilityDef?.costMp || 2,
          activeMap,
          paidEffect:{kind:'teleport',mapId:activeMap.id,choice,x:targetX,y:targetY},
          onProceedIfNotCountered: executeTeleportMove,
        });
        if (pausedByCs) return;
      }

      executeTeleportMove();
    },
    [
      castAoEAbility,
      fireProjectileVfx,
      playSyncedAbilitySfx,
      pushCombatLog,
      showTacticalAlert,
      triggerShockwave,
      updateCampaign,
    ]
  );

  const adjustHeroInspiration = useCallback(
    (characterId: string, delta: number) => {
      const ch = campaignRef.current.characters.find((c) => c.id === characterId);
      if (!ch) return;
      const cur = getHeroInspirationPoints(ch);
      const nextPts = Math.max(0, Math.min(3, cur + delta));
      if (nextPts === cur) return;
      updateCampaign((prev) => ({
        ...prev,
        characters: prev.characters.map((c) =>
          c.id === characterId
            ? { ...c, inspirationPoints: nextPts, hasInspiration: nextPts > 0 }
            : c
        ),
      }));
      if (nextPts > cur) {
        soundEngine.playSfxPreset('levelup');
        pushCombatLog({
          category: 'system',
          actorName: ch.name,
          actorKind: 'hero',
          actorColor: ch.playerColor || ch.tokenColor,
          summary: `recebeu ★ Inspiração Heroica (${nextPts}/3)!`,
        });
      }
    },
    [pushCombatLog, updateCampaign]
  );

  const toggleHeroInspiration = useCallback(
    (characterId: string) => {
      const ch = campaignRef.current.characters.find((c) => c.id === characterId);
      if (!ch) return;
      const cur = getHeroInspirationPoints(ch);
      adjustHeroInspiration(characterId, cur > 0 ? -1 : 1);
    },
    [adjustHeroInspiration]
  );

  const spendHeroInspiration = useCallback(
    (characterId: string, mode: 'advantage' | 'reroll' = 'advantage') => {
      const ch = campaignRef.current.characters.find((c) => c.id === characterId);
      const cur = getHeroInspirationPoints(ch);
      if (!ch || cur <= 0) return;
      const nextPts = Math.max(0, cur - 1);
      updateCampaign((prev) => ({
        ...prev,
        characters: prev.characters.map((c) =>
          c.id === characterId
            ? {
                ...c,
                inspirationPoints: nextPts,
                hasInspiration: nextPts > 0,
                ...(mode === 'advantage' ? { nextAttackRollOverride: 'advantage' as const } : {}),
              }
            : c
        ),
      }));
      if (mode === 'advantage') {
        setAdvantageMode('advantage');
      }
      soundEngine.playSfxPreset('spell');
      pushCombatLog({
        category: 'system',
        actorName: ch.name,
        actorKind: 'hero',
        actorColor: ch.playerColor || ch.tokenColor,
        summary:
          mode === 'reroll'
            ? `gastou 1 ★ Inspiração Heroica para RE-ROLAR o d20 (${nextPts}/3 restantes)!`
            : `gastou 1 ★ Inspiração Heroica (+Vantagem na próxima rolagem • ${nextPts}/3 restantes)!`,
      });
      showTacticalAlert(
        mode === 'reroll'
          ? `★ ${ch.name} gastou Inspiração para re-rolar o dado! (${nextPts}/3)`
          : `★ ${ch.name} gastou Inspiração: Vantagem ativa na próxima rolagem! (${nextPts}/3)`
      );
    },
    [pushCombatLog, showTacticalAlert, updateCampaign]
  );

  const useChargedItemAbility = useCallback(
    (characterId: string, inventoryEntryId: string) => {
      const curr = campaignRef.current;
      const ch = curr.characters.find((c) => c.id === characterId);
      if (!ch) return;
      const inv = ch.inventory.find((x) => x.id === inventoryEntryId);
      if (!inv || (inv.quantity ?? 1) <= 0) return;
      const itemDef = curr.compendium.items.find((i) => i.id === inv.itemId);
      if (!itemDef?.grantedAbilityId) return;
      const ab = curr.compendium.abilities.find((a) => a.id === itemDef.grantedAbilityId);
      if (!ab) return;

      const maxChg = Math.max(0, Math.floor(itemDef.maxCharges ?? 0));
      const curChg =
        maxChg > 0
          ? typeof inv.chargesRemaining === 'number'
            ? inv.chargesRemaining
            : maxChg
          : 0;
      if (maxChg > 0 && curChg <= 0) {
        showTacticalAlert(`⚡ ${itemDef.name} está sem cargas! Recarregue no descanso.`);
        return;
      }

      const actionCost: ActionEconomyCost = normalizeActionEconomyCost(ab.actionType);

      // Charge is only deducted when the action actually commits (never lost if targeting is cancelled or blocked!)
      rollCharacterAction({
        characterId: ch.id,
        title: ab.name,
        attackFormula: ab.attackFormula,
        damageFormula: ab.damageFormula,
        damageType: ab.damageType,
        costMp: 0,
        chargedInventoryEntryId: inv.id,
        range: ab.range,
        actionCost,
        saveSkillId: ab.saveSkillId,
        saveDcFormula: ab.saveDcFormula,
        applyConditionId: ab.applyConditionId,
        conditionDurationRounds: ab.conditionDurationRounds,
        aoeShape: ab.aoeShape,
        aoeSizeMeters: ab.aoeSizeMeters,
        aoeColor: ab.aoeColor,
        aoePersistent: ab.aoePersistent,
      });
    },
    [rollCharacterAction, showTacticalAlert]
  );

  const rerollDuelAttackWithInspiration = useCallback(() => {
    const duel = activeDuelRef.current;
    if (!duel || duel.phase !== 'attack-result' || !duel.attackerCharacterId) return;
    const ch = campaignRef.current.characters.find((c) => c.id === duel.attackerCharacterId);
    if (!ch || getHeroInspirationPoints(ch) <= 0) return;
    spendHeroInspiration(ch.id, 'reroll');
    const resetDuel: CombatDuelState = {
      ...duel,
      phase: 'ready-attack',
      hitSuccess: false,
      isCrit: false,
      isFumble: false,
      attackTotal: undefined,
      d20Natural: undefined,
      defenderCanShieldReaction: false,
      reactionShieldApplied: duel.reactionShieldApplied,
    };
    activeDuelRef.current = resetDuel;
    emitDuelState(resetDuel);
    window.setTimeout(() => {
      rollDuelAttack();
    }, 60);
  }, [emitDuelState, rollDuelAttack, spendHeroInspiration]);

  const rerollSaveWithInspiration = useCallback(
    (tokenId: string) => {
      const prompt = activeSavePromptRef.current;
      if (!prompt) return;
      const entry = prompt.targets.find((t) => t.tokenId === tokenId);
      if (!entry || entry.status !== 'failed' || entry.applied || !entry.characterId) return;
      const ch = campaignRef.current.characters.find((c) => c.id === entry.characterId);
      if (!ch || getHeroInspirationPoints(ch) <= 0) return;
      spendHeroInspiration(ch.id, 'reroll');
      const resetPrompt: TacticalSavePrompt = {
        ...prompt,
        targets: prompt.targets.map((t) =>
          t.tokenId === tokenId
            ? { ...t, status: 'pending', d20: undefined, total: undefined, applied: false }
            : t
        ),
      };
      emitSavePromptState(resetPrompt);
      window.setTimeout(() => {
        if (activeSavePromptRef.current?.id === prompt.id) rollSavePromptTarget(tokenId);
      }, 60);
    },
    [emitSavePromptState, rollSavePromptTarget, spendHeroInspiration]
  );

  const triggerDuelShieldReaction = useCallback(() => {
    const duel = activeDuelRef.current;
    if (!duel || duel.reactionShieldApplied || !duel.defenderCanShieldReaction || duel.isCrit) return;
    const curr = campaignRef.current;
    const activeMap =
      curr.maps.find((m) => m.tokens.some((t) => t.id === duel.defenderTokenId)) ||
      curr.maps.find((m) => m.id === curr.activeMapId);
    const defTok = activeMap?.tokens.find((t) => t.id === duel.defenderTokenId);
    const defChar =
      defTok?.type === 'character' && defTok.referenceId
        ? curr.characters.find((c) => c.id === defTok.referenceId)
        : undefined;
    const defCb = curr.combat.active
      ? curr.combat.combatants.find((cb) => cb.tokenId === duel.defenderTokenId)
      : undefined;

    if (defTok && isTokenIncapacitated(defTok, defChar, curr.compendium.conditions)) {
      showTacticalAlert(`${duel.defenderName} está incapacitado e não pode usar Reação!`);
      return;
    }
    if (defCb && defCb.reactionAvailable === false) {
      showTacticalAlert(`${duel.defenderName} já gastou a Reação nesta rodada!`);
      return;
    }

    const shieldAbility = findShield(defChar, curr);
    if (!shieldAbility) return;
    const shield = curr.compendium.conditions.find(c => c.id === 'cond-escudo-arcano');
    const bonus = shield ? shield.modifiers.filter(m => m.target === 'defense').reduce((sum,m) => sum + m.value,0) : 5;
    const nextDefense = duel.defenderDefense + bonus;
    // D&D 5e: Shield blocks Magic Missile / auto-hit spells (attackTotal === undefined) automatically!
    const stillHits =
      duel.attackTotal === undefined
        ? false
        : duel.isCrit || duel.attackTotal >= nextDefense;
    if (stillHits && duel.pendingShieldEffects) startDuelEffects(duel);
    const hasShieldCond = curr.compendium.conditions.some((c) => c.id === 'cond-escudo-arcano');

    updateCampaign((prev) => ({
      ...prev,
      characters: prev.characters.map((c) =>
        defChar && c.id === defChar.id
          ? {
              ...c,
              ...deductCharacterResource(c, shieldAbility.costMp, shieldAbility.costResourceId, prev.compendium.customResources),
              abilityUsesRemaining: decrementAbilityUse(c, shieldAbility),
              // D&D 5e: Shield (+5 CA) persists until the start of the caster's next turn
              activeConditionIds:
                hasShieldCond && !c.activeConditionIds.includes('cond-escudo-arcano')
                  ? [...c.activeConditionIds, 'cond-escudo-arcano']
                  : c.activeConditionIds,
            }
          : c
      ),
      maps:
        hasShieldCond && defTok && activeMap
          ? prev.maps.map((m) =>
              m.id !== activeMap.id
                ? m
                : {
                    ...m,
                    tokens: m.tokens.map((t) =>
                      t.id === defTok.id && !(t.activeConditionIds || []).includes('cond-escudo-arcano')
                        ? {
                            ...t,
                            activeConditionIds: [...(t.activeConditionIds || []), 'cond-escudo-arcano'],
                          }
                        : t
                    ),
                  }
            )
          : prev.maps,
      combat: prev.combat.active
        ? {
            ...prev.combat,
            combatants: prev.combat.combatants.map((cb) =>
              cb.tokenId === duel.defenderTokenId ||
              (defChar && cb.type === 'character' && cb.referenceId === defChar.id)
                ? {
                    ...cb,
                    reactionAvailable: false,
                    effects: hasShieldCond
                      ? [
                          ...cb.effects.filter((ef) => ef.conditionId !== 'cond-escudo-arcano'),
                          {
                            id: `eff-shield-${Date.now()}`,
                            label: 'Escudo Arcano (' + formatSigned(bonus) + ' CA)',
                            conditionId: 'cond-escudo-arcano',
                            remainingRounds: 1,
                            sourceName: duel.defenderName,
                          },
                        ]
                      : cb.effects,
                  }
                : cb
            ),
          }
        : prev.combat,
    }));

    soundEngine.playSfxPreset('shield');
    pushCombatLog({
      category: 'spell',
      actorName: duel.defenderName,
      actorKind: 'hero',
      actorColor: duel.defenderColor,
      summary: stillHits
        ? `usou Reação: Escudo Arcano (${formatSigned(bonus)} CA até o próximo turno → ${nextDefense}), mas o golpe (${duel.attackTotal}) ainda acertou!`
        : duel.attackTotal === undefined
          ? `usou Reação: Escudo Arcano (${formatSigned(bonus)} CA até o próximo turno → ${nextDefense}) e BLOQUEOU o golpe automático!`
          : `usou Reação: Escudo Arcano (${formatSigned(bonus)} CA até o próximo turno → ${nextDefense}) e BLOQUEOU o golpe (${duel.attackTotal})!`,
    });

    emitDuelState({
      ...duel,
      pendingShieldEffects:false,
      defenderDefense: nextDefense,
      hitSuccess: stillHits,
      reactionShieldApplied: true,
      defenderCanShieldReaction: false,
      defenderCanUncannyDodge: false,
      defenderReactionDismissed: true,
      situationalModifiers: [
        ...(duel.situationalModifiers || []),
        'Escudo Arcano (' + formatSigned(bonus) + ' CA)',
      ],
    });
  }, [emitDuelState, pushCombatLog, showTacticalAlert, updateCampaign]);

  const triggerDuelUncannyDodgeReaction = useCallback(() => {
    const duel = activeDuelRef.current;
    if (!duel || duel.reactionUncannyDodgeApplied || !duel.hitSuccess) return;
    const curr = campaignRef.current;
    const activeMap =
      curr.maps.find((m) => m.tokens.some((t) => t.id === duel.defenderTokenId)) ||
      curr.maps.find((m) => m.id === curr.activeMapId);
    const defTok = activeMap?.tokens.find((t) => t.id === duel.defenderTokenId);
    const defChar =
      defTok?.type === 'character' && defTok.referenceId
        ? curr.characters.find((c) => c.id === defTok.referenceId)
        : undefined;
    const defCb = curr.combat.active
      ? curr.combat.combatants.find((cb) => cb.tokenId === duel.defenderTokenId)
      : undefined;

    if (defTok && isTokenIncapacitated(defTok, defChar, curr.compendium.conditions)) {
      showTacticalAlert(`${duel.defenderName} está incapacitado e não pode usar Reação!`);
      return;
    }
    if (defCb && defCb.reactionAvailable === false) {
      showTacticalAlert(`${duel.defenderName} já gastou a Reação nesta rodada!`);
      return;
    }

    if (curr.combat.active) {
      updateCampaign((prev) => ({
        ...prev,
        combat: {
          ...prev.combat,
          combatants: prev.combat.combatants.map((cb) =>
            cb.tokenId === duel.defenderTokenId ||
            (defChar && cb.type === 'character' && cb.referenceId === defChar.id)
              ? { ...cb, reactionAvailable: false }
              : cb
          ),
        },
      }));
    }

    soundEngine.playSfxPreset('shield');
    pushCombatLog({
      category: 'condition',
      actorName: duel.defenderName,
      actorKind: defTok?.type === 'character' ? 'hero' : 'monster',
      actorColor: duel.defenderColor,
      summary: 'usou Reação: Esquiva Sobrenatural (dano do ataque reduzido à metade!)',
    });

    if (duel.pendingShieldEffects) startDuelEffects(duel);
    emitDuelState({
      ...duel,
      pendingShieldEffects:false,
      reactionUncannyDodgeApplied: true,
      defenderCanUncannyDodge: false,
      defenderCanShieldReaction: false,
      defenderReactionDismissed: true,
      situationalModifiers: [
        ...(duel.situationalModifiers || []),
        'Esquiva Sobrenatural (½ Dano)',
      ],
    });
  }, [emitDuelState, pushCombatLog, showTacticalAlert, updateCampaign]);

  const dismissDuelReaction = useCallback(() => {
    const duel = activeDuelRef.current;
    if (!duel) return;
    if (duel.pendingShieldEffects) startDuelEffects(duel);
    emitDuelState({
      ...duel,
      pendingShieldEffects:false,
      defenderReactionDismissed: true,
    });
  }, [emitDuelState]);

  const { setTokenElevation, triggerFallDamageCheck, rollFallDamageNow, useFeatherFallReaction, dismissFallDamagePrompt } = useFallDamage({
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
  });

  const clearInterruptedCombatPrompts = useCallback((duelId?: string) => {
    if (duelId && activeDuelRef.current?.id === duelId) emitDuelState(null);
  }, [emitDuelState]);

  const { finishOriginalCast, checkAndTriggerCounterspell, triggerCounterspellReaction, dismissCounterspellPrompt } = useCounterspell({
    campaignRef,
    roleRef,
    socketRef,
    updateCampaign,
    openManualRoll,
    sendRoll,
    pushCombatLog,
    counterspellPromptRef,
    pendingCounterspellActionRef,
    setCounterspellPrompt,
    clearInterruptedCombatPrompts,
  });
  resumeSpellRef.current = (id,effect) => {
    if (finishOriginalCast(id)) return;
    if (effect.kind === 'duel') {
      const d = effect.duel;
      if (d.hitSuccess && !d.defenderCanShieldReaction) startDuelEffects(d);
      emitDuelState({...d,pendingShieldEffects:d.defenderCanShieldReaction});
    } else {
      const map = campaignRef.current.maps.find(m => m.id === effect.mapId);
      if (!map) return;
      if (effect.kind === 'area') castAoEAbility(effect.choice,effect.x,effect.y,effect.angle,{skipCostAndEconomy:true,paidMapId:map.id});
      if (effect.kind === 'teleport') executeTeleportAbility(effect.choice,effect.x,effect.y,map.id);
      if (effect.kind === 'target') {
        const target = map.tokens.find(t => t.id === effect.targetId);
        if (target) startCombatDuel(effect.choice,target,{mapId:map.id,rounds:effect.rounds});
      }
    }
  };
  checkAndTriggerCounterspellRef.current = checkAndTriggerCounterspell;

  const dismissCutIn = useCallback(() => {
    if (cutInTimerRef.current) {
      window.clearTimeout(cutInTimerRef.current);
      cutInTimerRef.current = null;
    }
    setActiveCutIn(null);
  }, []);

  const dismissBlackFlash = useCallback(() => {
    if (blackFlashTimerRef.current) {
      window.clearTimeout(blackFlashTimerRef.current);
      blackFlashTimerRef.current = null;
    }
    setActiveBlackFlash(null);
  }, []);

  const dismissExecution = useCallback(() => {
    if (executionTimerRef.current) {
      window.clearTimeout(executionTimerRef.current);
      executionTimerRef.current = null;
    }
    setActiveExecution(null);
  }, []);

  const playBlackFlashLocal = useCallback(
    (evt: BlackFlashCinematicEvent, duel?: CombatDuelState) => {
      if (!evt || !evt.id) return;
      if (seenBlackFlashIdsRef.current.has(evt.id)) return;
      seenBlackFlashIdsRef.current.add(evt.id);
      if (seenBlackFlashIdsRef.current.size > 48) {
        const oldest = seenBlackFlashIdsRef.current.values().next().value;
        if (oldest) seenBlackFlashIdsRef.current.delete(oldest);
      }
      if (inLobbyRef.current) return;
      if (blackFlashTimerRef.current) {
        window.clearTimeout(blackFlashTimerRef.current);
        blackFlashTimerRef.current = null;
      }
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const location = campaignRef.current.maps.find(map => map.id === evt.mapId);
      const obscured = (id?: string) => {
        if (!duel || roleRef.current==='gm') return false;
        const t=location?.tokens.find(token=>token.id===id);
        return !t || t.isHidden || (location?.fogEnabled && !location.revealedCells?.includes(t.x+','+t.y));
      };
      setActiveBlackFlash({...evt,
        attackerName: obscured(duel?.attackerTokenId) ? '???' : evt.attackerName,
        targetName: obscured(evt.targetTokenId) ? '???' : evt.targetName,
      });
      try {
        soundEngine.playBlackFlashSfx();
      } catch {
        // Never allow Web Audio restrictions to block the visual Black Flash animation!
      }
      if (!reduced) triggerScreenShake('heavy');
      const curCamp = campaignRef.current;
      const m =
        curCamp.maps.find((mp) => mp.id === evt.mapId) ||
        curCamp.maps.find((mp) => mp.id === curCamp.activeMapId);
      const tok = evt.targetTokenId
        ? m?.tokens.find((t) => t.id === evt.targetTokenId)
        : undefined;
      if (tok && !reduced && !obscured(evt.targetTokenId)) {
        const cx = tok.x + (tok.size || 1) / 2;
        const cy = tok.y + (tok.size || 1) / 2;
        triggerShockwave(cx, cy, '#dc2626', 180, m?.id);
        window.setTimeout(() => triggerShockwave(cx, cy, '#050507', 120, m?.id), 90);
      }
      blackFlashTimerRef.current = window.setTimeout(() => {
        setActiveBlackFlash((cur) => (cur?.id === evt.id ? null : cur));
        blackFlashTimerRef.current = null;
      }, 1260);
    },
    [triggerScreenShake, triggerShockwave]
  );
  playBlackFlashLocalRef.current = playBlackFlashLocal;

  // Reveal on the same committed result the duel panel displays, including remote and safety reveals.
  useEffect(() => {
    if (inLobby || activeCutIn || activeDuel?.phase !== 'attack-result' ||
        !activeDuel.isCrit || !activeDuel.criticalRevealId) return;
    playBlackFlashLocal({
      id: activeDuel.criticalRevealId,
      attackerName: activeDuel.attackerName,
      attackerColor: activeDuel.attackerColor,
      targetName: activeDuel.defenderName,
      targetTokenId: activeDuel.defenderTokenId,
      mapId: campaignRef.current.maps.find(m=>m.tokens.some(t=>t.id===activeDuel.defenderTokenId))?.id ?? campaignRef.current.activeMapId,
      badgeLabel: activeDuel.d20Natural === 20 ? '20 NATURAL'
        : activeDuel.autoCritOnHit ? 'CRÍTICO AUTOMÁTICO' : 'ACERTO CRÍTICO',
      createdAt: Date.now(),
    }, activeDuel.hitSuccess ? activeDuel : undefined);
  }, [activeDuel, activeCutIn, inLobby, playBlackFlashLocal]);


  const clearMapBattleScars = useCallback(
    (mapId?: string) => {
      const curr = campaignRef.current;
      const targetId =
        mapId ||
        resolveViewedMapId(curr, roleRef.current, activeCharRef.current || undefined) ||
        curr.activeMapId;
      updateCampaign((prev) => ({
        ...prev,
        maps: prev.maps.map((m) => (m.id === targetId ? { ...m, battleScars: [] } : m)),
      }));
    },
    [updateCampaign]
  );

  const triggerUltimateCutIn = useCallback(
    (params: {
      kind?: CutInCinematicEvent['kind'];
      actorName: string;
      techniqueName: string;
      catchphrase?: string;
      color?: string;
      portraitUrl?: string;
      style?: CutInStylePreset;
      sfxPreset?: UltimateSfxPreset;
      sfxUrl?: string;
      domainTheme?: DomainThemePreset;
      activateDomain?: boolean;
      domainMapId?: string;
      domainDurationRounds?: number;
      domainMusicUrl?: string;
      casterCharacterId?: string;
      casterTokenId?: string;
    }) => {
      const curr = campaignRef.current;
      const isClash = Boolean(
        params.activateDomain &&
          curr.activeDomain &&
          curr.activeDomain.name.toLowerCase() !== params.techniqueName.toLowerCase()
      );
      const resolvedKind: CutInCinematicEvent['kind'] = isClash
        ? 'domain-clash'
        : params.activateDomain
          ? 'domain'
          : params.kind || 'ultimate';

      const targetMapId =
        params.domainMapId ||
        resolveViewedMapId(curr, roleRef.current, params.casterCharacterId || activeCharRef.current) ||
        curr.activeMapId;
      const color = params.color || '#38bdf8';
      const evt: CutInCinematicEvent = {
        id: `cutin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: resolvedKind,
        actorName: params.actorName,
        techniqueName: params.techniqueName,
        catchphrase: params.catchphrase,
        color,
        portraitUrl: params.portraitUrl,
        style: params.style,
        sfxPreset: params.sfxPreset,
        sfxUrl: params.sfxUrl,
        casterTokenId: params.casterTokenId,
        mapId: targetMapId,
        domainTheme: params.domainTheme,
        createdAt: Date.now(),
      };

      if (socketRef.current?.connected) {
        socketRef.current.emit('cinematic:cutin', evt);
      } else {
        if (cutInTimerRef.current) window.clearTimeout(cutInTimerRef.current);
        setActiveCutIn(evt);
        const resolvedAudioUrl = evt.sfxUrl ? resolveAssetUrl(evt.sfxUrl) : undefined;
        const defaultSfx: UltimateSfxPreset =
          evt.sfxPreset ||
          (evt.style === 'dimension-rift'
            ? 'dimension-rift'
            : evt.style === 'persona-slash'
              ? 'anime-slash'
              : evt.domainTheme === 'sonic'
                ? 'sonic-boom'
                : 'bass-drop');
        soundEngine.playUltimateSfx(defaultSfx, resolvedAudioUrl);
        cutInTimerRef.current = window.setTimeout(() => {
          setActiveCutIn((cur) => (cur?.id === evt.id ? null : cur));
          triggerScreenShake('heavy');
          const m = campaignRef.current.maps.find((mp) => mp.id === targetMapId);
          const tok =
            (evt.casterTokenId && m?.tokens.find((t) => t.id === evt.casterTokenId)) ||
            m?.tokens.find((t) => t.name === evt.actorName);
          if (tok) {
            const cx = tok.x + (tok.size || 1) / 2;
            const cy = tok.y + (tok.size || 1) / 2;
            triggerShockwave(cx, cy, color, 190);
            window.setTimeout(() => triggerShockwave(cx, cy, '#ffffff', 120), 120);
          }
        }, 3150);
      }

      if (params.activateDomain) {
        const nextDomain: ActiveDomainState = {
          id: `dom-${Date.now()}`,
          mapId: targetMapId,
          name: params.techniqueName,
          catchphrase: params.catchphrase,
          casterName: params.actorName,
          casterCharacterId: params.casterCharacterId,
          casterTokenId: params.casterTokenId,
          color,
          theme: params.domainTheme || 'sonic',
          portraitUrl: params.portraitUrl,
          musicUrl: params.domainMusicUrl,
          remainingRounds: params.domainDurationRounds,
        };
        updateCampaign((prev) => ({
          ...prev,
          activeDomain: nextDomain,
        }));
        pushCombatLog({
          category: 'spell',
          actorName: params.actorName,
          actorKind: params.casterCharacterId ? 'hero' : 'monster',
          actorColor: color,
          summary: isClash
            ? `CONFRONTO DE DOMÍNIOS! Sobrepor domínio com "${params.techniqueName}"!`
            : `expandiu o Domínio: "${params.techniqueName}"!`,
        });
      } else if (resolvedKind === 'ultimate') {
        pushCombatLog({
          category: 'spell',
          actorName: params.actorName,
          actorKind: params.casterCharacterId ? 'hero' : 'monster',
          actorColor: color,
          summary: `liberou Técnica Suprema: "${params.techniqueName}"!`,
        });
      }
    },
    [pushCombatLog, resolveAssetUrl, triggerScreenShake, triggerShockwave, updateCampaign]
  );
  triggerUltimateCutInRef.current = triggerUltimateCutIn;

  const dismissDomainExpansion = useCallback(() => {
    const curr = campaignRef.current;
    if (!curr.activeDomain) return;
    const domName = curr.activeDomain.name;
    updateCampaign((prev) => ({
      ...prev,
      activeDomain: null,
    }));
    pushCombatLog({
      category: 'system',
      actorName: 'Domínio',
      actorKind: 'system',
      summary: `O Domínio "${domName}" se dissipou.`,
    });
  }, [pushCombatLog, updateCampaign]);

  const editStage=useCallback((change:StageChange)=>{
    if(socketRef.current?.connected){
      socketRef.current.emit('spotlight:update',change,(ok:boolean)=>{
        if(!ok&&change.kind==='enter')void openAlertDialog('Os lugares mudaram ou já estão ocupados. Confira os retratos em cena antes de tentar novamente.','Em cena');
      });
      return;
    }
    const next=changeStage(campaignRef.current,rpSpotlightRef.current,change,true,'');
    rpSpotlightRef.current=next;
    setRpSpotlight(next);
  },[]);

  const enterRpSpotlight = useCallback((entry:Omit<RpSpotlightEntry,'id'|'updatedAt'>)=>{
    editStage({kind:'enter',expected:rpSpotlightRef.current[entry.slot]?.id,
      entry:{...entry,id:newEventId("spot"),updatedAt:Date.now()}});
  },[editStage]);

  const clearRpSpotlight=useCallback((side:'left'|'right'|'all'='all')=>{
    editStage({kind:'leave',side,expected:side==='all'?undefined:rpSpotlightRef.current[side]?.id});
  },[editStage]);

  const switchCharacterForm = useCallback(
    (characterId: string, formId: string) => {
      const curr = campaignRef.current;
      const ch = curr.characters.find((c) => c.id === characterId);
      if (!ch || !ch.forms || ch.forms.length === 0) return;
      const form = ch.forms.find((f) => f.id === formId);
      if (!form) return;

      const nextColor = form.tokenColor || ch.playerColor || ch.tokenColor;
      const nextFrame = form.frameStyle || ch.tokenFrameStyle || 'gold';
      const nextPortrait = form.portraitUrl || ch.portraitUrl;

      updateCampaign((prev) => ({
        ...prev,
        characters: prev.characters.map((c) =>
          c.id !== characterId
            ? c
            : {
                ...c,
                activeFormId: form.id,
                portraitUrl: nextPortrait,
                tokenColor: nextColor,
                playerColor: nextColor,
                tokenFrameStyle: nextFrame,
              }
        ),
        maps: prev.maps.map((m) => ({
          ...m,
          tokens: m.tokens.map((t) =>
            t.type === 'character' && t.referenceId === characterId
              ? {
                  ...t,
                  imageUrl: nextPortrait,
                  color: nextColor,
                  frameStyle: nextFrame,
                }
              : t
          ),
        })),
        combat: {
          ...prev.combat,
          combatants: prev.combat.combatants.map((cb) =>
            cb.type === 'character' && cb.referenceId === characterId
              ? {
                  ...cb,
                  imageUrl: nextPortrait,
                  color: nextColor,
                }
              : cb
          ),
        },
      }));

      // Dramatic Transformation Cut-In when switching to a non-default form (or if cinematicTransform is enabled)
      if (form.cinematicTransform ?? !form.isDefault) {
        triggerUltimateCutIn({
          kind: 'transform',
          actorName: ch.name,
          techniqueName: form.name,
          catchphrase: form.catchphrase,
          color: form.auraColor || nextColor,
          portraitUrl: nextPortrait,
          casterCharacterId: ch.id,
        });
      } else {
        soundEngine.playSfxPreset('magic');
      }

      pushCombatLog({
        category: 'condition',
        actorName: ch.name,
        actorKind: 'hero',
        actorColor: nextColor,
        summary: `assumiu a forma: ${form.name}${
          form.bonusAc || form.bonusSpeed
            ? ` (${[
                form.bonusAc ? `${form.bonusAc > 0 ? '+' : ''}${form.bonusAc} CA` : '',
                form.bonusSpeed ? `${form.bonusSpeed > 0 ? '+' : ''}${form.bonusSpeed}m` : '',
              ]
                .filter(Boolean)
                .join(', ')})`
            : ''
        }.`,
      });
    },
    [pushCombatLog, triggerUltimateCutIn, updateCampaign]
  );

  // Unified Consumable Handler (shared by PlayerActionHUD & CharacterSheetModal — enforces turn/Bonus Action/0 PV/Incapacitado, detects Mana vs HP, deducts ONLY on confirm!)
  const useConsumable = useCallback(
    (characterId: string, inventoryEntryId: string, itemId: string) => {
      const curr = campaignRef.current;
      const char = curr.characters.find((c) => c.id === characterId);
      if (!char) return;
      const itemDef = curr.compendium.items.find((i) => i.id === itemId);
      if (!itemDef) return;
      const invEntry = char.inventory.find((x) => x.id === inventoryEntryId);
      if (!invEntry || invEntry.quantity <= 0) {
        showTacticalAlert(`${char.name} não possui mais ${itemDef.name}!`);
        return;
      }

      const mapId = resolveViewedMapId(curr, roleRef.current, char.id);
      const charTok = curr.maps.find(m => m.id === mapId)?.tokens.find(t => t.type === 'character' && t.referenceId === char.id);
      const combat = combatOnMap(curr, mapId);
      const charCb = combat.active ? combat.combatants.find(cb => cb.referenceId === char.id && cb.type === 'character') : undefined;
      const turnKey = (state: CampaignState) => {
        const encounter = combatOnMap(state,mapId);
        return encounter.active ? encounter.round + '/' + encounter.combatants[encounter.currentTurnIndex]?.id : 'idle';
      };
      const validate = (state: CampaignState) => {
        const hero = state.characters.find(h => h.id === characterId);
        const token = state.maps.find(m => m.id === mapId)?.tokens.find(t => t.id === charTok?.id);
        const encounter = combatOnMap(state,mapId);
        const actor = encounter.combatants.find(cb => cb.id === charCb?.id);
        if (!hero || !hero.inventory.some(i => i.id === inventoryEntryId && i.itemId === itemId && i.quantity > 0)) return 'Consumível indisponível.';
        if (resolveViewedMapId(state,roleRef.current,hero.id) !== mapId || turnKey(state) !== turnKey(curr) || (charTok && !token)) return 'O mapa ou turno mudou. Selecione o consumível novamente.';
        if (hero.hp <= 0 || (token && token.hp <= 0) || isTokenIncapacitated(token || {hp:hero.hp,activeConditionIds:hero.activeConditionIds} as MapToken,hero,state.compendium.conditions)) return hero.name + ' está incapacitado.';
        if (encounter.active && roleRef.current !== 'gm' && (!actor || encounter.combatants[encounter.currentTurnIndex]?.id !== actor.id)) return 'Aguarde seu turno para usar o consumível.';
        if (encounter.active && actor?.bonusActionAvailable === false) return 'A Ação Bônus já foi gasta.';
        return '';
      };
      const unavailable = validate(curr);
      if (unavailable) { showTacticalAlert(unavailable); return; }

      const stats = computeCharacterStats(char, curr);
      const rawFormula = (itemDef.damageFormula || '').trim();
      const descDiceMatch = (itemDef.description || '').match(/\b(\d+d\d+(?:\s*[+-]\s*\d+)?)\b/i);
      const effectiveFormula = rawFormula || descDiceMatch?.[1] || '';
      const combinedText = `${itemDef.name} ${itemDef.damageType || ''} ${itemDef.description || ''}`;
      const isMpPotion =
        /mana|[ée]ter|\bpm\b|\bmp\b|energia arcana/i.test(`${itemDef.name} ${itemDef.damageType || ''}`) &&
        !/vida|\bpv\b|\bhp\b/i.test(itemDef.name);
      const isHpPotion =
        !isMpPotion &&
        (itemDef.damageType?.trim() ? /^cura$/i.test(itemDef.damageType.trim()) : /cura|recupera.{0,24}(vida|PV)|restaura.{0,24}(vida|PV)/i.test(combinedText));

      const damagingPotion = !isHpPotion && !isMpPotion && Boolean(itemDef.damageType?.trim()) &&
        /po[çc][ãa]o|elixir/i.test(itemDef.name + ' ' + itemDef.type);
      const commitConsumableUse = (rolledTotal?: number, rollRes?: ReturnType<typeof evaluateFormula>) => {
        // Re-check live inventory inside updater to prevent double-spend
        const reason = validate(campaignRef.current);
        if (reason) { showTacticalAlert(reason); return; }
        let consumedOk = false;
        updateCampaign((prev) => {
          const liveChar = prev.characters.find((c) => c.id === char.id);
          const liveInv = liveChar?.inventory.find((x) => x.id === inventoryEntryId);
          if (!liveChar || !liveInv || liveInv.quantity <= 0) return prev;
          consumedOk = true;
          const liveStats = computeCharacterStats(liveChar, prev);
          const nextMp =
            isMpPotion && rolledTotal && rolledTotal > 0
              ? Math.min(liveStats.maxMp, liveChar.mp + rolledTotal)
              : liveChar.mp;
          return {
            ...prev,
            characters: prev.characters.map((c) => {
              if (c.id !== char.id) return c;
              return {
                ...c,
                mp: nextMp,
                inventory: c.inventory
                  .map((x) => (x.id === inventoryEntryId ? { ...x, quantity: x.quantity - 1 } : x))
                  .filter((x) => x.quantity > 0),
              };
            }),
            combat:
              prev.combat.active && charCb
                ? {
                    ...prev.combat,
                    combatants: prev.combat.combatants.map((cb) =>
                      cb.id === charCb.id ? consumeCombatantEconomy(cb, 'Bônus') : cb
                    ),
                  }
                : prev.combat,
          };
        });
        if (!consumedOk) {
          showTacticalAlert(`${char.name} não possui mais ${itemDef.name}!`);
          return;
        }

        if (isHpPotion && rolledTotal && rolledTotal > 0) {
          window.setTimeout(() => {
            applyDamage(charTok?.id || char.id, rolledTotal, true, undefined, 'Cura');
            if (charTok) triggerSlashVfx(charTok.id, 'heal');
          }, 60);
          soundEngine.playSfxPreset('heal');
        } else if (damagingPotion && rolledTotal) {
          applyDamage(charTok?.id || char.id, rolledTotal, false, undefined, itemDef.damageType);
        } else if (isMpPotion) {
          soundEngine.playSfxPreset('magic');
          if (charTok) triggerSlashVfx(charTok.id, 'heal');
        } else {
          soundEngine.playSfxPreset('magic');
        }

        const resShort = campaignRef.current.settings.resourceShort || 'PM';
        const summaryText =
          isMpPotion && rolledTotal
            ? `usou ${itemDef.name} e recuperou +${rolledTotal} ${resShort}`
            : isHpPotion && rolledTotal
              ? `usou ${itemDef.name} e recuperou +${rolledTotal} PV`
              : `consumiu ${itemDef.name}`;

        pushCombatLog({
          category: isHpPotion || isMpPotion ? 'heal' : 'system',
          actorName: char.name,
          actorKind: 'hero',
          actorColor: char.playerColor || char.tokenColor,
          summary: summaryText,
        });

        sendRoll({
          rollerName: char.name,
          rollerRole: roleRef.current,
          rollerColor: char.playerColor || char.tokenColor,
          diceSkin: (char.diceSkin || 'emerald') as DiceSkin,
          title: `Consumível: ${itemDef.name}`,
          formula: rollRes ? rollRes.resolvedFormula : effectiveFormula || 'Consumível',
          individualRolls: rollRes ? rollRes.individualRolls : [],
          rolledDice: rollRes ? rollRes.rolledDice : [],
          total: rolledTotal || 0,
          damageTotal: rolledTotal,
          damageType: isMpPotion ? resShort : isHpPotion ? 'Cura' : itemDef.damageType,
          applied: Boolean(rolledTotal && (isHpPotion || damagingPotion)),
          isSecret: false,
          details: summaryText + (itemDef.description ? ` • ${itemDef.description}` : ''),
        });
        showTacticalAlert(`🧪 ${char.name} ${summaryText}!`);
      };

      if (effectiveFormula && /\d*d\d+/i.test(effectiveFormula)) {
        openManualRoll({
          title: itemDef.name,
          subtitle: isMpPotion
            ? `Recuperação de ${curr.settings.resourceName} (Ação Bônus)`
            : isHpPotion
              ? 'Poção de Cura (Ação Bônus)'
              : 'Consumível (Ação Bônus)',
          formula: effectiveFormula,
          displayFormula: formatFormulaForDisplay(effectiveFormula, stats, char),
          previewDice: buildPreviewDiceForFormula(effectiveFormula, 'normal'),
          rollerName: char.name,
          rollerColor: char.playerColor || char.tokenColor,
          diceSkin: (char.diceSkin || 'emerald') as DiceSkin,
          allowAdvantageToggle: false,
          advantageMode: 'normal',
          onExecute: () => {
            const res = evaluateFormula(effectiveFormula, stats, char);
            const total = Math.max(1, res.total);
            commitConsumableUse(total, res);
          },
        });
      } else {
        const flatTotal = effectiveFormula
          ? Math.max(1, evaluateFormula(effectiveFormula, stats, char).total)
          : undefined;
        commitConsumableUse(flatTotal);
      }
    },
    [applyDamage, openManualRoll, pushCombatLog, sendRoll, showTacticalAlert, triggerSlashVfx, updateCampaign]
  );

  const hasGmPrivilege = role === 'gm' || isGmHostSession;

  return (
    <CampaignBindingsProvider
      value={{
        campaign: viewedCampaign,
        savedCampaigns,
        refreshSavedCampaigns,
        savedHeroes,
        refreshSavedHeroes,
        saveCharacterToVault,
        deleteSavedHero,
        importSavedHeroIntoCampaign,
        claimCampaignCharacter,
        lastSavedHeroFeedback,
        isRemoteTunnelSession,
        inLobby,
        setInLobby,
        loading,
        isConnected,
        recovery,
        dismissRecovery: () => setRecovery(prev => prev?.phase === 'back' ? null : prev),
        leaveLink: () => {
          resetLocalEphemeralState();
          setInLobby(true);
          setServerUrl('');
          serverUrlRef.current = '';
        },
        connectedClients,
        connectedPlayers,
        runGmCommand: async (command: GmTableCommand) => {
          try {
            if (roleRef.current !== 'gm') throw new Error('Apenas o mestre pode fazer isso.');
            const socket = socketRef.current;
            if (socket?.connected) {
              const before=campaignRef.current;
              const error = await socket.timeout(5000).emitWithAck('gm:table-command', { ...command, campaignId: campaignRef.current.id });
              if (error) throw new Error(String(error));
              if(command.kind==='deploy'||command.kind==='travel')pushUndoSnapshot(before,true);
            } else if (command.kind==='deploy'&&!socket&&!serverUrlRef.current) {
              updateCampaign(prev=>placeGroup(prev,command));
            } else if (command.kind === 'challenge' && !serverUrlRef.current) {
              applyChallengeCommand(campaignRef.current, command);
              updateCampaign(prev => applyChallengeCommand(prev, command));
            } else if (command.kind === 'quest-complete' && !serverUrlRef.current) {
              updateCampaign(prev => completeQuest(prev, command.questId));
            } else if (command.kind === 'correct' && !serverUrlRef.current) {
              updateCampaign(prev => correctVitality(prev, command.entryId, command.revision, command.amount));
            } else throw new Error('A sala está desconectada.');
          } catch (error) {
            if(command.kind==='deploy'||command.kind==='travel'||command.kind==='vault-balance'||command.kind==='vault-access')throw error;
            await openAlertDialog(error instanceof Error ? error.message : 'Verifique a conexão e o histórico.', 'Comando da mesa');
          }
        },
        serverUrl,
        setServerUrl,
        networkAddresses,
        publicTunnel,
        startPublicTunnel,
        stopPublicTunnel,
        resolveAssetUrl,
        myPlayerId,
        myPlayerName,
        setMyPlayerName,
        myPlayerColor,
        setMyPlayerColor,
        myCharacter,
        viewedMapId,
        theme,
        setTheme,
        role,
        setRole,
        hasGmPrivilege,
        activeCharacterId,
        setActiveCharacterId,
        targetTokenId,
        setTargetTokenId,
        advantageMode,
        setAdvantageMode,
        secretRoll,
        setSecretRoll,
        activeHandout,
        handoutCount: handouts.length,
        dismissHandout,
        latestRollForOverlay,
        dismissRollOverlay,
        recentRollToasts,
        dismissRollToast,
        pendingManualRoll,
        openManualRoll,
        cancelManualRoll,
        executeManualRoll,
        activeAmbientName,
        activeThemeBanner,
        pings,
        tokenSpeeches,
        emitTokenSpeech,
        tempDrawings,
        emitTempDrawing,
        clearMapDrawings,
        activePointers,
        emitPointerMove,
        emitPointerHide,
        activeSkillCheck,
        requestSkillCheck,
        submitSkillCheckResult,
        dismissSkillCheck,
        pendingRequests,
        pendingHeroJoinRequest,
        heroJoinFeedback,
        clearHeroJoinFeedback,
        cancelHeroJoinRequest,
        sendPlayerRequest,
        resolvePlayerRequest,
        requestToast,
        activeReward,
        grantCardReward,
        dismissReward,
        floatingVfx,
        slashVfx,
        triggerSlashVfx,
        mapBannerName,
        dismissMapBanner,
        pendingAttackChoice,
        setPendingAttackChoice,
        spendNpcMana,
        tacticalAlert,
        showTacticalAlert,
        opportunityPrompt,
        opportunityQueueCount: opportunityQueue.length,
        triggerOpportunityPrompt,
        enqueueOpportunityPrompts,
        performCombatManeuver,
        toggleHeroInspiration,
        adjustHeroInspiration,
        spendHeroInspiration,
        useChargedItemAbility,
        useConsumable,
        rerollDuelAttackWithInspiration,
        rerollSaveWithInspiration,
        acceptFailedSaveTarget,
        startTacticalSavePrompt,
        triggerDuelShieldReaction,
        triggerDuelUncannyDodgeReaction,
        dismissDuelReaction,
        fallDamagePrompt,
        setTokenElevation,
        triggerFallDamageCheck,
        rollFallDamageNow,
        useFeatherFallReaction,
        dismissFallDamagePrompt,
        counterspellPrompt,
        triggerCounterspellReaction,
        dismissCounterspellPrompt,
        activeCutIn,
        triggerUltimateCutIn,
        dismissCutIn,
        activeBlackFlash,
        dismissBlackFlash,
        activeExecution,
        dismissExecution,
        clearMapBattleScars,
        dismissDomainExpansion,
        switchCharacterForm,
        sceneView,
        sceneCommand: async (command: import('../shared/interlude').SceneCommand) => {
          const socket = socketRef.current;
          if (!socket?.connected) return false;
          try { return await socket.timeout(5000).emitWithAck('scene:command', command); }
          catch { return false; }
        },
        rpSpotlight,
        enterRpSpotlight,
        clearRpSpotlight,
        pixelStrike, strikeReels,
        activeDuel,
        startCombatDuel,
        rollDuelAttack,
        rollDuelDamage,
        advanceDuelPhase,
        dismissDuel,
        initiativeCeremony,
        showInitiativeCeremony,
        startCombatFromMap,
        activeSavePrompt,
        rollSavePromptTarget,
        rollAllPendingSaveTargets,
        applySavePromptDamages,
        dismissSavePrompt,
        triggerTrapOnToken,
        triggerAoESavePrompt,
        setCharacterConcentration,
        chatMessages,
        unreadChatCount,
        sendChatMessage,
        markChatRead,
        createNewCampaign,
        loadSavedCampaign,
        deleteSavedCampaign,
        enterTableAsPlayer,
        updateCampaign,
        moveTokensLive,
        setLocallyDraggedTokenIds,
        deleteCharacter,
        rollDeathSave,
        setDeathSaveManual,
        assistDeathSave,
        gmResolveDeathSave,
        activeSecretPassage,
        triggerSecretPassage,
        dismissSecretPassage,
        moveTokensToMap,
        useBossLegendaryResistance,
        sendParcel: async parcel=>{
          const socket=socketRef.current;
          if(!socket?.connected || !isConnected)throw Error('Reconecte à mesa antes de entregar.');
          let reason:string|null;
          try{reason=await socket.timeout(7000).emitWithAck('parcel:send',parcel);}
          catch{throw Error('A confirmação não chegou. Confira a Crônica antes de tentar novamente.');}
          if(reason)throw Error(reason);
          soundEngine.playSfxPreset('coin');
        },
        claimChest: (claim: LootClaim) => {
          const socket = socketRef.current;
          if (socket?.connected) socket.emit('loot:claim', claim, (ok: boolean) => {
            if (ok) soundEngine.playSfxPreset('coin');
            else showTacticalAlert('Este espólio já foi recolhido ou está indisponível.');
          });
          else if (roleRef.current === 'gm' && !serverUrlRef.current) updateCampaign(s => claimLoot(s, claim, myCharacter?.id));
          else showTacticalAlert('Reconecte à mesa para recolher o espólio.');
        },
        claimTreasureMarker,
        sendRoll,
        quickRollFormula,
        rollCharacterAction,
        pushCombatLog,
        awardXp,
        castAoEAbility,
        executeCombatJump,
        executeTeleportAbility,
        applyDamage,
        activeRestBanner,
        dismissRestBanner,
        partyRest,
        projectileVfx,
        screenShakeActive,
        screenShakeIntensity,


        autoCameraFocus,
        setAutoCameraFocus,
        shockwaves,
        triggerShockwave,
        triggerScreenShake,
        cameraFocusSignal,
        broadcastCameraFocus,
        activeMvpSummary,
        dismissMvpSummary,
        endCombatWithSummary,
        setCharacterNextAttackOverride,
        canUndo: undoCount > 0,
        undoCount,
        undoLastAction,
        sendHandout,
        triggerSound,
        playCharacterTheme,
        announceBoss,
        sendPing,
        resetCampaign,
        importCampaign,
      }}
    >
      {children}
    </CampaignBindingsProvider>
  );
};
