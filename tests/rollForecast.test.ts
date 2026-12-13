import {test} from 'node:test';
import assert from 'node:assert/strict';
import {forecast,oddsText} from '../src/shared/rollForecast';

test('roll forecasts use the first positive individual d20, matching the actual die pool',()=>{
  for(const mode of ['normal','advantage','disadvantage'] as const){
    let hits=0,sum=0;
    for(let a=1;a<=20;a++)for(let b=1;b<=20;b++)for(let c=1;c<=4;c++)for(let d=1;d<=6;d++){
      const roll=(mode==='normal'?a:mode==='advantage'?Math.max(a,b):Math.min(a,b))+c-d+2;
      if(roll>=15)hits++;
      sum+=roll;
    }
    const result=forecast('1d20 + d4 - 1d6 + 2',mode,15)!;
    assert.equal(result.min,-2);assert.equal(result.max,25);
    assert.ok(Math.abs(result.mean-sum/9600)<1e-8);
    assert.ok(Math.abs(result.chance!-hits/9600)<1e-8);
    assert.equal(forecast('2d20',mode,13)?.mean,21);
  }
});
test('no hidden threshold is inferred, huge pools are refused, and impossible results stay distinct',()=>{
  assert.equal(forecast('d20','normal')?.chance,undefined);
  assert.equal(forecast('d20','normal',21)?.chance,0);
  assert.equal(forecast('d20','normal',1)?.chance,1);
  assert.equal(forecast('1d20 + 0 - 3','normal',10)?.min,-2);
  for(const raw of ['0d6','d0','1d8 + FOR','1d6 -','10000000d6','2d999999999'])assert.equal(forecast(raw,'normal'),undefined);
  assert.equal(oddsText(.0001),'< 0,1%');
  assert.equal(oddsText(.99999),'> 99,9%');
});

test('A prévia da bandeja preserva a massa e a chance de cada dificuldade',()=>{
  for(const formula of ['1d20+3','1d20+1d4-2d6','3d6','2','-1d8+1d20']){
    for(const mode of ['normal','advantage','disadvantage'] as const){
      const chart=forecast(formula,mode,undefined,true)!;
      const dist=chart.distribution!;
      assert.equal(dist.length,chart.max-chart.min+1);
      assert.ok(Math.abs(dist.reduce((s,p)=>s+p,0)-1)<1e-10);
      assert.ok(Math.abs(dist.reduce((s,p,i)=>s+(chart.min+i)*p,0)-chart.mean)<1e-9);
      for(let dc=chart.min-1;dc<=chart.max+1;dc++){
        const hit=dist.reduce((s,p,i)=>s+(chart.min+i>=dc?p:0),0);
        assert.ok(Math.abs(hit-forecast(formula,mode,dc)!.chance!)<1e-10);
      }
    }
  }
  assert.equal(forecast('100d10000','normal',undefined,true)?.distribution,undefined);
});
