import type {MapProjectileVfx,ShotStyle} from '../../shared/types';
import {light} from './combatLight';
import {shotFigure} from './strikeSilhouettes';

type Pen=CanvasRenderingContext2D;
const traits={
  bow:  {color:'#a1e7c1',tail:1.35,shake:.105,fan:.64,count:9},
  bolt: {color:'#ff884b',tail:.92,shake:.065,fan:1.18,count:12},
  spear:{color:'#f56447',tail:1.55,shake:.044,fan:1.42,count:15},
  throw:{color:'#71ffde',tail:1.06,shake:.08,fan:.84,count:8},
  shot: {color:'#ffb852',tail:1.9,shake:0,fan:1.95,count:18}
} satisfies Record<ShotStyle,unknown>;

// All coordinates are in cells, the tip at the origin. Keep the wake in flight space.
export function shotMotion(c:Pen,p:MapProjectileVfx,after:number,side:number,travel:number){
  const style=p.shot??'bow';
  const {color,tail,shake}=traits[style];
  const missed=p.outcome==='miss',blocked=p.outcome==='block';
  const tone=p.isCrit?'#ffdf85':color;
  const fade=1-after**2;
  const drift=missed?after*1.48:0;
  c.translate(drift,0);
  const wake=missed?fade:Math.max(0,1-6*after);
  const length=Math.min(tail,travel+drift);
  if(wake>0&&length>.01){
    c.save();
    c.globalAlpha=wake*.85;
    const g=c.createLinearGradient(-length,0,0,0);
    g.addColorStop(0,tone+'00');g.addColorStop(.82,tone);g.addColorStop(1,'#fffbdf');
    c.fillStyle=g;
    for(const s of [1,-1]){
      c.beginPath();c.moveTo(-length,0);c.lineTo(-length*.18,s*.036);c.lineTo(0,0);c.fill();
      if(length>.75){
        c.beginPath();c.moveTo(-length*.87,s*.1);c.lineTo(-length*.48,s*.078);
        c.lineTo(-length*.21,s*.09);c.fill();
      }
    }
    c.restore();
  }
  if(blocked&&after>0){
    const rebound=1-(1-after)**3;
    c.translate(-.67*rebound,side*.62*rebound);
    c.rotate(side*(style==='shot'?-.82:1.14)*rebound);
    if(style==='shot')c.rotate(Math.PI);
  }else if(!missed){
    if(style==='shot'&&after>.05)return;
    c.rotate(side*shake*Math.sin(after*17)*fade**3);
  }
  c.globalAlpha=fade;
  shotFigure(c,style,!!p.isCrit);
}

export function shotBurst(c:Pen,style:ShotStyle='bow',t:number,seed:number,blocked:boolean){
  const {color,fan,count}=traits[style];
  const tint=blocked?'#94dcff':color;
  const age=1-(1-t)**3,fade=(1-t)**2;
  light(c,0,0,blocked?.34:.53,tint,(blocked?.42:.76)*fade);
  if(!blocked&&t<.32){
    c.save();
    c.scale(.24,1);
    c.globalAlpha=(1-t/.32)**2;
    light(c,0,0,.73,'#fff5de',1);
    c.fillStyle='#fff7df';
    c.beginPath();c.moveTo(0,-.6);c.lineTo(.12,0);c.lineTo(0,.6);c.lineTo(-.12,0);c.fill();
    c.restore();
  }
  for(let i=0;i<count;i++){
    const phase=((seed%71+i*37)%71)/71;
    const spread=((i+.5)/count-.5)*2;
    const angle=blocked?Math.PI+spread*1.37:spread*fan;
    const r=age*(.34+phase*.77);
    const len=(.055+.23*phase)*fade;
    c.save();
    c.translate(Math.cos(angle)*r,Math.sin(angle)*r+t*t*.32);
    c.rotate(angle+t*spread);
    c.globalAlpha=fade;
    c.fillStyle=i%3?tint:'#fff7d6';
    c.beginPath();c.moveTo(-len,0);c.lineTo(0,-.023*fade);
    c.lineTo(.05*fade,0);c.lineTo(0,.023*fade);c.fill();
    c.restore();
  }
}
