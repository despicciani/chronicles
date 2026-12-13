import {useState} from 'react';
import {Dices,FlaskConical,ShieldHalf,X} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import {PracticeArea} from './PracticeArea';
import {practiceArea,tokenCenter,type PracticePoint} from '../../shared/areaPractice';
import {PracticeSight} from './PracticeSight';
import {compareTargets,practiceSight,practiceTarget,practiceSheet,practiceRange,rehearse} from '../../shared/abilityRehearsal';
import type {AbilityDef} from '../../shared/types';
import {validDiceFormula,type RollAdvantageMode} from '../../shared/rulesEngine';
import {PolyhedronShape} from '../PolyhedralDiceOverlay';
import type {RolledDieVisual} from '../../shared/types';
import './abilityRehearsal.css';

function Faces({dice,damage=false}:{dice:RolledDieVisual[];damage?:boolean}){
  if(!dice.length)return null;
  return <span className="practice-faces" aria-hidden="true">
    {dice.slice(0,6).map((die,i)=><span key={i} className="practice-face">
      <PolyhedronShape die={die} skin={damage?'blood':'gold'} displayValue={die.value} rolling={false}/>
    </span>)}
    {dice.length>6&&<small>+{dice.length-6}</small>}
  </span>;
}

export function AbilityRehearsal({ability}:{ability:AbilityDef}){
  const [opened,open]=useState(false);
  return <div className="ability-rehearsal">
    <button type="button" aria-expanded={opened} onClick={()=>open(!opened)}>
      <FlaskConical size={15}/>{opened?'Fechar ensaio':'Ensaiar habilidade'}</button>
    {opened&&<Practice ability={ability}/>}
  </div>;
}

