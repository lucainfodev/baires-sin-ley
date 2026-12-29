import './style.css';
import { GAME_STATES } from './config/constants.js';
import { Engine } from './core/Engine.js';
import { InputManager } from './core/InputManager.js';
import { AudioManager } from './core/AudioManager.js';
import { TextureGenerator } from './world/TextureGenerator.js';
import { CollisionSystem } from './world/CollisionSystem.js';
import { CityBuilder, LANDMARKS, STUNT_RAMPS } from './world/CityBuilder.js';
import { Player } from './entities/Player.js';
import { Vehicle } from './entities/Vehicle.js';
import { NPCManager } from './entities/NPC.js';
import { TrafficManager } from './entities/TrafficManager.js';
import { PoliceAI } from './entities/PoliceAI.js';
import { EmergencyServices } from './entities/EmergencyServices.js';
import { WeaponSystem } from './gameplay/WeaponSystem.js';
import { MissionManager } from './gameplay/MissionManager.js';
import { WorldActivities } from './gameplay/WorldActivities.js';
import { InteriorManager } from './gameplay/InteriorManager.js';
import { StreetLifeSystem } from './gameplay/StreetLifeSystem.js';
import { SubwaySystem } from './world/SubwaySystem.js';
import { HUD } from './ui/HUD.js';
import { Menu } from './ui/Menu.js';

const SAVE_KEY = 'baires_sin_ley_save_v1';

/**
 * BAIRES: SIN LEY v2.3 — Main Entrypoint & Production Open-World Game Loop:
 * - 4x4 Zone Chunk Streaming (low RAM / VRAM footprint)
 * - Exact 2D OBB SAT Vehicle-to-Vehicle Collisions with PIT Spin Physics
 * - Seamless Enterable 3D Interiors (Kiosco, Armería, Pizzería, Refugio & Purchasable San Telmo Depto)
 * - LocalStorage Save/Load System
 */
class Game {
  constructor() {
    this.container = document.getElementById('game-container');
    this.uiRoot = document.getElementById('ui-root');

    this.state = GAME_STATES.MENU;
    this.lastEndType = 'wasted';
    this.elapsed = 0;
    this.lastTime = performance.now();
    this._pauseRenderAccum = 0;
    this.showFps = false;
    this._allActors = [];
    this._frameLights = [];
    this._footstepTimer = 0;
    this._lastWantedStars = 0;
    this._stuntBannerTimer = 0;
    this.completedStunts = new Set();
    this.customGpsPin = null;
    this._onVehicleCrashBound = (v, evt, spd, meta) => this._handleVehicleCrash(v, evt, spd, meta);
    this._onVehicleExplodeBound = (v) => this._handleVehicleCrash(v, 'explode');

    // 1. Core & Streamed World (with WebGL fallback guard)
    try {
      this.engine = new Engine(this.container);
    } catch (err) {
      const boot = document.getElementById('boot-loader');
      if (boot) boot.remove();
      this.uiRoot.innerHTML = `
        <div class="webgl-fallback">
          <h2>BAIRES: SIN LEY — ERROR DE WEBGL</h2>
          <p>No se pudo inicializar el motor 3D WebGL en este navegador. Verificá que la aceleración por hardware esté activada y recargá la página.</p>
        </div>
      `;
      return;
    }

    this.engine.onContextLost = () => {
      if (this.state === GAME_STATES.PLAYING) this.pauseGame();
    };
    this.engine.onThunder = (intensity) => this.audio?.playThunder?.(intensity);

    this.input = new InputManager(this.engine.renderer.domElement);
    this.input.onPointerLockLost = () => {
      if (this.state === GAME_STATES.PLAYING) this.pauseGame();
    };
    this.input.onPausePressed = () => {
      if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED) {
        this.togglePause();
      }
    };
    this.audio = new AudioManager();

    this.texGen = new TextureGenerator(this.engine.renderer.capabilities.getMaxAnisotropy());
    this.collisions = new CollisionSystem();
    this.city = new CityBuilder(this.engine.scene, this.texGen, this.collisions);
    this.minimapData = this.city.build();

    // 2. Entities & Gameplay Systems
    this.vehicles = [];
    this.player = new Player(this.engine.scene);
    this.player.onDamage = () => this.audio.playPlayerHurt();
    this.npcManager = new NPCManager(this.engine.scene);
    this.traffic = new TrafficManager(this.engine.scene, this.vehicles);
    this.police = new PoliceAI(this.engine.scene, this.vehicles);
    this.weapons = new WeaponSystem(this.engine.scene);

    // 3. UI, Missions, World Activities & 3D Interiors
    this.hud = new HUD(this.uiRoot, this.minimapData, () => this.togglePause());
    this.missions = new MissionManager(
      this.engine.scene,
      this.audio,
      this.hud,
      this.police,
      this.npcManager,
      this.vehicles
    );
    this.activities = new WorldActivities(
      this.engine.scene,
      this.audio,
      this.hud,
      this.police
    );
    this.interiors = new InteriorManager(
      this.engine.scene,
      this.city,
      this.audio,
      this.hud,
      this.police
    );
    this.interiors.onRentReady = (amount) => {
      this.hud.showSubtitle(
        'PROPIEDADES:',
        `Tenés $${Math.floor(amount).toLocaleString('es-AR')} ARS de renta lista para cobrar.`
      );
    };
    this.subway = new SubwaySystem(this.engine.scene, this.city, this.audio, this.hud);
    this.emergency = new EmergencyServices(this.engine.scene, this.vehicles, this.hud, this.audio);
    this.streetLife = new StreetLifeSystem(this.engine.scene);

    this.menu = new Menu(this.uiRoot, this.minimapData, {
      onContinue: () => this.startGame(true),
      onNewGame: () => this.startGame(false),
      onRestart: () => this.restartAfterEnd(),
      onResume: () => this.resumeGame(),
      onReturnToTitle: () => this.returnToTitle(),
      getSavedSummary: () => this.getSavedSummary(),
      getVenues: () => this.interiors.venues,
      onQualityChange: (q) => {
        const preset = this.engine.applyQuality(q);
        this.city.setQualityRainRatio(preset.rainRatio);
      },
      onTimeChange: (t) => this.engine.setTimeMode(t),
      onWeatherChange: (w) => this.engine.setWeatherMode(w),
      onSetFps: (flag) => {
        this.showFps = flag;
        this.hud.setFpsVisible(flag);
      },
      onSetMuted: (flag) => {
        if (this.audio.muted !== flag) this.audio.toggleMute();
      },
      onSfxVolumeChange: (v) => this.audio.setSfxVolume(v),
      onRadioVolumeChange: (v) => this.audio.setRadioVolume(v),
      onSensitivityChange: (v) => {
        this.input.mouseSensitivity = v;
      },
      onInvertYChange: (flag) => {
        this.input.invertY = flag;
      },
      onUiHover: () => this.audio.playUiHover(),
      onUiClick: () => this.audio.playUiClick(),
      onReplayMission: (missionId) => {
        this.resumeGame();
        this.activities.stopTaxiMode();
        this.missions.startMissionById(missionId);
      },
      onAbortMission: () => {
        this.missions.abortCurrentMission();
        this.resumeGame();
      }
    });
    this.menu.onCustomGpsChange = (pin) => {
      this.customGpsPin = pin;
    };

