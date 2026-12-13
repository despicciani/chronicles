import {useRef,useState} from 'react';
import {EyeOff,MessageCircle,Trash2} from 'lucide-react';
import type {TacticalMap} from '../../shared/types';
import {useCampaignFields} from '../../context/campaign/useCampaign';

type Line={tokenId:string;monsterId:string;text:string};
function read(key:string):Line[]{
  try{
    const lines=JSON.parse(localStorage.getItem(key)||'[]');
    return Array.isArray(lines)?lines.filter(l=>typeof l?.tokenId==='string'&&typeof l.monsterId==='string'&&
      typeof l.text==='string'&&l.text.trim()&&l.text.length<=140):[];
  }catch{return []}
}

export function useEntranceLines(key:string,map:TacticalMap){
  const {emitTokenSpeech,showTacticalAlert}=useCampaignFields('emitTokenSpeech','showTacticalAlert');
  const [lines,setLines]=useState(()=>read(key));
  const [pending,send]=useState('');
  const [discard,ask]=useState('');
  const latest=useRef(lines);
  const lock=useRef(false);
  function replace(next:Line[]){
    latest.current=next;setLines(next);
    try{localStorage.setItem(key,JSON.stringify(next))}
    catch{showTacticalAlert('A alteração das falas só vale até fechar este mapa.')}
  }
  function keep(line:Line){
    replace([...latest.current.filter(l=>l.tokenId!==line.tokenId),line]);
  }
  const entries=lines.map(line=>({line,token:map.tokens.find(t=>t.id===line.tokenId&&t.referenceId===line.monsterId&&t.type==='monster')}));
  function forget(line:Line){
    replace(latest.current.filter(l=>l!==line));ask('');
  }
  const render=({line,token}:typeof entries[number])=><div className="rank-line" key={line.tokenId}>
    <strong>{token?.name||'Criatura ausente'}</strong>
    <p>{line.text}</p>
    <div>
      {discard===line.tokenId?<button disabled={!!pending} onClick={()=>forget(line)}>Excluir fala</button>:
        <button disabled={!token||token.isHidden||!!pending} onClick={()=>{
          if(!token||token.isHidden||lock.current)return;
          lock.current=true;send(line.tokenId);
          emitTokenSpeech({mapId:map.id,tokenId:token.id,speakerName:token.name,color:token.color,text:line.text},ok=>{
            lock.current=false;send('');
            if(ok)forget(line);
            else showTacticalAlert('Fala sem confirmação. Confira o mapa antes de repetir.');
          });
        }}>{token?.isHidden?<EyeOff/>:<MessageCircle/>}{token?.isHidden?'Aguarda revelação':pending===line.tokenId?'Enviando…':'Falar no mapa'}</button>}
      <button title="Descartar fala" disabled={!!pending} onClick={()=>ask(discard===line.tokenId?'':line.tokenId)}>
        {discard===line.tokenId?'Cancelar':<Trash2/>}
      </button>
    </div>
  </div>;
  return {keep,entries,render};
}
