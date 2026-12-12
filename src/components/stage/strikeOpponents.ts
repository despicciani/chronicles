import {STRIKE_IMPACT} from '../../shared/strikeTiming';
import type {StrikeFoe} from '../../shared/strikeFoe';

type Paint=(x:number,y:number,w:number,h:number,c:string)=>void;
type Opponent=Exclude<StrikeFoe,'wraith'>;
type Drawing={rows:string[];colors:string[];weight:number;offset:number};

// Sprites face left. Palette order is shadow, midtone, highlight, eyes, trim, glint.
const figures:Record<Opponent,Drawing>={
  skeleton:{weight:1,offset:0,colors:['#615365','#aa9680','#f6e2b4','#7ffff5','#ad393c','#fffde1'],rows:[
    '...#####.....',
    '..#hhsss#....',
    '.#hsssssB#...',
    '.#sssssBB#...',
    '.###ss##B#...',
    '.#y#s#y#B#...',
    '.#ss#sss#....',
    '..#s#s#B#....',
    '...#BBB#.....',
    '..#rrrrrr##..',
    '.#s#sBBss#r#.',
    '.#B#ssBs#B#r#',
    '#s#s#sB###s#r',
    '#s#sssBs##s#.',
    '.#.#sBBB#.#..',
    '...#s##B#....',
    '..#B#..#s#...',
    '..#s#...#s#..',
    '..#B#...#B#..',
    '.#ss#..#ssB#.',
    '.####..#####.',
  ]},
  goblin:{weight:.82,offset:0,colors:['#365449','#7a9f47','#c2e763','#ffdf61','#ac4836','#fff4c1'],rows:[
    '.....####....',
    '...#sssss#..#',
    '..#hsssB#ssh#',
    '..#BBssBsBs#.',
    '.#sy#BsBBs#..',
    '#hssssssB#...',
    '.#h##hBB#....',
    '..#rrrrrr##..',
    '..#BsBB###rr#',
    '.#s#rBr#s#...',
    '.#B#BBB#B#...',
    '..#rrrrB#....',
    '..#B###B#....',
    '.#ss#.#ss#...',
    '.####.####...',
  ]},
  orc:{weight:1.38,offset:0,colors:['#314440','#68915b','#add891','#ffb64b','#ac4636','#fff4ca'],rows:[
    '.......##......',
    '....##rrr#.....',
    '...#hsssrr#....',
    '..#ssssBsB#....',
    '..###s###B#....',
    '.#sy#sBy#Bss#..',
    '.#hsssssBB##...',
    '.#w###w#BB#....',
    '..#sssssB#.....',
    '..#rrrBBB####..',
    '.#s#rrrB#wwww#.',
    '#ss#sBr#BBBBBB#',
    '#sB#Bsr#r#sssB#',
    '#BB#BsBBr#ssBB#',
    '.##rrryrr#sBB#.',
    '..#BB#BBB#BB#..',
    '..#B###BB###...',
    '.#BB#.#BBB#....',
    '.#rr#..#rr#....',
    '#BBB#.#BBBB#...',
    '#####.######...',
  ]},
  brute:{weight:1.75,offset:-2,colors:['#563244','#b36a45','#eda960','#ffe56d','#873042','#fff0c9'],rows:[
    '.......###.........',
    '.....##hss##.......',
    '....#hhssssB#......',
    '...#hsssssBB#......',
    '...#BBssBBBB#......',
    '..#s##ss###BB#.....',
    '..#sy#ssBy#BB#.....',
    '.#hsshsBsssB###....',
    '..#w#####wBB#ss##..',
    '..#sssssBBB#sssss#.',
    '.#hs#BBBBB#shssBB#.',
    '#hsBs#rrr#shsssssB#',
    '#ssBsBr#r#sssBBBBB#',
    '#sB#sBr#rs#rrsrrrB#',
    '#BB#ssrsss#BBBBBBB#',
    '#rr#hsssssB#shssB#.',
    '#sB#ssssBBB#sssBB#.',
    '.##rrryyrrr#ssBBB#.',
    '...#BBrrBBB#BB###..',
    '...#B#rr#BB###.....',
    '...#sB###ssB#......',
    '...#sB#..#sB#......',
    '..#rrr#..#rrr#.....',
    '.#BBBB#.#BBBBB#....',
    '.######.#######....',
  ]},
  cultist:{weight:.96,offset:0,colors:['#332148','#7a3879','#eb6a83','#8cfff8','#561d46','#ffcc71'],rows:[
    '......##......',
    '.....#hs#.....',
    '....#hsss#....',
    '...#hsssBs#...',
    '..#h###sBs#...',
    '.#s#####sBB#..',
    '.#By#y##sBB#..',
    '.#B####sBBB#..',
    '..#B##sBBB#...',
    '..#swwrrssB#..',
    '.#s#ywrr#ss#..',
    '.#s#Brwr#Bs#..',
    '#sB#Brrw#BB#..',
    '#BB#BrBr#sBB#.',
    '.##sBrBrB#BB#.',
    '..#sBrBrBB##..',
    '..#sBrBrrBs#..',
    '.#ssBrBrrBsB#.',
    '.#sBBrBrrBBs#.',
    '#swsswswwwssB#',
    '##############',
  ]},
  wolf:{weight:.94,offset:-2,colors:['#30364f','#667b96','#b2d2e1','#ffe175','#533652','#fff8df'],rows:[
    '....#..#..............',
    '....##.##.............',
    '...#hs#ss#............',
    '..#hhsssBB#######.....',
    '.#s#shssBhsssssss#....',
    '.#sysBsshsssssBsBB#...',
    '#hssBsshsBBsBBBBBBs#..',
    '#BswwhsssBBBBBBsBB#s#.',
    '.####hssBBB###sBB#.#s#',
    '....#hsB#B#..#sB#..#B#',
    '....#sB#B#..#BB#....#B',
    '...#Bs#B#...#Bs#......',
    '...#s##B#....#sB#.....',
    '..#hh#BB#...#hhB#.....',
    '..#######...#####.....',
  ]},
  slime:{weight:.76,offset:-1,colors:['#154056','#248993','#50e7c7','#fff5a2','#35b598','#d4fff2'],rows:[
    '.....######......',
    '...##wwhhrr##....',
    '..#hwhrrrssss#...',
    '.#hwhrrrssssss#..',
    '.#hrrssssssrss#..',
    '#hrssssssrsssss#.',
    '#rs##ssss##ssBs#.',
    '#ss#yssss#yssBB#.',
    '#ssBBBBBBBBssBB#.',
    '#ssBBBBBBBBBBBBB#',
    '#sBBBBBssBBBBBBB#',
    '.###############.',
  ]},
  dragon:{weight:1.65,offset:-3,colors:['#542039','#b7353e','#ff7040','#fff562','#e4973e','#fff4ba'],rows:[
    '..........w...w.............',
    '.........ww..w..............',
    '........#ss#w...............',
    '......##hssB##..............',
    '.....#hhsssssB##............',
    '....#s##ssBssBBB#...........',
    '...#sBy#sssBssBBBw..........',
    '.##hssssssB#BssBB#..........',
    '#hs#ssssBB#.#ssBBBw.........',
    '#BsBB####w..#rsBBB#.........',
    '.#ww#..#w...#rsBBBw.........',
    '..######...#rrsBBs###.......',
    '..........#rrssBshsss##.....',
    '.........#rrrssssssssBB##..w',
    '........#rrrsBBsBBsBBBBBB#s#',
    '.......#rrrsBBssBsBBBB#Bss#.',
    '.......#rrssB#sBsBBBBB####..',
    '.......#rrsBB#BB#ssBB#......',
    '......#ssB#####.#ssB#.......',
    '......#sB#......#sBB#.......',
    '.....#sBB#.....#ssBB#.......',
    '....#wwBB#....#wwBBB#.......',
    '....######....#######.......',
  ]},
};

