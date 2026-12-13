import assert from 'node:assert/strict';
import {test} from 'node:test';
import {campaignFixture,tokenFixture} from './fixtures';
import {practiceArea} from '../src/shared/areaPractice';
import {tokenSaveBonus} from '../src/shared/tacticalSaves';
import {compareTargets,practiceSight,practiceTarget,practiceSheet,rehearse} from '../src/shared/abilityRehearsal';
import {validDiceFormula,buildMonsterAttackFromAbility} from '../src/shared/rulesEngine';
import type {AbilityDef} from '../src/shared/types';

const a:AbilityDef={name:'Fagulha',id:'spark',category:'Magia',duration:'',description:'',actionType:'Padrão',costMp:2,
  attackFormula:'1d20 + INT',damageFormula:'2d8 + 3',damageType:'Fogo',range:'18m'};
test('practice uses actual linked monster bonus, crit dice, and never changes the sheet',t=>{
  const c=campaignFixture();
  const monster=c.compendium.monsters[0];
  const token=tokenFixture('mob',{referenceId:monster.id});
  monster.attacks=[buildMonsterAttackFromAbility(a,7)];
  c.compendium.abilities=[a];
  const before=JSON.stringify(c);
  const sheet=practiceSheet(c,a,{token})!;
  assert.equal(sheet.attack,'1d20 + 7');
  t.mock.method(Math,'random',()=>.999);
  const hit=rehearse(sheet,40,0,'normal');
  assert.equal(hit.check?.total,27);
  assert.equal(hit.total,35);
  assert.equal(hit.critical,true);
  assert.equal(JSON.stringify(c),before);
});
test('private save rounds down, respects no damage on success and natural one',t=>{
  const c=campaignFixture();
  const ability={...a,attackFormula:'',saveDcFormula:'16',saveSkillId:c.compendium.skills[0].id,damageFormula:'9'};
  const sheet=practiceSheet(c,ability,{hero:c.characters[0]})!;
  let random=0.999;
  t.mock.method(Math,'random',()=>random);
  assert.equal(rehearse(sheet,10,-20,'normal').total,4);
  assert.equal(rehearse({...sheet,half:false},10,2,'normal').total,0);
  random=0;
  assert.equal(rehearse(sheet,10,50,'normal').total,9);
});
test('the editor rejects oversized dice pools and impossible face counts',()=>{
  for(const value of ['0d6','101d6','60d6+41d4','2d10001','999999999999999d20'])assert.equal(validDiceFormula(value),false);
  assert.equal(validDiceFormula('1 d 20 + 99d10000 + @FOR'),true);
});

test('practice shares damage, rolls separate saves, then halves before resistance and ward',t=>{
  const c=campaignFixture();
  const [first,second]=c.characters;
  Object.assign(first,{damageResistances:['Fogo'],tempHp:2,hp:10});
  Object.assign(second,{damageVulnerabilities:['Fogo'],hp:8});
  const spell=practiceSheet(c,{...a,attackFormula:'',saveSkillId:'reflexos',saveDcFormula:'14',damageFormula:'1d20'}, {hero:first})!;
  const targets=[first,second].map(h=>practiceTarget(c,tokenFixture(h.id,{type:'character',referenceId:h.id}),spell));
  const values=[.999,.70,0];
  t.mock.method(Math,'random',()=>values.shift()??0);
  const [one,two]=compareTargets(spell,targets,'normal');
  assert.equal(one.roll.damage?.total,15);
  assert.equal(two.roll.damage,one.roll.damage);
  assert.equal(one.roll.total,7);
  assert.equal(one.finalAmount,3);assert.equal(one.absorbed,2);assert.equal(one.after,9);
  assert.equal(two.finalAmount,30);assert.equal(two.after,0);
  assert.equal(first.tempHp,2);assert.equal(first.hp,10);assert.equal(second.hp,8);
});
test('linked save attributes use creature saves, then attribute modifiers',()=>{
  const c=campaignFixture(),mon=c.compendium.monsters[0];
  const token=tokenFixture('x',{referenceId:mon.id});
  c.compendium.skills.push({id:'breath',name:'Fôlego',defaultAttributeId:'con',isSavingThrow:true});
  mon.saves.fort=7;
  assert.equal(tokenSaveBonus(c,token,'breath'),7);
  assert.equal(tokenSaveBonus(c,token,'fortitude'),7);
  assert.equal(tokenSaveBonus(c,token,'missing'),0);
  const npc={...c.npcs[0],id:'n',attributes:{con:6},saves:undefined};
  c.npcs=[npc];
  assert.equal(tokenSaveBonus(c,{...token,type:'npc',referenceId:'n'},'breath'),-2);
});
test('healing respects the cap and cannot revive dead heroes',()=>{
  const c=campaignFixture(),h=c.characters[0];
  const sheet=practiceSheet(c,{...a,damageType:'Cura',damageFormula:'25'}, {hero:h})!;
  const t=practiceTarget(c,tokenFixture('h',{type:'character',referenceId:h.id}),sheet);
  const [living,dead]=compareTargets(sheet,[{...t,hp:t.maxHp-1},{...t,hp:0,dead:true}],'normal');
  assert.equal(living.after,t.maxHp);assert.equal(dead.after,0);assert.equal(dead.blockedHeal,true);
});

