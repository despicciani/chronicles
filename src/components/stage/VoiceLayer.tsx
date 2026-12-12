import {useState,useLayoutEffect,useRef,type CSSProperties} from 'react';
import {reactions} from "../../shared/speech";
import {Send,Heart,Skull,Swords,MessageCircleQuestion,Ellipsis,TriangleAlert} from 'lucide-react';
import type {TokenSpeechEvent} from '../../shared/types';
import {placeVoice,type Bounds} from './voicePlacement';
import './voices.css';

const gestures={
  heart:[Heart,'Apoio','#95d6ae'],skull:[Skull,'Perigo','#d2b2ed'],combat:[Swords,'Desafio','#f79c89'],
  thinking:[Ellipsis,'Pensando','#d0d6e1'],question:[MessageCircleQuestion,'Dúvida','#94cee9'],alert:[TriangleAlert,'Alerta','#edbe64'],
} as const;
type Voice=TokenSpeechEvent & {waiting:number};

export function VoiceControls({name,send}:{name:string;send:(fields:Pick<TokenSpeechEvent,'text'|'reaction'>)=>void}){
  const [draft,setDraft]=useState('');
  return <details className="token-command-group">
    <summary>Falar e reagir</summary>
    <div className="v-speak" onKeyDown={e=>{if(e.key!=='Escape')e.stopPropagation();}}>
      <div>{reactions.map(id=>{
        const [Icon,label,color]=gestures[id];
        return <button type="button" key={id} title={label} aria-label={label} style={{color}}
          onClick={()=>send({reaction:id})}><Icon size={16}/></button>;
      })}</div>
      <textarea aria-label={'Fala de '+name} maxLength={140} rows={2} value={draft}
        placeholder="O que você diz?" onChange={e=>setDraft(e.target.value)}
        onKeyDown={e=>{
          if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){
            e.preventDefault();
            if(draft.trim())send({text:draft.trim()});
          }
        }}/>
      <footer><span>{draft.length}/140 · Só no mapa</span>
        <button type="button" disabled={!draft.trim()} onClick={()=>send({text:draft.trim()})}><Send size={13}/>Falar</button>
      </footer>
    </div>
  </details>;
}

export function VoiceLayer({lines}:{lines:Voice[]}){
  const root=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const host=root.current;
    if(!host||!lines.length)return;
    const layer=host;
    const stage=host.parentElement!;
    const nodes=[...host.querySelectorAll<HTMLElement>('[data-speaking]')];
    let raf=0,until=0;
    function arrange(){
      const view=stage.getBoundingClientRect();
      const origin=layer.getBoundingClientRect();
      const areas=new Map<string,Bounds>();
      const obstacles:Bounds[]=[];
      for(const el of stage.querySelectorAll<HTMLElement>('[data-voice-anchor]')){
        const box=el.getBoundingClientRect();
        const rect={x:box.left-view.left,y:box.top-view.top,w:box.width,h:box.height};
        areas.set(el.dataset.voiceAnchor!,rect);
        obstacles.push(rect);
      }
      const frame={x:9,y:10,w:view.width-18,h:view.height-20};
      for(const el of document.querySelectorAll('[data-context-name],.token-command-menu,.initiative-rail,.hud-dock-shell,.session-chronicle,.map-tools')){
        const b=el.getBoundingClientRect();
        if(b.width&&b.height)obstacles.push({x:b.left-view.left,y:b.top-view.top,w:b.width,h:b.height});
      }
      const placed:Bounds[]=[];
      const sizes=nodes.map(el=>[el.offsetWidth,el.offsetHeight]);
      nodes.forEach((el,i)=>{
        const token=areas.get(el.dataset.speaking!);
        if(!token||token.x+token.w<0||token.y+token.h<0||token.x>view.width||token.y>view.height){
          el.style.visibility='hidden';return;
        }
        const [w,h]=sizes[i];
        const box=placeVoice(token,w,h,frame,placed,obstacles);
        placed.push(box);
        const dx=token.x+token.w/2-box.x,dy=token.y+token.h/2-box.y;
        const sx=Math.max(12,Math.min(w-12,dx)),sy=Math.max(10,Math.min(h-10,dy));
        const tail=el.firstElementChild as HTMLElement;
        tail.style.left=sx+'px';tail.style.top=sy+'px';
        tail.style.width=Math.max(0,Math.hypot(dx-sx,dy-sy)-token.w/2-(dy>h?22:3))+'px';
        tail.style.transform='rotate('+Math.atan2(dy-sy,dx-sx)+'rad)';
        el.style.left=Math.round(box.x+view.left-origin.left)+'px';el.style.top=Math.round(box.y+view.top-origin.top)+'px';
        el.style.visibility='visible';
      });
      if(performance.now()<until)raf=requestAnimationFrame(arrange);
    }
    // Follow camera and miniature transitions, then stop reading layout until something changes.
    function follow(){cancelAnimationFrame(raf);until=performance.now()+500;arrange();}
    const observer=new ResizeObserver(follow);
    stage.addEventListener('scroll',follow,{passive:true});
    observer.observe(stage);nodes.forEach(n=>observer.observe(n));
    follow();
    return ()=>{stage.removeEventListener('scroll',follow);cancelAnimationFrame(raf);observer.disconnect();};
  },[lines]);
  if(!lines.length)return null;
  return <div ref={root} className="v-voices" aria-live="polite">
    {lines.map(v=>{
      const gesture=v.reaction?gestures[v.reaction]:undefined;
      const Icon=gesture?.[0];
      return <div key={v.id} data-speaking={v.tokenId} className="v-voice"
        style={{'--accent':gesture?.[2]||v.color||'#e5c289'} as CSSProperties}>
        <i aria-hidden="true"/>
        {Icon&&gesture?<div className="v-gesture" aria-label={v.speakerName+' · '+gesture[1]}><Icon/></div>:
          <div className="v-line-card">
            <strong>{v.speakerName}{v.waiting>0&&<small aria-label={v.waiting+' falas a seguir'}>+{v.waiting}</small>}</strong>
            <p>{v.text}</p>
          </div>}
      </div>;
    })}
  </div>;
}
