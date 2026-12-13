import {useLayoutEffect,useRef} from 'react';
import {ArrowDown,ArrowUp,ChevronDown,ChevronUp,Compass,Crosshair,Dices,Heart,Shield,Swords,BrickWall,Waypoints} from 'lucide-react';
import {buildPreviewDiceForFormula,type duelReach,type TacticalAttackModResult} from '../../shared/rulesEngine';
import {placeVoice} from './voicePlacement';
import './aim-readout.css';

type Props={
  title:string;name:string;target:string;reach:ReturnType<typeof duelReach>;mods:TacticalAttackModResult;
  blocked:boolean;cover?:string;healing:boolean;missingHp?:number;formula?:string;height:number;
  position:string;save:boolean;
};
function box(el:Element){
  const {left:x,top:y,width:w,height:h}=el.getBoundingClientRect();
  return {x,y,w,h};
}

// Work in screen pixels while keeping the label inside the moving map frame.
function useAimPosition(id:string,position:string){
  const ref=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const el=ref.current,grid=el?.offsetParent;
    const token=grid?.querySelector('[data-voice-anchor="'+CSS.escape(id)+'"]');
    if(!el||!grid||!token)return;
    let raf=0,until=0;
    const hud=[...document.querySelectorAll('.targeting-guide,.initiative-rail,.hud-dock-shell,.session-chronicle,.v-map-controls,.v-map-palette,.v-target,.v-clock')];
    function align(){
      const t=box(token!),g=box(grid!);
      const hidden=t.x+t.w<0||t.y+t.h<0||t.x>innerWidth||t.y>innerHeight;
      el!.style.visibility=hidden?'hidden':'visible';
      if(!hidden){
        const view={x:10,y:10,w:innerWidth-20,h:innerHeight-20};
        const obstacles=hud.filter(n=>n.isConnected).map(box).filter(b=>b.w&&b.h);
        const result=placeVoice(t,el!.offsetWidth,el!.offsetHeight,view,[],obstacles);
        el!.style.left=Math.round(result.x-g.x)+'px';
        el!.style.top=Math.round(result.y-g.y)+'px';
      }
      if(performance.now()<until)raf=requestAnimationFrame(align);
    }
    const follow=()=>{cancelAnimationFrame(raf);until=performance.now()+500;align();};
    const observer=new ResizeObserver(follow);
    [el,token,...hud].forEach(n=>observer.observe(n));
    window.addEventListener('resize',follow);
    follow();
    return ()=>{window.removeEventListener('resize',follow);observer.disconnect();cancelAnimationFrame(raf);};
  },[id,position]);
  return ref;
}
const m=(value:number)=>value.toLocaleString('pt-BR')+' m';

export function AimReadout({title,name,target,reach,mods,blocked,cover,healing,missingHp,formula,height,position,save}:Props){
  const ref=useAimPosition(target,position);
  const {within,missing,distance}=reach;
  const ready=within&&!blocked;
  const attack=!!formula;
  const dice=new Map<number,number>();
  const singleD20=formula&&/(?:^|[^0-9])1?\s*d\s*20\b/i.test(formula);
  const mode=singleD20?mods.effectiveAdvantageMode:'normal';
  if(formula)for(const die of buildPreviewDiceForFormula(formula,mode))dice.set(die.sides,(dice.get(die.sides)||0)+1);
  const pool=[...dice].map(([sides,count])=>count+'d'+sides).join(' + ');
  const cancelled=singleD20&&mods.advantages.length>0&&mods.disadvantages.length>0;
  const hue=!ready?'blocked':healing?'heal':attack?mode:'normal';
  const Icon=blocked?BrickWall:!within?Compass:healing?Heart:attack?mods.isRangedAttack?Crosshair:Swords:Waypoints;
  const HeightIcon=height>0?ArrowUp:ArrowDown;
  const extra=mods.summaryBadges.filter(label=>!/^([+]Vant:|-Desv:|Normal )/.test(label));
  const reason=blocked?'Linha de visão bloqueada':!within?(missing===1?'Falta 1 casa':'Faltam '+missing+' casas'):
    healing?(missingHp==null?'Cura':missingHp===0?'Vida cheia':missingHp+' PV faltando'):
    !attack?save?'Salvaguarda':'No alcance':cancelled?'Normal · efeitos se anulam':
    mode==='advantage'?'Vantagem':mode==='disadvantage'?'Desvantagem':'Rolagem normal';
  return <div className="aim-readout" ref={ref} data-mode={hue} role="status">
    <header><Icon size={18}/><div><strong>{name}</strong><small>{title}</small></div>
      <div className="aim-distance">{m(distance.meters3D)}{height!==0&&<small><HeightIcon size={12}/>{m(Math.abs(height))}</small>}</div>
    </header>
    <div className="aim-decision"><b>{reason}</b>
      {ready&&attack&&<span><Dices size={13}/>{pool}</span>}
      {(!within||blocked)&&<span>{distance.squares3D} / {reach.limit} casas</span>}
    </div>
    {ready&&attack&&<>
      {distance.verticalMeters>0&&<div className="aim-grid">Alcance na grade · {distance.squares3D} / {reach.limit} casas</div>}
      {cover&&<div className="aim-cover"><Shield size={13}/>{cover}</div>}
      {singleD20&&mods.advantages.length>0&&<div className="aim-up"><ChevronUp size={15}/>{mods.advantages.join(' · ')}</div>}
      {singleD20&&mods.disadvantages.length>0&&<div className="aim-down"><ChevronDown size={15}/>{mods.disadvantages.join(' · ')}</div>}
      {extra.length>0&&<div className="aim-extra">{extra.join(' · ')}</div>}
    </>}
  </div>;
}
