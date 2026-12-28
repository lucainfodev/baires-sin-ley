import './style.css';
import { GAME_STATES } from './config/constants.js';
import { Engine } from './core/Engine.js';
import { InputManager } from './core/InputManager.js';
import { AudioManager } from './core/AudioManager.js';
import { TextureGenerator } from './world/TextureGenerator.js';
import { CollisionSystem } from './world/CollisionSystem.js';
import { CityBuilder, LANDMARKS } from './world/CityBuilder.js';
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
    this.showFps = false;

    // 1. Core & Streamed World
    this.engine = new Engine(this.container);
    this.input = new InputManager(this.engine.renderer.domElement);
    this.audio = new AudioManager();

    this.texGen = new TextureGenerator();
    this.collisions = new CollisionSystem();
    this.city = new CityBuilder(this.engine.scene, this.texGen, this.collisions);
    this.minimapData = this.city.build();

    // 2. Entities & Gameplay Systems
    this.vehicles = [];
    this.player = new Player(this.engine.scene);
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
      }
    });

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

    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  saveProgress() {
    try {
      const payload = {
        money: Math.floor(this.player.money),
        missionIdx: this.missions.currentMissionIndex,
        missionsCompleted: this.missions.missionsCompleted,
        shotgunUnlocked: this.weapons.shotgunUnlocked,
        outfitIndex: this.player.outfitIndex,
        ownedProperties: this.interiors.getOwnedPropertyIds()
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
      if (typeof data.missionIdx === 'number') this.missions.currentMissionIndex = data.missionIdx;
      if (typeof data.missionsCompleted === 'number') this.missions.missionsCompleted = data.missionsCompleted;
      if (data.shotgunUnlocked) this.weapons.shotgunUnlocked = true;
      if (typeof data.outfitIndex === 'number') this.player.applyOutfitIndex(data.outfitIndex);
      if (Array.isArray(data.ownedProperties)) this.interiors.restoreOwnedProperties(data.ownedProperties);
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
      venues: this.interiors.venues,
      waypoints
    };
  }

  startGame(loadSave = false) {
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
    this.player.reset(LANDMARKS.GARAGE.x, LANDMARKS.GARAGE.z + 24);
    this.engine.camYaw = 0;
    this.city.forceLoadAround(this.player.x, this.player.z);

    if (loadSave && this.loadProgressIfPresent()) {
      this.missions.prepareCurrentMissionStart();
    } else {
      this.player.money = 0;
      this.weapons.shotgunUnlocked = true;
      this.weapons.switchWeapon('pistol', this.player);
      this.player.applyOutfitIndex(0);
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
    this.audio.updateContinuous(0.016, false, 0, false, false, false);
    this.city.forceLoadAround(0, 0);
    this.menu.showTitle();
  }

  pauseGame() {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.state = GAME_STATES.PAUSED;
    this.input.setEnabled(false);
    this.audio.updateContinuous(0.016, false, 0, false, false, false);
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
    this.audio.updateContinuous(0.016, false, 0, false, false, false);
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

      const maxReach = v.type === 'colectivo' ? 5.2 : 3.8;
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
      this.audio.playExplosion();
      this.engine.addScreenShake(1.4, 0.7);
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
        this.player.takeDamage(200);
      } else if (dist < 8.5) {
        this.player.takeDamage(90);
      }
    } else if (eventType === 'moto_eject' && vehicle.isMoto) {
      if (vehicle === this.player.inVehicle) {
        // Player violently ejected over handlebars -> flies through air, tumbles & takes crash damage!
        this.player.ejectFromMoto(vehicle, impactSpeed, meta);
        this.audio.playImpact(Math.max(12, impactSpeed));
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
    } else if (eventType === 'impact' && vehicle === this.player.inVehicle) {
      this.audio.playImpact(impactSpeed);
      if (impactSpeed > 8.5) {
        this.engine.addScreenShake(Math.min(0.65, 0.16 + impactSpeed * 0.025), 0.22);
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
      onSaveGame: () => this.saveProgress(),
      onCycleOutfit: () => player.cycleOutfit()
    });

    // Tighter indoor camera clamped inside room walls without outdoor fog/occlusion
    this.engine.updateCamera(dt, player, false, input, null, true);
    this.audio.updateContinuous(dt, false, 0, false, false, false);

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

    this.engine.updateSubwayCamera(dt, player, this.subway, input);
    this.audio.updateContinuous(dt, false, 0, false, false, false);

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
      muted: this.audio.muted
    });

    input.endFrame();
  }

  _updatePlaying(dt) {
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

    // Keep the Subte Línea B train running constantly beneath Buenos Aires!
    this.subway.update(dt, this.player, this.input);

    const player = this.player;
    const input = this.input;
    const prevMissionsCompleted = this.missions.missionsCompleted;

    // Seamless walk-in down any Boca de Subte staircase on foot!
    if (!player.inVehicle && !player.vehicleAnim && this.subway.tryEnterFromSurface(player, false)) {
      input.endFrame();
      return;
    }

    this.engine.updateAtmosphere(dt);

    // 1. Weapon switching (0: Puños, 1: 9mm, 2: FMK-3, 3: Escopeta, 4: FAL 7.62, 5: Molotov)
    if (input.wasPressed('Digit0')) this.weapons.switchWeapon('fists', player);
    if (input.wasPressed('Digit1')) this.weapons.switchWeapon('pistol', player);
    if (input.wasPressed('Digit2')) this.weapons.switchWeapon('smg', player);
    if (input.wasPressed('Digit3')) this.weapons.switchWeapon('shotgun', player);
    if (input.wasPressed('Digit4')) this.weapons.switchWeapon('fal', player);
    if (input.wasPressed('Digit5')) this.weapons.switchWeapon('molotov', player);

    const signalState = this.city.getSignalAxisState();
    const isArrestAnim = !!this.police.arrestSequence;

    // 2. Enter Shop/Property Door OR Animated Enter/Exit Vehicle (F or E)
    const nearbyVehicle =
      player.inVehicle || player.vehicleAnim || isArrestAnim ? null : this._findClosestEnterableVehicle();
    if (!isArrestAnim && !player.vehicleAnim && (input.wasPressed('KeyF') || input.wasPressed('KeyE'))) {
      if (player.inVehicle) {
        player.startExitVehicle(this.collisions);
        this.audio.playBeep(320, 0.06);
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
        this.audio.playBeep(420, 0.08);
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
        const isHeavy = player.inVehicle.type === 'colectivo' || player.inVehicle.type === 'pickup';
        this.audio.playHorn(isHeavy, 0.9);
        this.streetLife.startlePigeons(player.inVehicle.x, player.inVehicle.z, 22);
        this.npcManager.alertPanic(player.inVehicle.x, player.inVehicle.z, 13);
      }
      if (input.wasPressed('KeyT')) {
        this.activities.toggleTaxiMode(player, this.missions.state === 'active');
      }
      // Firetruck roof water cannon OR classic GTA Drive-By Shooting from cars & motos (Left-Click)!
      if (player.inVehicle.type === 'firetruck' && input.mouseDown) {
        this.emergency.sprayFromPlayerFiretruck(player.inVehicle, dt, this.weapons);
      } else if (player.inVehicle.type !== 'firetruck' && input.mouseDown) {
        const driveTargets = [...this.npcManager.getAllLivingNPCs(), ...this.police.getLivingOfficers()];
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
    const allActors = [
      ...this.npcManager.getAllLivingNPCs(),
      ...this.police.getLivingOfficers()
    ];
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

    // 5. Driven Vehicle Physics
    if (player.inVehicle && !player.inVehicle.exploded) {
      let throttle = 0;
      let steer = 0;
      if (input.isDown('KeyW') || input.isDown('ArrowUp')) throttle += 1;
      if (input.isDown('KeyS') || input.isDown('ArrowDown')) throttle -= 1;
      if (input.isDown('KeyD') || input.isDown('ArrowRight')) steer += 1;
      if (input.isDown('KeyA') || input.isDown('ArrowLeft')) steer -= 1;
      const handbrake = input.isDown('Space');
      const nitro = input.isDown('ShiftLeft') || input.isDown('ShiftRight');

      player.inVehicle.updatePhysics(
        dt,
        { throttle, steer, handbrake, nitro },
        this.collisions,
        (v, evt, spd, meta) => this._handleVehicleCrash(v, evt, spd, meta)
      );
    }

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v === player.inVehicle || v.isTraffic) continue;
      if (this.police.units.some((u) => u.vehicle === v)) continue;
      if (this.emergency.ambulanceUnit?.vehicle === v || this.emergency.fireUnit?.vehicle === v) continue;
      v.mesh.visible = true;
      v.updatePhysics(
        dt,
        { throttle: 0, steer: 0, handbrake: Math.abs(v.speed) < 1.5, nitro: false },
        this.collisions,
        (veh, evt, spd, meta) => this._handleVehicleCrash(veh, evt, spd, meta)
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
      (v, evt, spd, meta) => this._handleVehicleCrash(v, evt, spd, meta)
    );
    const policeStatus = this.police.update(
      dt,
      player,
      this.collisions,
      (v, evt, spd, meta) => this._handleVehicleCrash(v, evt, spd, meta),
      (officer, targetPlayer) => {
        const hit = this.weapons.fireHostile(officer, targetPlayer, this.audio);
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
      (v, evt, spd, meta) => this._handleVehicleCrash(v, evt, spd, meta)
    );

    if (policeStatus.justEscaped) {
      this.audio.playBeep(820, 0.22);
      this.hud.showSubtitle('RADIO:', 'Perdiste a la Federal. Estás limpio por ahora.');
    }

    // 7. Exact 2D OBB SAT Vehicle-vs-Vehicle Collisions (2 solver iterations for rock-solid pileups!)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.vehicles.length; i++) {
        for (let j = i + 1; j < this.vehicles.length; j++) {
          Vehicle.resolveVehiclePair(
            this.vehicles[i],
            this.vehicles[j],
            pass === 0 ? (v, evt, spd, meta) => this._handleVehicleCrash(v, evt, spd, meta) : null
          );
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
        const hit = this.weapons.fireHostile(hostile, targetPlayer, this.audio);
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

    this.weapons.update(dt, this.collisions, allActors, this.vehicles, this.audio);
    this.streetLife.update(dt, player, this.weapons, this.hud, this.audio);
    this.missions.update(dt, player);
    if (this.missions.missionsCompleted > prevMissionsCompleted) {
      this.saveProgress();
    }
    this.activities.update(dt, player, this.missions.state === 'active');
    this.interiors.update(dt, player, input, {});

    // 9. Camera, Dynamic Lights, Zone Chunk Streaming, Audio & HUD
    const camTarget = player.inVehicle || player;
    this.engine.updateDynamicLights(dt, player);
    if (policeStatus.arrestingAnim) {
      this.engine.updateArrestCamera(dt, player);
    } else {
      this.engine.updateCamera(dt, camTarget, !!player.inVehicle, input, this.collisions, false, allActors);
    }
    this.city.update(dt, camTarget.x, camTarget.z, this.engine.currentRainStrength);

    const emergencySirenNear =
      (this.emergency.ambulanceUnit?.vehicle.sirenActive &&
        Math.hypot(this.emergency.ambulanceUnit.vehicle.x - player.x, this.emergency.ambulanceUnit.vehicle.z - player.z) < 85) ||
      (this.emergency.fireUnit?.vehicle.sirenActive &&
        Math.hypot(this.emergency.fireUnit.vehicle.x - player.x, this.emergency.fireUnit.vehicle.z - player.z) < 95);

    this.audio.updateContinuous(
      dt,
      !!player.inVehicle,
      player.inVehicle ? player.inVehicle.speed : 0,
      player.inVehicle ? player.inVehicle.isDrifting : false,
      player.inVehicle ? player.inVehicle.isNitroActive : false,
      policeStatus.sirensAudible || !!emergencySirenNear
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
      atmosphereLabel: this.engine.getAtmosphereLabel(),
      muted: this.audio.muted
    });

    if (policeStatus.busted) {
      this._triggerEnd('busted');
    } else if (!player.alive && !policeStatus.arrestingAnim) {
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
    } else if (this.state === GAME_STATES.MENU || this.state === GAME_STATES.GAME_OVER) {
      this.elapsed += dt;
      this.engine.updateAtmosphere(dt);
      this.engine.updateMenuCamera(this.elapsed);
      this.city.update(dt, 0, 0, this.engine.currentRainStrength);
      this.traffic.update(dt, this.player, this.collisions, this.city.getSignalAxisState(), null);
    } else if (this.state === GAME_STATES.PAUSED) {
      this.engine.updateAtmosphere(0.016);
      if (!this.interiors.isIndoors()) {
        this.city.update(0, this.player.x, this.player.z, this.engine.currentRainStrength);
      }
    }

    this.engine.render();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new Game();
});
