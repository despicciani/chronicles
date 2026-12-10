import { useState } from 'react';
import { Check, ChevronDown, Dices, Flag, Hourglass, Minus, X } from 'lucide-react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { openConfirmDialog } from '../services/dialogs';
import { AssignedChecks } from './shield/AssignedChecks';
import { challengeScore } from '../shared/skillChallenge';
import type { SkillChallenge } from '../shared/types';

const labels = { active: 'Em andamento', won: 'Vitória do grupo', lost: 'Derrota do grupo', closed: 'Encerrado pelo mestre' };

function Score({ challenge }: { challenge: SkillChallenge }) {
  const { successes, failures } = challengeScore(challenge);
  return <div className="challenge-score" aria-live="polite">
    {[{ name:'Sucessos', value:successes, max:challenge.successGoal, Icon:Check },
      { name:'Falhas', value:failures, max:challenge.failureLimit, Icon:X }].map(({name,value,max,Icon}) =>
      <div key={name} className="challenge-track"><span><Icon size={16}/> {name} <b>{value}/{max}</b></span>
        <div aria-hidden="true" className="challenge-gauge"><i style={{width: Math.min(100, 100 * value / Math.max(1,max)) + '%'}}/>
          {max <= 12 && Array.from({length:Math.max(0,max-1)}, (_,i) =>
            <em key={i} style={{left: (i+1)*100/max+'%'}}/>)}</div>
      </div>)}
  </div>;
}

export function SkillChallengePanel({ onRequest }: { onRequest: () => void }) {
  const { campaign, role, runGmCommand, serverUrl, isConnected } = useCampaignFields('campaign', 'role', 'runGmCommand', 'serverUrl', 'isConnected');
  const history = campaign.skillChallenges || [];
  const active = history.find(c => c.status === 'active');
  const gm = role === 'gm';
  const [title, setTitle] = useState('');
  const [dc, setDc] = useState('14');
  const [goal, setGoal] = useState('4');
  const [limit, setLimit] = useState('3');
  const disconnected = Boolean(serverUrl && !isConnected);

  function attempts(c: SkillChallenge) {
    return <ol className="challenge-attempts">{[...c.attempts].reverse().map(a => {
      const verdict = a.decision === 'accepted' ? (a.total >= c.dc ? 'Sucesso' : 'Falha') :
        a.decision === 'ignored' || c.status !== 'active' ? 'Fora do placar' : 'Aguardando mestre';
      const Mark = {Sucesso:Check,Falha:X,'Fora do placar':Minus,'Aguardando mestre':Hourglass}[verdict];
      return <li key={a.rollId} data-verdict={verdict}><span className="challenge-actor"><strong>{a.hero}</strong><small>{a.skill}</small></span>
        <b className="challenge-roll"><Dices size={14}/>{a.total}</b>
        <span className="challenge-verdict"><Mark size={14}/>{verdict}</span>
        {gm && c.status === 'active' && a.decision === 'pending' && <span className="flex gap-2">
          <button className="rpg-btn-primary" onClick={() => runGmCommand({ kind: 'challenge', action: 'accept', id: c.id, rollId: a.rollId })}>Contar</button>
          <button className="rpg-btn-ghost" onClick={() => runGmCommand({ kind: 'challenge', action: 'ignore', id: c.id, rollId: a.rollId })}>Ignorar</button>
        </span>}</li>;
    })}</ol>;
  }

  return <section className="challenge-panel overflow-y-auto min-h-0">
    {active ? <article className="sheet-leaf">
      <header className="challenge-heading"><h3><Flag size={18}/>{active.title}</h3><strong>CD {active.dc}</strong></header><Score challenge={active}/>
      {gm ? <AssignedChecks key={active.id} dc={active.dc} challenge={active} onRequest={onRequest}/>
        : <p>Quando o mestre pedir o teste do seu herói, role na janela de teste em grupo.</p>}
      {disconnected && <p>Reconecte-se à sala para contribuir.</p>}
      {active.attempts.length ? attempts(active) : <p>A primeira rolagem de perícia abre o histórico do grupo.</p>}
      {gm && <button className="rpg-btn-ghost" onClick={async () => {
        if (await openConfirmDialog('Encerrar o desafio e guardar o placar atual?', active.title))
          await runGmCommand({ kind: 'challenge', action: 'close', id: active.id });
      }}>Encerrar desafio</button>}
    </article> : gm ? <form className="sheet-leaf" onSubmit={e => {
      e.preventDefault();
      if (title.trim()) void runGmCommand({ kind: 'challenge', action: 'start', id: 'challenge-' + Date.now() + '-' + Math.random().toString(36).slice(2),
        title: title.trim(), dc: Number(dc), successGoal: Number(goal), failureLimit: Number(limit) });
    }}><h3><Flag size={18}/>Novo desafio de perícia</h3>
      <label>O que o grupo precisa fazer?<input required maxLength={100} className="rpg-input" placeholder="Atravessar a ponte antes que ela desabe" value={title} onChange={e => setTitle(e.target.value)} /></label>
      <div className="challenge-fields">
        <label>Dificuldade (CD)<input className="rpg-input" type="number" min={1} max={99} required value={dc} onChange={e => setDc(e.target.value)}/></label>
        <label>Sucessos para vencer<input className="rpg-input" type="number" min={1} max={99} required value={goal} onChange={e => setGoal(e.target.value)}/></label>
        <label>Falhas até a derrota<input className="rpg-input" type="number" min={1} max={99} required value={limit} onChange={e => setLimit(e.target.value)}/></label>
      </div><button className="rpg-btn-primary" disabled={!title.trim() || disconnected}>Iniciar desafio</button>
    </form> : <p>Nenhum desafio de perícia em andamento.</p>}
    {history.filter(c => c.status !== 'active').map(c => <details className="sheet-leaf" key={c.id}>
      <summary><Hourglass size={15}/> <strong>{c.title}</strong><small>{labels[c.status]}</small><ChevronDown size={14}/></summary>
      <p>CD {c.dc}</p><Score challenge={c}/>{attempts(c)}</details>)}
  </section>;
}
