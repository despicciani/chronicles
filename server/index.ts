import {resolveShove,preserveShove,type ShoveCommand} from '../src/shared/shove';
import {giveAid,preserveAid,type AidRequest} from '../src/shared/aid';
import {resolveHide,preserveStealth,type HideCommand} from '../src/shared/stealth';
import {changeCarriedLight,preserveCarriedLights,type LightChoice} from '../src/shared/carriedLight';
import {ClueDesk} from './clueDesk';
import {spotMarkers} from '../src/shared/spotMarkers';
import {stepOnTraps,disarm,type TrapCheck,type TrapResult,type FloorPath} from '../src/shared/traps';
import {operateDoor,preserveDoors,type DoorCommand,type DoorResult} from '../src/shared/door';
import { RoomMusic } from '../src/shared/roomMusic';
import {SignalReceipts} from '../src/shared/mapSignals';
import {impactInitiative} from '../src/shared/impactInitiative';
import {impactMap,originalToken,authorityKey,recordedImpact} from '../src/shared/impactTarget';
import {editBattle,rememberBattle} from '../src/shared/battleArchive';
import {payBattle} from '../src/shared/battleRewards';
import {creditImpact,reviseCredit,finalizeReport} from './battleRecord';
import { advanceTimers, normalizeTimers } from '../src/shared/effectClock';
import { validWave } from '../src/shared/surfaceWave';
import { acceptsStep,sameDestination,firstVisit,participant,conditionChecks,rainAtTurnStart } from '../src/shared/turnResolution';
import { turnTicks,tickReceipt, type TickSource } from '../src/shared/turnTicks';
import { groundSurface,surfaceFormula,surfaceSummary, type SurfaceTrigger } from '../src/shared/groundSurface';
import {heroSeat,matchingHero} from '../src/shared/heroSeat';
import {playerInitiative,privateTurnId} from '../src/shared/initiativeVisibility';
import {changeStage,stageView,type StageChange} from '../src/shared/spotlight';
import {reactions} from '../src/shared/speech';
import type {TokenSpeechEvent} from '../src/shared/types';
import {audience,visibleMessage} from '../src/shared/chat';
import {hideImpactNumbers, impactOf, type Impact} from '../src/shared/impact';
import { completedStrike, areaStrike, saveStrike } from '../src/shared/weaponRules';
import { completeQuest } from '../src/shared/partyRewards';
import {resolveRescue,type RescuePlan} from '../src/shared/rescue';
import { deathSaveCheck,deathRoll } from '../src/shared/deathSaveCheck';
import {takeTreasure,preserveTreasure,type TreasureReply,type TreasureChoice} from '../src/shared/collectTreasure';
import { expireTokenConditions } from '../src/shared/flight';
import {counterspellBlock} from '../src/shared/counterspell';
import {applyDuelEffects,decideDefense,type DefenseChoice} from '../src/shared/duelDefense';
import {landWithFeather,fallQueueView,fallTarget,fallDice,fallRoll} from '../src/shared/featherFall';
import { npcMana, npcManaError } from '../src/shared/npcMana';
import {criticalMultiplier,criticalThreshold} from '../src/shared/criticalDice';
import { duelParticipantsChanged, duelUnavailable } from '../src/shared/duelAvailability';
import {changeFocus,focusChanges,focusEffects} from '../src/shared/focusChanges';
import {changeStoryClock,roundClocks} from '../src/shared/storyClock';
import {crossPassage,passageInfo,type Crossing} from '../src/shared/passage';
import {controlsMiniature,opportunityPair,opportunityView,travelInterruption} from '../src/shared/opportunityMap';
import {travelParty} from '../src/shared/partyTravel';
import {deployGroup} from '../src/shared/encounter';
import { addLateCombatants } from '../src/shared/lateCombatants';
import {SessionRecorder} from './sessionRecorder';
import type {RecordingCommand,RecordingReply} from '../src/shared/recording';
import { TABLE_VERSION, compatibleVersion } from '../src/shared/version';
import {validRoute,routeVisible} from '../src/shared/mapRoute';
import {computeDarknessLitCells} from '../src/shared/mapLighting';
import {resolveViewedMapId} from '../src/shared/rulesEngine';
import {inspireDuel} from '../src/shared/duelInspiration';
import {inspireSave} from '../src/shared/saveInspiration';
import { clearSavedCondition } from '../src/shared/endTurnTests';
import { legendarySaveSnapshot, usesSaveVerdict, settleSaveTarget, trackSaveConditions, waitsForInspiration, resolveLegendaryResistance, saveController } from '../src/shared/tacticalSaves';
import { mergeEditedValue, mergeSheetChanges } from '../src/shared/sheetPatch';
import {mergeMapChanges} from '../src/shared/mapPatch';
import { mergeCombatEdit, mergePausedCombats, preserveNewCombatants, switchCombatMap, type CombatPatchBase } from '../src/shared/mapCombat';
import { SavePromptQueue, originalTarget, saveHistoryEntry, upsertSaveHistory, type SavePromptChange } from '../src/shared/savePromptQueue';
import { criticalCinematic } from '../src/shared/criticalCinematic';
import { transferParcel, VAULT_ID, vaultStock, type Parcel } from '../src/shared/parcel';
import {resolveCamp} from '../src/shared/campRest';
import { claimLoot, type LootClaim } from '../src/shared/lootClaims';
import {checkRoster,excuseCheck,resolveRequestedCheck,type CheckAttempt} from '../src/shared/requestedCheck';
import { applyChallengeCommand, recordChallengeRoll } from '../src/shared/skillChallenge';
import { concealHealth, playerHistory } from '../src/shared/combatOutcome';
import { correctVitality } from '../src/shared/vitalityCorrection';
import type { GmTableCommand, VitalityRecord } from '../src/shared/types';
import express from 'express';
import http from 'node:http';
import dgram from 'node:dgram';
import {independentCampaign,validCampaignImport} from './campaignImport';
import {atomicWriteFile,recoverCampaignFiles,saveCampaignFile} from './campaignFiles';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import cors from 'cors';
import { Server,type Socket } from 'socket.io';
import { Tunnel, bin as cloudflaredBin, install as installCloudflared } from 'cloudflared';
import { createBlankCampaign, createStarterCampaign } from '../src/shared/starterSeed';
import {
  applyBg3ReviveActionPenalty,
  applyCharacterRestToState,
  compareInitiativeOrder,
  computeCharacterStats,
  computeConcentrationDc,
  consumeCombatantEconomy,
  encodeRoomCode,
  evaluateFormula,
  findNearestFreeGridCell,
  getCharacterAttacksPerAction,
  getCombatantActionsRemaining,
  getConditionExtraEconomy,
  isTokenNameHiddenFromPlayers,
  normalizeHeroCharacter,
  resolveDamageWithAffinities,
  describeDamage,
  syncCampaignDerivedCharacterStats,
} from '../src/shared/rulesEngine';
import {
  BattleScar,
  BattleScarKind,
  BlackFlashCinematicEvent,
  BossBannerState,
  CampaignState,
  CampaignSummary,
  CardRewardNotification,
  Character,
  ChatMessageEntry,
  Combatant,
  CombatDuelState,
  CombatLogEntry,
  ConnectedPlayerInfo,
  CounterspellPrompt,
  CutInCinematicEvent,
  ExecutionCinematicEvent,
  FallDamagePrompt,
  HandoutPayload,

  MapPointerState,
  OpportunityAttackPrompt,
  PlayerRequest,
  RollLogEntry,
  RpSpotlightState,
  SavedHeroEntry,
  SkillCheckRequest,
  TacticalSavePrompt,
} from '../src/shared/types';

import { Interlude, publicDraft, type SceneCommand, type Memory } from '../src/shared/interlude';
const interlude = new Interlude();
const PORT = Number(process.env.PORT || 3001);
const DISCOVERY_UDP_PORT = Number(process.env.DISCOVERY_UDP_PORT || 3002);
const DATA_DIR = process.env.CHRONICLES_DATA_DIR
  ? path.resolve(process.env.CHRONICLES_DATA_DIR)
  : path.resolve(process.cwd(), 'server', 'data');
const CAMPAIGNS_DIR = path.join(DATA_DIR, 'campaigns');
const CHARACTERS_DIR = path.join(DATA_DIR, 'characters');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const LEGACY_DATA_FILE = path.join(DATA_DIR, 'campaign-state.json');
const ACTIVE_ID_FILE = path.join(DATA_DIR, 'active-campaign.txt');
const DIST_DIR = process.env.CHRONICLES_DIST_DIR
  ? path.resolve(process.env.CHRONICLES_DIST_DIR)
  : path.resolve(process.cwd(), 'dist');

let campaignState: CampaignState = createStarterCampaign();
const falls: FallDamagePrompt[] = [];
function broadcastFalls(){
  recording.event('falls',p=>falls.map(f=>p.fall(f)),true);
  const master=fallQueueView(falls,true),player=fallQueueView(falls,false);
  for(const [id,peer] of io.sockets.sockets)peer.emit('fall:prompt',isSocketGm(id)?master:player);
}
const recentFalls=new Set<string>();
function pruneFalls(){
  const length=falls.length;
  for(let i=length-1;i>=0;i--)if(!fallTarget(campaignState,falls[i]))falls.splice(i,1);
  if(falls.length!==length)broadcastFalls();
}
let opportunityQueue: OpportunityAttackPrompt[] = [];
let spellOwner = '';
const paidSpellEffects = new Map<string,{owner:string; effect:NonNullable<CounterspellPrompt['paidEffect']>}>();
let liveDuel: CombatDuelState | null = null;
type CombatDamagePayload = {
  mapId?:string;
  sourceTokenId?:string; sourceCharacterId?:string;
  duelImpactId?: string;
  targetTokenId: string;
  amount: number;
  isHeal?: boolean;
  rollId?: string;
  damageType?: string;
  applyConditionId?: string;
  conditionDurationRounds?: number;
  isCrit?: boolean;
  eventId?: string;
  healerCharacterId?: string;
  killerName?: string;
  killerColor?: string;
  killerPortraitUrl?: string;
  suppressExecution?: boolean;
  skipRevivePenalty?: boolean;
  surfaceTrigger?: SurfaceTrigger;
  tick?: TickSource;
};
let pendingDamage: {payload:CombatDamagePayload;receipt:NonNullable<CombatLogEntry["duelRoll"]>;entry:RollLogEntry}|undefined;
let pendingImpact:{duelId:string;impact:Impact;mapId?:string}|undefined;
function sendImpact(impact:Impact,mapId?:string){
  const tok=impactMap(campaignState,impact.tokenId,mapId)?.tokens.find(t=>t.id===impact.tokenId);
  const template=tok?.type==='monster'?campaignState.compendium.monsters.find(m=>m.id===tok.referenceId)
    :tok?.type==='npc'?campaignState.npcs.find(n=>n.id===tok.referenceId):undefined;
  const conceal=tok?.hideHpFromPlayers ?? template?.hideHpFromPlayers;
  for(const [sid,client] of io.sockets.sockets){
    const gm=isSocketGm(sid);
    if(mapId&&resolveViewedMapId(campaignState,gm?'gm':'player',connectedPlayers.get(sid)?.characterId)!==mapId)continue;
    if(tok?.isHidden&&!gm)continue;
    client.emit('floating:vfx',conceal&&!gm?hideImpactNumbers(impact):impact);
  }
}
let duelClaimed: string | false = false;
let rollRequest = '';
function clearRollClaim() {
  if (duelClaimed) io.emit('duel:pending', null);
  duelClaimed = false;
  rollRequest = '';
}
let counterspellClaimed: string | false = false;
let liveCounterspell: CounterspellPrompt | null = null;
let lastSaveFailed=false;
let vaultOnlyFailure=false;
const localMonitors=new Set<string>();
function reportSave(failed:boolean,vaultOnly=false){
  if(lastSaveFailed===failed&&vaultOnlyFailure===vaultOnly)return;
  lastSaveFailed=failed;
  vaultOnlyFailure=vaultOnly;
  for(const id of localMonitors)io.to(id).emit('storage:failed',failed,vaultOnly);
}
let saveQueue: Promise<void> = Promise.resolve();
let activeSkillCheck: SkillCheckRequest | null = null;
const pendingSaveClaims = new Map<string, string>();
let tacticalSaveQueue = new SavePromptQueue();
let activeRpSpotlight: RpSpotlightState = { left: null, right: null };
let pendingRequests: PlayerRequest[] = [];
// Imported sheets and private notes belong to the requester and active hosts.
function syncRequests(id:string){
  const member=connectedPlayers.get(id);
  const list=gmHostSocketIds.has(id)?pendingRequests:
    member&&!member.inLobby?pendingRequests.filter(req=>req.requesterPlayerId===member.playerId):[];
  io.to(id).emit('request:list',list);
}
function publishRequests(){
  for(const id of connectedPlayers.keys())syncRequests(id);
}
function answerRequest(req:PlayerRequest,result:object){
  for(const [id,member] of connectedPlayers){
    if(gmHostSocketIds.has(id)||member.playerId===req.requesterPlayerId)io.to(id).emit('request:resolved',result);
  }
}
const activePointers = new Map<string, MapPointerState>();
const signalReceipts=new SignalReceipts();
const connectedPlayers = new Map<string, ConnectedPlayerInfo>();
// A patch acknowledges the last snapshot the editor actually saw. Keep a high-water
// mark per target so an unrelated hit never freezes another character's sheet.
function recordVitality(){
  const revision=(campaignState.vitalityRevision??0)+1;
  campaignState={...campaignState,vitalityRevision:revision};
  return {revision,at:Date.now()};
}
const recentDeathSaveAuthority = new Map<string, { socketId: string; at: number; revision:number }>();
const appliedDuelImpacts = new Set<string>();
const recentDamageAuthority = new Map<
  string,
  { tokenId: string; mapId?:string; charId?: string; revision:number; revivedOnOwnTurn?: boolean; revivedOutOfTurn?: boolean; at: number }
>();
const recentMoveAuthority = new Map<string, { mapId: string; x: number; y: number; socketId: string; at: number }>();
const deletedVaultHeroIds = new Set<string>();
const lastSyncedVaultHash = new Map<string, string>();
const gmHostSocketIds = new Set<string>();
const roomMusic=new RoomMusic();
const clueDesk=new ClueDesk();
const knownLetters=new Map<string,Set<string>>();
function syncLetters(sid:string){
  const peer=io.sockets.sockets.get(sid);
  const member=connectedPlayers.get(sid);
  if(!peer||!member)return;
  const inbox=clueDesk.inbox(member);
  const known=knownLetters.get(sid);
  const ids=inbox.map(h=>h.id);
  peer.emit('handout:sync',ids,inbox.filter(h=>!known?.has(h.id)));
  knownLetters.set(sid,new Set(ids));
}
function sendReceipts(){
  const members=[...connectedPlayers.values()];
  const receipts=clueDesk.receipts(members);
  for(const m of members)if(m.role==='gm'&&!m.inLobby)io.to(m.socketId).emit('handout:receipts',receipts);
}
function refreshLetters(){
  for(const sid of connectedPlayers.keys())syncLetters(sid);
  sendReceipts();
}
function clearLetters(){
  clueDesk.clear();
  knownLetters.clear();
  refreshLetters();
}
let gmRoomOpen = false;
let roomSession = '';
function openRoom() {
  if (!gmRoomOpen) roomSession = crypto.randomUUID();
  gmRoomOpen = true;
}
let gmDisconnectTimer: ReturnType<typeof setTimeout> | null = null;

function isLoopbackRequest(req: express.Request): boolean {
  if (isExternalTunnelRequest(req)) return false;
  const remoteIp = String(req.socket.remoteAddress || '');
  return remoteIp === '127.0.0.1' || remoteIp === '::1' || remoteIp === '::ffff:127.0.0.1';
}

function isSocketGm(socketId: string): boolean {
  return gmHostSocketIds.has(socketId) || connectedPlayers.get(socketId)?.role === 'gm';
}

const ALLOWED_UPLOAD_EXTS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.mp3',
  '.ogg',
  '.wav',
  '.m4a',
]);

function sanitizeUploadExt(filename: string): string | null {
  const ext = path.extname(filename || '').toLowerCase();
  return ALLOWED_UPLOAD_EXTS.has(ext) ? ext : null;
}

/**
 * Projects `CampaignState` for a specific viewer socket so non-GM players NEVER receive
 * GM notes, hidden traps/secrets, unrevealed tokens, other players' whispers, secret rolls,
 * or NPC secret notes over the network.
 */
function initiativeViewers(state:CampaignState,viewer?:{characterId?:string;playerId?:string}){
  const ids=new Set<string>();
  if(viewer?.characterId)ids.add(viewer.characterId);
  if(viewer?.playerId)for(const c of state.characters||[])if(c.ownerPlayerId===viewer.playerId)ids.add(c.id);
  return ids;
}

function seesMapToken(t:CampaignState['maps'][number]['tokens'][number],viewers:Set<string>){
  if(!t.isHidden)return true;
  if(t.type==='character' && t.referenceId && viewers.has(t.referenceId))return true;
  if(t.controlledByCharacterId && viewers.has(t.controlledByCharacterId))return true;
  return (t.visibleToCharacterIds||[]).some(id=>viewers.has(id));
}

function sanitizeCampaignForPlayer(
  state: CampaignState,
  viewer?: { playerId?: string; playerName?: string; characterId?: string; characterName?: string }
): CampaignState {
  const viewerPlayerId = viewer?.playerId;
  const viewerCharIds=initiativeViewers(state,viewer);
  const privateNpcs=new Map((state.npcs || []).filter(n=>!n.revealedToPlayers).map(n=>[n.id,n]));

  return {
    ...state,
    battleBooks: undefined,
    battleReports:state.battleReports?.map(report=>({...report,reward:report.reward?.paid?
      {eligible:[],participants:[],paid:report.reward.paid}:undefined})),
    combatLog: playerHistory(state),
    pausedMapCombats: undefined,
    savedEncounters: [],
    gmNotes: [],
    rollLog: (state.rollLog || []).filter((r) => !r.isSecret),
    chatLog: (state.chatLog || []).filter(msg=>visibleMessage(msg,viewerPlayerId)),
    npcs: (state.npcs || [])
      .filter((n) => n.revealedToPlayers)
      .map((n) => ({
        ...n,
        secretNotes: '',
      })),
    maps: (state.maps || []).map((m) => ({
      ...m,
      gmMarkers: (m.gmMarkers || []).filter(
        (gm) =>
          gm.revealed ||
          (gm.visibleToCharacterIds || []).some((cid) => viewerCharIds.has(cid))
      ),
      tokens: (m.tokens || []).filter(t=>seesMapToken(t,viewerCharIds)).map(t=>{
        // Private diary entries are omitted, so resolve their display settings here.
        const npc=t.type==='npc' && t.referenceId ? privateNpcs.get(t.referenceId) : undefined;
        if(!npc)return t;
        return {...t,
          hideNameFromPlayers:t.hideNameFromPlayers ?? npc.hideNameFromPlayers,
          hideHpFromPlayers:t.hideHpFromPlayers ?? npc.hideHpFromPlayers,
          hideAcFromPlayers:t.hideAcFromPlayers ?? npc.hideAcFromPlayers ??
            (npc.disposition==='Hostil' ? !state.settings.showEnemyAcToPlayers : undefined),
        };
      }),
    })),
    combat: state.combat ? playerInitiative(state,viewerCharIds)
      : state.combat,
  };
}

function sanitizeCampaignForSocket(state: CampaignState, socketId: string): CampaignState {
  if (isSocketGm(socketId)) return state;
  return sanitizeCampaignForPlayer(state, connectedPlayers.get(socketId));
}

function sendStage(id:string,force=false){
  const s=io.sockets.sockets.get(id);
  if(!s)return;
  const view=stageView(campaignState,activeRpSpotlight,isSocketGm(id),connectedPlayers.get(id)?.playerId||'');
  const key=JSON.stringify(view);
  if(force||key!==s.data.stageKey){
    s.data.stageKey=key;
    s.emit('spotlight:updated',view);
  }
}

function reactionHero(sid:string){
  const member=connectedPlayers.get(sid);
  if(!member||member.inLobby)return;
  return campaignState.characters.find(h=>h.id===member.characterId&&h.ownerPlayerId===member.playerId)?.id;
}

function sendReactions(sid:string){
  const peer=io.sockets.sockets.get(sid);
  if(!peer)return;
  const hero=reactionHero(sid);
  const queue=isSocketGm(sid)?opportunityQueue:
    opportunityQueue.map(p=>opportunityView(campaignState,p,hero)).filter(Boolean);
  peer.emit('opportunity:queue',queue);
}

function publishReactions(){
  recording.event('opportunities',p=>p.opportunities(opportunityQueue),true);
  for(const sid of io.sockets.sockets.keys())sendReactions(sid);
}

function canReact(sid:string,p:OpportunityAttackPrompt){
  const pair=opportunityPair(campaignState,p);
  return !!pair&&(isSocketGm(sid)||controlsMiniature(pair.source,reactionHero(sid)));
}

function checkTravel(movers:{source:string;tokenId:string;heroId?:string}[]){
  const message=travelInterruption(movers,{falls,reactions:opportunityQueue,
    counterspell:!!liveCounterspell&&!liveCounterspell.resolved,paid:paidSpellEffects.size>0});
  if(message)throw Error(message);
}

// An attack may be waiting on a die, inspiration or a reaction while the GM
// replaces a miniature. Never let a late reveal reopen that attack.
const interruptedDuels = new Set<string>();
function interruptDuel(duel: CombatDuelState) {
  interruptedDuels.add(duel.id);
  if (interruptedDuels.size > 512) interruptedDuels.delete(interruptedDuels.values().next().value!);
  recording.event('duel.interrupt',p=>({id:p.id(duel.id)}));
  io.emit('duel:interrupted',duel.id);
  if (liveDuel?.id === duel.id) {
    liveDuel = null;
    pendingDamage = undefined;
    pendingImpact = undefined;
    clearRollClaim();
  }
  if (liveCounterspell?.duelId === duel.id ||
      (liveCounterspell?.paidEffect?.kind === 'duel' && liveCounterspell.paidEffect.duel.id === duel.id)) {
    liveCounterspell = null;
    counterspellClaimed = false;
    spellOwner = '';
    io.emit('counterspell:prompt',null);
  }
  publishDuel(liveDuel);
}

function showSaveStrike(_entry:CombatLogEntry,prompt:TacticalSavePrompt){
  const cue=saveStrike(prompt,campaignState);
  if(cue)io.emit('cinematic:strong-hit',cue);
}

// An optimistic edit needs an echo when another snapshot has replaced it
// locally in transit, even if the server merged every edited field as sent.
function sendSnapshot(peer:Socket,identity?:{identified:string;session:string}){
  const revision=(peer.data.snapshotRevision??0)+1;
  peer.data.snapshotRevision=revision;
  peer.emit('campaign:updated',sanitizeCampaignForSocket(campaignState,peer.id),identity,revision);
}

function broadcastCampaignUpdated(excludeSocketId?: string): void {
  if(falls.length)pruneFalls();
  if(tacticalSaveQueue.current && tacticalSaveQueue.reconcile(campaignState,(prompt,removed)=>{
    for(const tokenId of removed)pendingSaveClaims.delete(prompt.id+'/'+tokenId);
    const row=saveHistoryEntry(prompt);
    const history=campaignState.combatLog||[];
    campaignState={...campaignState,combatLog:prompt.targets.length
      ? upsertSaveHistory(history,row) : history.filter(e=>e.id!==row.id)};
  },showSaveStrike)){
    publishSave(tacticalSaveQueue.current);
    schedulePersistState(100);
  }
  if (liveDuel && !appliedDuelImpacts.has(liveDuel.id) && duelParticipantsChanged(campaignState,liveDuel)) {
    interruptDuel(liveDuel);
  }
  const pending = liveCounterspell?.paidEffect;
  if (pending?.kind === 'duel' && !liveCounterspell?.resolved && duelParticipantsChanged(campaignState,pending.duel)) {
    interruptDuel(pending.duel);
  }
  if(clueDesk.reconcile(campaignState))refreshLetters();
  if(opportunityQueue.length){
    opportunityQueue=opportunityQueue.filter(p=>!!opportunityPair(campaignState,p));
    publishReactions();
  }
  if(activeRpSpotlight.left||activeRpSpotlight.right){
    activeRpSpotlight=stageView(campaignState,activeRpSpotlight,true,'');
    for(const sid of connectedPlayers.keys())sendStage(sid);
  }
  recording.capture();
  for (const [sid, s] of io.sockets.sockets) {
    if (excludeSocketId && sid === excludeSocketId) continue;
    sendSnapshot(s);
  }
}

function sanitizeSkillCheckForSocket(
  check: SkillCheckRequest | null,
  socketId: string
): SkillCheckRequest | null {
  if (!check || !check.hideDc || isSocketGm(socketId)) return check;
  return {
    ...check,
    dc: 0,
    results: check.results.map((r) => ({ ...r, passed: false })),
  };
}

function broadcastSkillCheck(): void {
  recording.event('check',p=>activeSkillCheck?p.check(activeSkillCheck):null,true);
  for (const [sid, s] of io.sockets.sockets) {
    s.emit('check:updated', sanitizeSkillCheckForSocket(activeSkillCheck, sid));
  }
}

function closeRoom(reason:string) {
  if (!gmRoomOpen || gmHostSocketIds.size) return;
  if (gmDisconnectTimer) clearTimeout(gmDisconnectTimer);
  gmDisconnectTimer = null;
  gmRoomOpen = false;
  roomSession = '';
  broadcastEphemeralReset();
  io.emit('room:closed', {reason});
}

const pendingCriticals = new Set<ReturnType<typeof setTimeout>>();
function scheduleCritical(event: BlackFlashCinematicEvent) {
  const timer = setTimeout(() => {
    pendingCriticals.delete(timer);
    io.emit('cinematic:blackflash', event);
  }, 680);
  pendingCriticals.add(timer);
}

function broadcastEphemeralReset(): void {
  void recording.stop();
  for (const timer of pendingCriticals) clearTimeout(timer);
  pendingCriticals.clear();
  io.emit('table:reset');
  clearLetters();
  roomMusic.clear();
  io.emit('music:resume',null);
  interlude.reset();
  io.emit('scene:view', null);
  activeSkillCheck = null;
  tacticalSaveQueue = new SavePromptQueue();
  activeRpSpotlight = { left: null, right: null };
  pendingRequests = [];
  activePointers.clear();
  signalReceipts.clear();
  recentDeathSaveAuthority.clear();
  pendingSaveClaims.clear();
  paidSpellEffects.clear();
  falls.length = 0;
  recentFalls.clear();
  appliedDuelImpacts.clear();
  recentDamageAuthority.clear();
  recentMoveAuthority.clear();
  io.emit('check:updated', null);
  publishSave(null);
  io.emit('request:list', []);
  io.emit('spotlight:updated', activeRpSpotlight);
  io.emit('pointer:bulk', []);
  pendingImpact=undefined;
  pendingDamage=undefined;
  liveDuel = null;
  clearRollClaim();
  liveCounterspell = null;
  counterspellClaimed = false;
  spellOwner = '';
  publishDuel(null);
  opportunityQueue = [];
  io.emit('opportunity:queue', opportunityQueue);
  io.emit('fall:prompt', null);
  io.emit('counterspell:prompt', null);
  io.emit('cinematic:cutin', null);
}

/**
 * When a non-GM player submits a `campaign:patch`, re-attach all GM-only hidden entities
 * (gmNotes, unrevealed NPCs & secretNotes, hidden tokens, unrevealed gmMarkers, hidden combatants)
 * that were intentionally omitted from that player's sanitized view.
 */
