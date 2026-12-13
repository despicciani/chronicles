import { SceneCast, Speaker } from './SceneCast';
import { useEffect, useState } from 'react';
import { MapPin, ArrowLeft, ArrowRight, LockKeyhole, ImagePlus, Music, Play, Square, Check, Eye, Feather, Minus, Plus, ScrollText, Trash2, X } from 'lucide-react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { searchText } from '../utils/searchText';
import { soundEngine } from '../utils/soundEngine';
import { publicDraft, validSceneAsset, sceneTracks, backdrops, type SceneDraft, type SceneView } from '../shared/interlude';

type Script = SceneDraft & { note?:string; paths?:string[] };
function readScripts(key:string):Script[] {
  try {
    const rows = JSON.parse(localStorage.getItem(key)||'[]');
    return Array.isArray(rows) ? rows.filter(row=>row && typeof row.title==='string' && Array.isArray(row.options)) : [];
  } catch {return [];}
}
const example: Script = {
  art: 'abadia', title: 'O último sino',
  text: 'O sino da abadia toca pela décima terceira vez. Sob a chuva, uma criança de olhos dourados oferece a chave da cripta. Do outro lado da ponte, alguém grita o nome de vocês.',
  options: ['Aceitar a chave', 'Seguir a voz', 'Perguntar o preço'],
};
const blank: Script = { art: 'rei-oco', title: '', text: '', options: [] };

export function SceneArt({ draft }: { draft: SceneDraft }) {
  const {resolveAssetUrl} = useCampaignFields('resolveAssetUrl');
  const [failed,setFailed] = useState('');
  const url = validSceneAsset(draft.image,'image') ? resolveAssetUrl(draft.image) : '';
  return <div className="v-art" style={{backgroundImage: 'url(/title-bg/' + draft.art + '.jpg)'}}>
    {url && failed!==url && <img className="v-art-custom" alt="" src={url} onError={()=>setFailed(url)}/>}
    {url && failed===url && <small className="v-missing">Imagem indisponível · exibindo arte da mesa</small>}
    <div><span className="v-rune">{draft.place?.trim()||'◆'}</span><h2>{draft.title || 'Nova cena'}</h2>
      {draft.speaker?.trim() && <Speaker draft={draft}/>}
      {draft.text && <p>{draft.text}</p>}</div>
  </div>;
}

function useSceneMusic(track?: string) {
  const {resolveAssetUrl} = useCampaignFields('resolveAssetUrl');
  const [failed,setFailed] = useState(false);
  const [attempt,retry] = useState(0);
  const url = validSceneAsset(track,'music') ? resolveAssetUrl(track) : '';
  useEffect(()=>{
    setFailed(false);
    if (url) return soundEngine.playScene(url,()=>setFailed(true));
  },[url,attempt]);
  return {failed,retry:()=>retry(n=>n+1)};
}

function assetName(url:string) {
  return url.split('/').pop()?.replace(/^\d+-[a-z0-9]+-/,'').replaceAll('_',' ');
}

