import {
  getConditionVisualTransform,
  getEffectiveTerrainCells,
  getEffectiveWallMeta,
  hasContinuousWallLineOfSight,
} from './rulesEngine';
import type { GmMapMarker, CampaignState, Character, LightEmissionMode, MapToken, TacticalMap } from './types';

export const TOKEN_LIGHT_PRESETS: Array<{
  id: 'none' | 'torch' | 'lantern' | 'darkvision';
  label: string;
  short: string;
  mode: LightEmissionMode;
  radiusMeters: number;
}> = [
  { id: 'none', label: 'Apagada', short: 'Off', mode: 'none', radiusMeters: 0 },
  { id: 'torch', label: 'Tocha (6m • Todos veem)', short: '🔥 6m', mode: 'shared', radiusMeters: 6 },
  { id: 'lantern', label: 'Lanterna (9m • Todos veem)', short: '🏮 9m', mode: 'shared', radiusMeters: 9 },
  {
    id: 'darkvision',
    label: 'Visão no Escuro (18m • Só o dono vê)',
    short: '👁 18m',
    mode: 'personal-darkvision',
    radiusMeters: 18,
  },
];

export interface ResolvedLightOption {
  id: string;
  label: string;
  short: string;
  mode: LightEmissionMode;
  radiusMeters: number;
}

function getItemLightMeta(item: {
  name: string;
  lightMode?: LightEmissionMode;
  lightRadiusMeters?: number;
}): { mode: LightEmissionMode; radiusMeters: number } | null {
  if (item.lightMode && item.lightMode !== 'none' && (item.lightRadiusMeters ?? 0) > 0) {
    return { mode: item.lightMode, radiusMeters: item.lightRadiusMeters! };
  }
  if(item.lightMode==='none')return null;
  const low = item.name.toLowerCase();
  if (low.includes('tocha')) return { mode: 'shared', radiusMeters: 6 };
  if (low.includes('lanterna') || low.includes('lampião') || low.includes('lampiao')) {
    return { mode: 'shared', radiusMeters: 9 };
  }
  return null;
}

function getAbilityLightMeta(ab: {
  name: string;
  lightMode?: LightEmissionMode;
  lightRadiusMeters?: number;
}): { mode: LightEmissionMode; radiusMeters: number } | null {
  if (ab.lightMode && ab.lightMode !== 'none' && (ab.lightRadiusMeters ?? 0) > 0) {
    return { mode: ab.lightMode, radiusMeters: ab.lightRadiusMeters! };
  }
  if(ab.lightMode==='none')return null;
  const low = ab.name.toLowerCase();
  if (low.includes('visão no escuro') || low.includes('visao no escuro') || low.includes('darkvision')) {
    return { mode: 'personal-darkvision', radiusMeters: 18 };
  }
  return null;
}

export function getCharacterAvailableLightOptions(
  char: Character,
  campaign: CampaignState
): { toggleOptions: ResolvedLightOption[]; passiveDarkvisionMeters: number } {
  const toggleOptions: ResolvedLightOption[] = [];
  const seen = new Set<string>();
  let passiveDarkvisionMeters = 0;

  for (const inv of char.inventory || []) {
    if (inv.quantity <= 0) continue;
    const def = campaign.compendium.items.find((i) => i.id === inv.itemId);
    if (!def) continue;
    const meta = getItemLightMeta(def);
    if (!meta) continue;
    const optId = `item:${def.id}`;
    if (seen.has(optId)) continue;
    seen.add(optId);
    toggleOptions.push({
      id: optId,
      label: `${def.name} (${meta.radiusMeters}m • ${meta.mode === 'personal-darkvision' ? 'Só você vê' : 'Todos veem'})`,
      short: `${meta.mode === 'personal-darkvision' ? '👁' : '🔥'} ${def.name.slice(0, 10)} (${meta.radiusMeters}m)`,
      mode: meta.mode,
      radiusMeters: meta.radiusMeters,
    });
  }

  for (const aid of char.knownAbilityIds || []) {
    const ab = campaign.compendium.abilities.find((a) => a.id === aid);
    if (!ab) continue;
    const meta = getAbilityLightMeta(ab);
    if (!meta) continue;
    if (ab.actionType === 'Passiva' && meta.mode === 'personal-darkvision') {
      passiveDarkvisionMeters = Math.max(passiveDarkvisionMeters, meta.radiusMeters);
      continue;
    }
    const optId = `ability:${ab.id}`;
    if (seen.has(optId)) continue;
    seen.add(optId);
    toggleOptions.push({
      id: optId,
      label: `${ab.name} (${meta.radiusMeters}m • ${meta.mode === 'personal-darkvision' ? 'Só você vê' : 'Todos veem'})`,
      short: `${meta.mode === 'personal-darkvision' ? '👁' : '✨'} ${ab.name.slice(0, 10)} (${meta.radiusMeters}m)`,
      mode: meta.mode,
      radiusMeters: meta.radiusMeters,
    });
  }

  for (const cid of char.activeConditionIds || []) {
    const cond = campaign.compendium.conditions.find((c) => c.id === cid);
    if (cond?.lightMode === 'personal-darkvision' && (cond.lightRadiusMeters ?? 0) > 0) {
      passiveDarkvisionMeters = Math.max(passiveDarkvisionMeters, cond.lightRadiusMeters!);
    }
  }

  return { toggleOptions, passiveDarkvisionMeters };
}

