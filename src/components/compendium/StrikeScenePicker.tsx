import {Clapperboard,Film,Flame,Snowflake,Zap} from 'lucide-react';
import {useMemo} from 'react';
import {strikeSetting} from '../../shared/strikeSetting';
import type {AbilityDef,PixelStrikeCue,TacticalMap} from '../../shared/types';
import {sceneStyle,strikeScenes,strikeElements,type StrikeScene} from '../../shared/strikeScenes';
import {Viewer} from '../StrikeGallery';
import './strike-scene-picker.css';

type Props={map?:TacticalMap;ability:AbilityDef;canEdit:boolean;onChange:(scene?:StrikeScene)=>void};

export function StrikeScenePicker({ability,canEdit,onChange,map}:Props){
  const selected=ability.strikeScene;
  const style=sceneStyle(selected);
  const {place,weather,timeOfDay}=strikeSetting(map);
  const preview=useMemo<PixelStrikeCue|undefined>(()=>style?{
    id:'local-preview',damage:6,max:8,place,timeOfDay,weather,...style
  }:undefined,[style,place,weather,timeOfDay]);
  const area=!!(ability.aoeShape||ability.saveSkillId);
  const noDamage=ability.damageType?.toLowerCase()==='cura'||!ability.damageFormula;
  return <div className="strike-picker">
    <div>
      <label htmlFor="strike-choice"><Clapperboard size={16}/> Cutscene de bom golpe</label>
      <select id="strike-choice" className="rpg-input w-full" disabled={!canEdit} value={style?.melee??selected??''}
        onChange={e=>onChange((e.target.value||undefined) as StrikeScene|undefined)}>
        <option value="">Automática</option>
        <option value="off">Sem cutscene</option>
        {strikeScenes.map(([group,options])=><optgroup key={group} label={group}>
          {options.map(([key,name])=><option key={key} value={key}>{name}</option>)}
        </optgroup>)}
      </select>
      {style?.melee&&<div role="group" aria-label="Elemento visual do golpe" className="strike-elements">
        {strikeElements.map(([kind,name],i)=>{
          const Icon=[Flame,Snowflake,Zap][i];
          const active=style.kind===kind;
          const melee=style.melee!;
          return <button key={kind} type="button" disabled={!canEdit} aria-pressed={active}
            title={active?'Remover elemento':'Aplicar '+name.toLowerCase()+' só na cutscene'}
            onClick={()=>onChange(active?melee:`${melee}-${kind}`)}><Icon size={13}/>{name}</button>;
        })}
      </div>}
      <p>{selected==='off'?'O golpe mantém o efeito do mapa.':
        noDamage?'A cena só aparece se a habilidade causar dano.':
        area&&!style?'Escolha uma cena para ativá-la em ataques de área ou com salvaguarda.':
        style?.melee?'O elemento muda apenas a animação. Clique de novo para remover.':
        style?'A mesa vê a cena quando o dano supera metade do máximo.':'A cena acompanha o tipo de ataque e o elemento.'}
        {style&&!area?' Para mudar o golpe no mapa, ajuste o alcance em Uso e alcance.':''}
        {area&&style&&!noDamage?' Uma vez por conjuração.':''}</p>
    </div>
    {preview&&<div><Viewer key={selected} cue={preview}/><small><Film size={12}/> Prévia só para você</small></div>}
  </div>;
}
