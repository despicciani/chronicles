import { TokenPortrait } from '../TokenPortrait';
import { useState } from 'react';
import { Dices } from 'lucide-react';
import { useCampaignFields } from '../../context/campaign/useCampaign';
import type { SkillChallenge } from '../../shared/types';

export function AssignedChecks({ initialIds, dc, challenge, hideDc, onRequest }: {
  initialIds?: string[]; dc: number; challenge?: SkillChallenge; hideDc?: boolean; onRequest: () => void;
}) {
  const { campaign, requestSkillCheck, activeSkillCheck, isConnected } =
    useCampaignFields('campaign', 'requestSkillCheck', 'activeSkillCheck', 'isConnected');
  const [choices, setChoices] = useState<Record<string, string>>(() => Object.fromEntries((initialIds || []).map(id => [id, campaign.compendium.skills.find(s => s.id === 'percepcao')?.id || campaign.compendium.attributes[0]?.id || ''])));
  const heroes = campaign.characters.filter(hero => hero.ownerPlayerId);
  const { attributes, skills } = campaign.compendium;
  const groups = [{ label: 'Atributos', tests: attributes }, { label: 'Perícias', tests: skills.filter(s => !s.isSavingThrow) },
    { label: 'Resistências', tests: skills.filter(s => s.isSavingThrow) }];
  const validIds = new Set(groups.flatMap(g => g.tests.map(t => t.id)));
  const targets = heroes.filter(h => validIds.has(choices[h.id]));
  const send = () => {
    if (!targets.length || !isConnected || activeSkillCheck || !Number.isFinite(dc)) return;
    requestSkillCheck('', challenge?.title || 'Testes individuais', dc, {
      assignments: Object.fromEntries(targets.map(h => [h.id, choices[h.id]])),
      targetCharacterIds: targets.map(h => h.id), challengeId: challenge?.id, isGroupCheck: true, hideDc,
    });
    onRequest();
  };
  return <fieldset className="assigned-tests"><legend>Teste de cada jogador</legend>
    {heroes.map(hero => <label key={hero.id}><span className="assigned-hero"><TokenPortrait name={hero.name} imageUrl={hero.portraitUrl} frameStyle={hero.tokenFrameStyle} playerColor={hero.playerColor || hero.tokenColor} sizePx={30}/><span><strong>{hero.name}</strong><small>{hero.playerName}</small></span></span>
      <select className="rpg-input" aria-label={'Teste de ' + hero.name} value={choices[hero.id] || ''}
        onChange={e => setChoices(prev => ({ ...prev, [hero.id]: e.target.value }))}>
        <option value="">Fora deste pedido</option>
        {groups.map(g => <optgroup key={g.label} label={g.label}>{g.tests.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}</optgroup>)}
      </select></label>)}
    {!heroes.length && <p>Vincule um herói a um jogador para pedir a rolagem dele.</p>}
    {activeSkillCheck && <p>Encerre o pedido atual na janela de testes para iniciar outro.</p>}
    {!isConnected && <p>Conecte a mesa para enviar os pedidos aos jogadores.</p>}
    <button type="button" className="rpg-btn-primary" disabled={!targets.length || !isConnected || !!activeSkillCheck || !Number.isFinite(dc)} onClick={send}>
      <Dices size={15}/> Pedir rolagens ({targets.length})</button>
  </fieldset>;
}
