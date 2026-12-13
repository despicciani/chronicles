import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {crossPassage} from '../src/shared/passage';
import {planTravel,travelers,travelParty} from '../src/shared/partyTravel';
import {resolveViewedMapId} from '../src/shared/rulesEngine';

function fixture(){
  const c=campaignFixture();
  const [src,other,dst]=c.maps;
  const [a,b,k]=c.characters;
  c.activeMapId=src.id;
  const hero=(id:string)=>tokenFixture(id,{referenceId:id,type:'character'});
  src.tokens=[hero(a.id),hero(k.id)];
  other.tokens=[hero(b.id)];
  dst.tokens=[];
  dst.terrainCells={};
  dst.gmMarkers=[];
  const ids=[a.id,b.id];
  const plan=()=>planTravel(c,dst.id,ids,{x:1,y:1},'token-map');
  return {c,src,other,dst,ids,plan};
}

test('Viagem de duas origens preserva os demais jogadores e não altera o original',()=>{
  const {c,dst,ids,plan}=fixture();
  const before=structuredClone(c);
  const {command}=plan();
  const next=travelParty(c,command);
  assert.deepEqual(c,before);
  assert.equal(next.activeMapId,dst.id);
  for(const id of ids)assert.equal(resolveViewedMapId(next,'player',id),dst.id);
  assert.equal(resolveViewedMapId(next,'player',c.characters[2].id),c.activeMapId);
  assert.equal(travelers(next,dst.id).length,1);
  assert.throws(()=>travelParty(next,command));
});

test('Sem espaço ou com chegada alterada ninguém atravessa',()=>{
  const {c,dst,plan}=fixture();
  const {command}=plan();
  dst.tokens=[tokenFixture('hidden',{x:1,y:1,isHidden:true})];
  const before=structuredClone(c);
  assert.throws(()=>travelParty(c,command),/chegada mudou/);
  assert.deepEqual(c,before);
  dst.gridWidth=2;
  dst.gridHeight=2;
  dst.terrainCells={'0,1':'wall','0,0':'wall'};
  assert.throws(plan,/espaço/);
});

test('A previsão evita toda a superfície de um herói grande e respeita a escolha de entrar no perigo',()=>{
  const {c,dst,src,ids,plan}=fixture();
  src.tokens[0].size=2;
  dst.elementalSurfaces={'2,2':'fire','0,1':'ice','1,0':'acid'};
  const {placed}=plan();
  for(const t of placed)for(let dx=0;dx<t.size;dx++)for(let dy=0;dy<t.size;dy++)
    assert.ok(!dst.elementalSurfaces[(t.x+dx)+','+(t.y+dy)]);
  const forced=planTravel(c,dst.id,ids,{x:1,y:1},'token-map',false);
  assert.equal(forced.placed[0].x,1);
  assert.equal(forced.placed[0].y,1);
  assert.deepEqual(travelParty(c,forced.command).maps[2].terrainCells,{});
});

test('Chegadas preservam a altitude e não empilham duas miniaturas voadoras na mesma altura',()=>{
  const {src,other,dst,plan}=fixture();
  src.tokens[0].elevationMeters=3;
  other.tokens[0].elevationMeters=3;
  dst.tokens=[tokenFixture('ground',{x:1,y:1})];
  const {placed:[a,b]}=plan();
  assert.deepEqual([a.x,a.y,a.elevationMeters],[1,1,3]);
  assert.notDeepEqual([b.x,b.y],[1,1]);
});

test('Um herói duplicado que ficou para trás continua vendo o mapa dele',()=>{
  const {c,dst,src,plan}=fixture();
  const [a,k]=src.tokens;
  dst.tokens=[{...a,id:'other-a'},{...k,id:'other-k'}];
  const next=travelParty(c,plan().command);
  assert.equal(next.maps.flatMap(m=>m.tokens).filter(t=>t.referenceId===a.referenceId).length,1);
  assert.equal(resolveViewedMapId(next,'player',k.referenceId),src.id);
  assert.equal(next.maps.flatMap(m=>m.tokens).filter(t=>t.referenceId===k.referenceId).length,2);
});

