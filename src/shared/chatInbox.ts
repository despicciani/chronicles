import type {ChatMessageEntry} from './types';

export type ChatInbox={messages:ChatMessageEntry[];unread:Set<string>};
export const emptyInbox=():ChatInbox=>({messages:[],unread:new Set()});

function retain(messages:ChatMessageEntry[],pending:Set<string>):ChatInbox{
  const kept=messages.slice(-150);
  return {messages:kept,unread:new Set(kept.filter(m=>pending.has(m.id)).map(m=>m.id))};
}

export function receiveChat(state:ChatInbox,msg:ChatMessageEntry,own:boolean){
  if(state.messages.some(m=>m.id===msg.id))return state;
  const pending=new Set(state.unread);
  if(!own)pending.add(msg.id);
  return retain([...state.messages,msg],pending);
}

export function readChat(state:ChatInbox,ids:string[]){
  if(!ids.some(id=>state.unread.has(id)))return state;
  const unread=new Set(state.unread);
  ids.forEach(id=>unread.delete(id));
  return {...state,unread};
}

// A campaign snapshot can lag behind the live chat. Keep the live suffix after
// the latest shared message, without recycling expired entries to the end.
export function hydrateChat(state:ChatInbox,history:ChatMessageEntry[]){
  const known=new Map(history.map(m=>[m.id,m]));
  let overlap=state.messages.length-1;
  while(overlap>=0&&!known.has(state.messages[overlap].id))overlap--;
  const suffix=state.messages.slice(overlap+1);
  return retain([...known.values(),...suffix],state.unread);
}
