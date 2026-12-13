import type {CampaignState,Character,ItemDef,MapToken,UserRole} from './types';
import {damagePreview,damageBounds} from './weaponRules';
import {combatOnMap} from './mapCombat';
import {computeCharacterStats,validDiceFormula,getCombatantBonusActionsRemaining,isTokenIncapacitated,resolveViewedMapId} from './rulesEngine';

export function consumableEffect(itemDef:ItemDef){
  const rawFormula = (itemDef.damageFormula || '').trim();
  const descDiceMatch = (itemDef.description || '').match(/\b(\d+d\d+(?:\s*[+-]\s*\d+)?)\b/i);
  const mode=itemDef.consumption;
  const effectiveFormula=mode==='plain'?'':rawFormula||descDiceMatch?.[1]||'';
  if(mode)return {effectiveFormula,isHpPotion:mode==='hp',isMpPotion:mode==='mp',damagingPotion:mode==='harm'};
  const combinedText = `${itemDef.name} ${itemDef.damageType || ''} ${itemDef.description || ''}`;
  const isMpPotion =
    /mana|[ée]ter|\bpm\b|\bmp\b|energia arcana/i.test(`${itemDef.name} ${itemDef.damageType || ''}`) &&
    !/vida|\bpv\b|\bhp\b/i.test(itemDef.name);
  const isHpPotion =
    !isMpPotion &&
    (itemDef.damageType?.trim() ? /^cura$/i.test(itemDef.damageType.trim()) : /cura|recupera.{0,24}(vida|PV)|restaura.{0,24}(vida|PV)/i.test(combinedText));

  const damagingPotion = !isHpPotion && !isMpPotion && Boolean(itemDef.damageType?.trim()) &&
    /po[çc][ãa]o|elixir/i.test(itemDef.name + ' ' + itemDef.type);
  return {effectiveFormula,isHpPotion,isMpPotion,damagingPotion};
}

export function consumptionLabel(item:ItemDef,unit='PM'){
  const {effectiveFormula,isHpPotion,isMpPotion,damagingPotion}=consumableEffect(item);
  if(!effectiveFormula)return 'Consumir sem rolagem';
  const name=isHpPotion?'Cura':isMpPotion?'Recuperar '+(unit||'PM'):damagingPotion?'Dano próprio':'Rolagem';
  return [name,effectiveFormula,damagingPotion&&item.damageType].filter(Boolean).join(' · ');
}

export function consumptionProblem(item:ItemDef){
  if(!item.consumption||item.consumption==='plain')return;
  const {effectiveFormula}=consumableEffect(item);
  if(!effectiveFormula)return 'Falta a fórmula';
  if(!validDiceFormula(effectiveFormula))return 'Fórmula inválida';
  if(item.consumption==='harm'){
    if(!item.damageType?.trim())return 'Falta o tipo de dano';
    if(/^cura$/i.test(item.damageType.trim()))return 'Escolha um tipo de dano diferente de cura';
  }
}

export function consumableAccess(c:CampaignState,hero:Character,role:UserRole){
  const mapId=resolveViewedMapId(c,role,hero.id);
  const token=c.maps.find(m=>m.id===mapId)?.tokens.find(t=>t.type==='character'&&t.referenceId===hero.id);
  const encounter=combatOnMap(c,mapId);
  const actor=encounter.active?encounter.combatants.find(cb=>cb.referenceId===hero.id&&cb.type==='character'):undefined;
  const reason=hero.hp<=0||isTokenIncapacitated(token||{hp:hero.hp,activeConditionIds:hero.activeConditionIds} as MapToken,hero,c.compendium.conditions)
    ? 'Herói incapacitado'
    : encounter.active&&role==='player'&&(!actor||encounter.combatants[encounter.currentTurnIndex]?.id!==actor.id)
      ? 'Fora do seu turno'
      : actor&&getCombatantBonusActionsRemaining(actor)<1?'Sem ação bônus':undefined;
  return {reason,cost:actor?'Ação bônus':'Sem custo de ação',token,actor,mapId};
}

export function consumablePreview(item:ItemDef,hero:Character,stats:ReturnType<typeof computeCharacterStats>|null,unit='PM'){
  const {effectiveFormula,isHpPotion,isMpPotion,damagingPotion}=consumableEffect(item);
  const kind:'hp'|'mp'|'harm'|'other'=isHpPotion?'hp':isMpPotion?'mp':damagingPotion?'harm':'other';
  const formula=damagePreview({damageFormula:effectiveFormula},stats,hero,false).formula;
  const bounds=formula&&damageBounds(formula);
  const resource=isHpPotion?'PV':unit||'PM';
  const room=stats&&(isHpPotion||isMpPotion)?Math.max(0,isHpPotion?stats.maxHp-hero.hp:stats.maxMp-hero.mp):undefined;
  const range=bounds?(bounds.min===bounds.max?String(bounds.min):bounds.min+'–'+bounds.max):formula;
  const effect=!range?'':kind==='harm'?'Dano próprio · '+range+' '+item.damageType:
    kind==='other'?'Rolagem '+range:'+'+range+' '+resource;
  const cap=room===0?resource+' no máximo':room!=null&&bounds&&bounds.max>room?(room===1?'Falta ':'Faltam ')+room+' '+resource:'';
  return {kind,effect,cap,formula,problem:consumptionProblem(item)};
}
