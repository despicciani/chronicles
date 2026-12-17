import './recording.css';
import React,{useEffect,useState} from 'react';
import {SessionDashboard} from './SessionDashboard';
import {ChartNoAxesColumn,Archive,Check,Copy,Database,Download,Feather,Lock,RefreshCw,Trash2,X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import type {RecordingCommand,RecordingReport} from '../shared/recording';
import {downloadCopy,listCopies,removeCopy,type CopyInfo} from '../services/recordCopies';


const size=(n:number)=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB';
const date=(n:number)=>new Date(n).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'medium'});
export function RecordingPanel({lobby=false}:{lobby?:boolean}){
  const [stats,inspect]=useState('');
  const [copies,setCopies]=useState<CopyInfo[]>([]);
  const [local,setLocal]=useState(lobby);
  const reload=()=>listCopies().then(setCopies).catch(()=>setMessage('Não foi possível ler as cópias locais.'));
  const {role,recordingStatus:s,recordingRequest:request,isConnected}=useCampaignFields('role','recordingStatus','recordingRequest','isConnected');
  const gm=role==='gm';
  const [open,setOpen]=useState(false);
  const [archive,setArchive]=useState(false);
  const [chat,setChat]=useState(false),[scenes,setScenes]=useState(false);
  const [reports,setReports]=useState<RecordingReport[]>([]);
  const [confirm,setConfirm]=useState('');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[path,setPath]=useState('');
  const [copied,setCopied]=useState(false);
  const incoming=s&&!s.accepted&&s.phase==='waiting';
  const label=s?.phase==='error'?'Falha na gravação':s?.phase==='recording'?'Gravando':s?'Aguardando grupo':'Desligado';
  const show=()=>{inspect('');setLocal(lobby);setOpen(true);setArchive(false);setMessage('');setConfirm('');};
  useEffect(()=>{
    void reload();
    window.addEventListener('chronicles:copies',reload);
    window.addEventListener('chronicles:records',show);
    return ()=>{window.removeEventListener('chronicles:copies',reload);window.removeEventListener('chronicles:records',show);};
  },[]);
  useEffect(()=>{if(incoming&&!lobby)show();},[s?.id,incoming]);
  useEffect(()=>{if(!open)return;
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();if(stats)inspect('');else setOpen(false);}};
    window.addEventListener('keydown',escape,true);
    return ()=>window.removeEventListener('keydown',escape,true);
  },[open,stats]);
  const run=async(cmd:RecordingCommand)=>{
    if(!request||busy)return;
    setBusy(true);setMessage('');setPath('');setCopied(false);setConfirm('');
    try{
      const result=await request(cmd);
      if(result.error){setMessage(result.error);return;}
      if(result.reports)setReports(result.reports);
      if(result.path){setPath(result.path);setMessage('Arquivo JSONL criado com '+result.exported+' eventos.');}
      if(cmd.kind==='delete'){setReports(old=>old.filter(r=>r.session!==cmd.session));setMessage('Sessão excluída do banco local.');}
      if(cmd.kind==='stop')setMessage('Registro encerrado. O que já foi gravado continua no computador do mestre.');
      if(cmd.kind==='accept')setOpen(false);
    }finally{setBusy(false);}
  };
  const options=s?.options??{scenes,chat};
  return <>
    {lobby&&!open&&copies.length>0&&<button className="rec-seal" onClick={show}><Archive size={14}/> Minhas cópias</button>}
    {!lobby&&s&&!open&&<button className="rec-seal" data-phase={s.phase} onClick={show} title="Registro e análise da sessão">
      <Database size={13}/>{incoming?'Decidir participação':label} · {s.phase==='waiting'?s.ready+'/'+s.participants:s.events}
    </button>}
    {open&&<div className="rec-shade" data-modal-overlay="true" onMouseDown={e=>{if(e.currentTarget===e.target)setOpen(false);}}>
      {stats?<SessionDashboard local={local} reports={local?copies:reports} initial={stats} request={request} back={()=>inspect('')} close={()=>setOpen(false)}/>:<section role="dialog" aria-modal="true" aria-label="Registro e análise" className="record-book">
        <header><Feather size={26}/><div><small>Crônicas da mesa</small><h2>Registro e análise</h2></div>
          <button aria-label="Fechar" onClick={()=>setOpen(false)}><X size={18}/></button></header>
        {!lobby&&<nav>
          <button aria-pressed={!archive&&!local} onClick={show}><Database size={15}/> Sessão</button>
          <button aria-pressed={local} onClick={()=>{setLocal(true);setConfirm('');setMessage('');void reload();}}><Copy size={14}/> Minhas cópias</button>
          {gm&&<button aria-pressed={archive&&!local} disabled={busy} onClick={()=>{setLocal(false);setArchive(true);void run({kind:'list'});}}><Archive size={15}/> Arquivo da campanha</button>}
        </nav>}
        <div className="rec-page">
          {local?<><h3>Registros recebidos neste computador</h3>
            <p>As cópias ficam neste perfil mesmo depois de sair da sala. Exporte em JSONL para guardar em outro lugar. A exclusão aqui não altera o arquivo do mestre.</p>
            {!copies.length&&<p>Ao participar de um registro como jogador, você recebe uma cópia aqui.</p>}
            {copies.map(c=><article key={c.session}><b>{date(c.started)}</b> · {size(c.bytes)} · {c.events} eventos
              <p>{c.gap?'Há lacunas na sequência':c.complete?'Encerrada':s?.copyId===c.session?'Recebendo':'Interrompida'}</p>
              <footer>{confirm===c.session?<><button onClick={()=>setConfirm('')}>Cancelar</button>
                <button onClick={()=>removeCopy(c.session).then(reload).catch(()=>setMessage('Falha ao excluir.'))}>Confirmar exclusão local</button></>:<>
                <button className="primary" data-record="stats" onClick={()=>inspect(c.session)}><ChartNoAxesColumn size={15}/> Estatísticas</button>
                <button disabled={s?.copyId===c.session} onClick={()=>setConfirm(c.session)}>Excluir</button>
                <button data-record="download" onClick={()=>downloadCopy(c.session).catch(()=>setMessage('Falha ao exportar.'))}><Download size={14}/> Baixar JSONL</button></>}</footer>
            </article>)}</>:!archive||!gm?<><div className="rec-ledger">
            <div><small>Estado</small><b>{label}</b></div>
            <div><small>Aceites</small><b>{s?s.ready+' / '+s.participants:'—'}</b></div>
            <div><small>Eventos no mestre</small><b>{s?.events??0}</b></div>
          </div>
          <h3>{incoming?'Participar da coleta para análise e treino de IA?':'Dados para análise e treino futuro de IA'}</h3>
          <p>O mestre guarda o arquivo completo no computador dele. Inclui fichas em jogo, inventário, combate, dados públicos, mapas, posições, visibilidade, missões, cenas e decisões. O painel guarda nomes de heróis e técnicas separadamente. O JSONL usa códigos.</p>
          <p>Somente o arquivo do mestre inclui o mapa completo e os valores ocultos. Textos opcionais podem identificar pessoas.</p>
          <p><strong>Cada jogador recebe uma cópia local.</strong> Inclui sua visão do mapa, fichas dos heróis participantes visíveis, eventos públicos e os textos autorizados. Quem entrar depois recebe dados a partir do aceite. Ao reconectar, aceite de novo para iniciar outro trecho.</p>
          <div className="rec-options">
            <label><input type="checkbox" disabled={!!s||busy} checked={options.scenes} onChange={e=>setScenes(e.target.checked)}/> Textos e opções das novas cenas públicas</label>
            <label><input type="checkbox" disabled={!!s||busy} checked={options.chat} onChange={e=>setChat(e.target.checked)}/> Texto das novas mensagens do chat público</label>
          </div>
          <p className="rec-safe"><Lock size={14}/> Sem cadernos, notas do mestre, sussurros, rolagens secretas, imagens ou áudio.</p>
          <p>{s?.phase==='error'?'A gravação parou. Confira o espaço livre e encerre este registro. A partida pode continuar.':
            'Só grava com o aceite de todos. Novas entradas pausam a coleta. Qualquer participante pode parar para todos sem sair da mesa. Cada pessoa administra sua cópia. Parar preserva os dados já gravados.'}</p>
          <footer>
            {s&&<button data-record="stop" disabled={busy} onClick={()=>run({kind:'stop',id:s.id})}>{incoming?'Recusar':'Encerrar registro'}</button>}
            {incoming&&<button className="primary" data-record="accept" disabled={busy} onClick={()=>run({kind:'accept',id:s.id})}><Check size={15}/> Aceitar e participar</button>}
            {!s&&<button className="primary" data-record="start" disabled={busy||!isConnected} onClick={()=>run({kind:gm?'start':'propose',options})}>Aceitar e solicitar ao grupo</button>}
          </footer></>:<>
            <div className="rec-line"><h3>{reports.length} {reports.length===1?'sessão':'sessões'} · {reports.reduce((n,r)=>n+r.events,0)} eventos</h3>
              <button aria-label="Atualizar" disabled={busy} onClick={()=>run({kind:'list'})}><RefreshCw size={14}/></button>
              <button disabled={busy||!!s||!reports.length} onClick={()=>run({kind:'export'})}><Download size={14}/> Exportar tudo</button>
            </div>
            <p>{s?'Encerre o registro para exportar ou excluir.':'SQLite local · Exportação JSONL por ordem de registro. As cópias exportadas são independentes do banco.'}</p>
            {!reports.length&&!busy&&<p>Quando o grupo aceitar, a primeira sessão aparecerá aqui.</p>}
            {reports.map(r=><article key={r.session}>
              <b>{date(r.started)}</b> · {Math.floor((r.last-r.started)/60000)} min · {size(r.bytes)} · {r.complete?'Encerrada':r.session===s?.id?'Em andamento':'Incompleta'}
              <p>{r.events} eventos · {r.counts.roll||0} rolagens · {r.counts['duel.close']||0} duelos fechados · {r.counts.battle||0} relatórios de combate</p>
              {confirm===r.session?<footer>Apagar esta sessão do banco?
                <button onClick={()=>setConfirm('')}>Cancelar</button>
                <button disabled={busy||!!s} onClick={()=>run({kind:'delete',session:r.session})}>Confirmar exclusão</button>
              </footer>:<footer>
                <button className="primary" data-record="stats" onClick={()=>inspect(r.session)}><ChartNoAxesColumn size={15}/> Estatísticas</button>
                <button disabled={busy||!!s} onClick={()=>setConfirm(r.session)}><Trash2 size={14}/> Excluir</button>
                <button disabled={busy||!!s} onClick={()=>run({kind:'export',session:r.session})}><Download size={14}/> Exportar JSONL</button>
              </footer>}
            </article>)}
          </>}
        </div>
        {(busy||message)&&<div role="status" className="rec-message">{busy?'Aguarde…':message}
          {path&&<><code>{path}</code><button onClick={async()=>{try{await navigator.clipboard.writeText(path);setCopied(true);}catch{setMessage('Selecione o caminho para copiar.');}}}><Copy size={14}/>{copied?'Copiado':'Copiar caminho'}</button></>}
        </div>}
      </section>}
    </div>}
  </>;
}
