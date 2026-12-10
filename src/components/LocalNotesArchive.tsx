import { BookOpen, ChevronDown, Feather, Search } from 'lucide-react';
import { useState } from 'react';
import { GrimoireModal } from './GrimoireModal';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { privateNotesPrefix, readLocalNotes } from '../shared/privateNotes';

export function LocalNotesArchive({ onClose }: { onClose: () => void }) {
  const { campaign } = useCampaignFields('campaign');
  const [query, setQuery] = useState('');
  const [archive] = useState(() => {
    try { return readLocalNotes(window.localStorage); }
    catch { return { notes: [], unreadable: 1 }; }
  });
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const search = normalize(query.trim());
  const matches = archive.notes.map(note => {
    const suffix = note.key.slice(privateNotesPrefix.length);
    const [campaignId, heroId] = suffix.split(':');
    const hero = campaign.id === campaignId && campaign.characters.find(c => (c.vaultId || c.id) === heroId);
    const source = campaign.id === campaignId
      ? `${campaign.name} · ${hero ? hero.name : heroId}` : suffix.replace(':', ' · ');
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
    </details>)}
  </GrimoireModal>;
}