export function foeWeight(foe?:StrikeFoe){
  return foe&&foe!=='wraith'&&Object.hasOwn(figures,foe)?figures[foe].weight:1;
}

export function drawOpponent(foe:Opponent,x:number,y:number,ms:number,recoil:number,landing:number,
  flash:boolean,accent:string,p:Paint){
  const art=figures[foe];
  const {sin,cos,PI,round}=Math;
  const reach=sin(recoil*PI);
  const breath=sin(ms/226);
  const height=art.rows.length;
  const left=x+art.offset,top=y+18-height;
  const [dark,mid,high,eyes,trim,light]=art.colors;
  const colors:Record<string,string>={'#':'#100c19',B:dark,s:mid,h:high,y:eyes,r:trim,w:light};
  const lean=reach*5/art.weight;
  const sink=(landing*2+breath*.48);
  const bend=foe==='slime'?2*sin(ms/128)+landing*3:0;
  const t=ms/156;
  if(foe==='dragon'){
    // The wing hinge follows the shoulder while the tip lags the recoil.
    for(let i=0;i<18;i++){
      const u=i/18;
      const xx=left+14+i+lean*.55;
      const yy=top+14-u*(23+sin(t)*3-10*reach)-sin(u*PI)*5;
      const length=round((1-u)*10+sin(u*PI)*6);
      p(xx,yy,1,length,dark);
      p(xx,yy,1,1,flash?light:high);
      if(i%5===1)p(xx,yy+1,1,length,mid);
    }
  }
  const pulse=foe==='cultist'?sin(t)*1.4:0;
  for(let j=0;j<height;j++){
    const row=art.rows[j],u=(height-1-j)/(height-1);
    const squeeze=(bend+sink)*u;
    for(let i=0;i<row.length;i++){
      const ch=row[i];if(ch==='.')continue;
      const cape=foe==='cultist'&&j>11?(j-11)*.19*sin(t+j*.64):0;
      const tail=foe==='wolf'&&i>17?(i-17)*.7*cos(t+i*.38):0;
      const px=left+i+lean*u+cape+bend*(i-8)*.07;
      const py=top+j+squeeze+tail+pulse;
      const rim=ch==='#'&&(row[i-1]==='.'||!i)&&u>.24;
      const color=flash?light:rim?(ms>STRIKE_IMPACT&&ms<STRIKE_IMPACT+230?accent:'#857797'):colors[ch];
      const width=round((px+1+bend*.07)*2)-round(px*2);
      const size=round((py+1-squeeze/(height-1))*2)-round(py*2);
      p(px,py,Math.max(2,width)/2,Math.max(2,size)/2,color);
    }
  }
  if(foe==='cultist'){
    for(let i=0;i<6;i++)p(x+6+9*cos(i*PI/3+t*.4),y+11+3*sin(i*PI/3+t*.4),1,1,eyes);
  }
  if(foe==='slime'){
    for(let i=0;i<3;i++){
      const v=(ms/720+i*.31)%1;
      p(x+2+i*5,top-6*v+bend,1,1,high);
    }
  }
  if(foe==='dragon'&&!flash){
    for(let i=0;i<5;i++){
      const v=(ms/780+i*.18)%1;
      p(left+lean-5*v,top+9-v*4+sin(t+i)*.5,1,1,v<.45?'#ffb339':'#ba898244');
    }
  }
}
