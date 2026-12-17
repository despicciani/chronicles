import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSessionStats} from '../src/shared/sessionStats';

import {campaignGroups,type Segment} from '../src/shared/campaignHistory';

test('Separa campanhas e ordena trechos antigos e reconexões',()=>{
  const part=(session:string,started:number,links:string[],campaign?:string):Segment=>({session,started,links,campaign,stream:String(started),partial:false});
  const list=[part('B',4,[],'c'),part('X',5,['a'],'other'),part('A',2,['a']),part('A',3,[]),part('C',1,['a'],'c'),part('Y',6,[])];
  assert.deepEqual(campaignGroups(list,'4').map(g=>g.map(p=>p.started)),[[1],[2,3],[4]]);
});

test('O acumulado elimina repetições, ignora intervalos e soma saldos registrados',()=>{
  const all=createSessionStats();
  for(const at of [10,100]){
    all.boundary();
    all.add({kind:'start',at,data:{}});
    all.add({kind:'snapshot',at,data:{'hero/a':{xp:at,gold:at}}});
    all.add({kind:'outcome',at,data:{id:'o',hpChange:-4}});
    all.add({kind:'delta',at:at+5,data:{'hero/a':{xp:at+20,gold:at-1}}});
  }
  const stats=all.finish();
  assert.deepEqual([stats.total.damage,stats.elapsed,stats.heroes[0].xp,stats.heroes[0].gold],[4,10,40,-2]);
});

test('Sorte por herói usa faces mantidas, sem bônus ou críticos automáticos e sem duplicar recibos',()=>{
  const {add,finish}=fixture();
  const hit={id:'attack',hero:'a',natural:12,total:20,crit:true,dice:[[20,20,true],[20,12,false]]};
  add('roll',hit);add('roll',hit);
  add('roll',{id:'pool',hero:'a',faces:[20,1,0,21,2.5],natural:20});
  add('roll',{id:'challenge',hero:'b',natural:1,role:'gm'});
  add('roll',{id:'old',natural:20});
  add('duel',{id:'d',hero:'a',attack:20,natural:12,hit:true,critical:true});
  const s=finish();
  assert.deepEqual(s.heroes.map(h=>[h.d20Count,h.d20Sum,h.twenties,h.ones]),[[3,33,1,1],[1,1,0,1]]);
  assert.equal(s.faces[19],2);
  assert.equal(s.faces[0],2);
});
function fixture(){
  const stats=createSessionStats();
  const add=(kind:string,data:object,at=1)=>stats.add({kind,data,at,map:'m'});
  add('start',{});
  add('snapshot',{'hero/a':{xp:5,gold:10},'hero/b':{},'map/m/token/t':{type:'character',ref:'a'},'map/n/token/t':{type:'character',ref:'b'},'actor/u':{hero:'b'}});
  return {add,finish:stats.finish};
}
test('Atribui o impacto revisado uma vez, sem contar preparação nem ajuste separado',()=>{
  const {add,finish}=fixture();
  const d={actor:'t',action:'golpe',attack:23,hit:true,critical:true};
  add('duel.close',{...d,id:'cancel',phase:'ready-attack'});
  add('duel',{...d,id:'pending',phase:'rolling-attack'});
  add('duel',{...d,id:'d',phase:'attack-result'});
  add('duel.close',{...d,id:'d',phase:'damage-result'});
  add('outcome',{id:'o',event:'d',target:'u',impact:{hpChange:-12}});
  add('outcome',{id:'o',event:'d',target:'u',impact:{hpChange:-5,tempChange:-2,revision:1}});
  add('outcome',{id:'o',event:'d',hpChange:-12});
  add('outcome',{id:'cor',event:'d',hpChange:7,correction:'o'});
  add('outcome',{id:'heal',target:'u',hpChange:3});
  add('outcome',{id:'hidden',event:'d',target:'z'});
  add('delta',{'hero/a':{xp:30,gold:7}});
  const s=finish({golpe:'Golpe'});
  assert.deepEqual([s.total.attacks,s.total.crits,s.total.hits,s.total.damage,s.total.healing],[1,1,1,5,3]);
  assert.deepEqual(s.heroes.map(h=>[h.damage,h.received,h.absorbed,h.restored]),[[5,0,0,0],[0,5,2,3]]);
  assert.deepEqual([s.skills[0].name,s.skills[0].damage,s.heroes[0].xp,s.heroes[0].gold],['Golpe',5,25,-3]);
});
test('Área conta um uso, vários impactos, salvaguardas finais e duração sem pausas',()=>{
  const {add,finish}=fixture();
  const cast={kind:'aoe',source:'t',id:'cast',action:'fogo'};
  add('save',{...cast,targets:[{token:'u',status:'failed'}]});
  add('save',{...cast,targets:[{token:'u',status:'passed'},{token:'v',status:'failed'}]});
  add('outcome',{id:'a',event:'cast',target:'u',hpChange:-3});
  add('outcome',{id:'b',event:'cast',target:'v',hpChange:-6});
  add('roll',{id:'r',natural:20});add('roll',{id:'r',natural:20});
  add('pause',{},101);add('resume',{},210);add('end',{},310);
  const s=finish();
  assert.deepEqual([s.total.uses,s.total.attacks,s.skills[0].damage,s.total.passed,s.total.failed,s.heroes[1].passed],[1,0,9,1,1,1]);
  assert.deepEqual([s.elapsed,s.faces[19],s.rolls],[200,1,1]);
});
