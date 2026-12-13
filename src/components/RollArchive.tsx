import {useState,useRef,type ReactNode} from 'react';
import {DiceTray,type TrayDraft,type LoadRoll} from "./DiceTray";
import {CornerUpLeft,ChevronDown,Dices,Search,X,History} from 'lucide-react';
import type {CampaignState,RollLogEntry,UserRole} from '../shared/types';
import {validDiceFormula,maskHiddenNameForRole,maskHiddenNamesInText} from '../shared/rulesEngine';
import {searchText} from '../utils/searchText';
import {PolyhedronShape} from './PolyhedralDiceOverlay';
import './rollArchive.css';

type Props={campaign:CampaignState;role:UserRole;storageKey:string;draft:{current:TrayDraft|undefined};children:(entries:RollLogEntry[],reuse:LoadRoll)=>ReactNode};
const filters={
  'Todas':(_:RollLogEntry)=>true,
  'Testes':(r:RollLogEntry)=>r.difficulty!==undefined||!!r.challengeRoll,
  'Ataques':(r:RollLogEntry)=>!!r.isAttackRoll||!!r.hitStatus,
  'Dano e cura':(r:RollLogEntry)=>r.damageTotal!==undefined,
  'Críticos':(r:RollLogEntry)=>!!r.isCrit,
  'Secretas':(r:RollLogEntry)=>r.isSecret,
};

export function RollArchive({campaign,role,storageKey,draft,children}:Props){
  const loader=useRef<LoadRoll>(null);
  const [browse,open]=useState(false);
  const [query,search]=useState('');
  const [kind,filter]=useState<keyof typeof filters>('Todas');
  const visible=campaign.rollLog.filter(r=>role==='gm'||!r.isSecret);
  const needle=searchText(query);
  const rows=!browse?visible:visible.filter(r=>{
    if(!filters[kind](r))return false;
    if(!needle)return true;
    const fields=[maskHiddenNameForRole(r.rollerName,role,campaign),maskHiddenNamesInText(r.title,role,campaign),
      r.targetName&&maskHiddenNameForRole(r.targetName,role,campaign,r.targetTokenId),r.formula,r.damageType,r.timestamp];
    return searchText(fields.filter(Boolean).join(' ')).includes(needle);
  });
  return <>
    <div className="archive-tray" hidden={browse}><DiceTray storageKey={storageKey} draft={draft} loader={loader}/></div>
    <section className="archive-controls">
      <button type="button" aria-expanded={browse} onClick={()=>open(!browse)}>
        {browse?<Dices/>:<History/>}{browse?'Voltar à bandeja':'Histórico'}
        <small>{browse?rows.length+' de ':''}{visible.length}</small>
        {!browse&&<Search/>}
      </button>
      {browse&&<div>
        <label><Search/><input type="search" aria-label="Buscar rolagem" placeholder="Nome, alvo ou fórmula" autoFocus
          value={query} onChange={e=>search(e.target.value)} onKeyDown={e=>{
            if(e.key==='Escape'){e.stopPropagation();if(query)search('');else open(false)}
          }}/></label>
        <select aria-label="Filtrar rolagens" value={kind} onChange={e=>filter(e.target.value as keyof typeof filters)}>
          {Object.keys(filters).filter(k=>k!=='Secretas'||role==='gm').map(k=><option key={k}>{k}</option>)}
        </select>
      </div>}
    </section>
    <div className="archive-results flex-1 overflow-y-auto p-3 space-y-2 min-h-0" key={JSON.stringify([browse,kind,query])}>
      {rows.length?children(rows,entry=>{loader.current?.(entry);open(false)}):<div className="archive-empty">
        <Dices/>{visible.length?'Nenhuma rolagem encontrada.':'As próximas rolagens aparecem aqui.'}
        {!!visible.length&&<button onClick={()=>{search('');filter('Todas')}}><X/>Limpar filtros</button>}
      </div>}
    </div>
  </>;
}

export function RollFaces({entry:r,title,reuse}:{entry:RollLogEntry;title:string;reuse:LoadRoll}){
  const [open,toggle]=useState(false);
  const dice=r.rolledDice||[];
  if(!dice.length)return null;
  const kept=dice.filter(d=>!d.discarded).length;
  return <div className="archive-faces">
    <button type="button" aria-expanded={open} onClick={()=>toggle(!open)}>
      <Dices/>{kept===1?'1 dado':kept+' dados'}
      {kept<dice.length&&<span>· {dice.length-kept} fora da soma</span>}
      <ChevronDown/>
    </button>
    {open&&<section aria-label={title}>
      <header><Dices/>Rolagem</header>
      <div className="archive-pool">{dice.map((die,i)=>
        <div key={i} data-discarded={!!die.discarded} style={{animationDelay:Math.min(i,6)*35+'ms'}}>
          <div aria-hidden><PolyhedronShape die={die} displayValue={die.value} rolling={false} skin={r.diceSkin||'gold'}
            isCritDie={!die.discarded&&die.sides===20&&die.value===20}
            isFumbleDie={!die.discarded&&die.sides===20&&die.value===1}/></div>
          <small><span className="sr-only">{die.value} no </span>d{die.sides}{die.discarded?' · fora':''}</small>
        </div>)}</div>
      <div className="archive-sum"><code>{r.formula}</code><b>Resultado {r.total}</b></div>
      {validDiceFormula(r.formula)&&<button className="archive-use" type="button" onClick={()=>reuse(r)}>
        <CornerUpLeft/>Usar na bandeja
      </button>}
    </section>}
  </div>;
}
