import {strikePose,STRIKE_IMPACT,STRIKE_DURATION} from '../src/shared/strikeTiming';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {detectProjectileKind, resolveMapAttackVfx} from '../src/utils/projectileKind';

test('O alcance em metros de uma arma curta não cria uma flecha',()=>{
  for(const range of ['Corpo a Corpo (1,5m)','1m','1,5 m','Melee']){
    assert.equal(detectProjectileKind({damageType:'Perfurante',range}),'slash');
  }
  assert.equal(detectProjectileKind({damageType:'Perfurante',range:'18m'}),'arrow');
});

test('Ataques próximos mantêm o elemento só no impacto',()=>{
  const melee={rangedStrike:false,isWeaponAttack:true};
  for(const damageType of ['Físico','Perfurante','']){
    assert.deepEqual(resolveMapAttackVfx({...melee,damageType}),{kind:'slash'});
  }
  assert.deepEqual(resolveMapAttackVfx({...melee,damageType:'Fogo'}),{kind:'slash',impactKind:'fireball'});
  assert.deepEqual(resolveMapAttackVfx({...melee,vfxKind:'arrow'}),{kind:'slash'});
  assert.deepEqual(resolveMapAttackVfx({range:'Toque',damageType:'Frio'}),{kind:'slash',impactKind:'frost'});
});

test('Armas de uso misto respeitam a distância do golpe e cura continua cura',()=>{
  const mixed={range:'Corpo a Corpo ou Distância',damageType:'Perfurante',isWeaponAttack:true};
  assert.equal(resolveMapAttackVfx({...mixed,rangedStrike:false}).kind,'slash');
  assert.equal(resolveMapAttackVfx({...mixed,rangedStrike:true}).kind,'arrow');
  assert.equal(resolveMapAttackVfx({range:'Toque',damageType:'Cura'}).kind,'heal');
  assert.equal(resolveMapAttackVfx({rangedStrike:true,damageType:'Fogo'}).kind,'fireball');
});

test('A cena alonga antecipação e recuperação, mantendo a velocidade da investida',()=>{
  assert.equal(strikePose(STRIKE_IMPACT),570);
  assert.equal(strikePose(STRIKE_IMPACT-250),320);
  assert.equal(strikePose(STRIKE_DURATION),1650);
  assert.equal(strikePose(STRIKE_DURATION+10),1650);
  for(let t=10;t<STRIKE_DURATION;t+=10)assert.ok(strikePose(t)>strikePose(t-10));
});
