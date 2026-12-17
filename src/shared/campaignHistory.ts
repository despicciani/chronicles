export type Segment={stream:string;session:string;started:number;campaign?:string;links:string[];partial:boolean};

// Legacy recordings have no campaign field. Map and hero hashes use a per-campaign salt.
export function campaignGroups(index:Segment[],selected:string){
  const first=index.find(s=>s.stream===selected);
  if(!first)return [];
  const included=new Set([first]),links=new Set(first.links),sessions=new Set([first.session]);
  let campaign=first.campaign,changed=true;
  while(changed){
    changed=false;
    for(const s of index){
      if(included.has(s))continue;
      if(campaign&&s.campaign&&campaign!==s.campaign)continue;
      if(!(campaign&&campaign===s.campaign)&&!sessions.has(s.session)&&!s.links.some(k=>links.has(k)))continue;
      campaign??=s.campaign;
      included.add(s);sessions.add(s.session);
      for(const key of s.links)links.add(key);
      changed=true;
    }
  }
  const groups=new Map<string,Segment[]>();
  for(const s of [...included].sort((a,b)=>a.started-b.started)){
    if(!groups.has(s.session))groups.set(s.session,[]);
    groups.get(s.session)!.push(s);
  }
  return [...groups.values()];
}
