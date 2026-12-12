import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ArrowRight,Check,Coins,FlaskConical,Gem,History,Mail,Minus,Package,Plus,Search,Shield,Shirt,Sword,X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {makeParcel,type Parcel} from '../shared/parcel';
import {inventoryCategory,weaponAccess} from '../shared/weaponRules';
import type {Character} from '../shared/types';
import {searchText} from '../utils/searchText';
import './pack-delivery.css';

const icons={Arma:Sword, Armadura:Shirt, Escudo:Shield, Consumível:FlaskConical, Acessório:Gem, Equipamento:Package, Carta:Mail};
type Request={from:string;entryId?:string};

export function PackDelivery(){
  const [request,setRequest]=useState<Request>();
  useEffect(()=>{
    const open=(e:Event)=>setRequest((e as CustomEvent<Request>).detail);
    window.addEventListener('vigilia:delivery',open);
    return ()=>window.removeEventListener('vigilia:delivery',open);
  },[]);
  return request?<DeliveryDialog request={request} close={()=>setRequest(undefined)}/>:null;
}

function DeliveryDialog({request,close}:{request:Request;close:()=>void}){
  const {role,campaign:c,myCharacter}=useCampaignFields('role','campaign','myCharacter');
  const [id,select]=useState(request.from);
  const from=c.characters.find(h=>h.id===id && (role==='gm'||myCharacter?.id===id));
  const [busy,setBusy]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  return <dialog ref={dialog} className="v-parcel" aria-label="Entrega entre heróis" data-modal-overlay="true"
    onCancel={e=>{e.preventDefault();if(!busy)close();}} onKeyDown={e=>e.stopPropagation()}>
    <header><Package size={26}/><div><small>Entrega entre heróis</small>
      {role==='gm'?<select aria-label="Mochila de origem" disabled={busy} value={id} onChange={e=>select(e.target.value)}>
        {c.characters.map(h=><option key={h.id} value={h.id}>{h.name}{h.playerName?' · '+h.playerName:''}</option>)}
      </select>:<h2>{from?.name}</h2>}</div>
      <button disabled={busy} aria-label="Fechar entrega" onClick={close}><X size={18}/></button>
    </header>
    {from?<Manifest key={id} from={from} initial={request.from===id?request.entryId:undefined}
       busy={busy} setBusy={setBusy} close={close}/>:<p>A ficha mudou. Abra a mochila novamente.</p>}
  </dialog>;
}