test('Chegada em encontro pausado retoma o turno, inclui os viajantes e limpa a iniciativa da origem',()=>{
  const {c,src,dst,plan}=fixture();
  const guard=tokenFixture('guard',{x:5,y:5});
  dst.tokens=[guard];
  const actor=(tokenId:string)=>({
    id:'cb-'+tokenId,tokenId,type:'monster' as const,name:tokenId,hp:6,maxHp:7,defense:14,
    speedMeters:8,remainingMoveMeters:2,actionAvailable:false,actionsRemaining:0,bonusActionAvailable:false,
    reactionAvailable:false,isHidden:false,color:'#fff',effects:[],initiative:11
  });
  c.combat={active:true,round:2,currentTurnIndex:0,combatants:src.tokens.map(t=>actor(t.id))};
  c.pausedMapCombats={[dst.id]:{active:true,round:7,currentTurnIndex:0,combatants:[actor(guard.id)]}};
  const after=travelParty(c,plan().command);
  const active=after.combat.combatants[after.combat.currentTurnIndex];
  assert.equal(after.combat.round,7);
  assert.equal(after.combat.combatants.length,3);
  assert.deepEqual(active,actor(guard.id));
  assert.equal(after.pausedMapCombats?.[src.id].combatants.length,1);
  assert.equal(after.pausedMapCombats?.[src.id].combatants[0].tokenId,src.tokens[1].id);
});

test('Radar conserva a mesa do mestre, separa o viajante e recusa reenvio',()=>{
  const {c,src,dst,ids}=fixture();
  const {command}=planTravel(c,dst.id,[ids[0]],{x:2,y:2},'radar');
  const next=travelParty(c,command);
  assert.equal(next.activeMapId,src.id);
  assert.equal(resolveViewedMapId(next,'player',ids[0]),dst.id);
  assert.equal(resolveViewedMapId(next,'player',c.characters[2].id),src.id);
  assert.throws(()=>travelParty(next,command));
  assert.throws(()=>planTravel(c,dst.id,ids,{x:2,y:2},'radar'));
});
test('Radar cria só uma miniatura a partir da ficha mais recente e recusa uma origem alterada',()=>{
  const {c,src,dst,ids}=fixture();
  const old=src.tokens.shift()!;
  const {command}=planTravel(c,dst.id,[ids[0]],{x:1,y:1},'radar');
  c.characters[0].hp=4;
  const next=travelParty(c,command);
  assert.equal(next.maps.find(m=>m.id===dst.id)?.tokens[0].hp,4);
  assert.equal(next.characters[0].tokenMapId,dst.id);
  assert.throws(()=>planTravel(next,dst.id,[ids[0]],{x:1,y:1},'radar'));
  src.tokens.push(old);
  assert.throws(()=>travelParty(c,command),/chegada mudou/);
});

test('A reserva do segundo viajante vem antes da escolha automática sem mudar a numeração',()=>{
  const {c,dst,ids}=fixture();
  const anchor={x:3,y:3};
  const plan=planTravel(c,dst.id,ids,anchor,'token-map',true,[{heroId:ids[1],...anchor}]);
  assert.deepEqual(plan.placed.map(t=>t.referenceId),ids);
  assert.deepEqual(plan.placed.map(t=>t.x===3&&t.y===3),[false,true]);
  const next=travelParty(c,plan.command);
  assert.deepEqual(next.maps.find(m=>m.id===dst.id)?.tokens.map(t=>t.referenceId),ids);
  dst.tokens.push(tokenFixture('novo',{x:3,y:3,isHidden:true}));
  const before=structuredClone(c);
  assert.throws(()=>travelParty(c,plan.command),/indisponível/);
  assert.deepEqual(c,before);
});
test('A formação considera todas as casas da miniatura, as bordas e as superfícies',()=>{
  const {c,src,dst,ids}=fixture();
  src.tokens[0].size=2;
  const pin={heroId:ids[0],x:2,y:2};
  const plan=(spots:typeof pin[],avoid=true)=>planTravel(c,dst.id,ids,{x:4,y:4},'follow-gm',avoid,spots);
  assert.throws(()=>plan([pin,{heroId:ids[1],x:3,y:3}]),/indisponível/);
  assert.throws(()=>plan([{...pin,x:dst.gridWidth-1}]),/indisponível/);
  assert.throws(()=>plan([pin,pin]),/reservadas/);
  assert.throws(()=>plan([{...pin,heroId:'ausente'}]),/reservadas/);
  assert.throws(()=>plan([{...pin,y:2.3}]),/reservadas/);
  dst.elementalSurfaces={'3,3':'fire'};
  assert.throws(()=>plan([pin]),/indisponível/);
  assert.equal(plan([pin],false).placed[0].x,2);
});

