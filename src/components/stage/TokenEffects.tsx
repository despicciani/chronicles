import {useLayoutEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUp,Brain,Hourglass,ShieldPlus,Sunrise,Sunset,ShieldCheck,ScrollText} from 'lucide-react';
import type {TokenEffect} from '../../shared/tokenEffects';
import './tokenEffects.css';

export function EffectLine({row,full=false}:{row:TokenEffect;full?:boolean}){
  const {condition,rounds}=row;
  return <div className="effect-line">
    <div><i aria-hidden>{condition?.icon||<Hourglass/>}</i><strong>{row.name}</strong>
      {!!rounds.length&&<b title="Contagem no início do turno"><Hourglass/>{rounds.join(' / ')} {rounds.length===1&&rounds[0]===1?'rodada':'rodadas'}</b>}
    </div>
    {row.start&&<small><Sunrise/>Início · {row.start}</small>}
    {row.end&&<small><Sunset/>Fim · {row.end}</small>}
    {row.save&&<small><ShieldCheck/>Fim · {row.save}</small>}
    {full&&condition?.description&&<p>{condition.description}</p>}
  </div>;
}

type Props={rows:TokenEffect[];spell?:string|null;temp?:number;height?:number;summary?:string};
export function TokenEffects({rows,spell,temp,height,summary}:Props){
  const anchor=useRef<HTMLSpanElement>(null);
  const tip=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const token=anchor.current?.parentElement,box=tip.current;
    if(!token||!box)return;
    let frame=0,previous='';
    // Use only rendered miniatures. Hidden opponents must not influence placement.
    const labels=Array.from(token.parentElement?.querySelectorAll<HTMLElement>('.map-label')??[]);
    const neighbours=labels.map(label=>label.parentElement).filter((el):el is HTMLElement=>!!el&&el!==token);
    function track(){
      if(!token||!box)return;
      const r=token.getBoundingClientRect(),w=box.offsetWidth,h=box.offsetHeight;
      const signature=[r.x,r.y,r.width,w,h,innerWidth,innerHeight].join(',');
      if(signature===previous){frame=requestAnimationFrame(track);return}
      previous=signature;
      const nearby=neighbours.map(el=>el.getBoundingClientRect()).filter(b=>b.width);
      const plates=labels.map(el=>el.getBoundingClientRect());
      const ownPlate=plates[labels.findIndex(el=>el.parentElement===token)];
      const midX=(r.left+r.right-w)/2,midY=(r.top+r.bottom-h)/2;
      const positions=[[Math.max(r.right,ownPlate?.right??0)+12,midY],[Math.min(r.left,ownPlate?.left??r.left)-w-12,midY],[r.right+12,midY],[r.left-w-12,midY],[midX,r.bottom+22],[midX,r.top-h-32]];
      const [best]=positions.map(([x,y])=>{
        const left=Math.round(Math.max(8,Math.min(x,innerWidth-w-8)));
        const top=Math.round(Math.max(8,Math.min(y,innerHeight-h-8)));
        const overlaps=(b:DOMRect)=>b.right>left&&b.left<left+w&&b.bottom>top&&b.top<top+h;
        return {left,top,cost:(overlaps(r)?10000:0)+nearby.filter(overlaps).length*100+plates.filter(overlaps).length*14+Math.abs(x-left)+Math.abs(y-top)};
      }).sort((a,b)=>a.cost-b.cost);
      const {left,top}=best;
      const move='translate('+left+'px,'+top+'px)';
      if(box.style.transform!==move)box.style.transform=move;
      frame=requestAnimationFrame(track);
    }
    track();
    return ()=>cancelAnimationFrame(frame);
  },[]);
  return <><span ref={anchor} hidden/>{createPortal(
    <div ref={tip} className="token-ledger" role="tooltip">
      <div>
        {summary&&<p><ScrollText/>{summary}</p>}
        {spell&&<p className="effect-focus"><Brain/>Concentração · {spell}</p>}
        {!!temp&&<p><ShieldPlus/>{temp} PV temporários</p>}
        {!!height&&height>0&&<p><ArrowUp/>Elevação · {height} m</p>}
        {rows.slice(0,3).map(row=><EffectLine key={row.id} row={row}/>)}
      </div>
      <footer>{rows.length>3&&<strong>+{rows.length-3} {rows.length===4?'efeito':'efeitos'}</strong>}<kbd>I</kbd> Inspecionar</footer>
    </div>,document.body)}</>;
}