    // Apply persisted user settings immediately on startup
    const savedCfg = this.menu.getSettings();
    const initialPreset = this.engine.applyQuality(savedCfg.quality);
    this.city.setQualityRainRatio(initialPreset.rainRatio);
    this.engine.setTimeMode(savedCfg.time);
    this.engine.setWeatherMode(savedCfg.weather);
    this.showFps = savedCfg.fps;
    this.hud.setFpsVisible(savedCfg.fps);
    if (savedCfg.muted) this.audio.toggleMute();
    this.audio.setSfxVolume(savedCfg.sfxVol / 100);
    this.audio.setRadioVolume(savedCfg.radioVol / 100);
    this.input.mouseSensitivity = savedCfg.sensitivity / 100;
    this.input.invertY = savedCfg.invertY;

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        if (this.state === GAME_STATES.PLAYING) this.pauseGame();
        else if (this.state === GAME_STATES.PAUSED) this.resumeGame();
      } else if (e.code === 'KeyM' && (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED)) {
        const muted = this.audio.toggleMute();
        this.menu.syncMuteLabel(muted);
      }
    });

    this._spawnGarageFleet();
    this.traffic.spawnInitialTraffic();
    this.npcManager.spawnInitialCivilians();

    // Dismiss initial boot loader smoothly once world & entities are ready
    const bootEl = document.getElementById('boot-loader');
    if (bootEl) {
      bootEl.style.transition = 'opacity 0.35s ease';
      bootEl.style.opacity = '0';
      setTimeout(() => bootEl.remove(), 380);
    }

    // Start menu background theme (handles browser autoplay unlock automatically)
    this.audio.startMenuMusic();

    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _collectLivingActors() {
    const out = this._allActors;
    out.length = 0;
    const npcs = this.npcManager.getAllLivingNPCs();
    for (let i = 0; i < npcs.length; i++) out.push(npcs[i]);
    const cops = this.police.getLivingOfficers();
    for (let i = 0; i < cops.length; i++) out.push(cops[i]);
    return out;
  }

  saveProgress() {
    try {
      const interiorState = this.interiors.getSaveState();
      const weaponState = this.weapons.getSaveState();
      const activityState = this.activities.getSaveState();
      const payload = {
        version: 2,
        money: Math.floor(this.player.money),
        health: Math.ceil(this.player.health),
        armor: Math.ceil(this.player.armor),
        missionIdx: this.missions.currentMissionIndex,
        missionsCompleted: this.missions.missionsCompleted,
        shotgunUnlocked: weaponState.shotgunUnlocked,
        weapons: weaponState,
        outfitIndex: this.player.outfitIndex,
        ownedProperties: interiorState.ownedProperties,
        pendingRent: interiorState.pendingRent,
        taxiFaresCompleted: activityState.taxiFaresCompleted,
        serviceCompletedCount: activityState.serviceCompletedCount || 0,
        completedStunts: Array.from(this.completedStunts),
        cyclePhase: this.engine.cyclePhase
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  loadProgressIfPresent() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (typeof data.money === 'number') this.player.money = data.money;
      if (typeof data.health === 'number') this.player.health = Math.max(25, Math.min(this.player.maxHealth, data.health));
      if (typeof data.armor === 'number') this.player.armor = Math.max(0, Math.min(this.player.maxArmor, data.armor));
      if (typeof data.missionIdx === 'number') this.missions.currentMissionIndex = data.missionIdx;
      if (typeof data.missionsCompleted === 'number') this.missions.missionsCompleted = data.missionsCompleted;
      if (data.weapons) {
        this.weapons.restoreSaveState(data.weapons, this.player);
      } else if (typeof data.shotgunUnlocked === 'boolean') {
        this.weapons.shotgunUnlocked = data.shotgunUnlocked;
      }
      if (typeof data.outfitIndex === 'number') this.player.applyOutfitIndex(data.outfitIndex);
      this.interiors.restoreSaveState({
        ownedProperties: Array.isArray(data.ownedProperties) ? data.ownedProperties : [],
        pendingRent: typeof data.pendingRent === 'number' ? data.pendingRent : 0
      });
      if (typeof data.taxiFaresCompleted === 'number' || typeof data.serviceCompletedCount === 'number') {
        this.activities.restoreSaveState({
          taxiFaresCompleted: data.taxiFaresCompleted || 0,
          serviceCompletedCount: data.serviceCompletedCount || 0
        });
      }
      this.completedStunts.clear();
      if (Array.isArray(data.completedStunts)) {
        for (const id of data.completedStunts) this.completedStunts.add(id);
      }
      if (typeof data.cyclePhase === 'number' && this.engine.timeMode === 'auto') {
        this.engine.cyclePhase = data.cyclePhase % 1.0;
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  _spawnGarageFleet() {
    const gx = LANDMARKS.GARAGE.x;
    const gz = LANDMARKS.GARAGE.z;

    const presets = [
      { type: 'taxi', x: gx - 8, z: gz + 20, yaw: Math.PI / 2 },
      { type: 'sedan', x: gx + 9, z: gz + 20, yaw: -Math.PI / 2 },
      { type: 'compacto', x: gx - 14, z: gz + 20, yaw: Math.PI / 2, color: 0xb82228 },
      { type: 'camion', x: gx + 18, z: gz + 20, yaw: -Math.PI / 2, color: 0x1d4a7a },
      { type: 'suv', x: gx + 14, z: gz + 10, yaw: 0, color: 0x1c2530 },
      { type: 'moto', x: gx - 2, z: gz + 17, yaw: 0, color: 0xb81d24 },
      { type: 'pickup', x: gx - 12, z: gz + 8, yaw: 0 },
      { type: 'sport', x: -116, z: -80, yaw: Math.PI / 2, color: 0x1c54b8 },
      { type: 'police', x: -64, z: 0, yaw: Math.PI / 2 },
      { type: 'pickup', x: 244, z: 62, yaw: Math.PI },
      { type: 'suv', x: LANDMARKS.RESIDENCIAL_BELGRANO.x - 14, z: LANDMARKS.RESIDENCIAL_BELGRANO.z + 24, yaw: 0, color: 0x2c4034 },
      { type: 'moto', x: LANDMARKS.RESIDENCIAL_BELGRANO.x + 14, z: LANDMARKS.RESIDENCIAL_BELGRANO.z + 24, yaw: Math.PI, color: 0x1b4e8c },
      { type: 'pickup', x: LANDMARKS.CAMPO_ESTANCIA.x + 2, z: LANDMARKS.CAMPO_ESTANCIA.z + 18, yaw: Math.PI / 2, color: 0x783822 },
      { type: 'moto', x: LANDMARKS.CAMPO_ESTANCIA.x - 10, z: LANDMARKS.CAMPO_ESTANCIA.z + 16, yaw: 0, color: 0xd47d17 },
      { type: 'ambulance', x: LANDMARKS.HOSPITAL.spawnX + 10, z: LANDMARKS.HOSPITAL.spawnZ + 2, yaw: Math.PI / 2 },
      { type: 'firetruck', x: LANDMARKS.HOSPITAL.spawnX - 11, z: LANDMARKS.HOSPITAL.spawnZ + 2, yaw: -Math.PI / 2 },
      { type: 'police', x: LANDMARKS.COMISARIA.spawnX + 10, z: LANDMARKS.COMISARIA.spawnZ + 2, yaw: Math.PI / 2 }
    ];

    for (const p of presets) {
      this.vehicles.push(new Vehicle(this.engine.scene, p.type, p.x, p.z, p.yaw, p.color));
    }
  }

  getSavedSummary() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const d = JSON.parse(raw);
      return {
        money: Number(d.money) || 0,
        missionsCompleted: Number(d.missionsCompleted) || 0
      };
    } catch (_) {
      return null;
    }
  }

  getPauseSnapshot() {
    const waypoints = this.activities.taxiActive && this.activities.getTaxiWaypoint()
      ? [this.activities.getTaxiWaypoint()]
      : this.missions.getMinimapWaypoints();
    return {
      player: this.subway.isUnderground
        ? { x: this.player.x, z: 18, yaw: this.player.yaw }
        : this.player,
      indoors: this.interiors.isIndoors(),
      money: this.player.money,
      missionsCompleted: this.missions.missionsCompleted,
      shotgunUnlocked: this.weapons.shotgunUnlocked,
      pendingRent: this.interiors.pendingRent,
      taxiFares: this.activities.taxiFaresCompleted,
      serviceCompleted: this.activities.serviceCompletedCount || 0,
      missionActive: this.missions.state === 'active',
      completedStunts: Array.from(this.completedStunts),
      customGpsPin: this.customGpsPin,
      venues: this.interiors.venues,
      waypoints
    };
  }

  startGame(loadSave = false) {
    this.audio.unlock();
    this.audio.stopMenuMusic(650);
    this.state = GAME_STATES.PLAYING;
    this.input.setEnabled(true);
    this.hud.setVisible(true);
    if (this.interiors.isIndoors()) {
      this.interiors.exitVenue(this.player);
    }
    if (this.subway.isUnderground) {
      this.subway.exitToSurface(this.player);
    }
    this.police.reset();
    this.emergency.reset();
    this.streetLife.reset();
    this.weapons.refillMagazines();
    this.activities.stopTaxiMode();
    this.player.reset(LANDMARKS.GARAGE.x, LANDMARKS.GARAGE.z + 24);
    this.engine.camYaw = 0;
    this.city.forceLoadAround(this.player.x, this.player.z);

    if (loadSave && this.loadProgressIfPresent()) {
      this.missions.prepareCurrentMissionStart();
    } else {
      this.player.money = 0;
      this.weapons.shotgunUnlocked = false;
      this.weapons.resetAmmo(this.player);
      this.weapons.switchWeapon('pistol', this.player);
      this.player.applyOutfitIndex(0);
      this.interiors.restoreSaveState({ ownedProperties: [], pendingRent: 0 });
      this.activities.restoreSaveState({ taxiFaresCompleted: 0, serviceCompletedCount: 0 });
      this.completedStunts.clear();
      this.customGpsPin = null;
      this.menu.customGpsPin = null;
      this.missions.startCampaign();
    }
  }

  returnToTitle() {
    if (this.interiors.isIndoors()) {
      this.interiors.exitVenue(this.player);
    }
    if (this.subway.isUnderground) {
      this.subway.exitToSurface(this.player);
    }
    this.state = GAME_STATES.MENU;
    this.input.setEnabled(false);
    this.hud.setVisible(false);
    this.audio.pauseAmbience();
    this.city.forceLoadAround(0, 0);
    this.menu.showTitle();
    this.audio.startMenuMusic();
  }

  pauseGame() {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.state = GAME_STATES.PAUSED;
    this.input.setEnabled(false);
    this.audio.pauseAmbience();
    this.menu.showPause(this.audio.muted, this.getPauseSnapshot());
  }

  resumeGame() {
    if (this.state !== GAME_STATES.PAUSED) return;
    this.menu.hideAll();
    this.state = GAME_STATES.PLAYING;
    this.input.setEnabled(true);
    this.lastTime = performance.now();
  }

  togglePause() {
    if (this.state === GAME_STATES.PLAYING) this.pauseGame();
    else if (this.state === GAME_STATES.PAUSED) this.resumeGame();
  }

  restartAfterEnd() {
    this.audio.unlock();
    this.state = GAME_STATES.PLAYING;
    this.input.setEnabled(true);
    this.hud.setVisible(true);

    if (this.interiors.isIndoors()) {
      this.interiors.exitVenue(this.player);
    }
    if (this.subway.isUnderground) {
      this.subway.exitToSurface(this.player);
    }
    this.police.reset();
    this.emergency.reset();
    this.streetLife.reset();
    this.weapons.refillMagazines();
    this.activities.stopTaxiMode();

    // Classic GTA Respawn: BAJADO -> Hospital Porteño (SAME), EN CANA -> Comisaría 1ª (FPF)!
    const isBusted = this.lastEndType === 'busted';
    const spawnPt = isBusted
      ? { x: LANDMARKS.COMISARIA.spawnX, z: LANDMARKS.COMISARIA.spawnZ }
      : { x: LANDMARKS.HOSPITAL.spawnX, z: LANDMARKS.HOSPITAL.spawnZ };

    this.player.reset(spawnPt.x, spawnPt.z);
    if (isBusted) {
      const bail = Math.min(this.player.money, 1000);
      this.player.money -= bail;
      this.hud.showSubtitle(
        'COMISARÍA 1ª · FPF:',
        bail > 0
          ? `Te largaron bajo fianza (-$${bail.toLocaleString('es-AR')} ARS). Cuidate de la FPF.`
          : 'Te soltaron de la Comisaría 1ª (FPF). Dejá de buscar quilombo.'
      );
    } else {
      const fee = Math.min(this.player.money, 500);
      this.player.money -= fee;
      this.hud.showSubtitle(
        'HOSPITAL PORTEÑO · SAME:',
        fee > 0
          ? `Te dieron el alta en guardia (-$${fee.toLocaleString('es-AR')} ARS gastos médicos).`
          : 'Te dieron el alta en la guardia del Hospital Porteño.'
      );
    }
    this.city.forceLoadAround(this.player.x, this.player.z);

    const hasNearbyTaxi = this.vehicles.some(
      (v) => !v.exploded && Math.hypot(v.x - LANDMARKS.GARAGE.x, v.z - (LANDMARKS.GARAGE.z + 20)) < 24
    );
    if (!hasNearbyTaxi) {
      this.vehicles.push(
        new Vehicle(this.engine.scene, 'taxi', LANDMARKS.GARAGE.x - 8, LANDMARKS.GARAGE.z + 20, Math.PI / 2)
      );
    }

    this.missions.prepareCurrentMissionStart();
  }

  _triggerEnd(type) {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.lastEndType = type;
    this.state = GAME_STATES.GAME_OVER;
    this.input.setEnabled(false);
    this.hud.setVisible(false);
    this.activities.stopTaxiMode();
    this.audio.pauseAmbience();
    this.audio.playMissionFail();
    this.menu.showEnd(type, this.player.money, this.missions.missionsCompleted);
  }

  _findClosestEnterableVehicle() {
    if (this.player.knockdownTimer > 0 || this.interiors.isIndoors()) return null;
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.exploded) continue;
      if (v.isPolice && v.sirenActive) continue;
      if (Math.hypot(v.vx, v.vz) > 6.5) continue;

      const maxReach = v.type === 'colectivo' || v.type === 'camion' ? 5.2 : 3.8;
      const d = Math.hypot(v.x - this.player.x, v.z - this.player.z);
      if (d < maxReach && d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  _handleVehicleCrash(vehicle, eventType, impactSpeed = 0, meta = null) {
    if (eventType === 'explode') {
      const distExp = Math.hypot(this.player.x - vehicle.x, this.player.z - vehicle.z);
      this.audio.playExplosion(Math.max(0.15, 1 - distExp / 160));
      this.engine.addScreenShake(1.4 * Math.max(0.25, 1 - distExp / 90), 0.7);
      this.engine.triggerFlashLight(vehicle.x, 3.0, vehicle.z, 0xff7b24, 16.0, 0.45);
      this.npcManager.alertPanic(vehicle.x, vehicle.z, 55);
      // Blast radius damages nearby NPCs, officers & player
      const allTargets = [...this.npcManager.getAllLivingNPCs(), ...this.police.getLivingOfficers()];
      for (let i = 0; i < allTargets.length; i++) {
        const a = allTargets[i];
        if (Math.hypot(a.x - vehicle.x, a.z - vehicle.z) < 8.5) a.takeDamage(200);
      }
      const dist = Math.hypot(this.player.x - vehicle.x, this.player.z - vehicle.z);
      if (this.player.inVehicle === vehicle) {
        this.player.exitVehicle(this.collisions);
        this.player.takeDamage(200, 'explosion', this.player.x - vehicle.x, this.player.z - vehicle.z);
      } else if (dist < 8.5) {
        this.player.takeDamage(90, 'explosion', this.player.x - vehicle.x, this.player.z - vehicle.z);
      }
    } else if (eventType === 'moto_eject' && vehicle.isMoto) {
      if (vehicle === this.player.inVehicle) {
        // Player violently ejected over handlebars -> flies through air, tumbles & takes crash damage!
        this.player.ejectFromMoto(vehicle, impactSpeed, meta);
        this.audio.playImpact(Math.max(12, impactSpeed), 1.0, true);
        this.engine.addScreenShake(Math.min(1.15, 0.5 + impactSpeed * 0.03), 0.42);
        this.npcManager.alertPanic(vehicle.x, vehicle.z, 30);
      } else if (vehicle.isTraffic && !vehicle.riderEjected) {
        // NPC traffic moto crashed hard or rammed -> lay bike down + launch live NPC rider flying!
        vehicle.riderEjected = true;
        vehicle.isTraffic = false;
        vehicle.triggerLayDown(Math.random() > 0.5 ? 1 : -1, impactSpeed);
        const res = this.npcManager.spawnEjectedMotoRider(
          vehicle,
          meta?.launchVx ?? 0,
          meta?.launchVz ?? 0,
          impactSpeed
        );
        const distP = Math.hypot(vehicle.x - this.player.x, vehicle.z - this.player.z);
        if (distP < 55) this.audio.playImpact(Math.max(9, impactSpeed));
        if (meta?.hitter && meta.hitter === this.player.inVehicle) {
          this.engine.addScreenShake(0.32, 0.2);
          this.npcManager.alertPanic(vehicle.x, vehicle.z, 36);
          if (res.killed || impactSpeed > 11) this.police.addCrime(1);
        }
      }
    } else if (eventType === 'stunt_land' && vehicle === this.player.inVehicle) {
      const distMeters = Math.max(16, Math.round(impactSpeed));
      const matchedRamp = meta?.rampId
        ? STUNT_RAMPS.find((r) => r.id === meta.rampId)
        : STUNT_RAMPS.find((r) => r.name === meta?.rampName);
      const isNewStunt = matchedRamp ? !this.completedStunts.has(matchedRamp.id) : false;
      if (matchedRamp) this.completedStunts.add(matchedRamp.id);
      this.player.money += 2500;
      this.audio.playMissionComplete();
      this.audio.playImpact(Math.min(14, impactSpeed * 0.45), 1.0);
      this.engine.addScreenShake(0.35, 0.22);
      const countSuffix = ` · ${this.completedStunts.size}/${STUNT_RAMPS.length}`;
      this.hud.showBanner(
        isNewStunt ? '¡SALTO ÚNICO COMPLETADO!' : '¡SALTO ÚNICO!',
        `${meta?.rampName || 'RAMPA'} · ${distMeters}m (+$2.500 ARS${countSuffix})`,
        false
      );
      this._stuntBannerTimer = 3.2;
      if (isNewStunt) this.saveProgress();
    } else if (eventType === 'impact') {
      if (vehicle === this.player.inVehicle) {
        this.audio.playImpact(impactSpeed, 1.0, true);
        if (impactSpeed > 6.5) {
          this.engine.addScreenShake(Math.min(0.65, 0.16 + impactSpeed * 0.025), 0.22);
        }
      } else if (impactSpeed > 3.5) {
        const distP = Math.hypot(vehicle.x - this.player.x, vehicle.z - this.player.z);
        if (distP < 55) {
          const scale = Math.pow(Math.max(0, 1 - distP / 55), 1.6);
          this.audio.playImpact(impactSpeed, scale, false);
        }
      }
    }
  }

  _updateIndoors(dt) {
    const player = this.player;
    const input = this.input;

    // Free 3rd-person indoor movement (no outdoor vehicles or police)
    player.update(dt, input, this.engine.camYaw, null, [], null, this.engine.camPitch);
    this.interiors.update(dt, player, input, {
      isShotgunUnlocked: () => this.weapons.shotgunUnlocked,
      onUnlockShotgun: () => this.weapons.unlockShotgun(player),
      onBuyAmmo: () => this.weapons.addAmmoPack(1.0),
      onSaveGame: () => this.saveProgress(),
      onCycleOutfit: () => player.cycleOutfit()
    });

    // Tighter indoor camera clamped inside room walls without outdoor fog/occlusion
    this.engine.updateDynamicLights(dt, player, null);
    this.engine.updateCamera(dt, player, false, input, null, true);
    this.audio.updateContinuous(dt, false, 0, false, false, false, 0);

    this.hud.update(dt, {
      player,
      weapon: this.weapons,
      police: this.police,
      missionManager: this.missions,
      activities: this.activities,
      interiors: this.interiors,
      subway: this.subway,
      streetLife: this.streetLife,
      streamingStats: this.city.getStreamingStats(),
      vehicles: this.vehicles,
      npcManager: this.npcManager,
      nearbyVehicle: null,
      atmosphereLabel: 'INTERIOR',
      cyclePhase: this.engine.cyclePhase,
      muted: this.audio.muted
    });

    input.endFrame();
  }

  _updateUnderground(dt) {
    const player = this.player;
    const input = this.input;

    // Walk freely on platform (when not riding the train)
    if (!this.subway.ridingTrain) {
      player.update(dt, input, this.engine.camYaw, null, [], null, this.engine.camPitch);
    }
    this.subway.update(dt, player, input);

    // If player just exited stairs back to street, switch smoothly!
    if (!this.subway.isUnderground) {
      input.endFrame();
      return;
    }

    // Hiding underground in the Subte cools off police wanted stars!
    if (this.police.wantedStars > this.police.minMissionStars) {
      this.police.isEvading = true;
      this.police.evasionTimer -= dt * 1.4;
      if (this.police.evasionTimer <= 0) {
        this.police.wantedStars = this.police.minMissionStars;
        this.police.isEvading = false;
        this.hud.showSubtitle('RADIO:', 'Perdiste a la Federal bajo tierra en el Subte.');
      }
    }

    this.engine.updateDynamicLights(dt, player, this.subway.getActiveLightSources());
    this.engine.updateSubwayCamera(dt, player, this.subway, input);
    this.audio.updateContinuous(dt, false, 0, false, false, false, 0, 0, {
      subwaySpeed: this.subway.ridingTrain ? 24 : 5
    });

    this.hud.update(dt, {
      player,
      weapon: this.weapons,
      police: this.police,
      missionManager: this.missions,
      activities: this.activities,
      interiors: this.interiors,
      subway: this.subway,
      streetLife: this.streetLife,
      streamingStats: this.city.getStreamingStats(),
      vehicles: this.vehicles,
      npcManager: this.npcManager,
      nearbyVehicle: null,
      atmosphereLabel: 'SUBTE LÍNEA B',
      cyclePhase: this.engine.cyclePhase,
      muted: this.audio.muted
    });

    input.endFrame();
  }

  _updatePlaying(dt) {
    this.input.pollGamepad(dt);
    if (this.interiors.isIndoors()) {
      this.weapons.hideLaser();
      this.subway.update(dt, this.player, this.input);
      this._updateIndoors(dt);
      return;
    }
    if (this.subway.isUnderground) {
      this.weapons.hideLaser();
      this._updateUnderground(dt);
      return;
    }

    const player = this.player;
    const input = this.input;

    // Cinematic GTA Slow-Motion Death Sequence before showing "BAJADO"!
    if (!player.alive && player.deathTimer > 0) {
      this.weapons.hideLaser();
      const slowDt = dt * 0.42;
      player.updateDeathAnimation(dt, this.collisions);
      for (let i = 0; i < this.vehicles.length; i++) {
        const v = this.vehicles[i];
        if (!v.isTraffic && !this.police.units.some((u) => u.vehicle === v)) {
          v.updatePhysics(slowDt, { throttle: 0, steer: 0, handbrake: Math.abs(v.speed) < 1.5, nitro: false }, this.collisions, null);
        }
      }
      this.traffic.update(slowDt, player, this.collisions, this.city.getSignalAxisState(), null, this.npcManager.civilians, null);
      this.city.update(slowDt, player.x, player.z, this.engine.currentRainStrength);
      this.engine.updateDynamicLights(dt, player, this.city.getActiveLightSources());
      this.engine.updateDeathCamera(dt, player, this.collisions);
      this.audio.updateContinuous(dt, false, 0, false, false, false, this.engine.currentRainStrength, 0, { outdoorTraffic: 0.4 });
      this.hud.update(dt, {
        player,
        weapon: this.weapons,
        police: this.police,
        missionManager: this.missions,
        activities: this.activities,
        interiors: this.interiors,
        subway: this.subway,
        streetLife: this.streetLife,
        streamingStats: this.city.getStreamingStats(),
        vehicles: this.vehicles,
        npcManager: this.npcManager,
        nearbyVehicle: null,
        customGpsPin: this.customGpsPin,
        atmosphereLabel: this.engine.getAtmosphereLabel(),
        cyclePhase: this.engine.cyclePhase,
        muted: this.audio.muted
      });
      if (player.deathTimer <= 0) {
        const arrestedByFpf =
          this.police.wantedStars >= 1 && this.police.isAnyPoliceNear(player.x, player.z, 26);
        this._triggerEnd(arrestedByFpf ? 'busted' : 'wasted');
      }
      input.endFrame();
      return;
    }
    this.subway.update(dt, player, input);
    const prevMissionsCompleted = this.missions.missionsCompleted;

    // Seamless walk-in down any Boca de Subte staircase on foot!
    if (!player.inVehicle && !player.vehicleAnim && this.subway.tryEnterFromSurface(player, false)) {
      input.endFrame();
      return;
    }

    this.engine.updateAtmosphere(dt);

    // 1. Weapon switching (0: Puños, 1: 9mm, 2: FMK-3, 3: Escopeta, 4: FAL 7.62, 5: Molotov + Gamepad D-Pad)
    if (input.wasPressed('Digit0')) this.weapons.switchWeapon('fists', player);
    if (input.wasPressed('Digit1')) this.weapons.switchWeapon('pistol', player);
    if (input.wasPressed('Digit2')) this.weapons.switchWeapon('smg', player);
    if (input.wasPressed('Digit3')) this.weapons.switchWeapon('shotgun', player);
    if (input.wasPressed('Digit4')) this.weapons.switchWeapon('fal', player);
    if (input.wasPressed('Digit5')) this.weapons.switchWeapon('molotov', player);
    if (input.gamepadWeaponDelta !== 0) {
      const order = this.weapons.shotgunUnlocked
        ? ['fists', 'pistol', 'smg', 'shotgun', 'fal', 'molotov']
        : ['fists', 'pistol', 'smg', 'fal', 'molotov'];
      const curIdx = Math.max(0, order.indexOf(this.weapons.current.id));
      const nextIdx = (curIdx + input.gamepadWeaponDelta + order.length) % order.length;
      this.weapons.switchWeapon(order[nextIdx], player);
    }

    const signalState = this.city.getSignalAxisState();
    const isArrestAnim = !!this.police.arrestSequence;

    // 2. Enter Shop/Property Door OR Animated Enter/Exit Vehicle (F or E)
    const nearbyVehicle =
      player.inVehicle || player.vehicleAnim || isArrestAnim ? null : this._findClosestEnterableVehicle();
    if (!isArrestAnim && !player.vehicleAnim && (input.wasPressed('KeyF') || input.wasPressed('KeyE'))) {
      if (player.inVehicle) {
        const wasMoto = player.inVehicle.isMoto;
        const exitRes = player.startExitVehicle(this.collisions);
        if (exitRes === true) {
          this.audio.playImpact(10, 1.0, true);
          this.engine.addScreenShake(0.32, 0.2);
          this.npcManager.alertPanic(player.x, player.z, 20);
        } else if (wasMoto) {
          this.audio.playBeep(320, 0.06);
        } else {
          this.audio.playCarDoor();
        }
      } else if (this.subway.tryEnterFromSurface(player, true)) {
        input.endFrame();
        return;
      } else if (this.interiors.tryInteractDoor(player)) {
        input.endFrame();
        return;
      } else if (this.streetLife.tryBuyChoripan(player, this.hud, this.audio)) {
        // Bought a sizzling street Choripán!
      } else if (nearbyVehicle) {
        const hasNpcDriver = !!(
          !nearbyVehicle.riderEjected &&
          !nearbyVehicle.driver &&
          (nearbyVehicle.isTraffic || (nearbyVehicle.isPolice && nearbyVehicle.sirenActive))
        );
        const wasPoliceOrTraffic = nearbyVehicle.isPolice || nearbyVehicle.isTraffic;
        if (nearbyVehicle.isPolice) {
          this.police.addCrime(2);
        } else if (wasPoliceOrTraffic && this.police.isAnyPoliceNear(player.x, player.z, 45)) {
          this.police.addCrime(1);
        }
        if (nearbyVehicle.isMoto) this.audio.playBeep(420, 0.08);
        else this.audio.playCarDoor();
        player.startEnterVehicle(
          nearbyVehicle,
          () => {
            this.hud.showRadioBanner(this.audio.getCurrentStation());
          },
          {
            hasNpcDriver,
            onYankDriver: (veh, isMoto) => {
              this.npcManager.spawnJackedDriver(veh, isMoto);
              this.audio.playImpact(isMoto ? 9.5 : 8.5);
              this.engine.addScreenShake(isMoto ? 0.24 : 0.18, 0.14);
              this.npcManager.alertPanic(veh.x, veh.z, 26);
              if (this.police.isAnyPoliceNear(veh.x, veh.z, 48)) {
                this.police.addCrime(1);
              }
            }
          }
        );
      }
    }

    // 3. In-Vehicle Controls: Radio (R), Horn (H), Taxi Mode (T), Taller El Ruso (G / U)
    if (player.inVehicle && !player.inVehicle.exploded) {
      if (input.wasPressed('KeyR')) {
        const station = this.audio.cycleRadioStation();
        this.hud.showRadioBanner(station);
      }
      if (input.wasPressed('KeyH')) {
        const pv = player.inVehicle;
        if (pv.isPolice || pv.type === 'ambulance' || pv.type === 'firetruck') {
          pv.sirenActive = !pv.sirenActive;
          this.audio.playBeep(pv.sirenActive ? 740 : 420, 0.07);
        } else {
          const isHeavy = pv.type === 'colectivo' || pv.type === 'pickup' || pv.type === 'camion';
          this.audio.playHorn(isHeavy, 0.9);
        }
        this.streetLife.startlePigeons(pv.x, pv.z, 22);
        this.npcManager.alertPanic(pv.x, pv.z, 13);
      }
      if (input.wasPressed('KeyT')) {
        this.activities.toggleServiceMode(player, this.missions.state === 'active', this.npcManager, this.weapons);
      }
      // Firetruck roof water cannon OR classic GTA Drive-By Shooting from cars & motos (Left-Click)!
      if (player.inVehicle.type === 'firetruck' && input.mouseDown) {
        this.emergency.sprayFromPlayerFiretruck(player.inVehicle, dt, this.weapons);
      } else if (player.inVehicle.type !== 'firetruck' && input.mouseDown) {
        const driveTargets = this._collectLivingActors();
        const dbRes = this.weapons.fireDriveBy(
          player.inVehicle,
          player,
          this.engine.camera,
          this.collisions,
          driveTargets,
          this.vehicles,
          this.audio,
          (hitType, target, _pt, dmg, isHeadshot, hitDirX, hitDirZ) => {
            this.npcManager.alertPanic(player.x, player.z, 40);
            this.streetLife.startlePigeons(player.x, player.z, 28);
            if (hitType === 'police_officer' && target) {
              const killed = target.takeDamage(dmg, hitDirX, hitDirZ, isHeadshot);
              if (killed) {
                this.police.addCrime(1);
                this.streetLife.spawnDrop(target.x, target.z, Math.random() > 0.45 ? 'ammo' : 'cash', 1200);
              }
              return { killed };
            } else if (hitType === 'npc' && target) {
              const killed = target.takeDamage(dmg, hitDirX, hitDirZ, isHeadshot);
              if (killed) {
                this.streetLife.spawnDrop(
                  target.x,
                  target.z,
                  target.isHostile && Math.random() > 0.55 ? 'medkit' : 'cash',
                  target.isHostile ? 2200 : 650 + Math.floor(Math.random() * 900)
                );
                if (!target.isHostile) this.police.addCrime(1);
              }
              return { killed };
            } else if (hitType === 'vehicle' && target) {
              target.takeDamage(dmg * 0.85, (v) => this._handleVehicleCrash(v, 'explode'), 'front');
              if (target.isPolice) this.police.addCrime(1);
              return { killed: target.exploded };
            }
            return null;
          }
        );
        if (dbRes && dbRes.fired) {
          this.engine.addScreenShake(0.11, 0.06);
          this.engine.triggerFlashLight(dbRes.muzzlePos.x, dbRes.muzzlePos.y, dbRes.muzzlePos.z, 0xffc864, 5.5, 0.06);
        }
      }
      this.activities.handleGarageKeys(input, player);
    }

    // 4. Live Crosshair Target Scan, Reload (R on foot) & Shooting (Left Click + Right-Click ADS + Ctrl Crouch)
    const allActors = this._collectLivingActors();
    if (!isArrestAnim && !player.inVehicle && !player.vehicleAnim && player.alive) {
      this.weapons.updateAimTarget(this.engine.camera, this.collisions, allActors, this.vehicles, player);
      if (input.wasPressed('KeyR')) {
        this.weapons.startReload(player, this.audio);
      }

      const handleActorHit = (hitType, target, _pt, dmg, isHeadshot, hitDirX, hitDirZ) => {
        this.npcManager.alertPanic(player.x, player.z, 42);
        this.streetLife.startlePigeons(player.x, player.z, 32);
        if (hitType === 'police_officer' && target) {
          const killed = target.takeDamage(dmg, hitDirX, hitDirZ, isHeadshot);
          if (killed) {
            this.police.addCrime(1);
            this.streetLife.spawnDrop(target.x, target.z, Math.random() > 0.45 ? 'ammo' : 'cash', 1200);
          }
          return { killed };
        } else if (hitType === 'npc' && target) {
          const killed = target.takeDamage(dmg, hitDirX, hitDirZ, isHeadshot);
          if (killed) {
            this.streetLife.spawnDrop(
              target.x,
              target.z,
              target.isHostile && Math.random() > 0.5 ? 'medkit' : 'cash',
              target.isHostile ? 2400 : 550 + Math.floor(Math.random() * 950)
            );
            if (!target.isHostile) this.police.addCrime(1);
          }
          return { killed };
        } else if (hitType === 'vehicle' && target) {
          target.takeDamage(dmg * 0.85, (v) => this._handleVehicleCrash(v, 'explode'), 'front');
          if (target.isPolice) this.police.addCrime(1);
          return { killed: target.exploded };
        } else if (this.police.isAnyPoliceNear(player.x, player.z, 48)) {
          this.police.addCrime(1);
        }
        return null;
      };

      // Quick Melee Street-Brawl Punch Combo (Key V anytime!)
      if (input.wasPressed('KeyV')) {
        const mRes = this.weapons.performMeleeAttack(player, allActors, this.audio, handleActorHit);
        if (mRes && mRes.hit) {
          this.engine.addScreenShake(mRes.isFinisher ? 0.34 : 0.16, 0.12);
        }
      }

      const wantsShoot = this.weapons.current.auto ? input.mouseDown : input.mouseJustPressed;
      if (wantsShoot) {
        const fireResult = this.weapons.firePlayer(
          player,
          this.engine.camera,
          this.collisions,
          allActors,
          this.vehicles,
          this.audio,
          player.isAiming,
          player.isCrouching,
          handleActorHit
        );
        if (fireResult && fireResult.fired) {
          const shakeAmt = this.weapons.current.id === 'shotgun' ? 0.34 : this.weapons.current.id === 'fal' ? 0.24 : 0.14;
          this.engine.addScreenShake(shakeAmt, 0.08);
          this.engine.addRecoilKick(fireResult.recoilPitch || 0.02);
          const mPos = player.getMuzzleWorldPos();
          this.engine.triggerFlashLight(mPos.x, mPos.y, mPos.z, 0xffc864, 6.5, 0.07);
        } else if (fireResult && fireResult.hit) {
          this.engine.addScreenShake(fireResult.isFinisher ? 0.34 : 0.16, 0.12);
        }
      }
    } else {
      this.weapons.hideLaser();
    }

    // 5. Driven Vehicle Physics (keyboard + Gamepad left stick)
    if (player.inVehicle && !player.inVehicle.exploded) {
      let throttle = 0;
      let steer = 0;
      if (input.isDown('KeyW') || input.isDown('ArrowUp')) throttle += 1;
      if (input.isDown('KeyS') || input.isDown('ArrowDown')) throttle -= 1;
      if (input.isDown('KeyD') || input.isDown('ArrowRight')) steer += 1;
      if (input.isDown('KeyA') || input.isDown('ArrowLeft')) steer -= 1;
      if (input.gamepadConnected) {
        const gp = input.getGamepadMove();
        if (Math.abs(gp.y) > 0.05) throttle = Math.max(-1, Math.min(1, throttle + gp.y));
        if (Math.abs(gp.x) > 0.05) steer = Math.max(-1, Math.min(1, steer + gp.x));
      }
      const handbrake = input.isDown('Space');
      const nitro = input.isDown('ShiftLeft') || input.isDown('ShiftRight');

      player.inVehicle.updatePhysics(
        dt,
        { throttle, steer, handbrake, nitro },
        this.collisions,
        this._onVehicleCrashBound,
        this.engine.currentRainStrength
      );
    }

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.justPoppedTire) {
        v.justPoppedTire = false;
        if (Math.hypot(v.x - player.x, v.z - player.z) < 42) {
          this.audio.playTireBlowout();
        }
      }
      if (v === player.inVehicle || v.isTraffic || v.missionTag === 'race_rival') continue;
      if (this.police.units.some((u) => u.vehicle === v)) continue;
      if (this.emergency.ambulanceUnit?.vehicle === v || this.emergency.fireUnit?.vehicle === v) continue;
      v.mesh.visible = true;
      v.updatePhysics(
        dt,
        { throttle: 0, steer: 0, handbrake: Math.abs(v.speed) < 1.5, nitro: false },
        this.collisions,
        this._onVehicleCrashBound
      );
    }

    // 6. Traffic, Police AI & Emergency Services (SAME Ambulances + Bomberos Firetrucks!)
    this.traffic.update(
      dt,
      player,
      this.collisions,
      signalState,
      this.audio,
      this.npcManager.civilians,
      this._onVehicleCrashBound
    );
    const policeStatus = this.police.update(
      dt,
      player,
      this.collisions,
      this._onVehicleCrashBound,
      (officer, targetPlayer) => {
        const hit = this.weapons.fireHostile(
          officer,
          targetPlayer,
          this.audio,
          this._onVehicleExplodeBound,
          this.vehicles
        );
        if (hit) {
          this.police.notifyPoliceDamagedPlayer();
          if (!targetPlayer.inVehicle) this.engine.addScreenShake(0.18, 0.1);
        }
      }
    );
    this.emergency.update(
      dt,
      player,
      this.npcManager,
      this.weapons,
      this.collisions,
      this._onVehicleCrashBound
    );

    if (policeStatus.justEscaped) {
      this.audio.playPoliceRadio();
      this.hud.showSubtitle('RADIO:', 'Perdiste a la Federal. Estás limpio por ahora.');
    }
    if (this.police.wantedStars > this._lastWantedStars) {
      this.audio.playPoliceRadio();
    }
    this._lastWantedStars = this.police.wantedStars;

    // 7. Exact 2D OBB SAT Vehicle-vs-Vehicle Collisions (skip pairs of stationary parked cars!)
    const nVeh = this.vehicles.length;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < nVeh; i++) {
        const va = this.vehicles[i];
        const aStill = !va.driver && Math.abs(va.speed) < 0.08 && Math.abs(va.vx) < 0.08 && Math.abs(va.vz) < 0.08;
        for (let j = i + 1; j < nVeh; j++) {
          const vb = this.vehicles[j];
          if (aStill && !vb.driver && Math.abs(vb.speed) < 0.08 && Math.abs(vb.vx) < 0.08 && Math.abs(vb.vz) < 0.08) {
            continue;
          }
          Vehicle.resolveVehiclePair(va, vb, pass === 0 ? this._onVehicleCrashBound : null);
        }
      }
    }

    // 8. Player, Breakable Street Props (poles/signals/bins/trees), NPCs, Weapons, Missions & Activities
    if (!policeStatus.arrestingAnim) {
      player.update(
        dt,
        input,
        this.engine.camYaw,
        this.collisions,
        this.vehicles,
        (_veh, impactSpeed) => {
          this.audio.playImpact(impactSpeed);
          this.engine.addScreenShake(Math.min(0.95, 0.35 + impactSpeed * 0.03), 0.32);
        },
        this.engine.camPitch,
        player.isAiming ? this.weapons.aimPoint : null
      );
    }

    this.city.updateBreakableProps(dt, this.vehicles, player, (prop, veh, spd) => {
      if (veh === player.inVehicle) {
        this.audio.playImpact(Math.max(8, spd));
        this.engine.addScreenShake(prop.kind === 'tree' ? 0.42 : 0.24, 0.16);
        if (prop.kind === 'lamp' || prop.kind === 'signal') {
          this.engine.triggerFlashLight(prop.x, 1.8, prop.z, 0x99d6ff, 8.0, 0.12);
        }
        this.npcManager.alertPanic(prop.x, prop.z, 22);
      }
    });

    this.npcManager.update(
      dt,
      player,
      this.collisions,
      this.vehicles,
      (hostile, targetPlayer) => {
        const hit = this.weapons.fireHostile(
          hostile,
          targetPlayer,
          this.audio,
          (v) => this._handleVehicleCrash(v, 'explode'),
          this.vehicles
        );
        if (hit && !targetPlayer.inVehicle) this.engine.addScreenShake(0.2, 0.1);
      },
      (victim, vehicle) => {
        // Tactile hood-thump suspension jolt & camera punch when hitting a pedestrian!
        vehicle.applyCrashJolt(-Math.sin(vehicle.yaw), -Math.cos(vehicle.yaw), 7.2);
        if (vehicle === player.inVehicle) {
          this.engine.addScreenShake(0.24, 0.14);
          this.audio.playImpact(10);
          this.streetLife.spawnDrop(victim.x, victim.z, 'cash', 550 + Math.floor(Math.random() * 850));
          if (!victim.isHostile) {
            this.police.addCrime(1);
            this.npcManager.alertPanic(victim.x, victim.z, 35);
          }
        }
      },
      signalState
    );

    this.weapons.update(dt, this.collisions, allActors, this.vehicles, this.audio, player);
    this.streetLife.update(dt, player, this.weapons, this.hud, this.audio, this.vehicles, (stand, veh, spd) => {
      if (veh === player.inVehicle) {
        this.audio.playImpact(Math.max(10, spd));
        this.engine.addScreenShake(0.32, 0.18);
        this.engine.triggerFlashLight(stand.x, 1.4, stand.z, 0xff8c2b, 7.0, 0.12);
        this.npcManager.alertPanic(stand.x, stand.z, 26);
        this.streetLife.startlePigeons(stand.x, stand.z, 26);
      }
    });
    this.missions.update(dt, player, this.collisions);
    if (this._stuntBannerTimer > 0) {
      this._stuntBannerTimer -= dt;
      if (this._stuntBannerTimer <= 0 && !(this.missions.bannerTimer > 0)) {
        this.hud.hideBanner();
      }
    }
    if (this.missions.missionsCompleted > prevMissionsCompleted) {
      this.saveProgress();
    }
    const prevServices = this.activities.serviceCompletedCount || 0;
    const isFireSpraying = !!(player.inVehicle?.type === 'firetruck' && input.mouseDown);
    this.activities.update(
      dt,
      player,
      this.missions.state === 'active',
      this.npcManager,
      this.weapons,
      isFireSpraying
    );
    if ((this.activities.serviceCompletedCount || 0) > prevServices) {
      this.saveProgress();
    }
    this.interiors.update(dt, player, input, {});

    if (this.customGpsPin && Math.hypot(player.x - this.customGpsPin.x, player.z - this.customGpsPin.z) < 14) {
      this.customGpsPin = null;
      this.menu.customGpsPin = null;
      this.audio.playBeep(720, 0.08);
      this.hud.showSubtitle('GPS:', 'Llegaste al marcador personalizado.');
    }

    // Footstep Foley while walking/sprinting on foot (works on BOTH sidewalks y=0.28 AND asphalt y=0.04!)
    if (!player.inVehicle && !player.vehicleAnim && player.isMoving && player.grounded && player.alive) {
      this._footstepTimer -= dt;
      if (this._footstepTimer <= 0) {
        this.audio.playFootstep(player.isSprinting);
        this._footstepTimer = player.isSprinting ? 0.31 : 0.48;
      }
    } else {
      this._footstepTimer = 0.08;
    }

    // 9. Camera, Dynamic Lights, Zone Chunk Streaming, Audio & HUD
    const camTarget = player.inVehicle || player;
    const frameLights = this._frameLights;
    frameLights.length = 0;
    const cityLights = this.city.getActiveLightSources();
    for (let i = 0; i < cityLights.length; i++) frameLights.push(cityLights[i]);
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.sirenLightDesc && v.sirenLightDesc.intensity > 0) frameLights.push(v.sirenLightDesc);
    }
    this.engine.updateDynamicLights(dt, player, frameLights);
    if (policeStatus.arrestingAnim) {
      this.engine.updateArrestCamera(dt, player, this.collisions);
    } else {
      this.engine.updateCamera(dt, camTarget, !!player.inVehicle, input, this.collisions, false, allActors);
    }
    this.city.update(dt, camTarget.x, camTarget.z, this.engine.currentRainStrength);

    // Compute 3D distance attenuation, stereo pan & Doppler pitch shift for nearest active FPF and SAME/Bomberos sirens!
    const pVx = player.inVehicle ? player.inVehicle.vx : player.vx;
    const pVz = player.inVehicle ? player.inVehicle.vz : player.vz;
    const camRightX = Math.cos(this.engine.camYaw);
    const camRightZ = -Math.sin(this.engine.camYaw);
    const evalSirenSpatial = (veh, maxDist) => {
      if (!veh || !veh.sirenActive || veh.exploded) return null;
      const dx = veh.x - player.x;
      const dz = veh.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= maxDist) return null;
      const prox = Math.pow(Math.max(0, 1 - dist / maxDist), 1.65);
      const invD = dist > 0.5 ? 1 / dist : 0;
      const closingSpd = ((pVx - veh.vx) * dx + (pVz - veh.vz) * dz) * invD;
      const doppler = Math.max(0.88, Math.min(1.12, 1.0 + closingSpd * 0.0045));
      const pan = dist > 1.5 ? Math.max(-0.85, Math.min(0.85, (dx * camRightX + dz * camRightZ) * invD)) : 0;
      return { prox, doppler, pan };
    };

    let fpfSirenProx = 0;
    let fpfDoppler = 1.0;
    let fpfPan = 0;
    let sameSirenProx = 0;
    let sameDoppler = 1.0;
    let samePan = 0;

    // Scan ALL active vehicles (AI patrols, SAME, Bomberos AND player-driven emergency vehicles!)
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.sirenActive || v.exploded) continue;
      if (v.isPolice) {
        const sp = evalSirenSpatial(v, 90);
        if (sp && sp.prox > fpfSirenProx) {
          fpfSirenProx = sp.prox;
          fpfDoppler = sp.doppler;
          fpfPan = sp.pan;
        }
      } else if (v.type === 'ambulance' || v.type === 'firetruck') {
        const sp = evalSirenSpatial(v, 92);
        if (sp && sp.prox > sameSirenProx) {
          sameSirenProx = sp.prox;
          sameDoppler = sp.doppler;
          samePan = sp.pan;
        }
      }
    }

    let fireStrength = 0;
    for (let i = 0; i < this.weapons.fireZones.length; i++) {
      const fz = this.weapons.fireZones[i];
      const d = Math.hypot(fz.x - player.x, fz.z - player.z);
      if (d < 24) fireStrength = Math.max(fireStrength, 1 - d / 24);
    }
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.isOnFire && !(v.exploded && v.postExplodeFireTimer > 0)) continue;
      const d = Math.hypot(v.x - player.x, v.z - player.z);
      if (d < 26) fireStrength = Math.max(fireStrength, 1 - d / 26);
    }

    this.audio.updateContinuous(
      dt,
      !!player.inVehicle,
      player.inVehicle ? player.inVehicle.speed : 0,
      player.inVehicle ? player.inVehicle.isDrifting : false,
      player.inVehicle ? player.inVehicle.isNitroActive : false,
      fpfSirenProx > 0.01 || sameSirenProx > 0.01,
      this.engine.currentRainStrength,
      fireStrength,
      {
        vehicleType: player.inVehicle ? player.inVehicle.type : null,
        rpm: player.inVehicle ? player.inVehicle.rpm : undefined,
        gear: player.inVehicle ? player.inVehicle.gear : 0,
        shifting: player.inVehicle ? player.inVehicle.shiftTimer > 0 : false,
        fpfSirenProx,
        fpfDoppler,
        fpfPan,
        sameSirenProx,
        sameDoppler,
        samePan,
        waterSpraying: isFireSpraying,
        outdoorTraffic: 1
      }
    );

    this.hud.update(dt, {
      player,
      weapon: this.weapons,
      police: this.police,
      missionManager: this.missions,
      activities: this.activities,
      interiors: this.interiors,
      subway: this.subway,
      streetLife: this.streetLife,
      streamingStats: this.city.getStreamingStats(),
      vehicles: this.vehicles,
      npcManager: this.npcManager,
      nearbyVehicle,
      customGpsPin: this.customGpsPin,
      atmosphereLabel: this.engine.getAtmosphereLabel(),
      cyclePhase: this.engine.cyclePhase,
      muted: this.audio.muted
    });

    if (policeStatus.busted) {
      this._triggerEnd('busted');
    } else if (!player.alive && player.deathTimer <= 0 && !policeStatus.arrestingAnim) {
      this._triggerEnd('wasted');
    }

    input.endFrame();
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.state === GAME_STATES.PLAYING) {
      this.elapsed += dt;
      this._updatePlaying(dt);
      this.engine.render();
    } else if (this.state === GAME_STATES.MENU) {
      // Title screen is 100% opaque cover art — skip 3D rendering & traffic simulation for instant 0ms UI hover!
      return;
    } else if (this.state === GAME_STATES.GAME_OVER) {
      this.elapsed += dt;
      this._pauseRenderAccum += dt;
      if (this._pauseRenderAccum >= 0.066) {
        this._pauseRenderAccum = 0;
        this.engine.updateMenuCamera(this.elapsed);
        this.engine.render();
      }
    } else if (this.state === GAME_STATES.PAUSED) {
      // Allow Gamepad Start button to unpause cleanly!
      this.input.pollGamepad(dt, true);
      // Frozen pause background: only refresh at 4 FPS to save ~95% GPU while keeping canvas intact on resize
      this._pauseRenderAccum += dt;
      if (this._pauseRenderAccum >= 0.25) {
        this._pauseRenderAccum = 0;
        this.engine.render();
      }
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new Game();
});
