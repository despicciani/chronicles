// Randomness for table events must be independent of the dice stream, including in replays.
export function eventId(kind:string){
  const bytes=crypto.getRandomValues(new Uint32Array(4));
  return kind+'-'+Date.now()+'-'+Array.from(bytes,n=>n.toString(36).padStart(7,'0')).join('');
}
