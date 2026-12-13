import React, { useLayoutEffect, useRef } from 'react';
import { GripHorizontal } from 'lucide-react';

const panels=['gm-left-command-roster','player-mini-sheet','tactical-save-prompt','gm-pending-requests','bg3-combat-log','rule-desk'] as const;
type PanelKey=typeof panels[number];
type Point={x:number;y:number};
const origin={x:0,y:0};
const resetEvent='vigilia:reset-panels';

function readPosition(key:PanelKey):Point {
  try {
    const value=JSON.parse(sessionStorage.getItem('drag_'+key)||'null');
    if(Number.isFinite(value?.x)&&Number.isFinite(value?.y))return {x:value.x,y:value.y};
  } catch { /* Storage may be unavailable in a private window. */ }
  return origin;
}

function savePosition(key:PanelKey,point:Point){
  try {
    if(!point.x&&!point.y)sessionStorage.removeItem('drag_'+key);
    else sessionStorage.setItem('drag_'+key,JSON.stringify(point));
  } catch { /* Keep the current position for this mount. */ }
}

export function restoreTablePanels(){
  for(const key of panels)savePosition(key,origin);
  window.dispatchEvent(new Event(resetEvent));
}

interface DraggablePanelProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  storageKey: PanelKey;
}

export function DraggablePanel({children,className,style,storageKey}:DraggablePanelProps){
  const root=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const node=root.current!;
    let preferred=readPosition(storageKey);
    let shown=origin;
    let drag:{id:number; start:Point; from:Point; handle:Element}|undefined;

    // Keep the user's preferred offset when a smaller window only temporarily limits it.
    function position(point:Point){
      const rect=node.getBoundingClientRect();
      const content=node.firstElementChild as HTMLElement|null;
      // The roster and quick sheet wrappers extend well below their visible contents.
      const height=node.classList.contains('pointer-events-none')&&content?content.offsetHeight:rect.height;
      const fit=(value:number,base:number,size:number,limit:number)=>{
        const min=8-base;
        const max=Math.max(min,limit-size-8-base);
        return Math.min(max,Math.max(min,value));
      };
      shown={
        x:fit(point.x,rect.left-shown.x,rect.width,window.innerWidth),
        y:fit(point.y,rect.top-shown.y,height,window.innerHeight)
      };
      node.style.transform='translate3d('+shown.x+'px,'+shown.y+'px,0)';
    }
    function stop(commit:boolean){
      if(!drag)return;
      const {id,handle}=drag;
      drag=undefined;
      delete node.dataset.dragging;
      if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
      if(commit){preferred=shown;savePosition(storageKey,preferred);}
      else position(preferred);
    }
    function reset(){
      stop(false);
      preferred=origin;
      savePosition(storageKey,preferred);
      position(preferred);
    }
    function start(e:PointerEvent){
      if(drag||e.button!==0||!e.isPrimary||!(e.target instanceof Element))return;
      const handle=e.target.closest('[data-drag-handle]');
      if(!handle && (e.pointerType!=='mouse'||e.target.closest('button,input,select,textarea,a,label,[role=button],[draggable=true],[contenteditable=true],[data-no-drag=true]')))return;
      if(!handle && e.target instanceof HTMLElement && e.target.scrollHeight>e.target.clientHeight && e.offsetX>=e.target.clientWidth)return;
      if(handle)e.preventDefault();
      const capture=handle||node;
      capture.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,start:{x:e.clientX,y:e.clientY},from:shown,handle:capture};
      node.dataset.dragging='true';
    }
    function move(e:PointerEvent){
      if(!drag||e.pointerId!==drag.id)return;
      if(!e.buttons){stop(true);return;}
      position({x:drag.from.x+e.clientX-drag.start.x,y:drag.from.y+e.clientY-drag.start.y});
    }
    function end(e:PointerEvent){if(e.pointerId===drag?.id)stop(e.type==='pointerup');}
    function cancel(){stop(false);}
    function keydown(e:KeyboardEvent){
      if(e.key==='Escape'&&drag){e.preventDefault();e.stopPropagation();cancel();return;}
      if(!(e.target instanceof Element)||!node.contains(e.target)||!e.target.closest('[data-drag-handle]'))return;
      const step=e.shiftKey?40:10;
      const directions:Record<string,Point>={ArrowUp:{x:0,y:-step},ArrowDown:{x:0,y:step},ArrowLeft:{x:-step,y:0},ArrowRight:{x:step,y:0}};
      const delta=directions[e.key];
      if(!delta&&!['Home','Enter',' '].includes(e.key))return;
      e.preventDefault();
      e.stopPropagation();
      if(!delta){reset();return;}
      position({x:shown.x+delta.x,y:shown.y+delta.y});
      preferred=shown;
      savePosition(storageKey,preferred);
    }
    function doubleClick(e:MouseEvent){
      if(e.target instanceof Element&&e.target.closest('[data-drag-handle]'))reset();
    }
    function fit(){position(drag?shown:preferred);}
    const rail=node.closest('.table-interior')?.querySelector('.map-tools')?.parentElement;
    const resize=new ResizeObserver(fit);
    function observe(){
      resize.disconnect();
      resize.observe(node);
      if(rail)resize.observe(rail);
      if(node.firstElementChild)resize.observe(node.firstElementChild);
      fit();
    }
    const contents=new MutationObserver(observe);
    contents.observe(node,{childList:true});
    if(rail)contents.observe(rail,{childList:true});
    observe();
    const controller=new AbortController();
    const options={signal:controller.signal};
    node.addEventListener('pointerdown',start,options);
    node.addEventListener('pointermove',move,options);
    for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)node.addEventListener(type,end,options);
    node.addEventListener('dblclick',doubleClick,options);
    window.addEventListener('keydown',keydown,{...options,capture:true});
    window.addEventListener('resize',fit,options);
    window.addEventListener('blur',cancel,options);
    window.addEventListener(resetEvent,reset,options);
    return ()=>{
      controller.abort();
      contents.disconnect();
      resize.disconnect();
      stop(false);
      node.style.removeProperty('transform');
    };
  },[storageKey]);
  return <div ref={root} data-table-panel={storageKey} className={className} style={style}>{children}</div>;
}

export const DragGripBadge: React.FC<{ label?: string }> = ({ label }) => (
  <span data-drag-handle="true" tabIndex={0} role="button" aria-label="Mover painel com as setas. Início restaura a posição."
    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/45 border border-amber-500/25 text-amber-300/75 hover:text-amber-200 hover:border-amber-400/60 cursor-move select-none text-[9px] font-display uppercase tracking-wider shrink-0"
    title="Arraste ou use as setas · Duplo clique ou Home para restaurar">
    <GripHorizontal className="w-3.5 h-3.5" />
    {label && <span>{label}</span>}
  </span>
);
