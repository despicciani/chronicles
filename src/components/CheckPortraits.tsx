import {challengeScore} from '../shared/skillChallenge';
import {useState} from 'react';
import { Check, Clock, X, WifiOff } from 'lucide-react';
import type { ConnectedPlayerInfo, Character, SkillCheckRequest,SkillChallenge } from '../shared/types';
import { TokenPortrait } from './TokenPortrait';

export function CheckPortraits({ heroes, results, testLabel, revealOutcome, ownId, players, excuse, challenge, checkId, decide }: {
  challenge?:SkillChallenge;checkId?:string;decide?:(rollId:string,action:'accept'|'ignore')=>void;
  players?:ConnectedPlayerInfo[]; excuse?:(id:string)=>void;
  heroes: Character[]; results: SkillCheckRequest['results']; testLabel: (id: string) => string;
  revealOutcome: boolean; ownId?: string;
}) {
  const [confirm,ask]=useState<string>();
  const ids = [...new Set([...heroes.map(h => h.id), ...results.map(r => r.characterId)])];
  return <ul className="check-portraits" aria-label="Rolagens dos participantes" aria-live="polite">
    {ids.map(id => {
      const hero = heroes.find(h => h.id === id);
      const roll = results.find(r => r.characterId === id);
      const name = hero?.name || roll?.characterName || '';
      const attempt=challenge?.attempts.find(a=>a.rollId===checkId+'/'+id);
      const away=players&&hero?.ownerPlayerId&&!players.some(p=>!p.inLobby&&p.role==='player'&&
        p.playerId===hero.ownerPlayerId&&p.characterId===id);
      const state = !roll ? 'pending' : !revealOutcome ? 'rolled' : roll.passed ? 'pass' : 'fail';
      return <li key={id} data-state={state}>
        <div className="check-likeness">
          <TokenPortrait name={name} imageUrl={hero?.portraitUrl} frameStyle={hero?.tokenFrameStyle}
            playerColor={hero?.playerColor || roll?.playerColor || '#bca98b'} sizePx={40}/>
          {roll && <b className="check-die" aria-label={'Total '+roll.total}
            title={roll.d20 != null ? 'd20 natural: '+roll.d20+' · Total: '+roll.total : 'Total da rolagem'}>{roll.total}</b>}
        </div>
        <strong>{name}{id === ownId && ' (você)'}</strong><small>{testLabel(id)}</small>
        <span>{!roll&&away?<><WifiOff size={11}/> Fora da mesa</>:state === 'pending' ? <><Clock size={11}/> Aguarda</> : state === 'rolled' ? 'Rolou' :
          state === 'pass' ? <><Check size={12}/> Sucesso</> : <><X size={12}/> Falha</>}</span>
        {attempt&&attempt.decision==='pending'&&decide&&<div className="check-excuse">
          <button type="button" title={'Contar o teste de '+name} onClick={()=>decide(attempt.rollId,'accept')}>Contar</button>
          <button type="button" title={'Ignorar o teste de '+name} aria-label={'Ignorar o teste de '+name} onClick={()=>decide(attempt.rollId,'ignore')}><X size={13}/></button>
        </div>}
        {attempt&&attempt.decision!=='pending'&&<small>{attempt.decision==='accepted'?'No placar':'Fora do placar'}</small>}
        {!roll&&excuse&&(confirm===id?<div className="check-excuse">
          <button type="button" onClick={()=>{ask(undefined);excuse(id);}} aria-label={'Confirmar dispensa de '+name}>Confirmar</button>
          <button type="button" onClick={()=>ask(undefined)} aria-label="Cancelar dispensa"><X size={12}/></button>
        </div>:<button className="check-skip" type="button" aria-label={'Dispensar '+name}
          title="Retirar deste pedido sem contar como falha" onClick={()=>ask(id)}>Dispensar</button>)}
      </li>;
    })}
  </ul>;
}

export function GroupProgress({request,total,challenge}:{
  request:SkillCheckRequest;total:number;challenge?:SkillChallenge;
}){
  if(request.challengeId&&!challenge)return null;
  const {successes,failures}=challenge?challengeScore(challenge):{
    successes:request.results.filter(r=>r.passed).length,
    failures:request.results.filter(r=>!r.passed).length
  };
  const goal=challenge?.successGoal??Math.ceil(total/2);
  const needed=goal-successes;
  const done=!challenge&&request.results.length===total;
  const title=done?(needed<=0?'Sucesso do grupo':'Falha do grupo'):
    needed<=0?'Meta atingida':needed===1?'Falta 1 sucesso':'Faltam '+needed+' sucessos';
  return <div className="check-progress" role="status" data-result={done?(needed<=0?'won':'lost'):'open'}>
    <strong>{title}</strong>
    <small>{challenge?'Falhas '+failures+'/'+challenge.failureLimit:'Meta de 50%'}</small>
    <div aria-hidden="true">{Array.from({length:Math.min(goal,16)},(_,i)=>
      <i key={i} data-lit={(i+1)*goal<=successes*Math.min(goal,16)}/>)}</div>
    <b>{challenge?successes+'/'+goal:successes+' de '+total}</b>
  </div>;
}
