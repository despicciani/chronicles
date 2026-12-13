import {foeAppearance,sharedFoe} from '../src/shared/strikeFoe';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyReels,rememberStrike,chronicleReplays} from '../src/shared/strikeReels';
import type {CombatDuelState,CombatLogEntry} from '../src/shared/types';
import {strikePlaces,strikeSetting} from '../src/shared/strikeSetting';
import {meleeScenes,spellScenes,strikeElements,strikeScenes} from '../src/shared/strikeScenes';
import {SavePromptQueue} from '../src/shared/savePromptQueue';
import {areaStrike,saveStrike,completedStrike,strongHitMaximum} from '../src/shared/weaponRules';
import {heroCostume,strikeLooks} from '../src/shared/strikeHero';
import {duelReach,normalizeHeroCharacter} from '../src/shared/rulesEngine';
import {rescueStatus} from '../src/shared/rescue';
import {campaignFixture,tokenFixture} from './fixtures';

test('aim and duel measure the same grid range vertically and diagonally',()=>{
  const action={actionTitle:'Toque',range:'1,5m'};
  const a=tokenFixture('a',{x:1,y:1});
  const b=tokenFixture('b',{x:2,y:2,elevationMeters:1.5});
  const reach=duelReach(a,b,action,1.5);
  assert.equal(reach.within,true);
  assert.ok(reach.distance.meters3D>1.5);
  assert.equal(duelReach(a,{...b,elevationMeters:3},action,1.5).missing,1);
  assert.equal(duelReach(a,{...b,x:5},{...action,actionCost:'Reação'},1.5).within,true);
  assert.equal(duelReach({...a,size:2},{...b,x:3,elevationMeters:0},action,2).within,true);
});

test('first aid preview follows distance, elevation, incapacitation and available action',()=>{
  const c=campaignFixture();
  const [a,b]=c.characters;
  a.hp=8;b.hp=0;b.deathSaves={successes:0,failures:0};
  const m=c.maps.find(x=>x.id===c.activeMapId)!;
  m.terrainCells={};m.wallMeta={};m.gmMarkers=[];
  c.combat.active=false;
  const actor=tokenFixture('helper',{type:'character',referenceId:a.id});
  const ally=tokenFixture('ally',{type:'character',referenceId:b.id,hp:0,x:3});
  m.tokens=[actor,ally];
  const allowed=()=>rescueStatus(c,a,b,'player').allowed;
  assert.ok(allowed());
  ally.x=6;
  assert.ok(!allowed());
  ally.x=3;ally.elevationMeters=10;
  assert.ok(!allowed());
  ally.elevationMeters=0;actor.activeConditionIds=['cond-atordoado'];
  assert.ok(!allowed());
  actor.activeConditionIds=[];c.combat.active=true;
  c.combat.combatants=[{...actor,type:'character',tokenId:actor.id,initiative:15,effects:[],speedMeters:9,remainingMoveMeters:9,bonusActionAvailable:true,reactionAvailable:true,actionAvailable:false}];
  c.combat.currentTurnIndex=0;
  assert.ok(!allowed());
  c.combat.combatants[0].actionAvailable=true;
  assert.ok(allowed());
  m.tokens=[actor];assert.ok(!allowed());
});

test('pixel strike is strictly above half of the resolved damage ceiling, never healing or critical',()=>{
  const roll={phase:'damage-result' as const,hitSuccess:true,isCrit:false,damageFormula:'2d4',damageType:'Corte',damageTotal:5};
  for(let n=2;n<=8;n++)assert.equal(strongHitMaximum({...roll,damageTotal:n}),n>4?8:null);
  assert.equal(strongHitMaximum({...roll,damageFormula:'1d6+FOR',resolvedDamageFormula:'1d6+3'}),9);
  assert.equal(strongHitMaximum({...roll,damageFormula:'1d6+1d4-1'}),9);
  assert.equal(strongHitMaximum({...roll,damageFormula:'1d8+2'}),null);
  assert.equal(strongHitMaximum({...roll,damageFormula:'1d8-1d4'}),7);
  assert.equal(strongHitMaximum({...roll,isCrit:true}),null);
  assert.equal(strongHitMaximum({...roll,damageType:'Cura'}),null);
  assert.equal(strongHitMaximum({...roll,hitSuccess:false}),null);
  assert.equal(strongHitMaximum({...roll,phase:'rolling-damage'}),null);
  assert.equal(strongHitMaximum({...roll,damageFormula:'1d6+FOR'}),null);
});

