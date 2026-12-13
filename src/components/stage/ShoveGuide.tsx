import {ChevronsRight,Dices,ShieldAlert,X} from 'lucide-react';
import type {ElementalSurfaceKind,TacticalMap} from '../../shared/types';
import type {ShovePlan} from '../../shared/shove';
import {TokenPortrait} from '../TokenPortrait';
import {SurfaceHint} from './SurfaceLayer';
import './shove-guide.css';

type Props={plan?:ShovePlan;surface?:ElementalSurfaceKind;locked:boolean};

export function ShoveGuide({plan,surface,locked,label,config,cancel,confirm,ally}:Props&{
  label:string;config:TacticalMap['surfaceConfig'];cancel:()=>void;confirm:()=>void;ally:boolean;
}){
  const blocked=!!plan?.reason;
  return <div className="v-aim-lane">
    <section className="v-shove" data-blocked={blocked} aria-label="Empurrar">
      <header>
        <div className="vs-emblem">{plan?<TokenPortrait name={label} imageUrl={plan.portrait} playerColor={plan.b.color}
          frameStyle={plan.frame} sizePx={40}/>:<ChevronsRight size={25}/>}</div>
        <div><small>Empurrar · Ação bônus</small><strong>{plan?label:'Escolha um alvo'}</strong></div>
        <button aria-label="Cancelar empurrão" onClick={cancel}><X size={16}/></button>
      </header>
      <div role="status">
        {!plan?'Passe o mouse sobre um alvo adjacente para ver o destino.':
          blocked?<span><ShieldAlert size={15}/>{plan.reason}</span>:<>
            <span><ChevronsRight size={17}/>{plan.unit.toLocaleString('pt-BR')} m se vencer o teste{ally?' · Aliado':''}</span>
            {plan.hostile&&<span className="vs-warning"><ShieldAlert size={14}/> Este NPC ficará hostil.</span>}
            {surface&&<SurfaceHint kind={surface} config={config} teleport/>}
          </>}
      </div>
      {plan&&!blocked&&(locked?<button className="vs-roll" onClick={confirm}><Dices size={17}/> Rolar Atletismo</button>:
        <p>Clique no alvo para selecionar.</p>)}
      {locked&&<p>Escolha outro alvo ou pressione Esc para cancelar.</p>}
    </section>
  </div>;
}

export function ShovePath({plan:p,cell,locked,surface}:Props&{cell:number}){
  if(!p)return null;
  const {b,x,y,dx,dy,reason}=p;
  const wide=cell*b.size;
  const angle=Math.atan2(dy,dx)*180/Math.PI;
  const stroke=reason?'#ff947e':surface==='fire'||surface==='acid'?'#ffc477':'#91e0cb';
  const offset=Math.hypot(dx,dy)*cell;
  const blocked=!!reason;
  return <svg className="v-shove-path" aria-hidden data-locked={locked} data-blocked={blocked}
    style={{left:b.x*cell,top:b.y*cell,width:wide,height:wide,color:stroke}}>
    <g transform={'translate('+wide/2+' '+wide/2+')'}>
      <circle r={wide*.52} fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray={locked?'':'5 4'}/>
      {!blocked&&<g transform={'translate('+((x-b.x)*cell)+' '+((y-b.y)*cell)+')'}>
        <rect x={-wide/2+2} y={-wide/2+2} width={wide-4} height={wide-4} rx="6" fill="currentColor" fillOpacity=".13" stroke="currentColor" strokeWidth="1.3"/>
        <circle r={wide*.37} fill="#0a181b" fillOpacity=".52" stroke="currentColor" strokeDasharray="2 4"/>
      </g>}
      <g transform={'rotate('+angle+') translate('+(wide/2+(blocked?3:offset*.34))+' 0)'}>
        {blocked?<path d="M-7 -7L7 7M-7 7L7 -7" stroke="currentColor" strokeWidth="4"/>:
          <g className="vs-drive"><path d="M-17 -10L-5 0L-17 10L-11 0Z M-5 -12L10 0L-5 12L1 0Z" stroke="#1b2927" fill="currentColor"/></g>}
      </g>
    </g>
  </svg>;
}

export function ShoveImpact({angle,moved}:{angle:number;moved:boolean}){
  return <svg viewBox="-50 -50 100 100" className="vs-impact" aria-hidden data-moved={moved}>
    <g transform={'rotate('+angle+')'} fill="none" strokeLinecap="round">
      <path className="vs-crest" d="M-12 -39Q-55 0 -12 39Q-39 0 -12 -39Z" fill="currentColor"/>
      <path className="vs-echo" d="M-21 -31Q-49 0 -21 31" stroke="currentColor" strokeWidth="1.5"/>
      {[-42,-25,-10,10,25,42].map((a,i)=><g key={a} transform={'rotate('+a+' -24 0)'}>
        <path className="vs-spray" d={'M-23 0h-'+(6+4*(i%3))} stroke="currentColor" strokeWidth={i%2?2:1}
          style={{animationDelay:(i%3)*32+'ms'}}/>
      </g>)}
    </g>
  </svg>;
}