function Practice({ability}:{ability:AbilityDef}){
  const {campaign:c,activeCharacterId,viewedMapId}=useCampaignFields('campaign','activeCharacterId','viewedMapId');
  const [chosen,setChosen]=useState<{map:string;ids:string[]}>({map:'',ids:[]});
  const [comparison,compare]=useState<{key:string;rows:ReturnType<typeof compareTargets>}>();
  const [source,pick]=useState('hero:'+activeCharacterId);
  const [armor,setArmor]=useState('15');
  const [bonus,setBonus]=useState('2');
  const [take,nextTake]=useState(0);
  const [mode,choose]=useState<RollAdvantageMode>('normal');
  const [result,show]=useState<{key:string;roll:ReturnType<typeof rehearse>}>();
  const [aim,setAim]=useState<{scope:string;point:PracticePoint;free:boolean}>();
  const [positions,place]=useState(false);
  const map=c.maps.find(m=>m.id===viewedMapId);
  const tokens=map?.tokens||[];
  const creatures=tokens.filter(t=>t.type!=='character');
  const actors=[...c.characters.map(hero=>({id:'hero:'+hero.id,name:hero.name+' · Herói',hero})),
    ...creatures.map(token=>({id:'token:'+token.id,name:token.name+(token.type==='npc'?' · NPC':' · Monstro'),token}))];
  const actor=actors.find(x=>x.id===source)||actors[0];
  if(!actor)return <p>Inclua um herói ou coloque uma criatura no mapa para testar.</p>;
  const sheet=practiceSheet(c,ability,actor);
  const ids=chosen.map===viewedMapId?chosen.ids.filter(id=>tokens.some(t=>t.id===id)):[];
  const sourceToken='hero' in actor?tokens.find(t=>t.type==='character'&&t.referenceId===actor.hero.id):actor.token;
  const positioned=positions&&!!sheet?.aim&&!!map&&!!sourceToken;
  const travelOnly=sheet?.area?.isTeleport&&!sheet.area.aoeShape;
  const scope=JSON.stringify([viewedMapId,sourceToken?.id,sheet?.area?.aoeShape,sheet?.area?.isTeleport]);
  const area=map&&sourceToken&&sheet?.area&&aim?.scope===scope?practiceArea(c,map,sourceToken,sheet.area,aim.point,aim.free):undefined;
  const targetIds=travelOnly?[]:area?area.hits.map(t=>t.id):ids;
  const targets=sheet&&!sheet.personal?targetIds.map(id=>{
    const token=tokens.find(t=>t.id===id)!;
    const sight=positioned?practiceSight(map,sourceToken,token,sheet,c.settings.gridSquareMeters||1.5):undefined;
    return practiceTarget(c,token,sheet,sight);
  }):[];
  const out=area?!targets.length:targets.length>0&&targets.every(t=>t.sight?.blocked);
  const manual=!area&&!targets.length;
  const key=JSON.stringify([actor.id,sheet,armor,bonus,mode,targets,viewedMapId,area&&[area.x,area.y,area.angle,area.free,area.landing?.point]]);
  const rows=comparison?.key===key&&comparison.rows.length?comparison.rows:undefined;
  const selectTargets=(next:string[])=>{
    setChosen({map:viewedMapId,ids:next});compare(undefined);show(undefined);
  };
  const roll=result?.key===key?result.roll:undefined;
  const target=sheet?.save?bonus:armor;
  const badExtra=targets.some(t=>!t.sight?.blocked&&t.extra.length&&!validDiceFormula(['1d20',...t.extra].join('+')));
  const valid=!out&&!badExtra&&(!manual||(!sheet?.save&&(!sheet?.attack||sheet.personal))||(/^-?\d{1,3}$/.test(target)&&(!!sheet?.save||Number(target)>=0)));
  return <section>
    <div className="practice-fields">
      <label>Quem usa<select className="rpg-input practice-actor" value={actor.id} onChange={e=>pick(e.target.value)}>
        {actors.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}
      </select></label>
      {!manual?null:sheet?.save?<label>Bônus do alvo<input type="number" className="rpg-input" value={bonus} onChange={e=>setBonus(e.target.value)}/></label>:
        sheet?.attack&&!sheet.personal?<label>CA do alvo<input type="number" className="rpg-input" min="0" value={armor} onChange={e=>setArmor(e.target.value)}/></label>:null}
      {(sheet?.save||sheet?.attack)&&<label>{sheet.save?'Teste do alvo':'Teste de acerto'}
        <select className="rpg-input" value={mode} onChange={e=>choose(e.target.value as RollAdvantageMode)}>
          <option value="normal">Normal</option><option value="advantage">Vantagem</option><option value="disadvantage">Desvantagem</option>
        </select></label>}
    </div>
    {sheet?<>{!travelOnly&&<small>{sheet.origin}</small>}
      {sheet.area&&sourceToken&&map&&<>
        <button type="button" className="practice-toggle area-toggle" aria-pressed={!!area} onClick={()=>{
          setAim(area?undefined:{scope,point:{...(sheet.area?.isTeleport?{x:sourceToken.x,y:sourceToken.y}:tokenCenter(sourceToken)),angle:0},free:false});compare(undefined);show(undefined);
        }}>{area?(travelOnly?'Fechar mapa':'Voltar à comparação livre'):sheet.area.isTeleport?'Escolher aterrissagem':'Posicionar área no mapa'}</button>
        {area&&<PracticeArea key={scope} source={sourceToken} map={map} view={area} aim={(point,free)=>{
          setAim({scope,point,free});compare(undefined);
        }}/>}
      </>}
      {sheet.area&&!sourceToken&&<small>Coloque o conjurador no mapa para posicionar a área.</small>}
      {!travelOnly&&!area&&!sheet.personal&&tokens.length>0&&<div className="practice-opponents">
        <label>Comparar com
          <select className="rpg-input" aria-label="Adicionar alvo do mapa" disabled={ids.length>=6} value="" onChange={e=>{
            if(e.target.value)selectTargets([...ids,e.target.value]);
          }}>
            <option value="">{manual?'Alvo fictício':ids.length>=6?'Seis alvos':'Adicionar alvo…'}</option>
            {tokens.filter(t=>!ids.includes(t.id)).map(t=><option key={t.id} value={t.id}>{t.name} · {t.x+1}, {t.y+1}</option>)}
          </select>
        </label>
        {!!targets.length&&<button type="button" onClick={()=>selectTargets([])}>Usar alvo fictício</button>}
        {!manual&&sheet?.aim&&sourceToken&&<button type="button" className="practice-toggle" aria-pressed={positions}
          onClick={()=>{place(!positions);compare(undefined);}}>Usar posições do mapa</button>}
        <div>{targets.map(t=><button type="button" key={t.id} aria-label={'Retirar '+t.name} onClick={()=>selectTargets(ids.filter(i=>i!==t.id))}>
          {t.name} · {sheet.save?'Salv. '+(t.bonus>=0?'+':'')+t.bonus:sheet.attack?'CA '+t.armor:t.hp+' PV'} <X size={12}/>
        </button>)}</div>
      </div>}
      {!manual&&sheet?.aim&&!sourceToken&&<small>Coloque quem usa a habilidade no mapa para conferir a distância e a cobertura.</small>}
      {!manual&&positioned&&<PracticeSight map={map} source={sourceToken} targets={targets}/>}
      {badExtra&&<p role="alert">Revise os dados adicionais de salvaguarda dos alvos.</p>}
      {!travelOnly&&<div className="practice-readout">
        <div>
          {sheet.attack&&<div>{sheet.personal?'Teste':'Acerto'} <strong>{sheet.attack}</strong></div>}
          {sheet.save&&<div>Salvaguarda · CD <strong>{sheet.save}</strong> · {sheet.half?'metade ao passar':'zero ao passar'}</div>}
          {sheet.damage&&<div>{sheet.heal?'Cura':'Dano'} <strong>{sheet.damage}</strong> · {practiceRange(sheet.damage)} {sheet.heal?'PV':sheet.type}</div>}
        </div>
        <button type="button" className="practice-roll" disabled={!valid} onClick={()=>{nextTake(n=>n+1);manual?show({key,roll:rehearse(sheet,Number(armor),Number(bonus),mode)}):compare({key,rows:compareTargets(sheet,targets,mode)})}}>
          <Dices size={17}/>{out?'Nenhum alvo válido':roll||rows?'Rolar de novo':'Rolar em privado'}</button>
      </div>}
      {roll&&<output key={take} aria-live="polite" data-good={roll.passed||!roll.check}>
        <strong>{roll.verdict}</strong>
        {roll.check&&<span className="practice-line"><Faces dice={roll.check.rolledDice}/>{roll.check.details} = {roll.check.total} {roll.dc?'vs CD '+roll.dc:sheet.personal?'':'vs CA '+armor}</span>}
        {roll.damage&&<span className="practice-line">{!roll.miss&&<Faces dice={roll.damage.rolledDice} damage/>}{roll.miss?'Sem dano':roll.damage.details+' → '+roll.total+' '+(sheet.heal?'PV':sheet.type)}</span>}
      </output>}
      {rows&&<section key={take} className="practice-comparison" aria-live="polite">
        <header>
          {rows[0].roll.dc!==undefined?<strong>CD {rows[0].roll.dc} · Testes individuais</strong>:rows[0].roll.check&&<>
            <Faces dice={rows[0].roll.check.rolledDice}/><strong>Acerto {rows[0].roll.check.total}</strong></>}
          {rows.some(row=>!row.roll.miss)&&rows[0].roll.damage&&<><Faces dice={rows[0].roll.damage.rolledDice} damage/><strong>{sheet.heal?'Cura':'Dano'} {Math.max(sheet.save?0:1,rows[0].roll.damage.total)} {sheet.heal?'PV':'· '+sheet.type}</strong></>}
        </header>
        {rows.map(({roll:r,target:t,after,absorbed,modifierLabel,blockedHeal,finalAmount})=>
          <div key={t.id} className="practice-impact">
            <div><strong>{t.name}</strong>
              <small>{r.verdict}{sheet.save?' · '+r.check?.details+' = '+r.check?.total:sheet.attack?' · CA '+t.armor:''}</small>
            </div>
            <div>
              {blockedHeal?'Cura comum não ressuscita':r.miss?'Sem dano':<>
                {sheet.save&&r.passed&&<small>{sheet.half?'Metade':'Sucesso'} · {r.total}</small>}
                {modifierLabel&&<small>{modifierLabel} → {finalAmount}</small>}
                {!!absorbed&&<small><ShieldHalf size={13}/> {absorbed} PV temp. absorvidos</small>}
              </>}
            </div>
            <div data-change={after<t.hp?'loss':after>t.hp?'gain':'same'}>
              <strong>{t.hp} → {after} PV</strong>
              <span className="trial-health" aria-hidden="true">
                <i className="hp-ghost-bar" style={{width:Math.min(100,100*t.hp/Math.max(1,t.maxHp))+'%'}}/>
                <i style={{width:Math.min(100,100*after/Math.max(1,t.maxHp))+'%'}}/>
              </span>
              <small>{after===t.hp?(absorbed?'PV preservados':'Sem alteração'):after===0?'A zero':after===t.maxHp?'Vida cheia':(after>t.hp?'+':'')+(after-t.hp)+' PV'}</small>
            </div>
          </div>)}
      </section>}
      <small>{travelOnly?'Ensaio privado, sem deslocar o personagem.':area?'Os PV simulados incluem só o impacto direto. Efeitos do terreno aparecem à parte.':manual?'Simulação local antes de resistências.':positioned?'Só os alvos válidos entram no ensaio. Vantagem manual, sem reações ou bônus de flanco.':sheet.heal?'Cura limitada aos PV máximos.':sheet.damage?'Mesma rolagem de dano para todos. Inclui resistências e PV temporários. Sem cobertura, reações ou efeitos de posição.':'Sem cobertura, reações ou efeitos de posição.'} Sem gasto de recursos ou registro na Crônica.</small>
    </>:<p>Confira a ficha e as fórmulas da habilidade vinculada.</p>}
  </section>;
}
