import { type SurfaceTrigger } from '../../shared/groundSurface';
import type { GmTableCommand } from '../../shared/types';
import type { StartCombatOptions } from '../../shared/combatInitiative';
import type { RollAdvantageMode } from '../../shared/rulesEngine';
import type {
  ActionEconomyCost,
  BlackFlashCinematicEvent,
  BossBannerState,
  CampaignState,
  CampaignSummary,
  CardRewardNotification,
  Character,
  ChatMessageEntry,
  CombatDuelState,
  PixelStrikeCue,
  CombatLogEntry,
  CombatMvpSummary,
  ConnectedPlayerInfo,
  CounterspellPrompt,
  CutInCinematicEvent,
  CutInStylePreset,
  DomainThemePreset,
  ExecutionCinematicEvent,
  FallDamagePrompt,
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
  RollLogEntry,
  RpSpotlightEntry,
  RpSpotlightState,
  SavedHeroEntry,
  SecretPassageAlert,
  SkillCheckRequest,
  TacticalSavePrompt,
  ThemeMode,
  TokenSpeechEvent,
  UltimateSfxPreset,
  UserRole,
} from '../../shared/types';

export interface RestBannerState {
  id: string;
  kind: 'short' | 'long';
  summary: string;
  affectedCount: number;
}

export interface MapPing {
  canConfirm?:boolean; confirmed?:boolean; answers?:string[];
  route?:import('../../shared/mapRoute').Waypoint[];
  signal?: 'danger'|'inspect'|'rally'|'route';
  id: string;
  mapId: string;
  x: number;
  y: number;
  color: string;
  sender: string;
}

export interface NetworkAddress {
  name: string;
  address: string;
  url: string;
  roomCode: string;
}

export type FloatingCombatVfx = import('../../shared/impact').Impact & {id:string};

export interface ThemeMusicBanner {
  id: string;
  characterName: string;
  characterColor: string;
  title: string;
}

export interface SlashVfxEvent {
  shoveAngle?:number;
  id: string;
  tokenId: string;
  kind: 'hit' | 'miss' | 'block' | 'heal';
}

export interface CampaignContextValue {
  sceneView: import('../../shared/interlude').SceneView | null;
  sceneCommand: (command: import('../../shared/interlude').SceneCommand) => Promise<boolean>;
  campaign: CampaignState;
  savedCampaigns: CampaignSummary[];
  refreshSavedCampaigns: () => Promise<void>;
  savedHeroes: SavedHeroEntry[];
  refreshSavedHeroes: () => Promise<void>;
  saveCharacterToVault: (char: Character, opts?: { silent?: boolean }) => Promise<boolean>;
  deleteSavedHero: (heroId: string) => Promise<void>;
  importSavedHeroIntoCampaign: (hero: Character) => void;
  claimCampaignCharacter: (characterId: string, transfer?: boolean) => void;
  lastSavedHeroFeedback: { id: string; name: string; syncedAt: string } | null;
  isRemoteTunnelSession: boolean;
  inLobby: boolean;
  setInLobby: (v: boolean) => void;
  loading: boolean;
  isConnected: boolean;
  recordingStatus?:import('../../shared/recording').RecordingStatus|null;
  recordingRequest?:import('../../shared/recording').RecordingRequest;
  vaultSaveFailed?:boolean;
  retrySave?:()=>Promise<boolean>;
  recovery: import('../../shared/sessionRecovery').Recovery | null;
  dismissRecovery: () => void;
  leaveLink: () => void;
  connectedClients: number;
  connectedPlayers: ConnectedPlayerInfo[];
  runGmCommand: (command: GmTableCommand) => Promise<void>;
  serverUrl: string;

  networkAddresses: NetworkAddress[];
  publicTunnel: { status: 'idle' | 'starting' | 'active' | 'error'; url: string; error?: string };
  startPublicTunnel: () => Promise<void>;
  stopPublicTunnel: () => Promise<void>;
  resolveAssetUrl: (url?: string) => string;

