import type {MapToken,TacticalMap} from '../../shared/types';

export function partyFrame(map:TacticalMap,tokens:MapToken[],view:{width:number;height:number}) {
  if(!tokens.length)return;
  const left=Math.min(...tokens.map(t=>t.x)),top=Math.min(...tokens.map(t=>t.y));
  const right=Math.max(...tokens.map(t=>t.x+Math.max(1,t.size||1)));
  const bottom=Math.max(...tokens.map(t=>t.y+Math.max(1,t.size||1)));
  const base=map.gridSizePx;
  // Keep names and the bottom action strip clear even on a short display.
  const fit=Math.min(Math.max(80,view.width-220)/((right-left+1)*base),
    Math.max(80,view.height-310)/((bottom-top+1)*base));
  const zoom=Math.max(.1,Math.min(1.5,Math.floor(fit*100)/100));
  return {zoom,clipped:fit<.1,pan:{
    x:Math.round((map.gridWidth-left-right)*base*zoom/2),
    y:Math.round((map.gridHeight-top-bottom)*base*zoom/2),
  }};
}