export function Director({ close }: { close: () => void }) {
  const { campaign, sceneCommand, sceneView, isConnected } = useCampaignFields('campaign','sceneCommand','sceneView','isConnected');
  const {serverUrl} = useCampaignFields('serverUrl');
  const key = 'vigilia-scenes-' + campaign.id;
  const [saved, setSaved] = useState(()=>readScripts(key));
  const [draft, setDraft] = useState<Script>(()=>readScripts(key+'-draft')[0] || saved[0] || example);
  const [removed,setRemoved] = useState<Script>();
  const [notice,setNotice] = useState('');
  const [filter,setFilter] = useState('');
  useEffect(()=>{
    try {localStorage.setItem(key+'-draft',JSON.stringify([draft]));}
    catch {setError('Não foi possível guardar o rascunho.');}
  },[key,draft]);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [upload,setUpload] = useState<'image'|'music'|'portrait'>();
  const [preview,setPreview] = useState(false);
  const {failed,retry} = useSceneMusic(preview ? draft.music : undefined);
  const tracks = new Map<string,string>(Object.entries(sceneTracks));
  for (const t of campaign.customMusicTracks||[]) if (validSceneAsset(t.url,'music')) tracks.set(t.url,t.title);
  for (const scene of [...saved,draft]) {
    if (scene.music && !tracks.has(scene.music)) tracks.set(scene.music,assetName(scene.music)||'Faixa da cena');
  }
  async function importAsset(kind:'image'|'music'|'portrait',file?:File) {
    if (!file || upload) return;
    const media=kind==='portrait'?'image':kind;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!validSceneAsset('/uploads/file.'+ext,media) || !file.size || file.size>120*1024*1024) {
      setError('Confira o formato e o tamanho do arquivo (até 120 MB).');
      return;
    }
    setUpload(kind);
    setError('');
    try {
      const res = await fetch((serverUrl||'')+'/api/upload-raw',{
        method:'POST',headers:{'Content-Type':'application/octet-stream','X-Filename':encodeURIComponent(file.name)},body:file
      });
      if (!res.ok) throw Error();
      const {url} = await res.json();
      if (!validSceneAsset(url,media)) throw Error();
      if (kind==='music') setPreview(false);
      setDraft(prev=>({...prev,[kind]:url}));
    } catch {
      setError('Falha ao enviar o arquivo. Verifique a conexão e tente novamente.');
    } finally {setUpload(undefined);}
  }
  const options = draft.options.map(s => s.trim());
  const valid = !upload && (!draft.portrait||draft.speaker?.trim()) && draft.title.trim() && options.every(Boolean) && options.length !== 1 &&
    new Set(options.map(s => s.toLowerCase())).size === options.length;
  function store(next: Script[]) {
    try { localStorage.setItem(key, JSON.stringify(next)); setSaved(next); setError('');setNotice('Salvo neste computador'); }
    catch { setError('Sem espaço local para salvar a cena.'); }
  }
  const title=draft.title.trim();
  const exists=saved.some(s=>s.title===title);
  const [editorId,setEditorId]=useState(0);
  const [previous,setPrevious]=useState<Script>();
  const select=(script:Script)=>{setEditorId(id=>id+1);setPrevious(draft);setPreview(false);setDraft(script);setError('');setNotice('');};
  const destinations=saved.filter(s=>s.title!==title);
  return <section className="v-director">
    <header><Feather/>Direção de cena<button onClick={close} aria-label="Fechar"><X/></button></header>
    <div className="v-columns">
      <fieldset disabled={!!upload || sending} className="v-form" onChange={()=>setNotice('')}>
        <div className="v-line">
          <select aria-label="Cenas salvas" value="" onChange={e=>select(saved[Number(e.target.value)])}>
            <option value="" disabled>Cenas salvas ({saved.length})</option>
            {saved.map((s,i) => <option value={i} key={s.title}>{s.title}</option>)}
          </select>
          <button onClick={()=>select(blank)}><Plus/>Nova</button>
        </div>
        {previous && <button onClick={()=>select(previous)}>Voltar ao rascunho · {previous.title||'Sem título'}</button>}
        <input aria-label="Título da cena" placeholder="Título da cena" maxLength={70} value={draft.title} onChange={e => setDraft({...draft,title:e.target.value})}/>
        <textarea aria-label="Narração" rows={4} maxLength={600} placeholder="Narração ou fala de personagem" value={draft.text} onChange={e => setDraft({...draft,text:e.target.value})}/>
        <SceneCast draft={draft} key={editorId}
          change={patch=>{setDraft({...draft,...patch});setNotice('')}}
          uploading={upload==='portrait'} upload={file=>void importAsset('portrait',file)}/>
        <div className="v-art-list">{Object.entries(backdrops).map(([art,label]) =>
          <button key={art} aria-pressed={!draft.image && art===draft.art} title={label} aria-label={label} style={{backgroundImage:'url(/title-bg/'+art+'.jpg)'}}
            onClick={() => setDraft({...draft,image:undefined,art:art as SceneDraft['art']})}/>)}</div>
        <div className="v-media">
          <label className="v-file" title="PNG, JPG, WebP ou GIF · até 120 MB"><ImagePlus/>
            <span>{upload==='image'?'Enviando imagem…':draft.image?assetName(draft.image):'Usar imagem do computador'}</span>
            <input type="file" accept=".png,.jpg,.jpeg,.webp,.gif" aria-label="Imagem da cena" onChange={e=>{void importAsset('image',e.target.files?.[0]);e.target.value='';}}/>
          </label>
          {draft.image && <button aria-label="Retirar imagem" onClick={()=>setDraft({...draft,image:undefined})}><X/></button>}
        </div>
        <div className="v-media">
          <select aria-label="Música da cena" value={draft.music||''} onChange={e=>{setPreview(false);setDraft({...draft,music:e.target.value||undefined});}}>
            <option value="">Manter música da mesa</option>
            {[...tracks].map(([url,title])=><option key={url} value={url}>{title}</option>)}
          </select>
          {draft.music && <button title={preview?'Parar prévia':'Ouvir só neste computador'} aria-label="Prévia da música" aria-pressed={preview} onClick={()=>setPreview(!preview)}>{preview?<Square/>:<Play/>}</button>}
          <label className="v-file" title="MP3, OGG, WAV ou M4A · até 120 MB"><Music/>{upload==='music'?'Enviando…':'Importar'}
            <input type="file" accept=".mp3,.ogg,.wav,.m4a" aria-label="Importar música" onChange={e=>{void importAsset('music',e.target.files?.[0]);e.target.value='';}}/>
          </label>
        </div>
        {failed && <button onClick={retry}>Falha no áudio · Tentar de novo</button>}
        {draft.options.map((option,i) => <div key={i} className="v-line">
          <input aria-label={'Escolha '+(i+1)} placeholder={'Escolha '+(i+1)} maxLength={75} value={option}
            onChange={e => setDraft({...draft, options:draft.options.map((s,j)=>i===j?e.target.value:s)})}/>
          <button aria-label="Retirar escolha" onClick={() => setDraft({...draft,paths:options.length===2?[]:draft.paths?.filter((_,j)=>i!==j),options:options.length===2?[]:draft.options.filter((_,j)=>i!==j)})}><Minus/></button>
        </div>)}
        {options.length<4 && <button onClick={() => setDraft({...draft,paths:options.length?draft.paths:[],options:options.length?[...draft.options,'']:['','']})}><Plus/>{options.length?'Outra escolha':'Pedir uma decisão ao grupo'}</button>}
        {options.length>0 && !upload && !valid && <p>Preencha o título e use opções diferentes.</p>}
        <div className="v-line">
          <button disabled={!valid} onClick={()=>{store([{...draft,title},...saved.filter(s=>s.title!==title)]);setRemoved(undefined);}}>
            <ScrollText/>{exists?'Atualizar cena':'Salvar cena'}</button>
          {exists && <button title="Remover da lista e manter no editor" onClick={()=>{setRemoved(saved.find(s=>s.title===title));store(saved.filter(s=>s.title!==title));}}><Trash2/>Retirar da lista</button>}
          {removed && <button onClick={()=>{store([removed,...saved]);setRemoved(undefined);}}>Desfazer remoção</button>}
        </div>
        {notice && <small role="status">{notice}</small>}
        {error && <p role="alert">{error}</p>}
      </fieldset>
      <div className="v-proof"><SceneArt draft={draft}/>
        <button className="v-gold" disabled={!valid || sending || !isConnected || !!sceneView} onClick={async ()=>{
          setPreview(false);
          setSending(true);
          if (await sceneCommand({kind:'open',draft:publicDraft(draft)})) close();
          else setError('A mesa não recebeu a cena. Confira a conexão e tente de novo.');
          setSending(false);
        }}><Eye/>{sceneView?'Encerre a cena atual':!isConnected?'Aguardando conexão':'Apresentar a todos'}</button>
        <details className="v-paths" onChange={()=>setNotice('')}>
          <summary><LockKeyhole/> Bastidores · só o mestre</summary>
          <textarea aria-label="Notas privadas" placeholder="Segredos, falas, pistas ou testes para lembrar durante a cena…" maxLength={1500} rows={3} value={draft.note||''} onChange={e=>setDraft({...draft,note:e.target.value})}/>
          <button disabled={!exists || sending || !!upload || JSON.stringify({...draft,title})!==JSON.stringify(saved.find(s=>s.title===title))} onClick={()=>{close();window.dispatchEvent(new CustomEvent('vigilia:place',{detail:title}));}}><MapPin/>Marcar cena salva no mapa</button>
          <small>Salve a cena antes de marcar. Os caminhos abaixo são sugestões para o mestre.</small>
          {(options.length?options:['Continuar']).map((option,i)=><label key={i}>
            <span>{option||'Escolha '+(i+1)}</span><ArrowRight/>
            <select aria-label={'Destino '+(i+1)} value={draft.paths?.[i]||''} onChange={e=>{
              const paths=Array.from({length:options.length||1},(_,j)=>i===j?e.target.value:draft.paths?.[j]||'');
              setDraft({...draft,paths});
            }}>
              <option value="">Improvisar</option>
              {draft.paths?.[i]&&!destinations.some(s=>s.title===draft.paths?.[i])&&<option disabled value={draft.paths[i]}>Destino ausente</option>}
              {destinations.map(s=><option key={s.title}>{s.title}</option>)}
            </select>
          </label>)}
        </details>
        {saved.length>1 && <details className="v-paths"><summary>Acervo de cenas · {saved.length}</summary>
          <input placeholder="Título, lugar, personagem ou narração" value={filter} onChange={e=>setFilter(e.target.value)}/>
          <div className="v-script-list">{saved.filter(s=>searchText([s.title,s.place,s.speaker,s.text].join(' ')).includes(searchText(filter))).map(s=>
            <button disabled={!!upload||sending} key={s.title} onClick={()=>select(s)}>{s.title}<small>{s.options.length?s.options.length+' escolhas':'Narração'}</small></button>)}</div>
        </details>}
      </div>
    </div>
  </section>;
}

