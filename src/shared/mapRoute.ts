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

// The ruler measures grid distance. A trail does not predict the cost of crossing terrain.
export function routeMeasures(points:Waypoint[],metersPerCell:number){
  const scale=Number.isFinite(metersPerCell)&&metersPerCell>0?metersPerCell:1.5;
  let cells=0;
  return points.map((point,i)=>{
    const prev=points[i-1]??point;
    const step=Math.max(Math.abs(point.x-prev.x),Math.abs(point.y-prev.y));
    cells+=step;
    return {point,step,cells,meters:Math.round(step*scale*100)/100,total:Math.round(cells*scale*100)/100};
  });
}

export function routeLabels(points:Waypoint[],cell:number,metersPerCell:number){
  const stops=routeMeasures(points,metersPerCell);
  const labels:Array<{x:number;y:number;text:string;width:number}>=[];
  for(let i=1;i<stops.length;i++){
    const {point,meters}=stops[i],from=points[i-1];
    const dx=(point.x-from.x)*cell,dy=(point.y-from.y)*cell;
    const text=String(meters).replace('.',',')+' m';
    const width=text.length*7+12;
    for(const fraction of [.5,.4,.6]){
      const x=(from.x+.5)*cell+dx*fraction,y=(from.y+.5)*cell+dy*fraction;
      if(points.some(p=>Math.abs(x-(p.x+.5)*cell)<width/2+18&&Math.abs(y-(p.y+.5)*cell)<29))continue;
      if(labels.some(l=>Math.abs(x-l.x)<(width+l.width)/2+5&&Math.abs(y-l.y)<24))continue;
      labels.push({x,y,text,width});
      break;
    }
  }
  return labels;
}
