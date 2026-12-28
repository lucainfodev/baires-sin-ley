import { RADIO_STATIONS } from '../config/constants.js';

/**
 * 100% Procedural Web Audio API Synthesizer for BAIRES: SIN LEY v2.0.
 * Features:
 * - Master volume + Mute toggle (key M)
 * - Dynamic engine rumble, tire drift screech, nitro turbo jet, dual-tone/air horn (H)
 * - 3 Procedural Porteño Radio Stations (Tango Noir 98.3, Rock Nacional 101.5, Ritmo 2001 104.9)
 * - Gunshots, crashes, explosions, police sirens, garage service, pickup & mission chimes
 */
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;

    this.muted = false;
    this.masterVolume = 0.36;

    // Continuous nodes
    this.engineOsc = null;
    this.engineSub = null;
    this.engineFilter = null;
    this.engineGain = null;

    this.skidGain = null;
    this.nitroGain = null;
    this.sirenOsc = null;
    this.sirenGain = null;
    this.sirenTime = 0;

    // Procedural Radio Porteña state
    this.radioStationIdx = 1; // Defaults to Tango Noir 98.3 when entering a car
    this.radioBeatTimer = 0;
    this.radioStep = 0;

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
    this.master.gain.value = this.muted ? 0 : this.masterVolume;
    this.master.connect(this.ctx.destination);

    const sampleRate = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this._initContinuousLoops();
    this.unlocked = true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  cycleRadioStation() {
    this.radioStationIdx = (this.radioStationIdx + 1) % RADIO_STATIONS.length;
    this.radioStep = 0;
    this.radioBeatTimer = 0;
    this.playBeep(520 + this.radioStationIdx * 70, 0.07);
    return RADIO_STATIONS[this.radioStationIdx];
  }

  getCurrentStation() {
    return RADIO_STATIONS[this.radioStationIdx];
  }

  _initContinuousLoops() {
    const ctx = this.ctx;

    // 1. Engine rumble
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

    // 2. Tire drift screech
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1150;
    skidFilter.Q.value = 4.5;

    this.skidGain = ctx.createGain();
    this.skidGain.gain.value = 0.0;

    const skidSrc = ctx.createBufferSource();
    skidSrc.buffer = this.noiseBuffer;
    skidSrc.loop = true;
    skidSrc.connect(skidFilter);
    skidFilter.connect(this.skidGain);
    this.skidGain.connect(this.master);
    skidSrc.start();

    // 3. Nitro turbo boost whoosh
    const nitroFilter = ctx.createBiquadFilter();
    nitroFilter.type = 'bandpass';
    nitroFilter.frequency.value = 620;
    nitroFilter.Q.value = 1.6;

    this.nitroGain = ctx.createGain();
    this.nitroGain.gain.value = 0.0;

    const nitroSrc = ctx.createBufferSource();
    nitroSrc.buffer = this.noiseBuffer;
    nitroSrc.loop = true;
    nitroSrc.connect(nitroFilter);
    nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.master);
    nitroSrc.start();

    // 4. Police siren hi-lo
    const sirenFilter = ctx.createBiquadFilter();
    sirenFilter.type = 'lowpass';
    sirenFilter.frequency.value = 1750;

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

  updateContinuous(dt, inVehicle, speed, isDrifting, isNitro, sirenActive) {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (inVehicle) {
      const absSpd = Math.abs(speed);
      const pitch = 46 + Math.min(125, absSpd * 3.0) + (isNitro ? 24 : 0);
      this.engineOsc.frequency.setTargetAtTime(pitch, now, 0.05);
      this.engineSub.frequency.setTargetAtTime(pitch * 0.5, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(170 + absSpd * 15, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.13 + Math.min(0.12, absSpd * 0.004), now, 0.06);

      // Step procedural Radio Porteña when inside any vehicle
      this._updateRadioStep(dt);
    } else {
      this.engineGain.gain.setTargetAtTime(0.0, now, 0.08);
    }

    this.skidGain.gain.setTargetAtTime(inVehicle && isDrifting ? 0.13 : 0.0, now, 0.05);
    this.nitroGain.gain.setTargetAtTime(inVehicle && isNitro ? 0.2 : 0.0, now, 0.06);

    if (sirenActive) {
      this.sirenTime += dt;
      const hi = Math.floor(this.sirenTime * 2.6) % 2 === 0;
      this.sirenOsc.frequency.setTargetAtTime(hi ? 780 : 585, now, 0.025);
      this.sirenGain.gain.setTargetAtTime(0.08, now, 0.12);
    } else {
      this.sirenGain.gain.setTargetAtTime(0.0, now, 0.12);
    }
  }

  _updateRadioStep(dt) {
    const station = RADIO_STATIONS[this.radioStationIdx];
    if (!station || station.genre === 'off' || this.muted) return;

    const stepDur = station.genre === 'tango' ? 0.3 : station.genre === 'rock' ? 0.2 : 0.22;
    this.radioBeatTimer += dt;
    if (this.radioBeatTimer < stepDur) return;
    this.radioBeatTimer -= stepDur;

    const step = this.radioStep++ % 16;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const playTone = (freq, type, dur, vol, cutoff = 1200) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = cutoff;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    };

    if (station.genre === 'tango') {
      // Marcato Tango bass + melancholic minor bandoneón melody (C minor)
      const bass = [130.8, 0, 155.6, 196.0, 174.6, 0, 196.0, 146.8, 130.8, 0, 196.0, 155.6, 146.8, 0, 123.5, 196.0];
      const lead = [523.3, 0, 466.2, 392.0, 349.2, 0, 392.0, 0, 523.3, 587.3, 622.3, 0, 587.3, 493.9, 523.3, 0];
      if (bass[step]) playTone(bass[step], 'triangle', 0.22, 0.075, 420);
      if (lead[step]) playTone(lead[step], 'sawtooth', 0.26, 0.042, 950);
    } else if (station.genre === 'rock') {
      // Driving 2001 Rock Nacional bass + gritty chord stabs (E minor)
      const bass = [82.4, 82.4, 98.0, 82.4, 130.8, 130.8, 110.0, 130.8, 98.0, 98.0, 110.0, 98.0, 146.8, 146.8, 123.5, 110.0];
      const lead = [329.6, 0, 392.0, 0, 523.3, 0, 493.9, 392.0, 392.0, 0, 440.0, 0, 587.3, 0, 493.9, 0];
      playTone(bass[step], 'sawtooth', 0.16, 0.068, 520);
      if (lead[step]) playTone(lead[step], 'square', 0.17, 0.032, 1300);
    } else if (station.genre === 'cumbia') {
      // Classic syncopated 2001 cumbia synth keyboard + bouncy bass
      const bass = [110.0, 0, 164.8, 130.8, 110.0, 0, 164.8, 130.8, 98.0, 0, 146.8, 123.5, 98.0, 0, 146.8, 123.5];
      const lead = [440.0, 523.3, 659.3, 0, 587.3, 523.3, 440.0, 0, 392.0, 493.9, 587.3, 0, 523.3, 493.9, 392.0, 0];
      if (bass[step]) playTone(bass[step], 'triangle', 0.18, 0.08, 450);
      if (lead[step]) playTone(lead[step], 'square', 0.14, 0.036, 1750);
    }
  }

  playHorn(isHeavy = false, volume = 0.85) {
    if (!this.unlocked || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freqs = isHeavy ? [165, 208] : [370, 466];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = isHeavy ? 680 : 1400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14 * volume, now);
      g.gain.setValueAtTime(0.14 * volume, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  playGarageService() {
    if (!this.unlocked || !this.ctx) return;
    // Pneumatic wrench + spray hiss
    this.playBeep(520, 0.12);
    setTimeout(() => this.playBeep(780, 0.18), 110);
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.48);
  }

  playReload() {
    if (!this.unlocked || !this.ctx) return;
    // Magazine release click + metallic slide rack
    this.playBeep(320, 0.06);
    setTimeout(() => this.playBeep(480, 0.06), 340);
    setTimeout(() => this.playBeep(720, 0.08), 640);
  }

  playPickup() {
    if (!this.unlocked || !this.ctx) return;
    this.playBeep(660, 0.1);
    setTimeout(() => this.playBeep(990, 0.16), 80);
  }

  playGunshot(isSmg = false, volume = 1.0) {
    if (!this.unlocked || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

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
