import {light} from './combatLight';
import {meleeFigure} from './strikeSilhouettes';

type Pen=CanvasRenderingContext2D;
type Style='axe'|'fist';
const clamp=(n:number)=>Math.min(1,Math.max(0,n));
const ease=(n:number)=>n*n*(3-2*n);

// Everything is anchored to the leading edge, including on a mirrored approach.
export function heavyFigure(c:Pen,style:Style,flight:number,after:number,angle:number,blocked:boolean,missed:boolean){
  const axe=style==='axe';
  const ready=ease(clamp(flight/(axe?.42:.57)));
  const drive=clamp((flight-(axe?.32:.5))/(axe?.68:.5));
  const press=drive**(axe?1.75:2.1);
  const back=ease(clamp((after-.15)/.85));
  const reach=axe?.54:.44;
  const x=missed?-.92+1.26*press+.52*back:
    -(reach-.12+.12*ready)*(1-press)-back*(blocked?.48:axe?.29:.38);
  const pitch=axe?-.18-.36*ready+.74*press-.42*back: .09-.19*ready+.1*press;
  c.save();
  c.translate(x,0);
  c.scale(1,Math.cos(angle)<0?-1:1);
  const size=(axe?.69:.62)+(.96-(axe?.69:.62))*clamp(press*1.5)-.22*back;
  c.scale(size,size);
  c.globalAlpha=ease(clamp(flight*3.8))*(1-back);
  const force=clamp(drive*1.5)*(1-clamp(after*4));
  if(force>0){
    c.save();
    c.globalAlpha*=force;
    c.fillStyle=axe?'#ffe2a1':'#f7cfa1';
    for(const sign of [-1,1]){
      const h=sign*(axe?.24:.16);
      c.beginPath();c.moveTo(-.19,h);
      c.lineTo(-.52-.26*press,h*1.32);c.lineTo(-.44,h*.96);c.fill();
    }
    c.restore();
  }
  c.rotate(pitch);
  const squash=!missed&&!axe?Math.sin(Math.PI*clamp(after*3))*.13:0;
  c.scale(1-squash,1+squash);
  meleeFigure(c,style);
  if(axe&&!missed){
    const shine=Math.sin(Math.PI*clamp((flight-.46)*2.2));
    if(shine>0){
      c.globalAlpha*=shine;
      c.translate(-.075,-.26+drive*.41);
      light(c,0,0,.17,'#badeff',.7);
      c.fillStyle='#fffced';
      c.beginPath();c.moveTo(-.12,0);c.lineTo(-.018,-.016);c.lineTo(0,-.13);c.lineTo(.015,-.014);
      c.lineTo(.12,0);c.lineTo(.015,.014);c.lineTo(0,.13);c.lineTo(-.018,.014);c.fill();
    }
  }
  c.restore();
}

export function heavyImpact(c:Pen,style:Style,t:number,seed:number,guard:boolean){
  const axe=style==='axe';
  const fade=1-clamp(t);
  const scatter=1-fade**3;
  c.save();
  light(c,0,0,.28+scatter*.24,guard?'#88c4fd':axe?'#ffd393':'#ed9b63',.72*fade**5);
  if(!axe||guard){
    for(const shift of [0,.13]){
      const p=clamp((t-shift)*1.65);
      if(!p||p>=1)continue;
      c.globalAlpha=(1-p)**1.5;
      c.strokeStyle=guard?'#b2e5ff':'#ffead0';c.lineWidth=.047*(1-p);
      c.beginPath();c.ellipse(.06+.16*p,0,.04+.18*p,.11+.63*p,0,-1.85,1.85);c.stroke();
    }
  }else{
    c.globalAlpha=fade**3;
    c.rotate(-.25);
    c.fillStyle='#fff5d8';
    const reach=.12+scatter*.68;
    c.beginPath();c.moveTo(0,-reach);c.lineTo(.045,0);c.lineTo(-.03,reach);c.lineTo(-.025,0);c.fill();
    c.rotate(.25);
  }
  for(let i=0;i<(axe?15:10);i++){
    const k=((i*137+seed)%97)/97;
    const dir=(i%2?1:-1)*(axe?.82+k*1.22:.57+k*1.31);
    const d=(.11+scatter*(.3+k*.54))*(guard?.82:1);
    c.save();
    c.globalAlpha=fade**(1+k);
    c.translate(Math.cos(dir)*d,Math.sin(dir)*d);
    c.rotate(dir);
    const len=(axe?.21:.11)*fade*(.45+k);
    c.fillStyle=guard?'#bbecff':i%3?'#ffb963':'#fffbe7';
    c.beginPath();c.moveTo(-len,0);c.lineTo(0,-.015);c.lineTo(.042,0);c.lineTo(0,.015);c.fill();
    c.restore();
  }
  c.restore();
}
