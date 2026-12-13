import {rangedAttack} from './attackRange';
import {heroCostume} from './strikeHero';
import {sharedFoe} from './strikeFoe';
import {strikeSetting} from './strikeSetting';
import {sceneStyle,type StrikeScene} from './strikeScenes';
import {detectProjectileKind,resolveMapAttackVfx} from '../utils/projectileKind';
import type { TacticalMap, CombatDuelState, MapProjectileVfx, PixelStrikeCue, Character, ClassDef, Compendium, ItemDef, WeaponClassification } from './types';
import { resolveFormulaVariablesToRaw, resolveItemEquipSlot, type ComputedCharacterStats } from './rulesEngine';

export const inventoryCategories = {
  Arma: 'Armas', Armadura: 'Armaduras', Escudo: 'Escudos', Acessório: 'Acessórios',
  Consumível: 'Consumíveis', Equipamento: 'Equipamentos', Carta: 'Cartas',
};
export type InventoryCategory = keyof typeof inventoryCategories;
export const initialFamilies = ['Adagas', 'Espadas', 'Machados', 'Martelos', 'Maças', 'Lanças', 'Cajados', 'Arcos', 'Bestas'];
export const weaponGroups = ['Simples', 'Marcial'];
export const weaponProperties = ['Leve', 'Acuidade', 'Pesada', 'Duas mãos', 'Versátil', 'Arremesso', 'Alcance', 'Munição', 'Recarga'];
const starterWeapons: Record<string, WeaponClassification> = {
  'item-espada-longa': { group: 'Marcial', family: 'Espadas', properties: ['Versátil'] },
  'item-machado-guerra': { group: 'Marcial', family: 'Machados', properties: ['Pesada', 'Duas mãos'] },
  'item-arco-longo': { group: 'Marcial', family: 'Arcos', properties: ['Pesada', 'Duas mãos', 'Munição'] },
  'item-adaga-sombria': { group: 'Simples', family: 'Adagas', properties: ['Leve', 'Acuidade', 'Arremesso'] },
  'item-cajado-arcano': { group: 'Simples', family: 'Cajados', properties: ['Versátil'] },
  'dnd-item-espada-longa': { group:'Marcial', family:'Espadas', properties:['Versátil'] },
  'dnd-item-espada-grande': { group:'Marcial', family:'Espadas', properties:['Pesada','Duas mãos'] },
  'dnd-item-machado-batalha': { group:'Marcial', family:'Machados', properties:['Versátil'] },
  'dnd-item-machado-grande': { group:'Marcial', family:'Machados', properties:['Pesada','Duas mãos'] },
  'dnd-item-martelo-guerra': { group:'Marcial', family:'Martelos', properties:['Versátil'] },
  'dnd-item-rapieira': { group:'Marcial', family:'Espadas', properties:['Acuidade'] },
  'dnd-item-adaga': { group:'Simples', family:'Adagas', properties:['Acuidade','Leve','Arremesso'] },
  'dnd-item-maca': { group:'Simples', family:'Maças', properties:[] },
  'dnd-item-alabarda': { group:'Marcial', family:'Lanças', properties:['Pesada','Duas mãos','Alcance'] },
  'dnd-item-arco-curto': { group:'Simples', family:'Arcos', properties:['Munição','Duas mãos'] },
  'dnd-item-arco-longo': { group:'Marcial', family:'Arcos', properties:['Munição','Pesada','Duas mãos'] },
  'dnd-item-besta-pesada': { group:'Marcial', family:'Bestas', properties:['Munição','Recarga','Pesada','Duas mãos'] },
  'dnd-item-lingua-flamejante': { group:'Marcial', family:'Espadas', properties:['Versátil'] },
};
export function weaponClass(item: ItemDef) { return item.weapon ?? starterWeapons[item.id]; }
export function isMagical(item: ItemDef) {
  return item.magical ?? (item.type === 'Item Mágico' || ['item-adaga-sombria','dnd-item-lingua-flamejante','dnd-item-bolsa-conservacao','item-elmo-aco','item-manto-elfico','item-botas-aladas'].includes(item.id));
}
export function inventoryCategory(item: ItemDef): InventoryCategory {
  if (item.type !== 'Item Mágico') return item.type;
  if (item.attackFormula) return 'Arma';
  const slot = resolveItemEquipSlot(item);
  if (slot === 'ring' || slot === 'amulet') return 'Acessório';
  if (slot === 'armor') return 'Armadura';
  return 'Equipamento';
}
export function families(compendium: Compendium) {
  return [...new Set([...initialFamilies, ...(compendium.weaponFamilies ?? [])])];
}

