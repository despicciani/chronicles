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
  image?: string;
  music?: string;
  title: string;
  text: string;
  art: keyof typeof backdrops;
  options: string[];
};
export type SceneCommand =
  | { kind: 'open'; draft: SceneDraft }
  | { kind: 'advance'; id:string; draft:SceneDraft; choice?:number }
  | { kind: 'vote'; id: string; index: number }
  | { kind: 'reveal' | 'close'; id: string };
export type SceneView = SceneDraft & {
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
};

// Select public fields explicitly. Never copy local direction notes or future paths.
export function publicDraft(d: SceneDraft): SceneDraft {
  return {title:d.title.trim(),text:d.text.trim(),art:d.art,image:d.image,music:d.music,options:d.options.map(s=>s.trim())};
}

export class Interlude {
  private current?: SceneDraft & { id: string };
  private votes = new Map<string, number>();
  private revealed = false;

  reset() {
    this.current = undefined;
    this.votes.clear();
    this.revealed = false;
  }

  apply(command: SceneCommand, gm: boolean, playerId: string) {
    if (!command || !playerId) return false;
    if (command.kind === 'open' || command.kind === 'advance') {
      if (!gm) return false;
      if (command.kind === 'advance') {
        if (!this.current || this.current.id!==command.id || (this.current.options.length && !this.revealed)) return false;
        const index = command.choice;
        if (index!==undefined && (!Number.isInteger(index) || !this.current.options[index])) return false;
      } else if (this.current) return false;
      const d = command.draft;
      if (!d || typeof d.art !== 'string' || !Object.hasOwn(backdrops, d.art) ||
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
    const totals = this.revealed ? this.current.options.map(() => 0) : undefined;
    if (totals) for (const index of this.votes.values()) totals[index]++;
    return { ...this.current, participation: this.votes.size, mine: this.votes.get(playerId), totals };
  }
}
