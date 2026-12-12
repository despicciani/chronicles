import {Clapperboard,Film} from 'lucide-react';
import {useMemo} from 'react';
import type {AbilityDef,PixelStrikeCue} from '../../shared/types';
import {sceneStyle,strikeScenes,type StrikeScene} from '../../shared/strikeScenes';
import {Viewer} from '../StrikeGallery';
import './strike-scene-picker.css';

type Props={ability:AbilityDef;canEdit:boolean;onChange:(scene?:StrikeScene)=>void};

export function StrikeScenePicker({ability,canEdit,onChange}:Props){
  const selected=ability.strikeScene;
  const style=sceneStyle(selected);
  const preview=useMemo<PixelStrikeCue|undefined>(()=>style?{
    id:'local-preview',damage:6,max:8,timeOfDay:'dusk',...style
  }:undefined,[style]);
  const area=!!(ability.aoeShape||ability.saveSkillId);
  const noDamage=ability.damageType?.toLowerCase()==='cura'||!ability.damageFormula;
  return <div className="strike-picker">
    <div>
      <label htmlFor="strike-choice"><Clapperboard size={16}/> Cutscene de bom golpe</label>
      <select id="strike-choice" className="rpg-input w-full" disabled={!canEdit} value={selected??''}
        onChange={e=>onChange((e.target.value||undefined) as StrikeScene|undefined)}>
        <option value="">Automática</option>
        <option value="off">Sem cutscene</option>
        {strikeScenes.map(([group,options])=><optgroup key={group} label={group}>
          {options.map(([key,name])=><option key={key} value={key}>{name}</option>)}
        </optgroup>)}
      </select>
      <p>{selected==='off'?'O golpe mantém o efeito do mapa.':
        noDamage?'A cena só aparece se a habilidade causar dano.':
        area&&!style?'Escolha uma cena para ativá-la em ataques de área ou com salvaguarda.':
        style?'A mesa vê a cena quando o dano supera metade do máximo.':'A cena acompanha o tipo de ataque e o elemento.'}
        {area&&style&&!noDamage?' Uma vez por conjuração.':''} Críticos mantêm o Black Flash.</p>
    </div>
    {preview&&<div><Viewer key={selected} cue={preview}/><small><Film size={12}/> Prévia só para você</small></div>}
  </div>;
}
