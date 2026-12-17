import {randomUUID} from 'node:crypto';
import {RecordStore} from './recordStore';
import {RecordCopy} from './recordCopy';
import {Projection} from './recordProjection';
import {TABLE_VERSION} from '../src/shared/version';
import type {CampaignState,ConnectedPlayerInfo} from '../src/shared/types';
import type {RecordingStatus,RecordingReply,RecordingCommand} from '../src/shared/recording';

type Participant=ConnectedPlayerInfo;
type Session={
  copies:Map<string,RecordCopy>; campaign:string; host:string; id:string; started:number; phase:RecordingStatus['phase'];
  projection:Projection; accepted:Map<string,string>; seq:number; saved:number;
  previous:Map<string,string>; lastFull:number; latest:Map<string,string>; seen:Map<string,string>;
};
const storageError='Falha no arquivo local. Confira o espaço em disco e tente novamente.';
export class SessionRecorder{
  private active?:Session;
  private db:RecordStore;
  private timer?:ReturnType<typeof setTimeout>;
  private finishing:Promise<unknown>=Promise.resolve();
  private opening=false;
  constructor(root:string,private state:()=>CampaignState,private members:()=>Participant[],
    private notify:(sid:string,status:RecordingStatus|null)=>void,private deliver:(sid:string,row:unknown,labels?:Record<string,string>)=>void){this.db=new RecordStore(root);}
  private present(){return this.members().filter(m=>!m.inLobby);}
  private announce(){
    const s=this.active,all=this.present();
    const approved=(m:Participant)=>!!s&&s.accepted.get(m.socketId)===m.playerId;
    const ready=all.filter(approved).length;
    for(const m of this.members())this.notify(m.socketId,!s||m.inLobby?null:{
      id:s.id,phase:s.phase,started:s.started,participants:all.length,ready,accepted:approved(m),
      events:s.saved,options:s.projection.options,copyId:s.copies.get(m.socketId)?.stream});
  }
  private failure(s:Session){
    if(this.active!==s||s.phase==='error')return;
    s.phase='error';this.announce();
  }
  private write(s:Session,kind:string,data:unknown){
    const c=this.state(),k=s.projection.id;
    const row={schema:1,version:TABLE_VERSION,session:s.id,seq:++s.seq,at:Date.now(),kind,
      map:k(c.activeMapId),combat:c.combat.active,round:c.combat.active?c.combat.round:undefined,
      turn:c.combat.active?k(c.combat.combatants[c.combat.currentTurnIndex]?.tokenId):undefined,data};
    if(kind!=='snapshot'&&kind!=='delta'){
      for(const copy of s.copies.values())try{copy.event(kind,data,row.map);}catch{this.failure(s);}
    }
    const job=this.db.request(s.campaign,'append',s.id,{event:row,labels:s.projection.labels(c,kind,data)});
    this.finishing=job.catch(()=>{this.failure(s);});
    job.then(()=>{
      s.saved++;
      if(this.active===s&&!this.timer)this.timer=setTimeout(()=>{this.timer=undefined;this.announce();},1200);
    },()=>{});
    return job;
  }
  async stop(){
    const s=this.active;
    if(!s)return;
    this.active=undefined;
    if(this.timer)clearTimeout(this.timer);
    this.timer=undefined;
    const last=s.seq&&s.phase!=='error'?this.write(s,'end',{}):undefined;
    this.announce();
    await last?.catch(()=>{});
  }
  async flush(){await this.stop();await this.finishing;}
  sync(){
    const s=this.active;
    if(!s)return;
    const all=this.present();
    if(s.campaign!==this.state().id||!all.some(m=>m.socketId===s.host&&m.role==='gm')){
      void this.stop();return;
    }
    for(const [id,player] of s.accepted)
      if(!all.some(m=>m.socketId===id&&m.playerId===player))s.accepted.delete(id);
    for(const [id,copy] of s.copies)if(!all.some(m=>m.socketId===id&&m.role==='player'&&m.playerId===copy.recipient.playerId))s.copies.delete(id);
    const ready=all.every(m=>s.accepted.has(m.socketId));
    if(!ready&&s.phase==='recording'){
      s.phase='waiting';this.write(s,'pause',{});
    }else if(ready&&s.phase==='waiting'){
      for(const m of all)if(m.role==='player'&&!s.copies.has(m.socketId))
        s.copies.set(m.socketId,new RecordCopy(m,s.id,this.deliver,(kind,d,visible)=>s.projection.labels(this.state(),kind,d,visible)));
      s.phase='recording';
      this.announce();
      this.write(s,s.seq?'resume':'start',{options:s.projection.options,participants:all.length,campaign:s.projection.id('campaign/'+s.campaign)});
      s.previous.clear();s.latest.clear();s.seen.clear();
      this.capture(true);
    }
    this.announce();
  }
  async command(sid:string,host:boolean,cmd:RecordingCommand):Promise<RecordingReply>{
    const member=this.present().find(m=>m.socketId===sid),campaign=this.state().id;
    const s=this.active;
    if(!member||!cmd)return {error:'Entre na mesa antes de usar o registro.'};
    if(cmd.kind==='accept'||cmd.kind==='stop'){
      if(!s||s.id!==cmd.id||s.campaign!==campaign)return {error:'O pedido de registro mudou.'};
      if(cmd.kind==='stop'){
        await this.stop();
        return s.saved===s.seq?{}:{error:'Registro encerrado com eventos pendentes. Confira o arquivo.'};
      }
      if(s.phase!=='waiting')return {error:'O pedido não está mais aberto.'};
      s.accepted.set(sid,member.playerId);this.sync();return {};
    }
    if(cmd.kind!=='propose'&&(!host||member.role!=='gm'))return {error:'Apenas o mestre local pode administrar os registros.'};
    try{
      if(cmd.kind==='start'||cmd.kind==='propose'){
        const requester=cmd.kind==='propose';
        if(requester&&member.role!=='player')return {error:'Apenas jogadores podem solicitar uma cópia.'};
        const master=requester?this.present().find(m=>m.role==='gm'):member;
        if(!master)return {error:'Aguarde o mestre entrar na mesa.'};
        if(s||this.opening)return {error:'Já existe um pedido nesta sala.'};
        this.opening=true;
        try{
          const {salt}=await this.db.request(campaign,'open');
          if(!salt||this.state().id!==campaign||!this.present().includes(member))return {error:'A mesa mudou. Tente novamente.'};
          const projection=new Projection(salt,{chat:cmd.options?.chat===true,scenes:cmd.options?.scenes===true});
          const id=randomUUID();
          this.active={projection,campaign,copies:new Map(),host:master.socketId,id,started:Date.now(),accepted:new Map([[sid,member.playerId]]),
            seq:0,saved:0,phase:'waiting',previous:new Map(),lastFull:0,latest:new Map(),seen:new Map()};
          this.sync();return {};
        }finally{this.opening=false;}
      }
      if(cmd.kind==='stats'||cmd.kind==='campaignStats'){
        if(cmd.kind==='stats'&&(!cmd.session||typeof cmd.session!=='string'))return {error:'Escolha uma sessão.'};
        const result=await this.db.request(campaign,cmd.kind,cmd.session);
        if(!result.stats)return result;
        // Older archives predate the display dictionary. Match only within this campaign.
        const {salt}=await this.db.request(campaign,'open');
        const c=this.state();
        if(!salt||c.id!==campaign||!this.present().includes(member))return {error:'A mesa mudou.'};
        const p=new Projection(salt,{chat:false,scenes:false});
        const names=new Map<string,string>();
        for(const a of [...c.compendium.abilities,...c.compendium.items,...c.characters.flatMap(h=>[...h.customAttacks,...h.customAbilities])]){
          names.set(p.id(a.id)!,a.name);names.set(p.id(a.name)!,a.name);
        }
        for(const h of result.stats.heroes)if(h.name.startsWith('Herói · '))h.name=c.characters.find(x=>p.id(x.id)===h.id)?.name||h.name;
        for(const a of result.stats.skills)if(a.name.startsWith('Técnica · '))a.name=names.get(a.id)||a.name;
        return result;
      }
      if(cmd.kind==='export'||cmd.kind==='list'||cmd.kind==='delete'){
        if(cmd.kind!=='list'&&s)return {error:'Encerre o registro antes de exportar ou excluir.'};
        if(cmd.kind==='delete'&&!cmd.session)return {error:'Escolha uma sessão.'};
        const result=await this.db.request(campaign,cmd.kind,cmd.session);
        return result;
      }
      return {error:'Operação desconhecida.'};
    }catch{return {error:storageError};}
  }
  event(kind:string,build:(p:Projection)=>unknown,distinct=false){
    const s=this.active;
    if(!s||s.phase!=='recording'||s.campaign!==this.state().id)return;
    try{
      const data=build(s.projection);
      if(data===undefined)return;
      if(distinct){
        const value=JSON.stringify(data);
        if(s.latest.get(kind)===value)return;
        s.latest.set(kind,value);
      }
      this.write(s,kind,data);
    }catch{this.failure(s);}
  }
  capture(initial=false){
    const s=this.active;
    if(!s||s.phase!=='recording')return;
    const c=this.state();
    if(s.campaign!==c.id){void this.stop();return;}
    try{
      const p=s.projection;
      const members=this.present();
      const rows=p.state(c,members);
      for(const member of members){
        const copy=s.copies.get(member.socketId);
        if(copy)copy.frame(p.playerFrame(c,rows,member,members),initial);
      }
      const full=initial||s.seq-s.lastFull>=100;
      const changes:Record<string,unknown>={};
      for(const [key,value] of Object.entries(rows)){
        const encoded=JSON.stringify(value);
        if(full||s.previous.get(key)!==encoded){changes[key]=value;s.previous.set(key,encoded);}
      }
      for(const key of s.previous.keys())if(!(key in rows)){s.previous.delete(key);if(!full)changes[key]=null;}
      if(full||Object.keys(changes).length){
        this.write(s,full?'snapshot':'delta',changes);
        if(full)s.lastFull=s.seq;
      }
      const log=(kind:string,id:string,content:unknown)=>{
        const key=kind+'/'+id,value=JSON.stringify(content);
        if(!initial&&s.seen.get(key)!==value)this.write(s,kind,content);
        s.seen.set(key,value);
      };
      for(const r of [...c.rollLog].reverse())if(!r.isSecret)log('roll',r.id,p.roll(r));
      for(const e of c.combatLog||[])if(!e.gmOnly)log('outcome',e.id,p.log(e));
      for(const b of c.battleReports||[])log('battle',b.id,{id:p.id(b.id),rounds:b.rounds,damage:b.totalDamageDealt,
        healing:b.totalHealingDone,defeated:b.enemiesDefeated,xp:b.reward?.paid?.amount,
        participants:b.participants.map(x=>({damage:x.damage,healing:x.healing,crits:x.crits}))});
      if(s.seen.size>10000){
        const live=new Set([...c.rollLog.map(r=>'roll/'+r.id),...(c.combatLog||[]).map(e=>'outcome/'+e.id),...(c.battleReports||[]).map(b=>'battle/'+b.id)]);
        for(const key of s.seen.keys())if(!live.has(key))s.seen.delete(key);
      }
    }catch{this.failure(s);}
  }
}
