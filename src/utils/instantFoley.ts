// Short, close-miked effects. Noise supplies contact and friction; pitched modes
// supply the resonances of the material being struck.
type Hit = { at: number; length: number; from: number; to: number; level: number; attack?: number; pan?: number };
type Palette = {
  air: (hit: Hit, q?: number) => void;
  tone: (hit: Hit, wave?: OscillatorType) => void;
  string: (at: number, hz: number, length: number, level: number, pan?: number) => void;
};

const between = (min: number, max: number) => min + Math.random() * (max - min);
const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

function palette(ctx: AudioContext, out: AudioNode, volume: number): Palette {
  const now = ctx.currentTime;
  let noise = noiseCache.get(ctx);
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = between(-1, 1);
    noiseCache.set(ctx, noise);
  }
  function route(node: AudioNode, h: Hit) {
    const t = now + h.at;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume * h.level, t + (h.attack ?? .002));
    gain.gain.exponentialRampToValueAtTime(.00001, t + h.length);
    gain.gain.linearRampToValueAtTime(0, t + h.length + .003);
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = h.pan ?? 0;
    node.connect(gain).connect(stereo).connect(out);
  }
  return {
    air(h, q = .8) {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = q;
      filter.frequency.setValueAtTime(h.from, now + h.at);
      filter.frequency.exponentialRampToValueAtTime(h.to, now + h.at + h.length);
      source.connect(filter);
      route(filter, h);
      source.start(now + h.at, Math.random() * .9);
      source.stop(now + h.at + h.length + .003);
    },
    tone(h, wave = 'sine') {
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(h.from, now + h.at);
      osc.frequency.exponentialRampToValueAtTime(h.to, now + h.at + h.length);
      route(osc, h);
      osc.start(now + h.at);
      osc.stop(now + h.at + h.length + .003);
    },
    string(at, hz, length, level, pan = 0) {
      // Karplus–Strong string with a damped bridge. Upper harmonics decay first.
      const period = Math.round(ctx.sampleRate / hz);
      const wire = Float32Array.from({ length: period }, () => between(-1, 1));
      const buffer = ctx.createBuffer(1, Math.ceil(length * ctx.sampleRate), ctx.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const j = i % period;
        samples[i] = wire[j];
        wire[j] = .495 * (wire[j] + wire[(j + 1) % period]);
      }
      const pluck = ctx.createBufferSource();
      pluck.buffer = buffer;
      route(pluck, { at, length, level, pan, from: hz, to: hz, attack: .005 });
      pluck.start(now + at);
    },
  };
}

