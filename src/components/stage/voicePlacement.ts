export type Bounds={x:number;y:number;w:number;h:number};
function overlap(a:Bounds,b:Bounds){
  return Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*
    Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
}
const clamp=(n:number,low:number,high:number)=>Math.max(low,Math.min(high,n));
export function placeVoice(token:Bounds,w:number,h:number,frame:Bounds,placed:Bounds[],obstacles:Bounds[]){
  const cx=token.x+token.w/2,cy=token.y+token.h/2;
  const anchor=cx-w/2;
  const above=token.y-h-29,below=token.y+token.h+14;
  const candidates=[
    [anchor,above],[anchor,below],
    [token.x-w+token.w*.65,above],[token.x+token.w*.35,above],
    [token.x-w-10,token.y-h-8],[token.x+token.w+10,token.y-h-8],
    [anchor-w*.38,above],[anchor+w*.38,above],
    [anchor-w*.38,below],[anchor+w*.38,below],
    [token.x+token.w+12,cy-h/2],[token.x-w-12,cy-h/2],
    ...placed.flatMap(b=>[[anchor,b.y-h-9],[anchor,b.y+b.h+9],[b.x-w-9,above],[b.x+b.w+9,above]]),
  ];
  let best:Bounds={x:anchor,y:above,w,h},score=Infinity;
  for(const [u,v] of candidates){
    const x=clamp(u,frame.x,frame.x+frame.w-w),y=clamp(v,frame.y,frame.y+frame.h-h);
    const rect={x,y,w,h};
    const pad={x:x-4,y:y-4,w:w+8,h:h+8};
    const cost=placed.reduce((n,b)=>n+overlap(pad,b)*500,0)+overlap(pad,token)*80+
      obstacles.reduce((n,b)=>n+overlap(pad,b)*10,0)+Math.hypot(x-anchor,y-above);
    if(cost<score){score=cost;best=rect;}
    if(!cost)break;
  }
  return best;
}
