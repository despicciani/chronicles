import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Check,Eye,EyeOff,Focus,MapPin,Minus,Plus,Scan,Search,Trash2,X} from 'lucide-react';
import type {CluePin} from '../utils/fieldBookArchive';
import './clue-lens.css';

export type Margins={pins:CluePin[];edit:(old?:CluePin,next?:CluePin)=>boolean};
type Point={x:number;y:number};
const center={x:.5,y:.5};
const limit=(n:number)=>Math.max(0,Math.min(1,n));
const clamp=({x,y}:Point)=>({x:limit(x),y:limit(y)});

export function ClueLens({src,title,close,margins}:{src:string;title:string;close:()=>void;margins?:Margins}){
  const modal=useRef<HTMLDialogElement>(null);
  const area=useRef<HTMLDivElement>(null);
  const drag=useRef<{id:number;start:Point;from:Point}>();
  const [box,resize]=useState({w:1,h:1});
  const [image,load]=useState({w:0,h:0});
  const [failed,fail]=useState(false);
  const [scale,zoom]=useState(1);
  const [at,move]=useState(center);
  const [hover,inspect]=useState<CluePin>();
  const [mark,placing]=useState(false);
  const [hidden,hide]=useState(false);
  const [draft,write]=useState<CluePin>();
  const [original,select]=useState<CluePin>();
  const [error,warn]=useState(false);
  const [deleting,remove]=useState(false);
  const pins=margins?.pins||[];
  const ratio=Math.min(box.w/(image.w||1),box.h/(image.h||1));
  const w=image.w*ratio*scale,h=image.h*ratio*scale;
  const ready=w>0&&h>0;
  useEffect(()=>{
    const dialog=modal.current!;
    dialog.showModal();
    const observer=new ResizeObserver(([e])=>resize({w:e.contentRect.width,h:e.contentRect.height}));
    observer.observe(area.current!);
    return ()=>{observer.disconnect();dialog.close();};
  },[]);
  function magnify(next:number,x=0,y=0){
    if(!ready)return;
    next=Math.max(1,Math.min(12,next));
    move(next===1?center:clamp({x:at.x+x/w*(1-scale/next),y:at.y+y/h*(1-scale/next)}));
    zoom(next);
  }
  function cancel(){
    write(undefined);select(undefined);placing(false);warn(false);remove(false);
  }
  function open(pin:CluePin){
    inspect(undefined);cancel();select(pin);write(pin);move(pin);hide(false);
    zoom(Math.max(2,scale));
  }
  function save(pin?:CluePin){
    if(!margins?.edit(original,pin)){warn(true);return;}
    cancel();
  }
  function escape(){
    if(draft||mark)cancel();else close();
  }
  return createPortal(<dialog ref={modal} className="clue-lens" data-modal-overlay="true" data-sub-overlay="true"
    aria-label={'Examinar '+title} onCancel={e=>{e.preventDefault();escape()}}
    onClick={e=>e.stopPropagation()} onKeyDown={e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();if(!e.repeat)escape();return;}
      if(e.target instanceof HTMLInputElement||e.metaKey||e.ctrlKey||e.altKey)return;
      if(e.key==='+'||e.key==='=')magnify(scale*1.4);
      else if(e.key==='-')magnify(scale/1.4);
      else if(e.key==='0')magnify(1);
      else if(ready&&e.target===area.current&&e.key.startsWith('Arrow')){
        move(clamp({x:at.x+({'ArrowLeft':-60,'ArrowRight':60}[e.key]||0)/w,
          y:at.y+({'ArrowUp':-60,'ArrowDown':60}[e.key]||0)/h}));
      }else return;
      e.preventDefault();
    }}>
    <header><Search/><strong>{title}</strong><button type="button" aria-label="Fechar lupa" onClick={close}><X/></button></header>
    <div ref={area} className="lens-pan" tabIndex={0} aria-label="Imagem ampliada. Use as setas para explorar."
      data-mark={mark} onWheel={e=>{
        e.stopPropagation();
        if(!e.deltaY)return;
        const b=e.currentTarget.getBoundingClientRect();
        magnify(scale*(e.deltaY<0?1.2:1/1.2),e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2);
      }}
      onPointerDown={e=>{
        if(!ready||e.button!==0||!e.isPrimary)return;
        if(mark){
          const b=e.currentTarget.getBoundingClientRect();
          const x=at.x+(e.clientX-b.left-b.width/2)/w,y=at.y+(e.clientY-b.top-b.height/2)/h;
          if(x>=0&&x<=1&&y>=0&&y<=1){write({x,y,label:''});placing(false);}
          return;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current={id:e.pointerId,start:{x:e.clientX,y:e.clientY},from:at};
      }}
      onPointerMove={e=>{
        const d=drag.current;
        if(!d||d.id!==e.pointerId||!ready)return;
        move(clamp({x:d.from.x-(e.clientX-d.start.x)/w,y:d.from.y-(e.clientY-d.start.y)/h}));
      }}
      onLostPointerCapture={()=>{drag.current=undefined}}>
      {failed?<p role="alert">Imagem indisponível. Confira com o mestre se o arquivo ainda está na mesa.</p>:
        <div className="lens-sheet" style={{width:w,height:h,left:box.w/2-w*at.x,top:box.h/2-h*at.y}}>
          <img alt={title} draggable={false} src={src} onError={()=>fail(true)}
            onLoad={e=>load({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})}/>
          {!hidden&&ready&&pins.map((p,i)=><button key={i} type="button" className="lens-pin" disabled={!!draft||mark}
            style={{left:p.x*100+'%',top:p.y*100+'%'}} aria-label={'Marca '+(i+1)+' · '+p.label}
            onPointerEnter={()=>inspect(p)} onPointerLeave={()=>inspect(undefined)}
            onFocus={()=>inspect(p)} onBlur={()=>inspect(undefined)}
            onPointerDown={e=>e.stopPropagation()} onClick={()=>open(p)}>{i+1}</button>)}
          {draft&&<i className="lens-nib" style={{left:draft.x*100+'%',top:draft.y*100+'%'}}><MapPin/></i>}
        </div>}
      {hover&&!hidden&&!draft&&!mark&&pins.includes(hover)&&<div className="lens-tip" data-top={hover.y>at.y}>{hover.label}</div>}
    </div>
    <footer>
      <div className="lens-controls">
        <button title="Reduzir (-)" disabled={!ready||scale<=1} onClick={()=>magnify(scale/1.4)}><Minus/></button>
        <output>{Math.round(scale*100)}%</output>
        <button title="Ampliar (+)" disabled={!ready||scale>=12} onClick={()=>magnify(scale*1.4)}><Plus/></button>
        <button title="Ajustar à janela (0)" disabled={!ready} onClick={()=>magnify(1)}><Scan/>Ajustar</button>
        {margins&&!draft&&<button aria-pressed={mark} disabled={!ready} onClick={()=>{hide(false);placing(!mark)}}><MapPin/>{mark?'Cancelar':'Marcar'}</button>}
        {!!pins.length&&!draft&&<>
          <button aria-label={hidden?'Mostrar marcas':'Ocultar marcas'} onClick={()=>hide(!hidden)}>{hidden?<EyeOff/>:<Eye/>}</button>
          <select value="" aria-label="Localizar marca" onChange={e=>open(pins[Number(e.target.value)])}>
            <option value="" disabled>Marcas ({pins.length})</option>
            {pins.map((p,i)=><option key={i} value={i}>{i+1} · {p.label}</option>)}
          </select>
        </>}
      </div>
      {draft?<form onSubmit={e=>{e.preventDefault();if(draft.label.trim())save({...draft,label:draft.label.trim()})}}>
        <input autoFocus aria-label="Dedução privada" maxLength={160} placeholder="Dedução privada…" value={draft.label}
          onChange={e=>{write({...draft,label:e.target.value});remove(false);}}/>
        <button disabled={!draft.label.trim()}><Check/>Salvar</button>
        {original&&<button type="button" title="Excluir marca" onClick={()=>deleting?save():remove(true)}><Trash2/>{deleting?'Confirmar':''}</button>}
        <button type="button" title="Cancelar edição" onClick={cancel}><X/></button>
        {error&&<small role="alert">Não foi possível salvar. Confira o espaço ou reabra a pista.</small>}
      </form>:mark?<button className="lens-center" onClick={()=>{write({...at,label:''});placing(false)}}><Focus/>Clique na imagem ou marque o centro da vista</button>:
        <small>Role para ampliar · Arraste para explorar{margins?' · Marcas privadas neste caderno':''}</small>}
    </footer>
  </dialog>,document.body);
}