  // Player identity & color
  myPlayerId: string;
  myPlayerName: string;
  setMyPlayerName: (name: string) => void;
  myPlayerColor: string;
  setMyPlayerColor: (color: string) => void;
  myCharacter: Character | undefined;
  viewedMapId: string;

  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  role: UserRole;
  setRole: (role: UserRole) => void;
  hasGmPrivilege: boolean;
  activeCharacterId: string;
  setActiveCharacterId: (id: string) => void;
  targetTokenId: string | null;
  setTargetTokenId: (id: string | null) => void;
  advantageMode: RollAdvantageMode;
  setAdvantageMode: (mode: RollAdvantageMode) => void;
  secretRoll: boolean;
  setSecretRoll: (v: boolean) => void;

  // Overlays & VFX
  handoutCount: number;
  clueReceipts:import('../../shared/types').ClueReceipt[];
  markClueOpen:(id:string)=>void;
  activeHandout: HandoutPayload | null;
  dismissHandout: () => void;
  latestRollForOverlay: RollLogEntry | null;
  dismissRollOverlay: () => void;
  recentRollToasts: RollLogEntry[];
  dismissRollToast: (id: string) => void;
  pendingManualRoll: PendingManualRoll | null;
  openManualRoll: (req: Omit<PendingManualRoll, 'id'>) => void;
  cancelManualRoll: () => void;
  executeManualRoll: (chosenMode?: RollAdvantageMode, optionalDc?: number) => void;
  activeAmbientName: string | null;
  listenToRoom:()=>void;
  pendingAid:import('../../shared/aid').AidChoice|null;
  cancelAid:()=>void;
  confirmAid:(q:import('../../shared/aid').AidRequest)=>Promise<string>;
  chooseLight:(q:import('../../shared/carriedLight').LightChoice)=>Promise<string>;
  checkFloor:(path:import('../../shared/traps').FloorPath)=>boolean;
  disarmTrap:(q:import('../../shared/traps').TrapCheck)=>Promise<import('../../shared/traps').TrapResult>;
  interactDoor:(cmd:import('../../shared/door').DoorCommand)=>Promise<import('../../shared/door').DoorResult>;
  activeThemeBanner: ThemeMusicBanner | null;
  pings: MapPing[];
  tokenSpeeches: Record<string, TokenSpeechEvent & {waiting:number}>;
  emitTokenSpeech: (payload: Omit<TokenSpeechEvent, 'id' | 'createdAt'>, confirm?: (ok:boolean)=>void) => void;
  tempDrawings: MapDrawingStroke[];
  emitTempDrawing: (stroke: Omit<MapDrawingStroke, 'id' | 'createdAt'>) => void;
  clearMapDrawings: (mapId: string) => void;
  activePointers: Record<string, MapPointerState>;
  emitPointerMove: (mapId: string, xPct: number, yPct: number) => void;
  emitPointerHide: () => void;
  activeSkillCheck: SkillCheckRequest | null;
  requestSkillCheck: (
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
  ) => void;
  submitSkillCheckResult: (res:import('../../shared/requestedCheck').CheckAttempt)=>void;
  excuseSkillCheck: (heroId:string)=>void;
  dismissSkillCheck: () => void;
  pendingRequests: PlayerRequest[];
  pendingHeroJoinRequest: PlayerRequest | null;
  heroJoinFeedback: { status: 'approved' | 'rejected'; message: string } | null;
  clearHeroJoinFeedback: () => void;
  cancelHeroJoinRequest: () => void;
  sendPlayerRequest: (type: PlayerRequest['type'], label: string, note?: string) => void;
  resolvePlayerRequest: (requestId: string, approved: boolean) => void;
  requestToast: { id: string; label: string; approved: boolean } | null;
  activeReward: CardRewardNotification | null;
  grantCardReward: (reward: Omit<CardRewardNotification, 'id'>) => void;
  dismissReward: () => void;
  floatingVfx: FloatingCombatVfx[];
  slashVfx: SlashVfxEvent[];
  triggerSlashVfx: (tokenId: string, kind: 'hit' | 'miss' | 'block' | 'heal') => void;
  mapBannerName: string | null;
  dismissMapBanner: () => void;

