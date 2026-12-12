export const backdrops = {
  'rei-oco': 'Trono das cinzas', abadia: 'Abadia', observatorio: 'Observatório',
  procissao: 'Procissão', forja: 'Forja',
};
export type SceneDraft = {
  title: string;
  text: string;
  art: keyof typeof backdrops;
  options: string[];
};
export type SceneCommand =
  | { kind: 'open'; draft: SceneDraft }
  | { kind: 'vote'; id: string; index: number }
  | { kind: 'reveal' | 'close'; id: string };
export type SceneView = SceneDraft & {
  id: string;
  participation: number;
  mine?: number;
  totals?: number[];
};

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
    if (command.kind === 'open') {
      const d = command.draft;
      if (!gm || this.current || !d || !Object.hasOwn(backdrops, d.art) ||
        typeof d.title !== 'string' || !d.title.trim() || d.title.length > 70 ||
        typeof d.text !== 'string' || d.text.length > 600 ||
        !Array.isArray(d.options) || d.options.length === 1 || d.options.length > 4 ||
        d.options.some(s => typeof s !== 'string' || !s.trim() || s.length > 75) ||
        new Set(d.options.map(s => s.trim().toLowerCase())).size !== d.options.length) return false;
      this.current = { id: crypto.randomUUID(), title: d.title.trim(), text: d.text.trim(), art: d.art, options: d.options };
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
    else if (command.kind === 'reveal' && this.current.options.length) this.revealed = true;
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