test('positioned rehearsals use live walls, doors, blockers, reach and altitude without changing tokens',()=>{
  const c=campaignFixture(),map=c.maps[0],hero=c.characters[0];
  const archer=tokenFixture('a',{x:1,y:2,type:'character',referenceId:hero.id});
  const foe=tokenFixture('b',{x:6,y:2,defense:14});
  const sheet=practiceSheet(c,{...a,range:'9m'}, {hero})!;
  map.tokens=[archer,foe];map.gmMarkers=[];
  const aim=()=>practiceSight(map,archer,foe,sheet,1.5)!;
  map.terrainCells={'3,2':'wall'};map.wallMeta={};
  assert.match(aim().blocked!,/Parede/);
  assert.equal(compareTargets(sheet,[practiceTarget(c,foe,sheet,aim())],'normal').length,0);
  map.gmMarkers=[{id:'door',kind:'door',x:3,y:2,doorState:'open'} as NonNullable<typeof map.gmMarkers>[number]];
  assert.equal(aim().blocked,undefined);
  map.terrainCells={'2,2':'cover','4,2':'cover'};
  assert.equal(practiceTarget(c,foe,sheet,aim()).armor,19);
  map.terrainCells={};
  map.tokens.push(tokenFixture('shield',{x:4,y:2}));
  assert.equal(aim().cover,2);
  map.tokens[2].isHidden=true;
  assert.equal(aim().cover,0);
  foe.elevationMeters=12;
  assert.match(aim().blocked!,/Fora de alcance/);
  assert.equal(aim().steps,8);
  assert.equal(foe.defense,14);
  assert.equal(practiceSight(map,archer,foe,practiceSheet(c,{...a,aoeShape:'sphere'},{hero})!,1.5),undefined);
});

test('area rehearsal rotates a cone and a line around the chosen origin and uses center hits',()=>{
  const c=campaignFixture(),map=c.maps[0],source=tokenFixture('s',{type:'character',x:4,y:4,referenceId:c.characters[0].id});
  c.settings.gridSquareMeters=1;
  map.terrainCells={};map.wallMeta={};map.gmMarkers=[];
  map.tokens=[source,tokenFixture('east',{x:7,y:4}),tokenFixture('south',{x:4,y:7}),tokenFixture('near',{x:6,y:5}),tokenFixture('hidden',{x:5,y:4,isHidden:true})];
  const area=practiceSheet(c,{...a,aoeShape:'cone',aoeSizeMeters:4,aoeTargetFilter:'exclude-caster'},{hero:c.characters[0]})!.area!;
  const targets=(aoeShape:typeof area.aoeShape,angle:number)=>practiceArea(c,map,source,{...area,aoeShape},{x:4.4,y:4.6,angle},false).hits.map(t=>t.id);
  assert.deepEqual(targets('cone',0),['east','near']);
  assert.deepEqual(targets('cone',90),['south']);
  assert.deepEqual(targets('line',0),['east']);
  assert.deepEqual(targets('line',90),['south']);
  assert.deepEqual(targets('cube',90),['near']);
  assert.deepEqual(targets('sphere',0),[]);
});
test('private area honors allies, player range and wall shadow even on free placement',()=>{
  const c=campaignFixture(),map=c.maps[0],source=tokenFixture('s',{type:'character',x:1,y:1,referenceId:c.characters[0].id});
  c.settings.gridSquareMeters=1;
  map.wallMeta={};map.terrainCells={'9,1':'wall'};map.gmMarkers=[];
  map.tokens=[source,tokenFixture('ally',{x:8,y:2,faction:'ally'}),tokenFixture('guard',{x:8,y:3}),tokenFixture('protected',{x:10,y:1})];
  const area=practiceSheet(c,{...a,range:'3m',aoeShape:'sphere',aoeSizeMeters:6,aoeTargetFilter:'exclude-allies'},{hero:c.characters[0]})!.area!;
  const point={x:8.5,y:1.5,angle:0};
  const blocked=practiceArea(c,map,source,area,point,false);
  assert.equal(blocked.placement.problem,'range');
  assert.equal(blocked.hits.length,0);
  const free=practiceArea(c,map,source,area,point,true);
  assert.deepEqual(free.hits.map(t=>t.id),['guard']);
  assert.deepEqual(free.excluded.map(t=>t.reason),['Aliado','Parede']);
});