test('completed strikes use the attack style without publishing token or sheet data',()=>{
  const hit={id:'x',phase:'damage-result',damageApplied:true,hitSuccess:true,damageType:'Corte',
    actionTitle:'Espada',attackerName:'Oculto',defenderName:'Segredo',damageFormula:'2d4',damageTotal:5,isWeaponAttack:true} as CombatDuelState;
  assert.deepEqual(completedStrike(hit),{id:'x',damage:5,max:8,kind:'slash',ranged:false});
  for(const [,options] of strikeScenes)for(const [strikeScene,,style] of options){
    const manual=completedStrike({...hit,strikeScene,actionTitle:'Arco',rangedStrike:true});
    assert.deepEqual(manual,{id:'x',damage:5,max:8,...style});
  }
  assert.equal(completedStrike({...hit,strikeScene:'off'}),null);
  assert.equal(completedStrike({...hit,strikeScene:'shot',isCrit:true}),null);
  assert.equal(completedStrike({...hit,strikeScene:'shot',damageTotal:4}),null);
  assert.equal(completedStrike({...hit,rangedStrike:true})?.ranged,true);
  for(const [actionTitle,variant] of [['Arco Longo','bow'],['Besta pesada','bolt'],['Tiro','shot'],['Pistola','shot'],['Adaga','throw'],['Lança','spear'],['Tiro arcano',undefined]]){
    assert.equal(completedStrike({...hit,actionTitle:actionTitle!,rangedStrike:true})?.shot,variant);
  }
  assert.equal(completedStrike({...hit,actionTitle:'Adaga'})?.shot,undefined);
  assert.equal(completedStrike({...hit,weaponItemId:'item-arco-longo',actionTitle:'Tiro Preciso'},[],[{id:'item-arco-longo',name:'Orvalho'} as import('../src/shared/types').ItemDef])?.shot,'bow');
  assert.equal(completedStrike({...hit,vfxKind:'arrow'})?.ranged,true);
  assert.equal(completedStrike({...hit,damageType:'Fogo',isWeaponAttack:false})?.kind,'fireball');
  assert.equal(completedStrike({...hit,phase:'rolling-damage',rangedStrike:true})?.ranged,true);
  assert.equal(completedStrike({...hit,phase:'attack-result'}),null);
  assert.equal(completedStrike({...hit,damageApplied:false}),null);
  assert.equal(completedStrike({...hit,damageTotal:4}),null);
  assert.equal(completedStrike({...hit,isCrit:true}),null);
});

test('Uma cena manual por área após as salvaguardas, sem duplicar por alvo',()=>{
  assert.equal(areaStrike('x',undefined,7,'2d4','Fogo'),null);
  assert.equal(areaStrike('x','off',7,'2d4','Fogo'),null);
  assert.equal(areaStrike('x','bow',7,'2d4','Cura'),null);
  assert.equal(areaStrike('x','bow',4,'2d4','Fogo'),null);
  assert.equal(areaStrike('x','bow',5,'2d4','Fogo')?.shot,'bow');
  const c=campaignFixture(),q=new SavePromptQueue();
  const spell:import('../src/shared/types').TacticalSavePrompt={id:'area',kind:'aoe',title:'Chama',
    saveSkillId:'des',saveLabel:'DES',dc:14,damageFormula:'2d4',damageType:'Fogo',rolledRawDamage:6,
    strikeScene:'fireball',targets:['a','b'].map(tokenId=>({tokenId,name:tokenId,type:'character',
      color:'',damageToApply:6,status:'failed',applied:true}))};
  assert.equal(saveStrike({...spell,targets:spell.targets.map(t=>({...t,damageToApply:0}))},c),null);
  q.update(spell);
  q.update({...spell,strikeScene:'shot'});
  const played:string[]=[];
  for(let i=0;i<2;i++)q.update(null,{previousId:spell.id},(_,prompt)=>{
    const cue=saveStrike(prompt,c);
    if(cue)played.push(cue.kind);
  });
  assert.deepEqual(played,['fireball']);
});

