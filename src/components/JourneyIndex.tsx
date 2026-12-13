import {useState} from 'react';
import {BookOpen,Bookmark,MapPin,VenetianMask,Signpost,ArrowLeft} from 'lucide-react';
import {VeiledPortrait} from './stage/VeiledPortrait';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {memoryGroups,type Chapter} from '../utils/journeyLinks';
import type {Memory} from '../shared/interlude';
import './journey-index.css';

const sections=[
  ['all','Cenas',BookOpen],['speaker','Personagens',VenetianMask],
  ['place','Lugares',MapPin],['choices','Escolhas',Signpost]
] as const;

function Plate({scene,portrait=false}:{scene:Memory;portrait?:boolean}){
  const {resolveAssetUrl}=useCampaignFields('resolveAssetUrl');
  const [failed,fail]=useState('');
  const art='/title-bg/'+scene.art+'.jpg';
  const file=portrait?scene.portrait:scene.image;
  const src=file?resolveAssetUrl(file):'';
  return <span className="leaf-plate" data-portrait={portrait} aria-hidden="true">
    {src&&src!==failed?<img alt="" loading="lazy" src={src} onError={()=>fail(src)}/>:
      portrait?<VeiledPortrait/>:<img loading="lazy" alt="" src={art}/>}
  </span>;
}

export function JourneyTabs({chapter,change}:{chapter:Chapter;change:(value:Chapter)=>void}){
  return <div className="leaf-tabs" role="group" aria-label="Índices do diário">
    {sections.map(([key,label,Icon])=><button key={key} type="button" aria-label={label} title={label}
      aria-pressed={chapter.mode===key} onClick={()=>change({mode:key})}>
      <Icon/>{chapter.mode===key&&<span>{label}</span>}
    </button>)}
  </div>;
}

export function JourneyIndex({chapter,change,scenes,marks,current,select}:{
  chapter:Chapter;change:(value:Chapter)=>void;scenes:Memory[];marks:string[];current?:string;select:(id:string)=>void;
}){
  const mode=chapter.mode;
  const groups=mode==='place'||mode==='speaker'?memoryGroups(scenes,mode):[];
  const chosen=groups.find(g=>g.key===chapter.group);
  if(groups.length&&!chosen)return <div className="leaf-gallery">
    {groups.map(g=><button type="button" key={g.key} onClick={()=>{
      change({mode,group:g.key});
      if(!g.rows.some(m=>m.id===current))select(g.rows[0].id);
    }}>
      <Plate scene={g.cover} portrait={mode==='speaker'}/>
      <span>{g.label}<small>{g.rows.length===1?'1 cena':g.rows.length+' cenas'}</small></span>
    </button>)}
  </div>;
  return <>
    {chosen&&<button type="button" className="leaf-parent" title="Voltar ao índice" onClick={()=>change({mode})}>
      <ArrowLeft/>{chosen.label}<small>{chosen.rows.length}</small>
    </button>}
    {(chosen?.rows??scenes).map(m=><button type="button" className="leaf-entry" key={m.id}
      aria-current={m.id===current} onClick={()=>select(m.id)}>
      <Plate scene={m}/>
      <span>{m.title}
        {(m.speaker||m.place)&&<small className="leaf-cast">{[m.speaker,m.place].filter(Boolean).join(' · ')}</small>}
        <small>{new Date(m.timestamp).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</small>
      </span>
      {marks.includes(m.id)?<Bookmark/>:m.options.length>0?<Signpost aria-label="Escolhas"/>:null}
    </button>)}
  </>;
}
