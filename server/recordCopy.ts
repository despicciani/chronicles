import {randomUUID} from 'node:crypto';
import type {ConnectedPlayerInfo} from '../src/shared/types';
import {TABLE_VERSION} from '../src/shared/version';

type Observation={map:string;tokens:{token:string;hiddenHp:boolean;hiddenName?:boolean;ac?:number}[]};

// No master frames or master sequence numbers ever cross this channel.
export class RecordCopy{
  readonly stream=randomUUID();
  private seq=0;
  private lastFull=0;
  private previous=new Map<string,string>();
  private visible=new Map<string,Observation['tokens'][number]>();
  private map?:string;
  private markers=new Set<string>();
  private heroes=new Set<string>();
  private named=new Set<string>();
  constructor(readonly recipient:ConnectedPlayerInfo,private session:string,private send:(sid:string,row:unknown,labels?:Record<string,string>)=>void,private labels:(kind:string,data:unknown,visible:Set<string>)=>Record<string,string>|undefined){}
  private push(kind:string,data:unknown){
    this.send(this.recipient.socketId,{schema:1,version:TABLE_VERSION,scope:'player',session:this.session,stream:this.stream,seq:++this.seq,at:Date.now(),kind,data},this.labels(kind,data,this.named));
  }
  frame(rows:Record<string,unknown>,initial:boolean){
    const view=rows.view as (Observation&{markers?:string[]})|undefined;
    this.markers=new Set(view?.markers);
    this.heroes=new Set(Object.keys(rows).filter(key=>key.startsWith('hero/')).map(key=>key.slice(5)));
    this.map=view?.map;
    this.visible=new Map(view?.tokens.map(t=>[t.token,t]));
    this.named.clear();
    for(const t of view?.tokens??[]){
      const actor=rows['actor/'+t.token] as {hero:string}|undefined;
      if(actor&&!t.hiddenName)this.named.add(actor.hero);
    }
    const full=initial||this.seq-this.lastFull>=100;
    const updates:Record<string,unknown>={};
    for(const [key,row] of Object.entries(rows)){
      if(!row)continue;
      const json=JSON.stringify(row);
      if(full||this.previous.get(key)!==json){updates[key]=row;this.previous.set(key,json);}
    }
    for(const key of this.previous.keys())if(!rows[key]){
      this.previous.delete(key);
      if(!full)updates[key]=null;
    }
    if(full||Object.keys(updates).length){
      this.push(full?'snapshot':'delta',updates);
      if(full)this.lastFull=this.seq;
    }
  }
  // Explicit field lists prevent a new field on an authoritative event leaking by default.
  event(kind:string,d:any,activeMap?:string){
    if(kind==='resume'&&!this.seq)kind='start';
    if(kind==='battle')return this.push(kind,{id:d.id,rounds:d.rounds,defeated:d.defeated,xp:d.xp});
    if(['start','resume','pause','end','scene','chat','check'].includes(kind))return this.push(kind,d);
    if(kind==='parcel'&&this.heroes.has(d.from)&&this.heroes.has(d.to))return this.push(kind,d);
    if(kind==='loot'&&this.heroes.has(d.hero)&&d.operation!=='assign')return this.push(kind,d);
    if(!d||!this.map||(d.map??activeMap)!==this.map)return;
    const known=(id?:string)=>!!id&&this.visible.has(id);
    const target=this.visible.get(d.target);
    if(kind==='opportunities'){
      const choices=d.filter((v:any)=>known(v.actor)&&known(v.target));
      if(choices.length||!d.length)this.push(kind,choices);
      return;
    }
    if(kind==='counterspell'&&known(d.caster)){
      this.push(kind,{id:d.id,caster:d.caster,level:d.level,countered:d.countered,options:d.options.filter((v:any)=>known(v.token))});
      return;
    }
    if(kind==='falls'){
      const falls=d.filter((v:any)=>v.map===this.map&&known(v.token));
      if(falls.length)this.push(kind,falls);
      return;
    }
    if(['treasure','door','disarm'].includes(kind)&&this.markers.has(d.marker))return this.push(kind,d);
    if(['light','passage','trap'].includes(kind)&&known(d.actor))return this.push(kind,d);
    if(kind==='roll'&&(!d.target||target&&!target.hiddenHp)){
      const {id,source,role,formula,total,natural,dice,crit,fumble,attack,hit,damage,element,applied,hero,skill,challenge}=d;
      this.push(kind,{id,source,role,formula,total,natural,dice,crit,fumble,attack,hit,damage,element,applied,hero:this.heroes.has(hero)?hero:undefined,faces:d.faces,skill,challenge,target:d.target});
    }else if((kind==='duel'||kind==='duel.close')&&known(d.actor)&&target){
      const {id,phase,actor,action,ranged,cost,advantage,attack,dice,natural,critical,hit,shield,dodge,dismissed,applied}=d;
      this.push(kind,{id,phase,actor,action,ranged,cost,advantage,attack,dice,natural,critical,hit,shield,dodge,dismissed,applied,
        hero:this.heroes.has(d.hero)?d.hero:undefined,ability:d.ability,weapon:d.weapon,element:d.element,resource:d.resource,price:d.price,paid:d.paid,
        target:d.target,damage:target.hiddenHp?undefined:d.damage});
    }else if(kind==='outcome'&&target){
      const {id,event,category,correction,focus,condition}=d;
      this.push(kind,{id,event,category,correction,focus,condition,target:d.target,
        hpChange:target.hiddenHp?undefined:d.impact?.hpChange,tempChange:target.hiddenHp?undefined:d.impact?.tempChange,
        revision:d.impact?.revision});
    }else if(kind==='save'&&(!d.source||known(d.source))){
      const targets=d.targets.filter((t:any)=>known(t.token)).map((t:any)=>({token:t.token,status:t.status,applied:t.applied,
        damage:this.visible.get(t.token)?.hiddenHp?undefined:t.damage}));
      if(targets.length)this.push(kind,{id:d.id,kind:d.kind,action:d.action,hero:this.heroes.has(d.hero)?d.hero:undefined,source:d.source,targets});
    }else if((kind==='shove'||kind==='aid')&&known(d.actor)&&target){
      this.push(kind,{actor:d.actor,target:d.target,moved:d.moved});
    }
  }
}