const legacyTraining: Record<string, string[]> = {
  'Rapieiras': ['arma:Rapieira'], 'Bestas de Mão': ['arma:Besta de Mão'],
  'Espadas Curtas': ['arma:Espada Curta'], 'Dardos': ['arma:Dardo'], 'Fundas': ['arma:Funda'],
  'Bestas Leves': ['arma:Besta Leve'], 'Cimitarras': ['arma:Cimitarra'],
  'Armas Simples e Marciais': ['grupo:Simples', 'grupo:Marcial'],
  'Todas as Armas e Armaduras': ['grupo:Simples', 'grupo:Marcial'],
  'Armas Simples': ['grupo:Simples'], 'Armas Marciais': ['grupo:Marcial'],
  'Adagas, Cajados': ['família:Adagas', 'família:Cajados'],
  'Adagas': ['família:Adagas'], 'Cajados': ['família:Cajados'], 'Bordões': ['família:Cajados'],
  'Armas Leves e de Acuidade': ['propriedade:Leve', 'propriedade:Acuidade'],
};
export function classTraining(cls?: ClassDef) {
  if (cls?.weaponTraining) return cls.weaponTraining;
  const known = cls?.proficiencies?.flatMap(line => legacyTraining[line] ?? []) ?? [];
  return known.length ? known : undefined;
}
export function needsTrainingReview(cls: ClassDef) {
  return !cls.weaponTraining && (!classTraining(cls) || Boolean(cls?.proficiencies.some(line =>
    !legacyTraining[line] && !/^(Armaduras?\b|Todas as Armaduras$|Sem Armaduras$|Escudos$|Instrumentos\b|Ferramentas\b)/i.test(line))));
}
export function weaponAccess(hero: Character, itemId: string | undefined, compendium: Compendium) {
  if (!itemId) return { blocked: undefined, untrained: false };
  const item = compendium.items.find(i => i.id === itemId);
  const blocked = !item || !hero.inventory.some(i => i.itemId === itemId && i.equipped)
    ? `Equipe ${item?.name ?? 'a arma vinculada'} para usar` : undefined;
  const w = item && weaponClass(item);
  const cls = compendium.classes.find(c => c.id === hero.classId);
  const training = classTraining(cls);
  // Free-text class restrictions may include individual weapons or house rules.
  // Only enforce a negative match once all the old entries are understood.
  const uncertain = cls && needsTrainingReview(cls);
  const matches = w && ['arma:' + (item?.id === 'dnd-item-rapieira' ? 'Rapieira' : item?.name), `grupo:${w.group}`, `família:${w.family}`, ...(w.properties ?? []).map(p => `propriedade:${p}`)];
  return { blocked, untrained: Boolean(!uncertain && training && w?.group && w.family && matches && !matches.some(k => training.includes(k))) };
}

/** Resolve weapon accuracy once, when the target is confirmed. */
export function weaponAttackFormula(formula: string, stats: ComputedCharacterStats, hero: Character, untrained: boolean) {
  const base = resolveFormulaVariablesToRaw(formula, stats, hero);
  return untrained && /(?:^|[^a-z0-9_])@?prof\b/i.test(formula) && stats.proficiencyBonus ? base + ' - ' + stats.proficiencyBonus : base;
}

export function abilityDamagePreview(ability: { damageFormula?: string; damageType?: string; saveSkillId?: string; halfOnSuccess?: boolean }, stats: ComputedCharacterStats | undefined | null, hero: Character) {
  if (!ability.damageFormula || !ability.damageType || ability.damageType.toLowerCase() === 'cura') return undefined;
  const preview = damagePreview(ability, stats, hero, !ability.saveSkillId && !('aoeShape' in ability && ability.aoeShape));
  if (!ability.saveSkillId) return preview;
  return { label: preview.label + ' · Salvaguarda', formula: preview.formula + (ability.halfOnSuccess === false ? ' · Sucesso evita o dano' : ' · Metade do dano no sucesso') };
}

export function damagePreview(attack: { damageFormula?: string; damageType?: string }, stats: ComputedCharacterStats | null | undefined, hero: Character, includeAttackBonuses = true) {
  const base = resolveFormulaVariablesToRaw(attack.damageFormula ?? '', stats ?? undefined, hero);
  if (!base) return { label: '', formula: '' };
  const formula = [base, ...(includeAttackBonuses && stats?.damageBonusExtra ? [stats.damageBonusExtra] : []), ...(includeAttackBonuses ? stats?.damageDiceBonuses ?? [] : [])].join(' + ');
  const bounds = damageBounds(formula);
  if(!bounds) return {label: formula, formula};
  const {min,max}=bounds;
  return {label: `${min === max ? min : min + '–' + max} ${attack.damageType || ''}`.trim(), formula};
}