test('Cenário da cutscene usa o mapa certo sem transmitir o nome, a arte ou os marcadores',()=>{
  const map=campaignFixture().maps[0];
  for(const place of Object.keys(strikePlaces) as Array<typeof map.themePreset>){
    const stage={...map,themePreset:place,backgroundUrl:'private.png',name:'Segredo',timeOfDay:'day' as const};
    const cue=areaStrike('id','blade',6,'2d4','Corte',stage);
    assert.equal(cue?.place,place);
    assert.equal(JSON.stringify(cue).includes('private.png'),false);
    assert.equal(JSON.stringify(cue).includes('Segredo'),false);
    const custom={...stage,strikeBackdrop:'ocean' as const};
    assert.deepEqual(strikeSetting(custom),{place:'ocean',weather:stage.weather,timeOfDay:'day'});
    assert.equal(stage.themePreset,place);
    assert.equal(cue?.place,place);
  }
  const duplicate={...map,id:'other',tokens:[tokenFixture('shared')],themePreset:'swamp' as const};
  const actual={...duplicate,id:'current',strikeBackdrop:'tavern' as const};
  const attack={id:'id',phase:'damage-result',damageApplied:true,hitSuccess:true,damageType:'Corte',cost:{mapId:actual.id},
    defenderTokenId:'shared',damageFormula:'2d4',damageTotal:7,actionTitle:'Corte'} as CombatDuelState;
  assert.equal(completedStrike(attack,[duplicate,actual])?.place,'tavern');
});

test('cutscene foes use public names or explicit presets and never expose restricted monsters',()=>{
  const c=campaignFixture(),map=c.maps[0],monster=c.compendium.monsters[0];
  map.darknessEnabled=false;
  map.fogEnabled=false;
  const target=tokenFixture('enemy',{name:'Dragão de Cinzas',referenceId:monster.id});
  map.tokens=[target];
  const appearance=()=>sharedFoe(map,target.id,[monster]);
  assert.equal(appearance(),'dragon');
  assert.equal(foeAppearance('Esqueleto Guardião #1'),'skeleton');
  assert.equal(foeAppearance('Orquídea'),'wraith');
  assert.equal(foeAppearance('Loba','constructor' as never),'wolf');
  monster.strikeFoe='slime';
  assert.equal(appearance(),'slime');
  for(const patch of [{isHidden:true},{hideNameFromPlayers:true},{stealthTotal:0},
    {activeConditionIds:['cond-invisivel']},{visibleToCharacterIds:['one']}]){
    map.tokens=[{...target,...patch}];
    assert.equal(appearance(),'wraith');
  }
  map.tokens=[target];
  map.fogEnabled=true;
  map.revealedCells=[];
  assert.equal(appearance(),'wraith');
  map.revealedCells=['2,2'];
  assert.equal(appearance(),'slime');
  map.darknessEnabled=true;
  assert.equal(appearance(),'wraith');
  map.darknessEnabled=false;
  monster.hideNameFromPlayers=true;
  assert.equal(appearance(),'wraith');
});

test('trajes sobrevivem à importação e ao replay sem revelar quem lançou a magia',()=>{
  const c=campaignFixture(),map=c.maps[0],hero=c.characters[0];
  map.darknessEnabled=false;
  map.fogEnabled=false;
  const actor=tokenFixture('actor',{type:'character',referenceId:hero.id});
  map.tokens=[actor];
  const outfit=()=>heroCostume(map,c.characters,hero.id,actor.id);
  assert.deepEqual(outfit(),{});
  for(const look of Object.keys(strikeLooks) as (keyof typeof strikeLooks)[]){
    hero.strikeLook=look;
    assert.equal(normalizeHeroCharacter(hero,c).strikeLook,look);
    assert.deepEqual(outfit(),{heroLook:look,heroTrim:'crimson'});
  }
  hero.strikeLook='rose';
  const replay=areaStrike('area','arcane',6,'2d4','Arcano',map,c.characters,hero.id);
  hero.strikeLook='moon';
  assert.equal(replay?.heroLook,'rose');
  assert.equal(JSON.stringify(replay).includes(hero.id),false);
  assert.deepEqual(heroCostume(map,c.characters,c.characters[1].id,actor.id),{});
  actor.isHidden=true;
  assert.deepEqual(outfit(),{});
  actor.isHidden=false;
  map.tokens.push({...actor,id:'double'});
  assert.deepEqual(heroCostume(map,c.characters,hero.id),{});
  hero.strikeLook='toString' as never;
  assert.equal(normalizeHeroCharacter(hero,c).strikeLook,undefined);
  assert.deepEqual(outfit(),{});
});

