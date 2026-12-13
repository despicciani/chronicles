import {useEffect,useLayoutEffect,useRef,useState,type MouseEvent} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeftRight,Check,Eye,EyeOff,Flag,Hourglass,MapPin,Minus,Plus,RotateCw,Save,Shield,Swords,Trash2,X} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import {checkPositions,clearSpaces,expandRoster,formRanks,type Formation,type Position} from '../../shared/encounter';
import type {DeploymentCell,TacticalMap} from '../../shared/types';
import {eventId} from '../../utils/eventId';
import {TokenPortrait} from '../TokenPortrait';
import './deployment.css';
import {useEntranceLines} from './EntranceLines';

import type {DeploymentSource} from '../../services/deployment';
type Draft={line?:string;speaker?:number;clockId?:string;id:string;title:string;cells:DeploymentCell[];round:number;shape:Formation;turn:number;gap:number;origin:Position;hidden:boolean};
const shapes={ranks:'Bloco',line:'Linha',wedge:'Cunha',circle:'Círculo'};
const marks:Record<Formation,number[][]>={
  ranks:[[10,5],[19,5],[28,5],[10,13],[19,13],[28,13]],
  line:[[3,9],[11,9],[19,9],[27,9],[35,9]],
  wedge:[[19,3],[12,9],[26,9],[5,15],[33,15]],
  circle:[[14,3],[24,3],[30,9],[24,15],[14,15],[8,9]]
};
function load(key:string):Draft[]{
  try{
    const data=JSON.parse(localStorage.getItem(key)||'[]');
    return Array.isArray(data)?data.filter(d=>d?.id&&typeof d.title==='string'&&Array.isArray(d.cells)&&d.cells.every((c:DeploymentCell)=>c?.monsterId&&Number.isInteger(c.x)&&Number.isInteger(c.y))):[];
  }catch{return [];}
}
export function DeploymentLayer({map,cell}:{map:TacticalMap;cell:number}){
  const {campaign,runGmCommand,showTacticalAlert,startCombatFromMap,updateCampaign}=useCampaignFields('campaign','runGmCommand','showTacticalAlert','startCombatFromMap','updateCampaign');
  const monsters=campaign.compendium.monsters;
  const key=JSON.stringify(['vigilia:formations',campaign.id,map.id]);
  const speech=useEntranceLines(key+'.speech',map);
  const [later,postpone]=useState<string[]>([]);
  const entrance=speech.entries.find(e=>e.token&&!e.token.isHidden&&!later.includes(e.line.tokenId));
  const [shelf,setShelf]=useState(()=>load(key));
  const [open,setOpen]=useState(false);
  const [left,setLeft]=useState(false);
  const [draft,setDraft]=useState<Draft>();
  const [fixed,setFixed]=useState(false);
  const [selected,setSelected]=useState<number>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [dismissed,setDismissed]=useState<string[]>([]);
  const [remove,setRemove]=useState('');
  const sending=useRef(false);
  const live=campaign.activeMapId===map.id;
  const combat=live?campaign.combat:campaign.pausedMapCombats?.[map.id];
  const round=combat?.active?combat.round:0;
  const clocks=campaign.storyClocks?.filter(c=>c.mapId===map.id)??[];
  const linked=(d:Draft)=>clocks.find(c=>c.id===d.clockId);
  const reminder=(d:Draft)=>{
    if(!d.clockId)return d.round&&d.round<=round?d.id:undefined;
    const clock=linked(d);
    return clock&&clock.filled===clock.steps?JSON.stringify([d.id,d.clockId]):undefined;
  };
  const due=live?shelf.filter(d=>{
    const id=reminder(d);
    return id&&!dismissed.includes(id);
  }):[];
  const pending=JSON.stringify(shelf.map(reminder).filter(Boolean));
  const missing=!!draft?.clockId&&!linked(draft);
  const ready=due[0];
  const panel=useRef<HTMLElement>(null);
  const reminderVisible=!open&&!!(ready||entrance);
  useLayoutEffect(()=>{
    const node=panel.current;
    const rail=document.querySelector('.initiative-rail');
    if(!node||!rail||!reminderVisible)return;
    const align=()=>{
      const bounds=rail.getBoundingClientRect();
      const box=node.getBoundingClientRect();
      const below=box.left<bounds.right&&box.right>bounds.left?bounds.bottom+12:0;
      node.style.setProperty('--rank-rail',below+'px');
    };
    const observer=new ResizeObserver(align);
    observer.observe(rail);observer.observe(node);
    window.addEventListener('resize',align);
    rail.addEventListener('animationend',align);
    align();
    return ()=>{
      observer.disconnect();window.removeEventListener('resize',align);
      rail.removeEventListener('animationend',align);
      node.style.removeProperty('--rank-rail');
    };
  },[reminderVisible,left,!!round]);
  const cells=draft?.cells||[];
  const issues=cells.length?checkPositions(map,monsters,cells):[];
  const hidden=new Map<string,TacticalMap['tokens']>();
  if(open&&!draft)for(const tok of map.tokens){
    if(!tok.isHidden||tok.type!=='monster'||!/^wave-.+-\d+$/.test(tok.id))continue;
    const id=tok.id.slice(0,tok.id.lastIndexOf('-'));
    if(!hidden.has(id))hidden.set(id,[]);
    hidden.get(id)!.push(tok);
  }
  function reveal(group:TacticalMap['tokens']){
    const ids=new Set(group.map(t=>t.id));
    updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id===map.id?
      {...m,tokens:m.tokens.map(t=>ids.has(t.id)?{...t,isHidden:false}:t)}:m)}));
    setRemove('');
    showTacticalAlert('Grupo revelado · '+ids.size);
  }
  const noSpeaker=!!draft?.line?.trim()&&!cells[draft.speaker??0];
  const invalid=issues.filter(Boolean).length;
  const center={x:Math.floor(map.gridWidth/2),y:Math.floor(map.gridHeight/2)};
  function close(){
    if(sending.current)return;
    setOpen(false);setDraft(undefined);setError('');setSelected(undefined);setRemove('');
  }
  function write(data:Draft[]){
    try{localStorage.setItem(key,JSON.stringify(data));setShelf(data);return true;}
    catch{setError('Sem espaço para guardar a formação neste computador.');return false;}
  }
  function pick(d:Draft){
    setOpen(true);setDraft(d);setFixed(true);setSelected(undefined);setError('');setRemove('');
  }
  function begin(source?:DeploymentSource){
    if(sending.current)return;
    close();setOpen(true);
    if(!source)return;
    const encounter='encounterId' in source?campaign.savedEncounters?.find(e=>e.id===source.encounterId):undefined;
    const monster='monsterId' in source?monsters.find(m=>m.id===source.monsterId):undefined;
    try{
      const ids=expandRoster(encounter?.entries||(monster?[{monsterId:monster.id,count:1}]:[]),map);
      if(!ids.length)throw Error('O grupo não tem criaturas.');
      setDraft({id:eventId('ambush'),title:encounter?.name||monster?.name||'Reforços',cells:formRanks(ids,monsters,center,'ranks',0,0),
        origin:center,turn:0,round:0,shape:'ranks',gap:0,hidden:false});
      setFixed(false);
    }catch(err){setError((err as Error).message);}
  }
  function change(patch:Partial<Draft>){
    if(draft&&!sending.current){setDraft({...draft,...patch});setError('');}
  }
  function removeCreature(index:number){
    if(!draft)return;
    const speaker=draft.speaker??0;
    change({cells:cells.filter((_,i)=>i!==index),
      speaker:index===speaker?(draft.line?.trim()?-1:0):speaker-Number(index<speaker)});
    setSelected(undefined);
  }
  function arrange(patch:Partial<Draft>,ids=cells.map(c=>c.monsterId)){
    if(!draft)return;
    const next={...draft,...patch};
    change({...next,cells:formRanks(ids,monsters,next.origin,next.shape,next.turn,next.gap)});
    setSelected(undefined);
  }
  function move(origin:Position){
    if(!draft)return;
    if(selected!==undefined){
      change({cells:cells.map((c,i)=>i===selected?{...c,...origin}:c)});
      setSelected(undefined);
    }else{
      const dx=origin.x-draft.origin.x,dy=origin.y-draft.origin.y;
      if(dx||dy)change({origin,cells:cells.map(c=>({...c,x:c.x+dx,y:c.y+dy}))});
    }
  }
  function point(e:MouseEvent<HTMLDivElement>){
    const b=e.currentTarget.getBoundingClientRect();
    return {x:Math.floor((e.clientX-b.left)*map.gridWidth/b.width),y:Math.floor((e.clientY-b.top)*map.gridHeight/b.height)};
  }
  function save(){
    if(!draft||invalid||missing||noSpeaker||!draft.title.trim())return;
    if(write([...shelf.filter(s=>s.id!==draft.id),{...draft,title:draft.title.trim()}])){
      setDraft(undefined);setError('');setSelected(undefined);
      showTacticalAlert('Formação guardada neste mapa.');
    }
  }
  async function commit(start:boolean){
    if(!draft||invalid||noSpeaker||sending.current)return;
    sending.current=true;setBusy(true);
    try{
      await runGmCommand({kind:'deploy',id:draft.id,mapId:map.id,cells,hidden:draft.hidden});
      const speaker=draft.speaker??0;
      if(draft.line?.trim()&&cells[speaker]){
        speech.keep({tokenId:'wave-'+draft.id+'-'+speaker,monsterId:cells[speaker].monsterId,text:draft.line.trim()});
      }
      if(start&&live)startCombatFromMap();
      const cleared=!shelf.some(s=>s.id===draft.id)||write(shelf.filter(s=>s.id!==draft.id));
      setDraft(undefined);setOpen(false);setSelected(undefined);
      showTacticalAlert(cleared?draft.title+' · '+cells.length+(draft.hidden?' em segredo':' no mapa'):'Grupo posicionado. Retire a cópia local manualmente.');
    }catch(err){setError(err instanceof Error?err.message:'A mesa não confirmou a entrada.');}
    finally{sending.current=false;setBusy(false);}
  }
  useEffect(()=>{
    const summon=(evt:Event)=>begin((evt as CustomEvent<DeploymentSource>).detail);
    const escape=(evt:KeyboardEvent)=>{
      if(!open||evt.key!=='Escape'||document.querySelector('dialog[open],[data-modal-overlay=true]'))return;
      evt.preventDefault();evt.stopImmediatePropagation();
      if(selected!==undefined)setSelected(undefined);else close();
    };
    window.addEventListener('vigilia:deploy',summon);
    window.addEventListener('keydown',escape,true);
    return ()=>{window.removeEventListener('vigilia:deploy',summon);window.removeEventListener('keydown',escape,true);};
  },[open,campaign,selected]);
  useEffect(()=>{
    const active=new Set<string>(JSON.parse(pending));
    setDismissed(prev=>prev.filter(id=>active.has(id)));
  },[pending]);
  if(!open&&!ready&&!entrance)return null;
  return <>
    {open&&draft&&<div className="v-rank-preview" onMouseMove={e=>{e.stopPropagation();if(!fixed)move(point(e));}}
      onMouseDown={e=>{
        if(e.button!==0)return;
        e.stopPropagation();e.preventDefault();move(point(e));setFixed(true);
      }} onMouseUp={e=>e.stopPropagation()} onContextMenu={e=>{e.stopPropagation();e.preventDefault();close();}}>
      {cells.map((c,i)=>{
        const m=monsters.find(m=>m.id===c.monsterId);
        const size=cell*c.size;
        return <button key={i} data-invalid={!!issues[i]} data-moving={selected===i}
          style={{left:cell*c.x,top:cell*c.y,width:size,height:size,pointerEvents:fixed&&selected===undefined?'auto':'none'}}
          title={issues[i]||'Mover '+m?.name} onMouseDown={e=>{e.preventDefault();e.stopPropagation();if(e.button===0)setSelected(i);}}>
          <TokenPortrait name={m?.name||'?'} imageUrl={m?.imageUrl} playerColor={m?.tokenColor||'#947a50'} sizePx={Math.max(12,size*.78)} iconHint={m?.type}/>
          <b>{i+1}</b>
        </button>;
      })}
    </div>}
    {createPortal(<aside ref={panel} className="v-ranks" data-left={left} data-reminder={!open}
      onMouseDown={e=>e.stopPropagation()} onMouseUp={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
      {!open&&entrance?<><header><Flag/><strong>Fala de entrada</strong>
        <button title="Guardar para depois" onClick={()=>postpone([...later,entrance.line.tokenId])}><X/></button></header>
        <small>Só o mestre vê · Envie quando quiser</small>
        {speech.render(entrance)}
        {!!ready&&<button className="rank-all" onClick={()=>begin()}>Ver reforços prontos</button>}
      </>:!open&&ready?<><header>{ready.clockId?<Hourglass/>:<Flag/>}<strong>{ready.clockId?'Relógio completo':'Rodada '+ready.round}</strong>
        <button title="Dispensar lembrete" onClick={()=>setDismissed([...dismissed,reminder(ready)!])}><X/></button></header>
        <small>{linked(ready)?.title||map.name} · Só o mestre vê</small>
        <button className="v-rank-load" onClick={()=>pick(ready)}>Conferir {ready.title} · {ready.cells.length}</button>
        {due.length>1&&<button className="rank-all" onClick={()=>begin()}>Ver os {due.length} grupos prontos</button>}</>:
      <><header><Shield/><strong>{draft?'Formação':'Reforços'}</strong>
        <button title="Mudar painel de lado" onClick={()=>setLeft(!left)}><ArrowLeftRight/></button>
        <button title="Cancelar e voltar ao mapa" disabled={busy} onClick={close}><X/></button></header>
        <small>{map.name} · Só o mestre vê esta prévia</small>
        {!draft?<div className="v-rank-shelf">
          <label>Encontros salvos<select value="" onChange={e=>begin({encounterId:e.target.value})}>
            <option value="" disabled>Escolha um encontro…</option>
            {campaign.savedEncounters?.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}
          </select></label>
          <label>Bestiário<select data-roster value="" onChange={e=>begin({monsterId:e.target.value})}>
            <option value="" disabled>Escolha uma criatura…</option>
            {monsters.map(m=><option key={m.id} value={m.id}>{m.name} · ND {m.cr}</option>)}
          </select></label>
          {hidden.size>0&&<><h4>Grupos ocultos</h4>
            {[...hidden].map(([id,group])=><button className="v-rank-reveal" key={id} title={group.map(t=>t.name).join(', ')}
              onClick={()=>remove===id?reveal(group):setRemove(id)}>
              <Eye/><span>{remove===id?'Confirmar revelação · '+group.length:group[0].name+' · '+group.length}
                <small>Casa {group[0].x+1}, {group[0].y+1} · Revelar grupo</small></span>
            </button>)}
          </>}
          {!!speech.entries.length&&<><h4>Falas de entrada · privadas</h4>{speech.entries.map(speech.render)}</>}
          <h4>Preparados neste mapa</h4>
          {!shelf.length&&<p>Escolha um grupo e guarde as posições para usar durante a sessão.</p>}
          {shelf.map(d=><div className="v-rank-row" key={d.id}>
            <button className="v-rank-load" onClick={()=>pick(d)}>{d.clockId?<Hourglass/>:<Flag/>}<span>{d.title} · {d.cells.length}
              {d.clockId?<small>{linked(d)?.title??'Relógio removido'}{linked(d)?' · '+linked(d)!.filled+'/'+linked(d)!.steps:''}</small>:d.round?' · R'+d.round:''}
              {reminder(d)&&<small className="rank-due">Pronto para conferir</small>}</span></button>
            <button title="Excluir formação" onClick={()=>remove===d.id?write(shelf.filter(s=>s.id!==d.id)):setRemove(d.id)}>{remove===d.id?'Excluir?':<Trash2/>}</button>
          </div>)}
        </div>:<fieldset disabled={busy}>
          <input aria-label="Nome da formação" value={draft.title} maxLength={80} onChange={e=>change({title:e.target.value})}/>
          <div className="v-forms" role="group" aria-label="Formação">
            {(Object.keys(shapes) as Formation[]).map(id=><button key={id} aria-pressed={draft.shape===id} onClick={()=>arrange({shape:id})}>
              <svg viewBox="0 0 38 18" aria-hidden="true">{marks[id].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="2.2" fill="currentColor"/>)}</svg>{shapes[id]}
            </button>)}
          </div>
          <div className="v-rank-row">
            <small className="v-rank-size">{cells.length} {cells.length===1?'criatura':'criaturas'}</small>
            <button title="Girar 90 graus" onClick={()=>arrange({turn:(draft.turn+1)%4})}><RotateCw/>{draft.turn*90}°</button>
            <button aria-pressed={!!draft.gap} title="Alternar uma casa de intervalo" onClick={()=>arrange({gap:draft.gap?0:1})}>Espaçar</button>
          </div>
          <div className="v-rank-row">
            <select aria-label="Adicionar criatura" disabled={cells.length>=map.gridWidth*map.gridHeight} value="" onChange={e=>arrange({},[...cells.map(c=>c.monsterId),e.target.value])}>
              <option value="" disabled>Adicionar criatura…</option>
              {monsters.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <button title="Duplicar criatura" disabled={cells.length>=map.gridWidth*map.gridHeight} onClick={()=>arrange({},[...cells.map(c=>c.monsterId),cells[selected??cells.length-1].monsterId])}><Plus/></button>
          </div>
          <ol>{cells.map((c,i)=><li key={i} data-invalid={!!issues[i]}>
            <button aria-pressed={i===selected} onClick={()=>{setSelected(selected===i?undefined:i);setFixed(true);}}>
              <b>{i+1}</b><span>{monsters.find(m=>m.id===c.monsterId)?.name||'?'}<small>{issues[i]||[c.x+1,c.y+1].join(' · ')}</small></span><MapPin/>
            </button><button disabled={cells.length===1} title="Retirar da formação" onClick={()=>removeCreature(i)}><Minus/></button>
          </li>)}</ol>
          {invalid>0&&<button className="v-rank-fix" onClick={()=>{change({cells:clearSpaces(map,monsters,cells)});setFixed(true);setSelected(undefined);}}>Ajustar posições bloqueadas ({invalid})</button>}
          <p>{selected!==undefined?'Clique no destino de nº '+(selected+1)+'. Esc cancela a seleção.':fixed?'Clique numa criatura para movê-la ou no mapa para deslocar o grupo.':'Clique no mapa para fixar a prévia. A mesa só verá o grupo depois da confirmação.'}</p>
          <div className="v-rank-row"><button aria-pressed={draft.hidden} title="Visibilidade ao entrar no mapa" onClick={()=>change({hidden:!draft.hidden})}>{draft.hidden?<EyeOff/>:<Eye/>}{draft.hidden?'Ocultos':'Visíveis'}</button>
            {!draft.clockId&&<label>Lembrar na rodada<input aria-label="Rodada do lembrete" type="number" min={1} max={999} placeholder="—" value={draft.round||''}
              onChange={e=>change({round:Math.max(0,Math.min(999,Math.trunc(Number(e.target.value))))})}/></label>}
          </div>
          {(clocks.length>0||draft.clockId)&&<div className="rank-trigger">
            <label><Hourglass/>Lembrete privado
              <select aria-label="Lembrar ao completar o relógio" value={draft.clockId??''}
                onChange={e=>change({clockId:e.target.value||undefined,round:0})}>
                <option value="">Por rodada ou sem aviso</option>
                {missing&&<option disabled value={draft.clockId}>Relógio removido</option>}
                {clocks.map(c=><option key={c.id} value={c.id}>{c.title} · {c.filled}/{c.steps}</option>)}
              </select>
            </label>
            {draft.clockId&&<small role="status">{missing?'Escolha outro relógio ou retire o vínculo.':
              reminder(draft)?'Relógio completo. O grupo já pode entrar.':'Ao completar, você recebe um aviso. A entrada é manual.'}</small>}
          </div>}
          <details className="rank-prepare" open={draft.line?true:undefined}>
            <summary>Fala de entrada · opcional</summary>
            <select aria-label="Quem fala ao entrar" value={draft.speaker??0} onChange={e=>change({speaker:Number(e.target.value)})}>
              {draft.speaker===-1&&<option disabled value={-1}>Escolha quem fala</option>}
              {cells.map((c,i)=><option key={i} value={i}>{i+1} · {monsters.find(m=>m.id===c.monsterId)?.name}</option>)}
            </select>
            <textarea rows={2} maxLength={140} aria-label="Fala de entrada" placeholder="Ninguém atravessa este portão."
              value={draft.line??''} onChange={e=>change({line:e.target.value})}/>
            <small>{draft.line?.length||0}/140 · A fala só aparece quando você enviar.</small>
            {noSpeaker&&<p role="alert">Escolha outra criatura para falar ou limpe a frase.</p>}
          </details>
          <button className="v-rank-save" disabled={missing||noSpeaker||!!invalid||!draft.title.trim()||selected!==undefined} onClick={save}><Save/>Guardar para depois</button>
          <button className="v-rank-go" disabled={noSpeaker||!!invalid||selected!==undefined} onClick={()=>commit(false)}><Check/>{round?'Entrar na iniciativa':'Colocar no mapa'} · {cells.length}</button>
          {!round&&live&&!draft.hidden&&<button disabled={noSpeaker||!!invalid||selected!==undefined} onClick={()=>commit(true)}><Swords/>Colocar e iniciar combate</button>}
          {round>0&&<small>Rodada {round} · O turno atual continua.</small>}
        </fieldset>}
        {error&&<p role="alert">{error}</p>}
      </>}
    </aside>,document.body)}
  </>;
}
