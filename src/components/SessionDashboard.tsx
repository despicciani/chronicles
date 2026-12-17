import React,{useEffect,useState} from 'react';
import {CampaignTrends} from './CampaignTrends';
import {TrendingUp,ArrowLeft,ChartNoAxesColumn,ChevronDown,Dices,HeartPulse,RefreshCw,ScrollText,Shield,Swords,Target,Users,X} from 'lucide-react';
import type {RecordingReply,RecordingRequest} from '../shared/recording';
import type {SessionStats,StatLine} from '../shared/sessionStats';
import {copyStats,copyCampaignStats} from '../services/recordCopies';
import './sessionDashboard.css';

type Report={session:string;started:number;gap?:boolean};
type Props={local:boolean;reports:Report[];initial:string;request?:RecordingRequest;back:()=>void;close:()=>void};
const when=(n:number)=>new Date(n).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'medium'});
const fmt=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:1});
const signed=(n:number)=>(n>0?'+':'')+fmt(n);
const precision=(h:{hits:number;attacks:number})=>h.attacks?100*h.hits/h.attacks:null;
const average=(h:StatLine)=>h.uses?h.damage/h.uses:null;
const columns={
  damage:'Dano',uses:'Usos',attacks:'Ataques',hits:'Acertos',precision:'Precisão',crits:'Críticos',
  average:'PV / uso',healing:'Cura',received:'Sofrido',absorbed:'Absorvido',restored:'Cura recebida',
  passed:'Passou',failed:'Falhou',xp:'Δ XP',gold:'Δ Ouro'
};
type Key=keyof typeof columns;
const fields:Record<string,Key[]>={
  party:['damage','received','healing','attacks','hits','precision','crits','absorbed','restored','passed','failed','xp','gold'],
  skills:['damage','uses','average','attacks','hits','precision','crits','healing']
};
const value=(h:StatLine,k:Key)=>k==='precision'?precision(h):k==='average'?average(h):h[k];
function useStats(id:string,local:boolean,request:RecordingRequest|undefined,refresh:number,campaign=false){
  const [result,set]=useState<RecordingReply>({});
  useEffect(()=>{
    set({});
    if(!id)return;
    let live=true;
    const controller=new AbortController();
    const load=async()=>{
      if(!local&&!request)throw Error();
      const reply=campaign?(local?await copyCampaignStats(id,controller.signal):await request!({kind:'campaignStats'})):local?{stats:await copyStats(id),error:''}:await request!({kind:'stats',session:id});
      if(live)set(reply.stats?.events?reply:{error:reply.error||'Sessão indisponível.'});
    };
    load().catch(()=>{if(live)set({error:'Falha ao ler os registros. Tente atualizar.'});});
    return ()=>{live=false;controller.abort();};
  },[id,local,refresh,request,campaign]);
  return result;
}
function summary(s:SessionStats){
  return [s.total.damage,s.total.healing,s.total.attacks,s.total.crits,s.rolls];
}
function RollChart({stats:s}:{stats:SessionStats}){
  const max=Math.max(...s.faces,1),count=s.faces.reduce((n,v)=>n+v,0);
  return <div className="sd-dice">
    <h3>Faces do d20</h3>
    {count?<><p>{count} resultados naturais · média {fmt(s.faces.reduce((n,v,i)=>n+v*(i+1),0)/count)} · {s.faces[0]} uns · {s.faces[19]} vintes</p>
    <div className="sd-chart">{s.faces.map((n,i)=><div key={i} title={'Face '+(i+1)+' · '+n+' ocorrências'}>
      <span>{n||''}</span><i style={{height:n/max*120}}/><b>{i+1}</b>
    </div>)}</div></>:<p>Sem rolagens com d20 natural identificado neste registro.</p>}
    <p>Inclui apenas resultados públicos com a face natural registrada. Um crítico automático pode ocorrer sem um 20.</p>
  </div>;
}
function Ranking({s,base,mode}:{s:SessionStats;base?:SessionStats;mode:'party'|'skills'}){
  const [key,sort]=useState<Key>('damage'),[reverse,flip]=useState(false);
  const [owner,choose]=useState(''),[query,search]=useState('');
  const skills=mode==='skills',keys=fields[mode];
  const names=new Map(s.heroes.map(h=>[h.id,h.name]));
  const title=(h:StatLine)=>skills?names.get(h.owner||'')||'Outros / sem autor':h.level?'Nível '+h.level:'';
  const all=skills?s.skills:s.heroes;
  const rows=all.filter(h=>(!owner||(owner==='*'?!names.has(h.owner||''):h.owner===owner))&&
    (h.name+' '+title(h)).toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()))
    .sort((a,b)=>((value(b,key)??-Infinity)-(value(a,key)??-Infinity))*(reverse?-1:1)||a.name.localeCompare(b.name));
  const biggest=Math.max(1,...rows.map(h=>Math.abs(value(h,key)??0)));
  const ref=new Map((skills?base?.skills:base?.heroes)?.map(h=>[(h.owner||'')+'/'+h.id,h]));
  return <>
    <div className="sd-tools">
      <input type="search" placeholder={skills?'Buscar técnica ou autor':'Buscar personagem'} aria-label="Buscar" value={query} onChange={e=>search(e.target.value)}/>
      {skills&&<select aria-label="Filtrar por personagem" value={owner} onChange={e=>choose(e.target.value)}>
        <option value="">Todos os autores</option>
        {s.heroes.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
        <option value="*">Outros / sem autor</option>
      </select>}
      <span>{rows.length} de {all.length} · Ordenar por</span>
      <select aria-label="Ordenar por" value={key} onChange={e=>{sort(e.target.value as Key);flip(false);}}>
        {keys.map(k=><option key={k} value={k}>{columns[k]}</option>)}
      </select>
    </div>
    {!rows.length?<p className="sd-empty">{all.length?'Nenhum resultado para esses filtros.':skills?'Sem ataques resolvidos ou salvaguardas de área registradas.':'Nenhuma ficha de herói visível neste trecho.'}</p>:
    <div className="sd-grid"><table><thead><tr><th>{skills?'Técnica · autor':'Personagem'}</th>
      {[key,...keys.filter(k=>k!==key)].map(k=><th key={k} aria-sort={key!==k?'none':reverse?'ascending':'descending'}>
        <button onClick={()=>{flip(k===key&&!reverse);sort(k);}}>{columns[k]}{key===k&&<ChevronDown size={13} style={{transform:reverse?'rotate(180deg)':''}}/>}</button>
      </th>)}
    </tr></thead><tbody>
      {rows.map(h=>{
        const id=(h.owner||'')+'/'+h.id,other=ref.get(id),n=value(h,key),prev=other&&value(other,key);
        return <tr key={id}><th scope="row"><b>{h.name}</b><span>{title(h)}</span>
          <i style={{width:Math.abs(n??0)/biggest*100+'%'}}/></th>
          {[key,...keys.filter(k=>k!==key)].map(k=>{
            const a=value(h,k);
            return <td key={k}>{a===null?'—':k==='precision'?fmt(a)+'%':k==='gold'||k==='xp'?signed(a):fmt(a)}
              {k===key&&base&&<span>{prev==null||a==null?'—':signed(a-prev)+(k==='precision'?' pp':'')}</span>}
            </td>;
          })}
        </tr>;
      })}
    </tbody></table></div>}
    <p>{skills?'Cada duelo resolvido ou área com resultado conta um uso, mesmo com vários alvos. PV por uso inclui erros. Técnicas sem evento de combate ficam de fora.':
    'Dano e cura medem PV efetivos. Absorvido mede PV temporários gastos. Passou e Falhou contam salvaguardas. XP e ouro mostram o saldo entre a primeira e a última ficha.'}</p>
    {base&&<p>A coluna em destaque mostra a diferença para a referência. O traço indica falta de dados comparáveis. Somente códigos coincidentes são comparados.</p>}
  </>;
}

