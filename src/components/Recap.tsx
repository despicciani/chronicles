import {useState} from 'react';
import {ArrowDown,ArrowUp,BookOpen,Check,ChevronLeft,Eye,Music,Plus,Trash2,X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {recapLimit,sceneTracks,validSceneAsset,type Memory,type RecapPage} from '../shared/interlude';
import {SceneArt} from './Interlude';
import {searchText} from '../utils/searchText';

function caption(m:Memory){
  const choice=m.choice===undefined?'':m.options[m.choice];
  return choice?('O grupo escolheu “'+choice+'”.'+(m.nextTitle?'\nA seguir · '+m.nextTitle:'')):m.text;
}
type Cut={pages:RecapPage[];music?:string};
function restore(key:string,all:Memory[]):Cut{
  try{
    const data=JSON.parse(localStorage.getItem(key)||'null');
    if(Array.isArray(data?.pages)){
      const ids=new Set<string>();
      const pages:RecapPage[]=[];
      for(const p of data.pages){
        if(!p||ids.has(p.id)||typeof p.text!=='string'||!all.some(m=>m.id===p.id))continue;
        ids.add(p.id);
        pages.push({id:p.id,text:p.text.slice(0,600)});
        if(pages.length===recapLimit)break;
      }
      return {pages,music:validSceneAsset(data.music,'music')?data.music:undefined};
    }
  }catch{}
  return {pages:all.slice(-3).map(m=>({id:m.id,text:caption(m)}))};
}

export function Recap({back,close}:{back:()=>void;close:()=>void}){
  const {campaign,role,sceneCommand,isConnected,sceneView,resolveAssetUrl}=useCampaignFields(
    'campaign','role','sceneCommand','isConnected','sceneView','resolveAssetUrl');
  const all=campaign.sceneMemories||[];
  const key='vigilia-recap-'+campaign.id;
  const [cut,setCut]=useState(()=>restore(key,all));
  const [query,search]=useState('');
  const [selected,select]=useState(cut.pages[0]?.id);
  const [busy,send]=useState(false);
  const [error,fail]=useState(false);
  const [local,warn]=useState(false);
  if(role!=='gm')return null;
  const pages=cut.pages.filter(p=>all.some(m=>m.id===p.id));
  const item=pages.find(p=>p.id===selected)||pages[0];
  const index=pages.indexOf(item);
  const current=all.find(m=>m.id===item?.id);
  const tracks=new Map<string,string>(Object.entries(sceneTracks));
  for(const m of all)if(validSceneAsset(m.music,'music')&&!tracks.has(m.music))tracks.set(m.music,m.title);
  for(const t of campaign.customMusicTracks||[])if(validSceneAsset(t.url,'music'))tracks.set(t.url,t.title);
  if(cut.music&&!tracks.has(cut.music))tracks.set(cut.music,'Trilha salva');
  function save(next:Cut){
    setCut(next);
    fail(false);
    try{localStorage.setItem(key,JSON.stringify(next));warn(false);}catch{warn(true);}
  }
  function shift(delta:number){
    const next=pages.slice();
    next.splice(index,1);
    next.splice(index+delta,0,item);
    save({...cut,pages:next});
  }
  function edit(text:string){
    save({...cut,pages:pages.map(p=>p===item?{...p,text}:p)});
  }
  const available=all.slice().reverse().filter(m=>searchText([m.title,m.place,m.speaker,m.text,...m.options].join(' ')).includes(searchText(query)));
  return <section className="v-journey v-recap">
    <header><button aria-label="Voltar ao diário" onClick={back}><ChevronLeft/><BookOpen/></button>
      Na última sessão<button aria-label="Fechar" onClick={close}><X/></button></header>
    <div className="v-pages">
      <aside>
        <strong>Arquivo de cenas</strong>
        <input value={query} onChange={e=>search(e.target.value)} placeholder="Buscar no diário" aria-label="Buscar no diário"/>
        <small>Inclua até {recapLimit} cenas. A ordem fica à direita.</small>
        <nav>{available.map(m=>{
          const pos=pages.findIndex(p=>p.id===m.id);
          return <button key={m.id} aria-pressed={pos>=0} disabled={pos<0&&pages.length>=recapLimit}
            onClick={()=>{
              if(pos<0)save({...cut,pages:[...pages,{id:m.id,text:caption(m)}]});
              select(m.id);
            }}>
            <img alt="" src={m.image?resolveAssetUrl(m.image):'/title-bg/'+m.art+'.jpg'}/>
            <span>{m.title}<small>{new Date(m.timestamp).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</small></span>
            {pos>=0?<Check/>:<Plus/>}
          </button>;
        })}
        {!available.length&&<p>{all.length?'Nenhum resultado.':'Apresente uma cena em Direção de cena para incluí-la aqui.'}</p>}
        </nav>
      </aside>
      <article>
        {current?<><div className="v-reel">{pages.map((p,i)=>{
          const m=all.find(scene=>scene.id===p.id)!;
          return <button key={p.id} title={m.title} aria-current={i===index} onClick={()=>select(p.id)}>
            <img src={m.image?resolveAssetUrl(m.image):'/title-bg/'+m.art+'.jpg'} alt={m.title}/><b>{i+1}</b>
          </button>;
        })}</div>
        <SceneArt draft={{...current,text:item.text}}/>
        <div className="v-page-body">
          <div className="v-line">
            <strong>Cena {index+1} de {pages.length}</strong>
            <button aria-label="Mover para antes" title="Mover para antes" disabled={!index} onClick={()=>shift(-1)}><ArrowUp/></button>
            <button aria-label="Mover para depois" title="Mover para depois" disabled={index===pages.length-1} onClick={()=>shift(1)}><ArrowDown/></button>
            <button title="Retirar do resumo" onClick={()=>{const next=pages.filter(p=>p!==item);save({...cut,pages:next});select((next[index]||next.at(-1))?.id);}}><Trash2/>Retirar</button>
          </div>
          <textarea rows={3} maxLength={600} value={item.text} aria-label="Legenda para os jogadores" placeholder="Legenda para os jogadores" onChange={e=>edit(e.target.value)}/>
          <div className="v-line"><small>{item.text.length}/600 · O diário original é preservado.</small>
            <button disabled={item.text===current.text} onClick={()=>edit(current.text)}>Narração</button>
            {current.choice!==undefined&&<button disabled={item.text===caption(current)} onClick={()=>edit(caption(current))}>Decisão</button>}
          </div>
        </div></>:<div className="v-empty"><BookOpen/>Escolha uma cena do arquivo para começar.</div>}
      </article>
    </div>
    <footer>
      <Music/><select aria-label="Trilha do resumo" value={cut.music||''} onChange={e=>save({pages,music:e.target.value||undefined})}>
        <option value="">Manter som da mesa</option>
        {Array.from(tracks,([url,label])=><option value={url} key={url}>{label}</option>)}
      </select>
      <small role="status">{error?'Confira a conexão e tente novamente.':local?'Não foi possível salvar neste computador.':!isConnected?'Aguardando conexão':sceneView?'Encerre a cena atual':'Rascunho só neste computador'}</small>
      <button className="v-gold" disabled={busy||!pages.length||!isConnected||!!sceneView} onClick={async()=>{
        send(true);
        if(await sceneCommand({kind:'recap',pages,music:cut.music}))close();
        else{fail(true);send(false);}
      }}><Eye/>Apresentar a todos</button>
    </footer>
  </section>;
}