function preserveGmSecretsOnPlayerPatch(
  incoming: CampaignState,
  authoritative: CampaignState,
  viewer?:{characterId?:string;playerId?:string}
): CampaignState {
  const incomingNpcById = new Map((incoming.npcs || []).map((n) => [n.id, n]));
  const mergedNpcs = (authoritative.npcs || []).map((authNpc) => {
    const inc = incomingNpcById.get(authNpc.id);
    if (!inc) return authNpc;
    return {
      ...inc,
      secretNotes: authNpc.secretNotes,
      hideNameFromPlayers:authNpc.hideNameFromPlayers,
      hideHpFromPlayers:authNpc.hideHpFromPlayers,
      hideAcFromPlayers:authNpc.hideAcFromPlayers,
      mp: authNpc.mp,
      maxMp: authNpc.maxMp,
      revealedToPlayers: authNpc.revealedToPlayers,
    };
  });

  const incomingMaps = new Map((incoming.maps || []).map(m => [m.id, m]));
  const mergedMaps = authoritative.maps.map(authMap => {
    const incMap = incomingMaps.get(authMap.id);
    if (!incMap) return authMap;
    // A player snapshot must never turn inherited visibility into a permanent override.
    const originalTokens=new Map(authMap.tokens.map(t=>[t.id,t]));
    const tokens=(incMap.tokens || []).map(t=>{
      const original=originalTokens.get(t.id);
      if(original?.type!=='npc')return t;
      return {...t,
        hideNameFromPlayers:original.hideNameFromPlayers,
        hideHpFromPlayers:original.hideHpFromPlayers,
        hideAcFromPlayers:original.hideAcFromPlayers,
      };
    });
    const incTokenIds = new Set(tokens.map(t=>t.id));
    const missingHiddenTokens = (authMap.tokens || []).filter(
      (t) => t.isHidden && !incTokenIds.has(t.id)
    );
    // A stale sheet patch must not revoke someone else's private discovery.
    const originals=new Map((authMap.gmMarkers||[]).map(m=>[m.id,m]));
    const markers=(incMap.gmMarkers||[]).map(m=>{
      const original=originals.get(m.id);
      // preserveDoors compares revisions below to protect action costs.
      return !original||original.kind==='door'||original.kind==='trap'?m:original;
    });
    const incMarkerIds = new Set(markers.map(m=>m.id));
    const missingHiddenMarkers = (authMap.gmMarkers || []).filter(
      (gm) => !gm.revealed && !incMarkerIds.has(gm.id)
    );
    return {
      ...incMap,
      name: authMap.name,
      soundSources: authMap.soundSources,
      tokens: [...tokens, ...missingHiddenTokens],
      gmMarkers: [...markers, ...missingHiddenMarkers],
    };
  });

  const authCombatants = authoritative.combat?.combatants || [];
  const projected=playerInitiative(authoritative,initiativeViewers(authoritative,viewer));
  const authVisible=projected.combatants.filter(cb=>cb.id!==privateTurnId);
  const known=new Set(authVisible.map(cb=>cb.id));
  const sawPrivateTurn=incoming.combat?.combatants.some(cb=>cb.id===privateTurnId);
  const incCombatants=(incoming.combat?.combatants||[]).filter(cb=>cb.id!==privateTurnId);
  const hasPrivate=authVisible.length!==authCombatants.length||sawPrivateTurn;

  const expiredTokens = new Map<string, string[]>();
  const expiredHeroes = new Map<string, string[]>();
  const refreshCombatantForTurnStart = (
    cb: Combatant,
    roundAdvanced: boolean,
    nextRound: number
  ): Combatant => {
    const baseCb = roundAdvanced ? { ...cb, reactionAvailable: true } : cb;
    const allTokens = mergedMaps.find(m=>m.id===authoritative.activeMapId)?.tokens??[];
    const charForCb =
      baseCb.type === 'character'
        ? (incoming.characters || []).find((c) => c.id === baseCb.referenceId)
        : undefined;
    const {kept:effects,ended}=advanceTimers(normalizeTimers(authoritative,baseCb.effects || []));
    const removed=ended.flatMap(e=>e.conditionId?[e.conditionId]:[]);
    if (removed.length) {
      if (charForCb) expiredHeroes.set(charForCb.id,removed);
      else if (cb.tokenId) expiredTokens.set(cb.tokenId,removed);
    }
    const curCondIds = (
      baseCb.type === 'character'
        ? charForCb?.activeConditionIds || []
        : allTokens.find((t) => t.id === baseCb.tokenId)?.activeConditionIds || []).filter(id => !removed.includes(id));
    const extraEcon = getConditionExtraEconomy(curCondIds, incoming);
    const maxActs = Math.max(0, 1 + extraEcon.extraActions);
    const maxBon = 1 + extraEcon.extraBonusActions;

    let refreshed: Combatant = {
      ...baseCb,
      effects,
      remainingMoveMeters: charForCb ? computeCharacterStats({ ...charForCb, activeConditionIds: curCondIds }, incoming).speed : baseCb.speedMeters ?? 9,
      actionsRemaining: maxActs,
      actionAvailable: maxActs > 0,
      bonusActionsRemaining: maxBon,
      bonusActionAvailable: maxBon > 0,
      reactionAvailable: roundAdvanced ? true : baseCb.reactionAvailable !== false,
      disengaged: false,
      dodging: false,
      extraAttacksRemaining: 0,
      readyAction: null,
      pendingOpeningCost: null,
      pendingOpeningIsWeaponAttack: false,
      revivedLostActionPending: false,
      deathSaveRolledThisTurn: false,
    };

    if (baseCb.pendingOpeningCost && nextRound === 1) {
      const attacksPerAction = charForCb ? getCharacterAttacksPerAction(charForCb) : 1;
      refreshed = {
        ...consumeCombatantEconomy(refreshed, baseCb.pendingOpeningCost, {
          isWeaponAttack: Boolean(baseCb.pendingOpeningIsWeaponAttack),
          attacksPerAction,
        }),
        pendingOpeningCost: null,
        pendingOpeningIsWeaponAttack: false,
      };
    }

    if (baseCb.revivedLostActionPending) {
      refreshed = {
        ...refreshed,
        actionsRemaining: 0,
        actionAvailable: false,
        extraAttacksRemaining: 0,
        revivedLostActionPending: false,
      };
    }

    return refreshed;
  };

  let mergedCombat = incoming.combat;
  if (incoming.combat && hasPrivate) {
    // Keep the GM's actual order, even for tied rolls or manually placed cards.
    const edits=new Map(incCombatants.map(cb=>[cb.id,cb]));
    const combinedCombatants=authCombatants.map(cb=>known.has(cb.id)?edits.get(cb.id)??cb:cb);
    const prior=authoritative.combat.revisitedTurns?.filter(k=>!known.has(k.slice(k.indexOf('/')+1)))??[];
    const recent=incoming.combat.revisitedTurns?.filter(k=>known.has(k.slice(k.indexOf('/')+1)))??[];
    mergedCombat={...incoming.combat,privateSuccessor:undefined,revisitedTurns:[...prior,...recent]};
    const authPrevIdx = Math.max(
      0,
      Math.min(Math.max(0, authCombatants.length - 1), authoritative.combat?.currentTurnIndex || 0)
    );
    const authActiveCb = authCombatants[authPrevIdx];
    const authVisibleIdx = authVisible.findIndex(cb=>cb.id===authActiveCb?.id);
    const authCbById = new Map(authCombatants.map((cb) => [cb.id, cb]));

    const playerIntendedTurnAdvance = Boolean(
      authoritative.combat?.active &&
        incoming.combat.active &&
        authActiveCb &&
        (!sawPrivateTurn||projected.privateSuccessor) &&
        authVisibleIdx >= 0 &&
        (incoming.combat.combatants[incoming.combat.currentTurnIndex]?.id !== authActiveCb.id ||
          incoming.combat.round !== authoritative.combat.round)
    );

    if (playerIntendedTurnAdvance && authActiveCb) {
      const curMergedIdx = combinedCombatants.findIndex((cb) => cb.id === authActiveCb.id);
      const baseIdx = curMergedIdx >= 0 ? curMergedIdx : authPrevIdx;
      const expectedNextVisIdx = (authVisibleIdx + 1) % Math.max(1, authVisible.length);
      const isForward = sawPrivateTurn ||
        incoming.combat.round > (authoritative.combat?.round || 1) ||
        incoming.combat.currentTurnIndex === expectedNextVisIdx;
      const step = isForward ? 1 : -1;

      let resolvedNextIdx = baseIdx + step;
      let resolvedNextRound = authoritative.combat?.round || 1;
      if (resolvedNextIdx >= combinedCombatants.length) {
        resolvedNextIdx = 0;
        resolvedNextRound += 1;
      } else if (resolvedNextIdx < 0) {
        resolvedNextIdx = Math.max(0, combinedCombatants.length - 1);
        resolvedNextRound = Math.max(1, resolvedNextRound - 1);
      }

      const revisiting = authoritative.combat.revisitedTurns?.includes(resolvedNextRound + '/' + combinedCombatants[resolvedNextIdx]?.id);
      const roundAdvanced = !revisiting && step === 1 && resolvedNextRound > (authoritative.combat?.round || 1);
      const playerTargetedVisCb = incoming.combat.combatants[incoming.combat.currentTurnIndex];
      const trueNextCb = combinedCombatants[resolvedNextIdx];

      const fixedCombatants = combinedCombatants.map((cb, idx) => {
        // If player skipped over a hidden combatant and speculatively refreshed the next visible combatant,
        // restore that visible combatant's pre-turn economy from authoritative state until its real turn!
        if (
          playerTargetedVisCb &&
          trueNextCb &&
          playerTargetedVisCb.id !== trueNextCb.id &&
          cb.id === playerTargetedVisCb.id
        ) {
          const orig = authCbById.get(cb.id);
          if (orig) {
            return roundAdvanced ? { ...orig, reactionAvailable: true } : orig;
          }
        }
        if (!revisiting && step === 1 && idx === resolvedNextIdx) {
          // Always ensure the newly active combatant (including hidden beasts/monsters!) receives fresh turn economy
          if (!known.has(cb.id) || (playerTargetedVisCb && playerTargetedVisCb.id !== cb.id)) {
            return refreshCombatantForTurnStart(cb, roundAdvanced, resolvedNextRound);
          }
          // Even if visible and matched, ensure reactionAvailable reflects true authoritative roundAdvance
          return roundAdvanced ? { ...cb, reactionAvailable: true } : cb;
        }
        return roundAdvanced ? { ...cb, reactionAvailable: true } : cb;
      });

      mergedCombat = {
        ...mergedCombat,
        round: resolvedNextRound,
        currentTurnIndex: resolvedNextIdx,
        combatants: fixedCombatants,
      };
    } else if (authoritative.combat?.active && incoming.combat.active && authActiveCb) {
      // Non-turn-advance player patch (movement, attack, HP): keep active turn pinned to authoritative combatant ID!
      const pinnedIdx = combinedCombatants.findIndex((cb) => cb.id === authActiveCb.id);
      mergedCombat = {
        ...mergedCombat,
        round: authoritative.combat.round,
        currentTurnIndex:
          pinnedIdx >= 0
            ? pinnedIdx
            : Math.min(authoritative.combat.currentTurnIndex || 0, Math.max(0, combinedCombatants.length - 1)),
        combatants: combinedCombatants,
      };
    } else {
      mergedCombat = {
        ...mergedCombat,
        combatants: combinedCombatants,
      };
    }
  }

  return {
    ...incoming,
    pausedMapCombats: authoritative.pausedMapCombats,
    savedEncounters: authoritative.savedEncounters,
    gmNotes: authoritative.gmNotes,
    npcs: mergedNpcs,
    characters: incoming.characters.map(hero => {
      const ids=expiredHeroes.get(hero.id);
      return ids?{...hero,activeConditionIds:hero.activeConditionIds.filter(id=>!ids.includes(id))}:hero;
    }),
    maps: !expiredTokens.size && !expiredHeroes.size ? mergedMaps : mergedMaps.map(m => ({
      ...m,tokens:m.tokens.map(t=>{
        const hero=t.type==='character'?incoming.characters.find(c=>c.id===t.referenceId):undefined;
        const ids=hero?expiredHeroes.get(hero.id):m.id===authoritative.activeMapId?expiredTokens.get(t.id):undefined;
        return ids?expireTokenConditions(t,ids,authoritative.compendium.conditions,hero?.activeConditionIds??t.activeConditionIds):t;
      }),
    })),
    combat: mergedCombat,
  };
}

function getLocalNetworkAddresses(): Array<{
  name: string;
  address: string;
  url: string;
  roomCode: string;
}> {
  const interfaces = os.networkInterfaces();
  const list: Array<{ name: string; address: string; url: string; roomCode: string }> = [];
  for (const [name, nets] of Object.entries(interfaces)) {
    if (!nets) continue;
    for (const net of nets) {
      if (net.family === 'IPv4' && !net.internal) {
        list.push({
          name,
          address: net.address,
          url: `http://${net.address}:${PORT}`,
          roomCode: encodeRoomCode(net.address, PORT),
        });
      }
    }
  }
  return list;
}

function getCampaignFilePath(id: string): string {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(CAMPAIGNS_DIR, `${safeId}.json`);
}

function getSavedHeroFilePath(id: string): string {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(CHARACTERS_DIR, `${safeId}.json`);
}

let restoredCampaigns=new Set<string>();
function parseSavedCampaign(raw:string):CampaignState{
  const data=JSON.parse(raw);
  if(!data?.id||typeof data.id!=='string'||typeof data.name!=='string'||
    !(Array.isArray(data.maps)||Array.isArray(data.characters)))throw Error('Formato de campanha inválido.');
  return data;
}

function isExternalTunnelRequest(req: express.Request): boolean {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  return Boolean(
    req.headers['cf-ray'] ||
      req.headers['cf-connecting-ip'] ||
      host.includes('trycloudflare.com')
  );
}

function vaultForViewer(list:SavedHeroEntry[],local:boolean){
  return local?list:list.filter(entry=>entry.originCampaignId===campaignState.id);
}
function publishVault(list:SavedHeroEntry[]){
  const current=vaultForViewer(list,false);
  for(const [id,client] of io.sockets.sockets){
    client.emit('characters:saved-updated',localMonitors.has(id)?list:current);
  }
}

async function listSavedCharacters(): Promise<SavedHeroEntry[]> {
  await fs.mkdir(CHARACTERS_DIR, { recursive: true });
  const files = await fs.readdir(CHARACTERS_DIR);
  const entries: SavedHeroEntry[] = [];
  for (const file of files) {
    if (!file.endsWith('.json')) continue;
    try {
      const raw = await fs.readFile(path.join(CHARACTERS_DIR, file), 'utf-8');
      const parsed = JSON.parse(raw) as SavedHeroEntry;
      if (parsed?.id && parsed?.character?.name) {
        entries.push(parsed);
      }
    } catch {
      // skip invalid file
    }
  }
  entries.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return entries;
}

// Serialize explicit saves and removals with automatic campaign mirrors.
let vaultQueue=Promise.resolve();
function withVault<T>(operation:()=>Promise<T>):Promise<T>{
  const job=vaultQueue.then(operation);
  vaultQueue=job.then(()=>{},()=>{});
  return job;
}
const pendingVault=new Map<string,{char:Character;camp:CampaignState}>();
function vaultKey(char:Character){
  return (char.vaultId||char.id).replace(/[^a-zA-Z0-9_-]/g,'_');
}
function vaultHash(char:Character,camp:CampaignState){
  const {lastSyncedAt,...stable}=char;
  return JSON.stringify([camp.id,camp.name,stable]);
}

async function upsertSavedCharacter(
  char: Character,
  meta?: { originCampaignId?: string; originCampaignName?: string },
  sourceCampaign?: CampaignState
): Promise<SavedHeroEntry> {
  await fs.mkdir(CHARACTERS_DIR, { recursive: true });
  const vaultId = vaultKey(char);
  const now = new Date().toISOString();
  const targetFile = getSavedHeroFilePath(vaultId);
  const campRef = sourceCampaign || campaignState;

  let existingSavedAt = now;
  let existingCampId = meta?.originCampaignId;
  let existingCampName = meta?.originCampaignName;
  try {
    const prevRaw = await fs.readFile(targetFile, 'utf-8');
    const prev = JSON.parse(prevRaw) as SavedHeroEntry;
    if (prev.savedAt) existingSavedAt = prev.savedAt;
    if (!existingCampId) existingCampId = prev.originCampaignId;
    if (!existingCampName) existingCampName = prev.originCampaignName;
  } catch {
    // brand new entry
  }

  const normalizedChar = normalizeHeroCharacter(
    { ...char, vaultId, lastSyncedAt: now },
    campRef
  );
  const entry: SavedHeroEntry = {
    id: vaultId,
    character: normalizedChar,
    savedAt: existingSavedAt,
    updatedAt: now,
    originCampaignId: existingCampId || campRef.id,
    originCampaignName: existingCampName || campRef.name,
  };
  await atomicWriteFile(targetFile, JSON.stringify(entry, null, 2));
  if(deletedVaultHeroIds.delete(vaultId))await fs.unlink(targetFile+'.removed').catch(()=>{});
  pendingVault.delete(vaultId);
  lastSyncedVaultHash.set(vaultId,vaultHash(char,campRef));
  return entry;
}

async function syncVaultLinkedCharactersToDisk(camp: CampaignState): Promise<boolean> {
  // A retry uses the latest hero. One locked file must not starve the rest.
  for(const char of camp.characters){
    if(!char?.id||!char.name)continue;
    const id=vaultKey(char);
    if(deletedVaultHeroIds.has(id))continue;
    if(lastSyncedVaultHash.get(id)===vaultHash(char,camp))pendingVault.delete(id);
    else pendingVault.set(id,{char,camp});
  }
  let changed=false;
  for(const [id,entry] of pendingVault){
    try{
      await upsertSavedCharacter(entry.char,{originCampaignId:entry.camp.id,originCampaignName:entry.camp.name},entry.camp);
      changed=true;
    }catch(error){
      console.error('[SERVER] Ficha pendente no cofre:',id,error);
    }
  }
  return changed;
}

function normalizeCampaign(c: CampaignState): CampaignState {
  if (!c.classicRulesRevision) {
    const catalog = createStarterCampaign().compendium;
    const cloak = catalog.items.find(i => i.id === 'dnd-item-manto-protecao');
    c = {...c, classicRulesRevision: 1, compendium: {...c.compendium,
      items: (c.compendium?.items || []).map(i => cloak && i.id === cloak.id && !i.modifiers && i.description === cloak.description ? {...i, modifiers: cloak.modifiers} : i),
      monsters: (c.compendium?.monsters || []).map(m => ({...m, attacks: (m.attacks || []).map(a => {
        if (a.aoeShape || a.saveSkillId || a.sourceAbilityId) return a;
        const stock = catalog.monsters.find(mon => mon.id === m.id)?.attacks.find(x => x.name === a.name && x.aoeShape === 'cone' && ['15','21'].includes(x.saveDcFormula || ''));
        return stock ? {...a, aoeShape: stock.aoeShape, aoeSizeMeters: stock.aoeSizeMeters, saveSkillId: stock.saveSkillId, saveDcFormula: stock.saveDcFormula, halfOnSuccess: stock.halfOnSuccess} : a;
      })}))
    }};
  }
  if ((c.classicRulesRevision ?? 0) < 2) {
    const items=(c.compendium?.items||[]).map(item=>
      item.id==='item-machado-guerra'&&item.critMultiplier===3
        ? {...item,critMultiplier:2} : item);
    c={...c,classicRulesRevision:2,compendium:{...c.compendium,items}};
  }
  const existingConds = (c.compendium?.conditions || []).map(condition => {
    if (condition.id === 'cond-furia' && condition.resistances === undefined) return { ...condition, resistances: ['Corte', 'Perfuração', 'Concussão'] };
    if (condition.id === 'cond-molhado' && condition.vulnerabilities === undefined) return { ...condition, vulnerabilities: ['Elétrico', 'Gelo'] };
    return condition;
  });
  const hasParalyzed = existingConds.some((cd) => cd.id === 'cond-paralisado');
  const hasHaste = existingConds.some((cd) => cd.id === 'cond-velocidade');
  let nextConds = hasParalyzed
    ? existingConds
    : [
        ...existingConds,
        {
          id: 'cond-paralisado',
          name: 'Paralisado',
          color: '#f97316',
          icon: '⚡',
          description:
            'Incapacitado: ataques contra você têm Vantagem e acertos a 1,5m são Crítico automático.',
          modifiers: [{ target: 'speed' as const, value: -9, label: 'Paralisado' }],
        },
      ];
  if (!hasHaste) {
    nextConds = [
      ...nextConds,
      {
        id: 'cond-velocidade',
        name: 'Velocidade (Haste)',
        color: '#38bdf8',
        icon: '💨',
        description:
          'Deslocamento aumentado, +2 na Defesa (CA) e +1 Ação Padrão adicional por turno.',
        extraActions: 1,
        modifiers: [
          { target: 'defense' as const, value: 2, label: 'Velocidade' },
          { target: 'speed' as const, value: 9, label: 'Velocidade' },
        ],
      },
    ];
  }

  const existingSkills = (c.compendium?.skills || []).map((sk) =>
    sk.id === 'fortitude' && sk.name === 'Fortitude'
      ? { ...sk, name: 'Resiliência' }
      : sk
  );
  const ensureSaves = [
    {
      id: 'salv-forca',
      name: 'Vigor Físico',
      defaultAttributeId: 'for',
      isSavingThrow: true,
      description: 'Resistir a empurrões, agarrões e força bruta.',
    },
    {
      id: 'salv-inteligencia',
      name: 'Lucidez',
      defaultAttributeId: 'int',
      isSavingThrow: true,
      description: 'Resistir a ilusões, labirintos mentais e ataques psíquicos.',
    },
    {
      id: 'salv-carisma',
      name: 'Presença',
      defaultAttributeId: 'car',
      isSavingThrow: true,
      description: 'Resistir a banimento, possessão e drenagem espiritual.',
    },
  ];
  const nextSkills = [
    ...existingSkills,
    ...ensureSaves.filter((sv) => !existingSkills.some((sk) => sk.id === sv.id)),
  ];

  const normalized: CampaignState = {
    ...c,
    groupTreasury: c.groupTreasury || {gold:0,items:[]},
    coverUrl: c.coverUrl || '',
    gmName: c.gmName || 'Mestre',
    updatedAt: c.updatedAt || new Date().toISOString(),
    settings: {
      ...c.settings,
      attributePointBudget: c.settings?.attributePointBudget ?? 15,
      maxTrainedSkills: c.settings?.maxTrainedSkills ?? 4,
      showEnemyAcToPlayers: c.settings?.showEnemyAcToPlayers ?? false,
      enableFlanking: c.settings?.enableFlanking ?? true,
    },
    compendium: {
      ...c.compendium,
      conditions: nextConds,
      skills: nextSkills,
    },
    customMusicTracks: Array.isArray(c.customMusicTracks) ? c.customMusicTracks : [],
    chatLog: Array.isArray(c.chatLog) ? c.chatLog : [],
    activeBoss: c.activeBoss ?? null,
    maps: (c.maps || []).map((m) => ({
      ...m,
      gmMarkers: Array.isArray(m.gmMarkers) ? m.gmMarkers : [],
      terrainCells: m.terrainCells && typeof m.terrainCells === 'object' ? m.terrainCells : {},
      wallMeta: m.wallMeta && typeof m.wallMeta === 'object' ? m.wallMeta : {},
    })),
    characters: (c.characters || []).map((ch) => ({
      ...ch,
      playerColor: ch.playerColor || ch.tokenColor || '#f59e0b',
      tokenFrameStyle: ch.tokenFrameStyle || 'gold',
      diceSkin: ch.diceSkin || 'gold',
      customAttacks: Array.isArray(ch.customAttacks) ? ch.customAttacks : [],
      customAbilities: Array.isArray(ch.customAbilities) ? ch.customAbilities : [],
      damageResistances: Array.isArray(ch.damageResistances) ? ch.damageResistances : [],
      damageImmunities: Array.isArray(ch.damageImmunities) ? ch.damageImmunities : [],
      damageVulnerabilities: Array.isArray(ch.damageVulnerabilities) ? ch.damageVulnerabilities : [],
      deathSaves: ch.deathSaves || { successes: 0, failures: 0 },
    })),
    combat: c.combat
      ? {
          ...c.combat,
          combatants: (c.combat.combatants || []).map((cb) => ({
            ...cb,
            speedMeters: cb.speedMeters ?? 9,
            remainingMoveMeters: cb.remainingMoveMeters ?? cb.speedMeters ?? 9,
            actionAvailable: cb.actionAvailable ?? true,
            bonusActionAvailable: cb.bonusActionAvailable ?? true,
            reactionAvailable: cb.reactionAvailable ?? true,
            disengaged: cb.disengaged ?? false,
            dodging: cb.dodging ?? false,
          })),
        }
      : { active: false, round: 1, currentTurnIndex: 0, combatants: [] },
  };
  return syncCampaignDerivedCharacterStats(normalized);
}

async function listSavedCampaigns(): Promise<CampaignSummary[]> {
  await fs.mkdir(CAMPAIGNS_DIR, { recursive: true });
  const files = await fs.readdir(CAMPAIGNS_DIR);
  const summaries: CampaignSummary[] = [];

  for (const file of files) {
    if (!file.endsWith('.json')) continue;
    try {
      const raw = await fs.readFile(path.join(CAMPAIGNS_DIR, file), 'utf-8');
      const parsed = parseSavedCampaign(raw);
      summaries.push({
        recovered:restoredCampaigns.has(parsed.id)||undefined,
        id: parsed.id,
        name: parsed.name,
        description: parsed.description || '',
        coverUrl: parsed.coverUrl || '',
        gmName: parsed.gmName || 'Mestre',
        updatedAt: parsed.updatedAt || new Date().toISOString(),
        characterCount: parsed.characters?.length || 0,
      });
    } catch {
      // skip corrupted file
    }
  }

  summaries.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return summaries;
}

async function unusedStarter(){
  const files=await fs.readdir(CAMPAIGNS_DIR);
  const starter=createStarterCampaign();
  return normalizeCampaign(files.length?independentCampaign(starter,files,true):starter);
}

async function ensureDataLoaded() {
  await fs.mkdir(CAMPAIGNS_DIR, { recursive: true });
  await fs.mkdir(CHARACTERS_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const vaultFiles=new Set(await fs.readdir(CHARACTERS_DIR));
  for(const name of vaultFiles){
    if(name.endsWith('.json.removed')&&!vaultFiles.has(name.slice(0,-8)))
      deletedVaultHeroIds.add(name.slice(0,-13));
  }
  restoredCampaigns=await recoverCampaignFiles(CAMPAIGNS_DIR);

  // Migrate legacy single file if campaigns directory is empty
  const existingFiles = (await fs.readdir(CAMPAIGNS_DIR)).filter((f) => f.endsWith('.json'));
  if (existingFiles.length === 0) {
    let legacy:CampaignState|undefined;
    try {
      const raw=await fs.readFile(LEGACY_DATA_FILE,'utf8');
      legacy=normalizeCampaign(JSON.parse(raw) as CampaignState);
    } catch(error) {
      if((error as NodeJS.ErrnoException).code!=='ENOENT')console.error('[SERVER] Falha ao migrar campanha',error);
    }
    campaignState=legacy??await unusedStarter();
    await persistState();
    return;
  }

  // Load last active campaign ID if saved
  try {
    const activeId = (await fs.readFile(ACTIVE_ID_FILE, 'utf-8')).trim();
    const targetFile = getCampaignFilePath(activeId);
    const raw = await fs.readFile(targetFile, 'utf-8');
    campaignState = normalizeCampaign(parseSavedCampaign(raw));
    console.log(`[SERVER] Campanha ativa carregada: ${campaignState.name}`);
    return;
  } catch {
    // Try each available campaign file in case the first one is corrupted
    for (const file of existingFiles) {
      try {
        const raw = await fs.readFile(path.join(CAMPAIGNS_DIR, file), 'utf-8');
        campaignState = normalizeCampaign(parseSavedCampaign(raw));
        await atomicWriteFile(ACTIVE_ID_FILE, campaignState.id);
        console.log(`[SERVER] Campanha carregada: ${campaignState.name}`);
        return;
      } catch {
        // skip corrupted campaign file and try next
      }
    }
    campaignState=await unusedStarter();
    await persistState();
    console.log(`[SERVER] Nenhuma campanha íntegra encontrada; campanha inicial criada.`);
  }
}

function releaseFormerHero(hero:Character,owner:string):Character{
  if(hero.ownerPlayerId!==owner)return hero;
  return {...hero,ownerPlayerId:undefined,assignmentRevision:(hero.assignmentRevision||0)+1};
}

function assignHero(target:Character,ownerPlayerId:string,name?:string){
  const vaultId=target.vaultId||target.id;
  const claimed:Character={...target,vaultId,ownerPlayerId,playerName:name?.trim()||target.playerName,
    assignmentRevision:(target.assignmentRevision||0)+1,lastSyncedAt:new Date().toISOString()};
  campaignState=normalizeCampaign({...campaignState,
    characters:campaignState.characters.map(h=>h.id===target.id?claimed:releaseFormerHero(h,ownerPlayerId))});
  // An explicit claim reconnects the hero to the vault. persistState serializes both writes.
  deletedVaultHeroIds.delete(vaultKey(claimed));
  void persistState();
  broadcastCampaignUpdated();
}

async function mirrorCampaign(snapshot:CampaignState){
  const changed=await withVault(()=>syncVaultLinkedCharactersToDisk(snapshot));
  if(changed&&io.engine.clientsCount>0){
    try{publishVault(await listSavedCharacters());}
    catch(error){console.error('[SERVER] Falha ao atualizar a lista do cofre:',error);}
  }
}

function persistState(): Promise<void> {
  campaignState.updatedAt = new Date().toISOString();
  const targetFile = getCampaignFilePath(campaignState.id);
  const snapshot = campaignState;
  // Self-healing queue: a prior failure must NEVER poison future saves!
  const job = saveQueue
    .catch(() => {})
    .then(async () => {
      await saveCampaignFile(targetFile, JSON.stringify(snapshot, null, 2));
      await atomicWriteFile(ACTIVE_ID_FILE, snapshot.id);
      await mirrorCampaign(snapshot);
    });
  saveQueue = job.then(()=>reportSave(pendingVault.size>0,pendingVault.size>0),(err) => {
    reportSave(true);
    console.error('[SERVER] Erro ao persistir campanha:', err);
  });
  return job;
}

let debouncedPersistTimer: NodeJS.Timeout | null = null;
function schedulePersistState(delayMs = 900): void {
  if (debouncedPersistTimer) clearTimeout(debouncedPersistTimer);
  debouncedPersistTimer = setTimeout(() => {
    debouncedPersistTimer = null;
    persistState().catch(() => {});
  }, delayMs);
}

async function flushPendingPersist(): Promise<void> {
  if (debouncedPersistTimer) {
    clearTimeout(debouncedPersistTimer);
    debouncedPersistTimer = null;
    await persistState();
  } else {
    await saveQueue;
    if(lastSaveFailed)await persistState();
  }
  await vaultQueue;
  if(pendingVault.size)throw Error("Ainda há fichas pendentes no cofre.");
}

let closing=false;
let sealed=false;
let apiWrites=0;
const app = express();
app.use((req,res,next)=>{
  if(['GET','HEAD','OPTIONS'].includes(req.method)||req.path==='/api/internal-shutdown')return next();
  if(sealed){res.status(503).json({error:'A mesa está encerrando.'});return;}
  apiWrites++;
  res.once('close',()=>{apiWrites--;});
  next();
});
app.use(cors());
app.use(express.json({ limit: '80mb' }));
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  },
  express.static(UPLOADS_DIR)
);

const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 80 * 1024 * 1024, // 80MB — matches express.json limit so large campaigns never drop WebSocket!
  pingInterval: 15000, // Keep Cloudflare Quick Tunnels & NATs warm against idle drops
  pingTimeout: 45000, // Tolerate brief Wi-Fi/VPN/tunnel hiccups without disconnecting GM or players
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const recording=new SessionRecorder(path.join(DATA_DIR,'datasets'),()=>campaignState,
  ()=>Array.from(connectedPlayers.values()),(sid,status)=>io.to(sid).emit('recording:status',status),
  (sid,row,labels)=>io.sockets.sockets.get(sid)?.emit('recording:copy',row,labels));
function publishDuel(duel:CombatDuelState|null){
  recording.event('duel',p=>duel?p.duel(duel):null,true);
  io.emit('duel:updated',duel);
}
function publishSave(prompt:TacticalSavePrompt|null|undefined){
  recording.event('save',p=>prompt?p.save(prompt):null,true);
  io.emit('save-prompt:updated',prompt);
}

// Health & Network Info
app.get('/api/health', (req, res) => {
  res.json({
    version: TABLE_VERSION,
    ok: true,
    campaignId: campaignState.id,
    campaignName: campaignState.name,
    clients: io.engine.clientsCount,
    port: PORT,
    pid: process.pid,
    ...(isLoopbackRequest(req)?{roomOpen:gmRoomOpen,instance:process.env.CHRONICLES_INSTANCE}:{}),
    distDir: DIST_DIR,
    addresses: getLocalNetworkAddresses(),
  });
});

// Loopback-only graceful shutdown so Electron portable upgrades never stay stuck on a stale backend
app.post('/api/internal-shutdown', async (req, res) => {
  if (!isLoopbackRequest(req)||req.headers.origin||req.headers['sec-fetch-site']) {
    res.sendStatus(403);
    return;
  }
  const expected=req.headers['x-chronicles-pid'];
  const active=()=>req.headers['x-chronicles-idle']==='1'&&(gmRoomOpen||io.engine.clientsCount>0);
  if(closing||(expected!==undefined&&expected!==String(process.pid))||active()){res.sendStatus(409);return;}
  closing=true;
  try {
    // A player may finish a turn while the first disk write is in flight.
    const deadline=Date.now()+15000;
    for(;;){
      if(res.destroyed||Date.now()>deadline){
        if(!res.destroyed)res.sendStatus(409);
        return;
      }
      if(apiWrites){await new Promise(done=>setTimeout(done,50));continue;}
      const pending=saveQueue;
      await flushPendingPersist();
      if(res.destroyed)return;
      if(pending!==saveQueue||debouncedPersistTimer||apiWrites)continue;
      if(lastSaveFailed)throw Error('Gravação pendente');
      if(active()){res.sendStatus(409);return;}
      sealed=true;
      break;
    }
  } catch(error) {
    console.error('[SERVER] Encerramento cancelado',error);
    res.status(503).json({error:'Não foi possível gravar a mesa.'});
    return;
  } finally {
    closing=sealed;
  }
  await recording.flush();
  stopPublicTunnel();
  res.json({ ok: true });
  setTimeout(() => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 600);
  }, 50);
});

app.get('/api/network-info', (_req, res) => {
  res.json({
    port: PORT,
    addresses: getLocalNetworkAddresses(),
    clients: io.engine.clientsCount,
  });
});

