import {useState} from 'react';
import {Target,Film,Shirt,Swords,Zap} from 'lucide-react';
import {strikeLooks,validLook,type StrikeLook} from '../shared/strikeHero';
import {sceneStyle} from '../shared/strikeScenes';
import {strikeSetting} from '../shared/strikeSetting';
import type {Character,TacticalMap} from '../shared/types';
import {Viewer} from './StrikeGallery';
import './compendium/strike-scene-picker.css';

const poses=[['blade','Espada',Swords],['bow','Arco',Target],['lightning','Raio',Zap]] as const;

export function HeroCostumePicker({hero,map,onChange}:{
  hero:Character;map?:TacticalMap;onChange:(look?:StrikeLook)=>void
}){
  const [pose,setPose]=useState<typeof poses[number][0]>('blade');
  const look=validLook(hero.strikeLook)?hero.strikeLook:undefined;
  return <div className="strike-picker hero-costume">
    <div>
      <label htmlFor="hero-look"><Shirt size={16}/> Traje na cutscene</label>
      <select id="hero-look" className="rpg-input w-full" value={look??''}
        onChange={e=>onChange(validLook(e.target.value)?e.target.value:undefined)}>
        <option value="">Por ataque</option>
        {Object.entries(strikeLooks).map(([key,title])=><option key={key} value={key}>{title}</option>)}
      </select>
      <p>{look?'Os detalhes acompanham a cor da moldura do token.':'O traje muda com o ataque. Escolha um para usar em todos os golpes.'}</p>
      <div className="costume-poses" role="group" aria-label="Testar traje">
        {poses.map(([id,name,Icon])=><button key={id} type="button" aria-pressed={pose===id}
          onClick={()=>setPose(id)}><Icon size={14}/>{name}</button>)}
      </div>
    </div>
    <div>
      <Viewer key={[pose,look,hero.tokenFrameStyle].join('-')} cue={{
        id:'hero-preview',damage:6,max:8,heroLook:look,heroTrim:hero.tokenFrameStyle,
        ...sceneStyle(pose)!,...strikeSetting(map)
      }}/>
      <small><Film size={12}/> Prévia só para você</small>
    </div>
  </div>;
}
