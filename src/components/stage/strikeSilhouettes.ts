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
  else if(style==='hammer')maul(c);
  else if(style==='thrust')lance(c);
  else if(style==='staff')sceptre(c);
  else blade(c,style==='dagger');
  c.restore();
}

export function shotFigure(c:Pen,shot:MapProjectileVfx['shot'],crit:boolean){
  if(shot==='shot'){
    light(c,0,0,.18,crit?'#fff1c1':'#ffb144',.85);
    c.fillStyle='#fffbd8';c.fillRect(-.24,-.019,.24,.038);
  }else if(shot==='spear'||shot==='throw'){
    meleeFigure(c,shot==='spear'?'thrust':'dagger');
  }else{
    c.globalCompositeOperation='source-over';
    c.scale(.01,.01);
    if(shot==='bolt')draw(c,[
      [outline,'M-63 -10L-44 -5 -42 -3 -22 -3 -24 -9 -10 -7 1 0 -10 7 -24 9 -22 3 -42 3 -44 5 -63 10 -60 0Z'],
      [steel,'M-59 -2H-14V2H-59Z'],
      ['#a74125','M-61 -8L-46 -5 -42 0 -58 0Z M-61 8L-46 5 -42 0 -58 0Z'],
      ['#ff9152','M-61 -8L-46 -5 -44 -3 -58 -5Z M-60 7L-55 2 -47 2Z'],
      ['#435777','M-21 -7L-10 -5 0 0 -10 5 -21 7 -17 0Z'],
      [edge,'M-21 -7L-10 -5 0 0 -17 0Z'],
      [gold,'M-28 -3H-25V3H-28Z M-40 -3H-38V3H-40Z']
    ]);
    else draw(c,[
      [outline,'M-91 -9L-70 -7 -65 -3 -21 -3 -25 -10 1 0 -25 10 -21 3 -65 3 -70 7 -91 9 -88 3 -94 3 -94 -3 -88 -3Z'],
      ['#bd7847','M-93 -2H-15V2H-93Z'],
      [gold,'M-92 -2H-17V0H-92Z'],
      ['#6f9187','M-88 7L-84 1H-66L-72 6Z'],
      ['#fff0c8','M-88 -7L-79 -6 -77 -3 -77 -6 -72 -5 -66 -1H-84Z'],
      ['#7ad5af','M-86 -7L-82 -6 -79 -1H-83Z M-86 7L-82 6 -79 1H-83Z'],
      ['#85a0ae','M-22 -7L0 0 -22 7 -17 0Z'],
      [edge,'M-22 -7L0 0H-17Z'],
      [gold,'M-26 -3H-23V3H-26Z M-64 -3H-62V3H-64Z']
    ]);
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

function maul(c:Pen){
  draw(c,[
    [outline,'M-39 -26L-24 -27L-25 32L-30 72L-40 79L-48 71L-40 26Z'],
    [leather,'M-35 -18H-28L-29 29L-34 70L-44 71L-36 23Z'],
    [gold,'M-36 17H-28L-29 28L-37 32Z M-45 66L-32 68L-40 76L-46 71Z'],
    ['#452530','M-38 34L-30 35L-35 65L-44 64Z'],
    ['#b36c44','M-39 36L-31 41L-32 45L-40 39Z M-41 46L-33 51L-34 55L-42 49Z M-43 56L-35 61L-36 65L-44 59Z'],
    [outline,'M-66 -16L-59 -23H-47L-42 -18H-21L-16 -25H-6L0 -20V20L-6 25H-16L-21 18H-43L-47 22H-61L-66 15Z'],
    ['#39495e','M-63 -15L-57 -20H-50L-45 -15H-19L-13 -21H-6L-3 -17V17L-7 21H-14L-19 15H-45L-50 19H-58L-63 13Z'],
    [steel,'M-62 -14L-56 -19H-51L-44 -15H-19L-14 -21H-6L-3 -16L-11 -10L-21 -8H-43L-49 -10L-56 -8Z'],
    [edge,'M-62 -14L-57 -19H-52L-47 -15L-55 -16Z M-46 -15H-19L-22 -12H-41Z M-12 -20H-6L-3 -17V16L-9 22L-7 -14Z'],
    ['#142036','M-63 8L-56 14L-48 8L-43 10H-22L-15 7V18L-20 14H-45L-51 18H-58L-63 13Z'],
    ['#bc8145','M-51 -20H-46V19H-51Z M-19 -19H-14V21H-19Z M-48 0L-33 -19L-17 0L-33 19Z'],
    ['#ffe599','M-51 -20H-47V-5H-51Z M-19 -18H-15V-3H-19Z M-48 0L-33 -19L-17 0L-33 -12Z'],
    [outline,'M-43 0L-33 -12L-22 0L-33 12Z'],
    ['#e37138','M-40 0L-33 -8L-26 0L-33 8Z'],
    ['#fff4b4','M-37 0L-33 -7L-31 0L-33 5Z']
  ]);
}

function blade(c:Pen,short:boolean){
  if(short){
    draw(c,[
      [outline,'M-75 0L-68 -8L-62 -5H-52L-52 -16L-44 -13L-38 -7L-26 -10L0 0L-35 9L-43 8L-49 15L-54 17L-52 5H-62L-68 8Z'],
      ['#4f8c91','M-46 -4L-26 -7L0 0L-32 6L-46 4Z'],
      ['#ccfff2','M-46 -4L-26 -7L0 0L-34 -1L-42 2Z M-34 5L0 0L-19 4Z'],
      ['#552741','M-67 -3H-48V3H-67Z'],
      [gold,'M-73 0L-68 -5L-63 0L-68 5Z M-50 -13L-41 -7L-39 4L-51 14L-46 3Z M-61 -3H-58V3H-61Z'],
      ['#145c63','M-51 0L-44 -7L-37 0L-44 7Z'],
      ['#8effd2','M-49 0L-44 -4L-39 0L-44 4Z']
    ]);
    return;
  }
  draw(c,[
    [outline,'M-106 0L-97 -8L-89 -5H-75L-82 -19L-73 -17L-63 -9L-55 -12L-47 -8L-22 -6L0 0L-22 6L-47 8L-55 12L-63 9L-73 17L-82 19L-75 5H-89L-97 8Z'],
    ['#73402e','M-96 -3H-66V3H-96Z'],
    [steel,'M-64 -5L-55 -9L-47 -5L-22 -4L0 0L-22 4L-47 5L-55 9L-64 5Z'],
    [edge,'M-64 -5L-55 -9L-47 -5L-22 -4L0 0H-64Z'],
    ['#425472','M-61 0H-15L-54 4Z'],
    ['#fff8d3','M-57 -2L-12 0L-57 2Z'],
    ['#c48648','M-78 -16L-64 -8V8L-78 16L-72 5V-5Z M-103 0L-97 -6L-91 0L-97 6Z M-90 -4L-86 -4L-88 4H-92Z M-81 -4H-77L-79 4H-83Z'],
    [gold,'M-78 -16L-60 -5L-58 0H-71Z M-78 16L-67 2L-60 5Z M-103 0L-97 -6L-97 1Z'],
    [outline,'M-77 0L-67 -9L-57 0L-67 9Z'],
    ['#f49258','M-73 0L-67 -5L-61 0L-67 5Z']
  ]);
}

function lance(c:Pen){
  draw(c,[
    [outline,'M-108 -5H-46L-39 -9L-31 -7L-24 -12L0 0L-24 12L-31 7L-39 9L-46 5H-108Z'],
    [leather,'M-106 -3H-40V3H-106Z'],
    [gold,'M-106 -3H-40V-1H-106Z M-45 -6H-39V6H-45Z M-36 -6H-33V6H-36Z'],
    [steel,'M-31 0L-24 -9L0 0L-24 9Z'],
    [edge,'M-31 0L-24 -9L0 0Z'],
    ['#38516c','M-29 0L-23 5L-10 1Z'],
    ['#872032','M-47 1Q-58 17 -85 15L-72 11L-78 7Q-61 10 -51 2Z'],
    ['#ef6856','M-47 1Q-59 7 -64 12L-50 7Z M-47 -3H-53V5H-47Z']
  ]);
}

function sceptre(c:Pen){
  draw(c,[
    [outline,'M-94 -5H-53L-44 -10L-39 -6L-29 -16L-10 -19L-16 -12L0 0L-16 12L-10 19L-29 16L-39 6L-44 10L-53 5H-94Z'],
    ['#785078','M-93 -3H-40V3H-93Z'],
    [gold,'M-93 -3H-40V-1H-93Z M-55 -6H-50V6H-55Z M-46 -7H-42V7H-46Z'],
    ['#c5905a','M-42 0L-30 -13L-14 -16L-29 -8L-33 0L-29 8L-14 16L-30 13Z'],
    ['#9853d0','M-34 0L-19 -10L-2 0L-19 10Z'],
    ['#ebd2ff','M-34 0L-19 -10L-2 0L-21 -4Z M-25 0L-19 -4L-13 0L-19 5Z']
  ]);
  light(c,-18,0,22,'#d1afff',.45);
}