export function LiveScene({ scene }: { scene: SceneView }) {
  const {role, sceneCommand, isConnected} = useCampaignFields('role','sceneCommand','isConnected');
  const {campaign} = useCampaignFields('campaign');
  const [scripts]=useState(()=>role==='gm'?readScripts('vigilia-scenes-'+campaign.id):[]);
  const [script]=useState(()=>{
    if(role!=='gm')return;
    const drafts=readScripts('vigilia-scenes-'+campaign.id+'-draft');
    return [...drafts,...scripts].find(s=>JSON.stringify(publicDraft(s))===JSON.stringify(publicDraft(scene)));
  });
  const [target,setTarget]=useState('');
  const [choice,setChoice]=useState<number>();
  const nextTitle=target||(!scene.options.length?scripts.find(s=>s.title===script?.paths?.[0])?.title:'')||'';
  const music = useSceneMusic(scene.music);
  const [folded,setFolded] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  async function send(kind:'vote'|'close'|'reveal', index=0) {
    setBusy(true);
    setError(!await sceneCommand(kind==='vote'?{kind,id:scene.id,index}:{kind,id:scene.id}));
    setBusy(false);
  }
  const recap=scene.recap;
  async function turn(direction:1|-1){
    if(!recap||busy)return;
    setBusy(true);
    setError(!await sceneCommand({kind:'turn',id:scene.id,from:recap.index,direction}));
    setBusy(false);
  }
  if (folded) return <button className="v-return" onClick={()=>setFolded(false)}><ScrollText size={15}/>{scene.totals?'Ver resultado':scene.title}</button>;
  return <div className="v-stage" data-modal-overlay="true">
    <section className="v-live" aria-label={scene.title}>
      <button className="v-hide" title="Recolher e voltar ao mapa" onClick={()=>setFolded(true)}><Minus/>Mapa</button>
      {recap?<div className="v-recollection" key={recap.index}>
        <span>Na última sessão · {recap.index+1} / {recap.count}</span>
        <SceneArt draft={scene}/>
        <div aria-hidden="true">{Array.from({length:recap.count},(_,i)=><i key={i} data-lit={i<=recap.index}/>)}</div>
      </div>:<SceneArt draft={scene}/>}
      {scene.options.length>0 && <div className="v-ballot">
        {scene.options.map((s,i)=><button key={i} disabled={!!scene.totals||role==='gm'||busy||!isConnected} aria-pressed={scene.mine===i}
          onClick={()=>send('vote',i)}>
          {scene.totals && <i style={{width:100*scene.totals[i]/Math.max(1,scene.participation)+'%'}}/>}
          {scene.mine===i?<Check/>:<b>{['I','II','III','IV'][i]}</b>}<span>{s}</span>{scene.totals && <strong>{scene.totals[i]}</strong>}
        </button>)}
      </div>}
      {role==='gm' && !recap && (script?.note || scripts.length>0) && <details className="v-paths v-private">
        <summary><LockKeyhole/> Bastidores · notas e próxima cena</summary>
        {script?.note && <p>{script.note}</p>}
        {scripts.length>0 && (!scene.options.length || scene.totals) && <>
          {scene.options.length>0 && <div className="v-routes">{scene.options.map((s,i)=>{
            const path=script?.paths?.[i];
            const destination=scripts.find(item=>item.title===path);
            return <button key={i} aria-pressed={choice===i} onClick={()=>{setChoice(i);setTarget(destination?.title||'');}}>
              {s} · {scene.totals?.[i]} <ArrowRight/>{destination?.title||'Escolher cena'}
            </button>;
          })}</div>}
          <div className="v-line">
            <select aria-label="Próxima cena" value={nextTitle} onChange={e=>setTarget(e.target.value)}>
              <option value="" disabled>Escolher próxima cena</option>
              {scripts.map(s=><option key={s.title}>{s.title}</option>)}
            </select>
            <button className="v-gold" disabled={busy||!isConnected||!nextTitle} onClick={async()=>{
              const next=scripts.find(s=>s.title===nextTitle);
              if (!next) return;
              setBusy(true);
              setError(!await sceneCommand({kind:'advance',id:scene.id,choice,draft:publicDraft(next)}));
              setBusy(false);
            }}>Avançar<ArrowRight/></button>
          </div>
        </>}
        {scene.options.length>0 && !scene.totals && <small>Revele os votos para seguir por um caminho.</small>}
      </details>}
      <footer>
        {music.failed && <button onClick={music.retry}><Music/>Tentar ouvir a trilha</button>}
        <span aria-live="polite">{!isConnected?'Reconectando…':error?'Tente novamente':scene.options.length?
          (scene.totals?'Resultado':role==='gm'?'Votação secreta':scene.mine!==undefined?'Voto registrado · Pode trocar':'Escolha em segredo')+' · '+scene.participation+(scene.participation===1?' voto':' votos'):''}</span>
        {role==='gm' && <>
          {scene.options.length>0 && !scene.totals && <button disabled={busy||!isConnected} className="v-gold" onClick={()=>send('reveal')}>Revelar votos</button>}
          {recap&&<>
            <button disabled={busy||!isConnected||recap.index===0} onClick={()=>turn(-1)}><ArrowLeft/>Anterior</button>
            {recap.index+1<recap.count&&<button className="v-gold" disabled={busy||!isConnected} onClick={()=>turn(1)}>Próxima<ArrowRight/></button>}
          </>}
          <button disabled={busy||!isConnected} onClick={()=>send('close')}>{recap?'Encerrar resumo':'Encerrar cena'}</button>
        </>}
        {role!=='gm' && (!scene.options.length || scene.totals) && <button onClick={()=>setFolded(true)}>Voltar ao mapa</button>}
      </footer>
    </section>
  </div>;
}
