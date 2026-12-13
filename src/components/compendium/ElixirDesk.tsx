import {useState} from 'react';
import {Dices,Droplet,Heart,Package,Skull,WandSparkles} from 'lucide-react';
import type {CampaignState,ItemDef} from '../../shared/types';
import {consumableEffect,consumablePreview,consumptionLabel,consumptionProblem} from '../../shared/consumables';
import {computeCharacterStats} from '../../shared/rulesEngine';
import {Flask,tinctures} from '../Flask';
import {DamageTypeOptions} from '../DamageTypeOptions';
import './elixirDesk.css';

type Props={item:ItemDef;campaign:CampaignState;types:string[];patch:(change:Partial<ItemDef>)=>void};

export function ElixirDesk({item,campaign,types,patch}:Props){
  const [selected,select]=useState('');
  const hero=campaign.characters.find(h=>h.id===selected)||campaign.characters[0];
  const stats=hero&&computeCharacterStats(hero,campaign);
  const unit=campaign.settings.resourceShort||'PM';
  const preview=hero&&consumablePreview(item,hero,stats,unit);
  const mode=item.consumption;
  const {isHpPotion,isMpPotion,damagingPotion,effectiveFormula}=consumableEffect(item);
  const kind=isHpPotion?'hp':isMpPotion?'mp':damagingPotion?'harm':'other';
  const issue=consumptionProblem(item);
  const fallback=!item.damageFormula?.trim()&&effectiveFormula;
  const prompt=mode==='plain'?'Apenas remove uma unidade da mochila.':mode==='roll'?'Registra o resultado sem alterar PV ou '+unit+'.':
    !mode?'O nome, a descrição e o tipo de dano determinam o efeito.':'Aplica o efeito a quem consome o item.';
  return <section className="elixir-desk" aria-label="Efeito do consumível" style={{'--brew':tinctures[kind]} as React.CSSProperties}>
    <header><i key={kind}><Flask kind={kind}/></i><div><small>Ao consumir</small>
      <strong aria-live="polite">{issue||consumptionLabel(item,unit)}</strong></div></header>
    <div role="group" aria-label="Escolher efeito">
      {([[undefined,'Automático',WandSparkles],['hp','Curar PV',Heart],['mp','Restaurar '+unit,Droplet],
        ['harm','Dano próprio',Skull],['roll','Só rolar',Dices],['plain','Só consumir',Package]] as const)
        .map(([key,label,Icon])=><button type="button" key={key||'auto'} data-mode={key||'auto'}
          aria-pressed={key===mode} onClick={()=>patch({consumption:key})}><Icon size={16}/>{label}</button>)}
    </div>
    <p>{prompt}</p>
    {mode!=='plain'&&<div className="brew-fields">
      <label>Fórmula ou valor
        <input className="rpg-input" value={item.damageFormula||''} placeholder={fallback||'2d4 + 2'}
          onChange={e=>patch({damageFormula:e.target.value})}/>
      </label>
      {(!mode||mode==='harm')&&<label>Tipo de dano ou efeito
        <select className="rpg-input" value={item.damageType||''} onChange={e=>patch({damageType:e.target.value})}>
          <option value="">Nenhum</option><DamageTypeOptions types={types} current={item.damageType}/>
        </select></label>}
    </div>}
    {fallback&&<p>Fórmula lida da descrição · {fallback}</p>}
    {issue?<p role="alert">Uso bloqueado · {issue.toLowerCase()}.</p>:hero&&stats&&preview&&mode!=='plain'&&
      <footer>
        <label>Simular na ficha
          <select className="rpg-input" value={hero.id} onChange={e=>select(e.target.value)}>
            {campaign.characters.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </label>
        <div>
          <small>{isMpPotion?unit+' '+hero.mp+' / '+stats.maxMp:isHpPotion||damagingPotion?'PV '+hero.hp+' / '+stats.maxHp:'Prévia'} · sem gastar</small>
          <strong>{preview.effect||'Sem rolagem'}</strong>
          {preview.cap&&<span>{preview.cap}</span>}
          {damagingPotion&&<span>Antes das resistências</span>}
        </div>
      </footer>}
  </section>;
}
