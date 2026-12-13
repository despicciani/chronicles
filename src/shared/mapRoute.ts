import type {TacticalMap} from './types';

export type Waypoint={x:number;y:number};
export const maxStops=12;
export const routeLifetime=12000;

export function validRoute(map:TacticalMap,points:unknown):points is Waypoint[]{
  return Array.isArray(points)&&points.length>=2&&points.length<=maxStops&&points.every((p,i)=>
    Number.isInteger(p?.x)&&Number.isInteger(p?.y)&&p.x>=0&&p.y>=0&&p.x<map.gridWidth&&p.y<map.gridHeight&&
    points.findIndex(q=>q?.x===p.x&&q?.y===p.y)===i);
}

// Traverse each crossed cell, including short sections next to a corner.
export function routeVisible(points:Waypoint[],fog:Set<string>|null,lit:Set<string>|null){
  if(!fog&&!lit)return true;
  const visible=(x:number,y:number)=>{
    const key=x+','+y;
    return (!fog||fog.has(key))&&(!lit||lit.has(key));
  };
  if(points.length&&!visible(points[0].x,points[0].y))return false;
  for(let i=1;i<points.length;i++){
    let {x,y}=points[i-1];
    const end=points[i];
    const dx=Math.abs(end.x-x),dy=Math.abs(end.y-y);
    const sx=Math.sign(end.x-x),sy=Math.sign(end.y-y);
    let ix=0,iy=0;
    while(ix<dx||iy<dy){
      const cross=(1+2*ix)*dy-(1+2*iy)*dx;
      if(cross<=0){x+=sx;ix++;}
      if(cross>=0){y+=sy;iy++;}
      if(!visible(x,y))return false;
    }
  }
  return true;
}
