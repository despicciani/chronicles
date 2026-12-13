import {bubble,leaf,star} from './spellMotifs';
import {light} from './combatLight';

export function drawSupportImpact(c:CanvasRenderingContext2D,kind:'heal'|'blessing'|'poison',
  x:number,y:number,size:number,angle:number,t:number,critical:boolean){
  c.translate(x,y);
  const scale=size*(critical?1.18:1);
  c.scale(scale,scale);
  const tau=Math.PI*2,fade=1-t,ease=1-fade**3;
  c.globalAlpha=Math.min(1,fade*3);
  if(kind==='heal'){
    light(c,0,0,.7,'#4cf8a6',fade*.53);
    for(let i=0;i<10;i++){
      const a=angle+tau*i/10+ease*.83,r=.36+.41*fade**2;
      leaf(c,Math.cos(a)*r,Math.sin(a)*r,a+.9,.14);
      star(c,Math.cos(a)*.53,Math.sin(a)*.49-.46*ease,.085*Math.sin(Math.PI*(i*.2+t))**2,'#fff9b0');
    }
  }else if(kind==='blessing'){
    const r=.44+.28*fade**4;
    light(c,0,-.39,.52,'#ffbf39',fade*.64);
    c.strokeStyle='#ffe8a8';c.lineWidth=.022;
    c.beginPath();c.ellipse(0,-.38-.16*ease,r,.12,0,0,tau);c.stroke();
    star(c,0,-.48-.16*ease,.23,'#ffedbf');
    for(const s of [-1,1]){
      c.save();c.globalCompositeOperation='source-over';c.scale(s,1);
      for(let j=0;j<5;j++){
        const h=.42-j*.095,w=.46-j*.06;
        c.beginPath();c.moveTo(h,.19+j*.06);
        c.quadraticCurveTo(h+w*.42,.1+j*.05,h+w,-.35*ease+j*.12);
        c.quadraticCurveTo(h+w*.88,.12+j*.06,h,.26+j*.06);
        c.fillStyle=j%2?'#df9933':'#ffe7a4';c.fill();
      }
      c.restore();
    }
  }else{
    light(c,0,.24,.57,'#9ab52d',fade*.5);
    for(let i=0;i<15;i++){
      const u=(i*.37+t)%1,a=i*2.4;
      const r=(.07+.065*Math.sin(i)**2)*Math.sin(u*Math.PI);
      bubble(c,Math.sin(a)*(.34+ease*.27),.33+Math.cos(a)*.19-u*.87,r);
    }
  }
}
