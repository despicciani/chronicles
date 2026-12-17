import React,{useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import type {HistoryPoint} from '../shared/recording';
import type {StatLine} from '../shared/sessionStats';

const metrics={
  damage:'Dano causado',received:'Dano sofrido',healing:'Cura realizada',accuracy:'Precisão',
  attacks:'Ataques',crits:'Críticos',absorbed:'PV absorvidos',passed:'Salvaguardas bem-sucedidas',
  level:'Nível',xp:'Saldo de XP',gold:'Saldo de ouro'
};
const skillMetrics={damage:'Dano total',average:'Dano médio por uso',uses:'Usos'};
const luck={d20Mean:'Média do d20',twenties:'Face 20',ones:'Face 1',d20Count:'D20 válidos'};
type Metric=keyof typeof metrics|keyof typeof skillMetrics|keyof typeof luck;
const titles={...skillMetrics,...metrics,...luck};
const number=(v:number|null,k:Metric)=>v===null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:1})+(k==='accuracy'?'%':'');
function read(h:StatLine|undefined,k:Metric){
  if(!h)return null;
  if(k==='d20Mean')return h.d20Count?h.d20Sum/h.d20Count:null;
  if((k==='twenties'||k==='ones')&&!h.d20Count)return null;
  if(k==='accuracy')return h.attacks?100*h.hits/h.attacks:null;
  if(k==='average')return h.uses?h.damage/h.uses:null;
  return h[k]??null;
}

const palette=['#f2bf73','#77cafa','#ed8796','#7fd9af','#c4a0ff','#ff9966','#a5d567','#f599d9'];
function color(i:number){
  return palette[i]??'hsl('+((i*137.508)%360)+' 68% 72%)';
}
type Series={id:string;name:string;ink:string;entries:(StatLine|undefined)[]};

function Trend({metric,title,series,active,select}:{metric:Metric;title:string;series:Series[];active:number;select:(i:number)=>void}){
  const lines=series.map(s=>({...s,values:s.entries.map(h=>read(h,metric))}));
  const count=lines[0].values.length;
  const points=Array.from({length:count},()=>new Map<number,string[]>());
  let min=Infinity,max=-Infinity;
  for(const line of lines)line.values.forEach((v,i)=>{
    if(v===null)return;
    min=Math.min(min,v);max=Math.max(max,v);
    const colors=points[i].get(v)??[];
    colors.push(line.ink);points[i].set(v,colors);
  });
  const low=Math.min(0,min),high=metric==='d20Mean'?20:metric==='accuracy'?100:Math.max(1,max);
  const x=(i:number)=>count===1?170:12+316*i/(count-1);
  const y=(v:number)=>12+88*(high-v)/(high-low);
  return <figure className="ct-plot">
    <figcaption>{title}{lines.length===1&&<b>{number(lines[0].values[active],metric)}</b>}</figcaption>
    <svg viewBox="0 0 340 113" role="img" aria-label={title+' por sessão'} onPointerMove={e=>{
      const r=e.currentTarget.getBoundingClientRect();
      select(Math.min(count-1,Math.max(0,Math.round(((e.clientX-r.left)/r.width*340-12)/316*(count-1)))));
    }}>
      {[12,56,100].map(p=><path key={p} d={'M12 '+p+'h316'} stroke="#ffffff14"/>)}
      {metric==='d20Mean'&&<path d={'M12 '+y(10.5)+'h316'} stroke="#dfc697" strokeOpacity=".7" strokeDasharray="5 4"><title>Média teórica · 10,5</title></path>}
      <path d={'M12 '+y(0)+'h316'} stroke="#a28a65" strokeOpacity=".55"/>
      <path d={'M'+x(active)+' 4v104'} stroke="#dbbb80" strokeDasharray="3 4"/>
      {lines.map(({id,name,ink,values})=><path key={id} className="ct-series" d={values.map((v,i)=>v===null?'':(values[i-1]==null?'M':'L')+x(i)+' '+y(v)).join(' ')}
        fill="none" stroke={ink} strokeWidth="2" strokeLinejoin="round"><title>{name}</title></path>)}
      {points.map((group,i)=>[...group].map(([v,inks])=>{
        const size=active===i?5:count>50?1.4:3;
        return <g key={i+'/'+v} transform={'translate('+x(i)+' '+y(v)+')'}>
          <circle r={size} fill={active===i?'#fff1c5':'#201d20'}/>
          {inks.map((ink,j)=><circle key={ink} r={size} fill="none" stroke={ink} strokeWidth={active===i?3:2}
            pathLength={inks.length} strokeDasharray={inks.length>1?'1 '+(inks.length-1):undefined} strokeDashoffset={-j}/>)}
        </g>;
      }))}
    </svg>
    <div><span>S1</span><span>{Number.isFinite(min)?'Mín. '+number(min,metric)+' · Máx. '+number(max,metric):'Sem dados'}</span><span>S{count}</span></div>
    {lines.length>1&&<ul className="ct-values">{lines.map(l=><li key={l.id} style={{color:l.ink}}>
      <span>{l.name}</span><b>{number(l.values[active],metric)}</b>
    </li>)}</ul>}
  </figure>;
}