export function damageBounds(formula: string) {
  const normalized = formula.replace(/\s/g, '').replace(/\+-|-\+/g,'-').replace(/--|\+\+/g,'+');
  let min = 0, max = 0;
  if (!/^[+-]?(?:\d*d\d+|\d+)(?:[+-](?:\d*d\d+|\d+))*$/i.test(normalized)) return null;
  for (const term of normalized.match(/[+-]?[^+-]+/g) ?? []) {
    const sign = term.startsWith('-') ? -1 : 1;
    const [count, sides] = term.replace(/^[+-]/,'').toLowerCase().split('d');
    const low = Number(count || 1), high = sides ? low * Number(sides) : low;
    min += sign > 0 ? low : -high;
    max += sign > 0 ? high : -low;
  }
  return {min:Math.max(1,min),max:Math.max(1,max)};
}

type Strike = Pick<import('./types').CombatDuelState, 'phase'|'damageTotal'|'damageType'|'hitSuccess'|'damageFormula'|'resolvedDamageFormula'|'isCrit'>;

export function strongHitMaximum(duel: Strike) {
  if(duel.phase!=='damage-result'||!duel.hitSuccess||duel.isCrit||duel.damageType?.trim().toLowerCase()==='cura')return null;
  const bounds=damageBounds(duel.resolvedDamageFormula || duel.damageFormula || '');
  const damage=duel.damageTotal ?? 0;
  return bounds && damage*2>bounds.max && damage<=bounds.max ? bounds.max : null;
}

// Emit only public animation data, never a character name or a private sheet.
function meleeStyle(duel:Partial<CombatDuelState>,item?:ItemDef):PixelStrikeCue['melee']{
  const family=item&&weaponClass(item)?.family;
  // A renamed weapon retains its family. Only use the title as a fallback.
  for(const text of [family,item?.name,duel.actionTitle]){
    if(!text)continue;
    const name=text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    if(/\b(machados?|machadinhas?|machadao|machadoes|axe|greataxe)\b/.test(name))return 'axe';
    if(/\b(martelos?|macas?|marretas?|clavas?|hammer|mace)\b/.test(name))return 'hammer';
    if(/\b(lancas?|alabardas?|tridentes?|picas?|azagaias?|spear)\b/.test(name))return 'thrust';
    if(/\b(adagas?|punhais|punhal|facas?|dagger)\b/.test(name))return 'dagger';
    if(/\b(cajados?|bastao|bastoes|staff)\b/.test(name))return 'staff';
    if(/\b(punhos?|socos?|desarmad[oa]s?|fist)\b/.test(name))return 'fist';
    if(/\b(espadas?|laminas?|rapieiras?|sabre|katana)\b/.test(name))return;
  }
}

function shotStyle(duel:Partial<CombatDuelState>,kind:PixelStrikeCue['kind'],item?:ItemDef):PixelStrikeCue['shot']{
  const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const family=clean(item ? weaponClass(item)?.family||'' : '');
  const title=clean([item?.name,duel.actionTitle].join(' '));
  for(const name of [family,title]){
    if(/\b(bestas?|balestras?|virotes?|crossbow)\b/.test(name))return 'bolt';
    if(/\b(arcos?|flechas?|longbow|shortbow)\b/.test(name))return 'bow';
    if(/\b(pistolas?|mosquetes?|garruchas?|rifles?|revolver|arcabuz|armas? de fogo|espingardas?|canhao)\b/.test(name))return 'shot';
    if(duel.rangedStrike||/arremess|lancamento/.test(title)){
      if(/\b(lancas?|azagaias?|dardos?|javelinas?|tridentes?)\b/.test(name))return 'spear';
      if(/adaga|faca|punhal|shuriken|arremess/.test(name))return 'throw';
    }
  }
  if(kind==='arrow' && !duel.cost?.spell && !/magico|arcano|magia/.test(title))return /\btiro\b/.test(title)?'shot':'bow';
}

