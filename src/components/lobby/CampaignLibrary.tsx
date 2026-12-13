import { History, ArrowRight, BookOpen, Clock3, Search, Trash2, Users, X } from 'lucide-react';
import { useState } from 'react';
import type { CampaignSummary } from '../../shared/types';

interface Props {
  campaigns: CampaignSummary[];
  coverFor: (campaign: CampaignSummary) => string;
  opening: string | null;
  onOpen: (id: string) => void;
  onDelete: (campaign: CampaignSummary) => void;
}

const archiveDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const searchable = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');

export function CampaignLibrary({ campaigns, coverFor, opening, onOpen, onDelete }: Props) {
  const [query, setQuery] = useState('');
  const term = searchable(query.trim());
  const matches = campaigns.filter(campaign => searchable(campaign.name + ' ' + campaign.gmName).includes(term));
  return <section className="campaign-library" aria-label="Campanhas salvas">
    {(campaigns.length > 1 || query) && <div className="campaign-library-search">
      <Search size={16} aria-hidden="true"/>
      <input aria-label="Buscar campanha ou mestre" placeholder="Buscar campanha ou mestre" value={query}
        onChange={event => setQuery(event.target.value)}/>
      {query && <button type="button" aria-label="Limpar busca" onClick={() => setQuery('')}><X size={16}/></button>}
    </div>}
    {matches.length === 0 && <p role="status">Nenhuma mesa encontrada para “{query}”.</p>}
    {matches.map(campaign => {
      const saved = Date.parse(campaign.updatedAt);
      return <article key={campaign.id} className="campaign-volume">
        <div className="campaign-cover"><img src={coverFor(campaign)} alt=""/><BookOpen size={20}/></div>
        <div className="campaign-imprint">
          <p>Mestre · {campaign.gmName}</p>
          <h3>{campaign.name}</h3>
          {campaign.recovered&&<p role="status" style={{color:'#f1c784',display:'flex',alignItems:'center',gap:6}}>
            <History size={15}/> Cópia anterior recuperada. Confira o último turno.
          </p>}
          {campaign.description && <p className="campaign-synopsis">{campaign.description}</p>}
          <div className="campaign-record">
            <span><Users size={14}/>{campaign.characterCount} {campaign.characterCount === 1 ? 'herói' : 'heróis'}</span>
            {Number.isFinite(saved) && <time dateTime={campaign.updatedAt}><Clock3 size={14}/>Salva em {archiveDate.format(saved)}</time>}
          </div>
          <div className="campaign-volume-actions">
            <button className="rpg-btn-primary" type="button" disabled={!!opening} onClick={() => onOpen(campaign.id)}>
              {opening === campaign.id ? 'Abrindo…' : 'Continuar mesa'}<ArrowRight size={15}/>
            </button>
            {campaigns.length > 1 && <button className="campaign-delete" type="button" title={'Excluir ' + campaign.name}
              aria-label={'Excluir ' + campaign.name} disabled={!!opening} onClick={() => onDelete(campaign)}><Trash2 size={15}/></button>}
          </div>
        </div>
      </article>;
    })}
  </section>;
}

