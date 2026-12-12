import type {Plate} from './nameplateLayout';

type Box={left:number;right:number;top:number;bottom:number};
type ImpactPlate=Plate&{half:number;rise:number};
type Placement={x:number;y:number;below:boolean;side:boolean};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));

// Find the closest horizontal opening in a band. Merge blocked intervals
// instead of testing every token against every candidate on the screen.
function opening(x:number,half:number,top:number,bottom:number,bounds:Box,occupied:Box[]){
  let start=bounds.left+half, best=Infinity;
  const end=bounds.right-half;
  function consider(right:number){
    if(start>right)return;
    const candidate=clamp(x,start,right);
    if(Math.abs(candidate-x)<Math.abs(best-x))best=candidate;
  }
  for(const box of occupied){
    if(box.bottom<=top||box.top>=bottom)continue;
    consider(Math.min(end,box.left-half-3));
    start=Math.max(start,box.right+half+3);
    if(start>end)break;
  }
  consider(end);
  return best;
}

// y is the baseline before the floating value starts to rise. Reserve its
// entire path, including the five pixels of downward motion on entry.
export function placeImpacts(plates:ImpactPlate[],names:Map<string,{top:number;left:number}>,bounds:Box,hud:Box[]=[]){
  const result=new Map<string,Placement>();
  const active=plates.filter(p=>p.half>0&&p.x+p.size/2>bounds.left&&p.x-p.size/2<bounds.right&&
    p.y+p.size>bounds.top&&p.y<bounds.bottom);
  if(!active.length)return result;
  const occupied=hud.slice();
  for(const p of plates){
    occupied.push({left:p.x-p.size/2,right:p.x+p.size/2,top:p.y-2,bottom:p.y+p.size+10});
    const name=names.get(p.id);
    if(name)occupied.push({...name,right:name.left+p.width,bottom:name.top+p.height+3});
  }
  occupied.sort((a,b)=>a.left-b.left);
  for(const p of active.sort((a,b)=>b.priority-a.priority||a.y-b.y||a.x-b.x||a.id.localeCompare(b.id))){
    const name=names.get(p.id);
    const above=Math.min(p.y-21,name&&name.top<p.y?name.top-7:Infinity);
    const below=Math.max(p.y+p.size+15,name&&name.top>=p.y?name.top+p.height+6:-Infinity)+p.rise;
    let best=Infinity;
    let choice={x:clamp(p.x,bounds.left+p.half,bounds.right-p.half),
      y:clamp(above,bounds.top+p.rise,bounds.bottom-6),below:false,side:false};
    for(let step=0;step<=8;step++){
      const shift=step*24;
      if(shift>=best)break;
      for(const down of [false,true]){
        const y=down?below+shift:above-shift;
        const top=y-p.rise,bottom=y+6;
        if(top<bounds.top||bottom>bounds.bottom)continue;
        const x=opening(p.x,p.half,top,bottom,bounds,occupied);
        // Prefer the miniature's column. Near the upper edge, allow the
        // value to appear beneath it before sliding across another column.
        if(!Number.isFinite(x))continue;
        const crosses=plates.some(q=>q!==p&&Math.abs(q.x-p.x)<q.size*.5&&
          (down?q.y>p.y&&q.y<top:q.y<p.y&&q.y+q.size>bottom));
        const score=shift+Math.abs(x-p.x)*1.55+(down?36:0)+(crosses?320:0);
        if(score<best){best=score;choice={x,y,below:down,side:false};}
      }
    }
    // When a second row would sit between the number and its owner,
    // try the exposed side of the miniature before crossing the formation.
    if(best>50){
      const y=p.y+p.size/2+p.rise/2-3;
      if(y-p.rise>=bounds.top&&y+6<=bounds.bottom){
        const x=opening(p.x,p.half+12,y-p.rise,y+6,bounds,occupied);
        const score=18+Math.abs(x-p.x)*1.35;
        if(score<best)choice={x,y,below:false,side:true};
      }
    }
    result.set(p.id,choice);
    const block={left:choice.x-p.half,right:choice.x+p.half,top:choice.y-p.rise,bottom:choice.y+6};
    const next=occupied.findIndex(b=>b.left>block.left);
    occupied.splice(next<0?occupied.length:next,0,block);
  }
  return result;
}