// Use only the public silhouette. A cinematic override never changes the map attack.
export function duelProjectile(duel: Partial<CombatDuelState>, items: ItemDef[]): Pick<MapProjectileVfx,'kind'|'impactKind'|'melee'|'shot'> {
  const fx=resolveMapAttackVfx(duel);
  const item=items.find(i=>i.id===duel.weaponItemId);
  if(fx.kind==='slash')return {...fx,melee:meleeStyle(duel,item)};
  if(fx.kind==='arrow')return {...fx,shot:shotStyle(duel,fx.kind,item)};
  if(duel.rangedStrike && (item||duel.isWeaponAttack) && !duel.vfxKind &&
      fx.kind!=='heal' && fx.kind!=='blessing' && duel.cost?.offensive!==false){
    const shot=shotStyle(duel,fx.kind,item);
    if(shot)return {kind:'arrow' as const,shot,impactKind:fx.kind};
  }
  return fx;
}

// Never select a hero from a name, ambiguous token or private position.
function screenOpponent(map:TacticalMap,id:string|undefined,heroes?:Character[],
  monsters?:import('./types').MonsterDef[],characterId?:string):Pick<PixelStrikeCue,'foe'|'defenderLook'|'defenderTrim'>{
  if(!id||map.tokens.filter(t=>t.id===id).length!==1)return {foe:'wraith'};
  const {heroLook,heroTrim}=heroCostume(map,heroes,characterId,id);
  return heroLook?{defenderLook:heroLook,defenderTrim:heroTrim}:{foe:sharedFoe(map,id,monsters)};
}

export function completedStrike(duel: CombatDuelState | null, maps?: TacticalMap[], items?: ItemDef[], monsters?:import('./types').MonsterDef[], heroes?:import('./types').Character[]): PixelStrikeCue | null {
  if (!duel?.damageApplied || !duel.damageTotal ||
      (duel.phase !== 'damage-result' && duel.phase !== 'rolling-damage')) return null;
  const max=strongHitMaximum({...duel,phase:'damage-result'});
  if(!max || duel.strikeScene==='off')return null;
  const kind=duel.vfxKind || detectProjectileKind({title:duel.actionTitle,damageType:duel.damageType,range:duel.range});
  const manual=sceneStyle(duel.strikeScene);
  if(kind==='heal' && !manual)return null;
  const item=items?.find(i=>i.id===duel.weaponItemId);
  const useRanged=duel.rangedStrike??(duel.range?rangedAttack(duel.range,duel.actionTitle):undefined);
  const contact=useRanged!==true && (/corpo a corpo|melee|toque|adjacente/i.test(duel.range||'')||
    (useRanged===false && (duel.isWeaponAttack||item||!duel.cost?.spell)));
  const shot=contact?undefined:shotStyle(duel,kind,item);
  const ranged=!contact && (!!shot || !!useRanged || kind==='arrow' ||
    (!duel.isWeaponAttack && !item && kind!=='slash' && kind!=='blood'));
  const melee=ranged?undefined:meleeStyle(duel,item);
  const map=maps?.find(m=>m.id===duel.cost?.mapId)??maps?.find(m=>m.tokens.some(t=>t.id===duel.defenderTokenId));
  return {id:duel.id,damage:duel.damageTotal,max,...(manual??{kind,ranged,...(shot?{shot}:melee?{melee}:{})}),
    ...(map?{...strikeSetting(map),...heroCostume(map,heroes,duel.attackerCharacterId,duel.attackerTokenId),...screenOpponent(map,duel.defenderTokenId,heroes,monsters,duel.defenderCharacterId)}:{})};
}

// Area and saving-throw powers opt in explicitly. One scene per cast.
export function areaStrike(id:string,scene:StrikeScene|undefined,damage:number|undefined,
  formula:string|undefined,damageType:string|undefined,map?:TacticalMap,heroes?:import('./types').Character[],casterId?:string):PixelStrikeCue|null {
  const style=sceneStyle(scene);
  if(!style||!damage||typeof formula!=='string')return null;
  const max=strongHitMaximum({phase:'damage-result',hitSuccess:true,isCrit:false,damageTotal:damage,
    damageFormula:formula,damageType});
  return max?{id,damage,max,...style,...strikeSetting(map),...heroCostume(map,heroes,casterId)}:null;
}

export function saveStrike(prompt:import('./types').TacticalSavePrompt,state:import('./types').CampaignState){
  if(prompt.kind!=='aoe'||!prompt.strikeScene||!prompt.targets.some(t=>t.applied&&(t.damageToApply??0)>0))return null;
  const map=state.maps.find(m=>m.id===state.activeMapId);
  const cue=areaStrike(prompt.id,prompt.strikeScene,prompt.rolledRawDamage,prompt.damageFormula,prompt.damageType,map,state.characters,prompt.casterCharacterId);
  if(cue&&map&&prompt.targets.length===1)Object.assign(cue,screenOpponent(map,prompt.targets[0].tokenId,state.characters,state.compendium.monsters));
  return cue;
}
