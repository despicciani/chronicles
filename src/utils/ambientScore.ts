// Sixteen-beat phrases. Pitches are semitones above the tonic, negative entries are rests.
const scores = {
  tavern:      { bpm: 94, root: 146.83, bass: [0, 5, 7, 0], tune: [12,16,19,16,17,21,17,-1,14,19,17,14,16,12,7,-1] },
  dungeon:     { bpm: 54, root: 73.42, bass: [0, 1, 5, 0], tune: [12,-1,-1,19,13,-1,20,-1,17,-1,15,-1,13,12,-1,-1] },
  exploration: { bpm: 76, root: 130.81, bass: [0, 7, 2, 5], tune: [16,-1,19,23,21,19,-1,14,17,21,24,-1,21,19,17,-1] },
  rain:        { bpm: 64, root: 146.83, bass: [0, 8, 5, 7], tune: [19,-1,15,-1,20,19,-1,15,17,-1,12,15,14,-1,-1,-1] },
};

export async function renderAmbientScore(key: string): Promise<AudioBuffer> {
  const score = scores[key as keyof typeof scores] ?? scores.exploration;
  const beat = 60 / score.bpm;
  const rate = 32000;
  const frames = Math.round(16 * beat * rate);
  const period = frames / rate;
  // A lead-in lets the strings from the last bar ring across the loop boundary.
  const ctx = new OfflineAudioContext(2, frames * 2, rate);
  const strings = ctx.createPeriodicWave(new Float32Array(6), new Float32Array([0, 1, .38, .17, .09, .035]));
  const note = (pitch: number, start: number, duration: number, volume: number, pan: number, attack: number) => {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(strings);
    osc.frequency.value = score.root * 2 ** (pitch / 12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    osc.connect(gain).connect(stereo).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration);
  };
  for (let pass = 0; pass < 2; pass++) {
    score.tune.forEach((pitch, i) => {
      const t = pass * period + i * beat;
      const root = score.bass[Math.floor(i / 4)];
      if (i % 4 === 0) note(root - 12, t, beat * 3.8, .5, -.12, .065);
      if (i % 2 === 1) {
        note(root + (i % 2 ? 7 : 0), t + beat * .5, beat * 1.3, .28, -.36, .012);
      }
      if (pitch < 0) return;
      note(pitch, t, beat * 2.4, .45, .18, key === 'dungeon' ? .19 : .009);
      note(pitch + 12, t + .019, beat * .64, .075, .4, .008);
    });
  }
  const rendered = await ctx.startRendering();
  const loop = new AudioBuffer({ numberOfChannels: 2, length: frames, sampleRate: rate });
  for (let channel = 0; channel < 2; channel++) {
    loop.copyToChannel(rendered.getChannelData(channel).subarray(frames), channel);
  }
  return loop;
}
