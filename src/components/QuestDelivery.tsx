import {type CSSProperties,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUp,Check,Coins,Feather,RefreshCw,ScrollText,Sparkles,X} from 'lucide-react';
import type {QuestEntry} from '../shared/types';
import {questPreview} from '../shared/partyRewards';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {TokenPortrait} from './TokenPortrait';
import './quest-delivery.css';

const scene={'--quest-scene':'url(/vignettes/forge.svg)'} as CSSProperties;
type Plan=NonNullable<ReturnType<typeof questPreview>>;
type Receipt=NonNullable<QuestEntry['delivery']>;

function Amounts({xp,gold}:Pick<Receipt,'xp'|'gold'>){
  return <span className="quest-amounts">
    {xp>0&&<span><Sparkles/>+{xp.toLocaleString('pt-BR')} XP</span>}
    {gold>0&&<span><Coins/>+{gold.toLocaleString('pt-BR')} PO</span>}
  </span>;
}

export function QuestDelivery({initial,close,done}:{initial:Plan;close:()=>void;done:()=>void}){
  const {campaign,runGmCommand,triggerSound}=useCampaignFields('campaign','runGmCommand','triggerSound');
  const [plan,review]=useState(initial);
  const [error,warn]=useState('');
  const [busy,wait]=useState(false);
  const lock=useRef(false);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  const {quest,xp,gold,receivers,rows,unfinished}=plan;
  const current=questPreview(campaign,quest.id);
  const changed=current?.stamp!==plan.stamp;
  const paid=current?.quest.status==='completed'&&current.quest.rewardsDelivered;
  const reward=xp>0||gold>0;
  const pending=reward&&!receivers.length;
  async function confirm(){
    if(lock.current||changed||paid)return;
    lock.current=true;wait(true);warn('');
    try{
      await runGmCommand({kind:'quest-complete',questId:quest.id,preview:plan.stamp});
    }catch(e){
      warn(e instanceof Error?e.message:'Confira a conexão e a Crônica.');
      lock.current=false;wait(false);return;
    }
    done();
    if(!pending)triggerSound({action:'sfx',presetKey:gold?'coin':'levelup',name:quest.title});
  }
  return createPortal(<dialog className="quest-delivery" style={scene} ref={dialog} aria-labelledby="quest-delivery-title" data-sub-overlay="true" data-modal-overlay="true"
    onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <header><div><small><ScrollText/>Conclusão da missão</small><h2 id="quest-delivery-title">{quest.title}</h2></div>
      <button aria-label="Fechar conferência" onClick={close} disabled={busy}><X/></button></header>
    <section>
      {reward?<><div className="quest-budget"><span>Por herói vivo</span><Amounts xp={xp} gold={gold}/></div>
        <ol>{rows.map(h=>{
          const hero=campaign.characters.find(c=>c.id===h.id);
          return <li key={h.id} data-eligible={h.eligible}>
            <TokenPortrait name={h.name} sizePx={36} frameStyle={hero?.tokenFrameStyle} imageUrl={hero?.portraitUrl} playerColor={hero?.playerColor||hero?.tokenColor||'#d4ad5c'}/>
            <span>{h.name}<small>{!h.eligible?'Morto · sem recompensa':h.down?'Sem PV · recebe normalmente':'Recebe a recompensa'}</small></span>
            {h.eligible&&(h.level>h.before?<b><ArrowUp/>Nv. {h.before} → {h.level}</b>:<Check/>)}
          </li>;
        })}</ol>
        {pending?<p>Nenhum herói vivo. A recompensa ficará pendente até o mestre fazer a entrega.</p>:
          <div className="quest-budget"><span>Total para {receivers.length} {receivers.length===1?'herói':'heróis'}</span>
            <Amounts xp={xp*receivers.length} gold={gold*receivers.length}/></div>}
      </>:<p>{quest.rewardsDelivered?'A missão já foi encerrada antes. Concluir novamente não repete a entrega.':'Esta missão não oferece XP nem ouro.'}</p>}
      {!!unfinished.length&&<details><summary>{unfinished.length} {unfinished.length===1?'objetivo será concluído':'objetivos serão concluídos'}</summary>
        {unfinished.map(o=><p key={o.id}>{o.text}</p>)}</details>}
      {!busy&&(changed||error)&&<p role="alert">{!current?'Esta missão foi removida.':paid?'A missão já foi concluída.':changed?'Os dados mudaram. Confira a nova prévia antes de confirmar.':error}</p>}
    </section>
    <footer><button disabled={busy} onClick={close}>Cancelar</button>
      {current&&changed&&!paid&&!busy?<button className="quest-review" onClick={()=>{review(current);warn('')}}><RefreshCw/>Atualizar prévia</button>:
        <button className="quest-commit" disabled={changed||busy||paid} onClick={confirm}><Feather/>
          {busy?'Confirmando…':pending?'Deixar pendente':reward?'Entregar recompensa':'Concluir missão'}</button>}
    </footer>
  </dialog>,document.body);
}

export function QuestReceipt({delivery}:{delivery:Receipt}){
  return <details className="quest-receipt">
    <summary>Comprovante · {new Date(delivery.at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</summary>
    <Amounts xp={delivery.xp} gold={delivery.gold}/>
    <p>{delivery.recipients.map(h=>h.name+(h.level>h.before?' ↑ Nv. '+h.level:'')).join(' · ')}</p>
  </details>;
}

type Notice={id:string;title:string;gold:number;xp:number};
export function QuestAward({paused}:{paused:boolean}){
  const {role,myCharacter,campaign,serverUrl}=useCampaignFields('role','myCharacter','campaign','serverUrl');
  if(role!=='player'||!myCharacter)return null;
  return <Inbox key={JSON.stringify([serverUrl,campaign.id,myCharacter.id])} hero={myCharacter.id} quests={campaign.questLog} paused={paused}/>;
}
function Inbox({hero,quests,paused}:{hero:string;quests?:QuestEntry[];paused:boolean}){
  const seen=useRef<Set<string>>();
  const [queue,push]=useState<Notice[]>([]);
  useEffect(()=>{
    const fresh:Notice[]=[];
    const known=seen.current??new Set<string>();
    for(const {delivery:d,title} of quests||[]){
      if(!d||known.has(d.id))continue;
      known.add(d.id);
      if(seen.current&&d.recipients.some(r=>r.id===hero))fresh.push({id:d.id,title,xp:d.xp,gold:d.gold});
    }
    seen.current=known;
    if(fresh.length)push(prev=>[...prev,...fresh]);
  },[quests,hero]);
  const first=queue[0];
  useEffect(()=>{
    if(paused||!first)return;
    const timer=setTimeout(()=>push(q=>q.slice(1)),5600);
    return ()=>clearTimeout(timer);
  },[paused,first]);
  if(!first||paused)return null;
  return <aside className="quest-award" style={scene} key={first.id} role="status">
    <small>Recompensa recebida</small><strong>{first.title}</strong>
    <Amounts xp={first.xp} gold={first.gold}/>
  </aside>;
}
