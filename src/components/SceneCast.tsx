import { useId, useState } from 'react';
import { ChevronDown, ImagePlus, MapPin, VenetianMask, X } from 'lucide-react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { validSceneAsset, type SceneDraft } from '../shared/interlude';
import './scene-cast.css';
import {VeiledPortrait} from './stage/VeiledPortrait';

export function Speaker({draft}:{draft:SceneDraft}) {
  const {resolveAssetUrl}=useCampaignFields('resolveAssetUrl');
  const [failed,setFailed]=useState('');
  const src=validSceneAsset(draft.portrait,'image')?resolveAssetUrl(draft.portrait):'';
  const name=draft.speaker?.trim();
  return <div className="scene-speaker">
    <span aria-hidden="true">{src && failed!==src
      ? <img src={src} alt="" onError={()=>setFailed(src)}/>
      : <VeiledPortrait/>}</span>
    <strong>{name}</strong>
  </div>;
}

type Actor={name:string;portrait?:string;hidden?:boolean};
type Props={
  draft:SceneDraft;
  change:(patch:Partial<SceneDraft>)=>void;
  upload:(file?:File)=>void;
  uploading:boolean;
};

export function SceneCast({draft,change,upload,uploading}:Props) {
  const {campaign}=useCampaignFields('campaign');
  const listId=useId();
  const [open,setOpen]=useState(!!(draft.place||draft.speaker||draft.portrait));
  const [masked,setMasked]=useState(false);
  const map=campaign.maps.find(m=>m.id===campaign.activeMapId);
  const history=new Map<string,Actor>();
  const places=new Set<string>();
  for(const m of campaign.sceneMemories||[]){
    if(m.place) places.add(m.place);
    if(m.speaker) history.set(m.speaker,{name:m.speaker,portrait:m.portrait});
  }
  const groups:{label:string;actors:Actor[]}[]=[
    {label:'Já apresentados',actors:Array.from(history.values()).reverse()},
    {label:'Heróis',actors:campaign.characters.map(c=>({name:c.name,portrait:c.portraitUrl}))},
    {label:'Personagens do mestre',actors:campaign.npcs.map(n=>({name:n.name,portrait:n.imageUrl,
      hidden:!n.revealedToPlayers||n.hideNameFromPlayers}))}
  ];
  function select(value:string){
    const [group,index]=value.split('-').map(Number);
    const actor=groups[group]?.actors[index];
    if(!actor)return;
    setMasked(!!actor.hidden);
    change({speaker:actor.hidden?'':actor.name.slice(0,60),
      portrait:validSceneAsset(actor.portrait,'image')?actor.portrait:undefined});
  }
  return <details className="scene-cast" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary><VenetianMask/>Lugar e personagem<ChevronDown/></summary>
    <div className="v-media">
      <input aria-label="Lugar da cena" list={listId} placeholder="Lugar (opcional)" maxLength={60}
        value={draft.place||''} onChange={e=>change({place:e.target.value})}/>
      <datalist id={listId}>{Array.from(places,p=><option value={p} key={p}/>)}</datalist>
      <button title="Usar nome do mapa atual" disabled={!map?.name} onClick={()=>change({place:map?.name.slice(0,60)})}><MapPin/></button>
    </div>
    <select aria-label="Usar personagem" disabled={uploading} value="" onChange={e=>select(e.target.value)}>
      <option value="" disabled>Escolher personagem da campanha…</option>
      {groups.map(({label,actors},g)=>actors.length>0&&<optgroup label={label} key={label}>
        {actors.map((a,i)=><option key={i} value={g+'-'+i}>{a.name}{a.hidden?' · dar apelido':''}</option>)}
      </optgroup>)}
    </select>
    <div className="v-media">
      <input aria-label="Nome público" maxLength={60} placeholder={masked?'Apelido para os jogadores':'Quem fala? (opcional)'}
        value={draft.speaker||''} onChange={e=>change({speaker:e.target.value})}/>
      {(draft.speaker||draft.portrait||masked)&&<button disabled={uploading} title="Voltar à narração sem personagem"
        onClick={()=>{setMasked(false);change({speaker:'',portrait:undefined})}}><X/></button>}
    </div>
    <div className="v-media">
      <label className="v-file"><ImagePlus/>{uploading?'Enviando…':draft.portrait?'Trocar retrato':'Importar retrato'}
        <input type="file" disabled={uploading} accept=".png,.jpg,.jpeg,.webp,.gif" aria-label="Retrato da cena"
          onChange={e=>{upload(e.target.files?.[0]);e.target.value=''}}/>
      </label>
      {draft.portrait&&<button disabled={uploading} title="Retirar retrato" onClick={()=>change({portrait:undefined})}><X/></button>}
    </div>
    <small role="status">{!draft.speaker?.trim()&&(masked||draft.portrait)
      ?'Dê um nome público para mostrar quem fala. Use um apelido para manter o segredo.'
      :'Lugar, nome e retrato ficarão visíveis para todos no diário.'}</small>
  </details>;
}
