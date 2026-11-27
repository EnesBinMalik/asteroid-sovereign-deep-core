export class SpaceAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private externalBus: GainNode | null = null;
  private externalFilter: BiquadFilterNode | null = null;
  private helmetBus: GainNode | null = null;
  private musicExploreGain: GainNode | null = null;
  private musicCombatGain: GainNode | null = null;

  private thrusterGain: GainNode | null = null;
  private welderGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private isVacuum = false;
  private inCombat = false;
  private breathTimer = 0;
  private heartbeatTimer = 0;
  private combatStepTimer = 0;
  private combatStepIndex = 0;
  private exploreChordTimer = 0;
  private exploreChordIndex = 0;

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(this.ctx.destination);

    // Helmet acoustic bus (always audible inside Enes Öztürk's suit)
    this.helmetBus = this.ctx.createGain();
    this.helmetBus.gain.value = 0.9;
    this.helmetBus.connect(this.masterGain);

    // External acoustic bus (attenuated & muffled to vacuum silence outside)
    this.externalFilter = this.ctx.createBiquadFilter();
    this.externalFilter.type = 'lowpass';
    this.externalFilter.frequency.value = 18000;
    this.externalBus = this.ctx.createGain();
    this.externalBus.gain.value = 0.85;
    this.externalFilter.connect(this.externalBus);
    this.externalBus.connect(this.masterGain);

    // Pre-generate 2s pink-tinted noise buffer
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.12) * 0.35;
    }

    // Continuous nitrogen thruster hiss loop (helmet-conducted vibration + subtle hiss)
    if (this.noiseBuffer) {
      const thrusterSrc = this.ctx.createBufferSource();
      thrusterSrc.buffer = this.noiseBuffer;
      thrusterSrc.loop = true;
      const thrusterFilter = this.ctx.createBiquadFilter();
      thrusterFilter.type = 'bandpass';
      thrusterFilter.frequency.value = 620;
      thrusterFilter.Q.value = 1.4;
      this.thrusterGain = this.ctx.createGain();
      this.thrusterGain.gain.value = 0;
      thrusterSrc.connect(thrusterFilter);
      thrusterFilter.connect(this.thrusterGain);
      this.thrusterGain.connect(this.helmetBus);
      thrusterSrc.start();

      // Continuous plasma welder arc crackle
      const welderSrc = this.ctx.createBufferSource();
      welderSrc.buffer = this.noiseBuffer;
      welderSrc.loop = true;
      const welderFilter = this.ctx.createBiquadFilter();
      welderFilter.type = 'bandpass';
      welderFilter.frequency.value = 2200;
      welderFilter.Q.value = 2.0;
      this.welderGain = this.ctx.createGain();
      this.welderGain.gain.value = 0;
      welderSrc.connect(welderFilter);
      welderFilter.connect(this.welderGain);
      this.welderGain.connect(this.helmetBus);
      welderSrc.start();
    }

    // Adaptive Music Buses
    this.musicExploreGain = this.ctx.createGain();
    this.musicExploreGain.gain.value = 0.24;
    this.musicExploreGain.connect(this.masterGain);

    this.musicCombatGain = this.ctx.createGain();
    this.musicCombatGain.gain.value = 0.0;
    this.musicCombatGain.connect(this.masterGain);

    this.startDeepSpaceDrone();
  }

  private startDeepSpaceDrone(): void {
    if (!this.ctx || !this.musicExploreGain) return;
    const now = this.ctx.currentTime;
    const freqs = [55.0, 82.41, 110.0]; // A1, E2, A2 deep cosmic foundation
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.08, now);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.musicExploreGain);
      osc.start();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.72,
        this.ctx.currentTime,
        0.08
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public update(
    dt: number,
    isVacuum: boolean,
    inCombat: boolean,
    oxygen: number,
    pressure: number,
    isThrusting: boolean,
    isWelding: boolean
  ): void {
    if (!this.ctx || !this.externalFilter || !this.externalBus) return;
    const now = this.ctx.currentTime;

    // 1. Vacuum acoustic isolation: cut exterior sounds completely in space
    if (isVacuum !== this.isVacuum) {
      this.isVacuum = isVacuum;
      this.externalFilter.frequency.setTargetAtTime(
        isVacuum ? 140 : 18000,
        now,
        0.25
      );
      this.externalBus.gain.setTargetAtTime(isVacuum ? 0.03 : 0.85, now, 0.25);
    }

    // 2. Adaptive music crossfade (exploration analog strings vs intense combat pulse)
    if (inCombat !== this.inCombat) {
      this.inCombat = inCombat;
      if (this.musicCombatGain && this.musicExploreGain) {
        this.musicCombatGain.gain.setTargetAtTime(
          inCombat ? 0.26 : 0.0,
          now,
          0.6
        );
        this.musicExploreGain.gain.setTargetAtTime(
          inCombat ? 0.12 : 0.24,
          now,
          0.6
        );
      }
    }

    // 3. Thruster & Welder continuous loops
    if (this.thrusterGain) {
      this.thrusterGain.gain.setTargetAtTime(
        isThrusting ? 0.22 : 0,
        now,
        0.05
      );
    }
    if (this.welderGain) {
      this.welderGain.gain.setTargetAtTime(isWelding ? 0.28 : 0, now, 0.04);
    }

    // 4. Helmet-internal rhythmic breathing (stronger in vacuum)
    this.breathTimer -= dt;
    if (this.breathTimer <= 0) {
      const stressFactor = oxygen < 45 || pressure < 45 ? 0.65 : 1.0;
      this.breathTimer = 3.2 * stressFactor;
      this.playHelmetBreath(isVacuum ? 0.16 : 0.07);
    }

    // 5. Heartbeat pulse when vacuum or low O2/combat
    if (isVacuum || oxygen < 50 || pressure < 50 || inCombat) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        const rate = oxygen < 35 || inCombat ? 0.62 : 0.95;
        this.heartbeatTimer = rate;
        this.playHeartbeat(oxygen < 40 ? 0.26 : 0.12);
      }
    }

    // 6. Exploration analog synth & string harmonic swells
    this.exploreChordTimer -= dt;
    if (this.exploreChordTimer <= 0) {
      this.exploreChordTimer = 4.8;
      this.triggerExplorePadChord();
    }

    // 7. Combat rhythmic driving bass & industrial percussion
    if (inCombat) {
      this.combatStepTimer -= dt;
      if (this.combatStepTimer <= 0) {
        this.combatStepTimer = 0.18;
        this.triggerCombatPulseStep();
      }
    }
  }

  private playHelmetBreath(volume: number): void {
    if (!this.ctx || !this.helmetBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.linearRampToValueAtTime(340, now + 1.3);
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.35);
    gain.gain.linearRampToValueAtTime(0.001, now + 1.35);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.helmetBus);
    src.start(now);
    src.stop(now + 1.4);
  }

  private playHeartbeat(volume: number): void {
    if (!this.ctx || !this.helmetBus) return;
    const now = this.ctx.currentTime;
    for (const offset of [0, 0.18]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(64, now + offset);
      osc.frequency.exponentialRampToValueAtTime(32, now + offset + 0.14);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(volume, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);

      osc.connect(g);
      g.connect(this.helmetBus);
      osc.start(now + offset);
      osc.stop(now + offset + 0.17);
    }
  }

  private triggerExplorePadChord(): void {
    if (!this.ctx || !this.musicExploreGain) return;
    const chords = [
      [110.0, 164.81, 220.0, 261.63], // Am
      [98.0, 146.83, 196.0, 246.94], // G
      [87.31, 130.81, 174.61, 220.0], // Fmaj7
      [82.41, 123.47, 164.81, 196.0], // Em
    ];
    const chord = chords[this.exploreChordIndex % chords.length];
    this.exploreChordIndex++;
    const now = this.ctx.currentTime;

    for (const freq of chord) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, now);
      filter.frequency.linearRampToValueAtTime(920, now + 2.2);
      filter.frequency.linearRampToValueAtTime(380, now + 4.7);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 1.5);
      g.gain.linearRampToValueAtTime(0.001, now + 4.8);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.musicExploreGain);
      osc.start(now);
      osc.stop(now + 4.9);
    }
  }

  private triggerCombatPulseStep(): void {
    if (!this.ctx || !this.musicCombatGain) return;
    const now = this.ctx.currentTime;
    const step = this.combatStepIndex % 16;
    this.combatStepIndex++;

    // Driving analog bass ostinato
    const bassNotes = [55, 55, 65.41, 55, 73.42, 55, 65.41, 82.41];
    const note = bassNotes[step % bassNotes.length];
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(note, now);

    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(step % 4 === 0 ? 780 : 420, now);
    f.frequency.exponentialRampToValueAtTime(160, now + 0.14);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(f);
    f.connect(g);
    g.connect(this.musicCombatGain);
    osc.start(now);
    osc.stop(now + 0.16);

    // Industrial kick on quarter notes
    if (step % 4 === 0) {
      const kOsc = this.ctx.createOscillator();
      kOsc.type = 'sine';
      kOsc.frequency.setValueAtTime(115, now);
      kOsc.frequency.exponentialRampToValueAtTime(34, now + 0.12);
      const kg = this.ctx.createGain();
      kg.gain.setValueAtTime(0.32, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      kOsc.connect(kg);
      kg.connect(this.musicCombatGain);
      kOsc.start(now);
      kOsc.stop(now + 0.15);
    }
  }

  public playBootStep(): void {
    if (!this.ctx || !this.helmetBus) return;
    const now = this.ctx.currentTime;

    // Suit-conducted mechanical magnetic lock THUD + CLICK ("tok-klik")
    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(115, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.08);
    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(0.26, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    thud.connect(thudGain);
    thudGain.connect(this.helmetBus);
    thud.start(now);
    thud.stop(now + 0.1);

    // Magnetic solenoid snap click
    const click = this.ctx.createOscillator();
    click.type = 'square';
    click.frequency.setValueAtTime(1450, now + 0.02);
    click.frequency.exponentialRampToValueAtTime(420, now + 0.05);
    const clickGain = this.ctx.createGain();
    clickGain.gain.setValueAtTime(0.07, now + 0.02);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    click.connect(clickGain);
    clickGain.connect(this.helmetBus);
    click.start(now + 0.02);
    click.stop(now + 0.06);
  }

  public playRadioClick(): void {
    if (!this.ctx || !this.helmetBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600;
    filter.Q.value = 3.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.helmetBus);
    src.start(now);
    src.stop(now + 0.05);
  }

  public playHammerSwing(): void {
    if (!this.ctx || !this.helmetBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.18);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(f);
    f.connect(g);
    g.connect(this.helmetBus);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playHammerImpact(): void {
    if (!this.ctx || !this.helmetBus) return;
    const now = this.ctx.currentTime;
    // Heavy magnetic boom + metallic clang
    for (const [freq, dur, vol] of [
      [88, 0.35, 0.42],
      [340, 0.24, 0.22],
      [780, 0.16, 0.14],
    ] as const) {
      const osc = this.ctx.createOscillator();
      osc.type = freq > 200 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.helmetBus);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  public playRifleShot(): void {
    if (!this.ctx || !this.helmetBus) return;
    const now = this.ctx.currentTime;
    // Punchy electromagnetic kinetic rivet crack
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.helmetBus);
    osc.start(now);
    osc.stop(now + 0.13);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'highpass';
      nf.frequency.value = 1200;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.22, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(this.helmetBus);
      n.start(now);
      n.stop(now + 0.09);
    }
  }

  public playRepairSuccess(): void {
    if (!this.ctx || !this.helmetBus) return;
    this.playRadioClick();
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.helmetBus) return;
      const t = now + idx * 0.07;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g);
      g.connect(this.helmetBus);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playAirlockVent(): void {
    if (!this.ctx || !this.helmetBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1600, now);
    f.frequency.exponentialRampToValueAtTime(220, now + 1.4);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    src.connect(f);
    f.connect(g);
    g.connect(this.helmetBus);
    src.start(now);
    src.stop(now + 1.5);
  }

  public playDamageHit(): void {
    if (!this.ctx || !this.helmetBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.helmetBus);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
