import {createHmac} from 'node:crypto';
import type {CampaignState,CombatDuelState,RollLogEntry,AbilityDef,CharacterCustomAbility,CombatLogEntry,
  TacticalSavePrompt,ConnectedPlayerInfo,MapToken,SkillCheckRequest,CounterspellPrompt,OpportunityAttackPrompt,FallDamagePrompt} from '../src/shared/types';
import {getConditionVisualTransform,computeCharacterStats,getCombatantActionsRemaining,getCombatantBonusActionsRemaining,
  getInventoryChargedAbilities,getConditionGrantedAbilities,resolveViewedMapId,isTokenNameHiddenFromPlayers} from '../src/shared/rulesEngine';
import {getAbilityUsesRemaining,checkCharacterResource} from '../src/shared/abilityResources';
import {computeDarknessLitCells} from '../src/shared/mapLighting';
import {attackRange} from '../src/shared/attackRange';
import {weaponAccess} from '../src/shared/weaponRules';
import {concealHealth} from '../src/shared/combatOutcome';
import {canSeeMarker} from '../src/shared/spotMarkers';
import type {RecordingOptions} from '../src/shared/recording';

const dice=(d?:{value:number;sides:number;discarded?:boolean}[])=>d?.map(x=>[x.sides,x.value,!!x.discarded]);
const formula=(s?:string)=>s&&/^[\d+\-*/.() dD]+$/.test(s)?s.slice(0,128):undefined;
const cells=(v?:Record<string,string>)=>Object.entries(v||{}).filter(([k])=>/^\d+,\d+$/.test(k));
const text=(s?:string)=>s?.slice(0,12000).replace(/(?:https?:\/\/|data:|www\.)\S+|\S+@\S+|\b(?:\d{1,3}\.){3}\d{1,3}\b/gi,'[removido]');

