export type RecordingOptions={chat:boolean; scenes:boolean};
export type RecordingStatus={
  copyId?:string; id:string; accepted:boolean; ready:number; participants:number; events:number;
  options:RecordingOptions; phase:'waiting'|'recording'|'error'; started:number;
};
export type RecordingCommand=
  | {kind:'start'|'propose';options:RecordingOptions}
  | {kind:'accept'|'stop';id:string}
  | {kind:'campaignStats'|'stats'|'list'|'export'|'delete';session?:string};
export type RecordingReport={session:string;started:number;last:number;events:number;bytes:number;
  counts:Record<string,number>;complete:boolean};
export type HistoryPoint={session:string;started:number;complete:boolean;skills?:import('./sessionStats').StatLine[];heroes:import('./sessionStats').StatLine[]};
export type RecordingReply={history?:HistoryPoint[];stats?:import('./sessionStats').SessionStats;error?:string;reports?:RecordingReport[];path?:string;exported?:number};
export type RecordingRequest=(cmd:RecordingCommand)=>Promise<RecordingReply>;
