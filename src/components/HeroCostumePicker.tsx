import {useState} from 'react';
import {Axe,Target,Film,Shirt,Swords,Zap,Crosshair,Sun,Skull,Wind,Hand} from 'lucide-react';
import {strikeLooks,validLook,partyLook,partyNames,type PartyLook,type StrikeLook} from '../shared/strikeHero';
import {sceneStyle} from '../shared/strikeScenes';
import {strikeSetting} from '../shared/strikeSetting';
import type {Character,TacticalMap} from '../shared/types';
import {Viewer} from './StrikeGallery';
import './compendium/strike-scene-picker.css';

const poses=[['blade','Espada',Swords],['bow','Arco',Target],['lightning','Raio',Zap],
  ['necrotic','Sombras',Skull],['radiant','Luz',Sun],['poison','Gás',Wind],['shot','Tiro',Crosshair],['fist','Punho',Hand],['axe','Machado',Axe]] as const;
type Pose=typeof poses[number][0];
const signature:Record<PartyLook,Pose>={azar:'blade',aurora:'radiant',cezar:'poison',prowler:'shot',nikita:'fist'};

export function HeroCostumePicker({hero,map,onChange}:{
  hero:Character;map?:TacticalMap;onChange:(look?:StrikeLook)=>void
}){
  const [trial,setTrial]=useState<Pose>();
  const look=validLook(hero.strikeLook)?hero.strikeLook:undefined;
  const pose=trial??(partyLook(look)?signature[look]:'blade');
  return <div className="strike-picker hero-costume">
    <div>
      <label htmlFor="hero-look"><Shirt size={16}/> Atacante da cutscene</label>
      <select id="hero-look" className="rpg-input w-full" value={look??''}
        onChange={e=>{setTrial(undefined);onChange(validLook(e.target.value)?e.target.value:undefined)}}>
        <option value="">Por ataque</option>
        <optgroup label="Personagens">
          {Object.entries(partyNames).map(([key,title])=><option key={key} value={key}>{title}</option>)}
        </optgroup>
        <optgroup label="Trajes">
          {Object.entries(strikeLooks).filter(([key])=>!partyLook(key)).map(([key,title])=><option key={key} value={key}>{title}</option>)}
        </optgroup>
      </select>
      <p>{partyLook(look)?'O modelo acompanha seus golpes. Os botões abaixo mudam só a prévia.':look?'Os detalhes acompanham a cor da moldura do token.':'O traje muda com o ataque. Escolha um para usar em todos os golpes.'}</p>
      <div className="costume-poses" role="group" aria-label="Testar traje">
        {poses.map(([id,name,Icon])=><button key={id} type="button" aria-pressed={pose===id}
          onClick={()=>setTrial(id)}><Icon size={14}/>{name}</button>)}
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
