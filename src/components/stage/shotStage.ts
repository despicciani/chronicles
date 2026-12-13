import type {ShotStyle} from '../../shared/types';

type Dot=(x:number,y:number,w:number,h:number,color:string)=>void;
type Stroke=(x:number,y:number,u:number,v:number,color:string)=>void;

const hood=[
  '..sssss......',
  '.sbbbsss.....',
  '.sbbbbyss....',
  'bsbbbhhyss...',
  'bssb####yy#..',
  '.bsb#hh##....',
  '..bb#bbb#....',
  '...byyyy#....',
  '..Rrbbssbb...',
  '.Rrbsbsbbb...',
  '.rrbsbybsbb..',
  'Rr#bb#bbb#...',
  'rr#yyyhyy#...',
  'Rr#bsbbbbs#..',
  'r.bb##bb#b#..',
  '..bs#..#bb#..',
  '.bb#....#bs#.',
  '.###....####.',
];
const hat=[
  '....sysss....',
  '...sbbbbs....',
  '...byyyyy#...',
  'ssshhhhhhhsss',
  '.bb######bb..',
  '..bb#hh#b....',
  '..Rb#bbb#....',
  '..Rryyyyb....',
  '.Rrbsbsb#....',
  '.rrbsbysb#...',
  'Rrbbsbybb#...',
  'rrbsbbbsbb...',
  'rr#yyyhyy#...',
  'Rr#bsbbbbs#..',
  'rbbs##bb#bb..',
  'bbsb#..#bbb..',
  '.bb#....#bs#.',
  '.###....####.',
];
export const outfit={
  shot:{rows:hat,s:'#8b8593',b:'#3a3149',r:'#862534',R:'#dc5633'},
  bow:{rows:hood,s:'#8fc486',b:'#1d4541',r:'#266353',R:'#64ae80'},
  bolt:{rows:hat,s:'#94a8c3',b:'#303456',r:'#634630',R:'#ba6940'},
  throw:{rows:hood,s:'#b091dc',b:'#413564',r:'#872653',R:'#f58386'},
  spear:{rows:hood,s:'#de9a64',b:'#543139',r:'#ae4528',R:'#ffbe50'},
};

// All sequences meet the defender on the same frame as the magic and melee scenes.
export function drawShot(style:ShotStyle,t:number,x:number,y:number,dot:Dot,line:Stroke,
  tween:(a:number,b:number)=>number,accent:string,sleeve?:string,marksman=false){
  const ink='#180f21',gold='#eab363',white='#fff5ce',steel='#aadaed';
  const release=style==='shot'?464:style==='bolt'?387:320;
  const draw=tween(35,release-30), relax=tween(735,1280);
  const snap=tween(release,release+55)-tween(release+55,release+255);
  const u=Math.max(0,Math.min(1,(t-release)/(570-release)));
  const hand=x+14,level=y+9+4*(1-draw)+relax*4;
  const arm=(a:number,b:number)=>{
    line(x+6,y+9,a,b,ink);line(x+6,y+8,a,b-1,sleeve??outfit[style].s);
    dot(a-1,b-1,2,2,gold);
  };
  if(style==='bow'){
    const d=draw-tween(release,release+55);
    const bend=5+3*d+snap;
    arm(hand,level);
    for(const side of [-1,1]){
      line(hand,level,hand-2,level+side*6,gold);
      line(hand-2,level+side*6,hand-bend,level+side*10,gold);
      line(hand-bend,level+side*10,hand-4-8*d,level,steel);
      dot(hand-bend,level+side*10,1,1,white);
    }
    line(hand-4-8*d,level,x+3-4*d,level+2,ink);
    if(t<570){
      const tail=hand-4-8*d;
      const tip=t<release?tail+15:hand+3+(73-hand-3)*u;
      const h=level-3*u;
      const end=h+u;
      line(tip-14,end,tip,h,white);
      dot(tip-14,end-1,3,2,'#fb9253');dot(tip-1,h-1,2,3,steel);
      if(u>0)line(tip-20,end,tip-15,end,accent);
    }
  }else if(style==='bolt'||style==='shot'){
    const gun=style==='shot';
    const a=hand-2*snap,b=level-(marksman?1.5:gun?5:1)*snap;
    arm(a,b+1);
    line(x+5,level+1,a+7,b,ink);line(x+6,level,a+7,b-1,steel);
    line(x+6,level+2,a+4,b+1,gold);
    if(gun){
      if(marksman){
        dot(a-5,b-1,12,2.5,'#101825');dot(a-4,b-.5,10,.5,'#71859b');
        dot(a-1,b+1,2,2,'#172333');dot(a-1,b+1,1,1,'#49617a');
        dot(a-3,b-3,8,1,ink);dot(a-2,b-3,5,.5,steel);
        dot(a-3,b-3.5,1,2,'#516479');dot(a+4,b-3.5,1,2,'#8097ab');
        dot(a+4.5,b-3,1,1,'#7fefff');dot(a,b-2,1,2,ink);
        dot(a+6,b,5,1,'#6b8997');dot(a+8,b-.5,4,1.5,'#475771');
        dot(a+8,b-.5,4,.5,'#9aaabc');dot(a+6,b-.5,2,.5,'#b1cce4');
      }
      dot(a+6,b-2,2,4,ink);dot(a,b-1,1,2,gold);
      if(t>release&&t<release+104){
        for(let i=-2;i<=2;i++)line(a+(marksman?12:8),b,a+(marksman?14:10)+snap*(9-3*Math.abs(i)),b+i*3,i?'#ff9532':white);
        dot(a+(marksman?12:8),b-2,4,4,white);
      }
      if(t>=release&&t<570){
        if(marksman)line(a+12+(72-a-12)*u,b+(30-b)*u,a+15+(74-a-15)*u,b+(30-b)*u,white);
        else line(36+u*36,33-u*3,44+u*30,32-u*3,white);
      }
      for(let i=0;i<13;i++){
        const m=(t-release-i*9)/560;
        if(m<0||m>1)continue;
        dot(39+m*(8+i%5*3),31-m*(7+i%4*4)+Math.sin(m*7+i)*2,2,2,m<.6?'#d3c9b0be':'#c4b6a455');
      }
    }else{
      for(const side of [-1,1]){
        line(a+4,b,a+1,b+side*5,gold);line(a+1,b+side*5,a-4+snap*6,b,steel);
      }
      if(t<570){
        const tip=hand+7+(72-hand-7)*u;
        line(tip-10,level-1-u*2,tip,level-1-u*2,white);dot(tip-1,level-2-u*2,2,3,accent);
      }
    }
  }else{
    const spear=style==='spear';
    const reach=tween(206,release);
    const a=x+10-10*draw+16*reach-6*relax;
    const b=y+8-10*draw+10*reach+4*relax;
    arm(a,b);
    if(t<570){
      const cx=a+(72-a)*u,cy=b+(31-b)*u;
      const angle=spear?Math.atan2(31-b,72-a):-2+u*14;
      const dx=Math.cos(angle),dy=Math.sin(angle),len=spear?10:6;
      line(cx-dx*len,cy-dy*len,cx+dx*len,cy+dy*len,spear?gold:steel);
      line(cx,cy-1,cx+dx*len,cy+dy*len-1,white);
      line(cx-2*dy,cy+2*dx,cx+2*dy,cy-2*dx,gold);
      if(u>0)for(let i=1;i<6;i++)dot(cx-i*2,cy+2*i*(b-31)/(72-a),1,1,accent);
    }
  }
}
