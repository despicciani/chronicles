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

import {paintProjectile,projectileAnimation} from '../src/components/stage/projectileFrames';
import {drawShot} from '../src/components/stage/shotStage';

test('Flecha, fogo e gelo seguem a reta do atacante ao alvo em qualquer direção',t=>{
  if(!('Path2D' in globalThis)){
    Object.defineProperty(globalThis,'Path2D',{value:class{},configurable:true});
    t.after(()=>{Reflect.deleteProperty(globalThis,'Path2D');});
  }
  for(const kind of ['arrow','fireball','frost'] as const){
    for(const [dx,dy] of [[4,0],[0,-4],[-3,2],[1,5]]){
      const anim=projectileAnimation({id:'teste',mapId:'map',kind,fromX:5,fromY:5,toX:5+dx,toY:5+dy},0);
      let previous=-1;
      for(const f of [0,.2,.5,.75,.99]){
        const points:number[][]=[];
        const pen=new Proxy({translate:(x:number,y:number)=>points.push([x,y])},{
          get(target,key){return Reflect.get(target,key)??(()=>({addColorStop(){}}));}
        });
        paintProjectile(pen as unknown as CanvasRenderingContext2D,anim,anim.flightMs*f,64);
        const [x,y]=points[0].map(v=>v/64-5);
        assert.ok(Math.abs(x*dy-y*dx)<1e-6);
        const progress=(x*dx+y*dy)/(dx*dx+dy*dy);
        assert.ok(progress>previous&&progress<=1);
        previous=progress;
      }
    }
  }
});

test('No filme a ponta da flecha não sobe além da linha de mira',()=>{
  for(const t of [320,347,425,499,569]){
    const u=(t-320)/250;
    const tips:number[][]=[];
    drawShot('bow',t,22,24,(x,y,w,h)=>{if(w===2&&h===3)tips.push([x+1,y+1])},()=>{},(a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a))),'#fff');
    assert.deepEqual(tips,[[39+34*u,33-3*u]]);
  }
});

import {duelProjectile} from '../src/shared/weaponRules';
import type {CombatDuelState,ItemDef} from '../src/shared/types';

test('A família da arma prevalece sobre o título e a cena manual, sem expor o item',()=>{
  const duel={weaponItemId:'item-machado-guerra',actionTitle:'Arco das chamas',
    isWeaponAttack:true,range:'Corpo a corpo',strikeScene:'bow',damageType:'Fogo'} as CombatDuelState;
  const item={id:duel.weaponItemId,name:'Segredo do mestre'} as ItemDef;
  assert.deepEqual(duelProjectile(duel,[item]),{kind:'slash',impactKind:'fireball',melee:'axe'});
  const ranged={...duel,weaponItemId:'dnd-item-besta-pesada',range:'18m',rangedStrike:true};
  assert.deepEqual(duelProjectile(ranged,[{...item,id:ranged.weaponItemId}]),{kind:'arrow',impactKind:'fireball',shot:'bolt'});
  assert.deepEqual(duelProjectile({...ranged,vfxKind:'lightning'},[]),{kind:'lightning'});
  assert.deepEqual(duelProjectile({...ranged,damageType:'Cura'},[]),{kind:'heal'});
});

test('A adaga só é lançada no uso à distância',()=>{
  const duel={weaponItemId:'dnd-item-adaga',actionTitle:'Golpe',range:'Corpo a corpo ou distância',
    damageType:'Perfurante',isWeaponAttack:true} as CombatDuelState;
  const items=[{id:duel.weaponItemId}] as ItemDef[];
  assert.equal(duelProjectile({...duel,rangedStrike:true},items).shot,'throw');
  assert.equal(duelProjectile({...duel,rangedStrike:false},items).melee,'dagger');
});

import {attackRange,canStrikeInMelee,rangedAttack} from '../src/shared/attackRange';
import {buildPendingAttackFromMonsterAttack,duelReach,evaluateTacticalAttackModifiers} from '../src/shared/rulesEngine';
import {campaignFixture,tokenFixture} from './fixtures';

