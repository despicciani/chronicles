import type {TravelCommand} from '../../shared/types';

export type Formation=NonNullable<TravelCommand['formation']>;
export type Template={name:string;spots:Formation};
type Point=TravelCommand['anchor'];

export function readFormations(raw:string|null):Template[]{
  try{
    const records:unknown=JSON.parse(raw||'[]');
    if(!Array.isArray(records))return [];
    return records.filter((v:Template)=>typeof v?.name==='string'&&v.name.trim()&&v.name.length<=40&&
      Array.isArray(v.spots)&&v.spots.length&&v.spots.every(p=>typeof p?.heroId==='string'&&
        Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y))&&
      new Set(v.spots.map(p=>p.heroId)).size===v.spots.length);
  }catch{return []}
}

export function shiftFormation(spots:Formation,from:Point,to:Point):Formation{
  return spots.map(({heroId,x,y})=>({heroId,x:x-from.x+to.x,y:y-from.y+to.y}));
}

// Rotate occupied cells about the middle of the entrance cell, including the far edge of large footprints.
export function rotateFormation(spots:Formation,origin:Point,sizes:Map<string,number>):Formation{
  return spots.map(({heroId,x,y})=>({
    heroId,x:origin.x-(y-origin.y)-(sizes.get(heroId)||1)+1,y:origin.y+x-origin.x
  }));
}
