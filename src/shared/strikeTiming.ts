// Presentation clock only. Combat and the map's hit resolution run independently.
export const STRIKE_DURATION = 2260;
export const STRIKE_IMPACT = 760;
export const STRIKE_STILL = STRIKE_IMPACT - 45;

// The poses were authored on a 1650 ms timeline. Give the wind-up and recovery
// more room, keeping the last 315 ms of the approach at full speed.
const keys = [[0,0],[445,255],[STRIKE_IMPACT,570],[890,625],[1190,925],[2030,1490],[STRIKE_DURATION,1650]] as const;
export function strikePose(ms:number){
  for(let i=1;i<keys.length;i++){
    const [end,to]=keys[i];
    if(ms>end)continue;
    const [start,from]=keys[i-1];
    return from+(to-from)*Math.max(0,ms-start)/(end-start);
  }
  return 1650;
}
