import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseNotes,backupNotes,additions,findNotes} from '../src/shared/notebook';

const sample={id:'a',title:'Passagem',content:'A estátua indica o caminho.',updatedAt:1730000000000};
test('Cópias de cadernos não levam chaves do herói e conservam o conteúdo',()=>{
  const backup=backupNotes([sample]);
  const [note]=parseNotes(backup,true);
  assert.notEqual(note.id,sample.id);
  assert.deepEqual({...note,id:'a'},sample);
  assert.throws(()=>parseNotes(JSON.stringify([sample]),true));
  assert.throws(()=>parseNotes(JSON.stringify([sample,{...sample,content:null}])));
  assert.throws(()=>parseNotes('{"incompleto":'));
});
test('Pesquisa e mesclagem preservam notas de mesmo nome com versões diferentes',()=>{
  const updated={...sample,content:'A ponte caiu.'};
  assert.deepEqual(additions([sample],[sample,updated,updated]),[updated]);
  assert.equal(findNotes([sample,updated],'ESTATUA pass')[0].note,sample);
  assert.equal(findNotes([sample,updated],'outra').length,0);
  const [first,second]=parseNotes(JSON.stringify([sample,updated]));
  assert.notEqual(first.id,second.id);
});
