import {useLayoutEffect,type RefObject} from 'react';

type Plate={x:number;y:number;w:number;h:number};
export function arrangeNames(plates:Plate[]){
  const result=plates.map(()=>({dx:0,dy:0}));
  const rows=new Map<number,number[]>();
  plates.forEach(({y,w},i)=>{
    if(!w)return;
    if(!rows.has(y))rows.set(y,[]);
    rows.get(y)!.push(i);
  });
  for(const ids of rows.values()){
    ids.sort((a,b)=>plates[a].x-plates[b].x);
    const step=Math.max(...ids.map(i=>plates[i].h))+3;
    const ends:number[]=[];
    for(let k=0;k<ids.length;k++){
      const i=ids[k],a=plates[i],b=plates[ids[k+1]];
      // Keep the join between two neighbours over the gap between the bases.
      const pair=b&&b.x>a.x&&b.x-a.x<(a.w+b.w)/2+5;
      const mid=pair?(a.x+b.x)/2:0;
      const x=pair?Math.min(a.x-a.w/2,mid-a.w-3):a.x-a.w/2;
      let lane=ends.findIndex(end=>end+4<=x);
      if(lane<0)lane=ends.length;
      result[i]={dx:Math.round(x+a.w/2-a.x),dy:-lane*step};
      ends[lane]=x+a.w;
      if(pair){
        const left=Math.max(b.x-b.w/2,mid+3);
        result[ids[++k]]={dx:Math.round(left+b.w/2-b.x),dy:-lane*step};
        ends[lane]=left+b.w;
      }
    }
  }
  return result;
}

export function useNameplates(grid:RefObject<HTMLDivElement>,scene:string|undefined){
  useLayoutEffect(()=>{
    const host=grid.current;
    if(!host)return;
    const arrange=()=>{
      const labels=Array.from(host.querySelectorAll<HTMLElement>('[data-voice-anchor]>[data-context-name]'));
      const shifts=arrangeNames(labels.map(label=>{
        const {left,top,width}=label.parentElement!.style;
        return {x:parseFloat(left)+parseFloat(width)/2,y:parseFloat(top),w:label.offsetWidth,h:label.offsetHeight};
      }));
      labels.forEach((label,i)=>{
        const {dx,dy}=shifts[i];
        label.style.translate=dx+'px '+dy+'px';
      });
    };
    const sizes=new ResizeObserver(arrange);
    const positions=new MutationObserver(arrange);
    const watch=()=>{
      positions.disconnect();
      sizes.disconnect();
      for(const label of host.querySelectorAll<HTMLElement>('[data-voice-anchor]>[data-context-name]')){
        sizes.observe(label);
        positions.observe(label.parentElement!,{attributeFilter:['style']});
      }
      arrange();
    };
    const roster=new MutationObserver(records=>{
      if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n instanceof HTMLElement&&n.hasAttribute('data-voice-anchor'))))watch();
    });
    roster.observe(host,{childList:true,subtree:true});
    watch();
    return ()=>{roster.disconnect();sizes.disconnect();positions.disconnect();};
  },[grid,scene]);
}
