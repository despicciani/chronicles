import {PolyhedronShape} from './PolyhedralDiceOverlay';
import {useMemo,useState,useEffect,useImperativeHandle,useRef,type Ref} from 'react';
import type {RollLogEntry} from "../shared/types";
import {Undo2,Bookmark,ChartColumn,Check,Dices,Eye,EyeOff,Feather,Pin,Trash2,X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {computeCharacterStats,resolveFormulaVariablesToRaw,validDiceFormula} from '../shared/rulesEngine';
import {forecast,oddsText} from '../shared/rollForecast';
import {FormulaBuilderInput} from './FormulaBuilderInput';
import {DiceOdds} from './DiceOdds';
import './dice-tray.css';

type Recipe={title:string;formula:string;dc:string;secret:boolean;pinned?:boolean};
const modes=[['normal','Normal'],['advantage','Vantagem'],['disadvantage','Desvantagem']] as const;
const limit=16;
function read(key:string):Recipe[]{
  try{
    const items=JSON.parse(localStorage.getItem(key)||'[]');
    return Array.isArray(items)?items.filter(r=>r&&typeof r.title==='string'&&r.title.trim()&&
      typeof r.formula==='string'&&r.formula.length<=512&&validDiceFormula(r.formula)&&
      typeof r.dc==='string'&&/^\d{0,3}$/.test(r.dc)&&typeof r.secret==='boolean').slice(0,limit):[];
  }catch{return [];}
}

export type TrayDraft={key:string;formula:string;dc:string;source:string};
export type LoadRoll=(entry:RollLogEntry)=>void;
export function DiceTray({storageKey,draft,loader}:{loader:Ref<LoadRoll>;storageKey:string;draft:{current:TrayDraft|undefined}}){
  const previous=draft.current?.key===storageKey?draft.current:undefined;
  const {campaign,myCharacter,activeCharacterId,role,advantageMode,setAdvantageMode,
    secretRoll,setSecretRoll,quickRollFormula}=useCampaignFields('campaign','myCharacter','activeCharacterId','role',
      'advantageMode','setAdvantageMode','secretRoll','setSecretRoll','quickRollFormula');
  const gm=role==='gm';
  const [source,choose]=useState(previous?.source??activeCharacterId);
  const char=gm?campaign.characters.find(c=>c.id===source)||campaign.characters[0]:myCharacter;
  const stats=useMemo(()=>char?computeCharacterStats(char,campaign):undefined,[char,campaign]);
  const [formula,write]=useState(()=>previous?.formula??(char?'1d20 + FOR + PROF':'1d20'));
  const [dc,difficulty]=useState(previous?.dc??'');
  useEffect(()=>{draft.current={key:storageKey,formula,dc,source};},[formula,dc,source,storageKey,draft]);
  const [recipes,setRecipes]=useState(()=>read(storageKey));
  const [examining,examine]=useState(false);
  const pins=recipes.filter(r=>r.pinned===true);
  const [list,show]=useState(false);
  const [editing,edit]=useState<string>();
  const [title,name]=useState('');
  const [remove,confirm]=useState('');
  const [error,warn]=useState('');
  const secret=gm&&secretRoll;
  const active=recipes.find(r=>r.formula===formula.trim()&&r.dc===dc&&r.secret===secret);
  const resolved=resolveFormulaVariablesToRaw(formula,stats,char).replace(/\(-(\d+)\)/g,'-$1');
  const report=useMemo(()=>validDiceFormula(formula)?forecast(resolved,advantageMode,dc===''?undefined:Number(dc)):undefined,
    [formula,resolved,advantageMode,dc]);
  function persist(next:Recipe[]){
    try{localStorage.setItem(storageKey,JSON.stringify(next));}
    catch{warn('Sem espaço para salvar. As fórmulas anteriores foram preservadas.');return;}
    setRecipes(next);
    warn('');edit(undefined);confirm('');show(true);
  }
  function pin(r:Recipe){
    if(!r.pinned&&pins.length>=3){warn('Solte uma das três fórmulas fixadas para abrir espaço.');return;}
    persist(recipes.map(item=>item===r?{...item,pinned:!item.pinned}:item));
  }
  function save(){
    const label=title.trim();
    if(!label||!report)return;
    if(recipes.some(r=>r.title!==editing&&r.title.toLowerCase()===label.toLowerCase())){
      warn('Já existe uma fórmula com esse nome.');return;
    }
    const next={title:label,formula:formula.trim(),dc,secret,pinned:recipes.find(r=>r.title===editing)?.pinned};
    if(editing)persist(recipes.map(r=>r.title===editing?next:r));
    else if(recipes.length<limit)persist([next,...recipes]);
    else warn('Você já guardou 16 fórmulas. Retire uma para abrir espaço.');
  }
  function load(r:Recipe){
    write(r.formula);difficulty(r.dc);examine(false);
    if(gm&&r.secret)setSecretRoll(true);
    edit(undefined);show(false);confirm('');warn('');
  }
  const root=useRef<HTMLDivElement>(null);
  const [backup,remember]=useState<Recipe & {editing?:string}>();
  useImperativeHandle(loader,()=>entry=>{
    if(!validDiceFormula(entry.formula)||(!gm&&entry.isSecret))return;
    const cd=entry.checkPassed!==undefined&&/^\d{1,3}$/.test(String(entry.difficulty))?String(entry.difficulty):'';
    remember({formula,dc,secret,title,editing});
    load({formula:entry.formula,dc:cd,secret:entry.isSecret,title:''});
    requestAnimationFrame(()=>{
      const el=root.current;
      if(el){el.scrollTop=0;el.querySelector<HTMLInputElement>('form input')?.focus({preventScroll:true})}
    });
  });
  function launch(label:string,raw:string){
    remember(undefined);
    quickRollFormula(label,raw,undefined,undefined,undefined,dc===''?undefined:Number(dc),undefined,{characterId:char?.id});
  }
  return <div ref={root} className="v-tray" data-secret={secret}>
    {backup&&<div className="tray-return">
      <span role="status">Fórmula do histórico<small>Revise os bônus antes de rolar.</small></span>
      <button type="button" title={'Restaurar '+backup.formula} onClick={()=>{load(backup);edit(backup.editing);name(backup.title);remember(undefined)}}><Undo2/>Desfazer</button>
      <button type="button" aria-label="Manter fórmula" onClick={()=>remember(undefined)}><X/></button>
    </div>}
    <div className="v-tray-modes" role="group" aria-label="Modo do primeiro d20 individual">
      {modes.map(([mode,label])=><button type="button" key={mode} aria-pressed={advantageMode===mode}
        onClick={()=>setAdvantageMode(mode)}>{label}</button>)}
    </div>
    <div className="v-dice-config">
      <label>CD<input aria-label="CD opcional" inputMode="numeric" placeholder="Livre" value={dc}
        onChange={e=>{if(/^\d{0,3}$/.test(e.target.value))difficulty(e.target.value);}}/></label>
      {gm?<button aria-pressed={secret} onClick={()=>setSecretRoll(!secret)} title="Alternar visibilidade da rolagem">
        {secret?<EyeOff/>:<Eye/>}{secret?'Só mestre':'Pública'}</button>:<span><Eye/>Pública</span>}
      {gm&&char&&<select aria-label="Ficha dos modificadores" title={'Modificadores de '+char.name} value={char.id}
        onChange={e=>choose(e.target.value)}>{campaign.characters.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>}
    </div>
    {!!pins.length&&<div className="v-pins" aria-label="Fórmulas fixadas">
      {pins.map(r=><button key={r.title} type="button" aria-pressed={active===r} title={r.title+' · '+r.formula+(r.dc?' · CD '+r.dc:'')+(secret||r.secret?' · Só mestre':' · Pública')}
        onClick={()=>{remember(undefined);load(r)}}>{r.secret||secret?<EyeOff/>:<Pin/>}<span>{r.title}</span></button>)}
    </div>}
    <div className="dice-keyring">
      {[4,6,8,10,12,20,100].map(s=><button key={s} type="button" className="v-tray-die" aria-label={'Rolar d'+s}
        onClick={()=>launch('Dado d'+s,'1d'+s)}><PolyhedronShape die={{sides:s,value:s}} skin={char?.diceSkin||'gold'} displayValue={'d'+s} rolling={false}/></button>)}
    </div>
    <form onSubmit={e=>{e.preventDefault();if(report)launch(active?.title||'Rolagem Customizada',formula.trim());}}>
      <FormulaBuilderInput value={formula} onChange={write} stats={stats} character={char} placeholder="2d6 + FOR"/>
      <div className="v-bounds" role="status">
        {report?<><b>{report.min===report.max?report.min:report.min+' a '+report.max}</b>
          <span>Média {report.mean.toLocaleString('pt-BR',{maximumFractionDigits:2})}</span>
          {report.chance!==undefined&&<strong>{oddsText(report.chance)} de sucesso</strong>}</>
          :!formula.trim()?'Escreva uma fórmula.':!char&&/[a-ce-z_]/i.test(formula)?'Escolha uma ficha para usar atributos.':
          validDiceFormula(formula)?'Use até 100 dados de 1 a 10.000 faces.':'Confira os sinais e os modificadores.'}
      </div>
      <div className="v-dice-actions">
        <button type="button" aria-label="Fórmulas salvas" aria-expanded={list} onClick={()=>{examine(false);show(!list);edit(undefined);warn('');confirm('');}}>
          <Bookmark/>Salvas · {recipes.length}</button>
        <button type="button" aria-label="Guardar fórmula" title="Guardar fórmula neste computador" disabled={!report}
          onClick={()=>{examine(false);name(active?.title||'');edit(active?.title||'');warn('');show(false);}}><Feather/></button>
        <button type="button" disabled={!report} aria-expanded={examining} aria-label="Comparar probabilidades" title="Comparar probabilidades"
          onClick={()=>{show(false);edit(undefined);warn('');examine(!examining);}}><ChartColumn/></button>
        <button type="submit" className="v-dice-launch" disabled={!report} title="Revisar antes de rolar">
          {secret?<EyeOff/>:<Dices/>}<span>{active?.title||'Preparar'}</span></button>
      </div>
    </form>
    {examining&&report&&<DiceOdds key={resolved+'|'+advantageMode+'|'+dc} formula={resolved} mode={advantageMode} dc={dc}
      onApply={value=>{difficulty(String(value));examine(false)}} onCancel={()=>examine(false)}/>}
    {editing!==undefined&&<form className="v-dice-save" onSubmit={e=>{e.preventDefault();save();}}>
      <input autoFocus maxLength={40} placeholder="Nome da fórmula" aria-label="Nome da fórmula" value={title} onChange={e=>name(e.target.value)}/>
      <button type="submit" disabled={!title.trim()||!report}><Check/>{editing?'Atualizar':'Salvar'}</button>
      <button type="button" aria-label="Cancelar" onClick={()=>{edit(undefined);warn('');}}><X/></button>
    </form>}
    {error&&<p role="alert">{error}</p>}
    {list&&<section className="v-dice-library">
      <p>{recipes.length?'Escolha para carregar. Os bônus usam a ficha atual.':'Use a pena para guardar a fórmula e a CD neste computador.'}</p>
      {recipes.map(r=><div key={r.title}>
        {remove===r.title?<><span>Retirar {r.title}?</span>
          <button onClick={()=>confirm('')}>Voltar</button>
          <button onClick={()=>persist(recipes.filter(f=>f!==r))}>Retirar</button></>:
          <><button onClick={()=>{remember(undefined);load(r)}}>{r.secret&&<EyeOff/>}<span>{r.title}<small>{r.formula}{r.dc&&' · CD '+r.dc}</small></span></button>
          <button type="button" aria-pressed={!!r.pinned} title={r.pinned?'Desafixar fórmula':'Fixar fórmula'} onClick={()=>pin(r)}><Pin/></button>
          <button title="Editar fórmula" onClick={()=>{remember(undefined);load(r);edit(r.title);name(r.title);}}><Feather/></button>
          <button title="Retirar fórmula" onClick={()=>confirm(r.title)}><Trash2/></button></>}
      </div>)}
    </section>}
  </div>;
}