function Manifest({from,initial,busy,setBusy,close}:{from:Character;initial?:string;busy:boolean;setBusy:(busy:boolean)=>void;close:()=>void}){
  const {campaign:c,role,sendParcel,resolveAssetUrl}=useCampaignFields('campaign','role','sendParcel','resolveAssetUrl');
  const others=c.characters.filter(h=>h.id!==from.id);
  const [target,choose]=useState(others.length===1?others[0].id:'');
  const to=others.find(h=>h.id===target);
  const [selected,set]=useState<Record<string,number>>(()=>initial?{[initial]:1}:{});
  const [gold,pay]=useState('');
  const [q,search]=useState('');
  const [review,confirm]=useState<Parcel>();
  const [error,fail]=useState('');
  const [done,finish]=useState(false);
  const [history,toggle]=useState(false);
  const log=(c.combatLog||[]).filter(e=>e.parcel && [e.parcel.from,e.parcel.to].includes(from.id)).reverse();
  const inventory=from.inventory.flatMap(entry=>{
    const item=c.compendium.items.find(i=>i.id===entry.itemId);
    if(!item)return [];
    const category=inventoryCategory(item);
    const n=selected[entry.id]||0;
    const charges=item.maxCharges?(n>0 && n<entry.quantity && item.rechargeType==='consumable'?item.maxCharges:entry.chargesRemaining??item.maxCharges):undefined;
    return [{entry,item,n,Icon:icons[category]||Package,charges,category}];
  });
  const visible=inventory.filter(({entry,item,category})=>searchText([item.name,entry.customNotes,category].join(' ')).includes(searchText(q)));
  const picked=inventory.filter(row=>row.n>0);
  const qty=picked.reduce((sum,row)=>sum+row.n,0);
  const weight=picked.reduce((sum,row)=>sum+row.n*(row.item.weight||0),0);
  const issues=Object.keys(selected).some(id=>selected[id] && !inventory.some(r=>r.entry.id===id && r.n<=r.entry.quantity));
  const insufficient=Number(gold)>0&&Number(gold)>from.gold||!Number.isSafeInteger(Number(gold))||Number(gold)<0;
  const down=role!=='gm' && from.hp<=0;
  const changed=!!review && (review.lines.some(l=>{
    const current=from.inventory.find(i=>i.id===l.entry.id);
    return !current || JSON.stringify(current)!==JSON.stringify(l.entry);
  })|| (review.gold>0 && from.gold!==review.balance));
  const invalid=!to||(!qty&&!Number(gold))||insufficient||issues||down||changed;
  const change=(id:string,value:number)=>{set(prev=>({...prev,[id]:value}));fail('');};
  const submit=async()=>{
    if(invalid||busy||!to)return;
    if(!review){confirm(makeParcel(c,from,to.id,Number(gold),selected));return;}
    setBusy(true);
    try{await sendParcel(review);finish(true);}
    catch(e){fail(e instanceof Error?e.message:'Confira a entrega na Crônica.');}
    finally{setBusy(false);}
  };
  if(done)return <section className="v-sent" role="status"><Check/><h2>Entrega concluída</h2>
    <p>{to?.name} recebeu a entrega. O comprovante fica na Crônica.</p>
    <button onClick={close}>Voltar à mesa</button></section>;
  return <>
    <div className="v-parcel-nav"><button disabled={busy} aria-pressed={history} onClick={()=>toggle(!history)}>
      {history?<><Package size={15}/> Voltar à entrega</>:<><History size={15}/> Histórico · {log.length}</>}</button>
      <span><Coins size={15}/> {from.gold} PO</span>
    </div>
    {history?<section className="v-parcel-ledger">
      {log.length===0&&<p>Nenhuma entrega recente na Crônica.</p>}
      {log.map(e=><article key={e.id}><strong>{e.actorName} → {e.targetName}</strong>
        <time>{new Date(e.timestamp).toLocaleString('pt-BR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</time>
        <p>{e.detail}</p></article>)}
    </section>:<>
    <main data-review={!!review}>
      {!review&&<section>
        <label className="v-parcel-search"><Search size={16}/><input aria-label="Buscar na mochila" value={q} onChange={e=>search(e.target.value)} placeholder="Buscar nome, tipo ou nota"/></label>
        <div className="v-goods">
          {visible.length===0&&<p>{q?'Nenhum item encontrado.':'Mochila vazia. Você ainda pode enviar ouro.'}</p>}
          {visible.map(({entry,item,n,Icon,charges,category})=><article key={entry.id} data-picked={n>0} data-entry={entry.id}>
            <button className="v-choose-good" aria-pressed={!!n} onClick={()=>change(entry.id,n?0:1)}>
              {item.imageUrl?<img src={resolveAssetUrl(item.imageUrl)} alt=""/>:<Icon size={19}/>}
              <span>{item.name}<small>{category} · {entry.quantity} na mochila{entry.equipped?' · Equipado':''}{charges!=null?' · '+(entry.chargesRemaining??item.maxCharges)+' cargas':''}</small>
              {entry.customNotes&&<small>{entry.customNotes}</small>}</span>
            </button>
            <button aria-label={'Retirar '+item.name} disabled={!n} onClick={()=>change(entry.id,n-1)}><Minus size={13}/></button>
            <input aria-label={'Enviar '+item.name} inputMode="numeric" value={n||''} placeholder="0"
              onChange={e=>{if(/^\d*$/.test(e.target.value))change(entry.id,Math.min(entry.quantity,Number(e.target.value)));}}/>
            <button aria-label={'Acrescentar '+item.name} disabled={n>=entry.quantity} onClick={()=>change(entry.id,n+1)}><Plus size={13}/></button>
          </article>)}
        </div>
      </section>}
      <aside>
        {review&&to&&<div className="v-waybill"><div><small>De</small><strong>{from.name}</strong></div><ArrowRight size={19}/>
          <div><small>Para</small><strong>{to.name}</strong><small>{to.playerName}</small></div></div>}
        {!review&&<label>Para quem?
          <select aria-label="Destinatário" value={to?.id||''} disabled={!!review} onChange={e=>{choose(e.target.value);fail('');}}>
            <option value="">Escolha um herói</option>
            {others.map(h=><option key={h.id} value={h.id}>{h.name}{h.playerName?' · '+h.playerName:''}</option>)}
          </select>
        </label>}
        {review ? (Number(gold)>0&&<div className="v-parcel-gold"><Coins size={16}/> {gold} PO</div>) : <div className="v-parcel-gold"><Coins size={16}/><input aria-label="Ouro a entregar" placeholder="0" inputMode="numeric" disabled={!!review} value={gold}
          onChange={e=>{if(/^\d*$/.test(e.target.value)){pay(e.target.value);fail('');}}}/> PO
          <button onClick={()=>pay(String(Math.max(0,Math.floor(from.gold))))}>Tudo</button>
        </div>}
        {Number(gold)>0&&!insufficient&&<small>Restam {from.gold-Number(gold)} PO com {from.name}.</small>}
        <h3>{review?'Confira a entrega':'Na entrega'} · {qty} {qty===1?'item':'itens'} · {Number(weight.toFixed(2)).toLocaleString('pt-BR')} kg</h3>
        {!qty&&!Number(gold)&&<p>Escolha itens ou informe a quantia em ouro.</p>}
        {picked.map(({entry,item,n,charges,category})=><div className="v-parcel-line" key={entry.id}>
          <strong>{n}× {item.name}</strong>
          {!review&&<button aria-label={'Remover lote de '+item.name} onClick={()=>change(entry.id,0)}><X size={14}/></button>}
          {charges!=null&&<small>{charges} de {item.maxCharges} cargas na primeira unidade</small>}
          {entry.customNotes&&<small>Nota · {entry.customNotes}</small>}
          {entry.equipped&&n===entry.quantity&&<em>{from.name} vai desequipar este item.</em>}
          {category==='Arma'&&to&&weaponAccess(to,item.id,c.compendium).untrained&&<em>{to.name} ataca com desvantagem por falta de proficiência.</em>}
        </div>)}
        {issues&&!review&&<button onClick={()=>set({})}>Limpar seleção desatualizada</button>}
        {review&&<p>A Crônica registra os itens e o ouro. As notas acompanham o item na mochila.</p>}
      </aside>
    </main>
    <footer>
      {review&&<button disabled={busy} onClick={()=>{confirm(undefined);fail('');}}>Editar</button>}
      <span role="status">{error||(down?'Com 0 PV, você não pode entregar itens.':changed||issues?'A mochila mudou. Confira a seleção.':insufficient?'Confira o saldo de ouro.':'')}</span>
      <button className="v-parcel-next" disabled={busy||invalid} onClick={submit}>{busy?'Entregando…':review?'Confirmar entrega':'Conferir'} <ArrowRight size={15}/></button>
    </footer></>}
  </>;
}
