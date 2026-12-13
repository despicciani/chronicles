import type {TokenSpeechEvent} from './types';

export const reactions=['alert','question','thinking','combat','skull','heart'] as const;
export const speechDuration=(line:TokenSpeechEvent)=>line.text?
  Math.min(10500,Math.max(3400,1600+line.text.length*62)):2900;
export const voiceKey=(e:TokenSpeechEvent)=>JSON.stringify([e.mapId,e.tokenId,e.text?'line':'reaction']);
export type SpeechQueue=Record<string,TokenSpeechEvent[]>;

export function enqueueVoice(queue:SpeechQueue,line:TokenSpeechEvent):SpeechQueue{
  const key=voiceKey(line);
  const existing=queue[key]||[];
  if(existing.some(e=>e.id===line.id))return queue;
  // Keep the current sentence readable during bursts. Gestures use a separate channel.
  const next=!line.text?[line]:existing.length>=6?[existing[0],...existing.slice(-4),line]:[...existing,line];
  return {...queue,[key]:next};
}
export function advanceVoice(queue:SpeechQueue,key:string,id:string){
  if(queue[key]?.[0]?.id!==id)return queue;
  const next={...queue};
  if(next[key].length>1)next[key]=next[key].slice(1);
  else delete next[key];
  return next;
}

export const voiceHistoryLimit=30;
export function recentSpeech<T extends {id:string}>(previous:T[],incoming:T[]):T[]{
  const result:T[]=[];
  const included=new Set<string>();
  for(const line of [...incoming,...previous]){
    if(included.has(line.id))continue;
    result.push(line);
    included.add(line.id);
    if(result.length===voiceHistoryLimit)break;
  }
  return result;
}
