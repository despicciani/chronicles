import type {CampaignState,CombatState,TacticalSavePrompt} from './types';
import type {CombatPatchBase} from './mapCombat';
import {conditionInstance,endTurnTests} from './endTurnTests';
import {legendarySaveSnapshot,tokenSaveBonus} from './tacticalSaves';
import {ensureSurfaceCondition,isTokenNameHiddenFromPlayers} from './rulesEngine';
import {eventId} from '../utils/eventId';

export function acceptsStep(state:CampaignState,base:CombatPatchBase,gm:boolean,controller?:string){
  const step=base.turnStep;
  const c=state.combat, actor=c.combatants[c.currentTurnIndex];
  return !!step && c.active && !!actor && base.mapId===state.activeMapId &&
    step.openingId===c.openingId && step.id===actor.id && step.round===c.round &&
    (gm ? step.direction===1 || step.direction===-1 : step.direction===1 && !!controller &&
      (actor.controlledByCharacterId===controller || actor.type==='character' && actor.referenceId===controller));
}

// A key press cannot pay for a different actor's start-of-turn effects.
// Compare each view's successor, including a concealed seat at the round boundary.
export function sameDestination(view:CombatState,base:CombatPatchBase){
  const step=base.turnStep, before=base.combatBefore;
  if(!step||!before)return true;
  function destination(c:CombatState,direction:1|-1){
    if(direction===1 && c.privateSuccessor)return 'hidden/'+c.privateSuccessor;
    const i=c.currentTurnIndex+direction,n=c.combatants.length;
    return (i<0?-1:i>=n?1:0)+'/'+c.combatants[(i+n)%n]?.id;
  }
  return destination(view,step.direction)===destination(before,step.direction);
}

export function firstVisit(before:CampaignState,after:CampaignState){
  const prior=before.combat, next=after.combat;
  const idx=(prior.currentTurnIndex+1)%prior.combatants.length;
  const actor=next.combatants[next.currentTurnIndex];
  return next.active && before.activeMapId===after.activeMapId && !!actor &&
    next.round===prior.round+(idx===0?1:0) && actor.id===prior.combatants[idx]?.id &&
    !prior.revisitedTurns?.includes(next.round+'/'+actor.id);
}

export function participant(state:CampaignState){
  const actor=state.combat.combatants[state.combat.currentTurnIndex];
  const map=state.maps.find(m=>m.id===state.activeMapId);
  if(!map || !actor)return;
  const tok=map.tokens.find(t=>t.id===actor.tokenId) ?? (actor.type==='character' && actor.referenceId
    ?map.tokens.find(t=>t.type==='character' && t.referenceId===actor.referenceId):undefined);
  if(!tok)return;
  const hero=tok.type==='character'?state.characters.find(c=>c.id===tok.referenceId):undefined;
  return {actor,map,tok,hero,ids:hero?.activeConditionIds??tok.activeConditionIds??[]};
}

type Participant=NonNullable<ReturnType<typeof participant>>;

export function conditionChecks(state:CampaignState,{actor,map,tok,ids}:Participant):TacticalSavePrompt[]{
  const concealed=actor.isHidden || tok.isHidden || isTokenNameHiddenFromPlayers(tok,state);
  const name=concealed?'Combatente':actor.name;
  return endTurnTests(ids,state.compendium).flatMap(check=>{
    const instance=conditionInstance(state,tok.id,map.id,check.removeConditionOnPassId);
    if(!instance)return [];
    const series=check.conditionSeries;
    const automatic=tok.type!=='character';
    const bonus=automatic?tokenSaveBonus(state,tok,check.saveSkillId):0;
    const d20=automatic?Math.floor(Math.random()*20)+1:0;
    const passed=d20===20 || (d20!==1 && d20+bonus>=check.dc);
    const prompt:TacticalSavePrompt={...check,mapId:map.id,kind:'condition-save',
      id:series?.steps[series.index]?.id??eventId('end-save'),
      subtitle:'Fim do turno de '+name+' · Um sucesso encerra esta condição.',
      offerLegendary:!!tok.isBoss && (tok.legendaryResistancesRemaining??tok.legendaryResistancesMax??0)>0,
      rolledRawDamage:0,targets:[{
        tokenId:tok.id,characterId:automatic?undefined:tok.referenceId,originalReferenceId:tok.referenceId,
        conditionInstance:instance,name,type:tok.type,color:tok.color,imageUrl:concealed?undefined:tok.imageUrl,
        damageToApply:0,hpBeforeSave:tok.hp,applied:automatic,
        ...legendarySaveSnapshot(state,tok,undefined),
        status:automatic?(passed?'passed':'failed'):'pending',...(automatic?{d20,bonus,total:d20+bonus}:{}),
      }]};
    return [prompt];
  });
}

export function rainAtTurnStart(state:CampaignState,{map,tok,hero}:Participant){
  if(!map.weatherEffectsEnabled || map.weather!=='rain')return state;
  const conditions=state.compendium.conditions;
  const wet=conditions.find(c=>/molhad/i.test(c.name)||c.id==='cond-molhado')?.id??'cond-molhado';
  const add=(ids:string[]=[])=>ids.includes(wet)?ids:[...ids,wet];
  return {...state,compendium:{...state.compendium,conditions:conditions.some(c=>c.id===wet)
    ?conditions:ensureSurfaceCondition(conditions,'cond-molhado')},
    characters:state.characters.map(c=>c.id===hero?.id?{...c,activeConditionIds:add(c.activeConditionIds)}:c),
    maps:state.maps.map(m=>m.id===map.id?{...m,tokens:m.tokens.map(t=>t.id===tok.id
      ?{...t,activeConditionIds:add(t.activeConditionIds)}:t)}:m)};
}