import {readFormations,rotateFormation,shiftFormation} from '../src/components/stage/travelFormations';

test('Giro de uma formação respeita a área das miniaturas e quatro giros restauram o início',()=>{
  const origin={x:5,y:6};
  const spots=[{heroId:'grande',x:6,y:7},{heroId:'pequeno',x:3,y:6}];
  const sizes=new Map([['grande',2],['pequeno',1]]);
  let rotated=rotateFormation(spots,origin,sizes);
  assert.deepEqual(rotated,[{heroId:'grande',x:3,y:7},{heroId:'pequeno',x:5,y:4}]);
  for(let i=0;i<3;i++)rotated=rotateFormation(rotated,origin,sizes);
  assert.deepEqual(rotated,spots);
  assert.deepEqual(shiftFormation(spots,origin,{x:0,y:0}),[{heroId:'grande',x:1,y:1},{heroId:'pequeno',x:-2,y:0}]);
});
test('Formações locais ignoram dados inválidos sem descartar modelos íntegros',()=>{
  const valid={name:'Sentinelas',spots:[{heroId:'h',x:-1,y:0}]};
  assert.deepEqual(readFormations(JSON.stringify([valid,null,{name:'fora',spots:[null]},
    {name:'dupla',spots:[...valid.spots,...valid.spots]}])),[valid]);
  assert.deepEqual(readFormations('incompleto'),[]);
});

test('Passagem recusa herói distante, em voo, sem descoberta ou com saída removida',()=>{
  const {c,src,dst,ids:[id]}=fixture();
  const gate={id:'gate',kind:'secret' as const,x:2,y:2,title:'Entrada',targetMapId:dst.id,targetMarkerId:'exit',revealed:false};
  src.gmMarkers=[gate];
  dst.gmMarkers=[{id:'exit',kind:'secret',x:5,y:4,title:'Saída',revealed:false}];
  const cross=()=>crossPassage(c,{sourceMapId:src.id,targetMapId:dst.id,markerId:'gate',tokenId:id},id);
  assert.throws(cross,/indisponível/);
  src.gmMarkers[0].visibleToCharacterIds=[id];
  const token=src.tokens[0];
  token.x=8;
  assert.throws(cross,/Aproxime/);
  token.x=3;
  token.elevationMeters=2;
  assert.throws(cross,/Aproxime/);
  token.elevationMeters=0;
  const next=cross();
  assert.equal(next.maps[2].tokens[0].x,5);
  assert.equal(next.maps[2].tokens[0].y,4);
  dst.gmMarkers=[];
  assert.throws(cross,/conexão/);
});

test('Travessia do grupo exclui outras origens e revalida o vínculo',()=>{
  const {c,src,dst,ids}=fixture();
  src.gmMarkers=[{id:'gate',kind:'secret',x:2,y:2,title:'Entrada',targetMapId:dst.id,revealed:false}];
  const plan=(heroes:string[])=>planTravel(c,dst.id,heroes,{x:1,y:1},'token-map',true,[],{sourceId:src.id,markerId:'gate'});
  assert.throws(()=>plan(ids),/grupo mudou/);
  const {command}=plan(ids.slice(0,1));
  src.gmMarkers=[];
  assert.throws(()=>travelParty(c,command),/grupo mudou/);
});
