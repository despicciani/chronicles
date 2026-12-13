import {useLayoutEffect,useRef} from 'react';

// A message counts as read after it stays in the transcript for a moment.
// Scrolling past it or searching for other text does not dismiss it.
export function useChatReading(active:boolean,visible:string[],pending:ReadonlySet<string>,read:(ids:string[])=>void){
  const panel=useRef<HTMLDivElement>(null);
  const signature=JSON.stringify(visible);
  useLayoutEffect(()=>{
    const root=panel.current;
    if(!root||!active||signature==='[]'||!pending.size)return;
    const timers=new Map<Element,number>();
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        const el=entry.target as HTMLElement;
        const id=el.dataset.messageId;
        if(!id)continue;
        const enough=entry.isIntersecting&&entry.intersectionRect.height>=Math.min(entry.boundingClientRect.height*.5,root.clientHeight*.45);
        if(!enough){
          window.clearTimeout(timers.get(el));
          timers.delete(el);
        }else if(!timers.has(el)){
          timers.set(el,window.setTimeout(()=>{
            if(!el.isConnected||el.dataset.messageId!==id)return;
            const r=el.getBoundingClientRect(),p=root.getBoundingClientRect();
            if(Math.min(r.bottom,p.bottom)-Math.max(r.top,p.top)>=Math.min(r.height*.5,p.height*.45))read([id]);
            else timers.delete(el);
          },400));
        }
      }
    },{root,threshold:[0,.1,.2,.3,.4,.5,.75,1]});
    root.querySelectorAll<HTMLElement>('[data-message-id]').forEach(el=>{
      if(pending.has(el.dataset.messageId!))observer.observe(el);
    });
    return ()=>{observer.disconnect();timers.forEach(t=>window.clearTimeout(t))};
  },[active,signature,read]);
  return panel;
}
