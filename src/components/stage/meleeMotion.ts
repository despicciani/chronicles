import type {MeleeStyle} from '../../shared/strikeScenes';
import type {MapProjectileVfx} from '../../shared/types';
import {light,metalImpact} from './combatLight';
import {heavyFigure,heavyImpact} from './heavyContact';
import {meleeFigure} from './strikeSilhouettes';

type Pen=CanvasRenderingContext2D;
type Style=MeleeStyle|'blade';
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const ease=(n:number)=>n*n*(3-2*n);
const motions={
  dagger:{wind:.59,power:1.55,reach:.53,pause:.04,returnMs:142,tint:'#88ffe0'},
  blade:{wind:.30,power:1.9,reach:.68,pause:.09,returnMs:195,tint:'#ffe6a0'},
  thrust:{wind:.24,power:2.25,reach:.7,pause:.17,returnMs:220,tint:'#ffd397'},
  staff:{wind:.34,power:1.72,reach:.6,pause:.19,returnMs:260,tint:'#d5aaff'},
  hammer:{wind:.46,power:1.85,reach:.55,pause:.27,returnMs:310,tint:'#ffad59'}
};

export function recoveryTime(style:Style,blocked:boolean){
  if(style==='axe'||style==='fist')return blocked?290:225;
  return motions[style].returnMs+(blocked?48:0);
}

function diamond(c:Pen,x:number,y:number,w:number,h:number){
  c.beginPath();c.moveTo(x-w,y);c.lineTo(x,y-h);c.lineTo(x+w,y);c.lineTo(x,y+h);c.fill();
}

// The local origin stays on the rim. Only the weapon rotates, never the line of travel.
export function meleeMotion(c:Pen,style:Style,flight:number,after:number,angle:number,outcome:MapProjectileVfx['outcome']){
  const block=outcome==='block',miss=outcome==='miss';
  if(style==='axe'||style==='fist')return heavyFigure(c,style,flight,after,angle,block,miss);
  const m=motions[style];
  const cock=ease(clamp(flight/m.wind));
  const drive=clamp((flight-m.wind)/(1-m.wind))**m.power;
  const back=ease(clamp((after-m.pause)/(1-m.pause)));
  const x=miss?-.9+1.23*drive+.65*after:
    -(m.reach-.12+.12*cock)*(1-drive)-back*(block?.55:.37);
  const size=.63+.34*ease(clamp(drive*1.3))-.2*back;
  const long=style==='thrust'||style==='blade'||style==='staff';
  c.save();
  c.translate(x,0);
  c.scale(long?size*(.74+.18*drive):size,Math.cos(angle)<0?-size:size);
  if(style==='hammer')c.rotate(-.22-.44*cock+.71*drive-.46*back);
  else if(block)c.rotate(.32*back);
  c.globalAlpha=ease(clamp(flight*4))*(1-back);
  const shine=Math.sin(Math.PI*clamp((flight-.21)*1.28));
  c.fillStyle=m.tint;
  if(style==='staff'){
    c.save();
    c.translate(-.18,0);
    c.rotate(flight*2.6+.58*after);
    c.globalAlpha*=shine*.86;
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2);
      diamond(c,.17+.09*shine,0,.07,.028);
    }
    c.restore();
  }else if(drive>0&&after<.22){
    c.save();
    c.globalAlpha*=.7*(1-after/.22);
    const width=style==='hammer'?.24:style==='dagger'?.09:.075;
    diamond(c,-.56,width,.32*drive,.012);
    diamond(c,-.65,-width,.26*drive,.01);
    c.restore();
  }
  meleeFigure(c,style==='blade'?undefined:style);
  if(style!=='staff'&&shine>0){
    c.globalAlpha*=shine;
    const hx=style==='hammer'?-.09:-.53+drive*.39;
    const hy=style==='hammer'?-.17+drive*.29:-.035;
    light(c,hx,hy,.16,m.tint,.68);
    c.fillStyle='#ffffef';
    diamond(c,hx,hy,.085,.014);diamond(c,hx,hy,.012,.094);
  }
  c.restore();
}

export function meleeBurst(c:Pen,style:Style,t:number,seed:number,block:boolean){
  if(style==='axe'||style==='fist')return heavyImpact(c,style,t,seed,block);
  const fade=1-clamp(t),spread=1-fade**3;
  if(block||style==='blade'){
    c.scale(.84,.84);
    return metalImpact(c,t,seed,block,false);
  }
  const tint=motions[style].tint;
  light(c,0,0,.31+spread*.23,tint,.8*fade**5);
  c.fillStyle=tint;
  if(style==='hammer'){
    for(const delay of [0,.14]){
      const u=clamp((t-delay)*1.55);
      if(!u||u>=1)continue;
      c.globalAlpha=(1-u)**2;
      c.lineWidth=.046*(1-u);
      c.strokeStyle=delay?'#ff8d50':'#fff1c4';
      c.beginPath();c.ellipse(0,0,.08+.36*u,.12+.75*u,0,0,2*Math.PI);c.stroke();
    }
  }else if(style==='staff'){
    c.save();c.rotate(.55*spread);
    for(let i=0;i<6;i++){
      c.rotate(Math.PI/3);
      c.globalAlpha=fade**1.5;
      diamond(c,.07+.44*spread,0,.12*fade,.03);
    }
    c.restore();
  }else{
    c.globalAlpha=fade**4;
    diamond(c,.035,0,style==='thrust'?.49:.29,.025);
    diamond(c,0,0,.018,style==='thrust'?.16:.25);
  }
  const count=style==='hammer'?16:8;
  for(let i=0;i<count;i++){
    const k=((seed+137*i)%101)/101;
    const direction=(i%2?1:-1)*(style==='thrust'?.23+k*.46:.48+k*2.23);
    const d=.08+spread*(.17+k*(style==='dagger'?.37:.63));
    c.save();
    c.rotate(direction);
    c.globalAlpha=fade**(1+k);
    c.fillStyle=i%3?tint:'#fff7e1';
    if(style==='hammer'){
      c.translate(d,0);c.rotate(k*6+spread*4);
      diamond(c,0,0,.065*fade,.032*fade);
    }else diamond(c,d,0,(style==='thrust'?.18:.085)*fade,.016*fade);
    c.restore();
  }
}
