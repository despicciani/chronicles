import assert from 'node:assert/strict';
import {test} from 'node:test';
import {campaignFixture} from './fixtures';
import {reportReturn} from '../src/shared/sessionRecovery';
import type {RollLogEntry} from '../src/shared/types';

function roll(id:string):RollLogEntry {
  return {id,timestamp:'',rollerName:'GM',rollerRole:'gm',title:'Teste',formula:'1d6',
    individualRolls:[],total:3,isSecret:false,details:''};
}

test('Reconexão compara o mesmo herói, ignora a ordem das fichas e conta as novas rolagens por ID',()=>{
  const before=campaignFixture();
  before.characters[0].ownerPlayerId='a';
  before.rollLog=[roll('1'),roll('2')];
  const after=structuredClone(before);
  after.characters[0].hp-=3;
  after.characters[0].mp+=2;
  after.characters[1].hp-=6;
  after.characters.reverse();
  after.rollLog=[roll('3'),roll('1')];
  const report=reportReturn(before,after,'player','a');
  assert.ok(report.phase==='back');
  assert.deepEqual(report.changes,['−3 PV','+2 mana','1 nova rolagem']);
  const gm=reportReturn(before,after,'gm','a');
  assert.ok(gm.phase==='back');
  assert.deepEqual(gm.changes,['1 nova rolagem']);
});

test('Troca de herói durante a queda não cria dano fictício nem expõe recursos de outro jogador',()=>{
  const before=campaignFixture();
  before.characters[0].ownerPlayerId='a';
  const after=structuredClone(before);
  after.characters[0].ownerPlayerId='b';
  after.characters[0].hp=0;
  const detached=reportReturn(before,after,'player','a');
  assert.ok(detached.phase==='back');
  assert.deepEqual(detached.changes,['Herói desvinculado']);
  after.characters[1].ownerPlayerId='a';
  const assigned=reportReturn(before,after,'player','a');
  assert.ok(assigned.phase==='back');
  assert.deepEqual(assigned.changes,[after.characters[1].name]);
});
