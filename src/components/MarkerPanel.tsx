import React,{useLayoutEffect,useRef} from 'react';
import {createPortal} from 'react-dom';

// The marker belongs to the zoomed map. The inspector belongs to the screen.
export function MarkerPanel({children,gm=false}:{children:React.ReactNode;gm?:boolean}){
  const anchor=useRef<HTMLSpanElement>(null),panel=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const marker=anchor.current!.parentElement!,box=panel.current!;
    let frame=0,previous='';
    const place=()=>{
      const r=marker.getBoundingClientRect();
      const width=box.offsetWidth,height=box.offsetHeight;
      const margin=12;
      const right=r.right+margin+width<=innerWidth-margin;
      const left=r.left-margin-width>=margin;
      const x=right?r.right+margin:left?r.left-margin-width:r.left+(r.width-width)/2;
      const y=right||left?r.top+(r.height-height)/2:r.top>innerHeight-r.bottom?r.top-height-margin:r.bottom+margin;
      const pos=Math.round(Math.max(margin,Math.min(x,innerWidth-width-margin)))+'px '+
        Math.round(Math.max(margin,Math.min(y,innerHeight-height-margin)))+'px';
      if(previous!==pos){box.style.translate=previous=pos}
      frame=requestAnimationFrame(place);
    };
    place();
    return ()=>cancelAnimationFrame(frame);
  },[]);
  return <><span hidden ref={anchor}/>{createPortal(
    <div ref={panel} className="marker-panel rpg-glass-panel rounded-lg p-3 space-y-2 text-xs shadow-2xl cursor-default"
      onMouseDown={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}
      style={{position:'fixed',top:0,left:0,zIndex:49,width:gm?304:268,maxWidth:'calc(100vw - 24px)',maxHeight:'calc(100vh - 24px)',overflowY:'auto',overscrollBehavior:'contain',pointerEvents:'auto'}}>
      {children}
    </div>,document.body)}</>;
}
