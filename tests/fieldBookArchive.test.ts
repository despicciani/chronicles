import {test} from 'node:test';
import assert from 'node:assert/strict';
import {restoreBook,encodeBook,decodeBook} from '../src/utils/fieldBookArchive';
const owner={campaign:'m',role:'player',hero:'a'};
const row={clue:{id:'1',title:'Selo',sentAt:'12:01',imageUrl:'/uploads/seal.png'},note:'Cinzas',saved:1,quest:'q'};
const original={tracking:'q',evidence:[row]};
const text=encodeBook(owner,original);
test('private book requires same campaign, hero and role',()=>{
  for(const mismatch of [{role:'gm'},{campaign:'x'},{hero:'b'}])assert.throws(()=>decodeBook(text,{...owner,...mismatch}));
  assert.equal(decodeBook(text,owner).evidence[0].clue.imageUrl,row.clue.imageUrl);
});
test('reject damaged or duplicate records and skip unsafe links',()=>{
  for(const input of ['invalid','{}',text.replace('"Cinzas"','{}'),encodeBook(owner,{evidence:[row,row]})])assert.throws(()=>decodeBook(input,owner));
  for(const url of ['https://example.org/a.png','file:///folder','/uploads/../a.png']){
    const decoded=decodeBook(text.replace(row.clue.imageUrl,url),owner);
    assert.equal(decoded.omitted,1);assert.equal(decoded.evidence[0].clue.imageUrl,undefined);
  }
});
test('optional note merge is repeatable and protects local tracking and quest',()=>{
  const copy=decodeBook(text,owner);
  const current={tracking:'local',evidence:[{...row,quest:'current',note:'altar'}]};
  assert.deepEqual(restoreBook(current,copy,false),current);
  const result=restoreBook(current,copy,true);
  assert.equal(result.evidence[0].note,'altar\n\nCinzas');
  assert.equal(result.evidence[0].quest,'current');assert.equal(result.tracking,'local');
  assert.deepEqual(restoreBook(result,copy,true),result);
});
