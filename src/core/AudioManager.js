/**
 * 100% Procedural Web Audio API synthesizer for BAIRES: SIN LEY.
 * Unlocked on clicking "JUGAR". Generates engine hum, tire drift screech,
 * gunshots, crashes, explosions, police sirens, and mission chimes.
 */
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;

    // Continuous nodes
    this.engineOsc = null;
    this.engineSub = null;
    this.engineFilter = null;
    this.engineGain = null;

    this.skidSource = null;
    this.skidGain = null;

    this.sirenOsc = null;
    this.sirenGain = null;
    this.sirenTime = 0;

    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.36;
    this.master.connect(this.ctx.destination);

    // Pre-generate 2s white noise buffer for gunfire, tires, explosions
    const sampleRate = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this._initContinuousLoops();
    this.unlocked = true;
  }

  _initContinuousLoops() {
    const ctx = this.ctx;

    // 1. Engine rumble (sawtooth + sub triangle through warm lowpass)
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 180;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 52;

    this.engineSub = ctx.createOscillator();
    this.engineSub.type = 'triangle';
    this.engineSub.frequency.value = 26;

    this.engineOsc.connect(this.engineFilter);
    this.engineSub.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);

    this.engineOsc.start();
    this.engineSub.start();

    // 2. Tire drift screech (bandpass filtered noise)
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1150;
    skidFilter.Q.value = 4.5;

    this.skidGain = ctx.createGain();
    this.skidGain.gain.value = 0.0;

    this.skidSource = ctx.createBufferSource();
    this.skidSource.buffer = this.noiseBuffer;
    this.skidSource.loop = true;
    this.skidSource.connect(skidFilter);
    skidFilter.connect(this.skidGain);
    this.skidGain.connect(this.master);
    this.skidSource.start();

    // 3. Police siren (two-tone Argentine patrol wail)
    const sirenFilter = ctx.createBiquadFilter();
    sirenFilter.type = 'lowpass';
    sirenFilter.frequency.value = 1800;

    this.sirenGain = ctx.createGain();
    this.sirenGain.gain.value = 0.0;

    this.sirenOsc = ctx.createOscillator();
    this.sirenOsc.type = 'square';
    this.sirenOsc.frequency.value = 660;
    this.sirenOsc.connect(sirenFilter);
    sirenFilter.connect(this.sirenGain);
    this.sirenGain.connect(this.master);
    this.sirenOsc.start();
  }

  updateContinuous(dt, inVehicle, speed, isDrifting, sirenActive) {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Engine hum
    if (inVehicle) {
      const absSpd = Math.abs(speed);
      const pitch = 46 + Math.min(115, absSpd * 2.9);
      this.engineOsc.frequency.setTargetAtTime(pitch, now, 0.05);
      this.engineSub.frequency.setTargetAtTime(pitch * 0.5, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(170 + absSpd * 14, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.14 + Math.min(0.12, absSpd * 0.004), now, 0.06);
    } else {
      this.engineGain.gain.setTargetAtTime(0.0, now, 0.08);
    }

    // Tire skid
    const targetSkid = inVehicle && isDrifting ? 0.14 : 0.0;
    this.skidGain.gain.setTargetAtTime(targetSkid, now, 0.05);

    // Police siren hi-lo
    if (sirenActive) {
      this.sirenTime += dt;
      const hi = Math.floor(this.sirenTime * 2.6) % 2 === 0;
      this.sirenOsc.frequency.setTargetAtTime(hi ? 780 : 585, now, 0.025);
      this.sirenGain.gain.setTargetAtTime(0.085, now, 0.12);
    } else {
      this.sirenGain.gain.setTargetAtTime(0.0, now, 0.12);
    }
  }

  playGunshot(isSmg = false, volume = 1.0) {
    if (!this.unlocked || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Crisp filtered noise crack
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = isSmg ? 1500 : 1050;
    filter.Q.value = 0.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.45 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isSmg ? 0.09 : 0.16));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.18);

    // Punchy low-end kick
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isSmg ? 210 : 170, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.1);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.32 * volume, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(oGain);
    oGain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playImpact(strength = 1.0) {
    if (!this.unlocked || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = Math.min(0.45, 0.12 + strength * 0.02);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.26);
  }

  playExplosion() {
    if (!this.unlocked || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(580, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.9);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.75, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 1.0);
  }

  playBeep(freq = 540, duration = 0.14) {
    if (!this.unlocked || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playMissionComplete() {
    if (!this.unlocked || !this.ctx) return;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playBeep(n, 0.22), idx * 105);
    });
  }

  playMissionFail() {
    if (!this.unlocked || !this.ctx) return;
    const notes = [330, 277, 220];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playBeep(n, 0.26), idx * 140);
    });
  }
}
