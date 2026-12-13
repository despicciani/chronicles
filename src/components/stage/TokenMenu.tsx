import {useLayoutEffect,useRef,type ReactNode} from 'react';
import {createPortal} from 'react-dom';

// Keep map transforms and the HUD from clipping the token controls.
export function TokenMenu({children}:{children:ReactNode}){
  const anchor=useRef<HTMLSpanElement>(null);
  const panel=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const token=anchor.current?.parentElement,menu=panel.current;
    if(!token||!menu)return;
    let frame=0,previous='';
    const position=()=>{
      const r=token.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight;
      const snapshot=[r.left,r.top,r.width,r.height,w,h,innerWidth,innerHeight].join(',');
      if(snapshot!==previous){
        previous=snapshot;
        const x=(r.left+r.right-w)/2,y=(r.top+r.bottom-h)/2;
        const clamp=(v:number,max:number)=>Math.round(Math.max(8,Math.min(v,max-8)));
        const below=r.bottom+14,above=r.top-h-25;
        const right=r.right+14,left=r.left-w-14;
        const side=right+w<=innerWidth-8?right:left;
        const [px,py]=below+h<=innerHeight-8?[x,below]:above>=8?[x,above]:side>=8?[side,y]:[x,below];
        menu.style.left=clamp(px,innerWidth-w)+'px';
        menu.style.top=clamp(py,innerHeight-h)+'px';
      }
      frame=requestAnimationFrame(position);
    };
    position();
    return ()=>cancelAnimationFrame(frame);
  },[]);
  return <><span hidden ref={anchor}/>{createPortal(
    <div ref={panel} onMouseDown={e=>e.stopPropagation()} onMouseUp={e=>e.stopPropagation()}
      onContextMenu={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}
      className="fixed token-command-menu w-64 overflow-y-auto rpg-glass-panel rounded-xl p-3 space-y-2 text-xs shadow-2xl z-50 cursor-default animate-popover"
      style={{maxHeight:'min(62vh, calc(100vh - 16px))',maxWidth:'calc(100vw - 16px)',overscrollBehavior:'contain'}}>
      {children}
    </div>,document.body)}</>;
}
