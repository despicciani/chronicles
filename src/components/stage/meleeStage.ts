import type {MeleeStyle} from '../../shared/strikeScenes';

type Dot=(x:number,y:number,w:number,h:number,color:string)=>void;
type Line=(x:number,y:number,u:number,v:number,color:string)=>void;
type Tween=(a:number,b:number)=>number;
const ink='#150e23',shade='#536180',steel='#afc9de',edge='#fff7d6',gold='#ffb446';

// Offsets are relative to the shared run cycle. All contacts meet the same impact beat.
export function meleeStep(style:MeleeStyle|undefined,tween:Tween){
  const rush=tween(365,570)-tween(705,1200);
  const hop=tween(245,437)-tween(437,588);
  switch(style){
    case 'dagger':return [8*rush,0];
    case 'fist':return [9*rush,-2*hop];
    case 'thrust':return [-4*rush,0];
    case 'hammer':return [-2*rush,-6*hop];
    case 'axe':return [-1*rush,-2*hop];
    default:return [0,0];
  }
}

export function drawMelee(style:MeleeStyle,t:number,x:number,y:number,paint:Dot,line:Line,
  tween:Tween,accent:string,sleeve=steel){
  const {sin,cos,PI}=Math;
  const load=tween(20,288),strike=tween(366,570),recover=tween(805,1330);
  const extend=strike-recover,wind=load-strike;
  const arm=(px:number,py:number)=>{
    line(x+8,y+10,px,py,ink);
    line(x+8,y+9,px,py-1,sleeve);
    paint(px-1,py-1,3,3,ink);paint(px,py-1,2,2,gold);
  };
  if(style==='fist'){
    const punch=tween(458,570)-tween(718,960);
    const jab=tween(240,353)-tween(353,458);
    const hand=(px:number,py:number)=>{
      arm(px,py);
      paint(px-1,py-3,5,5,ink);paint(px,py-2,3,3,accent);
      paint(px+1,py-2,2,1,edge);paint(px-1,py,2,1,sleeve);
    };
    hand(x+9+5*jab,y+12-3*jab);
    const px=x+10+6*punch-4*wind,py=y+9+3*wind-punch;
    if(punch>0&&t<710)for(let i=-1;i<=1;i++)
      line(px-7*punch,py+i*3+1,px+2,py+i*2,i?accent:edge);
    hand(px,py);
    if(t>570&&t<815){
      const u=tween(570,815);
      for(let i=0;i<30;i++){
        const a=i*PI/15;
        paint(72+u*(11+6*cos(a)),32+sin(a)*14*u,1,1,i%3?edge:accent);
      }
    }
    return;
  }

  // Each arc has its own follow-through. The staff turns through a full revolution.
  const follow=tween(570,735)-recover;
  let angle=-1.05-1.52*load+2.35*strike+.38*follow-.83*recover;
  let reach=14,px=x+11+extend-2*wind,py=y+10-3*wind;
  if(style==='hammer'){
    angle=-1.25-1.26*load+2.28*tween(416,570)+.36*follow-1.02*recover;
    reach=15;py-=2*wind;
  }else if(style==='thrust'){
    angle=-.42+.43*wind+.32*extend;
    px=x+10-5*wind+5*extend;reach=19;
  }else if(style==='dagger'){
    angle=-.86+2.46*load-1.98*strike-.9*follow-.48*recover;
    py-=wind+2*extend;px+=2*extend;reach=8;
  }else if(style==='staff'){
    angle=-1.28+2*PI*tween(84,482)+1.12*strike+.49*follow-1.12*recover;
    py-=5*(tween(32,118)-tween(442,570));
    reach=15;
  }
  const c=cos(angle),s=sin(angle);
  const X=(a:number,b=0)=>px+c*a-s*b,Y=(a:number,b=0)=>py+s*a+c*b;
  function stroke(a:number,b:number,u:number,v:number,color:string){
    line(X(a,b),Y(a,b),X(u,v),Y(u,v),color);
  }
  const glow=tween(366,518)-tween(576,740);
  if(style==='thrust'){
    if(glow>0)for(const dir of [-1,1]){
      stroke(18-16*glow,dir*2,17,dir,accent);
      stroke(11-9*glow,dir*3,14,dir*2,edge);
    }
  }else if(glow>0){
    const sign=style==='dagger'?1:-1;
    for(let i=0;i<22*glow;i++){
      const a=angle+sign*i*.073;
      const r=reach+(style==='dagger'?1:2);
      const len=(1-i/22)*4;
      line(px+cos(a)*(r-len),py+sin(a)*(r-len),px+cos(a)*r,py+sin(a)*r,accent);
      paint(px+cos(a)*r,py+sin(a)*r,1,1,edge);
    }
  }
  const back=style==='thrust'?-14:style==='staff'?-10:-3;
  stroke(back,1,reach-1,1,ink);
  stroke(back,0,reach-1,0,'#ad6844');
  stroke(back,-1,reach-1,-1,'#f1bb78');
  stroke(back,-1,back,1,gold);
  if(style==='hammer'){
    for(let i=-5;i<=5;i++)stroke(12,i,18,i,Math.abs(i)===5?ink:Math.abs(i)>=3?steel:shade);
    stroke(13,-4,13,4,edge);stroke(17,-4,17,4,edge);
    stroke(15,-2,16,0,accent);stroke(16,0,15,2,accent);stroke(15,2,14,0,edge);
    if(t>590&&t<1100){
      const u=tween(590,1100);
      for(const d of [-1,1])for(let i=0;i<7;i++)
        paint(71+d*(2+i*2)*u,41-sin(u*PI)*(3+i%3*3),2,1,i%2?accent:shade);
    }
  }else if(style==='axe'){
    for(let i=0;i<=6;i++){
      const left=12-Math.round(i*.62),right=16+Math.round(i*.55);
      stroke(left,i,right,i,i===6?edge:i===5?steel:shade);
      stroke(left,i,left+1,i,steel);
      stroke(right,i,right,i,edge);
    }
    stroke(12,-2,16,-2,steel);stroke(13,-1,15,2,gold);
    stroke(11,4,17,4,accent);
  }else if(style==='staff'){
    for(const a of [-9,-7,11,13])stroke(a,-1,a,1,gold);
    for(const a of [reach,back]){
      paint(X(a)-2,Y(a)-2,5,5,ink);
      paint(X(a)-1,Y(a)-1,3,3,accent);paint(X(a),Y(a)-1,1,2,edge);
    }
  }else{
    const root=reach-6;
    stroke(root,-2,root,2,gold);
    stroke(root+1,1,reach,0,shade);
    stroke(root+1,0,reach,0,steel);
    stroke(root+1,-1,reach,0,edge);
    if(style==='thrust')stroke(root-1,1,root-4,3+sin(t/67),'#f44642');
  }
  arm(px,py);
}