test('golpes próximos respeitam a família, a distância, o elemento e a cena escolhida',()=>{
  const base={id:'a',phase:'damage-result',damageApplied:true,hitSuccess:true,damageType:'Corte',
    damageTotal:6,damageFormula:'2d4',isWeaponAttack:true,rangedStrike:false} as CombatDuelState;
  for(const [actionTitle,style] of [['Adaga','dagger'],['Soco','fist'],['Golpe desarmado','fist'],
    ['Martelo de guerra','hammer'],['Maça','hammer'],['Lança','thrust'],['Bastão','staff'],['Machado','axe']]){
    const cue=completedStrike({...base,actionTitle:actionTitle!});
    assert.equal(cue?.melee,style);
    assert.equal(cue?.ranged,false);
    assert.equal(cue?.shot,undefined);
  }
  const items=campaignFixture().compendium.items;
  for(const [melee] of meleeScenes)for(const [kind] of strikeElements){
    const strikeScene=`${melee}-${kind}` as const;
    const expected={id:'a',damage:6,max:8,kind,melee,ranged:false};
    assert.deepEqual(completedStrike({...base,actionTitle:'Soco',strikeScene}),expected);
    const area=areaStrike('a',strikeScene,6,'2d4','Corte');
    assert.equal(area?.melee,melee);
    assert.equal(area?.kind,kind);
  }
  const linked={...base,actionTitle:'Flecha de gelo',weaponItemId:'item-machado-guerra'};
  const cue=completedStrike(linked,[],items);
  assert.equal(cue?.melee,'axe');
  assert.equal(cue?.kind,'frost');
  assert.equal(completedStrike({...linked,strikeScene:'hammer'},[],items)?.melee,'hammer');
  assert.equal(completedStrike({...linked,strikeScene:'spear'},[],items)?.shot,'spear');
  assert.equal(completedStrike({...linked,strikeScene:'off'},[],items),null);
  assert.equal(completedStrike({...base,actionTitle:'Lança',rangedStrike:true})?.shot,'spear');
  assert.equal(completedStrike({...base,actionTitle:'Adaga',rangedStrike:true})?.shot,'throw');
  assert.equal(completedStrike({...base,actionTitle:'Pancada',weaponItemId:'item-cajado-arcano'},[],items)?.melee,'staff');
});

test('as dez magias têm cenas distintas e mantêm a regra de dano e a escolha manual',()=>{
  assert.equal(new Set(spellScenes.map(([,,style])=>style.kind)).size,10);
  const hit={id:'spell',phase:'damage-result',damageApplied:true,hitSuccess:true,damageType:'Arcano',
    rangedStrike:true,actionTitle:'Manifestação',damageTotal:6,damageFormula:'2d4'} as CombatDuelState;
  for(const [key,,style] of spellScenes){
    const cue=completedStrike({...hit,vfxKind:key});
    assert.deepEqual(cue,{id:'spell',damage:6,max:8,...style});
    assert.equal(areaStrike('a',key,5,'2d4','Fogo')?.kind,key);
    assert.equal(areaStrike('a',key,4,'2d4','Fogo'),null);
    assert.equal(completedStrike({...hit,strikeScene:key,isCrit:true}),null);
    assert.equal(completedStrike({...hit,vfxKind:key,strikeScene:'off'}),null);
  }
});