export function SessionDashboard({initial,reports,local,request,back,close}:Props){
  const [id,pick]=useState(initial),[compare,reference]=useState(''),[refresh,tick]=useState(0);
  const [campaign,scope]=useState(false);
  const [luckChart,showLuck]=useState(false);
  const [skillChart,showChart]=useState(false);
  const [mode,change]=useState<'party'|'skills'|'rolls'|'trend'>('party');
  const {stats:s,error,history=[]}=useStats(id,local,request,refresh,campaign);
  const {stats:base,error:warning}=useStats(compare,local,request,refresh);
  const active=reports.find(r=>r.session===id),ref=reports.find(r=>r.session===compare);
  const option=(r:Report)=><option key={r.session} value={r.session}>{when(r.started)}{r.gap?' · lacunas':''}</option>;
  const icons=[Swords,HeartPulse,Target,Shield,Dices];
  const totals=['Dano em PV','Cura em PV','Ataques','Críticos','Rolagens'];
  return <section className="record-book sd" role="dialog" aria-modal="true" aria-label="Estatísticas da sessão">
    <header><button data-record="back" onClick={back}><ArrowLeft size={15}/>Voltar</button>
      <div><small>{local?'Minha cópia · visão do jogador':'Arquivo da campanha · mestre'}</small><h2>Estatísticas da {campaign?'campanha':'sessão'}</h2></div>
      <button aria-label="Atualizar estatísticas" onClick={()=>tick(x=>x+1)}><RefreshCw size={16}/></button>
      <button aria-label="Fechar" onClick={close}><X size={18}/></button></header>
    <div className="sd-source">
      <button data-stats="campaign" aria-pressed={campaign} onClick={()=>{scope(!campaign);showChart(false);showLuck(false);reference('');change(campaign?'party':'trend');}}><TrendingUp size={16}/>{campaign?'Voltar à sessão':'Campanha inteira'}</button>
      {!campaign&&<label><ScrollText size={16}/>Sessão<select value={id} onChange={e=>{pick(e.target.value);if(e.target.value===compare)reference('');}}>{reports.map(option)}</select></label>}
      {!campaign&&reports.length>1&&<label>Comparar com<select value={compare} onChange={e=>reference(e.target.value)}>
        <option value="">Sem referência</option>{reports.filter(r=>r.session!==id).map(option)}</select></label>}
    </div>
    <div className="rec-page">
      {warning&&<p role="alert">{warning}</p>}
      {!s?<p role="status">{error||'Lendo o registro…'}</p>:<>
        <div className="sd-totals">{summary(s).map((n,i)=>{
          const Icon=icons[i];
          return <div key={i}><small><Icon size={15}/>{totals[i]}</small><b>{fmt(n)}</b>
            {base&&<span>{signed(n-summary(base)[i])} · ref. {fmt(summary(base)[i])}</span>}
          </div>;
        })}</div>
        <p className="sd-info">{campaign&&history.length+(history.length===1?' sessão':' sessões')+' · Registros parciais '+history.filter(p=>!p.complete).length+' · '} {s.elapsed<60000?Math.floor(s.elapsed/1000)+' s':Math.floor(s.elapsed/60000)+' min'} de registro · {s.events} eventos · {!campaign&&active?.gap?'Com lacunas':s.complete?'Encerrado':'Em andamento ou incompleto'}
          {compare&&(!base?warning?'':' · Lendo referência…':ref?.gap||!base.complete?' · Referência parcial':'')}</p>
        <nav>{campaign&&<button data-stats="trend" aria-pressed={mode==='trend'} onClick={()=>change('trend')}><TrendingUp size={16}/>Evolução</button>}{([['party','Personagens',Users],['skills','Habilidades',ChartNoAxesColumn],['rolls','Dados',Dices]] as const).map(([m,title,Icon])=>
          <button key={m} data-stats={m} aria-pressed={mode===m} onClick={()=>change(m)}><Icon size={16}/>{title}</button>)}</nav>
        {campaign&&mode==='skills'&&<div className="ct-view">
          <button aria-pressed={!skillChart} onClick={()=>showChart(false)}><ChartNoAxesColumn size={15}/>Ranking</button>
          <button data-stats="skill-trend" aria-pressed={skillChart} onClick={()=>showChart(true)}><TrendingUp size={15}/>Evolução das habilidades</button>
        </div>}
        {campaign&&mode==='rolls'&&<div className="ct-view">
          <button aria-pressed={!luckChart} onClick={()=>showLuck(false)}><Dices size={15}/>Distribuição geral</button>
          <button data-stats="luck" aria-pressed={luckChart} onClick={()=>showLuck(true)}><TrendingUp size={15}/>Sorte por personagem</button>
        </div>}
        {campaign&&mode==='rolls'&&luckChart?<CampaignTrends key={'luck'+id} history={history} heroes={s.heroes} dice/>:campaign&&mode==='skills'&&skillChart?<CampaignTrends key={'skills'+id} history={history} heroes={s.heroes} skills={s.skills}/>:mode==='trend'?<CampaignTrends key={id} history={history} heroes={s.heroes}/>:mode==='rolls'?<><RollChart stats={s}/>{base&&<><small>Referência</small><RollChart stats={base}/></>}</>:<Ranking key={mode+id} mode={mode} s={s} base={base}/>}
        <p className="sd-note">{local?'Apenas os dados visíveis desta cópia. PV ocultos ficam fora dos totais. ':''}
          {s.unattributed>0&&fmt(s.unattributed)+' de dano sem herói identificado, incluindo outras fontes. '}
          {s.heroes.some(h=>h.name.startsWith('Herói ·'))||s.skills.some(h=>h.name.startsWith('Técnica ·'))?'Nomes indisponíveis aparecem como códigos.':''}</p>
      </>}
    </div>
  </section>;
}
