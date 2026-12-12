import type {ProjectileVfxKind} from '../../shared/types';

type Dot=(x:number,y:number,w:number,h:number,color:string)=>void;
type Line=(x:number,y:number,u:number,v:number,color:string)=>void;
const colors={
  poison:'#b2ed54',necrotic:'#cf9aff',radiant:'#ffd472',
  curse:'#fd7be2',thunder:'#93dcff',blood:'#ff4a59'
};
type School=keyof typeof colors;
export function schoolFor(kind:ProjectileVfxKind):School|undefined{
  return Object.hasOwn(colors,kind)?kind as School:undefined;
}
export function spellColor(school:School){return colors[school];}

const {sin,cos,PI,round}=Math;
const ivory='#fff9da',ink='#160e28';
const skull=[
  '..vvvvv..','.vwwwwwv.','vwwwwwwwv','vw##w##wv','vv##v##vv',
  '.vvv#vvv.','..wwwww..','..w.w.w..'
];
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
function oval(p:Dot,x:number,y:number,w:number,h:number,color:string,phase=0,arc=1){
  const count=Math.ceil(Math.max(w,h)*7);
  for(let i=0;i<count*arc;i++){
    const a=phase+2*PI*i/count;
    p(x+cos(a)*w,y+sin(a)*h,1,1,color);
  }
}
function spark(p:Dot,x:number,y:number,size:number,color:string){
  const r=round(size);
  p(x-r,y,2*r+1,1,color);p(x,y-r,1,2*r+1,color);p(x,y,1,1,ivory);
}
function eye(p:Dot,x:number,y:number,opening:number,color:string){
  for(let i=-8;i<=8;i++){
    const h=round((1-Math.abs(i/8)**1.5)*4*opening);
    p(x+i,y-h,1,1+2*h,ink);
    p(x+i,y-h,1,1,color);p(x+i,y+h,1,1,color);
  }
  if(opening>.45){
    p(x-1,y-2,3,5,color);p(x,y-1,1,3,ink);p(x+1,y-2,1,1,ivory);
  }
}

// Stage time ends at 570 on contact. Matching this clock keeps the leading pixel
// at the target even during slow motion, paused previews and skipped frames.
export function castSpell(kind:School,t:number,x:number,y:number,p:Dot,line:Line){
  const u=clamp((t-310)/260),charge=clamp(t/310),c=colors[kind];
  const at=(v:number)=>x+(73-x)*v;
  const level=(v:number)=>y+(30-y)*v;
  if(kind==='radiant'){
    const a=clamp(u*1.75);
    const cx=at(a),cy=y+(8-y)*a-sin(a*PI)*6;
    for(let i=0;i<5;i++)spark(p,cx-i*2,cy+sin(i+t/60)*2,1,c);
    spark(p,cx,cy,charge*4,c);
    if(a===1){
      const drop=clamp((u-.58)/.42);
      oval(p,73,8,10,3,c);
      p(72,8,3,round(22*drop),c);p(73,8,1,round(22*drop),ivory);
    }
  }else if(kind==='poison'){
    for(let i=7;i>=0;i--){
      const v=clamp(u-i*.044),cx=at(v),cy=level(v)-sin(v*PI)*12;
      const r=i?1:round(1+2*charge);
      const yy=cy+(i?i*.55*sin(t/52+i):0);
      p(cx-r,yy-r+1,2*r+1,2*r-1,'#63b83f');
      p(cx-r+1,yy-r,2*r-1,2*r+1,c);p(cx-1,yy-1,1,1,ivory);
    }
  }else if(kind==='necrotic'){
    const cx=at(u),cy=level(u)-5*sin(PI*u);
    for(let i=1;i<15;i++)for(const dir of [-1,1]){
      p(cx-i,cy+dir*(2+2*sin(i/3+t/48)),1,2,i%3?'#7847c5':c);
    }
    if(charge>.4)skull.forEach((row,j)=>[...row].forEach((ch,i)=>{
      if(ch!=='.')p(cx-4+i,cy-4+j,1,1,ch==='w'?ivory:ch==='#'?ink:c);
    }));
  }else if(kind==='curse'){
    const cx=at(u),cy=level(u)-sin(u*PI)*6;
    oval(p,cx,cy,10,7,c,t/100,.35);oval(p,cx,cy,10,7,c,t/100+PI,.35);
    eye(p,cx,cy,charge,c);
  }else if(kind==='thunder'){
    for(let i=0;i<4;i++){
      const v=clamp(u-i*.17),r=charge*(4+v*8-i*.8);
      oval(p,at(v),level(v),r*.38,r,i%2?c:ivory);
      if(v>0)line(at(v)-4,level(v)-r,at(v),level(v)-r,c);
    }
  }else{
    for(let i=0;i<3;i++){
      const a=i*2*PI/3;
      for(let j=7;j>=0;j--){
        const v=clamp(u-j*.025);
        const r=(1-v)*charge*8;
        const angle=a+t/55-j*.24;
        const cx=at(v)+cos(angle)*r*.6,cy=level(v)+sin(angle)*r;
        p(cx,cy,j?1:2,j<3?2:1,j>4?'#81193d':c);
        if(!j)p(cx,cy,1,1,ivory);
      }
    }
  }
}

