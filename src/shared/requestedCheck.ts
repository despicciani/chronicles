import type {CampaignState, Character, RollLogEntry, SkillCheckRequest, UserRole} from './types';
import {computeCharacterStats,evaluateFormula,type RollAdvantageMode} from './rulesEngine';
import {passesRequestedCheck,recordChallengeRoll} from './skillChallenge';
import {spotMarkers} from './spotMarkers';

export type CheckAttempt={checkId:string;characterId:string;mode:RollAdvantageMode;formula?:string};

export function requestedFormula(c:CampaignState,h:Character,testId:string){
  const stats=computeCharacterStats(h,c);
  const skill=stats.skills[testId];
  const bonus=skill?.total??stats.attributes[testId]?.mod??0;
  const extra=skill?.diceBonuses||[];
  return {stats,formula:'1d20 '+(bonus>=0?'+ '+bonus:'- '+Math.abs(bonus))+(extra.length?' + '+extra.join(' + '):'')};
}

// The roster belongs to the request, even if the GM visits another map halfway through.
export function checkRoster(c:CampaignState,q:SkillCheckRequest){
  const ids=q.assignments?Object.keys(q.assignments):q.targetCharacterIds;
  if(ids)return c.characters.filter(h=>ids.includes(h.id)).map(h=>h.id);
  const owned=c.characters.filter(h=>h.ownerPlayerId);
  if(owned.length)return owned.map(h=>h.id);
  const map=c.maps.find(m=>m.id===c.activeMapId);
  const present=c.characters.filter(h=>map?.tokens.some(t=>t.type==='character'&&t.referenceId===h.id));
  return (present.length?present:c.characters).map(h=>h.id);
}

export function excuseCheck(q:SkillCheckRequest,heroId:string){
  const ids=q.targetCharacterIds;
  if(!ids||ids.length<2||!ids.includes(heroId)||q.results.some(r=>r.characterId===heroId))return q;
  const assignments=q.assignments?{...q.assignments}:undefined;
  if(assignments)delete assignments[heroId];
  return {...q,assignments,targetCharacterIds:ids.filter(id=>id!==heroId),targetScopeLabel:undefined};
}

export function resolveRequestedCheck(c:CampaignState,q:SkillCheckRequest,attempt:CheckAttempt,
  actor:{role:UserRole;playerId:string;characterId?:string}){
  const h=c.characters.find(hero=>hero.id===attempt.characterId);
  if(!h||q.id!==attempt.checkId||!checkRoster(c,q).includes(h.id)||q.results.some(r=>r.characterId===h.id))
    throw Error('Este teste já foi resolvido ou encerrado.');
  if(actor.role==='gm'?!!q.assignments:actor.characterId!==h.id||h.ownerPlayerId!==actor.playerId)
    throw Error('Este teste pertence a outro jogador.');
  if(!['normal','advantage','disadvantage'].includes(attempt.mode))throw Error('Modo de rolagem inválido.');
  const skillId=q.assignments?.[h.id]??q.skillOrAttrId;
  const test=[...c.compendium.skills,...c.compendium.attributes].find(t=>t.id===skillId);
  if(!test)throw Error('O teste mudou no compêndio. Peça outro teste.');
  const {stats,formula}=requestedFormula(c,h,skillId);
  if(attempt.formula!==undefined&&formula!==attempt.formula)throw Error('O bônus mudou. Abra o dado novamente para conferir.');
  const rolled=evaluateFormula(formula,stats,h,{advantageMode:attempt.mode});
  const total=rolled.total,d20=rolled.d20Natural;
  const passed=passesRequestedCheck(q.dc,total,d20,q.challengeId);
  const result={characterId:h.id,characterName:h.name,playerColor:h.playerColor||h.tokenColor,total,d20,passed};
  const entry:RollLogEntry={
    id:q.id+'/'+h.id,requestedCheckId:q.id,timestamp:new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),
    rollerCharacterId:h.id,rollerName:h.name,rollerRole:actor.role,rollerPlayerId:actor.playerId,rollerColor:result.playerColor,
    diceSkin:h.diceSkin||'gold',title:'Teste Pedido: '+test.name,formula:rolled.resolvedFormula,
    individualRolls:rolled.individualRolls,rolledDice:rolled.rolledDice,d20Natural:d20,total,
    isCrit:rolled.isCrit,isFumble:rolled.isFumble,isSecret:false,
    ...(!q.hideDc?{difficulty:q.dc,checkPassed:passed}:{}),
    details:(q.hideDc?'CD oculta':(passed?'Sucesso':'Falha')+' contra CD '+q.dc)+' · '+rolled.details
  };
  const challenge=q.challengeId?recordChallengeRoll(c,{...entry,challengeRoll:{challengeId:q.challengeId,characterId:h.id,skillId}}):c;
  if(q.challengeId&&challenge===c)throw Error('Desafio encerrado ou tentativa já registrada.');
  const {state,names}=spotMarkers(challenge,h,entry);
  return {check:{...q,results:[...q.results,result]},entry,names,changed:state!==c,
    campaign:{...state,rollLog:[entry,...state.rollLog].slice(0,120)}};
}
