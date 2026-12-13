export const signalLifetime=6500;
export type SignalReceipt={id:string;names:string[]};

type LiveSignal={owner:string;mapId:string;expires:number;recipients:Map<string,string>;answers:Map<string,string>};
export class SignalReceipts {
  private entries=new Map<string,LiveSignal>();

  issue(id:string,owner:string,mapId:string,recipients:Map<string,string>,now=Date.now()){
    for(const [key,value] of this.entries)if(value.expires<=now)this.entries.delete(key);
    if(this.entries.size>=64)this.entries.delete(this.entries.keys().next().value!);
    this.entries.set(id,{owner,mapId,recipients,answers:new Map(),expires:now+signalLifetime});
  }

  confirm(id:string,socket:string,person:string,mapId:string,name:string,now=Date.now()){
    const signal=this.entries.get(id);
    if(!signal||signal.expires<=now||signal.mapId!==mapId||signal.owner===socket||
      signal.recipients.get(socket)!==person)return;
    const first=!signal.answers.has(person);
    if(first)signal.answers.set(person,name);
    return {owner:signal.owner,first,names:[...signal.answers.values()]};
  }

  clear(){this.entries.clear()}
}
