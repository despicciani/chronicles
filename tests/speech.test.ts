import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recentSpeech,advanceVoice,enqueueVoice,speechDuration,voiceKey,type SpeechQueue} from '../src/shared/speech';
import {placeVoice,type Bounds} from '../src/components/stage/voicePlacement';

const a={id:'1',mapId:'m',tokenId:'p',speakerName:'Ana',color:'#fff',text:'Aqui!',createdAt:0};
test('Falas preservam a frase atual e as cinco seguintes mais recentes, por mapa',()=>{
  let q:SpeechQueue={};
  for(let i=1;i<=8;i++)q=enqueueVoice(q,{...a,id:String(i)});
  const key=voiceKey(a);
  assert.deepEqual(q[key].map(e=>e.id),['1','4','5','6','7','8']);
  assert.equal(enqueueVoice(q,a),q);
  q=enqueueVoice(q,{...a,mapId:'other'});
  assert.equal(Object.keys(q).length,2);
  assert.equal(advanceVoice(q,key,'2'),q);
  assert.equal(advanceVoice(q,key,'1')[key][0].id,'4');
  assert.ok(speechDuration(a)<speechDuration({...a,text:'x'.repeat(140)}));
});
test('Reação nova não expira com o relógio da anterior nem interrompe a fala',()=>{
  const gesture={...a,text:undefined,reaction:'heart' as const,id:'g'};
  const q=enqueueVoice(enqueueVoice(enqueueVoice({},a),gesture),{...gesture,id:'h'});
  assert.equal(advanceVoice(q,voiceKey(gesture),'g'),q);
  assert.deepEqual(Object.values(advanceVoice(q,voiceKey(gesture),'h')),[[a]]);
});
test('Falas de vizinhos e reação na borda ficam dentro do mapa sem se sobrepor',()=>{
  const frame={x:8,y:8,w:640,h:400};
  const actors=[{x:8,y:8,w:52,h:52},{x:61,y:8,w:52,h:52}];
  const placed:Bounds[]=[];
  for(const i of [0,1,2]){
    const b=placeVoice(actors[i%2],i===2?38:220,i===2?38:65,frame,placed,actors);
    assert.ok(b.x>=8&&b.y>=8&&b.x+b.w<=648&&b.y+b.h<=408);
    for(const p of [...placed,...actors])assert.ok(p.x+p.w<=b.x||p.y+p.h<=b.y||p.x>=b.x+b.w||p.y>=b.y+b.h);
    placed.push(b);
  }
});

import {placeNames} from '../src/components/stage/nameplateLayout';
test('Plaquinhas de alvo e turno dividem espaço em filas cheias',()=>{
  const row=Array.from({length:8},(_,i)=>({id:String(i),size:48,priority:i===3?3:0,x:48*i,y:96,width:120+i*10,height:16}));
  const shifts=placeNames(row,{left:-150,right:540,top:0,bottom:400});
  assert.equal(shifts.size,row.length);
  for(let i=0;i<row.length;i++)for(let j=0;j<i;j++){
    const a=shifts.get(String(i))!,b=shifts.get(String(j))!;
    if(a.top===b.top)assert.ok(b.left+row[j].width<a.left);
  }
});
test('Nomes no canto ficam dentro da tela, embaixo das miniaturas e sem colisão',()=>{
  const row=[20,68].map(x=>({x,y:3,id:String(x),width:115,height:16,size:48,priority:0}));
  const places=placeNames(row,{left:0,right:300,top:0,bottom:300});
  const [a,b]=Array.from(places.values());
  assert.ok(a.left>=0&&b.left+115<=300&&a.top>51&&b.top>51);
  assert.ok(Math.abs(a.top-b.top)>16||b.left>a.left+115);
});

import {placeImpacts} from '../src/components/stage/impactLayout';

test('Resultados simultâneos respeitam nomes, miniaturas, iniciativa e ações',()=>{
  const view={left:0,right:820,top:0,bottom:490};
  const hud=[{left:180,right:630,top:38,bottom:128},{left:30,right:790,top:414,bottom:490}];
  const row=Array.from({length:8},(_,i)=>({id:String(i),x:315+i%4*38,y:210+Math.floor(i/4)*38,size:38,
    width:85,height:14,priority:i===2?4:0,half:26,rise:i===2?88:54}));
  const labels=placeNames(row,view);
  const spots=placeImpacts(row,labels,view,hud);
  assert.equal(spots.size,row.length);
  const obstacles=[...hud];
  for(const p of row){
    const pos=labels.get(p.id)!;
    obstacles.push({left:p.x-19,right:p.x+19,top:p.y,bottom:p.y+38},
      {...pos,right:pos.left+p.width,bottom:pos.top+p.height});
  }
  for(const p of row){
    const {x,y}=spots.get(p.id)!;
    const rect={left:x-p.half,right:x+p.half,top:y-p.rise,bottom:y+6};
    assert.ok(rect.left>=0&&rect.right<=820&&rect.top>=0&&rect.bottom<=490);
    for(const b of obstacles)assert.ok(rect.left>=b.right||rect.right<=b.left||rect.bottom<=b.top||rect.top>=b.bottom,
      JSON.stringify({id:p.id,rect,b}));
    obstacles.push(rect);
  }
});
test('O valor troca de lado no topo e ignora miniaturas fora da tela',()=>{
  const bounds={left:-140,right:220,top:-210,bottom:140};
  const row=[-125,250].map(x=>({x,id:String(x),y:-200,width:0,height:0,priority:1,size:40,half:29,rise:60}));
  const spots=placeImpacts(row,new Map(),bounds);
  assert.equal(spots.size,1);
  const spot=spots.get('-125')!;
  assert.ok(spot.below&&spot.x>=-111&&spot.y-60>=-160);
});

import {seesInitiative} from '../src/shared/initiativeVisibility';
test('Só o mestre e quem descobriu a miniatura veem seu turno oculto',()=>{
  const hidden={isHidden:true,visibleToCharacterIds:['hero']};
  assert.equal(seesInitiative({isHidden:false},hidden,'player','ally'),false);
  assert.equal(seesInitiative({isHidden:false},hidden,'player'),false);
  assert.equal(seesInitiative({isHidden:true},hidden,'player','hero'),true);
  assert.equal(seesInitiative({isHidden:true},hidden,'gm'),true);
  assert.equal(seesInitiative({isHidden:true},{...hidden,isHidden:false},'player','hero'),false);
  assert.equal(seesInitiative({isHidden:true},undefined,'player','hero'),false);
  assert.equal(seesInitiative({isHidden:false},undefined,'player','hero'),true);
});

test('Histórico de falas mantém as 30 últimas sem repetir uma frase reenviada',()=>{
  const rows=Array.from({length:110},(_,i)=>({...a,id:String(109-i)}));
  const recent=recentSpeech([],rows);
  assert.equal(recent.length,30);
  assert.equal(recent.at(-1)?.id,'80');
  const next=recentSpeech(recent,[{...a,id:'110'},rows[0],rows[0]]);
  assert.deepEqual(next.slice(0,3).map(line=>line.id),['110','109','108']);
  assert.equal(next.at(-1)?.id,'81');
  assert.equal(recent[0].id,'109');
});