// Effects follow the defender after recoil. Ground residue stays at the impact site.
export function spellImpact(kind:School,contact:number,bx:number,by:number,p:Dot,line:Line){
  if(contact<0||contact>=1280)return;
  const c=colors[kind],u=contact/1280,burst=clamp(contact/360),fade=clamp((1-u)*4);
  const cx=bx+6,cy=by+7;
  if(contact<118)spark(p,73,30,9*(1-contact/118),ivory);
  if(kind==='poison'){
    const span=round(16*burst*fade);
    p(78-span,42,span*2+1,1,'#589d2d');p(79-span,41,span+1,1,c);
    for(let i=0;i<11;i++){
      const v=(u*1.9+i*.39)%1;
      const x=78+sin(i*5.2)*span+2*sin(v*5),y=40-v*(9+i%6*3);
      if(y<41-24*burst||v>fade)continue;
      oval(p,x,y,1+i%2,1+i%2,c);p(x-1,y-1,1,1,ivory);
    }
  }else if(kind==='radiant'){
    const width=round(5*sin(PI*clamp(contact/490)));
    if(width){
      p(73-width,0,width*2+1,42,'#ffc74598');
      p(72,0,3,42,ivory);oval(p,73,41,3*width,3,c);
    }
    for(let i=0;i<13;i++){
      const v=(u+i*.29)%1;
      if(v<fade)spark(p,74+sin(i*13)*18*burst,42-v*36,2*sin(v*PI),c);
    }
  }else if(kind==='necrotic'){
    for(let i=0;i<5;i++){
      const v=clamp(u*1.52-i*.12);
      if(v<=0||v>=1)continue;
      for(let j=7;j>=0;j--){
        const a=clamp(v-j*.014),x=cx+(32-cx)*a,y=cy+(29-cy)*a-(12+i*2)*sin(a*PI)+i-3;
        p(x,y,j<2?2:1,j<2?2:1,j>3?'#7b4cc9':j?c:ivory);
      }
    }
  }else if(kind==='curse'){
    const h=clamp((1-u)*3)*burst;
    eye(p,cx,cy-12,h,c);
    for(const d of [-1,1]){
      const x=cx+d*(14-6*burst+5*(1-fade));
      line(x,cy-6,x+d*3,cy,ink);line(x+d*3,cy,x,cy+6,c);
      line(x,cy-6,x+d*2,cy,c);
    }
  }else if(kind==='thunder'){
    for(let i=0;i<3;i++){
      const v=clamp((contact-i*137)/580);
      if(v>0&&v<1)for(const dir of [-1,1]){
        const r=4+v*24,phase=dir===1?-.91:PI-.91;
        oval(p,73,30,r,r*.57,i===0?ivory:c,phase,.29);
        oval(p,73,30,r+2,r*.57,c,phase,.29);
      }
    }
  }else{
    for(let i=0;i<13;i++){
      const a=i*2.4+u*5,d=(4+i%5*3)*burst;
      const x=cx+cos(a)*d,y=cy+sin(a)*d*.6-u*u*23;
      if(y<2||i>fade*13)continue;
      line(x,y,x-sin(a)*3,y+3,c);p(x,y,1,1,ivory);
    }
  }
}
