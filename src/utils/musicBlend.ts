// The same envelope controls HTML tracks and Web Audio beds. A new cue can
// interrupt a fade without reviving the previous track or its completion callback.
export type MusicVoice = { volume:(level:number,covered:boolean)=>void; stop:()=>void };
type Part = {voice:MusicVoice; level:number};
export class MusicBlend {
  private active?:Part;
  private tails:Part[]=[];
  private timer?:number;
  private expiry?:number;
  private volume=0;
  private covered=false;
  private ending=false;
  private revision=0;
  private progress=1;

  status(){
    return {progress:this.progress,ending:this.ending,waiting:this.expiry!==undefined};
  }
  mix(volume:number,covered:boolean){
    this.volume=Math.min(1,Math.max(0,volume));
    this.covered=covered;
    this.render();
  }
  private render(){
    const apply=({voice,level}:Part)=>voice.volume(level*this.volume,this.covered);
    if(this.active)apply(this.active);
    this.tails.forEach(apply);
  }
  private cancel(){
    window.clearInterval(this.timer);
    window.clearTimeout(this.expiry);
    this.timer=this.expiry=undefined;
    this.ending=false;
    this.progress=1;
    this.revision++;
  }
  private flush(){
    this.tails.forEach(p=>p.voice.stop());
    this.tails=[];
  }
  stop(){
    this.cancel();
    this.flush();
    this.active?.voice.stop();
    this.active=undefined;
  }
  private animate(ms:number,update:(p:number)=>void,finish:()=>void){
    const start=performance.now();
    const tick=()=>{
      this.progress=Math.min(1,(performance.now()-start)/ms);
      update(this.progress);
      this.render();
      if(this.progress===1){
        window.clearInterval(this.timer);
        this.timer=undefined;
        finish();
      }
    };
    this.timer=window.setInterval(tick,25);
    tick();
  }
  enter(voice:MusicVoice,ms:number,ready:Promise<unknown>,failed:()=>void){
    this.cancel();
    const version=this.revision;
    if(this.active)this.tails.push(this.active);
    // Bound simultaneous decoders even when the GM skips rapidly.
    while(this.tails.length>2){
      const quietest=this.tails.reduce((a,b)=>a.level<b.level?a:b);
      this.tails.splice(this.tails.indexOf(quietest),1);
      quietest.voice.stop();
    }
    const current=this.active={voice,level:0};
    this.progress=0;
    this.render();
    const error=()=>{
      if(this.revision!==version)return;
      this.stop();
      failed();
    };
    this.expiry=window.setTimeout(error,20000);
    ready.then(()=>{
      if(this.revision!==version)return;
      window.clearTimeout(this.expiry);
      this.expiry=undefined;
      const levels=this.tails.map(t=>t.level);
      const duration=Number.isFinite(ms)?Math.min(8000,Math.max(0,ms)):0;
      if(!duration){
        this.flush();
        current.level=this.progress=1;
        this.render();
        return;
      }
      this.animate(duration,p=>{
        current.level=Math.sin(p*Math.PI/2);
        this.tails.forEach((t,i)=>{t.level=levels[i]*Math.cos(p*Math.PI/2)});
      },()=>this.flush());
    },error);
  }
  fade(ms:number,done:()=>void){
    if(!this.active||!Number.isFinite(ms)||ms<=0){this.stop();done();return}
    this.cancel();
    this.ending=true;
    const parts=[this.active,...this.tails].map(part=>({part,start:part.level}));
    this.animate(Math.min(8000,ms),p=>{
      for(const {part,start} of parts)part.level=start*(1-p)*(1-p);
    },()=>{this.stop();done()});
  }
}