test('landing practice moves only the projected caster before resolving departure and arrival',()=>{
  const c=campaignFixture(),map=c.maps[0],h=c.characters[0];
  c.settings.gridSquareMeters=1;
  const caster=tokenFixture('caster',{type:'character',referenceId:h.id,x:1,y:1});
  map.tokens=[caster,tokenFixture('old',{x:2,y:1}),tokenFixture('new',{x:8,y:2})];
  map.terrainCells={};map.gmMarkers=[];map.fogEnabled=false;map.elementalSurfaces={'8,1':'acid'};
  const area=practiceSheet(c,{...a,isTeleport:true,aoeShape:'sphere',aoeSizeMeters:4},{hero:h})!.area!;
  const point={x:8.5,y:1.5,angle:150};
  const original=JSON.stringify(c);
  const departure=practiceArea(c,map,caster,area,point,false);
  assert.deepEqual(departure.hits.map(t=>t.id),['old']);
  assert.equal(departure.angle,0);
  assert.match(departure.hazard!,/Ácido/);
  const arrival=practiceArea(c,map,caster,{...area,teleportAoeOrigin:'arrival'},point,false);
  assert.deepEqual(arrival.hits.map(t=>t.id),['caster','new']);
  assert.equal(arrival.hits[0].x,8);
  assert.equal(JSON.stringify(c),original);
  const occupied=practiceArea(c,map,caster,area,{...point,y:2},true);
  assert.match(occupied.landing!.reason!,/ocupado/);
  assert.equal(occupied.hits.length,0);
  map.fogEnabled=true;map.revealedCells=[];
  assert.equal(practiceArea(c,map,caster,area,point,false).blocked,true);
  assert.equal(practiceArea(c,map,caster,area,point,true).blocked,false);
  map.terrainCells={'5,1':'wall'};
  assert.equal(practiceArea(c,map,caster,area,point,true).blocked,true);
  assert.equal(practiceArea(c,map,caster,{...area,teleportRequiresSight:false},point,true).blocked,false);
});

test('ground reaction crosses spell boundary but ignores hidden, flying and defeated tokens',()=>{
  const c=campaignFixture(),map=c.maps[0],source=tokenFixture('s',{x:4,y:4});
  c.settings.gridSquareMeters=1;
  map.terrainCells={};map.wallMeta={};map.gmMarkers=[];
  map.tokens=[source,tokenFixture('fly',{x:5,y:4,elevationMeters:1}),tokenFixture('out',{x:6,y:4}),
    tokenFixture('secret',{x:7,y:4,isHidden:true}),tokenFixture('down',{x:8,y:4,hp:0})];
  map.elementalSurfaces={'4,4':'water','5,4':'water','6,4':'water','7,4':'water','8,4':'water','9,5':'water'};
  const area=practiceSheet(c,{...a,damageType:'Frio',aoeShape:'sphere',aoeSizeMeters:2,aoeTargetFilter:'exclude-caster'},{hero:c.characters[0]})!.area!;
  const before=JSON.stringify(map);
  const result=practiceArea(c,map,source,area,{x:4.5,y:4.5,angle:0},false);
  assert.deepEqual(result.reaction?.tokens.map(t=>t.id),['s','out']);
  assert.ok(!result.hits.includes(source));
  assert.equal(result.overlay['8,4'],'ice');
  assert.equal(result.overlay['9,5'],undefined);
  assert.equal(JSON.stringify(map),before);
});
test('paint precedes reaction, respects wall shadows and never applies on blocked casts',()=>{
  const c=campaignFixture(),map=c.maps[0],source=tokenFixture('s',{x:4,y:4});
  c.settings.gridSquareMeters=1;
  map.tokens=[source];map.wallMeta={};map.terrainCells={'5,4':'wall'};map.gmMarkers=[];
  map.elementalSurfaces={'4,4':'ice'};
  const area=practiceSheet(c,{...a,range:'3m',createsSurface:'acid',aoeShape:'sphere',aoeSizeMeters:6},{hero:c.characters[0]})!.area!;
  const result=practiceArea(c,map,source,area,{x:4.5,y:4.5,angle:0},false);
  assert.equal(result.overlay['4,4'],'fire');
  assert.equal(result.overlay['5,4'],undefined);
  assert.equal(result.overlay['6,4'],undefined);
  assert.equal(result.exposure[0].token,source);
  assert.deepEqual(practiceArea(c,map,source,area,{x:4.5,y:10.5,angle:0},false).overlay,{});
  assert.deepEqual(map.elementalSurfaces,{'4,4':'ice'});
});