  // Combat Duel, Tactical Turn Economy, Opportunity Attacks & Initiative Ceremony
  pendingAttackChoice: PendingAttackChoice | null;
  setPendingAttackChoice: (choice: PendingAttackChoice | null) => void;
  tacticalAlert: { id: string; message: string } | null;
  spendNpcMana: (npcId: string | undefined, cost?: number) => Promise<boolean>;
  showTacticalAlert: (message: string) => void;
  opportunityPrompt: OpportunityAttackPrompt | null;
  opportunityQueueCount: number;
  triggerOpportunityPrompt: (prompt: OpportunityAttackPrompt | null, expectedId?:string) => void;
  enqueueOpportunityPrompts: (prompts: OpportunityAttackPrompt[]) => void;
  performCombatManeuver: (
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
  ) => void;
  toggleHeroInspiration: (characterId: string) => void;
  adjustHeroInspiration: (characterId: string, delta: number) => void;
  spendHeroInspiration: (characterId: string, mode?: 'advantage' | 'reroll') => void;
  useChargedItemAbility: (characterId: string, inventoryEntryId: string) => void;
  useConsumable: (characterId: string, inventoryEntryId: string, itemId: string) => void;
  rerollDuelAttackWithInspiration: () => void;
  rerollSaveWithInspiration: (tokenId: string) => void;
  acceptFailedSaveTarget: (tokenId: string) => void;
  startTacticalSavePrompt: (params: {
    conditionSeries?: TacticalSavePrompt['conditionSeries'];
    kind: TacticalSavePrompt['kind'];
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
    casterTokenId?: string;
    casterName?: string;
    requiresConcentration?: boolean;
    singleTargetOnly?: boolean;
    tokens: MapToken[];
  }) => void;
  triggerDuelShieldReaction: () => void;
  triggerDuelUncannyDodgeReaction: () => void;
  dismissDuelReaction: () => void;
  fallDamagePrompt: FallDamagePrompt | null;
  setTokenElevation: (mapId: string, tokenId: string, nextElevationMeters: number) => void;
  triggerFallDamageCheck: (tokenId: string, mapId?: string, reason?: string) => void;
  rollFallDamageNow: () => void;
  useFeatherFallReaction: (casterId: string) => void;
  dismissFallDamagePrompt: () => void;
  counterspellPrompt: CounterspellPrompt | null;
  triggerCounterspellReaction: (reactorTokenId: string) => void;
  dismissCounterspellPrompt: (pass?: {promptId:string;tokenId?:string}) => void;
  activeCutIn: CutInCinematicEvent | null;
  triggerUltimateCutIn: (params: {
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
  }) => void;
  dismissCutIn: () => void;
  activeBlackFlash: BlackFlashCinematicEvent | null;
  dismissBlackFlash: () => void;
  activeExecution: ExecutionCinematicEvent | null;
  dismissExecution: () => void;
  clearMapBattleScars: (mapId?: string) => void;
  dismissDomainExpansion: () => void;
  switchCharacterForm: (characterId: string, formId: string) => void;
  rpSpotlight: RpSpotlightState;
  enterRpSpotlight: {
    (entry: Omit<RpSpotlightEntry, 'id' | 'updatedAt'>):void;
    (entry: RpSpotlightEntry, confirm:(ok:boolean)=>void):void;
  };
  clearRpSpotlight: (slot?: 'left' | 'right' | 'all') => void;
  pixelStrike: PixelStrikeCue | null;
  strikeReels: PixelStrikeCue[];
  pendingRollId: string | null;
  activeDuel: CombatDuelState | null;
  startCombatDuel: (choice: PendingAttackChoice, defenderToken: MapToken) => void;
  rollDuelAttack: () => void;
  rollDuelDamage: () => void;
  advanceDuelPhase: (phase: CombatDuelState['phase']) => void;
  dismissDuel: () => void;
  initiativeCeremony: InitiativeCeremonyState | null;
  showInitiativeCeremony: (ceremony: InitiativeCeremonyState | null) => void;
  startCombatFromMap: (options?: StartCombatOptions) => void;

