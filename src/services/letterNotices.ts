type Mail = ReadonlyMap<string,{quantity:number}>;
type Notices = {counts:[string,number][];queue:string[]};

export function noticeKey(campaign:string,player:string,hero:string){
  return JSON.stringify(['vigilia:post:1',campaign,player,hero]);
}

export function restoreNotices(key:string):Notices|undefined{
  try{
    const data=JSON.parse(localStorage.getItem(key)||'null');
    if(Array.isArray(data?.counts)&&data.counts.every((pair:unknown)=>Array.isArray(pair)&&
      pair.length===2&&typeof pair[0]==='string'&&Number.isSafeInteger(pair[1])&&pair[1]>0)&&
      Array.isArray(data.queue)&&data.queue.every((id:unknown)=>typeof id==='string'))return data;
  }catch{/* Local storage can be disabled or corrupt. */}
}

export function reconcileNotices(mail:Mail,previous?:Notices):Notices{
  const counts:[string,number][]=[];
  const before=new Map(previous?.counts);
  const queue=new Set(previous?.queue.filter(id=>mail.has(id)));
  for(const [id,{quantity}] of mail){
    counts.push([id,quantity]);
    if(previous&&quantity>(before.get(id)??0))queue.add(id);
  }
  if(previous&&counts.length===before.size&&counts.every(([id,n])=>before.get(id)===n)
    &&queue.size===previous.queue.length)return previous;
  return {counts,queue:[...queue]};
}
