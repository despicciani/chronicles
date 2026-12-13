export type RoomScore = {
  id:string;
  name:string;
  presetKey:string;
  customUrl?:string;
  elapsedMs:number;
};

// Only the current loop lives in memory. One-shot effects and character
// entrances must never play again just because a socket reconnected.
export class RoomMusic {
  private playing?:Omit<RoomScore,'elapsedMs'> & {started:number};
  start(id:string,track:{name:string;presetKey:string;customUrl?:string},now=performance.now()){
    this.playing={id,name:track.name,presetKey:track.presetKey,customUrl:track.customUrl,started:now};
  }
  clear(){this.playing=undefined}
  read(now=performance.now()):RoomScore|null{
    if(!this.playing)return null;
    const {started,...track}=this.playing;
    return {...track,elapsedMs:Math.max(0,now-started)};
  }
}

export function loopPosition(elapsedMs:number,duration:number){
  return Number.isFinite(duration)&&duration>0&&Number.isFinite(elapsedMs)
    ? (Math.max(0,elapsedMs)/1000)%duration:0;
}
