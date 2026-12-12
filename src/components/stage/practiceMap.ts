import type {PixelStrikeCue,MapProjectileVfx} from '../../shared/types';
import {paintProjectile,projectileAnimation} from './projectileFrames';

export type PracticeResult='hit'|'block'|'miss';
export const practiceContact=360;

export function practiceAttack(cue:PixelStrikeCue,result:PracticeResult){
  const physical=!!cue.shot||!cue.ranged;
  const kind=cue.shot?'arrow':cue.ranged?cue.kind:'slash';
  const strike:MapProjectileVfx={
    id:'practice',mapId:'practice',kind,shot:cue.shot,melee:cue.melee,
    impactKind:physical && cue.kind!=='slash' && cue.kind!=='arrow'?cue.kind:undefined,
    fromX:cue.ranged?1.5:2.5,fromY:1.5,toX:cue.ranged?5.5:4.5,toY:1.5,
    flightMs:practiceContact,outcome:result==='hit'?undefined:result
  };
  return projectileAnimation(strike,0);
}

type Pen=CanvasRenderingContext2D;
const motifs=[
  // Visored helm
  ['M-19 1V-10Q0 -34 19 -10V1L14 16 0 25 -14 16Z',
   'M-18 -8L0 -19 0 21 -12 14 -15 5 0 11 0 -1Z',
   'M-18 -5L0 0 18 -5 16 1 0 6 -16 1Z M-11 7L-8 9 -7 14 -10 12Z M11 7L8 9 7 14 10 12Z',
   'M-3 -24L0 -29 3 -24 1 15 0 24 -1 15Z'],
  // Wolf
  ['M-25 -23L-8 -15 0 -17 8 -15 25 -23 20 -2 25 11 15 7 12 16 0 25 -12 16 -15 7 -25 11 -20 -2Z',
   'M0 -15L10 -10 20 -17 14 0 18 6 9 3 8 12 0 21Z',
   'M-18 -7L-5 0 -6 5 -15 0Z M18 -7L5 0 6 5 15 0Z M-6 12L0 10 6 12 0 18Z',
   'M-16 -3L-7 1 -8 3Z M16 -3L7 1 8 3Z']
].map(group=>group.map(d=>new Path2D(d)));

function medallion(c:Pen,x:number,y:number,foe:boolean){
  c.save();
  c.translate(x,y);
  c.shadowColor='#000';c.shadowBlur=14;c.shadowOffsetY=7;
  const ring=c.createLinearGradient(-25,-37,25,37);
  for(const [i,col] of ['#473324','#f3dba7','#875b36','#ffeca9','#473222'].entries())ring.addColorStop(i/4,col);
  const enamel=c.createRadialGradient(-7,-16,0,0,0,40);
  enamel.addColorStop(0,foe?'#982f28':'#386383');enamel.addColorStop(1,'#0c0b12');
  const circle=(r:number,color:string|CanvasGradient)=>{
    c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
  };
  circle(43,'#0d0c10');
  c.shadowColor='transparent';c.shadowOffsetY=0;
  circle(41,ring);circle(37,'#100f14');circle(35,ring);circle(34,enamel);
  const paints=[foe?'#be8059':'#8496a7',foe?'#fdd59a':'#e7ecdd','#17151e','#ffe095'];
  motifs[+foe].forEach((motif,i)=>{c.fillStyle=paints[i];c.fill(motif);});
  c.restore();
}

// A private board with no campaign tokens, portraits, state changes or network traffic.
export function practiceBoard(ranged:boolean){
  const board=document.createElement('canvas');
  board.width=672;board.height=288;
  const c=board.getContext('2d')!;
  const g=c.createRadialGradient(336,140,12,336,140,364);
  g.addColorStop(0,'#42372b');g.addColorStop(.56,'#272322');g.addColorStop(1,'#101017');
  c.fillStyle=g;c.fillRect(0,0,672,288);
  c.strokeStyle='#d6b98528';c.lineWidth=1;
  for(let i=0;i<7;i++)for(let j=0;j<3;j++){
    const x=i*96,y=j*96;
    c.strokeRect(x+.5,y+.5,95,95);
    c.beginPath();c.moveTo(x,y+8);c.lineTo(x+8,y);c.lineTo(x,y-8);c.lineTo(x-8,y);c.closePath();c.stroke();
  }
  const left=ranged?144:240;
  medallion(c,left,144,false);
  medallion(c,672-left,144,true);
  return board;
}

export function paintPractice(c:Pen,board:HTMLCanvasElement,anim:ReturnType<typeof practiceAttack>,ms:number){
  c.drawImage(board,0,0);
  if(ms<anim.flightMs+anim.impactMs)paintProjectile(c,anim,ms,96);
}
