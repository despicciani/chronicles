import {useState} from 'react';
import {Check, Dices, History, LockKeyhole, Search, Users, X} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import {searchText} from '../../utils/searchText';
import {TokenPortrait} from '../TokenPortrait';
import type {TacticalMap} from '../../shared/types';

type Preset={test:string;dc:number;group:boolean;hide:boolean};
type Scope='map'|'custom'|'all'|'online';

export function QuickTest({map,open,close,selection}:{map:TacticalMap;open:boolean;close:()=>void;selection:string[]}) {
  const {campaign,connectedPlayers,requestSkillCheck,activeSkillCheck}=useCampaignFields('campaign','connectedPlayers','requestSkillCheck','activeSkillCheck');
  const key='vigilia-checks-'+campaign.id;
  const [recent,setRecent]=useState<Preset[]>(()=>{
    try {
      const items=JSON.parse(localStorage.getItem(key)||'[]');
      return Array.isArray(items)?items.filter(p=>p&&typeof p.test==='string'&&Number.isInteger(p.dc)):[];
    } catch {return [];}
  });
  const [scope,setScope]=useState<Scope>('map');
  const [picked,setPicked]=useState<string[]>([]);
  const [query,setQuery]=useState('');
  const [test,setTest]=useState(campaign.compendium.skills[0]?.id||'');
  const [dc,setDc]=useState('14');
  const [group,setGroup]=useState(false);
  const [hide,setHide]=useState(false);
  if (!open) return null;
  const {skills,attributes}=campaign.compendium;
  const groups=[
    {name:'Perícias',items:skills.filter(s=>!s.isSavingThrow)},
    {name:'Salvaguardas',items:skills.filter(s=>s.isSavingThrow)},
    {name:'Atributos',items:attributes}
  ];
  const all=[...skills,...attributes];
  const term=searchText(query);
  const visible=groups.map(g=>({...g,items:g.items.filter(s=>searchText(s.name).includes(term))}));
  const choices=visible.flatMap(g=>g.items);
  const chosen=choices.find(s=>s.id===test)||choices[0];
  const online=new Set(campaign.characters.filter(h=>connectedPlayers.some(p=>p.role==='player'&&(p.characterId===h.id||!!h.ownerPlayerId&&p.playerId===h.ownerPlayerId))).map(h=>h.id));
  const here=new Set(map.tokens.filter(t=>t.type==='character').map(t=>t.referenceId));
  const recipients=campaign.characters.filter(h=>scope==='all'||(scope==='custom'?picked.includes(h.id):scope==='online'?online.has(h.id):here.has(h.id)));
  const ids=recipients.map(h=>h.id);
  const modes={map:'Mapa',online:'Online',all:'Todos',custom:'Escolher'};
  const difficulty=Number(dc);
  const reason=activeSkillCheck?'Encerre o teste atual':!chosen?'Escolha o teste':!ids.length?(scope==='map'?'Nenhum herói neste mapa':scope==='online'?'Nenhum jogador online':'Escolha ao menos um herói'):
    !Number.isInteger(difficulty)||difficulty<1||difficulty>40?'Use uma CD de 1 a 40':'';
  function submit(){
    if(reason||!chosen)return;
    const preset={test:chosen.id,dc:difficulty,group,hide};
    const next=[preset,...recent.filter(p=>p.test!==chosen.id||p.dc!==difficulty||p.group!==group||p.hide!==hide)].slice(0,4);
    setRecent(next);
    try {localStorage.setItem(key,JSON.stringify(next));} catch { /* Session-only history */ }
    requestSkillCheck(chosen.id,chosen.name,difficulty,{targetCharacterIds:ids,targetScopeLabel:modes[scope]+' ('+ids.length+')',hideDc:hide,isGroupCheck:group});
    setTest(chosen.id);setQuery('');close();
  }
  return <section className="v-test" aria-label="Pedir teste">
    <header><Dices/>Pedir teste<button aria-label="Fechar" onClick={close}><X/></button></header>
    {recent.length>0&&<div className="v-recent"><History/>{recent.map((p,i)=>{
      const found=all.find(s=>s.id===p.test);
      return found&&<button key={i} title="Preencher sem enviar" onClick={()=>{setQuery('');setTest(p.test);setDc(String(p.dc));setHide(p.hide);setGroup(p.group);}}>
        {found.name} · {p.dc}{p.hide&&<LockKeyhole/>}{p.group&&<Users/>}
      </button>;
    })}</div>}
    <div className="v-line">
      <label><Search/><input aria-label="Buscar teste" placeholder="Buscar teste" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <select aria-label="Teste" value={chosen?.id||''} onChange={e=>setTest(e.target.value)}>
        {!chosen&&<option value="">Sem resultado</option>}
        {visible.map(g=>g.items.length>0&&<optgroup key={g.name} label={g.name}>{g.items.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}
      </select>
    </div>
    <div className="v-line">CD <input aria-label="Classe de dificuldade" type="number" min={1} max={40} value={dc} onChange={e=>setDc(e.target.value)}/>
      {[10,12,15,18,20].map(n=><button key={n} aria-pressed={difficulty===n} onClick={()=>setDc(String(n))}>{n}</button>)}
    </div>
    <div className="v-line">
      <button aria-pressed={hide} onClick={()=>setHide(!hide)}><LockKeyhole/>CD oculta</button>
      <button aria-pressed={group} onClick={()=>setGroup(!group)}><Users/>Em grupo</button>
    </div>
    <div className="v-line">{(Object.keys(modes) as Scope[]).map(m=><button key={m} aria-pressed={scope===m} onClick={()=>setScope(m)}>{modes[m]}</button>)}</div>
    {selection.length>0&&<button onClick={()=>{setPicked(selection);setScope('custom');}}>Usar seleção do mapa ({selection.length})</button>}
    <div className="v-recipients">{(scope==='custom'?campaign.characters:recipients).map(h=><button key={h.id} title={h.name}
      aria-pressed={ids.includes(h.id)} onClick={()=>{setScope('custom');setPicked(ids.includes(h.id)?ids.filter(id=>id!==h.id):[...ids,h.id]);}}>
      <TokenPortrait name={h.name} imageUrl={h.portraitUrl} sizePx={27} frameStyle={h.tokenFrameStyle} playerColor={h.playerColor}/>
      <span>{h.name}<small>{online.has(h.id)?'Online':'Offline'}</small></span>{ids.includes(h.id)&&<Check/>}
    </button>)}</div>
    {group&&!!ids.length&&<small>O grupo precisa de {Math.ceil(ids.length/2)} de {ids.length} sucessos.</small>}
    <button className="v-request" disabled={!!reason} onClick={submit}><Dices/>{reason||'Pedir '+chosen?.name+' · '+ids.length+(ids.length===1?' herói':' heróis')}</button>
  </section>;
}