  // Phase 2: Unified Hybrid Save Prompts (Traps, AoE, Concentration) & RP Chat / Whispers
  spellReview?: import('./useSpellSwitch').SpellSwitchRequest;
  activeSavePrompt: TacticalSavePrompt | null;
  rollSavePromptTarget: (tokenId: string) => void;
  rollAllPendingSaveTargets: (scope?:{promptId:string;absentOnly?:boolean}) => void;
  applySavePromptDamages: () => void;
  dismissSavePrompt: () => void;
  triggerTrapOnToken: (markerId: string, token: MapToken) => void;
  triggerAoESavePrompt: (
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
  ) => void;
  setCharacterConcentration: (characterId: string, spellName: string | null) => void;
  chatMessages: ChatMessageEntry[];
  unreadChatCount: number;
  unreadChatIds: ReadonlySet<string>;
  sendChatMessage: (
    text: string,
    recipientName?: string,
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
  ) => Promise<string|null>;
  markChatRead: (ids:string[]) => void;

  // Lobby Actions
  createNewCampaign: (params: {
    name: string;
    description: string;
    coverUrl?: string;
    gmName?: string;
    attributePointBudget?: number;
    maxTrainedSkills?: number;
  }) => Promise<void>;
  loadSavedCampaign: (id: string) => Promise<boolean>;
  deleteSavedCampaign: (id: string) => Promise<void>;
  enterTableAsPlayer: (params: {
    targetServerUrl: string;
    listedSession?: string;
    signal?: AbortSignal;
    playerName: string;
    playerColor: string;
  }) => Promise<void>;

  // Gameplay Actions
  updateCampaign: (updater: (prev: CampaignState) => CampaignState, turnStep?:1|-1) => void;
  moveTokensLive: (
    mapId: string,
    moves: Array<{ id: string; x: number; y: number }>,
    flushNow?: boolean
  ) => void;
  setLocallyDraggedTokenIds: (ids: string[]) => void;
  deleteCharacter: (characterId: string) => void;
  rollDeathSave: (characterId: string) => void;
  setDeathSaveManual: (
    characterId: string,
    patch: Partial<Character['deathSaves']> & { hp?: number }
  ) => void;
  assistDeathSave: (helperCharacterId: string, targetCharacterId: string) => void;
  gmResolveDeathSave: (
    characterId: string,
    mode: 'stabilize' | 'save-full' | 'revive-1' | 'revive-full'
  ) => void;
  activeSecretPassage: SecretPassageAlert | null;
  triggerSecretPassage: (markerId: string, token?: MapToken) => void;
  dismissSecretPassage: () => void;
  crossSecretPassage: (q:import('../../shared/passage').Crossing)=>Promise<string>;
  useBossLegendaryResistance: (tokenId:string,stamp:string) => Promise<boolean>;
  sendParcel: (parcel: import('../../shared/parcel').Parcel) => Promise<void>;
  claimChest: (claim: import('../../shared/lootClaims').LootClaim) => void;
  claimTreasureMarker: (markerId:string,choice?:import('../../shared/collectTreasure').TreasureChoice)=>Promise<import('../../shared/collectTreasure').TreasureReply>;
  sendRoll: (entry: Omit<RollLogEntry, 'id' | 'timestamp'>) => void;
  quickRollFormula: (
    title: string,
    formula: string,
    rollerName?: string | {id:string;name:string},
    damageFormula?: string,
    damageType?: string,
    difficulty?: number,
    beforeRoll?: () => Promise<boolean>,
    tray?: { characterId?:string }
  ) => void;
  rollCharacterAction: (params: {
    weaponItemId?: string;
    characterId: string;
    title: string;
    attackFormula?: string;
    damageFormula?: string;
    damageType?: string;
    range?: string;
    actionCost?: ActionEconomyCost;
    saveSkillId?: string;
    saveDcFormula?: string;
    costMp?: number;
    costResourceId?: string;
    chargedInventoryEntryId?: string;
    applyConditionId?: string;
    conditionDurationRounds?: number;
    aoeShape?: 'sphere' | 'cone' | 'line' | 'cube';
    aoeSizeMeters?: number;
    aoeColor?: string;
    aoePersistent?: boolean;
    sourceAbilityId?: string;
    aoeTargetFilter?: PendingAttackChoice['aoeTargetFilter'];
    isTeleport?: boolean;
    teleportRequiresSight?: boolean;
    teleportAoeOrigin?: 'departure' | 'arrival';
    isWeaponAttack?: boolean;
    critRange?: number;
    critMultiplier?: number;
    extraBonus?: number;
    extraDice?: string[];
  }) => void;
  pushCombatLog: (entry: Omit<CombatLogEntry, 'id' | 'timestamp'>) => void;
  awardXp: (characterIds: string[] | 'all', amount: number) => void;
  castAoEAbility: (
    choice: PendingAttackChoice,
    originX: number,
    originY: number,
    angleDeg: number,
    options?: { skipCostAndEconomy?: boolean }
  ) => void;
  executeCombatJump: (choice: PendingAttackChoice, x: number, y: number) => boolean;
  executeTeleportAbility: (
    choice: PendingAttackChoice,
    targetX: number,
    targetY: number
  ) => void;
  applyDamage: (
    targetTokenId: string,
    amount: number,
    isHeal?: boolean,
    rollId?: string,
    damageType?: string,
    applyConditionId?: string,
    conditionDurationRounds?: number,
    isCrit?: boolean,
    options?: {
      duelImpactId?: string;
      suppressExecution?: boolean;
      skipRevivePenalty?: boolean;
      surfaceTrigger?: SurfaceTrigger;
      tick?: import('../../shared/turnTicks').TickSource;
      eventId?: string;
      mapId?:string; sourceTokenId?:string; sourceCharacterId?:string;
        healerCharacterId?: string;
      killerName?: string;
      killerColor?: string;
      killerPortraitUrl?: string;
    }
  ) => void;
  activeRestBanner: RestBannerState | null;
  dismissRestBanner: () => void;

