export type Metrics = {
  uses:number; attacks:number; hits:number; crits:number; damage:number; healing:number;
  absorbed:number; received:number; restored:number; passed:number; failed:number;
};
export type StatLine = Metrics & {id:string;name:string;owner?:string;xp:number;gold:number;d20Count:number;d20Sum:number;twenties:number;ones:number;level?:number};
export type SessionStats = ReturnType<ReturnType<typeof createSessionStats>['finish']>;
export type Titles = Record<string,string>;

// Also serialized into the SQLite worker. Keep all runtime dependencies inside this function.
export function createSessionStats(){
  const blank=():Metrics=>({uses:0,attacks:0,hits:0,crits:0,damage:0,healing:0,absorbed:0,received:0,restored:0,passed:0,failed:0});
  const total=blank(),heroes=new Map<string,StatLine>(),skills=new Map<string,StatLine>();
  const tokens=new Map<string,string>(),initial=new Map<string,{gold:number;xp:number}>();
  const actions=new Map<string,{owner?:string;skill:string;attack:boolean;hit:boolean;crit:boolean}>();
  const impacts=new Map<string,{event?:string;target?:string;hp:number;temp:number;revision:number}>();
  const saves=new Map<string,{owner?:string;passed:boolean}>(),rolls=new Map<string,{owner?:string;values:number[]}>();
  let events=0,elapsed=0,since:number|undefined,last=0,complete=false;
  const line=(id:string,owner?:string):StatLine=>({...blank(),id,name:'',owner,xp:0,gold:0,d20Count:0,d20Sum:0,twenties:0,ones:0});
  // A disconnected stream has no final pause. Never charge its offline interval.
  function boundary(){
    elapsed+=Math.max(0,last-(since??last));since=undefined;
    tokens.clear();initial.clear();
  }
  function add({kind,data:d,at,map}:{kind:string;data:any;at:number;map?:string}){
    events++;last=at;
    if(kind==='start'||kind==='resume'){
      since=at;
      initial.clear();
    }
    if(kind==='end'||kind==='pause'){
      elapsed+=Math.max(0,at-(since??at));since=undefined;complete=kind==='end';
    }
    if(!d)return;
    if(kind==='snapshot'||kind==='delta'){
      if(kind==='snapshot')tokens.clear();
      for(const [path,v] of Object.entries<any>(d)){
        if(path.startsWith('hero/')&&v){
          const id=path.slice(5),h=heroes.get(id)??line(id);
          if(!Number.isFinite(initial.get(id)?.xp))initial.set(id,{xp:(v.xp??0)-h.xp,gold:(v.gold??0)-h.gold});
          h.xp=(v.xp??0)-initial.get(id)!.xp;h.gold=(v.gold??0)-initial.get(id)!.gold;h.level=v.level;
          heroes.set(id,h);
        }
        if(path.startsWith('actor/')||path.includes('/token/')){
          const key=path.startsWith('actor/')?path.slice(6):path;
          const id=v?.hero??(v?.type==='character'?v.ref:undefined);
          if(id)tokens.set(key,id);else tokens.delete(key);
        }
      }
      return;
    }
    if(!d.id)return;
    const actor=(token:string)=>tokens.get('map/'+(d.map??map)+'/token/'+token)??tokens.get(token);
    if(kind==='roll'){
      // The roll receipt is authoritative. Duel phases and save prompts can repeat the same die.
      const values=Array.isArray(d.faces)?d.faces:[d.natural];
      rolls.set(d.id,{owner:d.hero,values:values.filter((n:number)=>Number.isInteger(n)&&n>=1&&n<=20)});
    }
    if(kind==='duel'||kind==='duel.close'){
      if(d.phase==='ready-attack'||d.phase==='rolling-attack')return;
      const attack=typeof d.hit==='boolean' && (Number.isFinite(d.attack)||Number.isFinite(d.natural));
      if(!attack&&!d.applied)return;
      actions.set(d.id,{owner:d.hero??actor(d.actor),skill:d.ability||d.action||d.weapon||d.id,
        attack,hit:attack&&d.hit,crit:attack&&d.hit&&!!d.critical});
    }
    if(kind==='save'){
      for(const t of d.targets??[])if(t.status==='passed'||t.status==='failed'){
        saves.set(d.id+'/'+t.token,{owner:actor(t.token),passed:t.status==='passed'});
        if(d.kind==='aoe')actions.set(d.id,{owner:d.hero??actor(d.source),skill:d.action||'area',attack:false,hit:false,crit:false});
      }
    }
    if(kind==='outcome'&&!d.correction){
      const v=d.impact??d;
      if(!Number.isFinite(v.hpChange)&&!Number.isFinite(v.tempChange))return;
      const revision=v.revision??0;
      if((impacts.get(d.id)?.revision??-1)>revision)return;
      impacts.set(d.id,{event:d.event,target:d.hero??actor(d.target),hp:v.hpChange||0,temp:v.tempChange||0,revision});
    }
  }
  function finish(labels:Titles={}){
    const bump=(key:keyof Metrics,n:number,owner?:string,skill?:StatLine)=>{
      total[key]+=n;
      const h=owner&&heroes.get(owner);
      if(h)h[key]+=n;
      if(skill)skill[key]+=n;
    };
    const technique=(a:{owner?:string;skill:string})=>{
      const key=(a.owner||'-')+'/'+a.skill;
      if(!skills.has(key))skills.set(key,line(a.skill,a.owner));
      return skills.get(key)!;
    };
    for(const a of actions.values()){
      const s=technique(a);
      bump('uses',1,a.owner,s);
      if(a.attack)bump('attacks',1,a.owner,s);
      if(a.hit)bump('hits',1,a.owner,s);
      if(a.crit)bump('crits',1,a.owner,s);
    }
    for(const t of saves.values())bump(t.passed?'passed':'failed',1,t.owner);
    let unattributed=0;
    for(const v of impacts.values()){
      const a=v.event?actions.get(v.event):undefined,s=a?technique(a):undefined;
      if(!a?.owner||!heroes.has(a.owner))unattributed+=Math.max(0,-v.hp);
      bump('damage',Math.max(0,-v.hp),a?.owner,s);
      bump('received',Math.max(0,-v.hp),v.target);
      bump('healing',Math.max(0,v.hp),a?.owner,s);
      bump('restored',Math.max(0,v.hp),v.target);
      bump('absorbed',Math.max(0,-v.temp),v.target);
    }
    for(const h of heroes.values())h.name=labels[h.id]||'Herói · '+h.id.slice(0,6);
    for(const s of skills.values())s.name=labels[s.id]||(s.id==='area'?'Área sem identificação':'Técnica · '+s.id.slice(0,6));
    const faces=Array<number>(20).fill(0);
    for(const {owner,values} of rolls.values()){
      const h=owner&&heroes.get(owner);
      for(const n of values){
        faces[n-1]++;
        if(!h)continue;
        h.d20Count++;h.d20Sum+=n;
        if(n===20)h.twenties++;
        if(n===1)h.ones++;
      }
    }
    return {events,complete,elapsed:elapsed+Math.max(0,last-(since??last)),total,unattributed,rolls:rolls.size,faces,
      heroes:[...heroes.values()],skills:[...skills.values()]};
  }
  return {add,finish,boundary};
}
