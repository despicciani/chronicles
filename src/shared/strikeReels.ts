import type {CombatLogEntry,PixelStrikeCue} from './types';

export interface Reels {
  recent:PixelStrikeCue[];
  playing:PixelStrikeCue[];
}

export const emptyReels:Reels={recent:[],playing:[]};

// Only retain the tiny, public drawing instructions. Match the combat log's capacity.
// Queue simultaneous hits in arrival order without cutting the active clip short.
export function rememberStrike(state:Reels,cue:PixelStrikeCue):Reels{
  if(!cue.id||state.recent.some(c=>c.id===cue.id))return state;
  return {
    recent:[cue,...state.recent.slice(0,119)],
    playing:[...state.playing.slice(0,119),cue]
  };
}

export function chronicleReplays(rows:CombatLogEntry[],recent:PixelStrikeCue[]){
  const byEvent=new Map(recent.map(c=>[c.id,c]));
  const result=new Map<string,PixelStrikeCue>();
  // Prefer the event heading even if an individual damage receipt arrived first.
  for(const heading of [true,false]){
    for(const row of rows){
      if(!row.eventId||row.correctionOf||row.concentrationState)continue;
      const main=!!(!row.eventTargetId&&(row.eventTargets||row.saveResults));
      if(main!==heading||(!main&&row.category!=='damage'))continue;
      const cue=byEvent.get(row.eventId);
      if(!cue)continue;
      result.set(row.id,cue);
      byEvent.delete(row.eventId);
    }
  }
  return result;
}
