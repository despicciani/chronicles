import {light} from './combatLight';

type Pen=CanvasRenderingContext2D;
const aura={
  arcane:'#a06bff',curse:'#fe428a',necrotic:'#774bff',
  heal:'#25e7a2',blessing:'#ffbe47',poison:'#99e72c'
};
type Motif=keyof typeof aura;
const tau=2*Math.PI;

function dot(c:Pen,x:number,y:number,r:number,color:string){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}

export function star(c:Pen,x:number,y:number,r:number,color:string){
  c.save();c.translate(x,y);c.scale(r,r);
  c.beginPath();c.moveTo(0,-1);
  c.quadraticCurveTo(.08,-.12,.75,0);c.quadraticCurveTo(.08,.12,0,1);
  c.quadraticCurveTo(-.08,.12,-.75,0);c.quadraticCurveTo(-.08,-.12,0,-1);
  c.fillStyle=color;c.fill();c.restore();
}

export function leaf(c:Pen,x:number,y:number,angle:number,r:number){
  c.save();c.globalCompositeOperation='source-over';c.translate(x,y);c.rotate(angle);c.scale(r,r);
  c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(-.24,-.94,1,0);
  c.quadraticCurveTo(.12,.86,-1,0);c.fillStyle='#69efa7';c.fill();
  c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(-.24,-.94,1,0);
  c.quadraticCurveTo(-.26,-.08,-1,0);c.fillStyle='#fff1ae';c.fill();
  c.restore();
}

function eye(c:Pen,open:number){
  c.save();c.globalCompositeOperation='source-over';c.scale(1,open);
  c.beginPath();c.moveTo(-.3,0);c.quadraticCurveTo(0,-.28,.3,0);
  c.quadraticCurveTo(0,.27,-.3,0);c.fillStyle='#2c0a30';c.fill();
  c.strokeStyle='#ff70ae';c.lineWidth=.025;c.stroke();
  dot(c,0,0,.107,'#eb225f');
  c.beginPath();c.ellipse(0,0,.033,.1,0,0,tau);c.fillStyle='#190825';c.fill();
  dot(c,-.04,-.035,.026,'#fff3dd');
  c.restore();
}

function shade(c:Pen,r:number){
  c.save();c.scale(r,r);c.globalCompositeOperation='source-over';
  c.beginPath();c.moveTo(-.72,-1);c.bezierCurveTo(1.52,-.8,1.52,.8,-.72,1);
  c.quadraticCurveTo(.5,0,-.72,-1);c.fillStyle='#160d30';c.fill();
  c.strokeStyle='#c9a6ff';c.lineWidth=.085;c.stroke();c.restore();
}

export function bubble(c:Pen,x:number,y:number,r:number){
  c.save();c.globalCompositeOperation='source-over';
  dot(c,x,y,r,'#c4fa45');dot(c,x,y,r*.85,'#445b14');
  dot(c,x+.12*r,y+.19*r,r*.59,'#92b72c');
  dot(c,x-.31*r,y-.32*r,r*.21,'#ffffb3');c.restore();
}

