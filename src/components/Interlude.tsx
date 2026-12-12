import { useState } from 'react';
import { Check, Eye, Feather, Minus, Plus, ScrollText, Trash2, X } from 'lucide-react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { backdrops, type SceneDraft, type SceneView } from '../shared/interlude';

const example: SceneDraft = {
  art: 'abadia', title: 'O último sino',
  text: 'O sino da abadia toca pela décima terceira vez. Sob a chuva, uma criança de olhos dourados oferece a chave da cripta. Do outro lado da ponte, alguém grita o nome de vocês.',
  options: ['Aceitar a chave', 'Seguir a voz', 'Perguntar o preço'],
};
const blank: SceneDraft = { art: 'rei-oco', title: '', text: '', options: [] };

function SceneArt({ draft }: { draft: SceneDraft }) {
  return <div className="v-art" style={{backgroundImage: 'url(/title-bg/' + draft.art + '.jpg)'}}>
    <div><span className="v-rune">◆</span><h2>{draft.title || 'Nova cena'}</h2>
      {draft.text && <p>{draft.text}</p>}</div>
  </div>;
}

export function Director({ close }: { close: () => void }) {
  const { campaign, sceneCommand, sceneView, isConnected } = useCampaignFields('campaign','sceneCommand','sceneView','isConnected');
  const key = 'vigilia-scenes-' + campaign.id;
  const [saved, setSaved] = useState<SceneDraft[]>(() => {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
  });
  const [draft, setDraft] = useState(saved[0] || example);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const options = draft.options.map(s => s.trim());
  const valid = draft.title.trim() && options.every(Boolean) && options.length !== 1 &&
    new Set(options.map(s => s.toLowerCase())).size === options.length;
  function store(next: SceneDraft[]) {
    try { localStorage.setItem(key, JSON.stringify(next)); setSaved(next); setError(''); }
    catch { setError('Sem espaço local para salvar a cena.'); }
  }
  return <section className="v-director">
    <header><Feather/>Direção de cena<button onClick={close} aria-label="Fechar"><X/></button></header>
    <div className="v-columns">
      <div className="v-form">
        <div className="v-line"><select aria-label="Cenas salvas" value="" onChange={e => setDraft(saved[Number(e.target.value)])}>
          <option value="" disabled>Cenas salvas neste computador ({saved.length})</option>
          {saved.map((s,i) => <option value={i} key={s.title}>{s.title}</option>)}
        </select><button onClick={() => setDraft(blank)}><Plus/>Nova</button></div>
        <input aria-label="Título da cena" placeholder="Título da cena" maxLength={70} value={draft.title} onChange={e => setDraft({...draft,title:e.target.value})}/>
        <textarea aria-label="Narração" rows={4} maxLength={600} placeholder="Narração ou fala de personagem" value={draft.text} onChange={e => setDraft({...draft,text:e.target.value})}/>
        <div className="v-art-list">{Object.entries(backdrops).map(([art,label]) =>
          <button key={art} aria-pressed={art===draft.art} title={label} aria-label={label} style={{backgroundImage:'url(/title-bg/'+art+'.jpg)'}}
            onClick={() => setDraft({...draft,art:art as SceneDraft['art']})}/>)}</div>
        {draft.options.map((option,i) => <div key={i} className="v-line">
          <input aria-label={'Escolha '+(i+1)} placeholder={'Escolha '+(i+1)} maxLength={75} value={option}
            onChange={e => setDraft({...draft, options:draft.options.map((s,j)=>i===j?e.target.value:s)})}/>
          <button aria-label="Retirar escolha" onClick={() => setDraft({...draft,options:options.length===2?[]:draft.options.filter((_,j)=>i!==j)})}><Minus/></button>
        </div>)}
        {options.length<4 && <button onClick={() => setDraft({...draft,options:options.length?[...draft.options,'']:['','']})}><Plus/>{options.length?'Outra escolha':'Pedir uma decisão ao grupo'}</button>}
        {options.length>0 && !valid && <p>Preencha o título e use opções diferentes.</p>}
        <div className="v-line">
          <button disabled={!valid} onClick={() => store([draft,...saved.filter(s=>s.title!==draft.title)])}>
            <ScrollText/>{saved.some(s=>s.title===draft.title)?'Atualizar cena':'Salvar cena'}</button>
          {saved.some(s=>s.title===draft.title) && <button title="Remover da lista e manter no editor" onClick={()=>store(saved.filter(s=>s.title!==draft.title))}><Trash2/>Retirar da lista</button>}
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="v-proof"><SceneArt draft={draft}/>
        <button className="v-gold" disabled={!valid || sending || !isConnected || !!sceneView} onClick={async ()=>{
          setSending(true);
          if (await sceneCommand({kind:'open',draft:{...draft,options}})) close();
          else setError('A mesa não recebeu a cena. Confira a conexão e tente de novo.');
          setSending(false);
        }}><Eye/>{sceneView?'Encerre a cena atual':!isConnected?'Aguardando conexão':'Apresentar a todos'}</button>
      </div>
    </div>
  </section>;
}

export function LiveScene({ scene }: { scene: SceneView }) {
  const {role, sceneCommand, isConnected} = useCampaignFields('role','sceneCommand','isConnected');
  const [folded,setFolded] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  async function send(kind:'vote'|'close'|'reveal', index=0) {
    setBusy(true);
    setError(!await sceneCommand(kind==='vote'?{kind,id:scene.id,index}:{kind,id:scene.id}));
    setBusy(false);
  }
  if (folded) return <button className="v-return" onClick={()=>setFolded(false)}><ScrollText size={15}/>{scene.totals?'Ver resultado':scene.title}</button>;
  return <div className="v-stage" data-modal-overlay="true">
    <section className="v-live" aria-label={scene.title}>
      <button className="v-hide" title="Recolher e voltar ao mapa" onClick={()=>setFolded(true)}><Minus/>Mapa</button>
      <SceneArt draft={scene}/>
      {scene.options.length>0 && <div className="v-ballot">
        {scene.options.map((s,i)=><button key={i} disabled={!!scene.totals||role==='gm'||busy||!isConnected} aria-pressed={scene.mine===i}
          onClick={()=>send('vote',i)}>
          {scene.totals && <i style={{width:100*scene.totals[i]/Math.max(1,scene.participation)+'%'}}/>}
          {scene.mine===i?<Check/>:<b>{['I','II','III','IV'][i]}</b>}<span>{s}</span>{scene.totals && <strong>{scene.totals[i]}</strong>}
        </button>)}
      </div>}
      <footer>
        <span aria-live="polite">{!isConnected?'Reconectando…':error?'Tente novamente':scene.options.length?
          (scene.totals?'Resultado':role==='gm'?'Votação secreta':scene.mine!==undefined?'Voto registrado · Pode trocar':'Escolha em segredo')+' · '+scene.participation+(scene.participation===1?' voto':' votos'):''}</span>
        {role==='gm' && <>
          {scene.options.length>0 && !scene.totals && <button disabled={busy||!isConnected} className="v-gold" onClick={()=>send('reveal')}>Revelar votos</button>}
          <button disabled={busy||!isConnected} onClick={()=>send('close')}>Encerrar cena</button>
        </>}
        {role!=='gm' && (!scene.options.length || scene.totals) && <button onClick={()=>setFolded(true)}>Voltar ao mapa</button>}
      </footer>
    </section>
  </div>;
}