function skillKey(h:StatLine){return (h.owner||'-')+'/'+h.id;}

export function CampaignTrends({history,heroes,skills,dice=false}:{dice?:boolean;history:HistoryPoint[];heroes:StatLine[];skills?:StatLine[]}){
  const list=skills??heroes;
  const key=skills?skillKey:(h:StatLine)=>h.id;
  const [ids,pick]=useState(()=>list.slice(0,1).map(key)),[index,select]=useState(history.length-1);
  const [metric,set]=useState<keyof typeof metrics>('damage');
  const [query,search]=useState(''),[author,choose]=useState('');
  if(!list.length||!history.length)return <p>{skills?'Nenhuma habilidade de combate registrada.':'Nenhum personagem registrado nesta campanha.'}</p>;
  if(skills&&history.some(p=>!p.skills))return <p>Atualize o Chronicles do mestre para consultar as habilidades por sessão.</p>;
  if(dice&&!heroes.some(h=>h.d20Count))return <p>Sem d20 públicos vinculados a personagens nesta campanha. Registros antigos podem ter apenas a distribuição geral.</p>;
  const active=Math.min(index,history.length-1);
  const selected=new Set(ids.filter(id=>list.some(h=>key(h)===id)));
  if(!selected.size)selected.add(key(list[0]));
  const names=new Map(heroes.map(h=>[h.id,h.name]));
  const labels=list.map(h=>skills?h.name+' · '+(names.get(h.owner||'')||'Outros'):h.name);
  const duplicates=new Set(labels.filter((label,i)=>labels.indexOf(label)!==i));
  const roster=list.map((h,i)=>({id:key(h),line:h,name:labels[i]+(duplicates.has(labels[i])?' · '+h.id.slice(0,4):''),ink:color(i)}));
  const filtered=roster.filter(h=>(!author||h.line.owner===author)&&h.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const checkedAll=filtered.every(h=>selected.has(h.id));
  const series=roster.filter(h=>selected.has(h.id)).map(h=>({...h,entries:history.map(p=>{
    if(!skills)return p.heroes.find(e=>e.id===h.id);
    const entry=p.skills?.find(e=>skillKey(e)===h.id);
    if(entry)return entry;
    // Only a complete session with a visible owner can establish a zero.
    if(p.complete&&p.heroes.some(e=>e.id===h.line.owner))return {...h.line,damage:0,uses:0};
    return undefined;
  })}));
  const entries=series[0].entries;
  const panels:Metric[]=dice?['d20Mean','twenties','ones','d20Count']:skills?['damage','average','uses']:[...new Set([metric,'damage','received','healing','accuracy'] as Metric[])].slice(0,4);
  return <>
    {skills&&<div className="sd-tools">
      <input type="search" aria-label="Buscar habilidade" placeholder="Buscar habilidade ou autor" value={query} onChange={e=>search(e.target.value)}/>
      <select aria-label="Autor da habilidade" value={author} onChange={e=>choose(e.target.value)}>
        <option value="">Todos os autores</option>
        {heroes.filter(h=>skills.some(s=>s.owner===h.id)).map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
      </select>
      <span>{series.length} de {list.length} em comparação</span>
      {series.length>1&&<button onClick={()=>pick([series[0].id])}>Só a primeira</button>}
    </div>}
    <div className={'ct-roster'+(skills?' ct-techniques':'')} role="group" aria-label={skills?'Comparar habilidades':'Comparar personagens'}>
      {filtered.map(h=>{
        const checked=selected.has(h.id);
        return <label key={h.id} style={{color:h.ink}}>
          <input type="checkbox" checked={checked} disabled={checked&&series.length===1} style={{accentColor:h.ink}}
            onChange={()=>pick(checked?[...selected].filter(id=>id!==h.id):[...selected,h.id])}/>{h.name}
        </label>;
      })}
      {!filtered.length&&<span>Nenhuma habilidade encontrada.</span>}
      {filtered.length>1&&(!skills||!checkedAll)&&<button onClick={()=>pick(checkedAll?[series[0].id]:[...new Set([...selected,...filtered.map(h=>h.id)])])}>
        {skills?'Marcar todas':checkedAll?'Só o primeiro':'Todos'}
      </button>}
    </div>
    {!skills&&!dice&&<div className="sd-tools">
      <select aria-label="Indicador principal" value={metric} onChange={e=>set(e.target.value as keyof typeof metrics)}>
        {(Object.keys(metrics) as (keyof typeof metrics)[]).map(k=><option key={k} value={k}>{metrics[k]}</option>)}
      </select>
      <span>{series.length===1?entries.filter(Boolean).length+' de '+history.length+' sessões':series.length+' personagens selecionados'}</span>
    </div>}
    <div className="ct-time">
      <button aria-label="Sessão anterior" disabled={!active} onClick={()=>select(active-1)}><ChevronLeft size={15}/></button>
      <select aria-label="Sessão em destaque" value={active} onChange={e=>select(Number(e.target.value))}>
        {history.map((p,i)=><option key={p.session} value={i}>S{i+1} · {new Date(p.started).toLocaleString('pt-BR')}{p.complete?'':' · parcial'}</option>)}
      </select>
      <button aria-label="Próxima sessão" disabled={active===history.length-1} onClick={()=>select(active+1)}><ChevronRight size={15}/></button>
      {!dice&&!skills&&series.length===1&&<span>{entries[active]?'Nível '+(entries[active]?.level??'—')+' · Acertos '+entries[active]?.hits+'/'+entries[active]?.attacks:'Sem ficha nesta sessão'}</span>}
    </div>
    <div className="ct-plots">{panels.map(k=><Trend key={k} metric={k} title={skills&&k==='damage'?skillMetrics.damage:titles[k]} series={series} active={active} select={select}/>)}
      {skills&&<section className="ct-summary">
        <h3>Acumulado da campanha</h3>
        <table><thead><tr><th>Habilidade · autor</th><th>Dano</th><th>Média</th><th>Usos</th></tr></thead>
          <tbody>{series.map(s=><tr key={s.id}><th scope="row" style={{color:s.ink}}>{s.name}</th>
            {panels.map(k=><td key={k}>{number(read(s.line,k),k)}</td>)}</tr>)}</tbody>
        </table>
      </section>}
    </div>
    {dice&&<section className="ct-summary">
      <h3>Sorte na campanha</h3>
      <table><thead><tr><th>Personagem</th><th>Média</th><th>20 natural</th><th>1 natural</th><th>D20 válidos</th></tr></thead>
        <tbody>{series.map(s=><tr key={s.id}><th scope="row" style={{color:s.ink}}>{s.name}</th>
          {panels.map(k=><td key={k}>{number(read(s.line,k),k)}
            {(k==='twenties'||k==='ones')&&s.line.d20Count>0&&<span className="ct-rate"> · {number(100*s.line[k]/s.line.d20Count,'accuracy')}</span>}
          </td>)}</tr>)}</tbody>
      </table>
      <p>A linha tracejada marca 10,5, a média esperada de um d20 sem vantagem. Cada dado válido tem o mesmo peso no acumulado. Dados descartados e bônus ficam de fora.</p>
      <p>Somente rolagens públicas com personagem identificado. Sem d20 válido, a média e os extremos ficam em branco.</p>
    </section>}
    {dice?null:skills?<p>A média divide o dano em PV pelos usos, incluindo erros. Uma área conta uma vez, mesmo com vários alvos. Sem uso, a média fica em branco. Lacunas indicam dados ausentes ou parciais.</p>:<p>Marque os personagens para comparar. Passe o mouse nos gráficos ou use as setas para consultar a mesma sessão em todos. Lacunas indicam dados ausentes. A precisão depende de pelo menos um ataque.</p>}
  </>;
}