// =========================================================================
// Direct Public Internet Tunnel (Cloudflare Quick Tunnel — Zero Radmin/VPN)
// =========================================================================
type PublicTunnelStatus = 'idle' | 'starting' | 'active' | 'error';

interface PublicTunnelState {
  status: PublicTunnelStatus;
  url: string;
  error?: string;
}

let activeTunnel: Tunnel | null = null;
let publicTunnelState: PublicTunnelState = { status: 'idle', url: '' };
let tunnelStartPromise: Promise<PublicTunnelState> | null = null;

function broadcastTunnelStatus() {
  io.emit('tunnel:status', publicTunnelState);
}

function stopPublicTunnel() {
  if (activeTunnel) {
    try {
      activeTunnel.stop();
    } catch {
      // ignore
    }
    activeTunnel = null;
  }
  tunnelStartPromise = null;
  publicTunnelState = { status: 'idle', url: '' };
  broadcastTunnelStatus();
}

async function startPublicTunnel(): Promise<PublicTunnelState> {
  if (publicTunnelState.status === 'active' && publicTunnelState.url) {
    return publicTunnelState;
  }
  if (tunnelStartPromise) {
    return tunnelStartPromise;
  }

  tunnelStartPromise = (async () => {
    let localTunnelInstance: Tunnel | null = null;
    try {
      publicTunnelState = { status: 'starting', url: '' };
      broadcastTunnelStatus();

      if (!fsSync.existsSync(cloudflaredBin)) {
        fsSync.mkdirSync(path.dirname(cloudflaredBin), { recursive: true });
        await installCloudflared(cloudflaredBin);
      }

      const tunnelInstance = Tunnel.quick(`http://127.0.0.1:${PORT}`, {
        '--no-autoupdate': true,
      });
      localTunnelInstance = tunnelInstance;
      activeTunnel = tunnelInstance;

      const resolvedUrl = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error('Tempo limite ao gerar o link público. Verifique sua conexão com a internet.'));
        }, 25000);

        tunnelInstance.once('url', (url) => {
          clearTimeout(timer);
          resolve(url);
        });

        tunnelInstance.once('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });

        tunnelInstance.once('exit', (code) => {
          if (activeTunnel === tunnelInstance) {
            activeTunnel = null;
            if (publicTunnelState.status === 'active') {
              publicTunnelState = { status: 'idle', url: '' };
              broadcastTunnelStatus();
            }
          }
          clearTimeout(timer);
          reject(new Error(`Túnel encerrado inesperadamente (código ${code ?? 'desconhecido'}).`));
        });
      });

      if (activeTunnel !== tunnelInstance) {
        // Tunnel was intentionally stopped while starting
        return publicTunnelState;
      }

      publicTunnelState = { status: 'active', url: resolvedUrl };
      broadcastTunnelStatus();
      console.log(`[TUNNEL] Link público direto ativo: ${resolvedUrl}`);
      return publicTunnelState;
    } catch (err) {
      // Only transition to 'error' if this tunnel instance was NOT intentionally stopped/replaced!
      if (localTunnelInstance && activeTunnel !== localTunnelInstance) {
        return publicTunnelState;
      }
      stopPublicTunnel();
      publicTunnelState = {
        status: 'error',
        url: '',
        error: err instanceof Error ? err.message : String(err),
      };
      broadcastTunnelStatus();
      return publicTunnelState;
    } finally {
      tunnelStartPromise = null;
    }
  })();

  return tunnelStartPromise;
}

app.get('/api/tunnel/status', (_req, res) => {
  res.json(publicTunnelState);
});

app.post('/api/tunnel/start', async (req, res) => {
  if (!isLoopbackRequest(req)) {
    res.status(403).json({ error: 'Apenas o anfitrião local pode iniciar o túnel público.' });
    return;
  }
  const next = await startPublicTunnel();
  res.status(next.status === 'error' ? 500 : 200).json(next);
});

app.post('/api/tunnel/stop', (req, res) => {
  if (!isLoopbackRequest(req)) {
    res.status(403).json({ error: 'Apenas o anfitrião local pode encerrar o túnel público.' });
    return;
  }
  stopPublicTunnel();
  res.json(publicTunnelState);
});

const shutdownGracefullyOnSignal = () => {
  stopPublicTunnel();
  flushPendingPersist().then(()=>process.exit(0),error=>{
    console.error('[SERVER] Falha ao salvar antes de encerrar',error);
    process.exit(1);
  });
};
process.on('SIGINT', shutdownGracefullyOnSignal);
process.on('SIGTERM', shutdownGracefullyOnSignal);
process.on('exit', () => {
  if (activeTunnel) {
    try {
      activeTunnel.stop();
    } catch {
      // ignore
    }
  }
});

app.get('/api/room-beacon', (_req, res) => {
  res.json({
    ok: true,
    version: TABLE_VERSION,
    campaignId: campaignState.id,
    campaignName: campaignState.name,
    gmName: campaignState.gmName || 'Mestre',
    coverUrl: campaignState.coverUrl || '',
    characterCount: campaignState.characters.length,
    port: PORT,
  });
});

// UDP Room Discovery Responder + Scanner
function startUdpBeaconResponder() {
  try {
    const udp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    udp.on('message', (msg, rinfo) => {
      if (gmRoomOpen && msg.toString().trim() === 'RPG_DISCOVER') {
        const reply = Buffer.from(
          JSON.stringify({
            type: 'RPG_OFFER',
            session: roomSession,
            version: TABLE_VERSION,
            campaignId: campaignState.id,
            campaignName: campaignState.name,
            gmName: campaignState.gmName || 'Mestre',
            characterCount: campaignState.characters.length,
            port: PORT,
          })
        );
        udp.send(reply, 0, reply.length, rinfo.port, rinfo.address);
      }
    });
    udp.on('error', (err) => {
      console.warn('[UDP Beacon] Aviso:', err.message);
    });
    udp.bind(DISCOVERY_UDP_PORT, () => {
      console.log(`[UDP] Beacon de sala ativo na porta ${DISCOVERY_UDP_PORT}`);
    });
  } catch {
    // non-fatal if port already bound
  }
}

app.get('/api/discover-rooms', async (req, res) => {
  // When a player opens the online link (Cloudflare Tunnel), show ONLY the single hosted campaign
  if (isExternalTunnelRequest(req)) {
    res.json({
      rooms: !gmRoomOpen ? [] : [
        {
          version: TABLE_VERSION,
          session: roomSession,
          campaignId: campaignState.id,
          url: '',
          roomCode: '',
          online: true,
          campaignName: campaignState.name,
          gmName: campaignState.gmName || 'Mestre',
          coverUrl: campaignState.coverUrl || '',
          characterCount: campaignState.characters.length,
          isLocal: true,
        },
      ],
    });
    return;
  }

  // One session can answer over multiple adapters. A copied campaign can have several hosts.
  const discoveredBySession = new Map<
    string,
    {
      version?: string;
      session?: string;
      campaignId: string;
      url: string;
      roomCode: string;
      campaignName: string;
      gmName: string;
      coverUrl: string;
      characterCount: number;
      isLocal: boolean;
    }
  >();

  const addLocal = () => discoveredBySession.set(roomSession, {
    session: roomSession,
    version: TABLE_VERSION,
    campaignId: campaignState.id,
    url: `http://127.0.0.1:${PORT}`,
    roomCode: encodeRoomCode('127.0.0.1', PORT),
    campaignName: campaignState.name,
    gmName: campaignState.gmName || 'Mestre',
    coverUrl: campaignState.coverUrl || '',
    characterCount: campaignState.characters.length,
    isLocal: true,
  });

  await new Promise<void>((resolve) => {
    if (!DISCOVERY_UDP_PORT) { resolve(); return; }
    const client = dgram.createSocket('udp4');
    const localIps = new Set(getLocalNetworkAddresses().map((a) => a.address));

    client.on('message', (msg, rinfo) => {
      try {
        const data = JSON.parse(msg.toString());
        if (data.type === 'RPG_OFFER') {
          const port = data.port ?? PORT;
          if (!Number.isInteger(port) || port < 1 || port > 65535 || typeof data.campaignName !== 'string') return;
          if ((localIps.has(rinfo.address) || rinfo.address === '127.0.0.1') && port === PORT) return;
          const url = 'http://' + rinfo.address + ':' + port;
          const session = typeof data.session === 'string' && data.session ? data.session : undefined;
          const key = session || url;
          if (discoveredBySession.has(key)) return;
          discoveredBySession.set(key, {
            session,
            version: typeof data.version === 'string' ? data.version : undefined,
            campaignId: String(data.campaignId || url),
            url,
            roomCode: encodeRoomCode(rinfo.address, port),
            campaignName: data.campaignName,
            gmName: typeof data.gmName === 'string' ? data.gmName : 'Mestre',
            coverUrl: '',
            characterCount: Number.isInteger(data.characterCount) ? data.characterCount : 0,
            isLocal: false,
          });
        }
      } catch {
        // ignore invalid packet
      }
    });

    client.on('error', () => resolve());

    client.bind(0, () => {
      try {
        client.setBroadcast(true);
        const probe = Buffer.from('RPG_DISCOVER');
        client.send(probe, 0, probe.length, DISCOVERY_UDP_PORT, '255.255.255.255');
        for (const net of getLocalNetworkAddresses()) {
          const parts = net.address.split('.');
          if (parts.length === 4) {
            const subBroadcast = `${parts[0]}.${parts[1]}.${parts[2]}.255`;
            client.send(probe, 0, probe.length, DISCOVERY_UDP_PORT, subBroadcast);
          }
        }
      } catch {
        // ignore send errors
      }
      setTimeout(() => {
        try {
          client.close();
        } catch {
          // ignore
        }
        resolve();
      }, 700);
    });
  });

  if (gmRoomOpen) addLocal();
  res.json({ rooms: Array.from(discoveredBySession.values()) });
});