export function resolveTokenLightForViewer(
  tok: MapToken,
  campaign: CampaignState,
  viewerRole: 'gm' | 'player',
  viewerCharacterId?: string
): { sharedRadiusM: number; personalRadiusM: number; immediateSenseM: number } {
  const linkedChar =
    tok.type === 'character' && tok.referenceId
      ? campaign.characters.find((c) => c.id === tok.referenceId)
      : undefined;
  const isViewerOwnHero = Boolean(
    viewerCharacterId &&
      ((tok.type === 'character' && tok.referenceId === viewerCharacterId) ||
        tok.controlledByCharacterId === viewerCharacterId)
  );
  const canSeePersonal = viewerRole === 'gm' || isViewerOwnHero;

  let sharedRadiusM = 0;
  let personalRadiusM = 0;

  // 1. Explicit active light toggled on the token
  const src = tok.lightSource || 'none';
  if (src && src !== 'none') {
    let valid = true;
    let mode: LightEmissionMode =
      tok.lightMode ||
      (src === 'darkvision' ? 'personal-darkvision' : 'shared');
    let rad = typeof tok.lightRadiusMeters === 'number' && tok.lightRadiusMeters > 0 ? tok.lightRadiusMeters : 0;

    if (src === 'torch') {
      mode = 'shared';
      rad = rad || 6;
    } else if (src === 'lantern') {
      mode = 'shared';
      rad = rad || 9;
    } else if (src === 'darkvision') {
      mode = 'personal-darkvision';
      rad = rad || 18;
    } else if (src.startsWith('item:')) {
      const itemId = src.slice(5);
      const itemDef = campaign.compendium.items.find((i) => i.id === itemId);
      const stillOwns =
        !linkedChar || (linkedChar.inventory || []).some((inv) => inv.itemId === itemId && inv.quantity > 0);
      const meta=stillOwns&&itemDef?getItemLightMeta(itemDef):null;
      if(!meta)valid=false;
      else {mode=meta.mode;rad=meta.radiusMeters;}
    } else if (src.startsWith('ability:')) {
      const abId = src.slice(8);
      const abDef = campaign.compendium.abilities.find((a) => a.id === abId);
      const stillKnows = !linkedChar || (linkedChar.knownAbilityIds || []).includes(abId);
      const meta=stillKnows&&abDef?getAbilityLightMeta(abDef):null;
      if(!meta)valid=false;
      else {mode=meta.mode;rad=meta.radiusMeters;}
    }

    if (valid && rad > 0) {
      if (mode === 'shared') {
        sharedRadiusM = Math.max(sharedRadiusM, rad);
      } else if (mode === 'personal-darkvision' && canSeePersonal) {
        personalRadiusM = Math.max(personalRadiusM, rad);
      }
    }
  }

  // 2. Active Conditions granting shared light or personal darkvision
  const condIds = new Set<string>([
    ...(tok.activeConditionIds || []),
    ...(linkedChar?.activeConditionIds || []),
  ]);
  for (const cid of condIds) {
    const cond = campaign.compendium.conditions.find((c) => c.id === cid);
    if (!cond?.lightMode || cond.lightMode === 'none' || !(cond.lightRadiusMeters ?? 0)) continue;
    if (cond.lightMode === 'shared') {
      sharedRadiusM = Math.max(sharedRadiusM, cond.lightRadiusMeters!);
    } else if (cond.lightMode === 'personal-darkvision' && canSeePersonal) {
      personalRadiusM = Math.max(personalRadiusM, cond.lightRadiusMeters!);
    }
  }

  // 3. Automatic Passive Personal Darkvision (only for owning player + GM!)
  if (linkedChar && canSeePersonal) {
    const { passiveDarkvisionMeters } = getCharacterAvailableLightOptions(linkedChar, campaign);
    if (passiveDarkvisionMeters > 0) {
      personalRadiusM = Math.max(personalRadiusM, passiveDarkvisionMeters);
    }
  }

  // 4. Tiny immediate personal sense (~1 square around own hero) so players are never 100% blind
  const immediateSenseM = isViewerOwnHero ? Math.max(1.5, campaign.settings.gridSquareMeters || 1.5) : 0;

  return { sharedRadiusM, personalRadiusM, immediateSenseM };
}

