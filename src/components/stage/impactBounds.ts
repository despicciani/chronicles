import type {ActiveAnim} from './projectileFrames';

export const layerLimit=4;
type Box={left:number;top:number;right:number;bottom:number};
type Region=Box&{events:ActiveAnim[]};

function area(b:Box){return (b.right-b.left)*(b.bottom-b.top);}
function union(a:Box,b:Box){
  return {left:Math.min(a.left,b.left),top:Math.min(a.top,b.top),
    right:Math.max(a.right,b.right),bottom:Math.max(a.bottom,b.bottom)};
}

// Cover the whole trajectory, including the trail, missed strikes and the radiant column.
export function impactRegions(events:ActiveAnim[],cell:number,cols:number,rows:number,dpr:number){
  const regions:Region[]=[];
  for(const anim of events){
    const p=anim.proj;
    if(![p.fromX,p.fromY,p.toX,p.toY].every(Number.isFinite))continue;
    const size=Math.max(1,p.targetSize||1);
    const pad=Math.max(3,1.35*size+1,36/cell);
    const box={
      left:Math.max(0,Math.floor((Math.min(p.fromX,p.toX)-pad)*cell)),
      right:Math.min(Math.ceil(cols*cell),Math.ceil((Math.max(p.fromX,p.toX)+pad)*cell)),
      top:Math.max(0,Math.floor((Math.min(p.fromY,p.toY)-(p.kind==='radiant'||p.impactKind==='radiant'?Math.max(pad,5):pad))*cell)),
      bottom:Math.min(Math.ceil(rows*cell),Math.ceil((Math.max(p.fromY,p.toY)+pad)*cell))
    };
    if(box.right<=box.left||box.bottom<=box.top)continue;
    let chosen:Region|undefined;
    let cost=regions.length<layerLimit?area(box)*1.15:Infinity;
    for(const r of regions){
      const extra=area(union(r,box))-area(r);
      if(extra<cost){cost=extra;chosen=r;}
    }
    if(chosen){
      Object.assign(chosen,union(chosen,box));
      chosen.events.push(anim);
    }else regions.push({...box,events:[anim]});
  }
  // Bound aggregate backing memory even for simultaneous diagonal spells.
  const limit=Math.floor(4096/Math.sqrt(Math.max(1,regions.length)));
  return regions.map(({left,top,right,bottom,events})=>{
    const width=right-left,height=bottom-top;
    const density=Math.min(2,Math.max(1,dpr,96/cell),limit/Math.max(width,height));
    return {left,top,width,height,events,pixelsX:Math.ceil(width*density),pixelsY:Math.ceil(height*density)};
  });
}
