import type { AudibleSource } from '../shared/mapSound';

type Voice = {
  url: string;
  audio: HTMLAudioElement;
  input: MediaElementAudioSourceNode;
  filter: BiquadFilterNode;
  pan: StereoPannerNode;
  gain: GainNode;
};

export class MapSoundMixer {
  private voices = new Map<string, Voice>();
  constructor(private ctx: AudioContext, private output: AudioNode) {}

  private play(audio: HTMLAudioElement) {
    void audio.play().catch(() => {});
  }

  resume = () => {
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    for (const { audio } of this.voices.values()) if (audio.paused && !audio.error) this.play(audio);
  };

  update(sources: AudibleSource[]) {
    const wanted = new Map(sources.map(s => [s.id, s]));
    for (const [id, v] of this.voices) {
      if (wanted.get(id)?.url === v.url) continue;
      v.audio.pause();
      v.audio.removeAttribute('src');
      v.audio.load();
      for (const node of [v.input, v.filter, v.pan, v.gain]) node.disconnect();
      this.voices.delete(id);
    }
    for (const s of sources) {
      let v = this.voices.get(s.id);
      if (!v) {
        const audio = new Audio();
        audio.crossOrigin = 'anonymous';
        audio.loop = true;
        audio.src = s.url;
        const input = this.ctx.createMediaElementSource(audio);
        const filter = this.ctx.createBiquadFilter();
        const pan = this.ctx.createStereoPanner();
        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        filter.type = 'lowpass';
        filter.Q.value = 0.5;
        input.connect(filter).connect(pan).connect(gain).connect(this.output);
        v = { url: s.url, audio, input, filter, pan, gain };
        this.voices.set(s.id, v);
        this.play(audio);
      }
      const now = this.ctx.currentTime;
      v.gain.gain.setTargetAtTime(s.gain, now, 0.09);
      v.pan.pan.setTargetAtTime(s.pan, now, 0.09);
      v.filter.frequency.setTargetAtTime(s.muffled ? 850 : 18000, now, 0.09);
    }
    window.removeEventListener('pointerdown', this.resume);
    if (this.voices.size) window.addEventListener('pointerdown', this.resume);
  }
}
