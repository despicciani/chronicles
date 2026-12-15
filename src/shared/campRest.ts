import {getAbilityUsesRemaining} from './abilityResources';
import type {CampaignState,Character,CombatLogEntry} from './types';
import {applyCharacterRestToState,computeCharacterStats,getCharacterCustomResourceState,syncCampaignDerivedCharacterStats} from './rulesEngine';
import {removeTrackedEffectsFromState} from './trackedEffects';

export type RestKind='short'|'long';
export type CampCommand={kind:'camp-rest';mode:RestKind;ids:string[];stamp:string};
export const canRest=(h:Character)=>h.hp>0&&!h.deathSaves?.dead&&(h.deathSaves?.failures||0)<3;

function prepare(c:CampaignState,heroes:Character[],mode:RestKind){
  // End all selected casters' effects before calculating anyone's final maximum.
  if(mode==='short')return c;
  return heroes.reduce((state,h)=>removeTrackedEffectsFromState(state,h.id,h.activeTrackedEffects||[]),c);
}

function recovery(c:CampaignState,h:Character,after:Character){
  const notes:string[]=[];
  const change=(label:string,a:number,b:number)=>{
    if(a!==b)notes.push(label+' '+a+' → '+b);
  };
  for(const ab of c.compendium.abilities){
    if(!ab.maxUsesPerRest)continue;
    change(ab.name,getAbilityUsesRemaining(h,ab)??0,getAbilityUsesRemaining(after,ab)??0);
  }
  for(const resource of c.compendium.customResources||[]){
    change(resource.name,getCharacterCustomResourceState(h,resource).current,getCharacterCustomResourceState(after,resource).current);
  }
  for(const tr of h.resourceTrackers||[]){
    const next=after.resourceTrackers?.find(r=>r.id===tr.id);
    if(next)change(tr.name,tr.current,next.current);
  }
  for(const inv of h.inventory){
    const def=c.compendium.items.find(i=>i.id===inv.itemId);
    if(!def?.maxCharges)continue;
    const next=after.inventory.find(e=>e.id===inv.id);
    if(next)change(def.name+' · cargas',inv.chargesRemaining??def.maxCharges,next.chargesRemaining??def.maxCharges);
  }
  if(h.actionSurgeUsed&&!after.actionSurgeUsed)notes.push('Surto de Ação disponível');
  return notes;
}

export function campPreview(c:CampaignState,ids:string[],mode:RestKind,showTargets=true){
  const heroes=c.characters.filter(h=>ids.includes(h.id)&&canRest(h));
  const prepared=prepare(c,heroes,mode);
  const rows=heroes.map(h=>{
    const stats=computeCharacterStats(h,c);
    const die=c.compendium.classes.find(k=>k.id===h.classId)?.hitDie||8;
    const mod=stats.attributes.con?.mod||0;
    const result=applyCharacterRestToState(prepared,h.id,mode,{shortRestHealedHp:1+mod})!;
    const after=result.nextState.characters.find(a=>a.id===h.id)!;
    const high=mode==='long'?after.hp:Math.min(result.maxHp,h.hp+Math.max(1,die+mod));
    const losses:string[]=[];
    if(mode==='long'){
      if(h.tempHp)losses.push(h.tempHp+' PV temporários');
      if(h.concentratingSpell)losses.push('Concentração em '+h.concentratingSpell);
      for(const effect of h.activeTrackedEffects||[]){
        if(effect.abilityName===h.concentratingSpell&&!effect.targetNames?.length)continue;
        losses.push(effect.abilityName+(showTargets&&effect.targetNames?.length?' · '+effect.targetNames.join(', '):''));
      }
    }
    const restored=recovery(c,h,after);
    if(mode==='long'&&h.activeConditionIds.includes('cond-exausto'))restored.push('Exaustão removida');
    return {id:h.id,name:h.name,hp:h.hp,low:after.hp,high,maxHp:result.maxHp,mp:h.mp,nextMp:after.mp,maxMp:result.maxMp,
      formula:mode==='short'?'1d'+die+(mod>0?' + '+mod:mod<0?' − '+Math.abs(mod):''):undefined,restored,losses};
  });
  return {rows,stamp:JSON.stringify([c.id,c.campRevision||0,mode,rows])};
}

export function resolveCamp(c:CampaignState,command:CampCommand,id:string){
  const {ids,mode,stamp}=command;
  if(!Array.isArray(ids)||!ids.length||ids.length>c.characters.length||!['short','long'].includes(mode))
    throw Error('Escolha quem vai descansar.');
  const {rows,stamp:current}=campPreview(c,ids,mode);
  if(rows.length!==ids.length||stamp!==current)throw Error('O grupo mudou. Confira a recuperação antes de confirmar.');
  const heroes=c.characters.filter(h=>ids.includes(h.id));
  let working=prepare(c,heroes,mode);
  for(const hero of heroes)working=applyCharacterRestToState(working,hero.id,mode)!.nextState;
  working=syncCampaignDerivedCharacterStats(working,c);
  const total=heroes.length;
  const summary=total+(total===1?' herói descansou':' heróis descansaram');
  const report=heroes.map(h=>{
    const next=working.characters.find(n=>n.id===h.id)!;
    return {id:h.id,name:h.name,summary:'PV '+h.hp+' → '+next.hp+' · '+(c.settings.resourceShort||'PM')+' '+h.mp+' → '+next.mp};
  });
  const detail=report.map(r=>r.name+' · '+r.summary).join('\n');
  const log:CombatLogEntry={id,timestamp:new Date().toISOString(),category:'heal',actorName:'Grupo',actorKind:'system',
    actorColor:mode==='long'?'#a78bfa':'#f59e0b',summary:'Descanso '+(mode==='long'?'longo':'curto')+' · '+summary,detail};
  return {report,state:{...working,campRevision:(c.campRevision||0)+1,combatLog:[...(working.combatLog||[]),log].slice(-120)},
    banner:{id,kind:mode,summary,affectedCount:total}};
}
