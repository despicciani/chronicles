import type { ElementalComboResult } from './rulesEngine';

type Cell = {x:number; y:number};
export type WaveCell = Cell & {seed?:boolean};
export type SurfaceElement = 'spark'|'ice'|'flame'|'steam';
export type WaveStep = Cell & {dx:number;dy:number;depth:number};

const key = (c:Cell) => c.x+','+c.y;
export function surfaceWave(combo:ElementalComboResult, seeds:Cell[]) {
  const starts = new Set(seeds.map(key));
  const element:SurfaceElement = combo.vfxKind==='lightning' ? 'spark' :
    combo.nextSurface==='ice' ? 'ice' : combo.nextSurface==='fire' ? 'flame' : 'steam';
  const cells:WaveCell[] = combo.affectedCells.map(({x,y}) => starts.has(x+','+y) ? {x,y,seed:true} : {x,y});
  return {element,cells};
}

export function validWave(element:unknown, cells:unknown, width:number, height:number) {
  return typeof element==='string' && ['spark','ice','flame','steam'].includes(element) &&
    Array.isArray(cells) && cells.length>0 && cells.length<=120 &&
    cells.every(c=>c && Number.isInteger(c.x) && Number.isInteger(c.y) &&
      c.x>=0 && c.y>=0 && c.x<width && c.y<height && (c.seed===undefined || c.seed===true)) &&
    cells.some(c=>c.seed);
}

// Rebuild the front for each viewer. Do not trace a branch across an unseen cell.
export function waveSteps(cells:WaveCell[], visible?:(key:string)=>boolean) {
  const remaining=new Set(cells.map(key).filter(k=>!visible || visible(k)));
  const steps:WaveStep[]=[];
  for(const c of cells) if(c.seed && remaining.delete(key(c))) {
    steps.push({x:c.x,y:c.y,dx:0,dy:0,depth:0});
  }
  for(let i=0;i<steps.length;i++){
    const p=steps[i];
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=p.x+dx, y=p.y+dy;
      if(remaining.delete(x+','+y))steps.push({x,y,dx,dy,depth:p.depth+1});
    }
  }
  return steps;
}
