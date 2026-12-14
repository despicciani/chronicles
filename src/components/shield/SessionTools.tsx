import {ClueReceipts} from './ClueReceipts';
import { ClueArtifact } from '../ClueArtifact';
import { AssignedChecks } from './AssignedChecks';
import { useEffect, useState } from 'react';
import { Check, Dices, Eye, Image, LockKeyhole, Mail, ScrollText, Send, Users } from 'lucide-react';
import { useCampaignFields } from '../../context/campaign/useCampaign';
import { searchText } from '../../utils/searchText';
import { FileUploadButton } from '../FileUploadButton';
import { Recipients, useRecipients } from './Recipients';

export function RequestTest({ onClose, initialRecipients }: { onClose: () => void; initialRecipients?: string[] }) {
  const { campaign, requestSkillCheck, activeSkillCheck } = useCampaignFields('campaign', 'requestSkillCheck', 'activeSkillCheck');
  const { skills, attributes } = campaign.compendium;
  const [selected, select] = useState('percepcao');
  const [query, search] = useState('');
  const [dc, setDc] = useState('14');
  const [hidden, hide] = useState(false);
  const [group, setGroup] = useState(false);
  const [individual, setIndividual] = useState(false);
  const assigned = group && individual;
  const audience = useRecipients(campaign.characters, initialRecipients);
  const term = searchText(query);
  const groups = [
    { label: 'Perícias', entries: skills.filter(s => !s.isSavingThrow) },
    { label: 'Resistências', entries: skills.filter(s => s.isSavingThrow) },
    { label: 'Atributos', entries: attributes },
  ].map(g => ({ ...g, entries: g.entries.filter(s => searchText(s.name).includes(term)) }));
  const available = groups.flatMap(g => g.entries);
  const choice = available.find(v => v.id === selected) || available[0];
  return <form className="shield-leaf" onSubmit={e => {
    e.preventDefault();
    if (activeSkillCheck || assigned || !choice || !audience.valid || !dc.trim() || !Number.isFinite(Number(dc))) return;
    requestSkillCheck(choice.id, choice.name, Number(dc), { hideDc: hidden, isGroupCheck: group,
      targetCharacterIds: audience.privateMode ? audience.ids : undefined, targetScopeLabel: audience.privateMode ? audience.names : undefined });
    onClose();
  }}>
    <h3><Dices/>Pedir um teste</h3>
    <div className="shield-test-fields">
      <label hidden={assigned}>Buscar teste<input className="rpg-input" type="search" placeholder="Nome da perícia, resistência ou atributo" value={query} onChange={e => search(e.target.value)}/></label>
      <label hidden={assigned}>Teste<select className="rpg-input" value={choice?.id || ''} onChange={e => select(e.target.value)}>
        {!choice && <option value="">Nenhum resultado</option>}
        {groups.filter(g => g.entries.length).map(g => <optgroup label={g.label} key={g.label}>{g.entries.map(s =>
          <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}
      </select></label>
      <label>Dificuldade (CD)<input className="rpg-input" type="number" required value={dc} onChange={e => setDc(e.target.value)}/></label>
    </div>
    <div className="shield-flags"><label><input type="checkbox" checked={hidden} onChange={e => hide(e.target.checked)}/> Ocultar CD dos jogadores</label>
      <label><input type="checkbox" checked={group} onChange={e => setGroup(e.target.checked)}/> Teste em grupo</label></div>
    {group && <label><input type="checkbox" checked={individual} onChange={e => setIndividual(e.target.checked)}/> Escolher um teste para cada jogador</label>}
    {assigned ? <AssignedChecks initialIds={audience.privateMode ? audience.ids : undefined} dc={dc.trim() ? Number(dc) : NaN} hideDc={hidden} onRequest={onClose}/> : <>
    <Recipients heroes={campaign.characters} audience={audience}/>
    <footer><button className="rpg-btn-primary" disabled={!!activeSkillCheck || !choice || !audience.valid || !dc.trim()}><Dices size={16}/> {activeSkillCheck ? 'Encerre o teste em andamento' : 'Pedir teste'}</button>
      <span>{audience.privateMode ? audience.names || 'Selecione pelo menos um herói.' : 'Todos os jogadores'}</span></footer></>}
  </form>;
}

export function SendClue() {
  const { campaign, sendHandout, resolveAssetUrl, clueReceipts } = useCampaignFields('campaign','sendHandout','resolveAssetUrl','clueReceipts');
  const [title, setTitle] = useState('Carta Lacrada com Cera Carmesim');
  const [body, setBody] = useState('"Encontrem-me à meia-noite atrás da capela em ruínas. Não confiem nos guardas do portão leste."');
  const [image, setImage] = useState('');
  const [presentation, setPresentation] = useState<'letter' | 'engraving'>('letter');
  const [preview, showPreview] = useState(true);
  const [sent, setSent] = useState('');
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const audience = useRecipients(campaign.characters);
  const destination = audience.privateMode ? audience.names : 'toda a mesa';
  useEffect(() => {setSent('');setError('');}, [title, body, image, destination, presentation]);
  return <form className="shield-leaf clue-desk" onSubmit={async e => {
    e.preventDefault();
    if (pending || !audience.valid || !(title.trim() || body.trim() || image.trim())) return;
    setPending(true);setSent('');setError('');
    const problem=await sendHandout({ presentation, title, text: body, imageUrl: image.trim() || undefined, recipientCharacterIds: audience.privateMode ? audience.ids : undefined });
    setPending(false);
    if(problem)setError(problem);else setSent('Pista registrada para '+destination+'.');
  }}>
    <h3><ScrollText/>Enviar uma pista</h3>
    <div className="clue-desk-spread" data-preview={preview}><div className="clue-draft">
    <label>Título<input className="rpg-input" value={title} onChange={e => setTitle(e.target.value)}/></label>
    <label>Mensagem<textarea rows={4} className="rpg-input" value={body} onChange={e => setBody(e.target.value)}/></label>
    <div className="shield-image"><label>Imagem opcional<input className="rpg-input" value={image} onChange={e => setImage(e.target.value)} placeholder="Cole o endereço da imagem"/></label>
      <FileUploadButton label="Carregar imagem" accept="image/*" onUploaded={setImage}/></div>
    <fieldset className="clue-formats"><legend>Apresentação da pista</legend>
      <label><input type="radio" name="clue-presentation" checked={presentation === 'letter'} onChange={() => setPresentation('letter')}/><Mail size={15}/> Carta lacrada</label>
      <label><input type="radio" name="clue-presentation" checked={presentation === 'engraving'} onChange={() => setPresentation('engraving')}/><Image size={15}/> Gravura emoldurada</label>
    </fieldset>
    <button className="shield-preview-button" type="button" aria-expanded={preview} onClick={() => showPreview(!preview)}><Eye size={15}/> {preview ? 'Fechar prévia' : 'Prévia da pista'}</button>
    </div>{preview && <aside className="clue-proof" aria-label="Prévia da pista"><ClueArtifact key={presentation} title={title} text={body} imageUrl={image.trim() ? resolveAssetUrl(image.trim()) : undefined} presentation={presentation}/></aside>}</div>
    <Recipients heroes={campaign.characters} audience={audience}/>
    <footer data-private={audience.privateMode}><button className="rpg-btn-primary" disabled={pending || !audience.valid || !(title.trim() || body.trim() || image.trim())}>{audience.privateMode ? <LockKeyhole size={15}/> : <Send size={15}/>} {audience.privateMode ? 'Enviar pista privada' : 'Enviar para toda a mesa'}</button>
      <span role="status">{sent ? <Check size={14}/> : audience.privateMode ? <LockKeyhole size={14}/> : <Users size={14}/>}
        {pending?'Enviando…':error||sent || (audience.privateMode ? destination || 'Selecione pelo menos um herói.' : 'Todos os jogadores')}</span></footer>
    <ClueReceipts letters={clueReceipts}/>
  </form>;
}
