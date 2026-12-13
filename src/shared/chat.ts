import type {Character,ChatMessageEntry,ConnectedPlayerInfo} from './types';

export type ChatDestination = {key:string;name:string;label:string;aliases:string[];playerId?:string};
const clean=(s:string)=>s.trim().toLocaleLowerCase('pt-BR');
export function audience(players:ConnectedPlayerInfo[],heroes:Character[],self:string,gm:boolean,master?:string){
  const result:ChatDestination[]=[];
  if(!gm)result.push({key:'gm',name:'Mestre',label:'Mestre',aliases:['gm','mestre',master||'Mestre']});
  const seen=new Set([self,...players.filter(p=>p.role==='gm').map(p=>p.playerId)]);
  for(const p of players){
    if(!p.playerId||p.role==='gm'||seen.has(p.playerId))continue;
    seen.add(p.playerId);
    const owned=heroes.filter(c=>c.ownerPlayerId===p.playerId);
    const current=owned.find(c=>c.id===p.characterId)||owned[0];
    const name=current?.name||p.characterName||p.playerName;
    if(!name)continue;
    result.push({key:'player:'+p.playerId,playerId:p.playerId,name,
      label:p.playerName&&p.playerName!==name?name+' · '+p.playerName:name,
      aliases:[name,p.playerName,...owned.map(h=>h.name)].filter(Boolean)});
  }
  for(const hero of heroes){
    const id=hero.ownerPlayerId;
    if(!id||seen.has(id))continue;
    seen.add(id);
    result.push({key:'player:'+id,playerId:id,name:hero.name,label:hero.name+' · offline',
      aliases:heroes.filter(h=>h.ownerPlayerId===id).map(h=>h.name)});
  }
  const counts=new Map<string,number>();
  for(const d of result)counts.set(clean(d.label),(counts.get(clean(d.label))||0)+1);
  return result.map(d=>counts.get(clean(d.label))!>1&&d.playerId?
    {...d,label:d.label+' · '+d.playerId.slice(-5)}:d);
}

export type ChatPlan={text:string;whisper:boolean;to?:ChatDestination;error?:string;say?:boolean};
export function planMessage(raw:string,hasImage:boolean,options:ChatDestination[],selection='',explicitName=''):ChatPlan{
  let text=raw.trim();
  const say=/^\/(falar|fala|say|s)\s+/i.test(text);
  if(say)text=text.replace(/^\/(falar|fala|say|s)\s+/i,'').trim();
  const command=/^\/(w|whisper|sussurro)(?=\s|$)/i.test(text);
  if(!command&&!selection&&!explicitName.trim())return {text,whisper:false,say};
  const fail=(error:string):ChatPlan=>({whisper:true,text,error});
  let name=explicitName.trim();
  if(command){
    const match=text.match(/^\/(?:w|whisper|sussurro)\s+(?:"([^"]+)"|([^"\s]+))(?:\s+([\s\S]+))?$/i);
    if(!match)return fail('Use /w "Nome completo" mensagem ou escolha o destinatário.');
    name=(match[1]||match[2]).trim();
    text=(match[3]||'').trim();
    if(!name||(!text&&!hasImage))return fail('Falta o nome ou a mensagem do sussurro.');
  }
  const chosen=options.find(d=>d.key===selection);
  if(selection&&!chosen)return fail('Destinatário indisponível. Escolha novamente.');
  const possible=options.filter(d=>d.aliases.some(alias=>clean(alias)===clean(name)));
  if(command&&chosen&&!possible.includes(chosen))return fail('O comando e o destinatário selecionado não coincidem.');
  if(!chosen&&possible.length>1)return fail('Nome repetido. Escolha a pessoa na lista.');
  const to=chosen||possible[0];
  if(!to)return fail('Destinatário desconhecido. Confira o nome ou use a lista.');
  return {whisper:true,to,text};
}

// A newly assigned hero must never inherit the previous player's conversations.
export function visibleMessage(m:ChatMessageEntry,playerId?:string,gm=false){
  return !m.isWhisper||gm||!!playerId&&(m.senderPlayerId===playerId||m.recipientPlayerId===playerId);
}

// An actor speaking through a token still belongs to the same private conversation.
export function whisperPair(m:ChatMessageEntry){
  if(!m.isWhisper)return;
  const from=m.senderRole==='gm'?'gm':m.senderPlayerId&&'player:'+m.senderPlayerId;
  const to=m.recipientPlayerId?'player:'+m.recipientPlayerId:m.recipientName==='Mestre'?'gm':undefined;
  if(!from||!to||from===to)return;
  return [from,to].sort();
}

export function whisperThreads(messages:ChatMessageEntry[],options:ChatDestination[],id:string,gm:boolean,pending?:ReadonlySet<string>){
  const self=gm?'gm':'player:'+id;
  const labels=new Map(options.map(o=>[o.key,o.label]));
  const label=(k:string)=>labels.get(k)??(k==='gm'?'Mestre':'Ausente · '+k.slice(-5));
  const result=new Map<string,{key:string;name:string;reply?:string;right:string;count:number;unread:number}>();
  for(let i=messages.length-1;i>=0;i--){
    const m=messages[i];
    if(!visibleMessage(m,id,gm))continue;
    const pair=whisperPair(m);
    if(!pair)continue;
    const key=JSON.stringify(pair);
    const thread=result.get(key);
    const unread=pending?.has(m.id)?1:0;
    if(thread){thread.count++;thread.unread+=unread;continue}
    const other=pair.includes(self)?pair.find(k=>k!==self):undefined;
    result.set(key,{key,name:other?label(other):pair.map(label).join(' ↔ '),
      reply:other&&labels.has(other)?other:undefined,right:other?self:pair[1],count:1,unread});
  }
  return result;
}
