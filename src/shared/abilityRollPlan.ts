import type {AbilityDef,SkillDef} from './types';
import {attackDiceFormula,validDiceFormula} from './rulesEngine';

export function abilityRollPlan(a:AbilityDef,skills:SkillDef[]){
  const attack=a.attackFormula?.trim();
  const damage=a.damageFormula?.trim();
  const dc=a.saveDcFormula?.trim();
  const heal=a.damageType?.toLowerCase()==='cura';
  const personal=!a.aoeShape && !a.isTeleport && /pessoal/i.test(a.range);
  const passive=a.actionType==='Passiva';
  const attackEnabled=!!a.damageType && !heal && !a.aoeShape;
  const ac=attackEnabled && !!attackDiceFormula(attack);
  const save=skills.find(s=>s.id===a.saveSkillId);
  const conflict=!!a.saveSkillId && ac && !personal && !a.isTeleport;
  const useSave=!!a.saveSkillId && !ac && !personal && !heal && (!a.isTeleport||!!a.aoeShape);
  const errors:string[]=[];
  if(attack&&!validDiceFormula(attack))errors.push('Fórmula de ataque inválida.');
  if(damage&&!validDiceFormula(damage))errors.push('Fórmula de dano ou cura inválida.');
  if(dc&&!validDiceFormula(dc))errors.push('Fórmula de CD inválida.');
  const notes:string[]=[];
  if(attackEnabled && attack && !ac && validDiceFormula(attack))
    notes.push('O acerto precisa de um dado. Um bônus sozinho não inicia uma rolagem de ataque.');
  if(a.saveSkillId && !save)notes.push('A perícia de salvaguarda saiu do compêndio. Escolha outra.');
  if(conflict)notes.push('O acerto contra a CA tem prioridade. O alvo não fará a salvaguarda.');
  if(heal && a.saveSkillId)notes.push('Cura não pede salvaguarda.');
  if(personal && (ac||a.saveSkillId))notes.push('Alcance pessoal não abre confronto com outro token.');
  if(a.damageType&&!damage)notes.push('Sem fórmula de '+(heal?'cura':'dano')+'.');
  if(!a.saveSkillId&&dc)notes.push('A CD só é usada quando há uma salvaguarda.');
  const steps:{kind:'area'|'attack'|'save'|'damage'|'heal'|'effect'|'move';label:string;value:string}[]=[];
  if(passive)return {steps,notes:[],errors:[],conflict:false,useSave:false,passive};
  if(a.isTeleport)steps.push({kind:'move',label:'Destino',value:'Teleporte'});
  if(a.aoeShape)steps.push({kind:'area',label:{sphere:'Esfera',cube:'Cubo',cone:'Cone',line:'Linha'}[a.aoeShape],
    value:(a.aoeShape==='sphere'?'Ø ':'')+(a.aoeSizeMeters||6).toLocaleString('pt-BR')+' m'});
  if(ac&&!a.isTeleport)steps.push({kind:'attack',label:personal?'Teste pessoal':'Acerto contra CA',value:attack!});
  const difficulty=dc&&/^[+-]?\d+$/.test(dc)?Math.max(5,Number(dc)):dc||12;
  if(useSave)steps.push({kind:'save',label:save?.name||'Salvaguarda',value:'CD '+difficulty});
  if(a.damageType && damage && (!a.isTeleport||a.aoeShape))
    steps.push({kind:heal?'heal':'damage',label:heal?'Cura':useSave?'Na falha':ac?'Ao acertar':'Dano direto',value:damage});
  if(a.applyConditionId && (!a.isTeleport||a.aoeShape))
    steps.push({kind:'effect',label:useSave?'Na falha':ac?'Ao acertar':'Efeito',value:'Condição'});
  return {steps,notes,errors,conflict,useSave,passive};
}
