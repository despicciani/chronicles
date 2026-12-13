import {attackRange,rangedAttack} from '../shared/attackRange';
import type { CombatDuelState, MapProjectileVfx, ProjectileVfxKind } from '../shared/types';

export function detectProjectileKind(params: {
  title?: string;
  damageType?: string;
  applyConditionId?: string;
  range?: string;
}): ProjectileVfxKind {
  const dt = (params.damageType || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const title = (params.title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const range = (params.range || '').toLowerCase();

  if (dt === 'cura' || /\bcura(?:s|r|ndo|tiv[ao]s?|dor(?:a|es|as)?)?\b/.test(title)) return 'heal';
  if (
    title.includes('demon') ||
    title.includes('sangue') ||
    title.includes('furia') ||
    title.includes('infernal') ||
    dt.includes('sangue')
  ) {
    return 'blood';
  }
  if (dt.includes('fogo') || dt.includes('chama') || title.includes('fogo') || title.includes('chama')) {
    return 'fireball';
  }
  if (dt.includes('trovao') || dt.includes('sonor') || title.includes('trovao') || title.includes('onda')) {
    return 'thunder';
  }
  if (dt.includes('eletric') || dt.includes('relampago') || dt.includes('raio')) {
    return 'lightning';
  }
  if (dt.includes('frio') || dt.includes('gelo') || dt.includes('gelid') || title.includes('gelo')) {
    return 'frost';
  }
  if (dt.includes('radiante') || title.includes('divin') || title.includes('solar') || title.includes('pilar')) {
    return 'radiant';
  }
  if (title.includes('bencao') || title.includes('sagrad') || title.includes('escudo da fe')) {
    return 'blessing';
  }
  if (dt.includes('veneno') || dt.includes('acido') || title.includes('veneno') || title.includes('acido')) {
    return 'poison';
  }
  if (dt.includes('necrot') || dt.includes('sombri') || dt.includes('trevas') || title.includes('sombra') || title.includes('necrot')) {
    return 'necrotic';
  }
  if (dt.includes('psiquic') || /\b(maldicao|maldicoes|amaldicoar|loucura)\b/.test(title)) {
    return 'curse';
  }
  if (!dt && params.applyConditionId) {
    if (/demon|furia|sangue/i.test(`${params.applyConditionId} ${title}`)) return 'blood';
    return /abencoado|velocidade|inspirado|escudo|protegido/i.test(
      `${params.applyConditionId} ${title}`
    )
      ? 'blessing'
      : 'curse';
  }
  if (
    title.includes('arco') ||
    title.includes('flecha') ||
    title.includes('besta') ||
    title.includes('tiro') ||
    title.includes('disparo') ||
    (range && /perfur|cort|concuss|impact/.test(dt) && rangedAttack(range))
  ) {
    return 'arrow';
  }
  if (dt.includes('cort') || dt.includes('concuss') || dt.includes('impact') || dt.includes('perfur')) {
    return 'slash';
  }
  return 'arcane';
}

// Keep the attack's trajectory independent of its damage element and cinematic.
export function resolveMapAttackVfx(duel: Partial<CombatDuelState>): Pick<MapProjectileVfx,'kind'|'impactKind'> {
  const kind = duel.vfxKind || detectProjectileKind({
    title: duel.actionTitle, range: duel.range, damageType: duel.damageType,
    applyConditionId: duel.applyConditionId,
  });
  if (kind === 'heal' || kind === 'blessing' || duel.cost?.offensive === false) return { kind };
  const weapon = duel.isWeaponAttack || duel.weaponItemId;
  const ranged=duel.rangedStrike??(duel.range?rangedAttack(duel.range,duel.actionTitle):undefined);
  const melee=!ranged&&((duel.range&&attackRange(duel.range).mode==='melee'&&/corpo|melee|toque|adjacente/i.test(duel.range))||
    (ranged===false&&(weapon||!duel.cost?.spell)));
  if(!melee){
    if(ranged&&kind==='slash')return duel.vfxKind?{kind:'arrow',impactKind:'slash'}:{kind:'arrow'};
    return {kind};
  }
  const elemental = kind === 'fireball' || kind === 'frost' || kind === 'lightning' || kind === 'thunder'
    || kind === 'poison' || kind === 'radiant' || kind === 'necrotic' || kind === 'curse';
  return elemental ? { kind: 'slash', impactKind: kind } : { kind: 'slash' };
}
