import {Clapperboard,Film} from 'lucide-react';
import {useMemo} from 'react';
import {foeAppearance,foeLabels,type StrikeFoe} from '../../shared/strikeFoe';
import {strikeSetting} from '../../shared/strikeSetting';
import type {MonsterDef,PixelStrikeCue,TacticalMap} from '../../shared/types';
import {Viewer} from '../StrikeGallery';
import './strike-scene-picker.css';

type Props={map?:TacticalMap;monster:MonsterDef;onChange:(foe?:StrikeFoe)=>void};

export function OpponentPicker({monster,map,onChange}:Props){
  const {place,timeOfDay,weather}=strikeSetting(map);
  const foe=foeAppearance(monster.name,monster.strikeFoe);
  const preview=useMemo<PixelStrikeCue>(()=>({
    id:'foe-preview',place,timeOfDay,weather,kind:'slash',ranged:false,max:8,damage:6,foe
  }),[place,timeOfDay,weather,foe]);
  return <div className="strike-picker">
    <div>
      <label htmlFor="foe-choice"><Clapperboard size={16}/> Adversário na cutscene</label>
      <select id="foe-choice" className="rpg-input w-full" value={monster.strikeFoe??''}
        onChange={e=>onChange((e.target.value||undefined) as StrikeFoe|undefined)}>
        <option value="">Automático · {foeLabels[foeAppearance(monster.name)]}</option>
        {Object.entries(foeLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select>
      <p>O modo automático usa o nome do token. Criaturas ocultas ou com nome escondido aparecem como Guardião.</p>
    </div>
    <div><Viewer key={foe} cue={preview}/><small><Film size={12}/> Prévia só para você</small></div>
  </div>;
}
