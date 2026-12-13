import {cloneElement,useId,useLayoutEffect,useRef,useState,type ReactElement,type ButtonHTMLAttributes} from 'react';
import {createPortal} from 'react-dom';
import {Feather,CloudRain,Flame,HeartPulse,Hourglass,ShieldCheck,Sunrise,Sunset} from 'lucide-react';
import type {TurnPhase} from '../shared/turnPreview';
import type {Combatant} from '../shared/types';
import './turnPreview.css';

const symbols={land:Feather,damage:Flame,heal:HeartPulse,save:ShieldCheck,expire:Hourglass,rain:CloudRain};
export function TurnPreview({phases,name,children}:{phases:TurnPhase[];name:(cb:Combatant)=>string;children:ReactElement<ButtonHTMLAttributes<HTMLButtonElement>>}){
  const anchor=useRef<HTMLDivElement>(null),tip=useRef<HTMLElement>(null);
  const [open,set]=useState(false);
  const id=useId();
  const total=phases.reduce((n,p)=>n+p.steps.length,0);
  const key=phases.map(p=>p.cb.id+p.phase).join('|');
  useLayoutEffect(()=>{
    if(!open||!total)return;
    const box=tip.current!,el=anchor.current!;
    const position=()=>{
      const r=el.getBoundingClientRect();
      box.style.left=Math.max(8,Math.min(innerWidth-box.offsetWidth-8,r.left+(r.width-box.offsetWidth)/2))+'px';
      box.style.top=Math.min(r.bottom+9,innerHeight-box.offsetHeight-8)+'px';
    };
    position();
    const resize=new ResizeObserver(position);
    resize.observe(box);
    window.addEventListener('scroll',position,true);
    window.addEventListener('resize',position);
    return ()=>{resize.disconnect();window.removeEventListener('scroll',position,true);window.removeEventListener('resize',position)};
  },[open,total,key]);
  return <div ref={anchor} className="turn-preview-anchor" onMouseEnter={()=>set(true)} onMouseLeave={()=>set(false)}
    onFocus={()=>set(true)} onBlur={()=>set(false)} onClickCapture={()=>set(false)} onKeyDown={e=>{if(e.key==='Escape')set(false)}}>
    {open&&total?cloneElement(children,{'aria-describedby':id,title:undefined}):children}
    {total>0&&<span className="turn-preview-count" aria-label={total+' eventos na passagem de turno'}>{total}</span>}
    {open&&total>0&&createPortal(<aside className="turn-preview" role="tooltip" id={id} ref={tip}>
      {phases.map(({phase,cb,steps})=><section key={phase}>
        <header>{phase==='start'?<Sunrise/>:<Sunset/>}{phase==='start'?'Início':'Fim'} do turno</header>
        <strong>{name(cb)}</strong>
        {steps.slice(0,5).map(({name,detail,kind},i)=>{
          const Icon=symbols[kind];
          return <div key={i} data-kind={kind}><Icon/><span>{name}</span><b>{detail}</b></div>;
        })}
        {steps.length>5&&<small>+{steps.length-5} outros eventos</small>}
      </section>)}
      <footer>Valores base · Espaço para passar o turno</footer>
    </aside>,document.body)}
  </div>;
}
