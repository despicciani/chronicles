import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export function SkillHint() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [version,refresh]=useState(0);
  const tip = useRef<HTMLElement>(null);
  useEffect(() => {
    let timer: number;
    let pending: HTMLElement | null = null;
    const hide = () => {
      clearTimeout(timer);
      pending = null;
      setAnchor(null);
    };
    const inspect = (target: EventTarget | null) => {
      const next = target instanceof Element ? target.closest<HTMLElement>('[data-skill-name]') : null;
      if (next === pending) return;
      hide();
      if (next) {
        pending = next;
        timer = window.setTimeout(() => next.isConnected && setAnchor(next), 480);
      }
    };
    const enter = (e: Event) => inspect(e.target);
    const focus = (e: FocusEvent) => {
      const target=e.target;
      requestAnimationFrame(()=>{if(target===document.activeElement)inspect(target)});
    };
    const leave = (e: PointerEvent | FocusEvent) => inspect(e.relatedTarget);
    document.addEventListener('pointerover', enter, true);
    document.addEventListener('pointerout', leave, true);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', leave);
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('keydown', hide);
    document.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerover', enter, true);
      document.removeEventListener('pointerout', leave, true);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', leave);
      document.removeEventListener('pointerdown', hide, true);
      document.removeEventListener('keydown', hide);
      document.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, []);
  useLayoutEffect(() => {
    if (!anchor || !tip.current) return;
    const box = anchor.getBoundingClientRect();
    const el = tip.current;
    el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, box.left + (box.width - el.offsetWidth) / 2)) + 'px';
    const above = box.top - el.offsetHeight - 8;
    el.style.top = Math.max(8, above >= 8 ? above : Math.min(innerHeight - el.offsetHeight - 8, box.bottom + 8)) + 'px';
    anchor.setAttribute('aria-describedby', 'hud-skill-hint');
    const observer = new MutationObserver(records => {
      if (!anchor.isConnected) setAnchor(null);
      else if(records.some(r=>r.type==='attributes'))refresh(v=>v+1);
    });
    observer.observe(anchor,{attributes:true,attributeFilter:['data-skill-name','data-skill-cost','data-skill-detail','data-skill-reason','data-skill-facts']});
    observer.observe(document.body, { childList: true, subtree: true });
    return () => { anchor.removeAttribute('aria-describedby'); observer.disconnect(); };
  }, [anchor,version]);
  if (!anchor) return null;
  const { skillName, skillCost, skillFacts, skillDetail, skillReason } = anchor.dataset;
  return createPortal(<aside ref={tip} className="hud-skill-hint" role="tooltip" id="hud-skill-hint">
    <strong>{skillName}</strong><b>{skillCost}</b>
    {skillFacts&&<div className="skill-facts">{skillFacts}</div>}
    {skillDetail && <p>{skillDetail}</p>}{skillReason && <small>{skillReason}</small>}
  </aside>, document.body);
}
