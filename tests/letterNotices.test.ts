import {test} from 'node:test';
import assert from 'node:assert/strict';
import {noticeKey,reconcileNotices} from '../src/services/letterNotices';
import {ownedLetters} from '../src/services/letters';
import {campaignFixture} from './fixtures';

test('Cartas antigas, pilhas divididas e trocas de herói não geram avisos',()=>{
  const c=campaignFixture(),hero=c.characters[0];
  const item={...c.compendium.items[0],type:'Carta' as const,id:'c',letterText:'segredo'};
  const entry={id:'a',itemId:'c',quantity:2,equipped:false};
  hero.inventory=[entry];
  const baseline=reconcileNotices(ownedLetters(hero,[item]));
  assert.deepEqual(baseline.queue,[]);
  assert.ok(!JSON.stringify(baseline).includes('segredo'));
  hero.inventory=[{...entry,quantity:1},{...entry,id:'b',quantity:1}];
  assert.equal(reconcileNotices(ownedLetters(hero,[item]),baseline),baseline);
  assert.equal(new Set([noticeKey('a','b','c'),noticeKey('a','b','d'),noticeKey('a','c','c'),noticeKey('b','b','c')]).size,4);
});

test('Avisos sobrevivem à volta, sem duplicar uma carta ou manter cartas devolvidas',()=>{
  const mail=new Map<string,{quantity:number}>();
  const baseline=reconcileNotices(mail);
  mail.set('b',{quantity:1});
  const first=reconcileNotices(mail,baseline);
  mail.set('a',{quantity:2});
  mail.set('b',{quantity:2});
  const back=reconcileNotices(mail,JSON.parse(JSON.stringify(first)));
  assert.deepEqual(back.queue,['b','a']);
  mail.delete('b');
  assert.deepEqual(reconcileNotices(mail,back).queue,['a']);
});
