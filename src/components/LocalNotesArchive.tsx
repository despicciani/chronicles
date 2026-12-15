import {useNotebook} from './useNotebook';
import {newNote} from '../shared/notebook';
import { Copy, BookOpen, ChevronDown, Feather, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GrimoireModal } from './GrimoireModal';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { privateNotesPrefix, readLocalNotes } from '../shared/privateNotes';

export function LocalNotesArchive({ onClose }: { onClose: () => void }) {
  const {campaign,myCharacter,role}=useCampaignFields('campaign','myCharacter','role');
  const {key,book,store}=useNotebook(campaign.id,role==='player'?myCharacter:undefined);
  const [query, setQuery] = useState('');
  const [archive,setArchive] = useState(() => {
    try { return readLocalNotes(window.localStorage); }
    catch { return { notes: [], unreadable: 1 }; }
  });
  const [issue,setIssue]=useState('');
  useEffect(()=>{
    const notes=window.legacyLibrary?.notes;
    if(!notes)return;
    let active=true;
    notes().then(rows=>{
      if(!active)return;
      if('error' in rows)throw Error();
      const extra=new Map<string,string>();
      for(const {key,data} of rows){
        if(!key.startsWith(privateNotesPrefix+'Vigília:'))continue;
        try{
          if(localStorage.getItem(key)===null)localStorage.setItem(key,data);
        }catch{
          extra.set(key,data);
          setIssue('Sem espaço para guardar a cópia. As notas da Vigília continuam disponíveis na origem.');
        }
      }
      const local=readLocalNotes(localStorage);
      const keys=[...extra.keys()];
      const more=readLocalNotes({length:keys.length,key:i=>keys[i],getItem:k=>extra.get(k)??null});
      setArchive({notes:[...local.notes,...more.notes],unreadable:local.unreadable+more.unreadable});
    }).catch(()=>{if(active)setIssue('Não foi possível consultar a Vigília. Feche a edição experimental e reinicie o Chronicles.');});
    return ()=>{active=false;};
  },[]);
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const search = normalize(query.trim());
  const matches = archive.notes.map(note => {
    const suffix = note.key.slice(privateNotesPrefix.length);
    const current=suffix.startsWith(campaign.id+':');
    const heroId=current?suffix.slice(campaign.id.length+1):'';
    const hero = current && campaign.characters.find(c => (c.vaultId || c.id) === heroId);
    const source = current
      ? `${campaign.name} · ${hero ? hero.name : heroId}` : suffix.replace(/^Vigília:(.*):[a-f0-9]{24}$/, 'Vigília · $1').replace(':', ' · ');
    return { ...note, source };
  }).filter(note => normalize([note.title, note.content, note.source].join(' ')).includes(search));
  return <GrimoireModal title="Anotações antigas" icon={<BookOpen size={18}/>} size="lg"
    subtitle="Consulta aos cadernos privados salvos neste perfil." onClose={onClose} bodyClassName="archive-folio">
    <label className="archive-search">
      <Search size={16} aria-hidden="true"/>
      <input autoFocus type="search" aria-label="Buscar nas anotações" value={query}
        onChange={e => setQuery(e.target.value)} placeholder="Buscar por palavra, título ou origem"
        className="rpg-input w-full"/>
      <output aria-live="polite">{matches.length} {matches.length === 1 ? 'nota' : 'notas'}</output>
    </label>
    {issue&&<p role="status">{issue}</p>}
    {archive.unreadable > 0 && <p role="status">Parte do armazenamento local não pôde ser lida.</p>}
    {!matches.length && <p>{search ? 'Nenhuma anotação corresponde à busca.' : 'Nenhuma anotação salva neste perfil.'}</p>}
    {matches.map(note => <details key={note.key + ':' + note.index} className="archive-leaf">
      <summary>
        <Feather size={16} aria-hidden="true"/><span>{note.title}</span>
        <small>{note.updatedAt ? new Date(note.updatedAt).toLocaleDateString('pt-BR') : ''}</small>
        <ChevronDown size={14} aria-hidden="true"/>
      </summary>
      <p className="mt-2 text-xs text-stone-400 break-all">Origem · {note.source}</p>
      <p className="mt-3 whitespace-pre-wrap break-words select-text">{note.content || 'Aba sem texto.'}</p>
      {key&&note.key!==key&&myCharacter&&(
        book.notes.some(n=>n.title===note.title&&n.content===note.content)
        ? <p role="status" className="text-xs">Já está no caderno de {myCharacter.name}.</p>
        : book.problem?<p role="status">Confira a gravação do seu caderno antes de copiar.</p>
        : <button type="button" className="archive-copy" onClick={()=>store.append([newNote(note.title,note.content)])}>
          <Copy/>Copiar para {myCharacter.name}</button>)}
    </details>)}
  </GrimoireModal>;
}
