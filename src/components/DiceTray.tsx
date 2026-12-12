import {PolyhedronShape} from './PolyhedralDiceOverlay';
import {useMemo,useState,useEffect} from 'react';
import {Bookmark,Check,Dices,Eye,EyeOff,Feather,Trash2,X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {computeCharacterStats,resolveFormulaVariablesToRaw,validDiceFormula} from '../shared/rulesEngine';
import {forecast,oddsText} from '../shared/rollForecast';
import {FormulaBuilderInput} from './FormulaBuilderInput';
import './dice-tray.css';

type Recipe={title:string;formula:string;dc:string;secret:boolean};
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
export function DiceTray({storageKey,draft}:{storageKey:string;draft:{current:TrayDraft|undefined}}){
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
  function save(){
    const label=title.trim();
    if(!label||!report)return;
    if(recipes.some(r=>r.title!==editing&&r.title.toLowerCase()===label.toLowerCase())){
      warn('Já existe uma fórmula com esse nome.');return;
    }
    const next={title:label,formula:formula.trim(),dc,secret};
    if(editing)persist(recipes.map(r=>r.title===editing?next:r));
    else if(recipes.length<limit)persist([next,...recipes]);
    else warn('Você já guardou 16 fórmulas. Retire uma para abrir espaço.');
  }
  function load(r:Recipe){
    write(r.formula);difficulty(r.dc);
    if(gm&&r.secret)setSecretRoll(true);
    edit(undefined);show(false);confirm('');warn('');
  }
  function launch(label:string,raw:string){
    quickRollFormula(label,raw,undefined,undefined,undefined,dc===''?undefined:Number(dc),undefined,{characterId:char?.id});
  }
  return <div className="v-tray">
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
        <button type="button" aria-label="Fórmulas salvas" aria-expanded={list} onClick={()=>{show(!list);edit(undefined);warn('');confirm('');}}>
          <Bookmark/>Salvas · {recipes.length}</button>
        <button type="button" aria-label="Guardar fórmula" title="Guardar fórmula neste computador" disabled={!report}
          onClick={()=>{name(active?.title||'');edit(active?.title||'');warn('');show(false);}}><Feather/></button>
        <button type="submit" className="v-dice-launch" disabled={!report} title="Revisar antes de rolar">
          <Dices/><span>{active?.title||'Preparar'}</span></button>
      </div>
    </form>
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
          <><button onClick={()=>load(r)}>{r.secret&&<EyeOff/>}<span>{r.title}<small>{r.formula}{r.dc&&' · CD '+r.dc}</small></span></button>
          <button title="Editar fórmula" onClick={()=>{load(r);edit(r.title);name(r.title);}}><Feather/></button>
          <button title="Retirar fórmula" onClick={()=>confirm(r.title)}><Trash2/></button></>}
      </div>)}
    </section>}
  </div>;
}
