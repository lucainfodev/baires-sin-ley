import { RADIO_STATIONS } from '../config/constants.js';

/**
 * 100% Procedural Web Audio API Synthesizer for BAIRES: SIN LEY.
 * Features:
 * - Separate Master, SFX, and Radio gain buses + Mute toggle (key M)
 * - Dynamic engine rumble, tire drift screech, nitro turbo jet, dual-tone/air horn (H), ambient rain
 * - 3 Procedural Porteño Radio Stations (Tango Noir 98.3, Rock Nacional 101.5, Ritmo 2001 104.9)
 * - Gunshots, footsteps, crashes, explosions, police sirens, garage service, pickup & mission chimes
 */
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxGain = null;
    this.radioGain = null;
    this.noiseBuffer = null;

    this.muted = false;
    this.masterVolume = 0.55;
    this.sfxVolume = 0.88;
    this.radioVolume = 0.72;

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
    this.rainFilter = null;
    this.rainGain = null;
    this.subwayFilter = null;
    this.subwayGain = null;
    this.waterGain = null;
    this._lastTrafficAmt = 0;
    this._lastRainAmt = 0;
    this._lastFireAmt = 0;

    // Procedural Radio Porteña state
    this.radioStationIdx = 1; // Defaults to Tango Noir 98.3 when entering a car
    this.radioBeatTimer = 0;
    this.radioStep = 0;

    // Menu background music (/assets/audio/menu-theme.mp3) with autoplay unlock & smooth fade
    this.menuMusic = null;
    this._wantMenuMusic = false;
    this._menuFadeRaf = 0;
    this._menuUnlockBound = false;
    // Real Radio Porteña MP3 tracks (/assets/audio/radio/radio_*.mp3)
    this.radioTracks = {};
    this._activeRadioGenre = null;
    this._radioTrackFailed = {};

    // Decoded zero-latency Web Audio SFX buffers + seamless engine/siren loops + ambient loops
    this.sfxBuffers = {};
    this.loopNodes = {};
    this._sfxLoaded = false;
    this._lastHoverTime = 0;
    this._lastHurtTime = 0;
    this._lastImpactTime = 0;
    this._lastPlayerImpactTime = 0;
    this.rainAudio = null;
    this._rainFailed = false;
    this.fireAudio = null;
    this._fireFailed = false;
    this.trafficAudio = null;
    this._trafficFailed = false;

    if (typeof Audio !== 'undefined') {
      try {
        this.menuMusic = new Audio('/assets/audio/menu-theme.mp3');
        this.menuMusic.loop = true;
        this.menuMusic.preload = 'auto';
        this.menuMusic.volume = 0;
      } catch (_) {
        this.menuMusic = null;
      }

      try {
        this.rainAudio = new Audio('/assets/audio/sfx/raining.mp3');
        this.rainAudio.loop = true;
        this.rainAudio.preload = 'auto';
        this.rainAudio.volume = 0;
        this.rainAudio.addEventListener('error', () => { this._rainFailed = true; });
      } catch (_) {
        this._rainFailed = true;
      }

      try {
        this.fireAudio = new Audio('/assets/audio/sfx/fire_loop.mp3');
        this.fireAudio.loop = true;
        this.fireAudio.preload = 'metadata';
        this.fireAudio.volume = 0;
        this.fireAudio.addEventListener('error', () => { this._fireFailed = true; });
      } catch (_) {
        this._fireFailed = true;
      }

      try {
        this.trafficAudio = new Audio('/assets/audio/sfx/background_trafic.mp3');
        this.trafficAudio.loop = true;
        this.trafficAudio.preload = 'none';
        this.trafficAudio.volume = 0;
        this.trafficAudio.addEventListener('error', () => { this._trafficFailed = true; });
      } catch (_) {
        this._trafficFailed = true;
      }

      const trackUrls = {
        tango: '/assets/audio/radio/radio_tango.mp3',
        rock: '/assets/audio/radio/radio_rock.mp3',
        cumbia: '/assets/audio/radio/radio_cumbia.mp3'
      };
      for (const [genre, url] of Object.entries(trackUrls)) {
        try {
          const el = new Audio(url);
          el.loop = true;
          el.preload = 'none';
          el.volume = 0;
          el.addEventListener('error', () => {
            this._radioTrackFailed[genre] = true;
          });
          this.radioTracks[genre] = el;
        } catch (_) {
          this._radioTrackFailed[genre] = true;
        }
      }
    }

    this.unlocked = false;
  }

  _syncRadioTrack(inVehicle) {
    const station = RADIO_STATIONS[this.radioStationIdx];
    const desiredGenre = inVehicle && station && station.genre !== 'off' && !this._radioTrackFailed[station.genre]
      ? station.genre
      : null;

    if (this._activeRadioGenre && this._activeRadioGenre !== desiredGenre) {
      const prevEl = this.radioTracks[this._activeRadioGenre];
      if (prevEl && !prevEl.paused) prevEl.pause();
      this._activeRadioGenre = null;
    }

    if (!desiredGenre) return false;

    const el = this.radioTracks[desiredGenre];
    if (!el) return false;

    const vol = this._targetRadioVolume();
    if (Math.abs(el.volume - vol) > 0.01) el.volume = vol;

    if (this._activeRadioGenre !== desiredGenre || el.paused) {
      this._activeRadioGenre = desiredGenre;
      try {
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_) {}
    }
    return true;
  }

  _targetMenuVolume() {
    return this.muted ? 0 : Math.max(0, Math.min(1, this.masterVolume * 0.78 * this.radioVolume));
  }

  _targetRadioVolume() {
    return this.muted ? 0 : Math.max(0, Math.min(1, this.masterVolume * 0.36 * this.radioVolume));
  }

  _bindMenuAutoplayUnlock() {
    if (this._menuUnlockBound || typeof window === 'undefined') return;
    this._menuUnlockBound = true;
    const retry = () => {
      this._menuUnlockBound = false;
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
      this.unlock();
      if (this._wantMenuMusic) {
        this.startMenuMusic();
      }
    };
    window.addEventListener('pointerdown', retry, { once: true });
    window.addEventListener('keydown', retry, { once: true });
  }

  startMenuMusic() {
    this._wantMenuMusic = true;
    if (!this.menuMusic) return;
    if (this._menuFadeRaf) {
      cancelAnimationFrame(this._menuFadeRaf);
      this._menuFadeRaf = 0;
    }

    const targetVol = this._targetMenuVolume();
    const fadeIn = () => {
      if (!this._wantMenuMusic || !this.menuMusic) return;
      const cur = this.menuMusic.volume;
      const tgt = this._targetMenuVolume();
      if (Math.abs(tgt - cur) < 0.015) {
        this.menuMusic.volume = tgt;
        this._menuFadeRaf = 0;
        return;
      }
      this.menuMusic.volume = cur + (tgt - cur) * 0.08;
      this._menuFadeRaf = requestAnimationFrame(fadeIn);
    };

    try {
      if (this.menuMusic.paused) {
        this.menuMusic.volume = Math.min(this.menuMusic.volume, targetVol * 0.25);
        const p = this.menuMusic.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            this._menuFadeRaf = requestAnimationFrame(fadeIn);
          }).catch(() => {
            // Browser blocked autoplay before first gesture -> start automatically on first click/key
            this._bindMenuAutoplayUnlock();
          });
        } else {
          this._menuFadeRaf = requestAnimationFrame(fadeIn);
        }
      } else {
        this._menuFadeRaf = requestAnimationFrame(fadeIn);
      }
    } catch (_) {
      this._bindMenuAutoplayUnlock();
    }
  }

  stopMenuMusic(fadeMs = 600) {
    this._wantMenuMusic = false;
    if (!this.menuMusic) return;
    if (this._menuFadeRaf) {
      cancelAnimationFrame(this._menuFadeRaf);
      this._menuFadeRaf = 0;
    }
    if (this.menuMusic.paused) return;

    const startVol = this.menuMusic.volume;
    const startTime = performance.now();
    const fadeOut = (now) => {
      if (this._wantMenuMusic || !this.menuMusic) return;
      const t = Math.min(1, (now - startTime) / Math.max(100, fadeMs));
      this.menuMusic.volume = Math.max(0, startVol * (1 - t));
      if (t < 1) {
        this._menuFadeRaf = requestAnimationFrame(fadeOut);
      } else {
        this.menuMusic.pause();
        this.menuMusic.currentTime = 0;
        this._menuFadeRaf = 0;
      }
    };
    this._menuFadeRaf = requestAnimationFrame(fadeOut);
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        try {
          const p = this.ctx.resume();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (_) {}
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.masterVolume;
      this.master.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.master);

      this.radioGain = this.ctx.createGain();
      this.radioGain.gain.value = this.radioVolume;
      this.radioGain.connect(this.master);

      const sampleRate = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this._initContinuousLoops();
      this.unlocked = true;
      this._preloadSfxBuffers();

      if (this.ctx.state === 'suspended') {
        const p = this.ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (_) {
      this.unlocked = false;
    }
  }

  _preloadSfxBuffers() {
    if (this._sfxLoaded || !this.ctx || typeof fetch === 'undefined') return;
    this._sfxLoaded = true;
    const manifest = {
      pistol: '/assets/audio/sfx/gun_pistol.mp3',
      smg: '/assets/audio/sfx/gun_smg.mp3',
      shotgun: '/assets/audio/sfx/gun_shotgun.mp3',
      fal: '/assets/audio/sfx/gun_fal.mp3',
      reload: '/assets/audio/sfx/gun_reload.mp3',
      empty: '/assets/audio/sfx/gun_empty.mp3',
      punch1: '/assets/audio/sfx/male_punch1.mp3',
      punch2: '/assets/audio/sfx/male_punch2.mp3',
      molotov_break: '/assets/audio/sfx/molotov_break.mp3',
      explosion: '/assets/audio/sfx/explosion.mp3',
      car_door: '/assets/audio/sfx/car_door.mp3',
      crash_impact: '/assets/audio/sfx/crash_impact.mp3',
      horn_car1: '/assets/audio/sfx/horn_car1.mp3',
      horn_car2: '/assets/audio/sfx/horn_car2.mp3',
      pickup: '/assets/audio/sfx/pickup_item.mp3',
      step_walk: '/assets/audio/sfx/step_walking.mp3',
      step_run: '/assets/audio/sfx/step_running.mp3',
      ui_click: '/assets/audio/sfx/click_mouse.mp3',
      ui_hover: '/assets/audio/sfx/hover_mouse.mp3',
      police_radio: '/assets/audio/sfx/police_radio.mp3',
      player_hurt: '/assets/audio/sfx/hurt_player.mp3'
    };
    for (const [key, url] of Object.entries(manifest)) {
      fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
        .then((decoded) => {
          if (!decoded) return;
          // Auto-detect onset offset to skip any leading silence & measure peak for normalization
          const ch = decoded.getChannelData(0);
          let onsetSample = 0;
          let foundOnset = false;
          let peakAmp = 0;
          for (let i = 0; i < ch.length; i++) {
            const abs = Math.abs(ch[i]);
            if (abs > peakAmp) peakAmp = abs;
            if (!foundOnset && abs > 0.035) {
              onsetSample = Math.max(0, i - Math.floor(decoded.sampleRate * 0.004));
              foundOnset = true;
            }
          }
          const gainBoost =
            key === 'crash_impact' && peakAmp > 0.01
              ? Math.min(2.8, Math.max(1.15, 0.95 / peakAmp))
              : 1.0;
          this.sfxBuffers[key] = {
            buffer: decoded,
            onset: onsetSample / decoded.sampleRate,
            gainBoost
          };
        })
        .catch(() => {});
    }

    // Seamless Web Audio looping buffers for engines (car/moto/heavy idle+drive) & FPF/SAME sirens!
    const loopManifest = {
      engine_car_idle: '/assets/audio/sfx/engine_stoped_car_loop.mp3',
      engine_car_drive: '/assets/audio/sfx/engine_riding_car_loop.mp3',
      engine_moto: '/assets/audio/sfx/engine_moto_loop.mp3',
      engine_heavy_idle: '/assets/audio/sfx/engine_stoped_bus_loop.mp3',
      engine_heavy_drive: '/assets/audio/sfx/engine_truck_loop.mp3',
      siren_fpf: '/assets/audio/sfx/police_siren_loop.mp3',
      siren_same: '/assets/audio/sfx/same_siren_loop.mp3'
    };
    for (const [key, url] of Object.entries(loopManifest)) {
      fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
        .then((decoded) => {
          if (!decoded || !this.ctx || !this.sfxGain) return;
          const src = this.ctx.createBufferSource();
          src.buffer = decoded;
          src.loop = true;
          const gain = this.ctx.createGain();
          gain.gain.value = 0.0;
          let filter = null;
          let panner = null;
          if (key === 'siren_fpf' || key === 'siren_same') {
            filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 1800;
            src.connect(filter);
            filter.connect(gain);
            if (typeof this.ctx.createStereoPanner === 'function') {
              panner = this.ctx.createStereoPanner();
              panner.pan.value = 0;
              gain.connect(panner);
              panner.connect(this.sfxGain);
            } else {
              gain.connect(this.sfxGain);
            }
          } else {
            src.connect(gain);
            gain.connect(this.sfxGain);
          }
          src.start(this.ctx.currentTime);
          this.loopNodes[key] = { src, gain, filter, panner };
        })
        .catch(() => {});
    }
  }

  _playBuffer(key, volume = 1.0, rateJitter = 0.05, maxDuration = 0) {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return false;
    const entry = this.sfxBuffers[key];
    if (!entry || !entry.buffer) return false;
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = entry.buffer;
      if (rateJitter > 0) {
        src.playbackRate.value = 1 + (Math.random() - 0.5) * 2 * rateJitter;
      }
      const g = this.ctx.createGain();
      const boost = entry.gainBoost || 1.0;
      const peak = Math.max(0, Math.min(2.6, volume * boost));
      g.gain.setValueAtTime(peak, now);
      src.connect(g);
      g.connect(this.sfxGain);

      const offset = entry.onset || 0;
      const avail = Math.max(0.04, entry.buffer.duration - offset);
      if (maxDuration > 0 && maxDuration < avail) {
        const fadeStart = now + maxDuration * 0.62;
        const endTime = now + maxDuration;
        g.gain.setValueAtTime(peak, fadeStart);
        g.gain.exponentialRampToValueAtTime(0.001, endTime);
        src.start(now, offset, maxDuration + 0.015);
      } else {
        src.start(now, offset);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  _syncHtmlAudioMute() {
    const silent = this.muted || this.masterVolume <= 0.001 || this.sfxVolume <= 0.001;
    const syncEl = (el, amt, mult) => {
      if (!el) return;
      if (silent || amt <= 0.02) {
        el.volume = 0;
        if (!el.paused) el.pause();
      } else if (!el.paused) {
        el.volume = Math.max(0, Math.min(1, amt * this.masterVolume * this.sfxVolume * mult));
      }
    };
    syncEl(this.trafficAudio, this._lastTrafficAmt, 0.42);
    syncEl(this.rainAudio, this._lastRainAmt, 1.0);
    syncEl(this.fireAudio, this._lastFireAmt, 1.35);
  }

  pauseAmbience() {
    this._lastTrafficAmt = 0;
    this._lastRainAmt = 0;
    this._lastFireAmt = 0;
    for (const el of [this.trafficAudio, this.rainAudio, this.fireAudio]) {
      if (!el) continue;
      el.volume = 0;
      if (!el.paused) el.pause();
    }
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const silenceGain = (g) => {
      if (g) g.gain.setTargetAtTime(0.0, now, 0.02);
    };
    silenceGain(this.engineGain);
    silenceGain(this.skidGain);
    silenceGain(this.nitroGain);
    silenceGain(this.sirenGain);
    silenceGain(this.rainGain);
    silenceGain(this.subwayGain);
    silenceGain(this.waterGain);
    for (const node of Object.values(this.loopNodes)) {
      if (node && node.gain) node.gain.gain.setTargetAtTime(0.0, now, 0.02);
    }
  }

  setMasterVolume(v) {
    this.masterVolume = Math.max(0, Math.min(1, Number(v) || 0));
    if (this.master && this.ctx && !this.muted) {
      this.master.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.04);
    }
    if (this.menuMusic && this._wantMenuMusic && !this.menuMusic.paused) {
      this.menuMusic.volume = this._targetMenuVolume();
    }
    if (this._activeRadioGenre && this.radioTracks[this._activeRadioGenre]) {
      this.radioTracks[this._activeRadioGenre].volume = this._targetRadioVolume();
    }
    this._syncHtmlAudioMute();
  }

  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(v) || 0));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
    }
    this._syncHtmlAudioMute();
  }

  setRadioVolume(v) {
    this.radioVolume = Math.max(0, Math.min(1, Number(v) || 0));
    if (this.radioGain && this.ctx) {
      this.radioGain.gain.setTargetAtTime(this.radioVolume, this.ctx.currentTime, 0.04);
    }
    if (this.menuMusic && this._wantMenuMusic && !this.menuMusic.paused) {
      this.menuMusic.volume = this._targetMenuVolume();
    }
    if (this._activeRadioGenre && this.radioTracks[this._activeRadioGenre]) {
      this.radioTracks[this._activeRadioGenre].volume = this._targetRadioVolume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.04);
    }
    if (this.menuMusic && !this.menuMusic.paused) {
      this.menuMusic.volume = this._targetMenuVolume();
    }
    if (this._activeRadioGenre && this.radioTracks[this._activeRadioGenre]) {
      this.radioTracks[this._activeRadioGenre].volume = this._targetRadioVolume();
    }
    this._syncHtmlAudioMute();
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
    this.engineGain.connect(this.sfxGain);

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
    this.skidGain.connect(this.sfxGain);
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
    this.nitroGain.connect(this.sfxGain);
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
    this.sirenGain.connect(this.sfxGain);
    this.sirenOsc.start();

    // 5. Ambient Buenos Aires rain loop (softly muffled indoors/in-car)
    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'lowpass';
    this.rainFilter.frequency.value = 1400;

    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.0;

    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
    rainSrc.loop = true;
    rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.sfxGain);
    rainSrc.start();
  }

  _ensureSubwayNode() {
    if (this.subwayGain || !this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const ctx = this.ctx;
    this.subwayFilter = ctx.createBiquadFilter();
    this.subwayFilter.type = 'lowpass';
    this.subwayFilter.frequency.value = 130;

    this.subwayGain = ctx.createGain();
    this.subwayGain.gain.value = 0.0;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    src.connect(this.subwayFilter);
    this.subwayFilter.connect(this.subwayGain);
    this.subwayGain.connect(this.sfxGain);
    src.start();
  }

  _ensureWaterNode() {
    if (this.waterGain || !this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const ctx = this.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1350;
    filter.Q.value = 0.9;

    this.waterGain = ctx.createGain();
    this.waterGain.gain.value = 0.0;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    src.connect(filter);
    filter.connect(this.waterGain);
    this.waterGain.connect(this.sfxGain);
    src.start();
  }

  updateContinuous(dt, inVehicle, speed, isDrifting, isNitro, sirenActive, rainStrength = 0, fireStrength = 0, extra = {}) {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    const opts = extra || {};
    const vType = opts.vehicleType || 'sedan';
    const isMoto = vType === 'moto';
    const isHeavy = vType === 'colectivo' || vType === 'camion' || vType === 'firetruck' || vType === 'ambulance';
    const hasRpm = typeof opts.rpm === 'number';
    const rpmVal = hasRpm ? Math.max(0.12, Math.min(1.0, opts.rpm)) : 0;
    const shifting = !!opts.shifting;
    const shiftRateDip = shifting ? 0.88 : 1.0;
    const shiftGainDip = shifting ? 0.65 : 1.0;
    const turboSwell = hasRpm && rpmVal > 0.78 ? (rpmVal - 0.78) / 0.22 : 0;

    const setLoop = (key, vol, rate = 1.0) => {
      const node = this.loopNodes[key];
      if (!node) return false;
      node.gain.gain.setTargetAtTime(vol, now, 0.07);
      node.src.playbackRate.setTargetAtTime(rate, now, 0.06);
      return true;
    };

    const hasRealEngines = !!(
      this.loopNodes.engine_car_idle ||
      this.loopNodes.engine_car_drive ||
      this.loopNodes.engine_moto ||
      this.loopNodes.engine_heavy_idle ||
      this.loopNodes.engine_heavy_drive
    );

    if (inVehicle) {
      const absSpd = Math.abs(speed);
      const speedNorm = Math.min(1, absSpd / 24);
      const nitroRate = isNitro ? 0.24 : 0;

      if (hasRealEngines) {
        this.engineGain.gain.setTargetAtTime(0.0, now, 0.08);
        const driveBlend = hasRpm
          ? Math.min(1, Math.max(absSpd / 4.5, (rpmVal - 0.14) / 0.28))
          : Math.min(1, absSpd / 5.5);
        if (isMoto && this.loopNodes.engine_moto) {
          const motoRate = hasRpm
            ? (0.74 + rpmVal * 1.28 + nitroRate) * shiftRateDip
            : 0.82 + speedNorm * 0.85 + nitroRate;
          const motoVol = hasRpm
            ? (0.36 + rpmVal * 0.28 + turboSwell * 0.06) * shiftGainDip
            : 0.38 + speedNorm * 0.26;
          setLoop('engine_moto', motoVol, motoRate);
          setLoop('engine_car_idle', 0);
          setLoop('engine_car_drive', 0);
          setLoop('engine_heavy_idle', 0);
          setLoop('engine_heavy_drive', 0);
        } else if (isHeavy && (this.loopNodes.engine_heavy_idle || this.loopNodes.engine_heavy_drive)) {
          const idleRate = hasRpm ? (0.90 + rpmVal * 0.28) * shiftRateDip : 0.94 + speedNorm * 0.25;
          const driveRate = hasRpm
            ? (0.62 + rpmVal * 0.92 + nitroRate * 0.6) * shiftRateDip
            : 0.84 + speedNorm * 0.58 + nitroRate * 0.6;
          setLoop('engine_heavy_idle', 0.40 * (1 - driveBlend * 0.72) * (hasRpm ? shiftGainDip : 1), idleRate);
          setLoop('engine_heavy_drive', (0.46 * driveBlend + turboSwell * 0.06) * (hasRpm ? shiftGainDip : 1), driveRate);
          setLoop('engine_car_idle', 0);
          setLoop('engine_car_drive', 0);
          setLoop('engine_moto', 0);
        } else {
          const idleRate = hasRpm ? (0.90 + rpmVal * 0.28) * shiftRateDip : 0.95 + speedNorm * 0.25;
          const driveRate = hasRpm
            ? (0.68 + rpmVal * 1.15 + nitroRate) * shiftRateDip
            : 0.84 + speedNorm * 0.72 + nitroRate;
          setLoop('engine_car_idle', 0.36 * (1 - driveBlend * 0.75) * (hasRpm ? shiftGainDip : 1), idleRate);
          setLoop('engine_car_drive', (0.44 * driveBlend + turboSwell * 0.07) * (hasRpm ? shiftGainDip : 1), driveRate);
          setLoop('engine_moto', 0);
          setLoop('engine_heavy_idle', 0);
          setLoop('engine_heavy_drive', 0);
        }
      } else if (hasRpm) {
        const pitch = (44 + rpmVal * 135 + (isNitro ? 24 : 0)) * shiftRateDip;
        this.engineOsc.frequency.setTargetAtTime(pitch, now, 0.05);
        this.engineSub.frequency.setTargetAtTime(pitch * 0.5, now, 0.05);
        this.engineFilter.frequency.setTargetAtTime(160 + rpmVal * 420 + turboSwell * 160, now, 0.05);
        this.engineGain.gain.setTargetAtTime((0.09 + rpmVal * 0.09 + turboSwell * 0.02) * shiftGainDip, now, 0.05);
      } else {
        const pitch = 46 + Math.min(125, absSpd * 3.0) + (isNitro ? 24 : 0);
        this.engineOsc.frequency.setTargetAtTime(pitch, now, 0.05);
        this.engineSub.frequency.setTargetAtTime(pitch * 0.5, now, 0.05);
        this.engineFilter.frequency.setTargetAtTime(170 + absSpd * 15, now, 0.06);
        this.engineGain.gain.setTargetAtTime(0.09 + Math.min(0.09, absSpd * 0.003), now, 0.06);
      }

      // Play real Radio Porteña MP3 station when inside a vehicle (falls back to synth if unavailable)
      const usingRealRadio = this._syncRadioTrack(true);
      if (!usingRealRadio) {
        this._updateRadioStep(dt);
      }
    } else {
      this.engineGain.gain.setTargetAtTime(0.0, now, 0.08);
      setLoop('engine_car_idle', 0);
      setLoop('engine_car_drive', 0);
      setLoop('engine_moto', 0);
      setLoop('engine_heavy_idle', 0);
      setLoop('engine_heavy_drive', 0);
      this._syncRadioTrack(false);
    }

    this.skidGain.gain.setTargetAtTime(inVehicle && isDrifting ? 0.13 : 0.0, now, 0.05);
    const nitroTarget = inVehicle && isNitro ? 0.2 : inVehicle && turboSwell > 0 ? turboSwell * 0.045 : 0.0;
    this.nitroGain.gain.setTargetAtTime(nitroTarget, now, 0.06);

    // Distinct real FPF Police siren vs SAME 107 / Bomberos siren loops with 3D distance falloff, lowpass, Doppler & stereo panning!
    const fpfProx = typeof opts.fpfSirenProx === 'number'
      ? opts.fpfSirenProx
      : opts.fpfSiren ? 0.5 : sirenActive ? 0.5 : 0;
    const sameProx = typeof opts.sameSirenProx === 'number'
      ? opts.sameSirenProx
      : opts.sameSiren ? 0.5 : 0;
    const fpfDoppler = opts.fpfDoppler || 1.0;
    const sameDoppler = opts.sameDoppler || 1.0;
    const fpfPan = opts.fpfPan;
    const samePan = opts.samePan;
    const cabinDamp = inVehicle ? 0.72 : 1.0;

    const hasRealSiren = !!(this.loopNodes.siren_fpf || this.loopNodes.siren_same);
    if (hasRealSiren) {
      this.sirenGain.gain.setTargetAtTime(0.0, now, 0.1);
      const applySiren = (key, prox, doppler, pan) => {
        const node = this.loopNodes[key];
        if (!node) return;
        const vol = prox > 0.005 ? prox * 0.56 * cabinDamp : 0;
        node.gain.gain.setTargetAtTime(vol, now, 0.12);
        node.src.playbackRate.setTargetAtTime(doppler, now, 0.1);
        if (node.filter) {
          // Far sirens sound warm & muffled (~800Hz); close sirens open up (~6000Hz)!
          const cutoff = (800 + prox * 5200) * (inVehicle ? 0.78 : 1.0);
          node.filter.frequency.setTargetAtTime(cutoff, now, 0.12);
        }
        if (node.panner) {
          const clampedPan = typeof pan === 'number' ? Math.max(-0.85, Math.min(0.85, pan)) : 0;
          node.panner.pan.setTargetAtTime(clampedPan, now, 0.08);
        }
      };
      applySiren('siren_fpf', fpfProx, fpfDoppler, fpfPan);
      applySiren('siren_same', sameProx, sameDoppler, samePan);
    } else if (sirenActive) {
      this.sirenTime += dt;
      const hi = Math.floor(this.sirenTime * 2.6) % 2 === 0;
      this.sirenOsc.frequency.setTargetAtTime(hi ? 780 : 585, now, 0.025);
      this.sirenGain.gain.setTargetAtTime(0.08 * Math.max(fpfProx, sameProx, 0.25), now, 0.12);
    } else {
      this.sirenGain.gain.setTargetAtTime(0.0, now, 0.12);
    }

    // Procedural underground Subte tunnel rumble (lazy node, silent when inactive)
    const subwaySpeed = typeof opts.subwaySpeed === 'number' ? Math.max(0, opts.subwaySpeed) : 0;
    if (subwaySpeed > 0.1) {
      this._ensureSubwayNode();
      if (this.subwayGain && this.subwayFilter) {
        this.subwayFilter.frequency.setTargetAtTime(95 + Math.min(145, subwaySpeed * 6.5), now, 0.1);
        this.subwayGain.gain.setTargetAtTime(Math.min(0.26, 0.06 + subwaySpeed * 0.012), now, 0.1);
      }
    } else if (this.subwayGain) {
      this.subwayGain.gain.setTargetAtTime(0.0, now, 0.12);
    }

    // Procedural firetruck high-pressure water cannon jet (lazy node, silent when inactive)
    if (opts.waterSpraying) {
      this._ensureWaterNode();
      if (this.waterGain) this.waterGain.gain.setTargetAtTime(0.22, now, 0.06);
    } else if (this.waterGain) {
      this.waterGain.gain.setTargetAtTime(0.0, now, 0.08);
    }

    // Outdoor Buenos Aires background city traffic ambience!
    const trafficAmt = opts.outdoorTraffic ? (inVehicle ? 0.32 : 1.0) : 0;
    this._lastTrafficAmt = trafficAmt;
    if (this.trafficAudio && !this._trafficFailed) {
      const targetTrafficVol = this.muted
        ? 0
        : Math.max(0, Math.min(1, trafficAmt * this.masterVolume * this.sfxVolume * 0.42));
      if (trafficAmt > 0.02 && !this.muted && this.sfxVolume > 0.001) {
        this.trafficAudio.volume += (targetTrafficVol - this.trafficAudio.volume) * Math.min(1, dt * 4);
        if (this.trafficAudio.paused) {
          const p = this.trafficAudio.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } else {
        this.trafficAudio.volume = Math.max(0, this.trafficAudio.volume - dt * 1.2);
        if (this.trafficAudio.volume <= 0.005 && !this.trafficAudio.paused) {
          this.trafficAudio.pause();
        }
      }
    }

    const clampedRain = Math.max(0, Math.min(1, rainStrength || 0));
    this._lastRainAmt = clampedRain * (inVehicle ? 0.62 : 1.35);
    if (this.rainAudio && !this._rainFailed) {
      // Real Buenos Aires ambient rain recording (louder outdoors, softly muffled inside vehicles, paused indoors/paused)
      const targetRainVol = this.muted
        ? 0
        : Math.max(0, Math.min(1, this._lastRainAmt * this.masterVolume * this.sfxVolume));
      if (clampedRain > 0.02 && !this.muted && this.sfxVolume > 0.001) {
        this.rainAudio.volume += (targetRainVol - this.rainAudio.volume) * Math.min(1, dt * 6);
        if (this.rainAudio.paused) {
          const p = this.rainAudio.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } else {
        this.rainAudio.volume = Math.max(0, this.rainAudio.volume - dt * 1.4);
        if (this.rainAudio.volume <= 0.005 && !this.rainAudio.paused) {
          this.rainAudio.pause();
        }
      }
      if (this.rainGain) this.rainGain.gain.setTargetAtTime(0.0, now, 0.15);
    } else if (this.rainGain && this.rainFilter) {
      if (clampedRain > 0.01) {
        this.rainFilter.frequency.setTargetAtTime(inVehicle ? 520 : 1450, now, 0.18);
        this.rainGain.gain.setTargetAtTime(clampedRain * (inVehicle ? 0.055 : 0.11), now, 0.18);
      } else {
        this.rainGain.gain.setTargetAtTime(0.0, now, 0.2);
      }
    }

    // Real crackling fire loop when near active Molotov flames or burning cars
    const clampedFire = Math.max(0, Math.min(1, fireStrength || 0));
    this._lastFireAmt = clampedFire;
    if (this.fireAudio && !this._fireFailed) {
      const targetFireVol = this.muted
        ? 0
        : Math.max(0, Math.min(1, clampedFire * this.masterVolume * this.sfxVolume * 1.35));
      if (clampedFire > 0.02 && !this.muted && this.sfxVolume > 0.001) {
        this.fireAudio.volume += (targetFireVol - this.fireAudio.volume) * Math.min(1, dt * 8);
        if (this.fireAudio.paused) {
          const p = this.fireAudio.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } else {
        this.fireAudio.volume = Math.max(0, this.fireAudio.volume - dt * 2.0);
        if (this.fireAudio.volume <= 0.005 && !this.fireAudio.paused) {
          this.fireAudio.pause();
        }
      }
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
      g.connect(this.radioGain);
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

  playFootstep(isSprinting = false) {
    if (!this.unlocked || !this.ctx) return;
    const key = isSprinting ? 'step_run' : 'step_walk';
    if (this._playBuffer(key, isSprinting ? 0.72 : 0.54, 0.08, 0.26)) return;
    if (!this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = isSprinting ? 0.065 : 0.05;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = (isSprinting ? 480 : 360) + Math.random() * 110;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isSprinting ? 0.1 : 0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 1.2, dur + 0.01);
  }

  playHorn(isHeavy = false, volume = 0.85) {
    if (!this.unlocked || !this.ctx) return;
    const key = isHeavy ? 'horn_car2' : 'horn_car1';
    if (this._playBuffer(key, volume * 0.92, 0.03, 0.55)) return;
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
      g.connect(this.sfxGain);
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
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.48);
  }

  playReload() {
    if (!this.unlocked || !this.ctx) return;
    if (this._playBuffer('reload', 0.9, 0.03)) return;
    // Fallback synth: magazine release click + metallic slide rack
    this.playBeep(320, 0.06);
    setTimeout(() => this.playBeep(480, 0.06), 340);
    setTimeout(() => this.playBeep(720, 0.08), 640);
  }

  playEmptyClick() {
    if (!this.unlocked || !this.ctx) return;
    if (this._playBuffer('empty', 0.85, 0.04)) return;
    this.playBeep(260, 0.06);
  }

  playMeleePunch(isFinisher = false) {
    if (!this.unlocked || !this.ctx) return;
    const key = Math.random() > 0.5 ? 'punch1' : 'punch2';
    if (this._playBuffer(key, isFinisher ? 1.15 : 0.88, 0.08)) return;
    this.playImpact(isFinisher ? 11.5 : 7.5);
  }

  playMolotovBreak() {
    if (!this.unlocked || !this.ctx) return;
    if (this._playBuffer('molotov_break', 1.0, 0.05)) return;
    this.playExplosion();
  }

  playCarDoor() {
    if (!this.unlocked || !this.ctx) return;
    if (this._playBuffer('car_door', 0.88, 0.04, 0.45)) return;
    this.playBeep(340, 0.07);
  }

  playPoliceRadio() {
    if (!this.unlocked || !this.ctx) return;
    const entry = this.sfxBuffers.police_radio;
    if (entry && entry.buffer && this.sfxGain) {
      try {
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = entry.buffer;
        const maxOff = Math.max(0, entry.buffer.duration - 2.2);
        const startOff = Math.random() * maxOff;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.75, now);
        g.gain.setValueAtTime(0.75, now + 1.45);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
        src.connect(g);
        g.connect(this.sfxGain);
        src.start(now, startOff, 1.95);
        return;
      } catch (_) {}
    }
    this.playBeep(820, 0.16);
  }

  playUiHover() {
    if (!this.unlocked || !this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this._lastHoverTime < 65) return;
    this._lastHoverTime = nowMs;
    this._playBuffer('ui_hover', 0.65, 0.03, 0.16);
  }

  playUiClick() {
    if (!this.unlocked) this.unlock();
    if (!this.unlocked || !this.ctx) return;
    this._playBuffer('ui_click', 0.85, 0.02, 0.2);
  }

  playPlayerHurt() {
    if (!this.unlocked || !this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this._lastHurtTime < 420) return;
    this._lastHurtTime = nowMs;
    this._playBuffer('player_hurt', 0.92, 0.06, 0.65);
  }

  playPickup() {
    if (!this.unlocked || !this.ctx) return;
    if (this._playBuffer('pickup', 0.85, 0.04, 0.45)) return;
    this.playBeep(660, 0.1);
    setTimeout(() => this.playBeep(990, 0.16), 80);
  }

  playGunshot(weaponOrIsSmg = 'pistol', volume = 1.0) {
    if (!this.unlocked || !this.ctx) return;
    const key = typeof weaponOrIsSmg === 'string'
      ? weaponOrIsSmg
      : weaponOrIsSmg
        ? 'smg'
        : 'pistol';
    const gainScale = key === 'shotgun' ? 1.12 : key === 'fal' ? 1.05 : key === 'smg' ? 0.86 : 0.94;
    // Slice burst recordings to a crisp single shot with smooth tail fade-out!
    const maxDur = key === 'smg' ? 0.14 : key === 'fal' ? 0.24 : key === 'pistol' ? 0.30 : 0.68;
    if (this._playBuffer(key, volume * gainScale, 0.06, maxDur)) return;

    const isSmg = key === 'smg';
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
    gain.connect(this.sfxGain);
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
    oGain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playImpact(strength = 1.0, distanceScale = 1.0, isPlayer = false) {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const nowMs = performance.now();
    if (isPlayer) {
      if (nowMs - this._lastPlayerImpactTime < 85) return;
      this._lastPlayerImpactTime = nowMs;
    } else {
      if (nowMs - this._lastImpactTime < 220) return;
      this._lastImpactTime = nowMs;
    }

    const distGain = Math.max(0.14, Math.min(1.0, distanceScale));
    const baseVol = isPlayer
      ? Math.min(1.85, 0.92 + strength * 0.075)
      : Math.min(1.25, (0.62 + strength * 0.05) * distGain);
    const playedSample = this._playBuffer('crash_impact', baseVol, 0.07, 1.85);

    // Punchy low-end chassis thump (layered with crash_impact.mp3 so car & moto hits ALWAYS cut through engine/radio!)
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const thumpVol = Math.min(0.7, (isPlayer ? 0.28 + strength * 0.028 : (0.16 + strength * 0.018) * distGain));
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(108, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    const og = ctx.createGain();
    og.gain.setValueAtTime(thumpVol, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.21);

    if (playedSample) return;

    const vol = Math.min(0.55, (0.18 + strength * 0.026) * distGain);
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
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.26);
  }

  playExplosion(distScale = 1.0) {
    if (!this.unlocked || !this.ctx) return;
    const scale = Math.max(0.12, Math.min(1.0, Number.isFinite(distScale) ? distScale : 1.0));
    if (this._playBuffer('explosion', 1.15 * scale, 0.05)) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(580, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.9);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.75 * scale, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 1.0);
  }

  playThunder(intensity = 1.0) {
    if (!this.unlocked || !this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const scale = Math.max(0.2, Math.min(1.4, Number.isFinite(intensity) ? intensity : 1.0));

    // Rolling low-passed noise rumble
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.45);
    filter.frequency.exponentialRampToValueAtTime(62, now + 2.4);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.52 * scale, now + 0.08);
    gain.gain.linearRampToValueAtTime(0.32 * scale, now + 0.55);
    gain.gain.linearRampToValueAtTime(0.42 * scale, now + 0.9);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.65);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 0.5);
    src.stop(now + 2.7);

    // Sub-bass pressure drop
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(72, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.45);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.34 * scale, now + 0.09);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.55);

    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 1.6);
  }

  playTireBlowout() {
    if (!this.unlocked || !this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Sharp rubber blowout pop
    const pop = ctx.createBufferSource();
    pop.buffer = this.noiseBuffer;
    const popFilter = ctx.createBiquadFilter();
    popFilter.type = 'bandpass';
    popFilter.frequency.value = 980;
    popFilter.Q.value = 1.1;
    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.48, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    pop.connect(popFilter);
    popFilter.connect(popGain);
    popGain.connect(this.sfxGain);
    pop.start(now, Math.random() * 0.5, 0.13);

    const thump = ctx.createOscillator();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(145, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.34, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    thump.connect(thumpGain);
    thumpGain.connect(this.sfxGain);
    thump.start(now);
    thump.stop(now + 0.11);

    // Escaping air hiss
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'highpass';
    hissFilter.frequency.value = 2400;
    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.18, now + 0.03);
    hissGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    hiss.connect(hissFilter);
    hissFilter.connect(hissGain);
    hissGain.connect(this.sfxGain);
    hiss.start(now + 0.03, Math.random() * 0.5, 0.45);
  }

  playHitmarker(isHeadshot = false) {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const tick = (startAt, freq, dur) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startAt);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, startAt + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, startAt);
      g.gain.exponentialRampToValueAtTime(0.001, startAt + dur);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(startAt);
      osc.stop(startAt + dur + 0.01);
    };

    if (isHeadshot) {
      tick(now, 1950, 0.038);
      tick(now + 0.052, 2650, 0.052);
    } else {
      tick(now, 1450, 0.04);
    }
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
    gain.connect(this.sfxGain);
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
