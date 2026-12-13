import {useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Moon,Sun,Flame} from 'lucide-react';
import {createPortal} from 'react-dom';
import {canRest,campPreview,type RestKind} from '../shared/campRest';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {TokenPortrait} from './TokenPortrait';
import './campRest.css';

function CampMeter({label,value,low,high,max}:{label:string;value:number;low:number;high:number;max:number}){
  return <span className="camp-meter">{label} {value} → <b>{low}{low!==high?'–'+high:''}</b> / {max}
    <i aria-hidden="true" key={[value,low,high,max].join('-')}>{[high,low,value].map((v,i)=>
      <b key={i} style={{width:Math.max(0,Math.min(100,v*100/(max||1)))+'%'}}/>)}</i>
  </span>;
}

type Props={initial:RestKind;heroId?:string;close:()=>void;individual?:(mode:RestKind)=>void};
export function CampRest({initial,heroId,close,individual}:Props){
  const {campaign:c,role,runGmCommand,sendPlayerRequest,myCharacter}=useCampaignFields('campaign','role','runGmCommand','sendPlayerRequest','myCharacter');
  const [mode,pick]=useState(initial);
  const [chosen,set]=useState(()=>heroId?[heroId]:c.characters.filter(canRest).map(h=>h.id));
  const [busy,wait]=useState(false),[error,warn]=useState('');
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  const preview=useMemo(()=>campPreview(c,chosen,mode,role==='gm'),[c,chosen,mode,role]);
  const roster=c.characters.filter(h=>role==='gm'?(!heroId||h.id===heroId):h.id===myCharacter?.id&&h.id===heroId);
  const ids=preview.rows.map(r=>r.id);
  const submit=async()=>{
    if(busy||!ids.length||!roster.length)return;
    wait(true);warn('');
    try{
      if(role!=='gm')sendPlayerRequest(mode==='long'?'long-rest':'short-rest',mode==='long'?'Descanso Longo':'Descanso Curto');
      else if(individual)individual(mode);
      else await runGmCommand({kind:'camp-rest',mode,ids,stamp:preview.stamp});
      close();
    }catch(e){warn(e instanceof Error?e.message:'Confira o grupo e tente novamente.');wait(false)}
  };
  return createPortal(<dialog ref={ref} data-modal-overlay="true" aria-label="Descanso" className="camp-rest" data-mode={mode}
    onCancel={e=>{e.preventDefault();if(!busy)close()}} onKeyDown={e=>e.stopPropagation()}>
    <header><Flame size={28}/><div><small>{heroId?'Recuperação':'Descanso em grupo'}</small>
      <h2>{mode==='short'?'Pausa junto ao fogo':'Uma noite de descanso'}</h2></div></header>
    <nav>{(['short','long'] as const).map(k=><button type="button" key={k} aria-pressed={mode===k} disabled={busy}
      onClick={()=>{pick(k);warn('')}}>{k==='short'?<><Sun size={16}/>Curto</>:<><Moon size={16}/>Longo</>}</button>)}
      {!heroId&&<button type="button" disabled={busy} onClick={()=>set(ids.length===roster.filter(canRest).length?[]:roster.filter(canRest).map(h=>h.id))}>
        {ids.length===roster.filter(canRest).length?'Desmarcar todos':'Selecionar todos'}</button>}
    </nav>
    <p>{mode==='short'?'Dado de Vida + Constituição e um terço do recurso máximo. A rolagem acontece ao conceder o descanso.':
      'Restaura vida e energia, encerra a concentração e remove exaustão e PV temporários.'}</p>
    <div className="camp-roster">
      {roster.map(h=>{
        const row=preview.rows.find(r=>r.id===h.id);
        return <article key={h.id} data-selected={!!row}>
          <label>{!heroId&&<input type="checkbox" disabled={busy||!canRest(h)} checked={!!row}
            onChange={()=>set(row?chosen.filter(id=>id!==h.id):[...chosen.filter(id=>id!==h.id),h.id])}/>}
            <div className="camp-member"><TokenPortrait name={h.name} imageUrl={h.portraitUrl} playerColor={h.playerColor||h.tokenColor} frameStyle={h.tokenFrameStyle}
              iconHint={c.compendium.classes.find(k=>k.id===h.classId)?.name} sizePx={34}/><strong>{h.name}</strong></div>
            {!canRest(h)?<span>{h.deathSaves?.dead||(h.deathSaves?.failures||0)>=3?'Morto':'Caído · 0 PV'}</span>:row?.formula&&<span>{row.formula}</span>}
          </label>
          {row&&<>
            <div className="camp-totals">
              <CampMeter label="PV" value={row.hp} low={row.low} high={row.high} max={row.maxHp}/>
              <CampMeter label={c.settings.resourceShort||'PM'} value={row.mp} low={row.nextMp} high={row.nextMp} max={row.maxMp}/>
            </div>
            {row.restored.length>0&&<details open={!!heroId}><summary>Recuperações ({row.restored.length})</summary>
              {row.restored.map((s,i)=><div key={i}>{s}</div>)}</details>}
            {row.losses.length>0&&<p>Termina com o descanso · {row.losses.join(' • ')}</p>}
          </>}
        </article>;
      })}
    </div>
    {error&&<p role="alert">{error}</p>}
    <footer><button type="button" disabled={busy} onClick={close}>Cancelar</button>
      <button type="button" className="rpg-btn-primary" disabled={busy||!ids.length||!roster.length} onClick={submit}>{busy?'Aguarde…':role!=='gm'?'Pedir ao mestre':heroId?'Conceder descanso':'Descansar · '+ids.length+(ids.length===1?' herói':' heróis')}</button>
    </footer>
  </dialog>,document.body);
}