// The leading point follows the straight trajectory. Detail size is independent of range.
export function motifFlight(c:Pen,kind:Motif,time:number,seed:number,distance:number,angle:number){
  const phase=time*.012+seed,tail=Math.min(1.65,distance);
  const color=aura[kind];
  light(c,0,0,.43,color,.58);
  if(tail>.01){
    const g=c.createLinearGradient(-tail,0,0,0);
    g.addColorStop(0,color+'00');g.addColorStop(1,color);
    for(const s of [-1,1]){
      c.beginPath();c.moveTo(-tail,0);
      const h=s*(.16+.11*Math.sin(phase+s));
      c.bezierCurveTo(-tail*.55,h,-tail*.27,-h,0,0);
      c.quadraticCurveTo(-tail*.28,h*.34,-tail,0);
      c.fillStyle=g;c.fill();
    }
    for(let i=1;i<=7;i++){
      const u=(i+time/95)%7/7,x=-tail*u,y=Math.sin(phase+i*4)*.15;
      const r=.065*(1-u);
      if(kind==='heal')leaf(c,x,y,phase+i,r*1.4);
      else if(kind==='poison')bubble(c,x,y,r*1.35);
      else if(kind==='necrotic'){
        c.save();c.globalCompositeOperation='source-over';dot(c,x,y,r*1.45,'#25113c');c.restore();
      }else star(c,x,y,r,i%2?color:'#fffbe9');
    }
  }
  if(kind==='poison')bubble(c,0,0,.16);
  else if(kind==='curse'){c.rotate(-angle);eye(c,.7+.23*Math.cos(time*.021));}
  else if(kind==='necrotic'){shade(c,.255);star(c,-.11,0,.11,'#e5baff');}
  else if(kind==='heal'){
    c.rotate(phase*.48);
    for(let i=0;i<5;i++){c.rotate(tau/5);leaf(c,.125,0,.65,.125);}
    star(c,0,0,.15,'#fffada');
  }else if(kind==='blessing'){
    c.rotate(-angle);c.globalCompositeOperation='source-over';
    for(const s of [-1,1])for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(s*.07,j*.05);
      c.quadraticCurveTo(s*.21,j*.04,s*(.38-j*.07),-.2+j*.1);
      c.quadraticCurveTo(s*.23,.04+j*.025,s*.07,.045+j*.05);
      c.fillStyle=j?'#ffaa44':'#ffefbb';c.fill();
    }
    star(c,0,0,.28,'#fff3c9');
  }else{
    c.globalCompositeOperation='source-over';
    for(const s of [-1,1]){
      c.beginPath();c.moveTo(-.32,0);c.lineTo(-.08,s*.145);c.lineTo(.22,0);c.fillStyle=s<0?'#eccaff':'#7447e3';c.fill();
      c.strokeStyle='#ffdfff';c.lineWidth=.016;c.stroke();
    }
    c.beginPath();c.ellipse(-.05,0,.08,.24,.24*Math.cos(phase),0,tau);c.stroke();
  }
}

export function motifImpact(c:Pen,kind:'curse'|'necrotic'|'arcane',t:number){
  const fade=1-t,ease=1-fade**3;
  light(c,0,0,.72,aura[kind],.65*fade**3);
  c.globalAlpha=Math.min(1,fade*3);
  if(kind==='curse'){
    c.save();c.translate(0,-.45-.22*ease);c.scale(1.48,1.48);
    eye(c,Math.min(1,fade*4,.4+t*5));c.restore();
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      c.beginPath();c.moveTo(.27,-.54);c.quadraticCurveTo(.87,-.2,.35,.4);
      c.lineTo(.43,.19);c.quadraticCurveTo(.69,-.07,.27,-.54);
      c.fillStyle='#fa5597';c.fill();
      for(let i=0;i<3;i++)star(c,.55-i*.14,.22+i*.12+.09*ease,.088-i*.017,'#ffbfdb');
      c.restore();
    }
  }else if(kind==='necrotic'){
    for(let i=0;i<5;i++){
      c.rotate(tau/5);c.save();c.rotate(ease*1.34);
      c.translate(.42+.51*fade**3,0);c.rotate(.51);shade(c,.25+.1*fade);
      c.restore();
    }
    for(let i=0;i<10;i++){
      const u=(t+i*.37)%1;
      star(c,Math.sin(17*i)*.49,.23-u*1.25,.085*Math.sin(u*Math.PI),'#d89fff');
    }
  }else{
    for(let i=0;i<6;i++){
      c.rotate(tau/6);c.save();c.rotate(.44*ease);
      const r=.32+.32*ease;
      c.strokeStyle='#b48cff';c.lineWidth=.022;
      c.beginPath();c.arc(0,0,r,.15,tau/6-.15);c.stroke();
      c.beginPath();c.moveTo(r-.17,0);c.lineTo(r,.08);c.lineTo(r+.25*fade,0);c.lineTo(r,-.08);c.closePath();c.stroke();
      star(c,r,0,.10,'#fff8fa');c.restore();
    }
  }
}