export function lightReach(c:CampaignState,map:TacticalMap,t:MapToken,gm:boolean,heroId?:string){
  const raw=resolveTokenLightForViewer(t,c,gm?'gm':'player',heroId);
  const shared=weatherRadius(map,raw.sharedRadiusM);
  const personal=map.weatherEffectsEnabled&&map.weather==='mist'?Math.min(6,raw.personalRadiusM):raw.personalRadiusM;
  return {shared,personal,immediate:raw.immediateSenseM,radius:Math.max(shared,personal,raw.immediateSenseM)};
}

export function getTokenSharedLightRadiusMeters(tok: MapToken, campaign?: CampaignState): number {
  if (campaign) {
    return resolveTokenLightForViewer(tok, campaign, 'gm').sharedRadiusM;
  }
  if (tok.lightMode === 'personal-darkvision' || tok.lightSource === 'darkvision') return 0;
  if (typeof tok.lightRadiusMeters === 'number' && tok.lightRadiusMeters > 0) {
    return tok.lightRadiusMeters;
  }
  if (tok.lightSource === 'torch') return 6;
  if (tok.lightSource === 'lantern') return 9;
  return 0;
}

export function revealFogCellsAroundToken(
  map: TacticalMap,
  tok: MapToken,
  sqMeters: number,
  campaign?: CampaignState
): string[] {
  // Hidden tokens NEVER reveal shared Fog of War for players!
  if (tok.isHidden) return map.revealedCells;
  // Only Shared Light reveals shared Fog of War for the party (Personal Darkvision is private!)
  const radiusM=weatherRadius(map,getTokenSharedLightRadiusMeters(tok,campaign));
  if (!map.fogEnabled || radiusM <= 0) return map.revealedCells;
  const effTerrain = getEffectiveTerrainCells(map);
  const effWallMeta = getEffectiveWallMeta(map);
  const radiusSq = radiusM / Math.max(0.5, sqMeters);
  const hero=tok.type==='character'?campaign?.characters.find(c=>c.id===tok.referenceId):undefined;
  const size=(campaign&&getConditionVisualTransform(hero?.activeConditionIds||tok.activeConditionIds,campaign).size)??tok.size??1;
  const cx=tok.x+size/2;
  const cy=tok.y+size/2;
  const nextSet = new Set(map.revealedCells);
  let changed = false;
  const minX = Math.max(0, Math.floor(cx - radiusSq - 1));
  const maxX = Math.min(map.gridWidth - 1, Math.ceil(cx + radiusSq + 1));
  const minY = Math.max(0, Math.floor(cy - radiusSq - 1));
  const maxY = Math.min(map.gridHeight - 1, Math.ceil(cy + radiusSq + 1));
  for (let gx = minX; gx <= maxX; gx++) {
    for (let gy = minY; gy <= maxY; gy++) {
      const dist = Math.hypot(gx + 0.5 - cx, gy + 0.5 - cy);
      if (dist <= radiusSq + 0.35) {
        if (!hasContinuousWallLineOfSight(effTerrain, effWallMeta, cx, cy, gx + 0.5, gy + 0.5)) continue;
        const key = `${gx},${gy}`;
        if (!nextSet.has(key)) {
          nextSet.add(key);
          changed = true;
        }
      }
    }
  }
  return changed ? Array.from(nextSet) : map.revealedCells;
}

