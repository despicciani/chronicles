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
  if(style==='fist')gauntlet(c);
  else if(style==='axe')crescent(c);
  else if(!style || style==='dagger'){
    if(style==='dagger')c.scale(.61,1.18);
    draw(c,[
      [outline,'M-114 -5H-85V-14H-77V-5L-23 -6 0 0 -23 6 -77 5V14H-85V5H-114Z'],
      [leather,'M-111 -3H-80V3H-111Z'],
      [steel,'M-80 -3L-22 -4 0 0 -22 4 -80 3Z'],
      [edge,'M-80 -3L-22 -4 0 0 -80 0Z'],
      [gold,'M-85 -13L-79 -10 -79 10 -85 13Z M-115 0L-109 -6 -104 0 -109 6Z']
    ]);
  }else{
    const start=style==='hammer'?-10:-4;
    c.fillStyle=outline;c.fillRect(-103,-4,103+start,8);
    c.fillStyle=leather;c.fillRect(-102,-3,102+start,6);
    c.fillStyle=gold;c.fillRect(-102,-3,102+start,1.8);
    for(const x of [-98,-78,-38,-32])c.fillRect(x,-4,3,8);
    if(style==='hammer')draw(c,[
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

// Local +x is the impact normal. The grip trails below the head, clear of the face.
function crescent(c:Pen){
  draw(c,[
    [outline,'M-45 -21L-34 -21 -34 10 -45 72 -55 79 -61 76 -56 66 -45 7Z'],
    ['#91482e','M-43 -16H-36L-36 7 -48 71 -57 74 -54 67 -43 6Z'],
    ['#e19751','M-40 4H-36L-46 62 -50 61Z'],
    ['#482332','M-50 36L-42 37 -49 71 -57 73Z'],
    ['#bd7550','M-50 39L-43 43 -44 46 -51 42Z M-52 48L-45 52 -46 55 -53 51Z M-54 57L-47 61 -48 64 -55 60Z'],
    [outline,'M-56 -15L-38 -19 -30 -15Q-18 -13 -21 -35Q9 -13 -2 13Q-6 23 -20 34Q-15 14 -31 8L-41 11 -49 4 -54 6Z'],
    ['#344052','M-53 -12L-40 -16 -31 -12Q-19 -11 -18 -26Q10 -1 -15 25Q-15 10 -31 5L-42 8 -47 1 -52 2Z'],
    ['#728598','M-53 -12L-39 -16 -30 -11Q-20 -10 -18 -26L-9 -10 -31 -4 -45 -9 -52 -6Z'],
    ['#b4cdd6','M-53 -12L-39 -16 -30 -11 -41 -12 -53 -8Z M-31 3L-14 1 -9 13 -16 20Q-19 7 -31 3Z'],
    ['#dfaf66','M-27 -7Q-16 -9 -16 -19Q-6 -5 -14 9L-24 -1 -18 -5 -15 -2 -18 1 -18 -2 -20 -1 -15 5Q-11 -5 -16 -12Z'],
    [edge,'M-20 -32Q15 -2 -18 31L-14 19Q2 0 -18 -23Z'],
    ['#8fb0be','M-18 -23Q1 -6 -9 11L-13 16Q-6 -3 -18 -23Z'],
    ['#fffdf5','M-10 -20Q3 -6 -3 11L-4 1Z'],
    ['#a36439','M-46 -17L-38 -20 -32 -15 -33 10 -44 13 -48 6Z M-50 31L-39 33 -40 39 -51 37Z M-57 67L-46 70 -56 77 -60 75Z'],
    ['#ffd887','M-47 -13L-39 -19 -33 -15 -41 -13 -43 7 -47 5Z M-46 8L-33 6 -33 10 -44 12Z M-50 31L-39 33 -40 36 -50 34Z M-57 67L-46 70 -55 71Z'],
    [outline,'M-46 -4L-39 -12 -32 -4 -39 5Z'],
    ['#f2a03c','M-43 -4L-39 -9 -35 -4 -39 2Z'],
    ['#fff7be','M-43 -4L-39 -9 -39 -3Z']
  ]);
}

function gauntlet(c:Pen){
  draw(c,[
    [outline,'M-75 -15L-49 -13 -42 -21 -34 -19 -24 -25 -10 -24 -3 -20 0 -13 -2 -8 1 -3 -1 3 0 8 -3 13 -4 18 -12 23 -26 24 -40 17 -46 14 -53 18 -74 14 -67 1Z'],
    ['#652736','M-72 -12L-47 -9 -47 12 -71 12 -63 0Z'],
    ['#c96445','M-72 -12L-48 -9 -53 -4 -61 1Z M-68 11L-57 3 -60 11Z'],
    ['#485565','M-47 -10L-33 -17 -24 -22 -11 -21 -6 -18 -12 12 -28 19 -42 12Z'],
    ['#adbfca','M-41 -9L-25 -21 -15 -19 -17 -10 -26 -12 -40 0Z'],
    ['#788c9f','M-38 3L-25 -9 -17 -6 -15 3 -28 12Z'],
    [outline,'M-35 1L-23 -12 -17 -4 -24 8Z'],
    [gold,'M-32 0L-23 -9 -20 -4 -25 4Z'],
    ['#fff2bb','M-32 0L-23 -9 -26 -2Z'],
    ['#875130','M-54 -18L-44 -19 -37 -10 -36 10 -46 17 -54 12 -51 0Z'],
    ['#f6c26d','M-54 -18L-44 -19 -37 -10 -36 10 -44 14 -42 0 -46 -13 -54 -12Z M-55 11L-45 14 -46 17 -54 14Z'],
    ['#243143','M-51 -10L-46 -12 -44 2 -48 12 -52 8Z'],
    ['#e4b061','M-45 2L-36 -6 -29 2 -37 10Z'],
    ['#772232','M-41 2L-36 -3 -32 2 -37 7Z'],
    [outline,'M-29 9Q-23 1 -15 3L-8 10 -6 16 -17 23 -30 20 -36 14Z'],
    [steel,'M-32 14L-24 6 -17 6 -12 11 -17 18 -26 19Z'],
    [edge,'M-32 14L-24 6 -17 6 -14 9 -23 9Z']
  ]);
  for(let i=0;i<4;i++){
    c.save();c.translate([-4,-3,-4,-7][i],-16+10*i);
    draw(c,[
      [outline,'M-14 -4L-7 -7 0 -5 3 0 0 5 -10 6 -14 3Z'],
      [steel,'M-11 -3L-5 -5 0 -3 0 2 -8 4 -12 2Z'],
      [edge,'M-11 -3L-5 -5 0 -3 -1 0 -7 -1Z'],
      ['#44546c','M-10 2L-2 0 0 2 -8 4Z']
    ]);
    c.restore();
  }
}