  projectileVfx: MapProjectileVfx[];
  screenShakeActive: boolean;
  screenShakeIntensity: 'none' | 'light' | 'heavy';
  autoCameraFocus: boolean;
  setAutoCameraFocus: (enabled: boolean) => void;
  shockwaves: Array<{ id: string; mapId: string; x: number; y: number; color: string; sizePx?: number }>;
  triggerShockwave: (
    x: number,
    y: number,
    color?: string,
    sizePx?: number,
    explicitMapId?: string
  ) => void;
  triggerScreenShake: (intensity?: 'light' | 'heavy') => void;
  cameraFocusSignal: { id: string; mapId: string; x: number; y: number; label?: string } | null;
  broadcastCameraFocus: (x: number, y: number, label?: string) => void;
  activeMvpSummary: CombatMvpSummary | null;
  dismissMvpSummary: () => void;
  endCombatWithSummary: (expire?:string[]) => void;
  setCharacterNextAttackOverride: (
    characterId: string,
    override: 'advantage' | 'disadvantage' | null
  ) => void;
  canUndo: boolean;
  undoCount: number;
  undoLastAction: () => void;
  sendHandout: (handout: Omit<HandoutPayload, 'id' | 'sentAt'>) => Promise<string>;
  triggerSound: (payload: {
    action: 'ambient' | 'sfx' | 'stop-ambient';
    transitionMs?: number;
    presetKey: string;
    name: string;
    customUrl?: string;
  }) => void;
  playCharacterTheme: (char: Character, transitionMs?:number) => void;
  announceBoss: (boss: BossBannerState | null) => void;
  sendRoute:(mapId:string,points:import('../../shared/mapRoute').Waypoint[])=>Promise<number>;
  confirmSignal:(id:string)=>void;
  sendPing: (mapId: string, x: number, y: number, color: string, signal?:MapPing['signal']) => void;
  resetCampaign: () => Promise<void>;
  importCampaign: (next: CampaignState) => Promise<void>;
}