export function computeDarknessLitCells(
  map: TacticalMap,
  sqMeters: number,
  campaign: CampaignState,
  viewerRole: 'gm' | 'player',
  viewerCharacterId?: string,
  sharedOnly=false
): Set<string> {
  const lit = new Set<string>();
  const effTerrain = getEffectiveTerrainCells(map);
  const effWallMeta = getEffectiveWallMeta(map);

  const fogRevealedSet =
    viewerRole !== 'gm' && map.fogEnabled ? new Set(map.revealedCells || []) : null;

  for (const tok of map.tokens) {
    if (tok.isHidden) continue;
    const isOwnTok = Boolean(
      viewerCharacterId &&
        ((tok.type === 'character' && tok.referenceId === viewerCharacterId) ||
          tok.controlledByCharacterId === viewerCharacterId)
    );
    const linkedCh =
      tok.type === 'character' && tok.referenceId
        ? campaign.characters.find((c) => c.id === tok.referenceId)
        : undefined;
    const tokEffSize =
      getConditionVisualTransform(linkedCh?.activeConditionIds || tok.activeConditionIds, campaign)
        .size ??
      tok.size ??
      1;
    if (fogRevealedSet && !isOwnTok) {
      let inFog = false;
      const szInt = Math.max(1, Math.round(tokEffSize));
      for (let dx = 0; dx < szInt && !inFog; dx++) {
        for (let dy = 0; dy < szInt && !inFog; dy++) {
          if (fogRevealedSet.has(`${Math.floor(tok.x) + dx},${Math.floor(tok.y) + dy}`)) {
            inFog = true;
          }
        }
      }
      if (!inFog) continue;
    }
    const reach=lightReach(campaign,map,tok,viewerRole==='gm',viewerCharacterId);
    const radiusM=sharedOnly?reach.shared:reach.radius;
    if (radiusM <= 0) continue;
    const radiusSq = radiusM / Math.max(0.5, sqMeters);
    const cx = tok.x + tokEffSize / 2;
    const cy = tok.y + tokEffSize / 2;
    const minX = Math.max(0, Math.floor(cx - radiusSq - 1));
    const maxX = Math.min(map.gridWidth - 1, Math.ceil(cx + radiusSq + 1));
    const minY = Math.max(0, Math.floor(cy - radiusSq - 1));
    const maxY = Math.min(map.gridHeight - 1, Math.ceil(cy + radiusSq + 1));
    for (let gx = minX; gx <= maxX; gx++) {
      for (let gy = minY; gy <= maxY; gy++) {
        const dist = Math.hypot(gx + 0.5 - cx, gy + 0.5 - cy);
        if (dist <= radiusSq + 0.45) {
          if (hasContinuousWallLineOfSight(effTerrain, effWallMeta, cx, cy, gx + 0.5, gy + 0.5)) {
            lit.add(`${gx},${gy}`);
          }
        }
      }
    }
  }

  for(const m of map.gmMarkers||[]){
    if(m.kind!=='light')continue;
    const radius=lampRadius(map,m,viewerRole,viewerCharacterId,fogRevealedSet);
    if(radius>0)addLampCells(lit,map,m,sqMeters,radius,effTerrain,effWallMeta);
  }
  return lit;
}

export function weatherRadius(map:TacticalMap,meters:number){
  if(!map.weatherEffectsEnabled)return meters;
  return map.weather==='rain'?meters*.5:map.weather==='mist'?Math.min(meters,6):meters;
}

export function lampRadius(map:TacticalMap,m:GmMapMarker,role:'player'|'gm',heroId?:string,
  fog:ReadonlySet<string>|null=map.fogEnabled?new Set(map.revealedCells||[]):null){
  if(m.kind!=='light'||m.lightEnabled===false)return 0;
  if(role==='player'){
    if(!m.revealed&&(!heroId||!m.visibleToCharacterIds?.includes(heroId)))return 0;
    if(fog&&!fog.has(m.x+','+m.y))return 0;
  }
  return weatherRadius(map,m.lightRadiusMeters??6);
}

export function addLampCells(lit:Set<string>,map:TacticalMap,m:GmMapMarker,meters:number,radius:number,
  terrain=getEffectiveTerrainCells(map),walls=getEffectiveWallMeta(map)){
  if(radius<=0)return;
  const reach=radius/Math.max(.5,meters)+.45;
  for(let x=Math.max(0,Math.ceil(m.x-reach));x<=Math.min(map.gridWidth-1,m.x+reach);x++){
    for(let y=Math.max(0,Math.ceil(m.y-reach));y<=Math.min(map.gridHeight-1,m.y+reach);y++){
      if(Math.hypot(x-m.x,y-m.y)<=reach&&hasContinuousWallLineOfSight(terrain,walls,m.x+.5,m.y+.5,x+.5,y+.5))
        lit.add(x+','+y);
    }
  }
}
