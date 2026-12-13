import {useState} from 'react';
import {Dices,FlaskConical} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import {practiceSheet,practiceRange,rehearse} from '../../shared/abilityRehearsal';
import type {AbilityDef} from '../../shared/types';
import type {RollAdvantageMode} from '../../shared/rulesEngine';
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
  const {campaign:c,activeCharacterId}=useCampaignFields('campaign','activeCharacterId');
  const [source,pick]=useState('hero:'+activeCharacterId);
  const [armor,setArmor]=useState('15');
  const [bonus,setBonus]=useState('2');
  const [mode,choose]=useState<RollAdvantageMode>('normal');
  const [result,show]=useState<{key:string;roll:ReturnType<typeof rehearse>}>();
  const creatures=c.maps.find(m=>m.id===c.activeMapId)?.tokens.filter(t=>t.type!=='character')||[];
  const actors=[...c.characters.map(hero=>({id:'hero:'+hero.id,name:hero.name+' · Herói',hero})),
    ...creatures.map(token=>({id:'token:'+token.id,name:token.name+(token.type==='npc'?' · NPC':' · Monstro'),token}))];
  const actor=actors.find(x=>x.id===source)||actors[0];
  if(!actor)return <p>Inclua um herói ou coloque uma criatura no mapa para testar.</p>;
  const sheet=practiceSheet(c,ability,actor);
  const key=JSON.stringify([actor.id,sheet,armor,bonus,mode]);
  const roll=result?.key===key?result.roll:undefined;
  const target=sheet?.save?bonus:armor;
  const valid=(!sheet?.save&&(!sheet?.attack||sheet.personal))||(/^-?\d{1,3}$/.test(target)&&(!!sheet?.save||Number(target)>=0));
  return <section>
    <div className="practice-fields">
      <label>Quem usa<select className="rpg-input practice-actor" value={actor.id} onChange={e=>pick(e.target.value)}>
        {actors.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}
      </select></label>
      {sheet?.save?<label>Bônus do alvo<input type="number" className="rpg-input" value={bonus} onChange={e=>setBonus(e.target.value)}/></label>:
        sheet?.attack&&!sheet.personal?<label>CA do alvo<input type="number" className="rpg-input" min="0" value={armor} onChange={e=>setArmor(e.target.value)}/></label>:null}
      {(sheet?.save||sheet?.attack)&&<label>{sheet.save?'Teste do alvo':'Teste de acerto'}
        <select className="rpg-input" value={mode} onChange={e=>choose(e.target.value as RollAdvantageMode)}>
          <option value="normal">Normal</option><option value="advantage">Vantagem</option><option value="disadvantage">Desvantagem</option>
        </select></label>}
    </div>
    {sheet?<><small>{sheet.origin}</small>
      <div className="practice-readout">
        <div>
          {sheet.attack&&<div>{sheet.personal?'Teste':'Acerto'} <strong>{sheet.attack}</strong></div>}
          {sheet.save&&<div>Salvaguarda · CD <strong>{sheet.save}</strong> · {sheet.half?'metade ao passar':'zero ao passar'}</div>}
          {sheet.damage&&<div>{sheet.heal?'Cura':'Dano'} <strong>{sheet.damage}</strong> · {practiceRange(sheet.damage)} {sheet.heal?'PV':sheet.type}</div>}
        </div>
        <button type="button" className="practice-roll" disabled={!valid} onClick={()=>show({key,roll:rehearse(sheet,Number(armor),Number(bonus),mode)})}>
          <Dices size={17}/>{roll?'Rolar de novo':'Rolar em privado'}</button>
      </div>
      {roll&&<output aria-live="polite" data-good={roll.passed||!roll.check}>
        <strong>{roll.verdict}</strong>
        {roll.check&&<span className="practice-line"><Faces dice={roll.check.rolledDice}/>{roll.check.details} = {roll.check.total} {roll.dc?'vs CD '+roll.dc:sheet.personal?'':'vs CA '+armor}</span>}
        {roll.damage&&<span className="practice-line">{!roll.miss&&<Faces dice={roll.damage.rolledDice} damage/>}{roll.miss?'Sem dano':roll.damage.details+' → '+roll.total+' '+(sheet.heal?'PV':sheet.type)}</span>}
      </output>}
      <small>Simulação local antes de resistências. Sem gasto de recursos ou registro na Crônica.</small>
    </>:<p>Confira a ficha e as fórmulas da habilidade vinculada.</p>}
  </section>;
}