// Multi-Campaign Management
app.get('/api/campaigns', async (req, res) => {
  try {
    if (!isLoopbackRequest(req)) {
      res.json({
        activeId: campaignState.id,
        campaigns: [
          {
            id: campaignState.id,
            name: campaignState.name,
            description: campaignState.description || '',
            coverUrl: campaignState.coverUrl || '',
            gmName: campaignState.gmName || 'Mestre',
            updatedAt: campaignState.updatedAt || new Date().toISOString(),
            characterCount: campaignState.characters.length,
          },
        ],
      });
      return;
    }
    const list = await listSavedCampaigns();
    res.json({ activeId: campaignState.id, campaigns: list });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// Prepare the destination before exposing a different campaign to the room.
// During slow writes, abort if a turn was played against the current snapshot.
async function activateCampaign(next:CampaignState,fresh:boolean,removeCurrent=false){
  const previous=campaignState;
  const priorWrites=saveQueue;
  const destination=getCampaignFilePath(next.id);
  if(removeCurrent&&destination.toLowerCase()===getCampaignFilePath(previous.id).toLowerCase())throw Error('Campanha substituta inválida.');
  let pointerChanged=false;
  let created=false;
  try{
    if(fresh){
      if(fsSync.existsSync(destination)||fsSync.existsSync(destination+'.previous'))throw Error('A campanha já existe.');
      await saveCampaignFile(destination,JSON.stringify(next,null,2));
      created=true;
    }
    if(previous!==campaignState||saveQueue!==priorWrites||debouncedPersistTimer)throw Error('A mesa mudou. Tente de novo.');
    await atomicWriteFile(ACTIVE_ID_FILE,next.id);
    pointerChanged=true;
    if(previous!==campaignState||saveQueue!==priorWrites||debouncedPersistTimer)throw Error('A mesa mudou. Tente de novo.');
    // Do not yield between removing the old file and publishing the new state.
    if(removeCurrent)fsSync.unlinkSync(getCampaignFilePath(previous.id));
    campaignState=next;
  }catch(error){
    if(pointerChanged)await atomicWriteFile(ACTIVE_ID_FILE,previous.id);
    if(created){
      await fs.unlink(destination).catch(()=>{});
      await fs.unlink(destination+'.previous').catch(()=>{});
    }
    throw error;
  }
  broadcastEphemeralReset();
  broadcastCampaignUpdated();
  await mirrorCampaign(next);
  if(campaignState===next&&saveQueue===priorWrites)reportSave(pendingVault.size>0,pendingVault.size>0);
}

let changingCampaign=false;
app.use(['/api/campaigns','/api/campaign/import','/api/campaign/reset'],(req,res,next)=>{
  if(req.method!=='POST'&&req.method!=='DELETE')return next();
  if(changingCampaign){res.status(409).json({error:'Aguarde a troca de campanha atual.'});return;}
  changingCampaign=true;
  const release=()=>{res.off('finish',release);res.off('close',release);changingCampaign=false;};
  res.once('finish',release);
  res.once('close',release);
  next();
});

app.post('/api/campaigns/create', async (req, res) => {
  if (!isLoopbackRequest(req)) {
    res.status(403).json({ error: 'Apenas o anfitrião local pode criar novas campanhas.' });
    return;
  }
  try {
    await flushPendingPersist();
    const { name, description, coverUrl, gmName, attributePointBudget, maxTrainedSkills } =
      req.body as {
        name: string;
        description: string;
        coverUrl?: string;
        gmName?: string;
        attributePointBudget?: number;
        maxTrainedSkills?: number;
      };
    const next = normalizeCampaign(
      createBlankCampaign({
        name: name || 'Nova Campanha',
        description: description || '',
        coverUrl: coverUrl || '',
        gmName: gmName || 'Mestre',
        attributePointBudget,
        maxTrainedSkills,
      })
    );
    await activateCampaign(next,true);
    res.json(campaignState);
  } catch (err) {
    console.error('[SERVER] Erro ao criar campanha:', err);
    res.status(500).json({ error: String(err) });
  }
});

app.post('/api/campaigns/load/:id', async (req, res) => {
  if (!isLoopbackRequest(req)) {
    res.status(403).json({ error: 'Apenas o anfitrião local pode trocar de campanha.' });
    return;
  }
  try{await flushPendingPersist();}
  catch{
    res.status(500).json({error:'Não foi possível salvar a mesa atual. Confira o espaço em disco antes de trocar de campanha.'});
    return;
  }
  let parsedCampaign: CampaignState;
  try {
    const file = getCampaignFilePath(req.params.id);
    const raw = await fs.readFile(file, 'utf-8');
    parsedCampaign = normalizeCampaign(parseSavedCampaign(raw));
  } catch (readErr) {
    console.error('[SERVER] Falha ao ler campanha:', req.params.id, readErr);
    res.status(404).json({ error: 'Campanha não encontrada ou arquivo corrompido.' });
    return;
  }

  try {
    if(parsedCampaign.id!==req.params.id)throw Error('Identificador de campanha divergente.');
    await activateCampaign(parsedCampaign.id===campaignState.id?campaignState:parsedCampaign,false);
    res.json(campaignState);
  } catch (persistErr) {
    console.error('[SERVER] Erro ao salvar campanha ativa ao carregar:', persistErr);
    res.status(500).json({ error: `Erro ao ativar campanha: ${String(persistErr)}` });
  }
});

app.delete('/api/campaigns/:id', async (req, res) => {
  if (!isLoopbackRequest(req)) {
    res.status(403).json({ error: 'Apenas o anfitrião local pode excluir campanhas salvas.' });
    return;
  }
  try {
    await flushPendingPersist();
    const targetId = req.params.id;
    const file = getCampaignFilePath(targetId);
    const target=parseSavedCampaign(await fs.readFile(file,'utf8'));
    if(target.id!==targetId)throw Error('Identificador de campanha divergente.');
    if (campaignState.id === targetId) {
      let replacement:CampaignState|undefined;
      for (const rem of await listSavedCampaigns()) {
        if(rem.id===targetId)continue;
        try {
          const parsed=parseSavedCampaign(await fs.readFile(getCampaignFilePath(rem.id),'utf8'));
          if(parsed.id!==rem.id)continue;
          replacement=normalizeCampaign(parsed);
          break;
        } catch { /* Try the next readable campaign. */ }
      }
      await activateCampaign(replacement??await unusedStarter(),!replacement,true);
    }else await fs.unlink(file);
    await fs.unlink(file+'.previous').catch(()=>{});
    restoredCampaigns.delete(targetId);
    res.json({ ok: true, activeId: campaignState.id });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// Binary File Upload (Fast zero-base64 streaming upload for large MP3/OGG/WAV & HD Maps up to 120MB)
app.post(
  '/api/upload-raw',
  express.raw({ type: '*/*', limit: '120mb' }),
  async (req, res) => {
    try {
      const rawHeader = String(req.headers['x-filename'] || 'arquivo.bin');
      let filename = 'arquivo.bin';
      try {
        filename = decodeURIComponent(rawHeader);
      } catch {
        filename = rawHeader;
      }
      const ext = sanitizeUploadExt(filename);
      if (!ext) {
        res.status(400).json({ error: 'Tipo de arquivo não permitido. Use PNG, JPG, WEBP, GIF, MP3, OGG, WAV ou M4A.' });
        return;
      }
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
      if (!buffer.length) {
        res.status(400).json({ error: 'Arquivo vazio.' });
        return;
      }
      const baseName = path
        .basename(filename, path.extname(filename))
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40) || 'arquivo';
      const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${baseName}${ext}`;
      await fs.mkdir(UPLOADS_DIR, { recursive: true });
      await fs.writeFile(path.join(UPLOADS_DIR, uniqueName), buffer);
      res.json({ url: `/uploads/${uniqueName}`, filename: uniqueName });
    } catch (err) {
      console.error('[SERVER] Erro em /api/upload-raw:', err);
      res.status(500).json({ error: String(err) });
    }
  }
);

// File Upload (Images & Music from PC — JSON base64 fallback)
app.post('/api/upload', async (req, res) => {
  try {
    const { filename, dataUrl } = req.body as { filename: string; dataUrl: string };
    if (!filename || !dataUrl || !dataUrl.includes(',')) {
      res.status(400).json({ error: 'Arquivo inválido.' });
      return;
    }
    const ext = sanitizeUploadExt(filename);
    if (!ext) {
      res.status(400).json({ error: 'Tipo de arquivo não permitido. Use PNG, JPG, WEBP, GIF, MP3, OGG, WAV ou M4A.' });
      return;
    }
    const base64Data = dataUrl.split(',')[1];
    const buffer = Buffer.from(base64Data, 'base64');
    const baseName = path
      .basename(filename, path.extname(filename))
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40) || 'arquivo';
    const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${baseName}${ext}`;
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOADS_DIR, uniqueName), buffer);
    res.json({ url: `/uploads/${uniqueName}`, filename: uniqueName });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// Active Campaign Endpoints
app.get('/api/campaign', (req, res) => {
  if (!compatibleVersion(req.query.version)) { res.status(426).json({ version: TABLE_VERSION, error: 'VERSION_MISMATCH' }); return; }
  if (req.query.session !== undefined && (!gmRoomOpen || req.query.session !== roomSession)) {
    res.status(409).json({ error: 'SESSION_ENDED' });
    return;
  }
  if (isLoopbackRequest(req) && req.query.role !== 'player') {
    res.json(campaignState);
    return;
  }
  const playerId = typeof req.query.playerId === 'string' ? req.query.playerId : undefined;
  res.json(sanitizeCampaignForPlayer(campaignState, playerId ? { playerId } : undefined));
});

app.get('/api/room-status', (req, res) => {
  const hasGm = gmHostSocketIds.size > 0;
  // Older clients only inspect 'open' and otherwise enter before their socket connects.
  res.set('Cache-Control', 'no-store').json({ open: gmRoomOpen && compatibleVersion(req.query.version), hasGm, version: TABLE_VERSION, session: gmRoomOpen ? roomSession : '' });
});

app.post('/api/campaign/update', async (req, res) => {
  try {
    if (isExternalTunnelRequest(req)) {
      res.status(403).json({ error: 'Atualização direta via HTTP bloqueada para clientes externos.' });
      return;
    }
    const next = req.body as CampaignState;
    if (!next?.id || !next.compendium || !next.maps) {
      res.status(400).json({ error: 'Dados de campanha inválidos.' });
      return;
    }
    if (next.id && next.id !== campaignState.id) {
      res.status(409).json({ error: 'ID de campanha divergente da campanha ativa.' });
      return;
    }
    const baseIncoming = isLoopbackRequest(req)
      ? next
      : preserveGmSecretsOnPlayerPatch(next, campaignState);
    campaignState = normalizeCampaign(baseIncoming);
    await persistState();
    broadcastCampaignUpdated();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/api/campaign/reset', async (req, res) => {
  if (!isLoopbackRequest(req)) {
    res.status(403).json({ error: 'Apenas o anfitrião local pode restaurar a campanha inicial.' });
    return;
  }
  try {
    await flushPendingPersist();
    await activateCampaign(await unusedStarter(),true);
    res.json(campaignState);
  } catch (err) {
    console.error('[SERVER] Erro ao resetar campanha:', err);
    res.status(500).json({ error: String(err) });
  }
});

app.post('/api/campaign/import', async (req, res) => {
  if (!isLoopbackRequest(req)) {
    res.status(403).json({ error: 'Apenas o anfitrião local pode importar campanhas JSON.' });
    return;
  }
  try {
    await flushPendingPersist();
    if(!validCampaignImport(req.body)){
      res.status(400).json({error:'Confira os mapas, as fichas e o compêndio do arquivo de campanha.'});
      return;
    }
    const imported=independentCampaign(req.body,await fs.readdir(CAMPAIGNS_DIR));
    await activateCampaign(normalizeCampaign(imported),true);
    res.json(campaignState);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// Character Vault (Persistent Desktop + Online Sync)
app.get('/api/characters/saved', async (req, res) => {
  try {
    const list = await listSavedCharacters();
    res.json({ characters: vaultForViewer(list,isLoopbackRequest(req)) });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post('/api/characters/save', async (req, res) => {
  try {
    const { character, originCampaignId, originCampaignName } = req.body as {
      character: Character;
      originCampaignId?: string;
      originCampaignName?: string;
    };
    if (!character?.name || typeof character.id!=='string' || !character.id.trim() || (character.vaultId&&typeof character.vaultId!=='string')) {
      res.status(400).json({ error: 'Dados de personagem inválidos.' });
      return;
    }
    const source=campaignState;
    const entry = await withVault(()=>upsertSavedCharacter(character,{originCampaignId,originCampaignName},source));
    if(vaultOnlyFailure&&!pendingVault.size)reportSave(false);
    const list = await listSavedCharacters();
    publishVault(list);
    res.json({ ok: true, entry, characters: vaultForViewer(list,isLoopbackRequest(req)) });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.delete('/api/characters/saved/:id', async (req, res) => {
  if (!isLoopbackRequest(req)) {
    res.status(403).json({ error: 'Apenas o anfitrião local pode excluir heróis do Cofre.' });
    return;
  }
  try {
    const safeVaultId = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '_');
    if(!safeVaultId){res.sendStatus(400);return;}
    await withVault(async()=>{
      const targetFile=getSavedHeroFilePath(safeVaultId);
      // A removal only survives restart when the JSON is actually gone.
      const marker=targetFile+'.removed';
      await atomicWriteFile(marker,'');
      try{await fs.unlink(targetFile);}
      catch(error){
        if((error as NodeJS.ErrnoException).code!=='ENOENT'){
          await fs.unlink(marker).catch(()=>{});
          throw error;
        }
      }
      deletedVaultHeroIds.add(safeVaultId);
      lastSyncedVaultHash.delete(safeVaultId);
      pendingVault.delete(safeVaultId);
      if(vaultOnlyFailure&&!pendingVault.size)reportSave(false);
    });
    const list = await listSavedCharacters();
    publishVault(list);
    res.json({ ok: true, characters: list });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// Serve production static files for Desktop Mode and direct IP connections
if (fsSync.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { index: false }));
  app.use((req, res, next) => {
    if (
      req.method !== 'GET' ||
      req.path.startsWith('/api') ||
      req.path.startsWith('/socket.io') ||
      req.path.startsWith('/uploads')
    ) {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

io.use((socket, next) => {
  const expected = socket.handshake.auth?.session;
  if (expected && (!gmRoomOpen || expected !== roomSession)) return next(new Error('SESSION_ENDED'));
  if (compatibleVersion(socket.handshake.auth?.version)) return next();
  next(Object.assign(new Error('VERSION_MISMATCH'), { data: { version: TABLE_VERSION } }));
});
io.on('connection', (socket) => {
  // Initial handshake sends sanitized view until GM identifies via presence:identify / room:gm-open
  const remoteAddr = String(socket.handshake.address || '');
  const isLocalSocket =
    !socket.handshake.headers['cf-connecting-ip'] &&
    (remoteAddr === '127.0.0.1' || remoteAddr === '::1' || remoteAddr === '::ffff:127.0.0.1');
  if(sealed){socket.disconnect(true);return;}
  socket.use((_,next)=>sealed?socket.disconnect(true):next());
  if(isLocalSocket){
    localMonitors.add(socket.id);
    socket.once('disconnect',()=>localMonitors.delete(socket.id));
    socket.emit('storage:failed',lastSaveFailed,vaultOnlyFailure);
    socket.on('storage:retry',async reply=>{
      if(typeof reply!=='function')return;
      try{
        if(lastSaveFailed)await flushPendingPersist();
        reply(!lastSaveFailed);
      }catch{reply(false);}
    });
  }
  sendSnapshot(socket);
  listSavedCharacters()
    .then((list) => socket.emit('characters:saved-updated', vaultForViewer(list,isLocalSocket)))
    .catch(() => {});
  // A window can return to an active room without reconnecting its socket.
  function syncDecisions(){
    socket.emit('fall:prompt',fallQueueView(falls,isSocketGm(socket.id)));
    socket.emit('duel:updated', liveDuel);
    socket.emit('duel:pending', duelClaimed && liveDuel?.phase==='ready-attack' ? liveDuel.id : null);
    socket.emit('counterspell:prompt', liveCounterspell?.resolved ? null : liveCounterspell);
    socket.emit('save-prompt:updated', tacticalSaveQueue.current);

  }
  syncDecisions();
  sendReactions(socket.id);
  socket.emit('check:updated', sanitizeSkillCheckForSocket(activeSkillCheck, socket.id));
  socket.emit('spotlight:updated', {left:null,right:null});
  socket.emit('pointer:bulk', Array.from(activePointers.values()));
  socket.emit('tunnel:status', publicTunnelState);
  socket.emit('presence:list', Array.from(connectedPlayers.values()));
  io.emit('presence:count', io.engine.clientsCount);

  socket.on(
    'presence:identify',
    (info: Omit<ConnectedPlayerInfo, 'socketId'> & { inLobby?: boolean }) => {
      if (!info || !info.playerId) return;
      const expected = socket.handshake.auth?.session;
      if (expected && (!gmRoomOpen || expected !== roomSession)) {
        socket.emit('room:closed', { reason: 'A sessão mudou. Entre novamente pelo convite atual.' });
        return;
      }
      const isGmRole = info.role === 'gm' && (isLocalSocket || gmHostSocketIds.has(socket.id));
      const before=connectedPlayers.get(socket.id);
      connectedPlayers.set(socket.id, {
        socketId: socket.id,
        playerId: info.playerId,
        inLobby: info.inLobby === true,
        playerName: info.playerName || 'Aventureiro',
        playerColor: info.playerColor || '#f59e0b',
        role: isGmRole ? 'gm' : 'player',
        characterId: info.characterId,
        characterName: info.characterName,
      });
      recording.sync();
      if(!info.inLobby && (!before||before.inLobby))syncDecisions();
      sendStage(socket.id,true);
      sendReactions(socket.id);
      socket.emit('scene:view', interlude.view(info.playerId));
      if(!info.inLobby && (!before||before.inLobby))socket.emit('music:resume',roomMusic.read());
      if (isGmRole && !info.inLobby) {
        for (const [id,cast] of paidSpellEffects) if (!io.sockets.sockets.has(cast.owner)) socket.emit('spell:ready',id);
        gmHostSocketIds.add(socket.id);
        if (gmDisconnectTimer) {
          clearTimeout(gmDisconnectTimer);
          gmDisconnectTimer = null;
        }
        openRoom();
      }
      if(!before||before.inLobby!==info.inLobby||before.role!==info.role||before.playerId!==info.playerId)syncRequests(socket.id);
      // Send role-accurate state snapshot immediately after identification (so GM sees secrets & players see their whispers/spotted markers!)
      sendSnapshot(socket,{
        identified: socket.id, session: gmRoomOpen ? roomSession : ''
      });
      socket.emit('check:updated', sanitizeSkillCheckForSocket(activeSkillCheck, socket.id));
      if(!before||before.inLobby!==info.inLobby||before.role!==info.role||before.playerId!==info.playerId||before.characterId!==info.characterId)
        knownLetters.delete(socket.id);
      syncLetters(socket.id);
      sendReceipts();
      io.emit('presence:list', Array.from(connectedPlayers.values()));
    }
  );

  socket.on('recording:command',async (cmd:RecordingCommand,ack:(reply:RecordingReply)=>void)=>{
    if(typeof ack!=='function')return;
    try{
      const localHost=isLocalSocket&&gmHostSocketIds.has(socket.id)&&gmRoomOpen;
      ack(await recording.command(socket.id,localHost,cmd));
    }catch{ack({error:'Não foi possível atualizar o registro.'});}
  });

  socket.on('gm:table-command', (cmd: GmTableCommand & { campaignId: string }, reply: (error: string | null) => void) => {
    if (typeof reply !== 'function') return;
    try {
      if (!isSocketGm(socket.id)) throw new Error('Apenas o mestre pode fazer isso.');
      if (cmd?.campaignId !== campaignState.id) throw new Error('A campanha mudou. Abra a mesa novamente.');
      if(cmd.kind==='camp-rest'){
        const rest=resolveCamp(campaignState,cmd,crypto.randomUUID());
        campaignState=rest.state;
        pendingRequests=pendingRequests.filter(req=>!cmd.ids.includes(req.characterId)||
          !(req.type==='short-rest'||cmd.mode==='long'&&req.type==='long-rest'));
        publishRequests();
        for(const [sid,player] of connectedPlayers){
          if(player.inLobby)continue;
          const personal=rest.report.find(r=>r.id===player.characterId);
          io.to(sid).emit('rest:banner',personal?{...rest.banner,summary:personal.name+' · '+personal.summary}:rest.banner);
        }
      } else if (cmd.kind === 'vault-access') {
        if(typeof cmd.unlocked!=='boolean')throw Error('Escolha um modo de retirada.');
        const {inventory,gold,revision}=vaultStock(campaignState);
        campaignState={...campaignState,groupTreasury:{...campaignState.groupTreasury,inventory,gold,revision:revision+1,unlocked:cmd.unlocked}};
      } else if(cmd.kind==='vault-balance'){
        const treasury=campaignState.groupTreasury;
        if(!Number.isSafeInteger(cmd.gold)||cmd.gold<0)throw Error('Informe uma quantia inteira de ouro.');
        if(cmd.previous!==treasury.gold)throw Error('O saldo mudou. Confira a quantia antes de ajustar.');
        const entry:CombatLogEntry={id:'treasury-'+crypto.randomUUID(),timestamp:new Date().toISOString(),
          category:'system',actorName:'Mestre',actorKind:'system',summary:'ajustou o baú de '+treasury.gold+' para '+cmd.gold+' PO'};
        campaignState={...campaignState,groupTreasury:{...treasury,gold:cmd.gold,revision:(treasury.revision||0)+1},
          combatLog:[...(campaignState.combatLog||[]),entry].slice(-120)};
      } else if (cmd.kind === 'travel') {
        if (liveDuel || tacticalSaveQueue.current) throw new Error('Conclua o ataque ou a salvaguarda antes da viagem.');
        checkTravel(cmd.passengers);
        campaignState=travelParty(campaignState,cmd);
      } else if (cmd.kind === 'deploy') {
        campaignState=deployGroup(campaignState,cmd);
      } else if (cmd.kind==='clock'||cmd.kind==='tick') {
        campaignState=changeStoryClock(campaignState,cmd,()=>crypto.randomUUID());
      } else if (cmd.kind === 'challenge') {
        campaignState = applyChallengeCommand(campaignState, cmd);
        if (activeSkillCheck?.challengeId === cmd.id &&
            !campaignState.skillChallenges?.some(c => c.id === cmd.id && c.status === 'active')) {
          activeSkillCheck = null;
          broadcastSkillCheck();
        }
      } else if (cmd.kind === 'battle-archive') {
        campaignState=editBattle(campaignState,cmd);
      } else if (cmd.kind === 'battle-xp') {
        campaignState=payBattle(campaignState,cmd);
      } else if (cmd.kind === 'quest-complete') {
        campaignState = completeQuest(campaignState,cmd.questId,cmd.preview);
      } else if (cmd.kind === 'correct') {
        const before=campaignState;
        campaignState = correctVitality(before, cmd.entryId, cmd.revision, cmd.amount,cmd.preview);
        if(before!==campaignState)campaignState=reviseCredit(campaignState,cmd.entryId);
        const target=before.combatLog?.find(e=>e.id===cmd.entryId)?.vitality;
        const tokenId=target?.tokenId||target?.characterId;
        if(before!==campaignState&&tokenId&&target){
          const mapId=originalToken(before,target)?.mapId;
          const key=authorityKey(mapId,tokenId);
          recentDamageAuthority.set(key,{...recentDamageAuthority.get(key),mapId,
            tokenId,charId:target?.characterId,...recordVitality()});
        }
      } else if (cmd.kind === 'assign' || cmd.kind === 'kick') {
        const player = connectedPlayers.get(cmd.socketId);
        if (!player || player.role !== 'player' || isSocketGm(cmd.socketId)) throw new Error('O jogador já não está disponível.');
        const sessions = [...connectedPlayers.values()].filter(p => p.playerId === player.playerId && !isSocketGm(p.socketId));
        if (cmd.kind === 'assign') {
          const hero = campaignState.characters.find(c => c.id === cmd.characterId);
          if (!hero || (hero.ownerPlayerId && hero.ownerPlayerId !== player.playerId))
            throw new Error('Escolha um personagem disponível.');
          campaignState = { ...campaignState, characters: campaignState.characters.map(c => {
            if (c.id !== hero.id && c.ownerPlayerId !== player.playerId) return c;
            return { ...c, assignmentRevision: (c.assignmentRevision || 0) + 1,
              ownerPlayerId: c.id === hero.id ? player.playerId : undefined,
              ...(c.id === hero.id ? { playerName: player.playerName } : {}) };
          }) };
          for (const session of sessions) {
            session.characterId = hero.id;
            session.characterName = hero.name;
            io.to(session.socketId).emit('room:assigned', { characterId: hero.id });
          }
          io.emit('presence:list', [...connectedPlayers.values()]);
        } else {
          for (const session of sessions) {
            const client = io.sockets.sockets.get(session.socketId);
            client?.emit('room:closed', { reason: 'O mestre removeu você desta sala.', title: 'Saída da mesa' });
            client?.disconnect(true);
          }
        }
        pendingRequests = pendingRequests.filter(r => r.requesterPlayerId !== player.playerId);
        publishRequests();
      } else throw new Error('Comando desconhecido.');
      broadcastCampaignUpdated();
      schedulePersistState(450);
      reply(null);
    } catch (error) {
      reply(error instanceof Error ? error.message : 'O comando falhou.');
    }
  });

  socket.on('room:gm-open', () => {
    if (!isLocalSocket && !gmHostSocketIds.has(socket.id)) return;
    gmHostSocketIds.add(socket.id);
    if (gmDisconnectTimer) {
      clearTimeout(gmDisconnectTimer);
      gmDisconnectTimer = null;
    }
    openRoom();
    syncRequests(socket.id);
    sendSnapshot(socket);
  });

  socket.on('room:gm-leave', () => {
    if (!gmHostSocketIds.delete(socket.id)) return;
    closeRoom('O Mestre saiu da mesa — a sala foi encerrada automaticamente.');
  });

  socket.on('campaign:patch', async (nextState: CampaignState, base?: CombatPatchBase) => {
    try {
      if (!nextState || !nextState.compendium) return;
      if (!isSocketGm(socket.id) && nextState.maps?.some(map => !campaignState.maps.some(m => m.id === map.id)
          && (!base?.maps || base.maps.added.includes(map.id)))) {
        sendSnapshot(socket);
        return;
      }
      // Never allow a stale patch from a previous campaign to overwrite or pollute the newly loaded campaign!
      if (nextState.id && nextState.id !== campaignState.id) return;
      const beforeStep=campaignState;
      if(base?.turnStep && (!acceptsStep(beforeStep,base,isSocketGm(socket.id),connectedPlayers.get(socket.id)?.characterId) ||
          (nextState.travelRevision||0)!==(beforeStep.travelRevision||0))){
        sendSnapshot(socket);
        return;
      }
      // A sheet may still be in flight when the party crosses maps. Rebase only
      // the edited fields, never restore the old token layout or paused encounter.
      const crossed = !!base && (base.mapId !== campaignState.activeMapId ||
        (nextState.travelRevision || 0) !== (campaignState.travelRevision || 0));
      if (crossed) {
        if (!base?.sheets) {
          sendSnapshot(socket);
          return;
        }
        const changed = base.sheets.changed;
        const heroes = nextState.characters;
        const lootRevision = nextState.lootRevision;
        nextState = { ...campaignState, characters:heroes, lootRevision };
        base = { ...base, compendiumChanged:false, questChanged:false, previousQuests:undefined,
          sheets:{...base.sheets,changed:Object.fromEntries(Object.entries(changed).map(([id,fields])=>
            [id,fields.filter(field=>field!=='tokenMapId')]))} };
      }
      let rebasedSettings=false;
      if(!crossed && base?.settingsBefore!==undefined){
        const settings=base.settingsBefore===null ? campaignState.settings :
          mergeEditedValue(campaignState.settings,base.settingsBefore,nextState.settings) as CampaignState['settings'];
        rebasedSettings=JSON.stringify(settings)!==JSON.stringify(nextState.settings);
        nextState={...nextState,settings};
      }
      let rebasedMaps=false;
      if(base?.maps && !crossed){
        const maps=mergeMapChanges(campaignState.maps,nextState.maps,base.maps);
        if(!maps.some(m=>m.id===nextState.activeMapId)){
          sendSnapshot(socket);
          return;
        }
        rebasedMaps=JSON.stringify(maps)!==JSON.stringify(nextState.maps);
        nextState={...nextState,maps};
      }
      let compendiumReconciled = false;
      if (isSocketGm(socket.id) && (base?.npcManaBefore || base?.editedNpcManaIds)) {
        const before=new Map(base.npcManaBefore?.map(n=>[n.id,n]));
        const edited = new Set(base.editedNpcManaIds);
        nextState = { ...nextState, npcs: nextState.npcs.map(n => {
          const live=campaignState.npcs.find(p=>p.id===n.id);
          if(!live || edited.has(n.id))return n;
          const old=before.get(n.id);
          const maxMp=old && npcMana(n).max!==old.max ? n.maxMp : live.maxMp;
          const mp=old ? Math.max(0,Math.min(maxMp??10,npcMana(live).current+npcMana(n).current-old.current)) : live.mp;
          if(mp===n.mp && maxMp===n.maxMp)return n;
          compendiumReconciled=true;
          return {...n,mp,maxMp};
        }) };
      }
      if (typeof base?.compendiumChanged === 'boolean') {
        const merged = base.compendiumChanged ? mergeEditedValue(campaignState.compendium, base.previousCompendium, nextState.compendium) as CampaignState['compendium'] : campaignState.compendium;
        compendiumReconciled ||= JSON.stringify(merged) !== JSON.stringify(nextState.compendium);
        nextState = { ...nextState, compendium: merged };
      }
      if (!isSocketGm(socket.id) || base?.questChanged === false) {
        compendiumReconciled ||= JSON.stringify(nextState.questLog) !== JSON.stringify(campaignState.questLog);
        nextState = {...nextState, questLog: campaignState.questLog};
      } else if (base?.previousQuests) {
        const quests = mergeEditedValue(campaignState.questLog || [], base.previousQuests, nextState.questLog || []) as CampaignState['questLog'];
        compendiumReconciled ||= JSON.stringify(quests) !== JSON.stringify(nextState.questLog);
        nextState = {...nextState, questLog: quests};
      }
      // Stock moves only through parcel:send. A sheet or map edit may carry an old copy.
      const treasury=campaignState.groupTreasury;
      const items=base?.treasuryChanged && base.previousTreasuryNotes && !crossed
        ? mergeEditedValue(treasury.items,base.previousTreasuryNotes,nextState.groupTreasury.items) as typeof treasury.items
        : treasury.items;
      const groupTreasury={...treasury,items};
      compendiumReconciled ||= JSON.stringify(nextState.groupTreasury)!==JSON.stringify(groupTreasury);
      nextState = {...nextState, groupTreasury};
      const storedIds=new Set(treasury.inventory?.map(i=>i.itemId));
      const missing=campaignState.compendium.items.filter(i=>storedIds.has(i.id)&&!nextState.compendium.items.some(n=>n.id===i.id));
      if(missing.length){
        nextState={...nextState,compendium:{...nextState.compendium,items:[...nextState.compendium.items,...missing]}};
        compendiumReconciled=true;
      }
      nextState={...nextState,campRevision:campaignState.campRevision};
      const staleLoot = (nextState.lootRevision || 0) < (campaignState.lootRevision || 0);
      const mergedSheets = base?.sheets && mergeSheetChanges(campaignState.characters, nextState.characters, base.sheets, staleLoot, nextState.compendium.customResources);
      const sheetsDiffer = Boolean(mergedSheets && JSON.stringify(mergedSheets) !== JSON.stringify(nextState.characters));
      if (mergedSheets) nextState = { ...nextState, characters: mergedSheets };
      if (staleLoot) {
        nextState = {...nextState,maps:preserveTreasure(campaignState,nextState)};
        // Keep the processed claim while still applying concurrent movement, HP and turn updates.
        nextState = { ...nextState, activeLootChest: campaignState.activeLootChest, lootRevision: campaignState.lootRevision,
          characters: nextState.characters.map(hero => {
            const live = campaignState.characters.find(c => c.id === hero.id);
            return !base?.sheets && live ? { ...hero, gold: live.gold, inventory: live.inventory } : hero;
          }) };
      }
      const prevRolls = campaignState.rollLog || [];
      const prevCombatLog = campaignState.combatLog || [];
      const prevChatLog = campaignState.chatLog || [];
      const priorCombat=campaignState.combat;
      const priorMap=campaignState.activeMapId;
      if(!isSocketGm(socket.id)&&priorCombat.active&&nextState.combat?.active&&
        priorCombat.openingId!==nextState.combat.openingId){
        nextState={...nextState,combat:{...nextState.combat,openingId:priorCombat.openingId}};
      }
      let rebasedCombat=false;
      if(!crossed && base?.mapId===priorMap && nextState.activeMapId===priorMap && base.combatBefore!==undefined){
        const live=isSocketGm(socket.id)?priorCombat:
          playerInitiative(campaignState,initiativeViewers(campaignState,connectedPlayers.get(socket.id)));
        if(!sameDestination(live,base)){
          sendSnapshot(socket);
          return;
        }
        const combat=mergeCombatEdit(live,base.combatBefore,nextState.combat);
        const activeDomain=base.domainChanged===false?campaignState.activeDomain:nextState.activeDomain;
        rebasedCombat=JSON.stringify(combat)!==JSON.stringify(nextState.combat) ||
          JSON.stringify(activeDomain)!==JSON.stringify(nextState.activeDomain);
        nextState={...nextState,combat,activeDomain};
      }
      if(!crossed && base && isSocketGm(socket.id)){
        const pausedMapCombats=mergePausedCombats(campaignState,nextState,base);
        rebasedCombat ||= JSON.stringify(pausedMapCombats)!==JSON.stringify(nextState.pausedMapCombats);
        nextState={...nextState,pausedMapCombats};
      }
      const incomingView = isSocketGm(socket.id)
        ? nextState
        : preserveGmSecretsOnPlayerPatch(nextState, campaignState, connectedPlayers.get(socket.id));
      const maneuverView=preserveStealth(campaignState,preserveAid(campaignState,preserveShove(campaignState,incomingView)));
      const incomingLights=preserveCarriedLights(campaignState,maneuverView);
      const incomingSafe=preserveDoors(campaignState,incomingLights,isSocketGm(socket.id));
      const encounter = preserveNewCombatants(campaignState, switchCombatMap(campaignState, incomingSafe), base);
      const reconciled = addLateCombatants(campaignState, encounter).next;
      const normalized = normalizeCampaign(reconciled);

      // Protect recent authoritative server events (Death Save, Damage/Heal, Live Token Move)
      // from being reverted by concurrent or same-client stale campaign:patch snapshots!
      const nowMs = Date.now();
      let protectedChars = normalized.characters;
      let protectedMaps = normalized.maps;
      let protectedCombatants = normalized.combat.combatants;
      let protectedBoss = normalized.activeBoss;
      let restoredAnyAuthoritative = rebasedSettings || rebasedMaps || rebasedCombat || incomingSafe!==incomingView || crossed || compendiumReconciled || sheetsDiffer || staleLoot || reconciled !== incomingSafe || incomingSafe.combat !== nextState.combat;

      protectedChars = protectedChars.map(c => {
        const saved = campaignState.characters.find(hero => hero.id === c.id);
        if (!saved || (saved.assignmentRevision || 0) <= (c.assignmentRevision || 0)) return c;
        restoredAnyAuthoritative = true;
        return { ...c, ownerPlayerId: saved.ownerPlayerId, playerName: saved.playerName, assignmentRevision: saved.assignmentRevision };
      });

      // Undo and legacy full snapshots have no edit baseline. Only those use the old time window.
      const latest=campaignState.vitalityRevision??0;
      const seen=base?.vitalityRevision;
      const observed=typeof seen==='number'&&Number.isSafeInteger(seen)&&seen>=0&&seen<=latest?seen:undefined;
      for (const [charId, info] of observed===latest?[]:recentDeathSaveAuthority.entries()) {
        if (observed===undefined ? nowMs-info.at>1800||info.socketId===socket.id : observed>=info.revision) continue;
        const authChar = campaignState.characters.find((c) => c.id === charId);
        if (!authChar) {recentDeathSaveAuthority.delete(charId);continue;}
        restoredAnyAuthoritative = true;
        protectedChars = protectedChars.map((c) =>
          c.id === charId
            ? {
                ...c,
                hp: authChar.hp,
                deathSaves: authChar.deathSaves,
                activeConditionIds: authChar.activeConditionIds,
              }
            : c
        );
        protectedMaps = protectedMaps.map((m) => ({
          ...m,
          tokens: m.tokens.map((t) =>
            t.type === 'character' && t.referenceId === charId
              ? { ...t, hp: authChar.hp, activeConditionIds: authChar.activeConditionIds }
              : t
          ),
        }));
        const authCb = campaignState.combat.combatants.find(
          (cb) => cb.type === 'character' && cb.referenceId === charId
        );
        const isNewDeathSaveTurn = normalized.combat.combatants[normalized.combat.currentTurnIndex]?.id === authCb?.id &&
          (campaignState.combat.round !== normalized.combat.round ||
           campaignState.combat.combatants[campaignState.combat.currentTurnIndex]?.id !== authCb?.id);
        if (authCb && !isNewDeathSaveTurn) {
          protectedCombatants = protectedCombatants.map((cb) =>
            cb.type === 'character' && cb.referenceId === charId
              ? {
                  ...cb,
                  hp: authCb.hp,
                  actionAvailable: authCb.actionAvailable,
                  actionsRemaining: authCb.actionsRemaining,
                  revivedLostActionPending: authCb.revivedLostActionPending,
                  deathSaveRolledThisTurn: authCb.deathSaveRolledThisTurn,
                }
              : cb
          );
        }
      }

      // Never let a pre-impact edit undo damage, even after a long network delay.
      for (const [key, info] of observed===latest?[]:recentDamageAuthority.entries()) {
        if (observed===undefined ? nowMs-info.at>1400 : observed>=info.revision) continue;
        const authTok = campaignState.maps.find(m=>m.id===info.mapId)?.tokens.find(t=>t.id===info.tokenId);
        const onMap=info.mapId===campaignState.activeMapId&&normalized.activeMapId===info.mapId;
        const authChar = info.charId
          ? campaignState.characters.find((c) => c.id === info.charId)
          : undefined;
        const authCb = campaignState.combat.combatants.find(
          (cb) =>
            (onMap && cb.tokenId === info.tokenId) ||
            Boolean(info.charId && cb.type === 'character' && cb.referenceId === info.charId)
        );
        if (!authTok&&!authChar&&!authCb) {recentDamageAuthority.delete(key);continue;}
        if (authTok) {
          restoredAnyAuthoritative = true;
          protectedMaps = protectedMaps.map((m) => ({
            ...m,
            tokens: m.tokens.map((t) =>
              m.id===info.mapId && t.id === info.tokenId
                ? {
                    ...t,
                    hp: authTok.hp,
                    activeConditionIds: authTok.activeConditionIds,
                    bossPhase: authTok.bossPhase,
                    triggeredBossPhaseIds: authTok.triggeredBossPhaseIds,
                    legendaryActionsRemaining: authTok.legendaryActionsRemaining,
                  }
                : t
            ),
          }));
        }
        if (authChar) {
          restoredAnyAuthoritative = true;
          protectedChars = protectedChars.map((c) =>
            c.id === authChar.id
              ? {
                  ...c,
                  hp: authChar.hp,
                  tempHp: authChar.tempHp,
                  deathSaves: authChar.deathSaves,
                  activeConditionIds: authChar.activeConditionIds,
                }
              : c
          );
        }
        if (authCb) {
          restoredAnyAuthoritative = true;
          const prevActiveId =
            campaignState.combat?.combatants?.[campaignState.combat.currentTurnIndex]?.id;
          const nextActiveId =
            normalized.combat?.combatants?.[normalized.combat.currentTurnIndex]?.id;
          const turnJustAdvancedToAuthCb = Boolean(
            normalized.combat?.active &&
              nextActiveId === authCb.id &&
              (prevActiveId !== nextActiveId ||
                normalized.combat.round !== campaignState.combat?.round)
          );
          protectedCombatants = protectedCombatants.map((cb) =>
            cb.id === authCb.id
              ? {
                  ...cb,
                  hp: authCb.hp,
                  effects: authCb.effects,
                  // NEVER overwrite freshly restored turn actions on normal damage!
                  // Only enforce BG3 revive penalty when combat:apply-damage actually revived this combatant
                  // and the turn did not just transition onto them!
                  ...(info.revivedOutOfTurn && !turnJustAdvancedToAuthCb
                    ? { revivedLostActionPending: authCb.revivedLostActionPending }
                    : {}),
                  ...(info.revivedOnOwnTurn && !turnJustAdvancedToAuthCb
                    ? {
                        actionAvailable: authCb.actionAvailable,
                        actionsRemaining: authCb.actionsRemaining,
                      }
                    : {}),
                }
              : cb
          );
        }
        if (onMap && campaignState.activeBoss && (campaignState.activeBoss.tokenId||campaignState.activeBoss.id) === info.tokenId) {
          protectedBoss = campaignState.activeBoss;
        }
      }

      // An in-flight snapshot can predate an adjustment while advancing the turn.
      // Keep only the corrected resources from the server in that case.
      const incomingHistoryIds = new Set((normalized.combatLog || []).map(e => e.id));
      for (const entry of prevCombatLog) {
        const record = entry.vitality;
        // Private corrections never appear in a player snapshot. A current revision already includes them.
        if (!record?.revision || (entry.gmOnly && observed === latest) || incomingHistoryIds.has(entry.id + '-correction-' + record.revision)) continue;
        const character = campaignState.characters.find(c => c.id === record.characterId);
        const origin=originalToken(campaignState,record);
        const token=origin?.token;
        const hp = character?.hp ?? token?.hp;
        if (hp === undefined) continue;
        restoredAnyAuthoritative = true;
        if (character) protectedChars = protectedChars.map(c => c.id === character.id ? { ...c, hp, tempHp: character.tempHp } : c);
        const tokenIds = new Set<string>();
        protectedMaps = protectedMaps.map(map => ({ ...map, tokens: map.tokens.map(t => {
          if(character ? t.type!=='character'||t.referenceId!==character.id : map.id!==origin?.mapId||t.id!==record.tokenId)return t;
          if(map.id===normalized.activeMapId)tokenIds.add(t.id);
          return { ...t, hp };
        }) }));
        protectedCombatants = protectedCombatants.map(cb =>
          (cb.tokenId && tokenIds.has(cb.tokenId)) || (character && cb.type === 'character' && cb.referenceId === character.id)
            ? { ...cb, hp } : cb);
        if (protectedBoss && tokenIds.has(protectedBoss.tokenId||protectedBoss.id)) protectedBoss = { ...protectedBoss, hp };
      }

      // 3. Protect recent live token:move coordinates from other clients' concurrent patches
      for (const [tokId, mv] of recentMoveAuthority.entries()) {
        if (nowMs - mv.at > 1500) {
          recentMoveAuthority.delete(tokId);
          continue;
        }
        if (base?.maps || mv.socketId === socket.id) continue;
        restoredAnyAuthoritative = true;
        protectedMaps = protectedMaps.map((m) =>
          m.id !== mv.mapId
            ? m
            : {
                ...m,
                tokens: m.tokens.map((t) => (t.id === tokId ? { ...t, x: mv.x, y: mv.y } : t)),
              }
        );
      }

      const finalNormalized: CampaignState = restoredAnyAuthoritative
        ? syncCampaignDerivedCharacterStats({
            ...normalized,
            characters: protectedChars,
            maps: protectedMaps,
            activeBoss: protectedBoss,
            combat: { ...normalized.combat, combatants: protectedCombatants },
          })
        : normalized;

      // Rolls and chat are committed by their own events. A sheet snapshot may
      // omit private entries or still contain records evicted from the archive.
      // A delayed sheet cannot resurrect expired or explicitly cleared rows.
      // Clear only what the GM saw, keeping arrivals from concurrent players.
      const proposed = finalNormalized.combatLog || [];
      const cleared = new Set(isSocketGm(socket.id) && !proposed.length ? base?.combatLogCleared : []);
      const added = new Set(base?.combatLogAdded);
      const known = new Set(prevCombatLog.map(row => row.id));
      const history = prevCombatLog.filter(row => !cleared.has(row.id));
      for (const row of proposed) {
        if (!row?.id || !added.has(row.id) || known.has(row.id)) continue;
        known.add(row.id);
        history.push(row);
      }
      const mergedCombatLog = history.slice(-120);
      if (proposed.length !== mergedCombatLog.length ||
          proposed.some((row, index) => row.id !== mergedCombatLog[index]?.id)) {
        restoredAnyAuthoritative = true;
      }

      const clocks=roundClocks(campaignState,finalNormalized);
      const clocksChanged=clocks!==campaignState.storyClocks;
      const report=priorCombat.active&&!finalNormalized.combat.active&&priorMap===finalNormalized.activeMapId&&
        finalNormalized.combat.requestReport&&isSocketGm(socket.id)?finalizeReport(campaignState):undefined;
      const battleReports=report?rememberBattle(report,campaignState.battleReports):campaignState.battleReports;
      const battleBooks=campaignState.battleBooks?.filter(b=>b.mapId===finalNormalized.activeMapId
        ? finalNormalized.combat.active && (priorMap!==b.mapId||priorCombat.active)
        : finalNormalized.pausedMapCombats?.[b.mapId]?.active);
      campaignState = {
        ...finalNormalized,
        combat:{...finalNormalized.combat,requestReport:undefined},
        battleBooks, battleReports,
        vitalityRevision:campaignState.vitalityRevision,
        sceneMemories: campaignState.sceneMemories,
        storyClocks: clocks?.filter(c=>finalNormalized.maps.some(m=>m.id===c.mapId)),
        skillChallenges: campaignState.skillChallenges,
        rollLog: prevRolls,
        combatLog: mergedCombatLog,
        chatLog: prevChatLog,
      };
      // Forget removed entities, but retain a hero's result while its map token is replaced.
      if(recentDeathSaveAuthority.size || recentDamageAuthority.size){
        const heroes=new Set(campaignState.characters.map(h=>h.id));
        const tokens=new Set(campaignState.maps.flatMap(m=>m.tokens.map(t=>t.id)));
        for(const id of recentDeathSaveAuthority.keys())if(!heroes.has(id))recentDeathSaveAuthority.delete(id);
        for(const [key,info] of recentDamageAuthority){
          if(!tokens.has(info.tokenId)&&!(info.charId&&heroes.has(info.charId)))recentDamageAuthority.delete(key);
        }
      }
      // Broadcast immediately so disk I/O never adds network latency across clients
      const opened=campaignState.combat;
      const announce=opened.active&&opened.openingId&&opened.openingId!==priorCombat.openingId&&
        opened.round===1&&priorMap===campaignState.activeMapId&&(!priorCombat.active||isSocketGm(socket.id));
      if(base?.turnStep?.direction===1 && firstVisit(beforeStep,campaignState))resolveTurnEffects(beforeStep);
      const superseded=base?.seenSnapshot!==undefined && base.seenSnapshot!==socket.data.snapshotRevision;
      if (superseded||base?.turnStep||restoredAnyAuthoritative||announce||report||clocksChanged) {
        broadcastCampaignUpdated();
      } else {
        broadcastCampaignUpdated(socket.id);
      }
      if(report)io.emit('combat:mvp-summary',{...report,reward:undefined});
      if(announce)io.emit('initiative:ceremony',{id:opened.openingId,mapId:campaignState.activeMapId});
      persistState().catch((err) => {
        console.error('[SERVER] Erro ao salvar em campaign:patch:', err);
      });
    } catch (err) {
      console.error('[SERVER] Erro em campaign:patch:', err);
    }
  });

  // Lightweight live token coordinate delta (~80 bytes) so multiple users can drag tokens simultaneously with zero lag
  socket.on(
    'token:move',
    (payload: { campaignId:string; mapId: string; moves: Array<{ id: string; x: number; y: number }> }) => {
      try {
        if (payload?.campaignId!==campaignState.id || !payload?.mapId || !Array.isArray(payload.moves) || payload.moves.length === 0) return;
        const targetMap = campaignState.maps.find((m) => m.id === payload.mapId);
        if (!targetMap) return;

        const moveById = new Map<string, { x: number; y: number }>();
        for (const mv of payload.moves) {
          if (!mv?.id || typeof mv.x !== 'number' || typeof mv.y !== 'number') continue;
          if (!Number.isFinite(mv.x) || !Number.isFinite(mv.y)) continue;
          moveById.set(mv.id, { x: mv.x, y: mv.y });
        }
        if (moveById.size === 0) return;

        const sanitizedMoves: Array<{ id: string; x: number; y: number }> = [];
        let changed = false;
        const nextMaps = campaignState.maps.map((m) => {
          if (m.id !== payload.mapId) return m;
          const nextTokens = m.tokens.map((t) => {
            const mv = moveById.get(t.id);
            if (!mv) return t;
            const sz = Math.max(1, t.size || 1);
            const nx = Math.max(0, Math.min(Math.max(0, m.gridWidth - sz), Math.round(mv.x)));
            const ny = Math.max(0, Math.min(Math.max(0, m.gridHeight - sz), Math.round(mv.y)));
            sanitizedMoves.push({ id: t.id, x: nx, y: ny });
            if (t.x === nx && t.y === ny) return t;
            changed = true;
            return { ...t, x: nx, y: ny };
          });
          return changed ? { ...m, tokens: nextTokens } : m;
        });

        if (changed) {
          campaignState = { ...campaignState, maps: nextMaps };
          const nowMv = Date.now();
          sanitizedMoves.forEach((mv) => {
            recentMoveAuthority.set(mv.id, {
              mapId: payload.mapId,
              x: mv.x,
              y: mv.y,
              socketId: socket.id,
              at: nowMv,
            });
          });
          schedulePersistState(900);
        }
        if (sanitizedMoves.length > 0) {
          recording.event('movement',p=>({map:p.id(payload.mapId),player:p.id(connectedPlayers.get(socket.id)?.playerId),
            moves:sanitizedMoves.map(t=>[p.id(t.id),t.x,t.y])}));
          recording.capture();
          const hidden=new Map(targetMap.tokens.filter(t=>t.isHidden&&moveById.has(t.id)).map(t=>[t.id,t]));
          const update={campaignId:campaignState.id,mapId:payload.mapId,moves:sanitizedMoves};
          if(!hidden.size)socket.broadcast.emit('token:moved',update);
          else for(const [id,peer] of io.sockets.sockets){
            if(id===socket.id)continue;
            if(isSocketGm(id)){peer.emit('token:moved',update);continue;}
            const viewers=initiativeViewers(campaignState,connectedPlayers.get(id));
            const moves=sanitizedMoves.filter(m=>{
              const token=hidden.get(m.id);
              return !token||seesMapToken(token,viewers);
            });
            if(moves.length)peer.emit('token:moved',{...update,moves});
          }
        }
      } catch (err) {
        console.error('[SERVER] Erro em token:move:', err);
      }
    }
  );

  function publishRoll(entry:RollLogEntry,casterId?:string,campaignId?:string){
    try {
      const player = connectedPlayers.get(socket.id);
      if (!entry?.id || !player || player.inLobby || campaignId !== campaignState.id ||
          campaignState.rollLog.some(r => r.id === entry.id)) return;
      const hero = entry.challengeRoll && campaignState.characters.find(c => c.id === entry.challengeRoll?.characterId);
      const canContribute = hero && (isSocketGm(socket.id) || (player && hero.ownerPlayerId === player.playerId));
      const previous = campaignState;
      if (canContribute) campaignState = recordChallengeRoll(campaignState, entry);
      const challengeChanged = previous !== campaignState;
      const observer=!isSocketGm(socket.id)&&player&&!player.inLobby&&campaignState.characters.find(c=>
        c.id===player.characterId&&c.ownerPlayerId===player.playerId);
      if(observer&&!previous.rollLog.some(r=>r.id===entry.id)){
        const spotted=spotMarkers(campaignState,observer,entry);
        if(spotted.state!==campaignState){
          campaignState=spotted.state;
          socket.emit('markers:spotted',spotted.names);
          broadcastCampaignUpdated();
        }
      }
      campaignState = {
        ...campaignState,
        rollLog: [entry, ...campaignState.rollLog].slice(0, 120),
      };
      // Secret rolls are NEVER leaked to non-GM player sockets!
      if (entry.isSecret) {
        for (const [sid, s] of io.sockets.sockets) {
          if (sid === socket.id || isSocketGm(sid)) {
            s.emit('roll:new', entry);
          }
        }
      } else {
        recording.capture();
        io.emit('roll:new', entry);
        if (challengeChanged) broadcastCampaignUpdated();
        const critical = criticalCinematic(entry, campaignState.activeMapId);
        if (critical) scheduleCritical(critical);
        else if(entry.strikeScene && !entry.isCrit && !previous.rollLog.some(r=>r.id===entry.id)){
          const cue=areaStrike(entry.id,entry.strikeScene,entry.damageTotal,entry.formula,entry.damageType,
            campaignState.maps.find(m=>m.id===campaignState.activeMapId),campaignState.characters,
            isSocketGm(socket.id)||campaignState.characters.some(h=>h.id===casterId&&player&&h.ownerPlayerId===player.playerId)?casterId:undefined);
          if(cue)io.emit('cinematic:strong-hit',cue);
        }
      }
      schedulePersistState(450);
    } catch (err) {
      console.error('[SERVER] Erro em roll:send:', err);
    }
  }
  socket.on('roll:send',publishRoll);

  const applyCombatDamage = (payload: CombatDamagePayload, duelRoll?: CombatLogEntry['duelRoll'], confirmedRoll?: RollLogEntry) => {
      try {
      if (!payload || !payload.targetTokenId || typeof payload.amount !== 'number' || !Number.isFinite(payload.amount)) {
        return;
      }
      const {
        targetTokenId,
        amount,
        isHeal,
        rollId,
        damageType,
        applyConditionId,
        conditionDurationRounds,
        isCrit,
        killerName,
        killerColor,
        killerPortraitUrl,
        suppressExecution,
        skipRevivePenalty,
      } = payload;

      if (payload.rollId && campaignState.rollLog.some(r => r.id === payload.rollId && r.applied)) return;
      if (payload.duelImpactId && appliedDuelImpacts.has(payload.duelImpactId)) return;
      // Locate target token/character/monster/NPC to resolve Damage Resistances / Immunities / Vulnerabilities
      const originMap=impactMap(campaignState,targetTokenId,payload.mapId);
      const foundToken=originMap?.tokens.find(t=>t.id===targetTokenId);
      const onActiveMap=originMap?.id===campaignState.activeMapId;
      const matchedRefId=foundToken?.referenceId;
      let targetName=foundToken?.name||'Alvo';
      if(payload.mapId&&!foundToken&&campaignState.maps.some(m=>m.tokens.some(t=>t.id===targetTokenId)))return;
      const targetChar=campaignState.characters.find(c=>foundToken?
        foundToken.type==='character'&&c.id===matchedRefId:c.id===targetTokenId);
      if (!foundToken&&!targetChar) return;
      const targetMonster =
        foundToken?.type === 'monster' && matchedRefId
          ? campaignState.compendium.monsters.find((mon) => mon.id === matchedRefId)
          : undefined;
      const targetNpc =
        foundToken?.type === 'npc' && matchedRefId
          ? campaignState.npcs.find((n) => n.id === matchedRefId)
          : undefined;

      // D&D 5e: ordinary healing cannot revive a permanently dead hero (prevents token/character HP split-brain!)
      const isTargetPermanentlyDead = Boolean(
        targetChar && (targetChar.deathSaves?.dead || (targetChar.deathSaves?.failures ?? 0) >= 3)
      );
      if (isHeal && isTargetPermanentlyDead) {
        sendImpact({tokenId:targetTokenId,amount:0,isHeal:true,state:'dead'},originMap?.id);
        return;
      }

      let effectiveAmount = Math.abs(amount);
      let affinity: VitalityRecord['affinity'] = 'normal';
      let affinityNote: string | undefined;

      if (!isHeal && damageType) {
        const res = resolveDamageWithAffinities(effectiveAmount, damageType, {
          immunities:
            targetChar?.damageImmunities ||
            targetMonster?.damageImmunities ||
            targetNpc?.damageImmunities,
          resistances:
            targetChar?.damageResistances ||
            targetMonster?.damageResistances ||
            targetNpc?.damageResistances,
          vulnerabilities:
            targetChar?.damageVulnerabilities ||
            targetMonster?.damageVulnerabilities ||
            targetNpc?.damageVulnerabilities,
          activeConditionIds: [
            ...(foundToken?.activeConditionIds || []),
            ...(targetChar?.activeConditionIds || []),
          ],
          compendiumConditions: campaignState.compendium.conditions,
        });
        effectiveAmount = res.finalAmount;
        affinity = res.affinity;
        affinityNote = res.modifierLabel;
      }

      const affinityModifier = affinityNote;
      // D&D 5e Temporary HP absorption before real HP takes damage
      let tempHpAbsorbed = 0;
      let hpDamageAfterTemp = effectiveAmount;
      if (!isHeal && effectiveAmount > 0 && targetChar && (targetChar.tempHp || 0) > 0) {
        tempHpAbsorbed = Math.min(targetChar.tempHp || 0, effectiveAmount);
        hpDamageAfterTemp = effectiveAmount - tempHpAbsorbed;
        if (tempHpAbsorbed > 0) {
          affinityNote = affinityNote
            ? `${affinityNote} • -${tempHpAbsorbed} PV Temp`
            : `Absorvido ${tempHpAbsorbed} PV Temp`;
        }
      }

      const delta = isHeal ? effectiveAmount : -hpDamageAfterTemp;
      let triggeredBossPhaseLog: { name: string; phase: number; title?: string; color?: string } | null = null;
      let triggeredExecutionEvt: ExecutionCinematicEvent | null = null;

      const resolveScarKind = (dmgType?: string, crit?: boolean): BattleScarKind => {
        if (crit) return 'black-flash';
        const dt = (dmgType || '').toLowerCase();
        if (/fogo|chama|radiant|solar|calor/.test(dt)) return 'scorch';
        if (/frio|gelo|gélid/.test(dt)) return 'frost-shatter';
        if (/ácid|acid|venen|necrót|necrot|tóxic/.test(dt)) return 'acid-pool';
        if (/concuss|impact|trov|força|forca|elétric|eletric/.test(dt)) return 'crater';
        return 'blood-slash';
      };

      const updatedMaps = campaignState.maps.map((m) => {
        const autoLootMarkers: typeof m.gmMarkers = [];
        const newBattleScars: BattleScar[] = [];
        const nextTokens = m.tokens.map((t) => {
          const isMatchedCharTok = Boolean(
            targetChar && t.type === 'character' && t.referenceId === targetChar.id
          );
          if(t!==foundToken&&!isMatchedCharTok)return t;
          const nextHp = Math.max(0, Math.min(t.maxHp, t.hp + delta));
          let nextPhase = t.bossPhase || 1;
          let nextPhaseTitle = t.bossPhase2Title;
          let nextTriggeredIds = t.triggeredBossPhaseIds ? [...t.triggeredBossPhaseIds] : [];
          let restoreLegActions = false;

          if (t.isBoss && t.maxHp > 0 && nextHp > 0) {
            const hpPct = (nextHp / t.maxHp) * 100;
            if (t.bossPhases && t.bossPhases.length > 0) {
              // Unlimited optional boss phases sorted from highest threshold to lowest
              const sorted = [...t.bossPhases].sort((a, b) => b.hpThresholdPct - a.hpThresholdPct);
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
          if (nextPhase !== (t.bossPhase || 1)) {
            triggeredBossPhaseLog = {
              name: t.name,
              phase: nextPhase,
              title: nextPhaseTitle,
              color: t.color,
            };
          }

          const killedNow = !isHeal && t.hp > 0 && nextHp <= 0;
          if (t===foundToken && !isHeal && !suppressExecution && !t.isHidden && effectiveAmount > 0 && (isCrit || killedNow)) {
            newBattleScars.push({
              id: `scar-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              x: t.x,
              y: t.y,
              size: Math.max(1, t.size || 1),
              kind: resolveScarKind(damageType, Boolean(isCrit)),
              rotation: Math.floor(Math.random() * 360),
              createdAt: Date.now(),
            });
          }

          if (killedNow && !suppressExecution && !t.isHidden && t.type !== 'character') {
            const activeCb = campaignState.combat.active
              ? campaignState.combat.combatants[campaignState.combat.currentTurnIndex]
              : undefined;
            const activeHero = activeCb?.referenceId
              ? campaignState.characters.find((c) => c.id === activeCb.referenceId)
              : undefined;
            triggeredExecutionEvt = {
              id: `exec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              killerName: killerName || activeCb?.name || 'Golpe Fatal',
              killerColor: killerColor || activeHero?.playerColor || activeCb?.color || '#f59e0b',
              killerPortraitUrl: killerPortraitUrl || activeHero?.portraitUrl,
              victimName: t.name,
              victimTokenId: t.id,
              isBoss: Boolean(t.isBoss || (t.size || 1) >= 2),
              damageType,
              mapId: m.id,
              createdAt: Date.now(),
            };
          }

          let droppedNow = false;
          if (
            t.type === 'monster' &&
            t.hp > 0 &&
            nextHp === 0 &&
            !t.lootDropped &&
            targetMonster &&
            ((targetMonster.lootGoldFormula && targetMonster.lootGoldFormula.trim()) ||
              (targetMonster.lootItems && targetMonster.lootItems.length > 0))
          ) {
            droppedNow = true;
            const goldRolled = targetMonster.lootGoldFormula?.trim()
              ? Math.max(0, evaluateFormula(targetMonster.lootGoldFormula.trim()).total)
              : 0;
            const lootOwnerLabel = isTokenNameHiddenFromPlayers(t, campaignState)
              ? 'Criatura Derrotada'
              : t.name;
            autoLootMarkers.push({
              id: `loot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              x: t.x,
              y: t.y,
              kind: 'chest',
              title: `Espólio: ${lootOwnerLabel}`,
              description: `Itens e moedas deixados por ${lootOwnerLabel}.`,
              revealed: true,
              lootGold: goldRolled > 0 ? goldRolled : undefined,
              lootItems: targetMonster.lootItems?.map((li) => ({ ...li })),
            });
          }

          return {
            ...t,
            hp: nextHp,
            ...(isHeal && nextHp > 0 && (t.activeConditionIds || []).includes('cond-inconsciente')
              ? {
                  activeConditionIds: (t.activeConditionIds || []).filter(
                    (cid) => cid !== 'cond-inconsciente'
                  ),
                }
              : {}),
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
          ...(newBattleScars.length > 0
            ? { battleScars: [...(m.battleScars || []), ...newBattleScars].slice(-60) }
            : {}),
        };
      });

      const updatedChars = campaignState.characters.map((c) => {
        if(c.id!==targetChar?.id)return c;
        targetName = c.name;
        const wasDown = c.hp <= 0;
        const isPermanentlyDead = Boolean(c.deathSaves?.dead || (c.deathSaves?.failures ?? 0) >= 3);
        if (isHeal && isPermanentlyDead) {
          // D&D 5e: ordinary healing cannot revive a permanently dead hero (requires explicit GM resurrection!)
          return c;
        }
        const charMaxHp = Math.max(
          1,
          computeCharacterStats(c, campaignState).maxHp
        );
        const nextTempHp = Math.max(0, (c.tempHp || 0) - tempHpAbsorbed);
        const nextHp = Math.max(0, Math.min(charMaxHp, c.hp + delta));
        let nextDeathSaves = c.deathSaves || { successes: 0, failures: 0 };

        if (nextHp > 0) {
          nextDeathSaves = { successes: 0, failures: 0, stabilized: false, dead: false };
        } else if (!isHeal && hpDamageAfterTemp > 0 && wasDown && !nextDeathSaves.dead) {
          // D&D 5e: taking damage while at 0 PV inflicts 1 Death Save failure (2 on Critical Hit) and breaks stabilization
          const failsToAdd = isCrit ? 2 : 1;
          const nextFails = Math.min(3, (nextDeathSaves.failures || 0) + failsToAdd);
          nextDeathSaves = {
            ...nextDeathSaves,
            successes: nextDeathSaves.stabilized ? 0 : nextDeathSaves.successes,
            failures: nextFails,
            stabilized: false,
            dead: nextFails >= 3,
          };
        }

        const nextConds =
          isHeal && nextHp > 0
            ? c.activeConditionIds.filter((cid) => cid !== 'cond-inconsciente')
            : c.activeConditionIds;

        return { ...c, hp: nextHp, tempHp: nextTempHp, deathSaves: nextDeathSaves, activeConditionIds: nextConds };
      });

      const appliedCondDef = applyConditionId
        ? campaignState.compendium.conditions.find((c) => c.id === applyConditionId)
        : undefined;

      const initiative=impactInitiative(campaignState,{mapId:originMap?.id,tokenId:targetTokenId,
        characterId:targetChar?.id,delta,revive:Boolean(isHeal&&!skipRevivePenalty),
        condition:appliedCondDef,duration:conditionDurationRounds,eventId:payload.eventId});

      const bossPhaseInfo = triggeredBossPhaseLog as {
        name: string;
        phase: number;
        title?: string;
        color?: string;
      } | null;

      const updatedBoss =
        onActiveMap && campaignState.activeBoss && (campaignState.activeBoss.tokenId||campaignState.activeBoss.id) === targetTokenId
          ? {
              ...campaignState.activeBoss,
              hp: Math.max(
                0,
                Math.min(foundToken?.maxHp??campaignState.activeBoss.maxHp, (foundToken?.hp??campaignState.activeBoss.hp) + delta)
              ),
              ...(bossPhaseInfo?.title
                ? { title: `Fase ${bossPhaseInfo.phase} • ${bossPhaseInfo.title}` }
                : {}),
            }
          : campaignState.activeBoss;

      const updatedRollLog = rollId
        ? campaignState.rollLog.map((r) => (r.id === rollId ? { ...r, applied: true } : r))
        : campaignState.rollLog;

      if (targetChar) targetName = targetChar.name;
      const isTargetHidden = Boolean(foundToken?.isHidden);
      const maxHpForLog = targetChar
        ? Math.max(1, computeCharacterStats(targetChar, campaignState).maxHp)
        : Math.max(1, foundToken?.maxHp ?? 1);
      const prevHpForLog = targetChar ? targetChar.hp : foundToken?.hp ?? 0;
      const nextHpForLog = Math.max(0, Math.min(maxHpForLog, prevHpForLog + delta));
      const healed = Math.max(0,nextHpForLog-prevHpForLog);
      const sysLog: RollLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        rollerName: 'Combate',
        rollerRole: 'gm',
        title: isHeal ? `Cura Aplicada em ${targetName}` : `Dano Aplicado em ${targetName}`,
        formula: isHeal ? `+${healed} PV` : `-${effectiveAmount} PV`,
        individualRolls: [],
        total: isHeal ? healed : effectiveAmount,
        damageType,
        isSecret: isTargetHidden || !!foundToken && (concealHealth(foundToken,campaignState,false) || isTokenNameHiddenFromPlayers(foundToken,campaignState)),
        details: isHeal
          ? `${targetName} recuperou ${healed} Pontos de Vida.`
          : affinityNote
            ? `${targetName} sofreu ${effectiveAmount} de dano (${affinityNote}; bruto ${Math.abs(amount)}).`
            : `${targetName} sofreu ${effectiveAmount} de dano${damageType ? ` (${damageType})` : ''}.`,
      };

      const isConditionOnlyZeroAmount = Boolean(applyConditionId && amount === 0 && !isHeal);
      const actorKindForLog: 'hero' | 'monster' | 'npc' =
        targetChar || foundToken?.type === 'character'
          ? 'hero'
          : foundToken?.type === 'npc'
            ? 'npc'
            : 'monster';
      const nowIsoLog = new Date().toISOString();
      const damageCalculation = isHeal ? undefined : describeDamage(amount,damageType,effectiveAmount,
        affinityModifier,tempHpAbsorbed,prevHpForLog-nextHpForLog);
      const tick=tickReceipt(campaignState.compendium.conditions,payload.tick,!!isHeal,Math.abs(amount),
        nextHpForLog-prevHpForLog,tempHpAbsorbed,damageCalculation);
      const newBg3Logs: CombatLogEntry[] =
        isConditionOnlyZeroAmount
          ? []
          : [
              {
                id: 'clog-'+crypto.randomUUID(),
                timestamp: nowIsoLog,
                category: (isHeal ? 'heal' : 'damage') as 'heal' | 'damage' | 'death' | 'revive',
                actorName: targetName,
                actorKind: actorKindForLog,
                actorColor: targetChar?.playerColor || foundToken?.color,
                eventId: payload.eventId, eventTargetId: foundToken?.id || targetTokenId,
                duelRoll,
                actualDamage: !isHeal ? effectiveAmount : undefined,
                gmOnly:isTargetHidden || undefined, mapId:originMap?.id,
                vitality: { originalTarget:foundToken?{type:foundToken.type,referenceId:foundToken.referenceId}:undefined,mapId:originMap?.id, tokenId: foundToken?.id, characterId: targetChar?.id, amount: Math.abs(amount), revision: 0,
                  affinity, hpBefore: prevHpForLog, maxHpBefore: maxHpForLog, tempBefore: targetChar?.tempHp || 0,
                  hpApplied: nextHpForLog - prevHpForLog, tempApplied: -tempHpAbsorbed },
                detail: damageCalculation,
                summary: isHeal
                  ? `recuperou +${healed} PV`
                  : surfaceSummary(payload.surfaceTrigger, damageType, prevHpForLog-nextHpForLog, tempHpAbsorbed,
                      `sofreu -${effectiveAmount} de dano${damageType ? ` (${damageType})` : ''}${affinityNote ? ` (${affinityNote})` : ''}`),
                ...tick,
              },
            ];
      if (!isTargetHidden && !isConditionOnlyZeroAmount && !isHeal && prevHpForLog > 0 && nextHpForLog <= 0) {
        newBg3Logs.push({
          eventId: payload.eventId, eventTargetId: targetTokenId,
          id: `clog-die-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: nowIsoLog,
          category: 'death', mapId:originMap?.id,
          actorName: targetName,
          actorKind: actorKindForLog,
          actorColor: targetChar?.playerColor || foundToken?.color,
          summary: actorKindForLog === 'hero' ? 'caiu inconsciente (0 PV)!' : 'foi derrotado (0 PV)!',
        });
      } else if (!isTargetHidden && bossPhaseInfo) {
        newBg3Logs.push({
          id: `clog-phase-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: nowIsoLog,
          category: 'damage',
          actorName: bossPhaseInfo.name,
          actorKind: 'monster',
          actorColor: bossPhaseInfo.color || '#dc2626',
          summary: `entrou na 👑 Fase ${bossPhaseInfo.phase}${bossPhaseInfo.title ? `: ${bossPhaseInfo.title}` : ''}!`,
        });
      } else if (!isTargetHidden && isHeal && prevHpForLog <= 0 && nextHpForLog > 0) {
        newBg3Logs.push({
          id: `clog-rev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: nowIsoLog,
          category: 'revive', mapId:originMap?.id, eventTargetId:foundToken?.id || targetTokenId,
          recovery: targetChar ? {characterId:targetChar.id, healerName:campaignState.characters.find(c=>c.id===payload.healerCharacterId)?.name} : undefined,
          actorName: targetName,
          actorKind: actorKindForLog,
          actorColor: targetChar?.playerColor || foundToken?.color,
          summary: `levantou / foi revivido (${nextHpForLog} PV)!`,
        });
      }

      const finalMaps = applyConditionId
        ? updatedMaps.map((m) => ({
            ...m,
            tokens: m.tokens.map((t) =>
              ((m.id===originMap?.id && t.id === targetTokenId) ||
                Boolean(targetChar && t.type === 'character' && t.referenceId === targetChar.id)) &&
              !(t.activeConditionIds || []).includes(applyConditionId)
                ? { ...t, activeConditionIds: [...(t.activeConditionIds || []), applyConditionId] }
                : t
            ),
          }))
        : updatedMaps;

      const finalChars = applyConditionId
        ? updatedChars.map((c) =>
            c.id===targetChar?.id &&
            !c.activeConditionIds.includes(applyConditionId)
              ? { ...c, activeConditionIds: [...c.activeConditionIds, applyConditionId] }
              : c
          )
        : updatedChars;

      if (payload.duelImpactId) {
        appliedDuelImpacts.add(payload.duelImpactId);
        if (appliedDuelImpacts.size > 512) appliedDuelImpacts.delete(appliedDuelImpacts.values().next().value!);
      }
      const prevCampaignSnapshot = campaignState;
      const nextRawState = {
        ...campaignState,
        maps: finalMaps,
        characters: finalChars,
        activeBoss: updatedBoss,
        ...initiative,
        rollLog: isConditionOnlyZeroAmount
          ? updatedRollLog
          : [...(confirmedRoll ? [confirmedRoll] : []), sysLog, ...updatedRollLog].slice(0, 120),
        combatLog:
          newBg3Logs.length > 0
            ? [...(campaignState.combatLog || []).slice(-(120 - newBg3Logs.length)), ...newBg3Logs]
            : campaignState.combatLog || [],
      };
      campaignState =
        applyConditionId || nextHpForLog <= 0
          ? syncCampaignDerivedCharacterStats(nextRawState, prevCampaignSnapshot)
          : nextRawState;

      campaignState=creditImpact(campaignState,newBg3Logs[0],payload,Boolean(duelRoll&&isCrit));
      // Remember the result even when it has no public log entry (hidden target or condition only).
      const authKey = foundToken?.id || targetTokenId;
      const wasRevivedNow = Boolean(isHeal && prevHpForLog <= 0 && nextHpForLog > 0);
      const activeTurnCbForAuth = campaignState.combat?.active
        ? campaignState.combat.combatants?.[campaignState.combat.currentTurnIndex]
        : undefined;
      const revivedTargetIsActiveTurn = Boolean(
        wasRevivedNow &&
          activeTurnCbForAuth &&
          (activeTurnCbForAuth.tokenId === authKey ||
            (targetChar &&
              activeTurnCbForAuth.type === 'character' &&
              activeTurnCbForAuth.referenceId === targetChar.id))
      );
      recentDamageAuthority.set(authorityKey(originMap?.id,authKey), {
        mapId:originMap?.id,
        tokenId: authKey,
        charId: targetChar?.id,
        revivedOnOwnTurn: revivedTargetIsActiveTurn,
        revivedOutOfTurn: wasRevivedNow && !revivedTargetIsActiveTurn,
        ...recordVitality(),
      });

      // Broadcast immediately before async debounced disk persist to prevent combat race conditions!
      if (!isConditionOnlyZeroAmount) {
        const impact=impactOf(targetTokenId,prevHpForLog,nextHpForLog,Boolean(isHeal),tempHpAbsorbed,affinity,affinityModifier);
        if(tick)impact.conditionName=tick.turnEffect.name;
        if(payload.duelImpactId && payload.duelImpactId===liveDuel?.id){
          pendingImpact={duelId:payload.duelImpactId,mapId:originMap?.id,impact:{...impact,afterDuel:true}};
        }else sendImpact(impact,originMap?.id);
      }
      broadcastCampaignUpdated();
      schedulePersistState(450);

      // Automatic Spell Concentration Check trigger on damage
      if (!isHeal && effectiveAmount > 0) {
        const updatedTargetChar = campaignState.characters.find(
          (c) => c.id===targetChar?.id
        );
        const updatedTargetCb = campaignState.combat.combatants.find(
          (cb) =>
            (onActiveMap && cb.tokenId === targetTokenId) ||
            Boolean(cb.type === 'character' && targetChar && cb.referenceId === targetChar.id)
        );
        const concSpell =
          updatedTargetChar?.concentratingSpell || updatedTargetCb?.concentratingSpell;
        const stillAlive =
          (updatedTargetChar ? updatedTargetChar.hp > 0 : true) &&
          (updatedTargetCb ? updatedTargetCb.hp > 0 : true);
        if (concSpell) {
          if (!stillAlive) {
            // Unconscious / 0 PV automatically breaks concentration AND cleans up all tracked concentration conditions from targets!
            const trackedConcEffects = (updatedTargetChar?.activeTrackedEffects || []).filter(
              (e) => e.isConcentration
            );
            if (updatedTargetChar) {
              campaignState = changeFocus(campaignState, updatedTargetChar.id, null);
            }
            const affectedNames = trackedConcEffects.flatMap((e) => e.targetNames).filter(Boolean);
            const concLog: CombatLogEntry = {
              eventId: payload.eventId, eventTargetId: targetTokenId, concentrationState: 'lost',
              id: `clog-conc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
              category: 'condition',
              actorName: targetName,
              actorKind: updatedTargetChar ? 'hero' : 'monster',
              actorColor: updatedTargetChar?.playerColor || updatedTargetChar?.tokenColor || '#e0b84c',
              summary:
                affectedNames.length > 0
                  ? `caiu a 0 PV e perdeu concentração em ${concSpell} — efeito removido de ${affectedNames.join(', ')}`
                  : `caiu a 0 PV e perdeu concentração em ${concSpell}`,
            };

            campaignState = {
              ...campaignState,
              characters: campaignState.characters.map(c => c.id === updatedTargetChar?.id ? { ...c, concentratingSpell: null } : c),
              combat: {
                ...campaignState.combat,
                combatants: campaignState.combat.combatants.map(cb =>
                  cb.id === updatedTargetCb?.id ? { ...cb, concentratingSpell: null } : cb),
              },
              combatLog: [...(campaignState.combatLog || []).slice(-119), concLog],
            };
            campaignState = syncCampaignDerivedCharacterStats(campaignState, prevCampaignSnapshot);
            broadcastCampaignUpdated();
            schedulePersistState(450);
          } else {
            if (updatedTargetChar) {
              const hero = updatedTargetChar;
              const check: TacticalSavePrompt = {
                id: crypto.randomUUID(), kind: 'concentration', parentEventId: payload.eventId,
                title: 'Concentração: ' + concSpell, saveSkillId: 'fortitude',
                saveLabel: 'Constituição / Fortitude', dc: computeConcentrationDc(effectiveAmount),
                focusCheck: {spell: concSpell, damage: effectiveAmount, absorbed: tempHpAbsorbed, element: damageType},
                targets: [{
                  tokenId: foundToken?.id || targetTokenId, characterId: hero.id, type: 'character',
                  name: hero.name, color: hero.playerColor || '#bca6e5', imageUrl: foundToken?.imageUrl || hero.portraitUrl,
                  hpBeforeSave: hero.hp, status: 'pending', damageToApply: 0, applied: false,
                }],
              };
              // One check per actual impact, even if the owner is reconnecting or another roll is open.
              publishSave(tacticalSaveQueue.update(check,{},showSaveStrike));
            } else io.emit('concentration:trigger', {
              eventId: payload.eventId,
              tokenId: targetTokenId,
              name: targetName,
              spellName: concSpell,
              dc: computeConcentrationDc(effectiveAmount),
              damageTaken: effectiveAmount,
            });
          }
        }
      }
      if (triggeredExecutionEvt) {
        io.emit('cinematic:execution', triggeredExecutionEvt);
      }

      } catch (err) {
        console.error('[SERVER] Erro em combat:apply-damage:', err);
      }
    };
  socket.on('combat:apply-damage', payload => {
    const member = connectedPlayers.get(socket.id);
    if (!member || member.inLobby || payload?.campaignId !== campaignState.id) return;
    // Save impacts are committed only with their target's verdict.
    if(typeof payload.duelImpactId==='string' && payload.duelImpactId.startsWith('save:'))return;
    if (payload.rollId) {
      const recorded = recordedImpact(campaignState,payload.rollId,payload.targetTokenId,payload.amount,!!payload.isHeal);
      if (!recorded || !isSocketGm(socket.id)) {
        sendSnapshot(socket);
        return;
      }
      applyCombatDamage({...payload,...recorded,eventId:payload.rollId});
    } else applyCombatDamage(payload);
  });

  // Live Player Map Pointer (Bolinha colorida)
  socket.on('pointer:move', (pointer: MapPointerState) => {
    if (!pointer || typeof pointer.playerId !== 'string' || !pointer.playerId) return;
    activePointers.set(pointer.playerId, { ...pointer, updatedAt: Date.now() });
    socket.broadcast.emit('pointer:update', pointer);
  });

  socket.on('pointer:hide', (playerId: string) => {
    if (typeof playerId !== 'string' || !playerId) return;
    activePointers.delete(playerId);
    socket.broadcast.emit('pointer:remove', playerId);
  });

  // GM Requests Skill/Attr Check ("O Mestre Pede um Teste!")
  socket.on('check:request', (reqPayload: SkillCheckRequest) => {
    if (!isSocketGm(socket.id) || !reqPayload || activeSkillCheck || !Number.isFinite(reqPayload.dc)) return;
    if (reqPayload.assignments) {
      const tests = [...campaignState.compendium.skills, ...campaignState.compendium.attributes];
      const ids = Object.keys(reqPayload.assignments);
      if (!ids.length || !Number.isFinite(reqPayload.dc) || !ids.every(id =>
        campaignState.characters.some(c => c.id === id && c.ownerPlayerId) &&
        tests.some(t => t.id === reqPayload.assignments?.[id]))) return;
      if (reqPayload.challengeId) {
        const challenge = campaignState.skillChallenges?.find(c => c.id === reqPayload.challengeId && c.status === 'active');
        if (!challenge) return;
        reqPayload.dc = challenge.dc;
      }
      reqPayload.targetCharacterIds = ids;
    }
    if(reqPayload.targetCharacterIds!==undefined) {
      if(!Array.isArray(reqPayload.targetCharacterIds))return;
      const ids=new Set(reqPayload.targetCharacterIds);
      reqPayload.targetCharacterIds=campaignState.characters.filter(h=>ids.has(h.id)).map(h=>h.id);
      if(!reqPayload.targetCharacterIds.length)return;
    }
    if(!reqPayload.id||typeof reqPayload.id!=='string'||(!reqPayload.assignments&&
      ![...campaignState.compendium.skills,...campaignState.compendium.attributes].some(t=>t.id===reqPayload.skillOrAttrId)))return;
    reqPayload.targetCharacterIds=checkRoster(campaignState,reqPayload);
    if(!reqPayload.targetCharacterIds.length)return;
    reqPayload.results = [];
    activeSkillCheck = reqPayload;
    broadcastSkillCheck();
  });

  socket.on('check:submit-result',(attempt:CheckAttempt,reply?:(error:string)=>void)=>{
    const respond=(message:string)=>{if(typeof reply==='function')reply(message);};
    const member=connectedPlayers.get(socket.id);
    if(!activeSkillCheck||!attempt||!member||member.inLobby)return respond('O pedido não está mais ativo.');
    try{
      const resolved=resolveRequestedCheck(campaignState,activeSkillCheck,attempt,{
        role:isSocketGm(socket.id)?'gm':'player',playerId:member.playerId,characterId:member.characterId
      });
      campaignState=resolved.campaign;
      activeSkillCheck=resolved.check;
      broadcastSkillCheck();
      io.emit('roll:new',resolved.entry);
      if(resolved.names.length)socket.emit('markers:spotted',resolved.names);
      if(resolved.changed)broadcastCampaignUpdated();
      schedulePersistState(450);
      respond('');
    }catch(error){
      socket.emit('check:updated',sanitizeSkillCheckForSocket(activeSkillCheck,socket.id));
      respond((error as Error).message);
    }
  });

  socket.on('check:excuse',(checkId:string,heroId:string)=>{
    if(!isSocketGm(socket.id)||!activeSkillCheck||activeSkillCheck.id!==checkId)return;
    activeSkillCheck=excuseCheck(activeSkillCheck,heroId);
    broadcastSkillCheck();
  });

  socket.on('check:dismiss', (checkId:string) => {
    if (!isSocketGm(socket.id)||!activeSkillCheck||activeSkillCheck.id!==checkId) return;
    activeSkillCheck = null;
    io.emit('check:updated', null);
  });

  const applyImportedHeroToServer = async (
    heroPayload: Character,
    requesterPlayerId: string,
    requesterPlayerName?: string,
    playerColor?: string
  ): Promise<string> => {
    const now = new Date().toISOString();
    const normalized = normalizeHeroCharacter(heroPayload, campaignState);
    const vaultId = normalized.vaultId || normalized.id;
    const finalCharId = normalized.id;

    const finalChar: Character = {
      ...normalized,
      id: finalCharId,
      vaultId,
      ownerPlayerId: requesterPlayerId,
      playerName: requesterPlayerName?.trim() || normalized.playerName,
      playerColor: playerColor || normalized.playerColor,
      tokenColor: playerColor || normalized.tokenColor,
      lastSyncedAt: now,
    };
    const stats = computeCharacterStats(finalChar, campaignState);
    finalChar.hp = Math.max(0, Math.min(stats.maxHp, finalChar.hp ?? stats.maxHp));
    finalChar.mp = Math.max(0, Math.min(stats.maxMp, finalChar.mp ?? stats.maxMp));

    const nextChars = [...campaignState.characters.map(h=>releaseFormerHero(h,requesterPlayerId)), finalChar];

    const nextMaps = campaignState.maps.map((m) => {
      if (m.id !== campaignState.activeMapId) return m;
      const existingTok = m.tokens.find(
        (t) => t.type === 'character' && t.referenceId === finalCharId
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
        2 + (campaignState.characters.length % 3),
        4 + (campaignState.characters.length % 4),
        1
      );
      if (!spawnPos) return m;
      return {
        ...m,
        tokens: [
          ...m.tokens,
          {
            id: `tok-${finalCharId}`,
            name: finalChar.name.split(' ')[0],
            type: 'character' as const,
            referenceId: finalCharId,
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

    let nextCombatState = campaignState.combat;
    if (campaignState.combat.active) {
      const alreadyInCombat = campaignState.combat.combatants.some(
        (cb) => cb.referenceId === finalCharId || cb.tokenId === `tok-${finalCharId}`
      );
      if (!alreadyInCombat) {
        const spawnedTok = nextMaps
          .find((m) => m.id === campaignState.activeMapId)
          ?.tokens.find((t) => t.type === 'character' && t.referenceId === finalCharId);
        const d20 = Math.floor(Math.random() * 20) + 1;
        const initBonus = stats.initiative;
        const total = d20 + initBonus;
        const extraEcon = getConditionExtraEconomy(finalChar.activeConditionIds || [], campaignState);
        const maxActs = Math.max(0, 1 + extraEcon.extraActions);
        const maxBon = 1 + extraEcon.extraBonusActions;
        const newCb = {
          id: `comb-${spawnedTok?.id || finalCharId}-${Date.now().toString(36).slice(-3)}`,
          tokenId: spawnedTok?.id || `tok-${finalCharId}`,
          referenceId: finalCharId,
          type: 'character' as const,
          name: finalChar.name.split(' ')[0],
          initiative: total,
          d20Roll: d20,
          initBonus,
          hp: finalChar.hp,
          maxHp: stats.maxHp,
          defense: stats.defense,
          speedMeters: stats.speed ?? 9,
          remainingMoveMeters: stats.speed ?? 9,
          actionsRemaining: maxActs,
          actionAvailable: maxActs > 0,
          bonusActionsRemaining: maxBon,
          bonusActionAvailable: maxBon > 0,
          reactionAvailable: true,
          disengaged: false,
          dodging: false,
          isHidden: false,
          color: finalChar.playerColor || finalChar.tokenColor,
          effects: [],
        };
        const nextCombatants = [...campaignState.combat.combatants];
        let nextTurnIdx = campaignState.combat.currentTurnIndex;
        let insertIdx = nextCombatants.findIndex((cb) => compareInitiativeOrder(newCb, cb) < 0);
        if (insertIdx === -1) insertIdx = nextCombatants.length;
        nextCombatants.splice(insertIdx, 0, newCb);
        if (insertIdx <= nextTurnIdx && nextCombatants.length > 1) {
          nextTurnIdx += 1;
        }
        nextCombatState = {
          ...campaignState.combat,
          combatants: nextCombatants,
          currentTurnIndex: nextTurnIdx,
        };
      }
    }

    campaignState = normalizeCampaign({
      ...campaignState,
      characters: nextChars,
      maps: nextMaps,
      combat: nextCombatState,
    });
    broadcastCampaignUpdated();
    deletedVaultHeroIds.delete(vaultKey(finalChar));
    schedulePersistState(300);
    return finalCharId;
  };

  // Player Requests to GM (Descanso Longo, Descanso Curto, Cura/Ajuste, Entrada como Herói)
  // Socket.IO replays buffered requests before the client's connect callback identifies it.
  // Keep just the latest hero request for this connection until identity is known.
  let earlyClaim:PlayerRequest|undefined;
  socket.on('presence:identify',()=>{
    if(!earlyClaim||!connectedPlayers.has(socket.id))return;
    const claim=earlyClaim;
    earlyClaim=undefined;
    void handleRequest(claim);
  });
  socket.on('request:send',handleRequest);
  async function handleRequest(reqPayload:PlayerRequest){
    try {
      if (!reqPayload?.type || !reqPayload.id) return;
      if(reqPayload.claimCampaignId!==campaignState.id){
        socket.emit('request:resolved',{...reqPayload,approved:false,reason:'A campanha mudou. Abra a ficha atual e tente de novo.'});
        return;
      }
      if(reqPayload.type==='claim-hero'||reqPayload.type==='import-hero'){
        const actor=connectedPlayers.get(socket.id);
        if(!actor){earlyClaim=reqPayload;return;}
        if(!actor.playerId||actor.playerId!==reqPayload.requesterPlayerId)return;
        // A disconnected host still owns decisions until the room actually closes.
        const requiresApproval=gmRoomOpen;
        if(!requiresApproval&&!isLocalSocket)return;
        reqPayload={...reqPayload,requesterPlayerName:actor.playerName,transferFrom:undefined,
          claimRevision:undefined,claimCampaignId:campaignState.id};
        const reject=(reason:string)=>socket.emit('request:resolved',{...reqPayload,approved:false,reason});
        if(reqPayload.type==='claim-hero'){
          const target=campaignState.characters.find(c=>c.id===reqPayload.characterId);
          if(!target){reject('Esta ficha não está mais na mesa.');return;}
          const seat=heroSeat(target,actor.playerId,connectedPlayers.values());
          if(seat.kind==='busy'){reject('Este herói já está em uso.');return;}
          if(seat.kind==='reserved'&&(!requiresApproval||!reqPayload.transferRequested)){
            reject('Herói reservado. Peça a transferência ao mestre quando ele estiver online.');return;
          }
          reqPayload={...reqPayload,characterName:target.name,characterPortraitUrl:target.portraitUrl,
            claimRevision:target.assignmentRevision||0,transferFrom:seat.kind==='reserved'?seat.name:undefined};
        }else if(typeof reqPayload.heroPayload?.name!=='string'||!reqPayload.heroPayload.name.trim()){
          reject('Confira o nome da ficha antes de importar.');return;
        }else if(matchingHero(campaignState.characters,normalizeHeroCharacter(reqPayload.heroPayload,campaignState),actor.playerId)){
          reject('Esta ficha já está na mesa. Escolha o herói na lista para manter o progresso atual.');return;
        }
        if (!requiresApproval) {
          let resolvedCharId = reqPayload.characterId;
          if (reqPayload.type === 'claim-hero') {
            const target = campaignState.characters.find((c) => c.id === reqPayload.characterId);
            if (target && reqPayload.requesterPlayerId) {
              assignHero(target,reqPayload.requesterPlayerId,reqPayload.requesterPlayerName);
            }
          } else if (reqPayload.type === 'import-hero' && reqPayload.heroPayload && reqPayload.requesterPlayerId) {
            resolvedCharId = await applyImportedHeroToServer(
              reqPayload.heroPayload,
              reqPayload.requesterPlayerId,
              reqPayload.requesterPlayerName,
              reqPayload.playerColor
            );
          }

          answerRequest(reqPayload, {
            type: reqPayload.type,
            requesterPlayerId: reqPayload.requesterPlayerId,
            characterId: resolvedCharId,
            characterName: reqPayload.characterName,
            label: reqPayload.label,
            approved: true,
          });
          return;
        }

        // Replace any previous pending hero-join request from the same player
        pendingRequests = [
          ...pendingRequests.filter(
            (r) =>
              !(
                (r.type === 'claim-hero' || r.type === 'import-hero') &&
                r.requesterPlayerId &&
                r.requesterPlayerId === reqPayload.requesterPlayerId
              )
          ),
          reqPayload,
        ];
        publishRequests();
        return;
      }

      const actor=connectedPlayers.get(socket.id);
      const hero=campaignState.characters.find(h=>h.id===reqPayload.characterId);
      if(!actor||actor.inLobby||!hero||(!gmHostSocketIds.has(socket.id)&&hero.ownerPlayerId!==actor.playerId))return;
      reqPayload={...reqPayload,requesterPlayerId:actor.playerId,claimRevision:hero.assignmentRevision||0};
      const exists = pendingRequests.some(
        (r) => r.characterId === reqPayload.characterId && r.type === reqPayload.type
      );
      if (!exists) {
        pendingRequests = [...pendingRequests, reqPayload];
      }
      publishRequests();
    } catch (err) {
      console.error('[SERVER] Erro em request:send:', err);
    }
  }

  socket.on('request:cancel', (payload: { requestId?: string; requesterPlayerId?: string }) => {
    if (!payload) return;
    if(earlyClaim&&(payload.requestId===earlyClaim.id||payload.requesterPlayerId===earlyClaim.requesterPlayerId))earlyClaim=undefined;
    const senderInfo = connectedPlayers.get(socket.id);
    if(!senderInfo)return;
    const gm = gmHostSocketIds.has(socket.id);
    pendingRequests = pendingRequests.filter((r) => {
      if (payload.requestId && r.id === payload.requestId) {
        if (!gm && r.requesterPlayerId && senderInfo?.playerId && r.requesterPlayerId !== senderInfo.playerId) {
          return true;
        }
        return false;
      }
      if (
        payload.requesterPlayerId &&
        (r.type === 'claim-hero' || r.type === 'import-hero') &&
        r.requesterPlayerId === payload.requesterPlayerId
      ) {
        if (!gm && senderInfo?.playerId && payload.requesterPlayerId !== senderInfo.playerId) {
          return true;
        }
        return false;
      }
      return true;
    });
    publishRequests();
  });

  socket.on('request:resolve', async (payload: { requestId: string; approved: boolean }) => {
    try {
      if (!gmHostSocketIds.has(socket.id) || !payload?.requestId) return;
      const reqItem = pendingRequests.find((r) => r.id === payload.requestId);
      pendingRequests = pendingRequests.filter((r) => r.id !== payload.requestId);
      publishRequests();
      if (!reqItem) return;

      // 1. GM Approval for Claiming an Existing Campaign Hero
      if (reqItem.type === 'claim-hero') {
        if (payload.approved) {
          const target = campaignState.characters.find((c) => c.id === reqItem.characterId);
          const seat=target&&heroSeat(target,reqItem.requesterPlayerId||'',connectedPlayers.values());
          if (!target||reqItem.claimCampaignId!==campaignState.id||!reqItem.requesterPlayerId||
            (target.assignmentRevision||0)!==reqItem.claimRevision||seat?.kind==='busy'||
            (seat?.kind==='reserved')!==!!reqItem.transferFrom||
            !Array.from(connectedPlayers.values()).some(p=>p.playerId===reqItem.requesterPlayerId&&!p.inLobby&&p.role==='player')){
            answerRequest(reqItem,{type:reqItem.type,requesterPlayerId:reqItem.requesterPlayerId,
              characterId:reqItem.characterId,characterName:reqItem.characterName,approved:false,
              reason:'A disponibilidade da ficha mudou. Confira quem está com o herói e tente de novo.'});
            return;
          }
          if (target && reqItem.requesterPlayerId) {
            assignHero(target,reqItem.requesterPlayerId,reqItem.requesterPlayerName);
          }
        }
        answerRequest(reqItem, {
          type: reqItem.type,
          requesterPlayerId: reqItem.requesterPlayerId,
          characterId: reqItem.characterId,
          characterName: reqItem.characterName,
          label: reqItem.label,
          approved: payload.approved,
        });
        return;
      }

      // 2. GM Approval for Importing a Previously Saved Hero from Vault / .json
      if (reqItem.type === 'import-hero') {
        let resolvedCharId = reqItem.characterId;
        if (payload.approved && reqItem.heroPayload && reqItem.requesterPlayerId) {
          if(!Array.from(connectedPlayers.values()).some(p=>p.playerId===reqItem.requesterPlayerId&&!p.inLobby&&p.role==='player')||
             reqItem.claimCampaignId!==campaignState.id||matchingHero(campaignState.characters,normalizeHeroCharacter(reqItem.heroPayload,campaignState),reqItem.requesterPlayerId)){
            answerRequest(reqItem,{type:reqItem.type,requesterPlayerId:reqItem.requesterPlayerId,
              characterId:reqItem.characterId,characterName:reqItem.characterName,approved:false,
              reason:'A mesa mudou. Escolha a ficha atual na lista de heróis.'});
            return;
          }
          resolvedCharId = await applyImportedHeroToServer(
            reqItem.heroPayload,
            reqItem.requesterPlayerId,
            reqItem.requesterPlayerName,
            reqItem.playerColor
          );
        }

        answerRequest(reqItem, {
          type: reqItem.type,
          requesterPlayerId: reqItem.requesterPlayerId,
          characterId: resolvedCharId,
          characterName: reqItem.characterName,
          label: reqItem.label,
          approved: payload.approved,
        });
        return;
      }

      if (payload.approved && reqItem.type!=='custom') {
        const char = campaignState.characters.find((c) => c.id === reqItem.characterId);
        if(!char||reqItem.claimCampaignId!==campaignState.id||(char.assignmentRevision||0)!==reqItem.claimRevision){
          answerRequest(reqItem,{...reqItem,approved:false,label:'A ficha mudou. Envie outro pedido.'});
          return;
        }
        const isDownOrDead = Boolean(
          char &&
            (char.hp <= 0 ||
              char.deathSaves?.dead ||
              (char.deathSaves?.failures || 0) >= 3)
        );
        if (
          char &&
          isDownOrDead &&
          (reqItem.type === 'long-rest' || reqItem.type === 'short-rest' || reqItem.type === 'heal-mp')
        ) {
          answerRequest(reqItem, {
            characterId: reqItem.characterId,
            characterName: reqItem.characterName,
            label: `${reqItem.label} bloqueado (${char.name} está caído/morto — use Reviver/Salvar)`,
            approved: false,
          });
          return;
        }
        if (char) {
          const restMode: 'long' | 'short' | 'full' =
            reqItem.type === 'long-rest'
              ? 'long'
              : reqItem.type === 'short-rest'
                ? 'short'
                : 'full';
          const restResult = applyCharacterRestToState(campaignState, char.id, restMode);
          if (restResult) {
            const updatedChar = restResult.nextState.characters.find((c) => c.id === char.id);
            const nextHp = updatedChar?.hp ?? restResult.maxHp;
            const logDetail =
              restMode === 'long'
                ? `${char.name} completou um Descanso Longo (PV ${restResult.maxHp}/${restResult.maxHp}, ${campaignState.settings.resourceShort} ${restResult.maxMp}/${restResult.maxMp}).`
                : restMode === 'short'
                  ? `${char.name} completou um Descanso Curto (+${restResult.healedHp} PV, PV atual ${nextHp}/${restResult.maxHp}).`
                  : `O Mestre restaurou os vitais de ${char.name}.`;

            campaignState = {
              ...restResult.nextState,
              rollLog: [
                {
                  id: `log-${Date.now()}`,
                  timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
                  rollerName: 'Mestre',
                  rollerRole: 'gm' as const,
                  title: `${reqItem.label} Aprovado`,
                  formula: reqItem.type === 'long-rest' ? '100%' : 'Descanso',
                  individualRolls: [],
                  total: nextHp,
                  isSecret: false,
                  details: logDetail,
                },
                ...restResult.nextState.rollLog,
              ].slice(0, 120),
            };
            await persistState();
            broadcastCampaignUpdated();
          }
        }
      }

      answerRequest(reqItem, {
        characterId: reqItem.characterId,
        characterName: reqItem.characterName,
        label: reqItem.label,
        approved: payload.approved,
      });
    } catch (err) {
      console.error('[SERVER] Erro em request:resolve:', err);
    }
  });

  // Boss Fight Banner
  socket.on('boss:announce', async (boss: BossBannerState | null) => {
    try {
      if (!isSocketGm(socket.id)) return;
      campaignState = { ...campaignState, activeBoss: boss };
      await persistState();
      const linkedBossTok = boss?.tokenId
        ? campaignState.maps.flatMap((m) => m.tokens).find((t) => t.id === boss.tokenId)
        : undefined;
      if (linkedBossTok?.isHidden) {
        for (const [sid, s] of io.sockets.sockets) {
          if (isSocketGm(sid)) s.emit('boss:announced', boss);
        }
      } else {
        io.emit('boss:announced', boss);
      }
      broadcastCampaignUpdated();
    } catch (err) {
      console.error('[SERVER] Erro em boss:announce:', err);
    }
  });

  // Combat Duel Arena & Initiative Ceremony Broadcasts
  socket.on('scene:command', (command: SceneCommand, reply: (ok: boolean) => void) => {
    if (typeof reply !== 'function') return;
    const player = connectedPlayers.get(socket.id);
    if (!player || !interlude.apply(command, isSocketGm(socket.id), player.playerId, campaignState.sceneMemories)) return reply(false);
    recording.event('scene',p=>{
      const scene=interlude.view(player.playerId);
      const published=command.kind==='open'||command.kind==='advance';
      return {kind:command.kind,id:p.id(scene?.id??('id' in command?command.id:undefined)),
        count:scene?.options.length,totals:scene?.totals,participation:scene?.participation,
        choice:command.kind==='advance'?command.choice:undefined,
        story:p.options.scenes&&published&&scene?{title:p.publicText(scene.title),text:p.publicText(scene.text),
          options:scene.options.map(p.publicText)}:undefined};
    });
    if (command.kind === 'open' || command.kind === 'advance' || command.kind === 'reveal') {
      const scene = interlude.view(player.playerId)!;
      const summary = scene.totals ? scene.options.map((s,i)=>s+' · '+scene.totals![i]).join('  /  ') : scene.text;
      const entry: CombatLogEntry = { id: scene.id, category: 'system', actorName: scene.title,
        actorKind:'system', timestamp:new Date().toISOString(), summary: summary || 'Cena apresentada', detail: scene.text };
      const memories:Memory[] = (campaignState.sceneMemories || []).filter(m=>m.id!==scene.id).slice(-99);
      if (command.kind==='advance') {
        const prior = memories.findIndex(m=>m.id===command.id);
        if (prior>=0) memories[prior] = {...memories[prior],choice:command.choice,nextTitle:scene.title,nextId:scene.id};
      }
      const timestamp = campaignState.sceneMemories?.find(m=>m.id===scene.id)?.timestamp || entry.timestamp;
      memories.push({...publicDraft(scene),id:scene.id,timestamp,totals:scene.totals});
      campaignState = {...campaignState, sceneMemories:memories};
      if (scene.totals || !scene.options.length) {
        campaignState = {...campaignState, combatLog:[...(campaignState.combatLog || []).slice(-119),entry]};
      }
      broadcastCampaignUpdated();
      void persistState().catch(console.error);
    }
    for (const [id, member] of connectedPlayers) {
      io.sockets.sockets.get(id)?.emit('scene:view', interlude.view(member.playerId));
    }
    reply(true);
  });
  socket.on('npc:spend-mana', (id: string, cost: number, request: string | ((error:string|null)=>void), ack?: (error:string|null)=>void) => {
    const reply=typeof request==='function'?request:ack;
    if (typeof reply !== 'function') return;
    const controller = connectedPlayers.get(socket.id)?.characterId;
    const controlled = controller && campaignState.maps.some(m => m.tokens.some(t =>
      t.type === 'npc' && t.referenceId === id && t.controlledByCharacterId === controller));
    if (!isSocketGm(socket.id) && !controlled) return reply('Você não controla esse NPC.');
    if (!Number.isFinite(cost) || cost <= 0) return reply('Custo de mana inválido.');
    const payingDuel=typeof request==='string' && liveDuel?.id===request && liveDuel.phase==='ready-attack' && duelClaimed===socket.id &&
      liveDuel.costMp===cost && campaignState.maps.find(m=>m.id===liveDuel?.cost?.mapId)?.tokens
        .some(t=>t.id===liveDuel?.attackerTokenId && t.type==='npc' && t.referenceId===id)
      ? liveDuel : undefined;
    if(typeof request==='string' && !payingDuel)return reply('O ataque mudou. Confira o alvo antes de rolar.');
    if(payingDuel?.npcManaPaid)return reply(null);
    const npc = campaignState.npcs.find(n => n.id === id);
    const error = npcManaError(npc, cost);
    if (!npc || error) return reply(error || 'Ficha do NPC indisponível.');
    campaignState = { ...campaignState, npcs: campaignState.npcs.map(n =>
      n === npc ? { ...n, mp: npcMana(n).current - cost } : n) };
    if(payingDuel){
      liveDuel={...payingDuel,npcManaPaid:true};
      publishDuel(liveDuel);
    }
    broadcastCampaignUpdated();
    void persistState().catch(console.error);
    reply(null);
  });
  socket.on('parcel:send', (parcel:Parcel,reply:(error:string|null)=>void)=>{
    if(typeof reply!=='function')return;
    const player=connectedPlayers.get(socket.id);
    if(!player||player.inLobby)return reply('Entre na mesa antes de entregar.');
    const gm=isSocketGm(socket.id);
    if(!gm && (!player.characterId || player.characterId!==(parcel?.from===VAULT_ID?parcel.to:parcel?.from)))return reply('Você só pode entregar da sua mochila.');
    if(liveDuel?.chargedInventoryEntryId && Array.isArray(parcel?.lines) && parcel.lines.some(l=>l?.entry?.id===liveDuel?.chargedInventoryEntryId))
      return reply('Conclua o ataque com o item antes de entregá-lo.');
    try{
      campaignState=transferParcel(campaignState,parcel,{gm,playerId:player.playerId});
    }catch(e){return reply(e instanceof Error?e.message:'Confira o conteúdo da entrega.');}
    const receipt=campaignState.combatLog!.at(-1)!;
    broadcastCampaignUpdated();
    recording.event('parcel',p=>({from:p.id(parcel.from),to:p.id(parcel.to),gold:parcel.gold,
      items:parcel.lines.map(l=>[p.id(l.entry.itemId),l.quantity])}));
    const receiver=campaignState.characters.find(h=>h.id===parcel.to);
    for(const [sid,p] of connectedPlayers){
      if(receiver && !p.inLobby && p.playerId===receiver.ownerPlayerId && p.characterId===receiver.id)
        io.to(sid).emit('parcel:received',{name:receipt.actorName,detail:receipt.detail,heroId:receiver.id});
    }
    void persistState().catch(console.error);
    reply(null);
  });

  socket.on('loot:claim', (claim: LootClaim, reply: (ok: boolean) => void) => {
    if (!claim || typeof reply !== 'function') return;
    const player = connectedPlayers.get(socket.id);
    if (!player || player.inLobby || !['split','item','gold','assign'].includes(claim.kind)) return reply(false);
    if (!isSocketGm(socket.id) && (!player.characterId || !campaignState.characters.some(h=>
      h.id===player.characterId && h.ownerPlayerId===player.playerId))) return reply(false);
    const next = claimLoot(campaignState, claim, player.characterId, isSocketGm(socket.id));
    if (next === campaignState) return reply(false);
    recording.event('loot',p=>({hero:p.id(player.characterId),chest:p.id(claim.chestId),operation:claim.kind,item:p.id(claim.itemId),
      distribution:claim.kind==='assign'?claim.shares.map(s=>[p.id(s.heroId),s.quantity]):undefined}));
    campaignState = next;
    broadcastCampaignUpdated();
    void persistState().catch(console.error);
    reply(true);
  });
  socket.on('door:operate',(cmd:DoorCommand,reply:(result:DoorResult)=>void)=>{
    if(!cmd||typeof reply!=='function')return;
    const member=connectedPlayers.get(socket.id);
    const gm=isSocketGm(socket.id);
    const hero=campaignState.characters.find(h=>h.id===member?.characterId);
    if(!member||member.inLobby||(!gm&&(!hero||hero.ownerPlayerId!==member.playerId)))
      return reply({error:'Escolha um herói nesta sala.'});
    const {state,result}=operateDoor(campaignState,cmd,gm,gm?undefined:hero?.id,crypto.randomUUID());
    if(state!==campaignState){
      recording.event('door',p=>({map:p.id(cmd.mapId),marker:p.id(cmd.id),hero:p.id(hero?.id),from:cmd.from,
        to:cmd.to,opened:result.opened,die:result.roll?.die,passed:result.roll?.passed}));
      campaignState=state;
      broadcastCampaignUpdated();
      void persistState().catch(console.error);
    }
    reply(result);
  });

  socket.on('treasure:collect',(mapId:string,markerId:string,heroId:string,choice:TreasureChoice,reply:(r:TreasureReply)=>void)=>{
    if(typeof reply!=='function')return;
    const gm=isSocketGm(socket.id),player=connectedPlayers.get(socket.id);
    if(!player||player.inLobby||(!gm&&(player.characterId!==heroId||
      !campaignState.characters.some(h=>h.id===heroId&&h.ownerPlayerId===player.playerId))))
      return reply({error:'Escolha um herói nesta sala.'});
    const outcome=takeTreasure(campaignState,mapId,markerId,heroId,gm,choice);
    if(outcome.state!==campaignState){
      recording.event('treasure',p=>({map:p.id(mapId),marker:p.id(markerId),hero:p.id(heroId),kind:choice.kind,
        item:choice.kind==='all'?undefined:p.id(choice.itemId),quantity:choice.kind==='all'?undefined:choice.quantity}));
      campaignState=outcome.state;
      broadcastCampaignUpdated();
      if(outcome.receipt){
        for(const [id,client] of io.sockets.sockets){
          if(!outcome.receipt.isSecret||isSocketGm(id))client.emit('roll:new',outcome.receipt);
        }
      }
      void persistState().catch(console.error);
    }
    reply(outcome.reply);
  });
  socket.on('duel:inspire',(id:string,attempt:number,reply:(ok:boolean)=>void)=>{
    if(typeof reply!=='function')return;
    const d=liveDuel;
    if(!d||id!==d.id||duelClaimed||appliedDuelImpacts.has(id))return reply(false);
    const player=connectedPlayers.get(socket.id);
    if(!isSocketGm(socket.id)&&(!player?.characterId||player.characterId!==d.attackerCharacterId))return reply(false);
    const result=inspireDuel(campaignState,d,attempt);
    if(!result)return reply(false);
    campaignState=result.campaign;
    liveDuel=result.duel;
    broadcastCampaignUpdated();
    publishDuel(liveDuel);
    schedulePersistState(100);
    reply(true);
  });

  socket.on('duel:claim-roll', (id: string, request:string, reply: (ok: boolean, reason?:string) => void) => {
    if (typeof reply !== 'function') return;
    const player = connectedPlayers.get(socket.id);
    const duel = liveDuel;
    const controller = duel && campaignState.maps.find(m => m.id === (duel.cost?.mapId || campaignState.activeMapId))
      ?.tokens.find(t => t.id === duel.attackerTokenId)?.controlledByCharacterId;
    const allowed = isSocketGm(socket.id) || (player?.characterId &&
      (player.characterId === liveDuel?.attackerCharacterId || player.characterId === controller));
    if (!liveDuel || liveDuel.id !== id || liveDuel.phase !== 'ready-attack') {
      socket.emit('duel:updated',liveDuel);
      return reply(false,'A mesa já atualizou o ataque.');
    }
    if (!allowed) return reply(false,'Só o mestre ou quem controla o atacante pode rolar.');
    if (liveCounterspell?.duelId === id && !liveCounterspell.resolved) return reply(false,'Aguarde a Contramágica.');
    if(typeof request!=='string'||!request||request.length>128)return reply(false,'Solicitação inválida.');
    if (duelClaimed) return reply(false,'Rolagem já solicitada. Aguarde o resultado.');
    const unavailable=duelUnavailable(campaignState,liveDuel);
    if (unavailable) return reply(false,unavailable);
    duelClaimed = socket.id;
    rollRequest = request;
    io.emit('duel:pending',id);
    reply(true);
  });
  socket.on('duel:release-roll',(id:string,request:string)=>{
    // A delayed timeout must never release a subsequent attempt on this same attack.
    if(liveDuel?.id===id && liveDuel.phase==='ready-attack' && duelClaimed===socket.id &&
       rollRequest===request)clearRollClaim();
  });
  socket.on('duel:defend',(id:string,choice:DefenseChoice,reply:(accepted:boolean)=>void)=>{
    if(typeof reply!=='function')return;
    const duel=liveDuel;
    if(!duel||duel.id!==id||appliedDuelImpacts.has(id))return reply(false);
    const player=connectedPlayers.get(socket.id);
    const target=impactMap(campaignState,duel.defenderTokenId,duel.cost?.mapId)?.tokens.find(t=>t.id===duel.defenderTokenId);
    if(!isSocketGm(socket.id)&&(!player?.characterId||target?.type!=='character'||
      target.referenceId!==player.characterId))return reply(false);
    const result=decideDefense(campaignState,duel,choice);
    if(!result)return reply(false);
    recording.event('defense',p=>({duel:p.id(id),choice}));
    liveDuel=result.duel;
    if(result.campaign!==campaignState){
      campaignState=syncCampaignDerivedCharacterStats(result.campaign,campaignState);
      broadcastCampaignUpdated();
      schedulePersistState(450);
    }
    publishDuel(liveDuel);
    reply(true);
  });

  socket.on('duel:roll-damage', (id: string) => {
    const duel = liveDuel;
    if (!duel || duel.id !== id || duel.phase !== 'attack-result' || !duel.hitSuccess || !duel.damageFormula || appliedDuelImpacts.has(id)) return;
    const player = connectedPlayers.get(socket.id);
    if (duelParticipantsChanged(campaignState,duel)) return interruptDuel(duel);
    const map = impactMap(campaignState,duel.defenderTokenId,duel.cost?.mapId);
    const controller = map?.tokens.find(t => t.id === duel.attackerTokenId)?.controlledByCharacterId;
    if (!map || !(isSocketGm(socket.id) || (player?.characterId && [duel.attackerCharacterId, controller].includes(player.characterId)))) return;
    if (!duel.defenderReactionDismissed && (duel.defenderCanShieldReaction && !duel.reactionShieldApplied || duel.defenderCanUncannyDodge && !duel.reactionUncannyDodgeApplied)) return;
    const hero = campaignState.characters.find(c => c.id === duel.attackerCharacterId);
    const result = evaluateFormula(duel.damageFormula, hero && computeCharacterStats(hero,campaignState), hero, {isCritDamage: duel.isCrit, critMultiplier: duel.critMultiplier});
    const heal = duel.damageType?.toLowerCase() === 'cura';
    const total = Math.max(1, Math.floor(result.total / (!heal && duel.reactionUncannyDodgeApplied ? 2 : 1)));
    const natural=duel.d20Natural;
    const critical=!duel.isCrit?undefined:natural===20?'20 natural':
      natural!==undefined && natural>=criticalThreshold(duel.critRange)?'Margem de crítico':
      duel.autoCritOnHit?(duel.situationalModifiers?.includes('Crítico Automático (Alvo Paralisado adjacente)')?
        'Alvo paralisado adjacente':duel.situationalModifiers?.includes('Crítico Automático (Alvo Inconsciente adjacente)')?
        'Alvo inconsciente adjacente':'Crítico automático'):'Crítico';
    const payload:CombatDamagePayload={mapId:map.id,sourceTokenId:duel.attackerTokenId,sourceCharacterId:duel.attackerCharacterId,targetTokenId: duel.defenderTokenId, amount: total, isHeal: heal, damageType: duel.damageType,
      applyConditionId: duel.conditionDurationFormula ? undefined : duel.applyConditionId, conditionDurationRounds: duel.conditionDurationRounds,
      isCrit: duel.isCrit, eventId: id, duelImpactId: id, healerCharacterId: heal ? hero?.id : undefined,
      killerName: duel.attackerName, killerColor: duel.attackerColor, killerPortraitUrl: duel.attackerImageUrl};
    const receipt:NonNullable<CombatLogEntry["duelRoll"]>={
        title:duel.actionTitle, natural, attack:duel.attackTotal, critical, inspiredAttacks:duel.inspiredAttacks,
        multiplier:duel.isCrit?criticalMultiplier(duel.critMultiplier):undefined,
        formula:result.resolvedFormula, dice:result.rolledDice.filter(d=>!d.discarded).map(({sides,value})=>({sides,value})),
        raw:result.total, damageType:duel.damageType, damageTotal:total,
        preDodgeTotal:!heal&&duel.reactionUncannyDodgeApplied?Math.max(1,result.total):undefined
      };
    const entry: RollLogEntry = {id: 'damage-roll-' + id, timestamp: new Date().toLocaleTimeString('pt-BR'),
      rollerName: duel.attackerName, rollerColor: duel.attackerColor, rollerRole: isSocketGm(socket.id) ? 'gm' : 'player',
      details: 'Rolagem de ' + (duel.damageType || 'dano') + ' contra ' + duel.defenderName,
      title: 'Dano: ' + duel.actionTitle + ' → ' + duel.defenderName, formula: result.resolvedFormula, individualRolls: result.individualRolls,
      rolledDice: result.rolledDice, diceSkin: duel.diceSkin, total, damageTotal: total, damageType: duel.damageType,
      targetName: duel.defenderName, targetTokenId: duel.defenderTokenId, isSecret: false, applied: true};
    // Reserve the dice across reconnects. No HP, history or reactions until confirmation.
    pendingDamage={payload,receipt,entry};
    liveDuel = {...duel, damageApplied: false, preDodgeTotal:duel.reactionUncannyDodgeApplied?Math.max(1,result.total):undefined, damageRolledDice: result.rolledDice, resolvedDamageFormula: result.resolvedFormula, damageTotal: total, phase: 'rolling-damage'};
    publishDuel(liveDuel);
    setTimeout(() => {
      if (liveDuel?.id !== id || liveDuel.phase !== 'rolling-damage') return;
      liveDuel = {...liveDuel, phase:'damage-result'};
      publishDuel(liveDuel);
    },680);
  });

  socket.on('duel:show', (duel: CombatDuelState) => {
    if(pendingDamage) return void socket.emit('duel:updated',liveDuel);
    if (!duel?.id || appliedDuelImpacts.has(duel.id)) return;
    if (interruptedDuels.has(duel.id)) return void socket.emit('duel:updated',liveDuel);
    if (duelParticipantsChanged(campaignState,duel)) return interruptDuel(duel);
    // Opening a second unpaid prompt cannot replace the attack already on the table.
    if(duel.phase==='ready-attack'&&liveDuel&&
      (duel.id!==liveDuel.id||liveDuel.phase!=='ready-attack'||
       (liveDuel.deferredCostCommitted&&!duel.deferredCostCommitted))){
      socket.emit('duel:updated',liveDuel);
      if(duel.opportunityId)sendReactions(socket.id);
      return;
    }
    // A roll belongs to the current attempt. Do not resurrect it after a close or a reroll.
    if(duel.phase==='rolling-attack'&&
        (liveDuel?.id!==duel.id||liveDuel.phase!=='ready-attack')){
      socket.emit('duel:updated',liveDuel);
      return;
    }
    if(liveDuel?.id===duel.id&&(duel.inspiredAttacks?.length??0)!==(liveDuel.inspiredAttacks?.length??0))
      return void socket.emit('duel:updated',liveDuel);
    // A late attack reveal from another screen cannot reopen a settled defense.
    if(liveDuel?.id===duel.id && liveDuel.phase==='attack-result' && liveDuel.defenderReactionDismissed &&
        duel.phase!=='ready-attack')return void socket.emit('duel:updated',liveDuel);
    // Accept exactly one opening for the head of the queue, even when GM and owner click together.
    const openingReaction = duel.opportunityId && duel.id !== liveDuel?.id;
    if (openingReaction) {
      const head=opportunityQueue[0];
      if (liveDuel || !head || head.id!==duel.opportunityId || duel.phase!=='ready-attack' ||
          !canReact(socket.id,head)||head.mapId!==campaignState.activeMapId||
          head.mapId!==(duel.cost?.mapId??campaignState.activeMapId)||duel.actionCost!=='Reação'||
          head.reactorTokenId!==duel.attackerTokenId || head.targetTokenId!==duel.defenderTokenId) {
        socket.emit('duel:updated',liveDuel);
        sendReactions(socket.id);
        return;
      }
      opportunityQueue.shift();
    }
    if (duel.id !== liveDuel?.id || duel.phase !== 'ready-attack' || liveDuel.phase !== 'ready-attack') clearRollClaim();
    pendingImpact=undefined;
    liveDuel = duel;
    recording.event('duel',p=>p.duel(duel),true);
    socket.broadcast.emit('duel:updated', duel);
    // The die is already resolved. Reveal that exact snapshot even if the roller leaves.
    if(duel.phase==='rolling-attack'){
      setTimeout(()=>{
        if(liveDuel!==duel||liveDuel.phase!=='rolling-attack')return;
        liveDuel={...duel,phase:'attack-result'};
        publishDuel(liveDuel);
      },680);
    }
    if (openingReaction) publishReactions();
  });

  socket.on('duel:close', (request:string|{id:string;attempt:number;applyDamage?:boolean}, reply?:(accepted:boolean)=>void) => {
    const id=typeof request==='string'?request:request?.id;
    const attempt=typeof request==='string'?0:request?.attempt;
    // A late close must not dismiss the next attack or dispatch another round of effects.
    if (!liveDuel || liveDuel.id!==id || attempt!==(liveDuel.inspiredAttacks?.length??0) || (duelClaimed && liveDuel.phase==='ready-attack' && !liveDuel.deferredCostCommitted)) {
      if(liveDuel)socket.emit('duel:updated',liveDuel);
      if(typeof reply==='function')reply(false);
      return;
    }
    const sameParticipants = !duelParticipantsChanged(campaignState,liveDuel);
    if (pendingDamage) {
      const {payload,receipt,entry}=pendingDamage;
      const player=connectedPlayers.get(socket.id);
      const controller=impactMap(campaignState,payload.targetTokenId,payload.mapId)?.tokens
        .find(t=>t.id===payload.sourceTokenId)?.controlledByCharacterId;
      const allowed=isSocketGm(socket.id) || (player?.characterId &&
        [liveDuel.attackerCharacterId,controller].includes(player.characterId));
      if (!allowed || payload.duelImpactId!==id || liveDuel.phase!=='damage-result' ||
          typeof request==='string' || request.applyDamage!==true) {
        socket.emit('duel:updated',liveDuel);
        if(typeof reply==='function')reply(false);
        return;
      }
      if(sameParticipants)applyCombatDamage(payload,receipt,entry);
      if(!appliedDuelImpacts.has(id)){
        interruptDuel(liveDuel);
        if(typeof reply==='function')reply(false);
        return;
      }
      pendingDamage=undefined;
      liveDuel={...liveDuel,damageApplied:true};
    }
    recording.event('duel.close',p=>liveDuel?p.duel(liveDuel):null);
    const strike=sameParticipants && appliedDuelImpacts.has(id)
      ? completedStrike(liveDuel,campaignState.maps,campaignState.compendium.items,campaignState.compendium.monsters,campaignState.characters) : null;
    const pending=pendingImpact?.duelId===id ? pendingImpact : undefined;
    pendingImpact=undefined;
    clearRollClaim();
    liveDuel=null;
    socket.broadcast.emit('duel:updated',null);
    if(sameParticipants && pending)sendImpact(pending.impact,pending.mapId);
    if(strike)io.emit('cinematic:strong-hit',strike);
    if(typeof reply==='function')reply(true);
  });

  socket.on('vfx:slash', (payload: { tokenId: string; kind: 'hit' | 'miss' | 'block' | 'heal' }) => {
    io.emit('vfx:slash', payload);
  });

  socket.on('opportunity:enqueue', (prompts: OpportunityAttackPrompt[]) => {
    if (!Array.isArray(prompts)) return;
    const ids = new Set(opportunityQueue.map(p => p.id));
    const hero=reactionHero(socket.id);
    for(const p of prompts){
      if(!p?.id||ids.has(p.id)||!Array.isArray(p.attacks))continue;
      const pair=opportunityPair(campaignState,p);
      if(!pair||pair.map.id!==campaignState.activeMapId)continue;
      const {source,target,map}=pair;
      if(!isSocketGm(socket.id)&&!controlsMiniature(source,hero)&&!controlsMiniature(target,hero))continue;
      opportunityQueue.push({...p,mapId:map.id,reactorReferenceId:source.referenceId,targetReferenceId:target.referenceId,
        reactorName:source.name,targetName:target.name});
      ids.add(p.id);
    }
    publishReactions();
  });
  socket.on('opportunity:advance', (id: string) => {
    const head=opportunityQueue[0];
    if(!head||head.id!==id||!canReact(socket.id,head))return;
    recording.event('opportunity.pass',p=>({id:p.id(id)}));
    opportunityQueue.shift();
    publishReactions();
  });
  socket.on('opportunity:clear', () => {
    if (!isSocketGm(socket.id)) return;
    opportunityQueue = opportunityQueue.filter(p=>p.mapId!==campaignState.activeMapId);
    publishReactions();
  });

  socket.on('fall:claim', (id: string, casterId: string | null, reply: (ok: boolean) => void) => {
    if (typeof reply !== 'function') return;
    pruneFalls();
    const prompt=falls[0];
    const member=connectedPlayers.get(socket.id);
    const gm=isSocketGm(socket.id);
    if(!prompt || prompt.id!==id || !member || member.inLobby ||
       (!gm && (!member.characterId || member.characterId!==(casterId||prompt.characterId))))return reply(false);
    if(casterId){
      const next=landWithFeather(campaignState,prompt,casterId);
      if(next===campaignState)return reply(false);
      campaignState=next;
      falls.shift();
      broadcastCampaignUpdated();
      schedulePersistState(450);
    }else{
      // Resolve before acknowledging. A dropped socket cannot leave a reserved
      // fall, emit a second die or send damage to a replacement token.
      const roll:RollLogEntry={...fallRoll(campaignState,prompt,gm?'gm':'player'),
        rollerPlayerId:member.playerId,id:'roll-'+id,timestamp:new Date().toLocaleTimeString('pt-BR')};
      const prone=campaignState.compendium.conditions.some(c=>c.id==='cond-caido');
      applyCombatDamage({mapId:prompt.mapId,targetTokenId:prompt.tokenId,amount:roll.total,
        damageType:roll.damageType,applyConditionId:prone?'cond-caido':undefined,
        eventId:id,duelImpactId:id},undefined,roll);
      if(!appliedDuelImpacts.has(id))return reply(false);
      if(falls[0]?.id===id)falls.shift();
      io.emit('roll:new',roll);
    }
    broadcastFalls();
    reply(true);
  });
  socket.on('fall:prompt', (prompt: FallDamagePrompt | null, previousId?: string) => {
    if(!isSocketGm(socket.id))return;
    if(prompt){
      const diceCount=fallDice(prompt.heightMeters);
      const target=fallTarget(campaignState,prompt);
      if(!target||!diceCount||!prompt.id||recentFalls.has(prompt.id)||falls.some(p=>p.id===prompt.id))return;
      recentFalls.add(prompt.id);
      if(recentFalls.size>512)recentFalls.delete(recentFalls.values().next().value!);
      falls.push({...prompt,diceCount,characterId:target.type==='character'?target.referenceId:undefined,
        originalTarget:{type:target.type,referenceId:target.referenceId}});
    }else if(previousId && falls[0]?.id===previousId)falls.shift();
    broadcastFalls();
  });

  socket.on('counterspell:claim', (id: string, tokenId: string | null, reply: (ok: boolean) => void) => {
    if (typeof reply !== 'function') return;
    if (!liveCounterspell || liveCounterspell.id !== id || liveCounterspell.resolved || counterspellClaimed) return reply(false);
    if (tokenId) {
      const reactor = liveCounterspell.reactors.find(r => r.tokenId === tokenId);
      if (!reactor || counterspellBlock(campaignState,liveCounterspell,reactor) ||
          (!isSocketGm(socket.id) && connectedPlayers.get(socket.id)?.characterId !== reactor.characterId)) return reply(false);
    } else if (!isSocketGm(socket.id)) return reply(false);
    recording.event('counter.claim',p=>({id:p.id(id),reactor:p.id(tokenId)}));
    counterspellClaimed = socket.id;
    reply(true);
  });
  socket.on('spell:take', (id:string, reply:(effect:CounterspellPrompt['paidEffect'])=>void) => {
    if (typeof reply !== 'function') return;
    const cast = paidSpellEffects.get(id);
    if (!cast || (cast.owner !== socket.id && (!isSocketGm(socket.id) || io.sockets.sockets.has(cast.owner)))) return reply(undefined);
    paidSpellEffects.delete(id);
    reply(cast.effect);
  });
  const updateCounterspell = (prompt: CounterspellPrompt | null) => {
    if (prompt && prompt.id !== liveCounterspell?.id) spellOwner = socket.id;
    if (liveCounterspell?.paidEffect && !liveCounterspell.resolved && (!prompt || (prompt.id === liveCounterspell.id && prompt.resolved && !prompt.resolved.countered))) {
      const {id,paidEffect}=liveCounterspell;
      if (paidEffect.kind==='duel') {
        // This duel was already paid for. Publish it directly so losing the caster's
        // socket between spell:take and duel:show cannot consume the continuation.
        const duel=paidEffect.duel;
        if (interruptedDuels.has(duel.id) || duelParticipantsChanged(campaignState,duel)) return interruptDuel(duel);
        if (!pendingDamage && duel.id && duel.phase==='attack-result' && !appliedDuelImpacts.has(duel.id) && liveDuel?.id!==duel.id) {
          if (duel.hitSuccess && !duel.pendingShieldEffects) {
            const next=applyDuelEffects(campaignState,duel);
            if(next!==campaignState){
              campaignState=next;
              broadcastCampaignUpdated();
            }
          }
          clearRollClaim();
          pendingImpact=undefined;
          liveDuel=duel;
          publishDuel(duel);
        }
      } else {
        paidSpellEffects.set(id,{owner:spellOwner,effect:paidEffect});
        const recipients = io.sockets.sockets.has(spellOwner) ? [spellOwner] : gmHostSocketIds;
        for (const sid of recipients) io.to(sid).emit('spell:ready',id);
      }
    }
    if (prompt?.id !== liveCounterspell?.id) counterspellClaimed = false;
    if (liveCounterspell?.duelId === liveDuel?.id && liveDuel?.deferredCostCommitted && (!prompt || prompt.resolved)) clearRollClaim();
    if (liveCounterspell?.duelId && liveDuel?.id === liveCounterspell.duelId && !liveCounterspell.resolved && (!prompt || (prompt.resolved && !prompt.resolved.countered))) io.emit('duel:resume-paid', liveDuel.id);
    liveCounterspell = prompt;
    recording.event('counterspell',p=>prompt?p.counter(prompt):null,true);
    io.emit('counterspell:prompt', prompt);
  };
  socket.on('counterspell:prompt',(prompt:CounterspellPrompt|null)=>{
    // Only a claimed reaction can settle the live spell. Passing goes through
    // the scoped event below, never through a replacement list or a null prompt.
    if(!prompt?.id)return;
    if(prompt.duelId && interruptedDuels.has(prompt.duelId)) return void socket.emit('counterspell:prompt',liveCounterspell);
    if (prompt.paidEffect?.kind === 'duel' && duelParticipantsChanged(campaignState,prompt.paidEffect.duel)) {
      socket.emit('counterspell:prompt',liveCounterspell);
      return interruptDuel(prompt.paidEffect.duel);
    }
    if(prompt.resolved){
      if(!liveCounterspell || liveCounterspell.id!==prompt.id || liveCounterspell.resolved ||
          counterspellClaimed!==socket.id)return;
      updateCounterspell({...liveCounterspell,resolved:prompt.resolved});
    }else if(prompt.id!==liveCounterspell?.id){
      updateCounterspell(prompt);
    }
  });
  socket.on('counterspell:finish',(id:string)=>{
    if(!isSocketGm(socket.id)||!liveCounterspell||liveCounterspell.id!==id)return;
    if(liveCounterspell.resolved||counterspellClaimed===socket.id)updateCounterspell(null);
  });
  socket.on('counterspell:pass',(id:string,tokenId?:string) => {
    if (!liveCounterspell || liveCounterspell.id !== id || liveCounterspell.resolved || counterspellClaimed) return;
    const gm=isSocketGm(socket.id);
    const player=connectedPlayers.get(socket.id);
    if(tokenId!==undefined && (!gm||typeof tokenId!=='string'))return;
    if(!gm && !player?.characterId)return;
    if(tokenId!==undefined || !gm){
      const remaining=liveCounterspell.reactors.filter(r=>gm?r.tokenId!==tokenId:r.characterId!==player?.characterId);
      if (remaining.length === liveCounterspell.reactors.length) return;
      if (remaining.length) { updateCounterspell({...liveCounterspell,reactors:remaining}); return; }
    }
    updateCounterspell(null);
  });

  // Synchronized Anime-Style Ultimate Cut-In & Transformation Cinematics
  socket.on('cinematic:cutin', (event: CutInCinematicEvent | null) => {
    if (!event) {
      io.emit('cinematic:cutin', null);
      return;
    }
    if (!isSocketGm(socket.id)) {
      const norm = (s?: string) => (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const techKey = norm(event.techniqueName);
      const viewer = connectedPlayers.get(socket.id);
      const casterChar =
        (viewer?.characterId
          ? campaignState.characters.find((c) => c.id === viewer.characterId)
          : undefined) ||
        campaignState.characters.find((c) => norm(c.name) === norm(event.actorName));
      const matchesCompendiumUlt = Boolean(
        techKey &&
          campaignState.compendium.abilities.some(
            (ab) =>
              (ab.isUltimate || ab.isDomainExpansion) &&
              norm(ab.name) === techKey &&
              (!casterChar || (casterChar.knownAbilityIds || []).includes(ab.id))
          )
      );
      const matchesCustomUlt = Boolean(
        techKey &&
          casterChar?.customAbilities?.some(
            (ab) => (ab.isUltimate || ab.isDomainExpansion) && norm(ab.name) === techKey
          )
      );
      const matchesFormTransform = Boolean(
        event.kind === 'transform' &&
          techKey &&
          casterChar?.forms?.some((fm) => norm(fm.name) === techKey)
      );
      if (!matchesCompendiumUlt && !matchesCustomUlt && !matchesFormTransform) {
        return;
      }
    }
    io.emit('cinematic:cutin', event);
  });

  // Synchronized Black Flash (Natural 20 Critical) & Execution ("How Do You Want To Do This?")
  socket.on('cinematic:blackflash', (event: BlackFlashCinematicEvent | null) => {
    io.emit('cinematic:blackflash', event);
  });
  socket.on('cinematic:execution', (event: ExecutionCinematicEvent | null) => {
    io.emit('cinematic:execution', event);
  });

  // Live RP Portrait Spotlight (Visual Novel Dual-Slot Stage)
  socket.on('spotlight:update', (change:StageChange,reply?:(ok:boolean)=>void) => {
    const actor=connectedPlayers.get(socket.id);
    if(!actor||!change||!['enter','leave'].includes(change.kind))return;
    if(change.kind==='enter')change={...change,entry:{...change.entry,id:crypto.randomUUID(),updatedAt:Date.now()}};
    const next=changeStage(campaignState,activeRpSpotlight,change,isSocketGm(socket.id),actor.playerId);
    const accepted=next!==activeRpSpotlight;
    activeRpSpotlight=next;
    if(accepted)for(const id of connectedPlayers.keys())sendStage(id);
    else sendStage(socket.id,true);
    if(typeof reply==='function')reply(accepted);
  });

  // Authoritative Death Save Sync (Player rolls & GM manual pip adjustments)
  socket.on('rescue:roll',(request:Pick<RescuePlan,'helperId'|'targetId'|'key'>,reply:(ok:boolean)=>void)=>{
    if(typeof reply!=='function')return;
    const player=connectedPlayers.get(socket.id);
    const gm=isSocketGm(socket.id);
    if(!request||!player||(!gm&&player.characterId!==request.helperId))return reply(false);
    const id=crypto.randomUUID();
    const result=resolveRescue(campaignState,request,gm?'gm':'player',id,1+Math.floor(Math.random()*20));
    if(!result)return reply(false);
    const entry:RollLogEntry={...result.log,id,rollerPlayerId:player.playerId,timestamp:new Date().toLocaleTimeString('pt-BR')};
    campaignState={...result.campaign,rollLog:[entry,...campaignState.rollLog].slice(0,120)};
    if(entry.rescued&&result.tokenId)io.emit('vfx:slash',{tokenId:result.tokenId,kind:'heal'});
    recentDeathSaveAuthority.set(request.targetId,{socketId:socket.id,...recordVitality()});
    broadcastCampaignUpdated();
    io.emit('roll:new',entry);
    const critical=criticalCinematic(entry,campaignState.activeMapId);
    if(critical)scheduleCritical(critical);
    schedulePersistState(450);
    reply(true);
  });

  socket.on(
    'character:deathSave',
    async (payload: {
      characterId: string;
      hp: number;
      deathSaves: Character['deathSaves'];
      expected?: string;
      faces?: number[];
      consumeAction?: boolean;
      applyRevivePenalty?: boolean;
      clearRevivePenalty?: boolean;
    }, reply?: (ok: boolean) => void) => {
      try {
        const char = campaignState.characters.find((c) => c.id === payload.characterId);
        if (!char) return reply?.(false);
        const gm=isSocketGm(socket.id);
        const player=connectedPlayers.get(socket.id);
        let roll:RollLogEntry|undefined;
        if(payload.expected!==undefined||payload.faces!==undefined){
          const check=deathSaveCheck(campaignState,char,gm);
          if(check.blocked||payload.expected!==check.key||(!gm&&player?.characterId!==char.id))return reply?.(false);
          const result=deathRoll(campaignState,char,gm?'gm':'player',payload.faces||[]);
          if(!result)return reply?.(false);
          payload={characterId:char.id,hp:result.hp,deathSaves:result.deathSaves,
            consumeAction:!!check.actor,applyRevivePenalty:result.hp>0};
          roll={...result.log,id:'fate-'+crypto.randomUUID(),timestamp:new Date().toLocaleTimeString('pt-BR'),
            rollerPlayerId:player?.playerId};
        }else if(!gm)return reply?.(false);
        const nextHp = Math.max(0, payload.hp);
        const activeTurnCb = campaignState.combat.active
          ? campaignState.combat.combatants[campaignState.combat.currentTurnIndex]
          : undefined;

        campaignState = normalizeCampaign({
          ...campaignState,
          characters: campaignState.characters.map((c) =>
            c.id !== char.id
              ? c
              : {
                  ...c,
                  hp: nextHp,
                  activeConditionIds:
                    nextHp > 0
                      ? c.activeConditionIds.filter((cid) => cid !== 'cond-inconsciente')
                      : c.activeConditionIds,
                  deathSaves: {
                    successes: Math.max(0, Math.min(3, payload.deathSaves?.successes || 0)),
                    failures: Math.max(0, Math.min(3, payload.deathSaves?.failures || 0)),
                    stabilized: Boolean(payload.deathSaves?.stabilized),
                    dead: Boolean(payload.deathSaves?.dead),
                    assistedBy: payload.deathSaves?.assistedBy,
                  },
                }
          ),
          maps: campaignState.maps.map((m) => ({
            ...m,
            tokens: m.tokens.map((t) =>
              t.type === 'character' && t.referenceId === char.id
                ? {
                    ...t,
                    hp: nextHp,
                    activeConditionIds:
                      nextHp > 0
                        ? (t.activeConditionIds || []).filter((cid) => cid !== 'cond-inconsciente')
                        : t.activeConditionIds,
                  }
                : t
            ),
          })),
          combat: {
            ...campaignState.combat,
            combatants: campaignState.combat.combatants.map((cb) => {
              if (!(cb.type === 'character' && cb.referenceId === char.id)) return cb;
              let nextCb = { ...cb, hp: nextHp };
              if (campaignState.combat.active && payload.consumeAction) {
                nextCb = {
                  ...consumeCombatantEconomy(nextCb, 'Padrão'),
                  actionsRemaining: 0,
                  actionAvailable: false,
                  deathSaveRolledThisTurn: true,
                };
              }
              if (campaignState.combat.active && payload.applyRevivePenalty && nextHp > 0) {
                const isActiveTurn = Boolean(activeTurnCb && activeTurnCb.id === cb.id);
                nextCb = applyBg3ReviveActionPenalty(nextCb, isActiveTurn);
              }
              if (payload.clearRevivePenalty) {
                const isActiveTurn = Boolean(activeTurnCb && activeTurnCb.id === cb.id);
                nextCb = {
                  ...nextCb,
                  revivedLostActionPending: false,
                  deathSaveRolledThisTurn: false,
                  ...(isActiveTurn && nextHp > 0
                    ? {
                        actionsRemaining: Math.max(1, getCombatantActionsRemaining(nextCb)),
                        actionAvailable: true,
                      }
                    : {}),
                };
              }
              return nextCb;
            }),
          },
        });
        recentDeathSaveAuthority.set(char.id,{socketId:socket.id,...recordVitality()});
        if(roll)campaignState={...campaignState,rollLog:[roll,...campaignState.rollLog].slice(0,120)};
        broadcastCampaignUpdated();
        if(roll){
          io.emit('roll:new',roll);
          const critical=criticalCinematic(roll,campaignState.activeMapId);
          if(critical)scheduleCritical(critical);
        }
        schedulePersistState(450);
        reply?.(true);
      } catch (err) {
        console.error('[SERVER] Erro em character:deathSave:', err);
      }
    }
  );

  // Unified Hybrid Save Prompt (Traps, AoE Spells, Concentration Checks)

  const recordSaveResults = (entry: NonNullable<CampaignState['combatLog']>[number]) => {
    campaignState = { ...campaignState, combatLog: upsertSaveHistory(campaignState.combatLog || [], entry) };
    broadcastCampaignUpdated();
    schedulePersistState(100);
  };
  function resolveTurnEffects(before:CampaignState){
    const outgoing=participant(before);
    const incoming=participant(campaignState);
    if(before.activeDomain && !campaignState.activeDomain){
      const entry:CombatLogEntry={id:crypto.randomUUID(),timestamp:new Date().toISOString(),category:'system',
        actorName:'Domínio',actorKind:'system',summary:'O Domínio "'+before.activeDomain.name+'" atingiu sua duração máxima e se dissipou!'};
      campaignState={...campaignState,combatLog:[...(campaignState.combatLog||[]).slice(-119),entry]};
    }
    if(incoming){
      const {actor,tok}=incoming;
      const old=before.combat.combatants.find(c=>c.id===actor.id);
      const labels=advanceTimers(normalizeTimers(before,old?.effects||[])).ended.map(e=>e.label);
      if(labels.length){
        const name=isTokenNameHiddenFromPlayers(tok,campaignState)?'???':actor.name;
        const entry:RollLogEntry={id:crypto.randomUUID(),timestamp:new Date().toLocaleTimeString('pt-BR'),
          rollerName:'Rastreador',rollerRole:'gm',title:'Efeito Expirado (Rodada '+campaignState.combat.round+')',
          formula:'Duração',individualRolls:[],total:0,isSecret:!!(actor.isHidden||tok.isHidden),
          details:'Terminou: '+labels.join(', ')+'. Turno de '+name+'.'};
        campaignState={...campaignState,rollLog:[entry,...campaignState.rollLog].slice(0,120)};
        for(const [sid,peer] of io.sockets.sockets)if(!entry.isSecret||isSocketGm(sid))peer.emit('roll:new',entry);
      }
    }
    function ticks(state:CampaignState,body:NonNullable<typeof outgoing>,phase:'start'|'end'){
      for(const tick of turnTicks(state,body.ids,phase,state.combat.round,body.hero)){
        const id=crypto.randomUUID();
        applyCombatDamage({mapId:body.map.id,targetTokenId:body.tok.id,amount:tick.amount,isHeal:tick.heal,
          damageType:tick.type,tick:tick.source,eventId:id,duelImpactId:id,suppressExecution:true});
      }
    }
    if(outgoing && outgoing.actor.hp>0){
      const checks=conditionChecks(campaignState,outgoing);
      for(const check of checks){
        applySaveResults(check,check.targets.filter(t=>t.type!=='character'));
        tacticalSaveQueue.update(check,{},showSaveStrike,recordSaveResults);
      }
      if(checks.length)publishSave(tacticalSaveQueue.current);
      ticks(before,outgoing,'end');
    }
    // Re-read after end damage, especially when a single actor wraps the round.
    const current=participant(campaignState);
    if(!current || current.actor.hp<=0)return;
    ticks(campaignState,current,'start');
    const {map,tok}=current;
    const surface=groundSurface(map,tok,[tok]);
    if(surface==='fire'||surface==='acid'){
      const id=crypto.randomUUID();
      applyCombatDamage({mapId:map.id,targetTokenId:tok.id,amount:Math.max(1,evaluateFormula(surfaceFormula(surface,map.surfaceConfig)).total),
        damageType:surface==='fire'?'Fogo':'Ácido',surfaceTrigger:'turn',eventId:id,duelImpactId:id});
      if(!tok.isHidden&&!current.actor.isHidden)io.emit('vfx:slash',{tokenId:tok.id,kind:'hit'});
    }
    campaignState=rainAtTurnStart(campaignState,current);
  }
  function publishTraps(prompts:TacticalSavePrompt[]){
    for(const p of prompts)tacticalSaveQueue.update(p,{},showSaveStrike,recordSaveResults);
    if(prompts.length)publishSave(tacticalSaveQueue.current);
    else broadcastCampaignUpdated();
    schedulePersistState(100);
  }
  socket.on('trap:steps',(path:FloorPath)=>{
    try{
      const hit=stepOnTraps(campaignState,path,roomHeroId(),()=>crypto.randomUUID());
      if(!hit.prompts.length)return;
      recording.event('trap',p=>({map:p.id(path.mapId),actor:p.id(path.tokenId),triggers:hit.prompts.length}));
      campaignState=hit.state;
      publishTraps(hit.prompts);
    }catch(e){console.error('[trap:steps]',e);}
  });
  socket.on('trap:disarm',(q:TrapCheck,reply:(r:TrapResult)=>void)=>{
    if(!q||typeof reply!=='function')return;
    try{
      const owner=roomHeroId();
      if(!owner)return reply({error:'Escolha um herói.'});
      if(liveDuel||tacticalSaveQueue.current)return reply({error:'Conclua a rolagem pendente.'});
      const {state,result,prompt}=disarm(campaignState,q,owner,crypto.randomUUID());
      if(state!==campaignState){
        campaignState=state;
        recording.event('disarm',p=>({map:p.id(q.mapId),marker:p.id(q.id),hero:p.id(owner),die:result.die,passed:result.passed}));
        publishTraps(prompt?[prompt]:[]);
      }
      reply(result);
    }catch(e){reply({error:(e as Error).message});}
  });
  socket.on('save-prompt:choice', (request,reply)=>{
    if(typeof reply!=='function')return;
    const prompt=tacticalSaveQueue.current;
    if(!prompt||prompt.id!==request?.promptId)return reply(false);
    const t=prompt.targets.find(x=>x.tokenId===request.tokenId);
    if(!t?.characterId||t.status!=='failed'||t.applied||request.attempt!==(t.inspirationHistory?.length??0))return reply(false);
    if(!isSocketGm(socket.id)&&connectedPlayers.get(socket.id)?.characterId!==t.characterId)return reply(false);
    const key=prompt.id+'/'+t.tokenId;
    if(pendingSaveClaims.has(key))return reply(false);
    if(request.choice==='accept'){
      // Hold this target until the normal damage/condition update arrives.
      pendingSaveClaims.set(key,socket.id);
      // Release an abandoned decision without unlocking a later attempt.
      setTimeout(()=>{
        const live=tacticalSaveQueue.current;
        if(pendingSaveClaims.get(key)===socket.id&&live?.id===prompt.id&&
          live.targets.find(row=>row.tokenId===t.tokenId)===t)pendingSaveClaims.delete(key);
      },12000).unref();
      return reply(true);
    }
    if(request.choice!=='reroll')return reply(false);
    const result=inspireSave(campaignState,prompt,t.tokenId,request.attempt);
    if(!result)return reply(false);
    campaignState=result.campaign;
    const next=tacticalSaveQueue.update(result.prompt,{changedTargets:[t.tokenId]},showSaveStrike,recordSaveResults);
    publishSave(next);
    reply(true);
  });

  socket.on('save-prompt:legendary', (request, ack) => {
    const prompt = tacticalSaveQueue.current;
    const result = isSocketGm(socket.id) && prompt && prompt.id === request?.promptId && !pendingSaveClaims.has(prompt.id+'/'+request.tokenId) && typeof request.stamp==='string'
      ? resolveLegendaryResistance(campaignState, prompt, request.tokenId,request.stamp) : undefined;
    if (result) {
      campaignState = syncCampaignDerivedCharacterStats(result.state, campaignState);
      // Record the verdict before the condition removal can release the next prompt.
      publishSave(tacticalSaveQueue.update(result.prompt, {changedTargets:[request.tokenId]}, showSaveStrike, recordSaveResults));
      schedulePersistState(100);
    }
    if (typeof ack === 'function') ack(!!result);
  });

  socket.on('save-prompt:claim', (id: string, ids: string[], absentOnly:boolean, reply: (ids: string[]) => void) => {
    if (typeof reply !== 'function') return;
    const prompt = tacticalSaveQueue.current;
    if (!prompt || prompt.id !== id || !Array.isArray(ids)) return reply([]);
    const hero = connectedPlayers.get(socket.id)?.characterId;
    const players=Array.from(connectedPlayers.values());
    const allowed = prompt.targets.filter(t =>
      (!absentOnly || (isSocketGm(socket.id) && !saveController(campaignState.characters.find(h=>h.id===t.characterId),players))) &&
      ids.includes(t.tokenId) && t.status === 'pending' &&
      !pendingSaveClaims.has(id + '/' + t.tokenId) && (isSocketGm(socket.id) || (hero && t.characterId === hero)));
    for (const target of allowed){
      const key=id+'/'+target.tokenId;
      pendingSaveClaims.set(key,socket.id);
      setTimeout(()=>{
        if(pendingSaveClaims.get(key)===socket.id && tacticalSaveQueue.current?.id===id &&
          tacticalSaveQueue.current.targets.includes(target))pendingSaveClaims.delete(key);
      },12000).unref();
    }
    reply(allowed.map(t => t.tokenId));
  });
  function applySaveResults(p:TacticalSavePrompt,results:TacticalSavePrompt['targets']){
    const passed=results.filter(t=>t.applied && t.status==='passed');
    if(p.removeConditionOnPassId && passed.length){
      campaignState=syncCampaignDerivedCharacterStats(clearSavedCondition(campaignState,p.removeConditionOnPassId,passed,p.mapId),campaignState);
    }
    for(const t of results){
      if(!t.applied || t.status==='pending')continue;
      const applyConditionId=t.status==='failed'?p.applyConditionId:undefined;
      if(!applyConditionId && !t.damageToApply)continue;
      const impact='save:'+p.id+':'+t.tokenId;
      if(appliedDuelImpacts.has(impact))continue;
      applyCombatDamage({mapId:p.mapId,targetTokenId:t.tokenId,amount:t.damageToApply,damageType:p.damageType,
        sourceTokenId:p.casterTokenId,sourceCharacterId:p.casterCharacterId,applyConditionId,
        conditionDurationRounds:p.conditionDurationRounds,eventId:p.id,duelImpactId:impact,killerName:p.casterName});
      if(t.damageToApply && appliedDuelImpacts.has(impact))io.emit('vfx:slash',{tokenId:t.tokenId,kind:'hit'});
    }
    campaignState=trackSaveConditions(campaignState,p,results);
  }

  socket.on('save-prompt:update', (prompt: TacticalSavePrompt | null, change?: SavePromptChange, die?:RollLogEntry, confirmed?:(resolved:boolean)=>void) => {
    const active=tacticalSaveQueue.current;
    const previousId = active?.id;
    if (!prompt && change?.previousId !== previousId) return;
    let receipt:RollLogEntry|undefined;
    if(prompt && active?.id===prompt.id && usesSaveVerdict(active)){
      const player=connectedPlayers.get(socket.id);
      if(!player||player.inLobby)return;
      const changed:TacticalSavePrompt['targets']=[];
      for(const target of active.targets){
        if(!change?.changedTargets?.includes(target.tokenId))continue;
        const incoming=prompt.targets.find(t=>t.tokenId===target.tokenId);
        const claim=pendingSaveClaims.get(active.id+'/'+target.tokenId);
        if(!incoming || (claim && claim!==socket.id) ||
          (!isSocketGm(socket.id)&&(!player.characterId||player.characterId!==target.characterId)) ||
          !tacticalSaveQueue.acceptsImpact(campaignState,active.id,target.tokenId,active.mapId))continue;
        const hero=campaignState.characters.find(h=>h.id===target.characterId);
        const settled=settleSaveTarget(active,target,incoming,claim===socket.id,waitsForInspiration(false,hero));
        if(!settled)continue;
        const token=impactMap(campaignState,target.tokenId,active.mapId)?.tokens.find(t=>t.id===target.tokenId);
        if(token?.isBoss)Object.assign(settled,legendarySaveSnapshot(campaignState,token,active.damageType));
        changed.push(settled);
        if(die && target.status==='pending' && die.d20Natural===settled.d20 && die.total===settled.total){
          receipt={...die,rollerCharacterId:target.characterId,id:'save-die-'+active.id+'-'+target.tokenId+'-'+(target.inspirationHistory?.length??0),
            timestamp:new Date().toLocaleTimeString('pt-BR'),rollerPlayerId:player.playerId,
            difficulty:active.dc,checkPassed:settled.status==='passed',saveDecision:settled.applied?undefined:
              {promptId:active.id,tokenId:target.tokenId}};
        }
      }
      if(!changed.length)return void socket.emit('save-prompt:updated',active);
      applySaveResults(active,changed);
      prompt={...active,targets:changed};
      change={changedTargets:changed.map(t=>t.tokenId)};
    }else if(prompt && usesSaveVerdict(prompt)){
      // Creatures roll on cast. They share the same commit as the initial prompt.
      if(tacticalSaveQueue.knows(prompt.id))return void socket.emit('save-prompt:updated',active);
      const cast=prompt;
      const targets=cast.targets.filter(t=>originalTarget(campaignState,cast,t));
      if(!targets.length)return void socket.emit('save-prompt:updated',active);
      prompt={...cast,targets};
      applySaveResults(prompt,targets.filter(t=>t.type!=='character'));
    }
    // A damage check belongs to the cast that took the hit. Commit its
    // verdict and focus change in a single server turn, before publishing.
    if(active?.kind==='concentration' && active.focusCheck && (!prompt || prompt.id===active.id)){
      const target=active.targets[0];
      const reject=()=>socket.emit('save-prompt:updated',active);
      if(!prompt){
        if(!target?.applied)return void reject();
      }else{
        const roll=prompt.targets.find(t=>t.tokenId===target?.tokenId);
        const hero=campaignState.characters.find(h=>h.id===target?.characterId);
        const owner=connectedPlayers.get(socket.id)?.characterId;
        if(!target || target.applied || !hero || hero.concentratingSpell!==active.focusCheck.spell ||
            (!isSocketGm(socket.id)&&owner!==hero.id) || !roll || roll.status==='pending' ||
            (roll.inspirationHistory?.length??0)!==(target.inspirationHistory?.length??0))return void reject();
        const key=active.id+'/'+target.tokenId;
        const claimed=pendingSaveClaims.get(key);
        const abandoned=target.status==='pending' && roll.status==='failed' && roll.applied && roll.d20===undefined;
        if(claimed!==socket.id && (claimed || !abandoned && target.status!=='failed'))return void reject();
        const result=target.status==='failed'?{...target,applied:true}:
          {...target,d20:roll.d20,bonus:roll.bonus,extraDice:roll.extraDice,total:roll.total,status:roll.status,applied:roll.applied};
        prompt={...active,targets:[result]};
        change={changedTargets:[target.tokenId]};
        if(result.applied){
          const failed=result.status==='failed';
          for(const effect of focusEffects(campaignState,hero,failed?'broken':'held',active.id,failed?undefined:target.tokenId)){
            io.emit('vfx:scene',effect);
          }
          if(failed){
            const names=[...new Set(focusChanges(campaignState,hero,null).filter(row=>!row.kept).map(row=>row.name))];
            const entry:CombatLogEntry={
              id:'focus-loss-'+active.id,timestamp:new Date().toISOString(),eventId:active.parentEventId,
              eventTargetId:active.parentEventId?target.tokenId:undefined,category:'condition',
              actorName:hero.name,actorKind:'hero',actorColor:hero.playerColor||hero.tokenColor,
              summary:(abandoned?'abandonou o teste de concentração em ':'perdeu a concentração em ')+
                active.focusCheck.spell+(names.length?' — efeito removido de '+names.join(', '):'')
            };
            const next=syncCampaignDerivedCharacterStats(changeFocus(campaignState,hero.id,null),campaignState);
            campaignState={...next,combatLog:[...(next.combatLog||[]).slice(-119),entry]};
          }
        }
      }
    }else if(prompt?.kind==='concentration' && prompt.focusCheck){
      return void socket.emit('save-prompt:updated',active);
    }
    for (const key of pendingSaveClaims.keys()) {
      if (!prompt && previousId && key.startsWith(previousId + '/')) pendingSaveClaims.delete(key);
    }
    if (prompt) for (const t of prompt.targets) if (t.status !== 'pending' && pendingSaveClaims.get(prompt.id + '/' + t.tokenId) === socket.id) pendingSaveClaims.delete(prompt.id + '/' + t.tokenId);
    publishSave(tacticalSaveQueue.update(prompt, change, showSaveStrike, recordSaveResults));
    if(receipt){
      publishRoll(receipt,undefined,campaignState.id);
      if(typeof confirmed==='function')confirmed(!!receipt.checkPassed);
    }
  });

  // RP Chat & Private Whispers (/w) — supports text, images, or both
  socket.on('chat:send', (msg:ChatMessageEntry, campaignId:string, ack:(error:string|null)=>void) => {
    if(typeof ack!=='function')return;
    const member=connectedPlayers.get(socket.id);
    if(!member||member.inLobby||campaignId!==campaignState.id)return ack('A mesa mudou. Confira o destinatário.');
    if(campaignState.chatLog?.some(m=>m.id===msg?.id&&m.senderPlayerId===member.playerId))return ack(null);
    const gm=isSocketGm(socket.id);
    const text=typeof msg?.text==='string'?msg.text.trim():'';
    const imageUrl=typeof msg?.imageUrl==='string'?msg.imageUrl.trim():undefined;
    if(!msg?.id||(!text&&!imageUrl))return ack('Escreva uma mensagem ou anexe uma imagem.');
    const destinations=audience([...connectedPlayers.values()],campaignState.characters,member.playerId,gm,campaignState.gmName);
    const recipient=msg.isWhisper?destinations.find(d=>msg.recipientPlayerId?
      d.playerId===msg.recipientPlayerId:d.key==='gm'&&msg.recipientName==='Mestre'):undefined;
    if(msg.isWhisper&&!recipient)return ack('Destinatário indisponível. Confira a lista.');
    const entry:ChatMessageEntry={
      id:msg.id, timestamp:new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),
      senderName:gm?msg.senderName:member.characterName||member.playerName,
      senderRole:gm?'gm':'player',senderColor:msg.senderColor,senderPlayerId:member.playerId,
      speakerTokenId:gm?msg.speakerTokenId:undefined,characterName:member.characterName,
      recipientName:recipient?.name,recipientPlayerId:recipient?.playerId,
      isWhisper:!!recipient,text,imageUrl,
    };
    if(!entry.isWhisper&&entry.text)recording.event('chat',p=>p.options.chat?
      {actor:p.id(member.playerId),role:entry.senderRole,text:p.publicText(entry.text)}:undefined);
    campaignState={...campaignState,chatLog:[...(campaignState.chatLog||[]),entry].slice(-150)};
    schedulePersistState(400);
    for(const [sid,peer] of io.sockets.sockets){
      if(visibleMessage(entry,connectedPlayers.get(sid)?.playerId,isSocketGm(sid)))peer.emit('chat:new',entry);
    }
    ack(null);
  });

  // Magic Card Reward Animation (GM only)
  socket.on('reward:grant', (reward: CardRewardNotification) => {
    if (!isSocketGm(socket.id) || !reward) return;
    io.emit('reward:received', reward);
  });

  // Character Theme Music
  socket.on('music:listen',()=>{
    const listener=connectedPlayers.get(socket.id);
    if(listener&&!listener.inLobby)socket.emit('music:resume',roomMusic.read(),true);
  });

  socket.on(
    'music:play-character-theme',
    (payload: { characterName: string; characterColor: string; title: string; url: string; transitionMs?: number }) => {
      if (!payload || !isSocketGm(socket.id)) return;
      const scoreId=crypto.randomUUID();
      roomMusic.start(scoreId,{presetKey:'custom',name:'Tema: '+payload.characterName,customUrl:payload.url});
      io.emit('music:theme-playing',{...payload,scoreId});
    }
  );

  socket.on('handout:show',(letter:HandoutPayload,campaignId:string,ack?:(message:string)=>void)=>{
    if(typeof ack!=='function')return;
    const sender=connectedPlayers.get(socket.id);
    if(!gmRoomOpen||!sender||sender.inLobby||sender.role!=='gm'||!isSocketGm(socket.id)||campaignId!==campaignState.id)
      return ack('Abra a sala como mestre antes de enviar uma pista.');
    try{
      clueDesk.send(campaignState,letter,[...connectedPlayers.values()]);
      recording.event('clue',()=>({sent:true}));
      refreshLetters();
      ack('');
    }catch(error){ack((error as Error).message);}
  });
  socket.on('handout:mark',(id:string,action:'opened'|'closed')=>{
    const member=connectedPlayers.get(socket.id);
    if(!member||!['opened','closed'].includes(action))return;
    if(clueDesk.mark(member,id,action)){
      if(action==='closed')for(const [sid,m] of connectedPlayers)if(m.playerId===member.playerId)syncLetters(sid);
      sendReceipts();
    }
  });

  function roomHeroId(){
    const member=connectedPlayers.get(socket.id);
    if(!member||member.inLobby)throw Error('Entre na sala.');
    if(isSocketGm(socket.id))return undefined;
    const hero=campaignState.characters.find(h=>h.id===member.characterId&&h.ownerPlayerId===member.playerId);
    if(!hero)throw Error('Escolha um herói.');
    return hero.id;
  }
  socket.on('shove:roll',(q:ShoveCommand,reply:(message:string)=>void)=>{
    if(!q||typeof reply!=='function')return;
    try{
      const owner=roomHeroId();
      if(liveDuel||liveCounterspell&&!liveCounterspell.resolved)throw Error('Termine o confronto atual.');
      const {state,entry,moved,shoveAngle}=resolveShove(campaignState,q,owner,connectedPlayers.get(socket.id)!.playerId,crypto.randomUUID());
      campaignState=state;
      recording.event('shove',p=>({actor:p.id(q.actorId),target:p.id(q.targetId),moved}));
      if(moved)recentMoveAuthority.delete(q.targetId);
      broadcastCampaignUpdated();
      schedulePersistState(100);
      for(const [sid,client] of io.sockets.sockets){
        if(entry.isSecret&&!isSocketGm(sid)&&sid!==socket.id)continue;
        client.emit('roll:new',entry);
        client.emit('vfx:slash',{tokenId:q.targetId,kind:moved?'hit':'block',shoveAngle});
      }
      reply('');
    }catch(e){reply((e as Error).message);}
  });

  socket.on('aid:give',(q:AidRequest,reply:(reason:string)=>void)=>{
    if(!q||typeof reply!=='function')return;
    try{
      campaignState=giveAid(campaignState,q,roomHeroId(),crypto.randomUUID());
      recording.event('aid',p=>({actor:p.id(q.helperId),target:p.id(q.allyId)}));
      broadcastCampaignUpdated();
      schedulePersistState(100);
      reply('');
    }catch(e){reply((e as Error).message);}
  });
  socket.on('stealth:roll',(q:HideCommand,reply:(message:string)=>void)=>{
    if(!q||typeof reply!=='function')return;
    try{
      const owner=roomHeroId();
      const {state,entry}=resolveHide(campaignState,q,owner,connectedPlayers.get(socket.id)!.playerId,crypto.randomUUID());
      campaignState=state;
      broadcastCampaignUpdated();
      schedulePersistState(100);
      for(const [sid,s] of io.sockets.sockets){
        if(!entry.isSecret||isSocketGm(sid))s.emit('roll:new',entry);
      }
      reply('');
    }catch(e){reply((e as Error).message);}
  });

  socket.on('light:choose',(q:LightChoice,reply:(reason:string)=>void)=>{
    if(!q||typeof reply!=='function')return;
    try{
      const next=changeCarriedLight(campaignState,q,roomHeroId());
      if(next!==campaignState){
        recording.event('light',p=>({map:p.id(q.mapId),actor:p.id(q.tokenId),source:p.id(q.source)}));
        campaignState=next;
        broadcastCampaignUpdated();
        schedulePersistState(100);
      }
      reply('');
    }catch(e){reply((e as Error).message);}
  });
  socket.on('passage:triggered',(q:Crossing)=>{
    try{
      const {source,entry,target,exit,token}=passageInfo(campaignState,q,roomHeroId());
      for(const [sid,s] of io.sockets.sockets)if(isSocketGm(sid)&&sid!==socket.id)
        s.emit('passage:triggered',{id:crypto.randomUUID(),sourceMapId:source.id,markerId:entry.id,
          markerTitle:entry.title,markerDescription:entry.description,revealed:entry.revealed,
          tokenId:token.id,tokenName:token.name,targetMapId:target?.id,targetMapName:target?.name,
          targetMarkerId:exit?.id,targetMarkerTitle:exit?.title});
    }catch{return;}
  });
  socket.on('passage:cross',(q:Crossing,reply:(error:string)=>void)=>{
    if(!q||typeof reply!=='function')return;
    try{
      if(liveDuel||tacticalSaveQueue.current)throw Error('Conclua o ataque ou a salvaguarda antes de atravessar.');
      if(!q.tokenId)throw Error('Escolha uma miniatura para atravessar.');
      const traveler=roomHeroId();
      checkTravel([{source:q.sourceMapId,tokenId:q.tokenId,heroId:traveler}]);
      campaignState=crossPassage(campaignState,q,traveler);
      recording.event('passage',p=>({map:p.id(q.sourceMapId),actor:p.id(q.tokenId)}));
      broadcastCampaignUpdated();
      void persistState().catch(console.error);
      reply('');
    }catch(e){reply((e as Error).message);}
  });

  socket.on(
    'camera:focus',
    (payload: { id: string; mapId: string; x: number; y: number; label?: string }) => {
      io.emit('camera:focus', payload);
    }
  );

  socket.on(
    'sound:trigger',
    (payload: {
      action: 'ambient' | 'sfx' | 'stop-ambient';
      transitionMs?: number;
      presetKey: string;
      name: string;
      customUrl?: string;
    }) => {
      if (!payload || !['sfx','ambient','stop-ambient'].includes(payload.action)) return;
      if (payload.action !== 'sfx' && !isSocketGm(socket.id)) return;
      if(payload.action==='ambient'){
        const scoreId=crypto.randomUUID();
        roomMusic.start(scoreId,payload);
        io.emit('sound:play',{...payload,scoreId});
      }else{
        if(payload.action==='stop-ambient')roomMusic.clear();
        io.emit('sound:play', payload);
      }
    }
  );

  socket.on('map:route',(mapId:string,points:unknown,ack:(count:number)=>void)=>{
    if(typeof ack!=='function')return;
    const map=campaignState.maps.find(m=>m.id===mapId);
    if(!isSocketGm(socket.id)||!map||map.id!==campaignState.activeMapId||!validRoute(map,points))return ack(-1);
    const fog=map.fogEnabled?new Set(map.revealedCells):null;
    if(!routeVisible(points,fog,null))return ack(-1);
    const route=points.map(({x,y})=>({x,y}));
    const message={...route[route.length-1],route,mapId,color:'#fcd28e',signal:'route',sender:campaignState.gmName||'Mestre'};
    const delivered=new Set<string>();
    socket.emit('map:ping',message);
    for(const [sid,user] of connectedPlayers){
      if(sid===socket.id||user.inLobby||user.role!=='player'||isSocketGm(sid))continue;
      if(resolveViewedMapId(campaignState,'player',user.characterId)!==mapId)continue;
      const lit=map.darknessEnabled?computeDarknessLitCells(map,campaignState.settings.gridSquareMeters||1.5,campaignState,'player',user.characterId):null;
      if(!routeVisible(route,fog,lit))continue;
      io.to(sid).emit('map:ping',message);
      delivered.add(user.playerId);
    }
    ack(delivered.size);
  });

  socket.on('map:ping', (payload: { mapId:string; x:number; y:number; color:string; signal?:string }) => {
    const player=connectedPlayers.get(socket.id);
    const map=campaignState.maps.find(m=>m.id===payload?.mapId);
    if(!player || !map || !Number.isInteger(payload.x) || !Number.isInteger(payload.y) ||
      payload.x<0 || payload.y<0 || payload.x>=map.gridWidth || payload.y>=map.gridHeight) return;
    const {x,y,mapId,signal}=payload;
    if(signal!==undefined&&!['danger','inspect','rally','route'].includes(signal))return;
    const color=typeof payload.color==='string'&&/^#[a-f0-9]{6}$/i.test(payload.color)?payload.color:'#d4ad5c';
    const hero=campaignState.characters.find(c=>c.id===player.characterId && c.ownerPlayerId===player.playerId);
    const sender=isSocketGm(socket.id)?campaignState.gmName||'Mestre':hero?.name||player.playerName;
    const role=isSocketGm(socket.id)?'gm':'player';
    if(player.inLobby||resolveViewedMapId(campaignState,role,player.characterId)!==mapId)return;
    const recipients=new Map<string,string>();
    const id=crypto.randomUUID();
    for(const [sid,user] of connectedPlayers){
      const gm=isSocketGm(sid);
      if(user.inLobby||resolveViewedMapId(campaignState,gm?'gm':'player',user.characterId)!==mapId)continue;
      const mine=sid===socket.id||user.playerId===player.playerId;
      if(signal&&!mine)recipients.set(sid,user.playerId);
      io.to(sid).emit('map:ping',{id,mapId,x,y,color,signal,sender,canConfirm:!!signal&&!mine});
    }
    if(signal)signalReceipts.issue(id,socket.id,mapId,recipients);
  });

  socket.on('map:confirm',(id:string)=>{
    const user=connectedPlayers.get(socket.id);
    if(!user||user.inLobby||typeof id!=='string')return;
    const gm=isSocketGm(socket.id);
    const mapId=resolveViewedMapId(campaignState,gm?'gm':'player',user.characterId);
    const hero=campaignState.characters.find(c=>c.id===user.characterId&&c.ownerPlayerId===user.playerId);
    const name=gm?campaignState.gmName||'Mestre':hero?.name||user.playerName;
    const result=signalReceipts.confirm(id,socket.id,user.playerId,mapId,name);
    if(!result)return;
    socket.emit('map:confirmed',id);
    if(result.first)io.to(result.owner).emit('map:receipt',{id,names:result.names});
  });

  // Live ephemeral token speech bubbles & quick reactions (zero disk overhead)
  socket.on('token:speech', (payload: TokenSpeechEvent,ack?:(ok:boolean)=>void) => {
    const actor=connectedPlayers.get(socket.id);
    const map=campaignState.maps.find(m=>m.id===payload?.mapId);
    const token=map?.tokens.find(t=>t.id===payload?.tokenId);
    if(typeof ack==='function'&&(!actor||!token||!map||token.isHidden||!isSocketGm(socket.id)||campaignState.activeMapId!==map.id)){
      ack(false);return;
    }
    if(!actor||!token||!map)return;
    const hero=token.type==='character'?campaignState.characters.find(c=>c.id===token.referenceId):undefined;
    if(!isSocketGm(socket.id)&&hero?.ownerPlayerId!==actor.playerId)return;
    const text=typeof payload.text==='string'?payload.text.trim().slice(0,140):undefined;
    const reaction=payload.reaction&&reactions.includes(payload.reaction)?payload.reaction:undefined;
    if(!text&&!reaction)return;
    const line:TokenSpeechEvent={id:crypto.randomUUID(),mapId:map.id,tokenId:token.id,createdAt:Date.now(),
      speakerName:hero?.name||token.name,color:hero?.playerColor||token.color||'#dfbd86',
      text,reaction:text?undefined:reaction};
    const masked=isTokenNameHiddenFromPlayers(token,campaignState);
    for(const [id,viewer] of connectedPlayers){
      const gm=isSocketGm(id);
      if(viewer.inLobby||resolveViewedMapId(campaignState,gm?'gm':'player',viewer.characterId)!==map.id)continue;
      if(token.isHidden&&!gm&&!campaignState.characters.some(h=>h.ownerPlayerId===viewer.playerId&&
        (token.visibleToCharacterIds||[]).includes(h.id)))continue;
      io.sockets.sockets.get(id)?.emit('token:speech',!gm&&masked?{...line,speakerName:'???'}:line);
    }
    if(typeof ack==='function')ack(true);
  });

  // Live ephemeral tactical map drawings ("Tinta Mágica", auto-fades after ~8s)
  socket.on('map:draw', (stroke: unknown) => {
    io.emit('map:draw', stroke);
  });

  socket.on('map:draw-clear', (payload: { mapId: string }) => {
    io.emit('map:draw-clear', payload);
  });

  socket.on('vfx:scene', (effect) => {
    const point = (p: { x?: number; y?: number } | null) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
    if (!effect || !['area', 'surface', 'held', 'broken'].includes(effect.kind) ||
        typeof effect.id !== 'string' || typeof effect.color !== 'string' || !point(effect.origin) ||
        !Array.isArray(effect.targets) || !effect.targets.every(point) ||
        !campaignState.maps.some(m => m.id === effect.mapId)) return;
    if (effect.kind === 'area' && (!['sphere', 'cone', 'cube', 'line'].includes(effect.shape) ||
        !Number.isFinite(effect.angle) || !Number.isFinite(effect.radius) || effect.radius <= 0)) return;
    if (effect.kind === 'surface') {
      const map = campaignState.maps.find(m=>m.id===effect.mapId);
      if (!map || !validWave(effect.element, effect.cells, map.gridWidth, map.gridHeight)) return;
      socket.broadcast.emit('vfx:scene', { kind:'surface', id:effect.id, mapId:map.id,
        origin:{x:0,y:0}, color:'', element:effect.element, cells:effect.cells, targets:[] });
      return;
    }
    socket.broadcast.emit('vfx:scene', effect);
  });

  socket.on('vfx:projectile', (payload: unknown) => {
    if (!payload) return;
    io.emit('vfx:projectile', payload);
  });

  socket.on('disconnect', () => {
    for (const [id,cast] of paidSpellEffects) if (cast.owner === socket.id) {
      for (const sid of gmHostSocketIds) io.to(sid).emit('spell:ready',id);
    }
    if (duelClaimed === socket.id) clearRollClaim();
    if (counterspellClaimed === socket.id) counterspellClaimed = false;

    for (const [key, owner] of pendingSaveClaims) if (owner === socket.id) pendingSaveClaims.delete(key);
    const leaving = connectedPlayers.get(socket.id);
    const wasGmHost = gmHostSocketIds.delete(socket.id);
    connectedPlayers.delete(socket.id);
    recording.sync();
    knownLetters.delete(socket.id);
    sendReceipts();
    if (leaving?.playerId && activePointers.has(leaving.playerId)) {
      activePointers.delete(leaving.playerId);
      io.emit('pointer:remove', leaving.playerId);
    }
    io.emit('presence:list', Array.from(connectedPlayers.values()));
    io.emit('presence:count', io.engine.clientsCount);

    if (wasGmHost && gmRoomOpen && !gmHostSocketIds.size) {
      // The host can reconnect during this grace period without losing an active roll.
      if (gmDisconnectTimer) clearTimeout(gmDisconnectTimer);
      gmDisconnectTimer = setTimeout(() => {
        gmDisconnectTimer = null;
        closeRoom('O Mestre desconectou — a sala foi encerrada automaticamente.');
      }, 20000);
    }
  });
});

process.on('unhandledRejection', (reason) => {
  console.error('[SERVER] Unhandled rejection:', reason);
});

server.on('error', (err: NodeJS.ErrnoException) => {
  console.error('[SERVER] Erro fatal no servidor HTTP:', err.code || err.message);
  if (err.code === 'EADDRINUSE') {
    console.error(`[SERVER] Porta ${PORT} já está em uso.`);
  }
  process.exit(err.code==='EADDRINUSE'?3:1);
});

ensureDataLoaded().then(() => {
  startUdpBeaconResponder();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[SERVER] Crônicas d20 rodando em http://localhost:${PORT}`);
  });
}).catch(error=>{
  console.error('[SERVER] Falha ao carregar os dados da mesa:',error);
  process.exit(2);
});