test('replay associa um único filme por acontecimento mesmo quando o dano chega antes do título',()=>{
  const a=areaStrike('first','poison',7,'2d4','Veneno')!;
  const b=areaStrike('second','radiant',7,'2d4','Radiante')!;
  const fields={timestamp:'12:00',actorName:'Oráculo',actorKind:'hero',summary:'Golpe'} as const;
  const row:CombatLogEntry={...fields,id:'damage',category:'damage',eventId:a.id,eventTargetId:'unit'};
  const heading:CombatLogEntry={...fields,id:'first-title',category:'spell',eventId:a.id,eventTargets:[]};
  const save:CombatLogEntry={...fields,id:'save',category:'spell',eventId:b.id,saveResults:[]};
  assert.deepEqual([...chronicleReplays([row],[a])],[[row.id,a]]);
  const bundle=chronicleReplays([{...row,id:'adjustment',correctionOf:'damage'},row,heading,save,
    {...row,id:'focus',concentrationState:'lost'},{...heading,id:'duplicate'}],[b,a]);
  assert.deepEqual([...bundle],[[heading.id,a],[save.id,b]]);
  assert.equal(chronicleReplays([{...row,correctionOf:'damage'}],[a]).size,0);
  assert.equal(chronicleReplays([heading],[b]).size,0);
});

test('fila mantém a ordem dos golpes, ignora duplicados e limita a memória da sessão',()=>{
  const cue=areaStrike('a','fist',6,'2d4','Impacto')!;
  let state=rememberStrike(emptyReels,cue);
  assert.equal(rememberStrike(state,{...cue}),state);
  for(let i=1;i<=5;i++)state=rememberStrike(state,{...cue,id:String(i)});
  assert.deepEqual(state.playing.map(c=>c.id),['a','1','2','3','4','5']);
  assert.deepEqual(state.recent.map(c=>c.id),['5','4','3','2','1','a']);
  for(let i=6;i<=128;i++)state=rememberStrike({...state,playing:[]},{...cue,id:String(i)});
  assert.equal(state.recent.length,120);
  assert.equal(state.recent.at(-1)?.id,'9');
  assert.equal(emptyReels.recent.length,0);
});

test('A defesa guarda o traje visível sem expor nome, ficha ou alvos privados',()=>{
  const c=campaignFixture(),map=c.maps[0],[hero,other]=c.characters;
  hero.strikeLook='nikita';hero.tokenFrameStyle='gold';
  const target=tokenFixture('private-target',{type:'character',referenceId:hero.id,name:'Nome privado'});
  map.tokens=[target];map.fogEnabled=false;map.darknessEnabled=false;
  const hit={id:'duel',phase:'damage-result',damageApplied:true,hitSuccess:true,damageType:'Corte',
    actionTitle:'Espada',defenderCharacterId:hero.id,defenderTokenId:target.id,damageFormula:'2d4',damageTotal:5,isWeaponAttack:true} as CombatDuelState;
  const replay=()=>completedStrike(hit,c.maps,[],[],c.characters);
  const first=replay();
  assert.equal(first?.defenderLook,'nikita');
  assert.equal(first?.defenderTrim,'gold');
  assert.ok(!JSON.stringify(first).includes('private-target')&&!JSON.stringify(first).includes('Nome privado'));
  hero.strikeLook='aurora';
  assert.equal(first?.defenderLook,'nikita');
  assert.equal(replay()?.defenderLook,'aurora');
  hit.defenderCharacterId=other.id;
  assert.equal(replay()?.defenderLook,undefined);
  hit.defenderCharacterId=hero.id;
  for(const mask of [{isHidden:true},{hideNameFromPlayers:true},{visibleToCharacterIds:[hero.id]},
    {stealthTotal:12},{activeConditionIds:['cond-invisivel']}]){
    map.tokens=[{...target,...mask}];
    assert.equal(replay()?.foe,'wraith');
    assert.equal(replay()?.defenderLook,undefined);
    assert.equal(replay()?.defenderTrim,undefined);
  }
  map.tokens=[target,target];
  assert.equal(replay()?.defenderLook,undefined);
  map.tokens=[target];map.fogEnabled=true;map.revealedCells=[];
  assert.equal(replay()?.defenderLook,undefined);
  map.fogEnabled=false;map.darknessEnabled=true;
  assert.equal(replay()?.defenderLook,undefined);
});