const effects: Record<string, (p: Palette) => void> = {
  sword({ air, tone }) {
    const hit = between(.072, .10);
    const side = between(-.28, .28);
    const blade = between(.95, 1.045);
    const guard = between(.96, 1.04);
    air({ at: 0, length: hit + .055, from: 590, to: 2900, level: 1.24, attack: hit * .74, pan: -side });
    air({ at: hit, length: .025, from: 7300, to: 3100, level: 2.04, pan: side });
    // The edge and the opposing blade ring at independent pitches and decay rates.
    const modes = [
      [976, .66, .32], [1570, 1.32, .49], [1578, 1.03, .20],
      [2416, .83, .34], [3457, .60, .26], [4721, .46, .17],
    ];
    for (const [hz, length, level] of modes) {
      const f = hz * blade;
      tone({ at: hit, length, from: f, to: f, level, attack: .0008, pan: side });
    }
    const catchAt = hit + between(.013, .026);
    for (const [hz, length, level] of [[1293, .74, .24], [2731, .64, .31], [5260, .35, .20]]) {
      const f = hz * guard;
      tone({ at: catchAt, length, from: f, to: f, level, attack: .001, pan: -side });
    }
    air({ at: catchAt, length: .16, from: 5200, to: 2120, level: 1.03, attack: .011, pan: -side }, 2.3);
  },
  shield({ air, tone }) {
    air({ at: 0, length: .081, from: 1600, to: 430, level: 2.6 });
    [117, 203, 337, 568, 943].forEach((f, i) => tone({ at: .002, length: .67 / (1 + i * .4), from: f, to: f * .99, level: .78 / (1 + i) }));
    air({ at: .054, length: .14, from: 2100, to: 1150, level: .54, pan: -.19 });
  },
  arrow({ string, air, tone }) {
    string(0, 112, .33, 1.5, -.45);
    air({ at: .02, length: .21, from: 2800, to: 900, level: 1.2, attack: .025, pan: .12 });
    air({ at: .22, length: .044, from: 1800, to: 620, level: 2, pan: .48 });
    tone({ at: .22, length: .11, from: 170, to: 99, level: .66, pan: .48 });
  },
  impact({ air, tone }) {
    air({ at: 0, length: .16, from: 1250, to: 160, level: 2.2 });
    tone({ at: .002, length: .32, from: 144, to: 47, level: 1.2 });
  },
  crit(p) {
    effects.sword(p);
    p.air({ at: .12, length: .25, from: 830, to: 130, level: 2.3 });
    p.tone({ at: .125, length: .47, from: 147, to: 43, level: 1.3 });
    p.air({ at: .19, length: .14, from: 3700, to: 1900, level: .67, pan: .38 });
  },
  door({ air, tone }) {
    air({ at: 0, length: .06, from: 2300, to: 680, level: 1.35 });
    for (let i = 0; i < 12; i++) {
      const f = 175 + 51 * Math.sin(i * .33);
      tone({ at: .065 + i * .029, length: .055, from: f, to: f * .91, level: .46, pan: -.12 }, 'triangle');
    }
    air({ at: .47, length: .13, from: 750, to: 170, level: 2.2 });
    tone({ at: .47, length: .19, from: 109, to: 69, level: .93 });
  },
  fireball({ air, tone }) {
    air({ at: 0, length: .22, from: 390, to: 2700, level: 2, attack: .14, pan: -.23 });
    tone({ at: .17, length: .5, from: 124, to: 41, level: 1.15 });
    air({ at: .17, length: .73, from: 1500, to: 130, level: 3 });
    for (let i = 0; i < 8; i++) air({ at: .23 + i * .044, length: .035, from: between(2200, 4900), to: 1100, level: .76 * .89 ** i, pan: between(-.56, .56) });
  },
  thunder({ air, tone }) {
    [0, .043, .133, .33, .59].forEach((at, i) => {
      air({ at, length: .22 + i * .19, from: 4100 / (i + 1), to: 84, level: 2.7 / (1 + i * .19), pan: i % 2 ? -.4 : .27 });
      tone({ at, length: .46 + i * .11, from: 113 - 9 * i, to: 39, level: .72 / (1 + i * .32) });
    });
  },
  spell({ air, string, tone }) {
    air({ at: 0, length: .38, from: 560, to: 3300, level: 1.35, attack: .25 });
    [293.66, 440, 622.25].forEach((f, i) => string(.08 * i, f, .76, .86, -.32 + i * .31));
    tone({ at: .27, length: .61, from: 880, to: 881, level: .26, pan: .25 });
  },
  heal({ string, tone }) {
    [196, 293.66, 369.99, 493.88].forEach((f, i) => {
      string(i * .095, f, .95, 1.1, -.31 + .19 * i);
      tone({ at: i * .095, length: .88, from: f, to: f, level: .21, attack: .07 });
    });
  },
  roar({ air, tone }) {
    air({ at: 0, length: .29, from: 650, to: 360, level: 1.34, attack: .12 });
    for (let i = 0; i < 19; i++) {
      const at = .17 + i * .037;
      const swell = Math.sin(Math.PI * (i + 1) / 20);
      tone({ at, length: .085, from: 91 + 40 * swell, to: 67, level: .79 * swell }, 'sawtooth');
      air({ at, length: .12, from: 510 + 420 * swell, to: 340, level: 1.36 * swell }, 1.6);
    }
  },
  potion({ air, tone }) {
    air({ at: 0, length: .041, from: 1800, to: 470, level: 1.8 });
    [0, .14, .226, .35].forEach((at, i) => tone({ at: .05 + at, length: .085, from: 285 + i * 59, to: 590 + i * 83, level: .68, attack: .014 }));
    air({ at: .38, length: .16, from: 1250, to: 410, level: .58 });
  },
  coin({ tone, air }) {
    [0, .109, .178, .224, .257].forEach((at, i) => {
      const pan = -.2 + i * .09;
      air({ at, length: .021, from: 3300, to: 1500, level: 1.1 * .77 ** i, pan });
      [1433, 2328, 3630].forEach((f, n) => tone({ at, length: .23 / (1 + n), from: f, to: f, level: .49 * .77 ** i / (1 + n), pan }));
    });
  },
  levelup({ string, tone }) {
    [196, 246.94, 293.66, 392, 493.88].forEach((f, i) => {
      string(.088 * i, f, .94, 1.1, -.3 + .15 * i);
      tone({ at: .088 * i, length: 1.1, from: f / 2, to: f / 2, level: .31, attack: .105 }, 'triangle');
    });
  },
};

export function playInstantFoley(key: string, ctx: AudioContext, out: AudioNode, volume: number): boolean {
  const preset = key === 'magic' ? 'spell' : key;
  if (!Object.prototype.hasOwnProperty.call(effects, preset)) return false;
  effects[preset](palette(ctx, out, volume));
  return true;
}