// Build an allowlist from confirmed domain objects. Never persist a campaign or a socket payload.
export class Projection{
  constructor(private salt:string,readonly options:RecordingOptions){}
  private keys=new Map<string,string>();
  id=(v?:string|null)=>{
    if(!v)return undefined;
    let key=this.keys.get(v);
    if(!key){
      if(this.keys.size>30000)this.keys.clear();
      key=createHmac('sha256',this.salt).update(String(v)).digest('hex').slice(0,24);
      this.keys.set(v,key);
    }
    return key;
  };
  private actionNames=new Map<string,string>();
  private title(title:string){
    const key=this.id(title);
    if(key)this.actionNames.set(key,title.slice(0,90));
    return key;
  }
  // Display names are kept separately from the pseudonymous event stream.
  labels(c:CampaignState,kind:string,data:any,visible?:Set<string>){
    if(!data)return;
    const labels:Record<string,string>={};
    if(kind==='snapshot'||kind==='delta'){
      for(const h of c.characters){
        const id=this.id(h.id)!;
        if(data['hero/'+id]&&(!visible||visible.has(id)))labels[id]=h.name.slice(0,80);
      }
    }else if(data.action&&(!visible||visible.has(data.hero))){
      const title=this.actionNames.get(data.action);
      if(title)labels[data.ability||data.action]=title;
    }
    return Object.keys(labels).length?labels:undefined;
  }
  publicText=text;
  roll(r:RollLogEntry){
    const k=this.id;
    return {id:k(r.id),source:k(r.rollerPlayerId),role:r.rollerRole,formula:formula(r.formula),total:r.total,
      natural:r.d20Natural,dice:dice(r.rolledDice),dc:r.difficulty,passed:r.checkPassed,crit:r.isCrit,fumble:r.isFumble,
      attack:r.isAttackRoll,hit:r.hitStatus,target:k(r.targetTokenId),ac:r.targetDefense,damage:r.damageTotal,
      element:k(r.damageType),applied:r.applied,check:k(r.requestedCheckId),skill:k(r.challengeRoll?.skillId),
      faces:Array.isArray(r.primaryD20Faces)?r.primaryD20Faces.filter(n=>Number.isInteger(n)&&n>=1&&n<=20):undefined,
      hero:k(r.challengeRoll?.characterId??r.rollerCharacterId),challenge:k(r.challengeRoll?.challengeId),rescue:r.rescued,shove:r.shoveResult?.moved};
  }
  log(e:CombatLogEntry){
    const k=this.id,v=e.vitality,d=e.duelRoll;
    return {id:k(e.id),event:k(e.eventId),category:e.category,map:k(e.mapId??v?.mapId),actor:k(e.actorTokenId),
      target:k(e.eventTargetId??v?.tokenId),hero:k(v?.characterId),correction:k(e.correctionOf),
      focus:e.concentrationState,condition:e.conditionVerdict,phase:e.turnEffect?.phase,
      impact:v&&{raw:v.amount,hpBefore:v.hpBefore,maxHp:v.maxHpBefore,tempBefore:v.tempBefore,
        hpChange:v.hpApplied,tempChange:v.tempApplied,revision:v.revision,effective:e.actualDamage,
        affinity:typeof v.affinity==='string'?v.affinity:v.affinity?.portions?.map(p=>p.affinity)},
      attack:d&&{roll:d.attack,natural:d.natural,raw:d.raw,damage:d.damageTotal,multiplier:d.multiplier,
        element:k(d.damageType),dice:dice(d.dice),beforeDodge:d.preDodgeTotal},
      saves:e.saveResults?.map(t=>({target:k(t.tokenId),status:t.status,total:t.total,damage:t.damageToApply,
        applied:t.applied,legendary:t.legendarySuccess,inspiration:t.inspirationHistory}))};
  }
  duel(d:CombatDuelState){
    const k=this.id;
    return {id:k(d.id),map:k(d.cost?.mapId),phase:d.phase,actor:k(d.attackerTokenId),hero:k(d.attackerCharacterId),
      target:k(d.defenderTokenId),targetAC:d.defenderDefense,hpBefore:d.defenderHpBefore,ability:k(d.cost?.abilityId??d.cost?.personalAbilityId),
      action:this.title(d.actionTitle),weapon:k(d.weaponItemId),opportunity:k(d.opportunityId),ranged:d.rangedStrike,
      cost:d.actionCost,resource:k(d.costResourceId||'mp'),price:d.costMp,paid:d.deferredCostCommitted,
      advantage:d.effectiveAdvantageMode,critRange:d.critRange,multiplier:d.critMultiplier,attack:d.attackTotal,
      dice:dice(d.attackRolledDice),natural:d.d20Natural,critical:d.isCrit,hit:d.hitSuccess,damage:d.damageTotal,
      damageDice:dice(d.damageRolledDice),element:k(d.damageType),shield:d.reactionShieldApplied,dodge:d.reactionUncannyDodgeApplied,
      dismissed:d.defenderReactionDismissed,applied:d.damageApplied,inspiration:d.inspiredAttacks};
  }
  save(p:TacticalSavePrompt){
    const k=this.id;
    return {id:k(p.id),kind:p.kind,action:p.kind==='aoe'?this.title(p.title):undefined,hero:k(p.casterCharacterId),map:k(p.mapId),source:k(p.casterTokenId),skill:k(p.saveSkillId),dc:p.dc,parent:k(p.parentEventId),
      element:k(p.damageType),raw:p.rolledRawDamage,half:p.halfOnSuccess,condition:k(p.applyConditionId),
      targets:p.targets.map(t=>({token:k(t.tokenId),d20:t.d20,total:t.total,status:t.status,bonus:t.bonus,
        damage:t.damageToApply,applied:t.applied,inspiration:t.inspirationHistory,legendary:t.legendarySuccess}))};
  }
  check(p:SkillCheckRequest){
    const k=this.id;
    return {id:k(p.id),challenge:k(p.challengeId),skill:k(p.skillOrAttrId),dc:p.hideDc?undefined:p.dc,group:p.isGroupCheck,
      targets:p.targetCharacterIds?.map(k),results:p.results.map(r=>({hero:k(r.characterId),d20:r.d20,total:r.total,passed:p.hideDc?undefined:r.passed}))};
  }
  counter(p:CounterspellPrompt){
    const k=this.id;
    return {id:k(p.id),duel:k(p.duelId),level:p.spellLevel,caster:k(p.casterTokenId),countered:p.resolved?.countered,
      options:p.reactors.map(r=>({ability:k(r.abilityId),price:r.mpCost,token:k(r.tokenId)}))};
  }
  opportunities(q:OpportunityAttackPrompt[]){
    return q.map(p=>({id:this.id(p.id),actor:this.id(p.reactorTokenId),target:this.id(p.targetTokenId),options:p.attacks.length}));
  }
  fall(p:FallDamagePrompt){
    return {id:this.id(p.id),map:this.id(p.mapId),token:this.id(p.tokenId),height:p.heightMeters,dice:p.diceCount,canReact:p.canFeatherFall};
  }
  private hero(c:CampaignState,h:CampaignState['characters'][number]){
    const k=this.id,stats=computeCharacterStats(h,c);
    const option=(a:AbilityDef|CharacterCustomAbility & Partial<Pick<AbilityDef,"maxUsesPerRest"|"applyConditionId"|"saveSkillId"|"aoeShape"|"aoeSizeMeters">>,source:string,charges?:number)=>{
      const uses=getAbilityUsesRemaining(h,a);
      return {id:k(a.id),action:k(a.name),source,uses,charges,cost:a.actionType,price:a.costMp,resource:k(a.costResourceId||'mp'),
        affordable:checkCharacterResource(h,a.costMp,a.costResourceId,c).ok && uses!==0 && charges!==0,
        range:attackRange(a.range,a.name),element:k(a.damageType),damage:formula(a.damageFormula),
        condition:k(a.applyConditionId),save:k(a.saveSkillId),area:a.aoeShape,size:a.aoeSizeMeters};
    };
    return {class:k(h.classId),race:k(h.raceId),level:h.level,xp:h.xp,hp:h.hp,maxHp:stats.maxHp,tempHp:h.tempHp,
      mp:h.mp,maxMp:stats.maxMp,ac:stats.defense,speed:stats.speed,prof:stats.proficiencyBonus,perception:stats.passivePerception,
      inspiration:h.inspirationPoints,focus:k(h.concentratingSpell),gold:h.gold,form:k(h.activeFormId),
      attributes:Object.entries(h.attributes).map(([a,n])=>[k(a),n]),skills:h.trainedSkillIds.map(k),
      saves:h.deathSaves&&[h.deathSaves.successes,h.deathSaves.failures,!!h.deathSaves.stabilized,!!h.deathSaves.dead],
      resources:Object.entries(h.customResourceValues||{}).map(([a,r])=>[k(a),r.current,r.maxOverride]),
      trackers:h.resourceTrackers?.map(r=>[k(r.id),r.current,r.max]),conditions:h.activeConditionIds.map(k),
      inventory:h.inventory.map(i=>{
        const item=c.compendium.items.find(t=>t.id===i.itemId);
        return {id:k(i.id),item:k(i.itemId),type:item?.type,quantity:i.quantity,equipped:i.equipped,slot:i.equippedSlot,
          charges:i.chargesRemaining,ability:k(item?.grantedAbilityId),damage:formula(item?.damageFormula),
          untrained:item?.type==='Arma'?weaponAccess(h,i.itemId,c.compendium).untrained:undefined};
      }),
      abilities:[...c.compendium.abilities.filter(a=>h.knownAbilityIds.includes(a.id)).map(a=>option(a,'known')),
        ...h.customAbilities.map(a=>option(a,'personal')),
        ...getConditionGrantedAbilities(h.activeConditionIds,c).map(x=>option(x.ability,'condition')),
        ...getInventoryChargedAbilities(h,c).map(x=>option(x.ability,'item',x.maxCharges?x.chargesRemaining:undefined))],
      attacks:h.customAttacks.map(a=>{
        const access=weaponAccess(h,a.weaponItemId,c.compendium);
        return {id:k(a.id),action:k(a.name),weapon:k(a.weaponItemId),blocked:!!access.blocked,untrained:access.untrained,
          range:attackRange(a.range,a.name),element:k(a.damageType),damage:formula(a.damageFormula)};
      })};
  }
  state(c:CampaignState,members:ConnectedPlayerInfo[]){
    const k=this.id,grid=c.settings.gridSquareMeters||1.5;
    const data:Record<string,unknown>={};
    const active=new Set([c.activeMapId,...members.filter(p=>p.role==='player').map(p=>resolveViewedMapId(c,'player',p.characterId))]);
    const heroes=new Set<string>();
    data.table={active:k(c.activeMapId),grid,gold:c.groupTreasury?.gold,rest:c.campRevision,travel:c.travelRevision,loot:c.lootRevision,
      roster:members.map(m=>({player:k(m.playerId),role:m.role,hero:k(m.characterId)}))};
    for(const map of c.maps){
      if(!active.has(map.id)&&!c.pausedMapCombats?.[map.id]?.active)continue;
      const mapKey=k(map.id),prefix='map/'+mapKey;
      data[prefix]={width:map.gridWidth,height:map.gridHeight,weather:map.weather,time:map.timeOfDay,
        darkness:map.darknessEnabled,fog:map.fogEnabled,terrain:cells(map.terrainCells),surfaces:cells(map.elementalSurfaces),
        templates:map.templates?.map(t=>({id:k(t.id),shape:t.shape,x:t.x,y:t.y,angle:t.angleDeg,radius:t.radiusSquares,width:t.widthSquares}))};
      for(const m of map.gmMarkers||[]){
        data[prefix+'/marker/'+k(m.id)]={x:m.x,y:m.y,type:m.kind,revealed:m.revealed,door:m.doorState,light:m.lightEnabled,
          radius:m.lightRadiusMeters,trap:m.trapDc,triggered:m.trapTriggered,disarmed:m.trapDisarmed,gold:m.lootGold,stock:m.lootItems?.map(i=>[k(i.itemId),i.quantity])};
      }
      const combat=map.id===c.activeMapId?c.combat:c.pausedMapCombats?.[map.id];
      if(combat?.active){
        data[prefix+'/turn']={encounter:k(combat.openingId),round:combat.round,index:combat.currentTurnIndex,
          actor:k(combat.combatants[combat.currentTurnIndex]?.tokenId),paused:map.id!==c.activeMapId,
          order:combat.combatants.map(cb=>k(cb.id))};
        for(const b of combat.combatants)data[prefix+'/seat/'+k(b.id)]={token:k(b.tokenId),initiative:b.initiative,
          hp:b.hp,ac:b.defense,move:b.remainingMoveMeters,actions:getCombatantActionsRemaining(b),bonus:getCombatantBonusActionsRemaining(b),
          reaction:b.reactionAvailable,extra:b.extraAttacksRemaining,dodge:b.dodging,disengaged:b.disengaged,ready:!!b.readyAction,
          focus:k(b.concentratingSpell),effects:b.effects?.map(e=>[k(e.conditionId),e.remainingRounds]),hidden:b.isHidden};
      }
      for(const t of map.tokens){
        if(t.type==='character'&&t.referenceId)heroes.add(t.referenceId);
        const def=t.type==='npc'?c.npcs.find(n=>n.id===t.referenceId):t.type==='monster'?c.compendium.monsters.find(m=>m.id===t.referenceId):undefined;
        data[prefix+'/token/'+k(t.id)]={type:t.type,ref:k(t.referenceId),controller:k(t.controlledByCharacterId),
          side:t.faction,x:t.x,y:t.y,z:t.elevationMeters||0,size:t.size,hp:t.hp,maxHp:t.maxHp,ac:t.defense,
          light:t.lightMode,radius:t.lightRadiusMeters,legendaryActions:t.legendaryActionsRemaining,
          legendaryResistances:t.legendaryResistancesRemaining,phase:t.bossPhase,
          hidden:t.isHidden,stealth:t.stealthTotal,grapple:k(t.grappledByTokenId),conditions:t.activeConditionIds?.map(k),
          mp:def&&'mp' in def?def.mp:undefined,attacks:def?.attacks?.map(a=>({action:k(a.name),ability:k(a.sourceAbilityId),
            range:attackRange(a.range,a.name),bonus:a.attackBonus,damage:formula(a.damageFormula),element:k(a.damageType)}))};
      }
      // Player observations are separate from authoritative labels. Do not join hidden targets into inputs.
      const fog=map.fogEnabled?new Set(map.revealedCells):null;
      const footprint=(t:MapToken)=>{
        const hero=t.type==='character'?c.characters.find(h=>h.id===t.referenceId):undefined;
        return getConditionVisualTransform(hero?.activeConditionIds||t.activeConditionIds,c).size??t.size;
      };
      for(const p of members){
        if(p.role!=='player'||resolveViewedMapId(c,'player',p.characterId)!==map.id)continue;
        const hero=p.characterId;
        const lit=map.darknessEnabled?computeDarknessLitCells(map,grid,c,'player',hero):null;
        const visible=(t:MapToken)=>{
          if(t.isHidden&&(!hero||!t.visibleToCharacterIds?.includes(hero)))return false;
          if(hero&&(t.controlledByCharacterId===hero||t.type==='character'&&t.referenceId===hero))return true;
          return [fog,lit].every(set=>{
            if(!set)return true;
            const size=Math.min(100,Math.max(1,footprint(t)));
            for(let x=0;x<size;x++)for(let y=0;y<size;y++)
              if(set.has((Math.floor(t.x)+x)+','+(Math.floor(t.y)+y)))return true;
            return false;
          });
        };
        data['view/'+k(p.playerId)]={map:mapKey,hero:k(hero),markers:map.gmMarkers?.filter(m=>!(m.kind==='light'&&m.lightScenery)&&canSeeMarker(m,hero,fog,lit)).map(m=>k(m.id)),
          tokens:map.tokens.filter(visible).map(t=>{
            const def=t.type==='npc'?c.npcs.find(n=>n.id===t.referenceId):t.type==='monster'?c.compendium.monsters.find(m=>m.id===t.referenceId):undefined;
            const maskAc=t.hideAcFromPlayers??def?.hideAcFromPlayers??(!c.settings.showEnemyAcToPlayers&&(t.type==='monster'||(def&&'disposition'in def&&def.disposition==='Hostil')));
            return {token:k(t.id),x:t.x,y:t.y,z:t.elevationMeters||0,size:footprint(t),side:t.faction,
              ac:maskAc?undefined:t.defense,hiddenName:isTokenNameHiddenFromPlayers(t,c),hiddenHp:concealHealth(t,c,false)};
          })};
      }
    }
    for(const h of c.characters)if(heroes.has(h.id)||members.some(m=>m.characterId===h.id))data['hero/'+k(h.id)]=this.hero(c,h);
    for(const q of c.questLog||[])data['quest/'+k(q.id)]={status:q.status,paid:q.rewardsDelivered,gold:q.rewardGold,xp:q.rewardXp,
      objectives:q.objectives?.map(o=>o.completed),recipients:q.delivery?.recipients.map(r=>k(r.id))};
    for(const q of c.skillChallenges||[])data['challenge/'+k(q.id)]={status:q.status,goal:q.successGoal,limit:q.failureLimit,dc:q.dc,
      attempts:q.attempts.map(a=>[k(a.rollId),a.total,a.decision])};
    for(const r of c.storyClocks||[])data['clock/'+k(r.id)]={map:k(r.mapId),steps:r.steps,filled:r.filled};
    if(c.activeLootChest)data.chest={id:k(c.activeLootChest.id),open:c.activeLootChest.open,gold:c.activeLootChest.gold,
      items:c.activeLootChest.items.map(i=>[k(i.itemId),i.quantity,k(i.claimedBy)])};
    return data;
  }
  // The receiving player's copy has its own sequence, frames and visibility boundary.
  playerFrame(c:CampaignState,rows:Record<string,unknown>,player:ConnectedPlayerInfo,members:ConnectedPlayerInfo[]){
    const k=this.id;
    const view=rows['view/'+k(player.playerId)] as {map:string;hero?:string;tokens:{token:string;hiddenHp:boolean}[]}|undefined;
    const frame:Record<string,unknown>={view};
    if(!view)return frame;
    const seen=new Map(view.tokens.map(t=>[t.token,t]));
    const map=c.maps.find(m=>k(m.id)===view.map);
    if(!map)return frame;
    const inCombat=map.id===c.activeMapId&&c.combat.active;
    const actor=inCombat?k(c.combat.combatants[c.combat.currentTurnIndex]?.tokenId):undefined;
    frame.table={map:view.map,grid:c.settings.gridSquareMeters,weather:map.weather,
      turn:actor&&seen.has(actor)?actor:undefined,combat:inCombat,round:inCombat?c.combat.round:undefined};
    for(const t of map.tokens){
      const key=k(t.id)!;
      if(t.type!=='character'||!seen.has(key)||seen.get(key)?.hiddenHp||!t.referenceId)continue;
      if(!members.some(m=>m.characterId===t.referenceId)&&t.referenceId!==player.characterId)continue;
      const hero=k(t.referenceId);
      frame['hero/'+hero]=rows['hero/'+hero];
      const b=inCombat?c.combat.combatants.find(b=>b.tokenId===t.id):undefined;
      frame['actor/'+key]={hero,actions:b&&getCombatantActionsRemaining(b),bonus:b&&getCombatantBonusActionsRemaining(b),
        reaction:b?.reactionAvailable,move:b?.remainingMoveMeters,extra:b?.extraAttacksRemaining};
    }
    for(const q of c.questLog||[])frame['quest/'+k(q.id)]={status:q.status,paid:q.rewardsDelivered,objectives:q.objectives?.map(o=>o.completed)};
    for(const q of c.skillChallenges||[])frame['challenge/'+k(q.id)]={status:q.status,attempts:q.attempts.length,goal:q.successGoal,limit:q.failureLimit};
    return frame;
  }
}
