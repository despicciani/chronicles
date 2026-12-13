export const backdrops = {
  'rei-oco': 'Trono das cinzas', abadia: 'Abadia', observatorio: 'Observatório',
  procissao: 'Procissão', forja: 'Forja',
};
export const sceneTracks = {
  '/audio/vigilia-das-cinzas.wav': 'Vigília das Cinzas',
  '/audio/sob-as-raizes.wav': 'Sob as Raízes',
  '/audio/marcha-das-cinzas.wav': 'Marcha das Cinzas',
};
export function validSceneAsset(url: unknown, kind: 'image'|'music'): url is string {
  if (typeof url !== 'string') return false;
  if (kind==='music' && Object.hasOwn(sceneTracks,url)) return true;
  return /^\/uploads\/[a-zA-Z0-9_-]{1,100}\.[a-z0-9]+$/.test(url) &&
    (kind==='image' ? /\.(png|jpe?g|webp|gif)$/ : /\.(mp3|ogg|wav|m4a)$/).test(url);
}
export type SceneDraft = {
  place?:string;
  speaker?:string;
  portrait?:string;
  image?: string;
  music?: string;
  title: string;
  text: string;
  art: keyof typeof backdrops;
  options: string[];
};
export type RecapPage = { id:string; text:string; narrated?:boolean };
export const recapLimit = 12;
export type SceneCommand =
  | { kind:'recap'; pages:RecapPage[]; music?:string }
  | { kind:'turn'; id:string; from:number; direction:-1|1 }
  | { kind: 'open'; draft: SceneDraft }
  | { kind: 'advance'; id:string; draft:SceneDraft; choice?:number }
  | { kind: 'vote'; id: string; index: number }
  | { kind: 'reveal' | 'close'; id: string };
export type SceneView = SceneDraft & {
  recap?: { index:number; count:number };
  id: string;
  participation: number;
  mine?: number;
  totals?: number[];
};

export type Memory = SceneDraft & {
  id:string;
  timestamp:string;
  totals?:number[];
  choice?:number;
  nextTitle?:string;
  nextId?:string;
};

export function sceneIdentity(d:SceneDraft) {
  const place=typeof d.place==='string'?d.place.trim().slice(0,60):'';
  const speaker=typeof d.speaker==='string'?d.speaker.trim().slice(0,60):'';
  return {...(place?{place}:{}),...(speaker?{speaker}:{}),
    ...(speaker&&validSceneAsset(d.portrait,'image')?{portrait:d.portrait}:{})};
}

// Select public fields explicitly. Never copy local direction notes or future paths.
export function publicDraft(d: SceneDraft): SceneDraft {
  return {...sceneIdentity(d),title:d.title.trim(),text:d.text.trim(),art:d.art,image:d.image,music:d.music,options:d.options.map(s=>s.trim())};
}

export function recapIdentity(memory:Memory,part:RecapPage){
  const identity=sceneIdentity(memory);
  return part.narrated?{place:identity.place}:identity;
}

export class Interlude {
  private current?: SceneDraft & { id: string };
  private recap?: { pages:SceneDraft[]; index:number };
  private votes = new Map<string, number>();
  private revealed = false;

  reset() {
    this.recap = undefined;
    this.current = undefined;
    this.votes.clear();
    this.revealed = false;
  }

  apply(command: SceneCommand, gm: boolean, playerId: string, archive:Memory[] = []) {
    if (!command || !playerId) return false;
    if(command.kind==='recap'){
      if(!gm || this.current || !Array.isArray(command.pages) || !command.pages.length ||
        command.pages.length>recapLimit || (command.music!==undefined&&!validSceneAsset(command.music,'music'))) return false;
      const pages:SceneDraft[]=[];
      const used=new Set<string>();
      for(const part of command.pages){
        const memory=archive.find(m=>m.id===part?.id);
        if(!memory || !part || (part.narrated!==undefined&&typeof part.narrated!=='boolean') || used.has(part.id) || typeof part.text!=='string' || part.text.length>600 ||
          !Object.hasOwn(backdrops,memory.art) || typeof memory.title!=='string' || !memory.title.trim()) return false;
        used.add(part.id);
        pages.push({...recapIdentity(memory,part),title:memory.title,text:part.text.trim(),art:memory.art,
          image:validSceneAsset(memory.image,'image')?memory.image:undefined,music:command.music,options:[]});
      }
      this.recap={pages,index:0};
      this.current={id:crypto.randomUUID(),...pages[0]};
      return true;
    }
    if(this.recap){
      if(!gm || !this.current || !('id' in command) || command.id!==this.current.id)return false;
      if(command.kind==='close'){this.reset();return true;}
      if(command.kind!=='turn' || command.from!==this.recap.index ||
          (command.direction!==1 && command.direction!==-1))return false;
      const next=this.recap.index+command.direction;
      if(!this.recap.pages[next])return false;
      this.recap.index=next;
      this.current={...this.recap.pages[next],id:this.current.id};
      return true;
    }
    if (command.kind === 'open' || command.kind === 'advance') {
      if (!gm) return false;
      if (command.kind === 'advance') {
        if (!this.current || this.current.id!==command.id || (this.current.options.length && !this.revealed)) return false;
        const index = command.choice;
        if (index!==undefined && (!Number.isInteger(index) || !this.current.options[index])) return false;
      } else if (this.current) return false;
      const d = command.draft;
      if (!d || typeof d.art !== 'string' || !Object.hasOwn(backdrops, d.art) ||
        [d.place,d.speaker].some(v=>v!==undefined&&(typeof v!=='string'||v.length>60)) ||
        (d.portrait!==undefined&&(!d.speaker?.trim()||!validSceneAsset(d.portrait,'image'))) ||
        (d.image !== undefined && !validSceneAsset(d.image,'image')) ||
        (d.music !== undefined && !validSceneAsset(d.music,'music')) ||
        typeof d.title !== 'string' || !d.title.trim() || d.title.length > 70 ||
        typeof d.text !== 'string' || d.text.length > 600 ||
        !Array.isArray(d.options) || d.options.length === 1 || d.options.length > 4 ||
        d.options.some(s => typeof s !== 'string' || !s.trim() || s.length > 75) ||
        new Set(d.options.map(s => s.trim().toLowerCase())).size !== d.options.length) return false;
      this.reset();
      this.current = { id: crypto.randomUUID(), ...publicDraft(d) };
      return true;
    }
    if (!this.current || command.id !== this.current.id) return false;
    if (command.kind === 'vote') {
      if (gm || this.revealed || !Number.isInteger(command.index) || !this.current.options[command.index]) return false;
      this.votes.set(playerId, command.index);
      return true;
    }
    if (!gm) return false;
    if (command.kind === 'close') this.reset();
    else if (command.kind === 'reveal' && !this.revealed && this.current.options.length) this.revealed = true;
    else return false;
    return true;
  }

  view(playerId: string): SceneView | null {
    if (!this.current) return null;
    if(this.recap)return {...this.current,participation:0,recap:{index:this.recap.index,count:this.recap.pages.length}};
    const totals = this.revealed ? this.current.options.map(() => 0) : undefined;
    if (totals) for (const index of this.votes.values()) totals[index]++;
    return { ...this.current, participation: this.votes.size, mine: this.votes.get(playerId), totals };
  }
}