test('Alcance explícito prevalece sobre título, tamanho da casa e custo de reação',()=>{
  const actor=tokenFixture('a'),other=tokenFixture('b',{x:4});
  for(const range of ['Ranged','À distância','18m','18','Distância Média (18m)']){
    assert.equal(attackRange(range,'Lança').meters,18);
    assert.ok(duelReach(actor,other,{actionTitle:'Lança',range},1.5).within);
    assert.equal(evaluateTacticalAttackModifiers({range,actionTitle:'Lança',isReaction:true,sqMeters:10}).isRangedAttack,true);
  }
  assert.equal(rangedAttack('Melee','Tiro'),false);
  assert.equal(rangedAttack('Corpo a corpo (6m)','Flecha'),false);
  assert.equal(attackRange('36m (Raio de 6m)').meters,36);
  assert.equal(rangedAttack('Ranged 3m','Espada',1),true);
  assert.equal(canStrikeInMelee('Ranged 3m'),false);
  assert.equal(resolveMapAttackVfx({rangedStrike:true,vfxKind:'slash'}).kind,'arrow');
});
test('Armas mistas alternam na primeira casa e não arremessam em oportunidade',()=>{
  for(const range of ['Corpo a Corpo ou Distância','Melee / Ranged','Toque (1,5m) ou Ranged (18m)']){
    assert.equal(attackRange(range).meters,18);
    assert.ok(canStrikeInMelee(range));
    assert.equal(rangedAttack(range,'Adaga',1),false);
    assert.equal(rangedAttack(range,'Adaga',2),true);
    assert.equal(rangedAttack(range,'Adaga',2,true),false);
  }
});
test('NPC e monstro seguem alcance editado da arma e habilidade mesmo com cópia antiga',()=>{
  const campaign=campaignFixture();
  const item=campaign.compendium.items[0],ability=campaign.compendium.abilities[0];
  item.range='Ranged';ability.range='Distância Curta (9m)';
  const attack={name:'Adaga',attackBonus:3,damageFormula:'1d4',damageType:'Corte',range:'1,5m'};
  for(const type of ['npc','monster'] as const){
    const token=tokenFixture('a',{type});
    assert.equal(buildPendingAttackFromMonsterAttack({token,campaign,attack:{...attack,sourceItemId:item.id}}).range,item.range);
    assert.equal(buildPendingAttackFromMonsterAttack({token,campaign,attack:{...attack,sourceAbilityId:ability.id}}).range,ability.range);
    assert.equal(buildPendingAttackFromMonsterAttack({token,campaign,attack}).range,'1,5m');
  }
});

test('Os sete golpes corpo a corpo atingem o aro, sem atravessar o centro nem deixar transformação no próximo efeito',()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'Path2D');
  if(!old)Object.defineProperty(globalThis,'Path2D',{value:class{},configurable:true});
  try{
    for(const melee of [undefined,'axe','fist','dagger','hammer','staff','thrust'] as const)for(const outcome of [undefined,'miss','block'] as const){
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[-1,-1]]){
        const anim=projectileAnimation({id:'teste',mapId:'p',fromX:4,fromY:4,toX:4+dx,toY:4+dy,kind:'slash',
          targetSize:1,flightMs:360,melee,outcome},0);
        for(const t of [30,180,340,360,418,580,anim.flightMs+anim.impactMs-1]){
          let depth=0;
          const positions:number[][]=[];
          const pen=new Proxy({save:()=>depth++,restore:()=>depth--,translate:(x:number,y:number)=>positions.push([x,y])},{
            get(target,key){return Reflect.get(target,key)??(()=>({addColorStop(){}}));}
          });
          paintProjectile(pen as unknown as CanvasRenderingContext2D,anim,t,48);
          assert.equal(depth,0);
          if(t===360){
            const [x,y]=positions[0];
            const radius=Math.hypot(x/48-4-dx,y/48-4-dy);
            assert.ok(Math.abs(radius-(outcome==='miss'?.72:outcome==='block'?.45:.36))<.001);
          }
        }
      }
    }
  }finally{if(!old)Reflect.deleteProperty(globalThis,'Path2D');}
});

import {impactRegions,layerLimit} from '../src/components/stage/impactBounds';

