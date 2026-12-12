import type {MapProjectileVfx} from '../../shared/types';
import {light} from './combatLight';

type Pen=CanvasRenderingContext2D;
type Shape=readonly [string,string];
const outline='#191521', steel='#879ab2', edge='#eaf9ff', gold='#efbc6d', leather='#965633';

// Hand-drawn silhouettes in hundredths of a cell, with contact at the origin.
const paths=new Map<string,Path2D>();
function draw(c:Pen,shapes:Shape[]){
  for(const [color,d] of shapes){
    let path=paths.get(d);
    if(!path){path=new Path2D(d);paths.set(d,path);}
    c.fillStyle=color;
    c.fill(path);
  }
}

export function meleeFigure(c:Pen,style:MapProjectileVfx['melee']){
  c.save();
  c.globalCompositeOperation='source-over';
  c.scale(.01,.01);
  if(style==='fist'){
    draw(c,[
      [outline,'M-54 -10 L-27 -10 -22 -17 -5 -16 0 -12 0 10 -8 16 -31 11 -54 11Z'],
      [leather,'M-53 -7H-14V8H-53Z'],
      [steel,'M-37 -10L-28 -9 -28 10 -39 11Z M-24 -5L-20 -14 -6 -13 -3 -8 -4 10 -11 13 -25 9Z'],
      [gold,'M-35 -10H-31V11H-35Z M-21 -8H-14V8H-21Z'],
      [edge,'M-18 -13H-5V-10H-18Z M-10 -7H-2V-4H-10Z M-11 0H-2V3H-11Z M-12 7H-3V10H-12Z']
    ]);
  }else if(!style || style==='dagger'){
    if(style==='dagger')c.scale(.61,1.18);
    draw(c,[
      [outline,'M-114 -5H-85V-14H-77V-5L-23 -6 0 0 -23 6 -77 5V14H-85V5H-114Z'],
      [leather,'M-111 -3H-80V3H-111Z'],
      [steel,'M-80 -3L-22 -4 0 0 -22 4 -80 3Z'],
      [edge,'M-80 -3L-22 -4 0 0 -80 0Z'],
      [gold,'M-85 -13L-79 -10 -79 10 -85 13Z M-115 0L-109 -6 -104 0 -109 6Z']
    ]);
  }else{
    const start=style==='hammer'||style==='axe'?-10:-4;
    c.fillStyle=outline;c.fillRect(-103,-4,103+start,8);
    c.fillStyle=leather;c.fillRect(-102,-3,102+start,6);
    c.fillStyle=gold;c.fillRect(-102,-3,102+start,1.8);
    for(const x of [-98,-78,-38,-32])c.fillRect(x,-4,3,8);
    if(style==='axe')draw(c,[
      [outline,'M-26 -11L-14 -13 -13 -23 Q6 -6 -3 22 L-28 14 -21 7Z'],
      [steel,'M-23 -9L-11 -10 -11 -18 Q2 -5 -5 18L-23 13 -17 6Z'],
      [edge,'M-11 -19 Q5 -4 -4 20L-9 17Q-3 -3 -11 -19'],
      [gold,'M-24 -6L-14 -4 -15 6 -22 5Z']
    ]);
    else if(style==='hammer')draw(c,[
      [outline,'M-28 -18H-2V18H-28Z'],[steel,'M-24 -15H-4V15H-24Z'],
      [edge,'M-8 -14H-2V14H-8Z M-25 -15H-8V-12H-25Z'],
      [outline,'M-22 0L-16 -9 -10 0 -16 9Z'],[gold,'M-20 0L-16 -5 -12 0 -16 5Z']
    ]);
    else if(style==='staff'){
      light(c,-9,0,26,'#9c76ff',.68);
      draw(c,[[gold,'M-29 0L-8 -12 -1 0 -8 12Z'],['#764bb4','M-23 0L-9 -8 0 0 -9 8Z'],[edge,'M-18 0L-9 -6 0 0Z']]);
    }else draw(c,[[steel,'M-34 0L-21 -8 0 0 -21 8Z'],[edge,'M-34 0L-21 -8 0 0Z'],['#cb4543','M-36 1L-58 10 -46 11 -54 17 -34 6Z']]);
  }
  c.restore();
}

export function shotFigure(c:Pen,shot:MapProjectileVfx['shot'],crit:boolean){
  const wake=c.createLinearGradient(-1.4,0,-.1,0);
  wake.addColorStop(0,'transparent');
  wake.addColorStop(1,crit?'#ffde89':shot==='shot'?'#ffd493':'#ceb48e');
  c.fillStyle=wake;
  c.beginPath();c.moveTo(-1.4,0);c.lineTo(-.1,-.033);c.lineTo(-.1,.033);c.fill();
  if(shot==='shot'){
    light(c,0,0,.18,'#ffb144',.85);
    c.fillStyle='#fffbd8';c.fillRect(-.24,-.019,.24,.038);
  }else if(shot==='spear'||shot==='throw'){
    meleeFigure(c,shot==='spear'?'thrust':'dagger');
  }else{
    const bolt=shot==='bolt';
    c.globalCompositeOperation='source-over';
    c.scale(bolt?.48:.72,bolt?.68:.57);
    c.fillStyle=bolt?steel:'#deb37a';
    c.fillRect(-1,-.033,.87,.066);
    c.fillStyle=bolt?'#d57347':'#eadcc3';
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(-.7,0);c.lineTo(-.91,sign*.12);
      c.lineTo(-1.05,sign*.12);c.lineTo(-.95,0);c.fill();
    }
    c.fillStyle=edge;
    c.beginPath();c.moveTo(0,0);c.lineTo(-.24,-.1);c.lineTo(-.18,0);c.lineTo(-.24,.1);c.fill();
  }
}
