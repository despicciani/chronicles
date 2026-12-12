import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {Feather, Eye, MapPin, Trash2, X, RotateCcw} from 'lucide-react';
import type {TacticalMap} from '../shared/types';
import {publicDraft, type SceneDraft} from '../shared/interlude';
import {useCampaignFields} from '../context/campaign/useCampaign';

type Cue={x:number;y:number;title:string;radius:number;done?:boolean};
function read<T>(key:string):T[] {
  try {
    const data=JSON.parse(localStorage.getItem(key)||'[]');
    return Array.isArray(data)?data:[];
  } catch {return [];}
}

export function SceneCues({map,cell}:{map:TacticalMap;cell:number}) {
  const {campaign,sceneView,sceneCommand,isConnected}=useCampaignFields('campaign','sceneView','sceneCommand','isConnected');
  const key='vigilia-cues-'+campaign.id+'-'+map.id;
  const [cues,setCues]=useState(()=>read<Cue>(key));
  const [title,setTitle]=useState('');
  const [radius,setRadius]=useState(1);
  const [open,setOpen]=useState(false);
  const [preview,setPreview]=useState<{x:number;y:number}>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [ignored,setIgnored]=useState<string[]>([]);
  function cancel() {setTitle('');setPreview(undefined);setOpen(false);setError('');}
  useEffect(()=>{
    const place=(event:Event)=>{
      setTitle((event as CustomEvent<string>).detail);
      setOpen(true);
      setError('');
    };
    const manage=()=>{setTitle('');setOpen(true);};
    const escape=(e:KeyboardEvent)=>{
      if(e.key==='Escape' && open && !document.querySelector('dialog[open]')) {
        e.preventDefault();e.stopPropagation();cancel();
      }
    };
    window.addEventListener('vigilia:place',place);
    window.addEventListener('vigilia:cues',manage);
    window.addEventListener('keydown',escape,true);
    return ()=>{
      window.removeEventListener('vigilia:place',place);
      window.removeEventListener('vigilia:cues',manage);
      window.removeEventListener('keydown',escape,true);
    };
  },[open]);
  function save(next:Cue[]) {
    try {localStorage.setItem(key,JSON.stringify(next));setCues(next);setError('');return true;}
    catch {setError('Sem espaço para guardar o lembrete.');return false;}
  }
  const heroes=map.tokens.filter(t=>t.type==='character'&&!t.isHidden && t.hp>0);
  const nearby=cues.map(c=>heroes.find(t=>{
    const r=c.radius;
    return c.x+r>=t.x && c.x-r<t.x+(t.size||1) && c.y+r>=t.y && c.y-r<t.y+(t.size||1);
  }));
  const ready=cues.filter((c,i)=>!c.done&&nearby[i]&&!ignored.includes(c.title));
  const visible=open?cues:ready;
  async function show(c:Cue) {
    const script=read<SceneDraft>('vigilia-scenes-'+campaign.id).find(s=>s.title===c.title);
    if (!script) {setError('Cena ausente no acervo. Salve-a novamente ou remova o lembrete.');return;}
    setBusy(true);
    if(await sceneCommand({kind:'open',draft:publicDraft(script)})) {
      if (save(cues.map(item=>item===c?{...item,done:true}:item))) cancel();
    } else setError('Não foi possível apresentar a cena.');
    setBusy(false);
  }
  if(sceneView || (!open&&!ready.length)) return null;
  const scripts=open?read<SceneDraft>('vigilia-scenes-'+campaign.id):[];
  const point=(e:React.MouseEvent<HTMLDivElement>)=>{
    const box=e.currentTarget.getBoundingClientRect();
    return {x:Math.max(0,Math.min(map.gridWidth-1,Math.floor((e.clientX-box.left)/cell))),
      y:Math.max(0,Math.min(map.gridHeight-1,Math.floor((e.clientY-box.top)/cell)))};
  };
  return <>
    {open&&cues.map(c=><span className="v-pin" key={c.title} style={{left:(c.x+.5)*cell,top:(c.y+.5)*cell}}><Feather/>{c.title}</span>)}
    {title&&<div className="v-place" onMouseMove={e=>setPreview(point(e))} onMouseLeave={()=>setPreview(undefined)}
      onContextMenu={e=>{e.preventDefault();e.stopPropagation();cancel();}}
      onMouseDown={e=>{
        if(e.button!==0)return;
        e.stopPropagation();e.preventDefault();
        if(save([...cues.filter(c=>c.title!==title),{...point(e),title,radius}])) {
          setIgnored(ids=>ids.filter(id=>id!==title));cancel();
        }
      }}>
      {preview&&<span style={{left:(preview.x-radius)*cell,top:(preview.y-radius)*cell,width:(1+2*radius)*cell,height:(1+2*radius)*cell}}><MapPin/></span>}
    </div>}
    {createPortal(<aside className="v-cue-box" onMouseDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
      <div className="v-line"><Feather/>{title?'Marcar no mapa':open?'Lembretes do mestre':'Cena próxima'}
        <button aria-label="Dispensar" onClick={()=>{
          if(!open)setIgnored(ids=>[...ids,...ready.map(c=>c.title)]);
          cancel();
        }}><X/></button></div>
      {title?<><strong>{title}</strong>
        <p>Clique no centro da área. Só você verá o aviso.</p>
        <select value={radius} aria-label="Distância do lembrete" onChange={e=>setRadius(Number(e.target.value))}>
          {[0,1,2,3,5].map(n=><option value={n} key={n}>{n?'Até '+n+(n===1?' casa':' casas'):'Na mesma casa'}</option>)}
        </select></>:<>
        {open&&<select aria-label="Marcar cena salva" value="" onChange={e=>setTitle(e.target.value)}>
          <option value="" disabled>{scripts.length?'Marcar ou mover cena…':'Salve uma cena primeiro'}</option>
          {scripts.map(s=><option key={s.title}>{s.title}</option>)}
        </select>}
        {visible.map(c=><div key={c.title} className="v-cue-row">
          <span><strong>{c.title}</strong><small>{c.done?'Já apresentada':nearby[cues.indexOf(c)]?.name||'Aguardando o grupo'} · {c.x+1}, {c.y+1}</small></span>
          {c.done||ignored.includes(c.title)?<button title="Reativar" disabled={busy} onClick={()=>{
            setIgnored(ids=>ids.filter(id=>id!==c.title));save(cues.map(x=>x===c?{...x,done:false}:x));
          }}><RotateCcw/></button>:<button disabled={busy||!isConnected} onClick={()=>show(c)}><Eye/>Apresentar</button>}
          {open&&<button title="Remover marca do mapa" disabled={busy} onClick={()=>save(cues.filter(item=>item!==c))}><Trash2/></button>}
        </div>)}
        {!open&&<button onClick={()=>setOpen(true)}>Gerenciar lembretes</button>}
      </>}
      {error&&<p role="alert">{error}</p>}
    </aside>,document.body)}
  </>;
}