test('O desenho agrupa impactos próximos, cobre magias altas e limita a memória em mapas grandes',()=>{
  const shots=Array.from({length:12},(_,i)=>projectileAnimation({
    id:'pair'+i,mapId:'arena',kind:'radiant',fromX:10+i*70,fromY:20+i*40,
    toX:11+i*70,toY:20+i*40
  },0));
  const group=impactRegions([shots[0],shots[0]],48,1000,1000,1);
  assert.equal(group.length,1);
  assert.ok(group[0].top<=15.5*48);
  const all=impactRegions(shots,150,1000,1000,2);
  assert.ok(all.length<=layerLimit);
  assert.equal(all.flatMap(r=>r.events).length,shots.length);
  assert.ok(all.reduce((sum,r)=>sum+r.pixelsX*r.pixelsY,0)<=4096**2);
  for(const r of all)for(const {proj:p} of r.events){
    assert.ok(r.left<=p.fromX*150&&r.left+r.width>=p.toX*150);
    assert.ok(r.top<=(p.toY-4.5)*150&&r.top+r.height>=p.toY*150);
  }
});

test('Os cinco disparos param no aro ou no escudo e passam por fora ao errar um alvo grande',()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'Path2D');
  if(!old)Object.defineProperty(globalThis,'Path2D',{value:class{},configurable:true});
  try{
    for(const shot of ['bow','bolt','shot','throw','spear'] as const){
      for(const outcome of [undefined,'miss','block'] as const){
        const a=projectileAnimation({id:shot,mapId:'a',kind:'arrow',shot,outcome,
          fromX:3,fromY:3,toX:5,toY:3,targetSize:3,flightMs:360},0);
        for(const t of [5,155,340,360,410,550,360+a.impactMs-1]){
          const positions:number[][]=[];
          let depth=0;
          const pen=new Proxy({save:()=>depth++,restore:()=>depth--,translate:(x:number,y:number)=>positions.push([x,y])},{
            get(target,key){return Reflect.get(target,key)??(()=>({addColorStop(){}}));}
          });
          paintProjectile(pen as unknown as CanvasRenderingContext2D,a,t,48);
          assert.equal(depth,0);
          if(t!==360)continue;
          const [x,y]=positions[outcome==='block'?1:0].map(p=>p/48);
          if(outcome==='miss'){
            const nearest=2*Math.abs(y-3)/Math.hypot(x-3,y-3);
            assert.ok(nearest>1.5);
          }else{
            assert.ok(Math.abs(5-x-(outcome==='block'?1.49:1.2))<.001);
            assert.equal(y,3);
          }
        }
      }
    }
  }finally{if(!old)Reflect.deleteProperty(globalThis,'Path2D');}
});

test('Loucura e palavras com cura no meio não disparam cura por engano',()=>{
  for(const title of ['Loucura','Loucura de Hadar','Maldição'])assert.equal(detectProjectileKind({title}),'curse');
  assert.equal(detectProjectileKind({title:'Sombra Escura'}),'necrotic');
  assert.equal(detectProjectileKind({title:'Loucura',damageType:'Psíquico'}),'curse');
  for(const title of ['Cura','Curar ferimentos','Palavra curativa','Curas','Mãos curadoras']){
    assert.equal(detectProjectileKind({title}),'heal');
  }
});

import {abilityPreview} from '../src/shared/abilityPreview';
import {partySprites} from '../src/components/stage/partySprites';
import {partyNames} from '../src/shared/strikeHero';

test('Ensaio distingue alcance misto, impacto elemental e magia de área sem afetar a cutscene',()=>{
  const ability={id:'a',name:'Machado',range:'Corpo a corpo ou arremesso 12m',costMp:0,
    category:'Ataque Especial',duration:'',actionType:'Padrão',description:'',attackFormula:'1d20',
    damageFormula:'1d6',vfxKind:'fireball',strikeScene:'bow'} as const;
  const near=abilityPreview(ability,false);
  assert.equal(near.cue.melee,'axe');
  assert.equal(near.effect.impactKind,'fireball');
  assert.equal(near.cue.ranged,false);
  assert.equal(abilityPreview(ability,true).effect.kind,'fireball');
  const area=abilityPreview({...ability,aoeShape:'sphere'},false);
  assert.equal(area.effect.kind,'fireball');
  assert.equal(area.canMiss,false);
  assert.equal(ability.strikeScene,'bow');
});

test('Os cinco modelos de atacante têm rostos e trajes distintos com paletas completas',()=>{
  assert.deepEqual(Object.keys(partySprites),Object.keys(partyNames));
  const models=Object.values(partySprites);
  assert.equal(new Set(models.map(m=>m.head)).size,5);
  assert.equal(new Set(models.map(m=>m.coat)).size,5);
  for(const model of models){
    for(const key of model.coat+model.head)
      assert.ok('.#spfrT\n'.includes(key)||key in model.colors,'Cor ausente '+key);
  }
});
