import * as THREE from 'three';
import { GARAGE_SERVICES, PICKUP_SPOTS } from '../config/constants.js';
import { LANDMARKS, ROAD_X, ROAD_Z, getDistrictName } from '../world/CityBuilder.js';

/**
 * Manages Living-World Side Activities for BAIRES: SIN LEY:
 * 1. Health & Armor 3D Pickups across Buenos Aires (30s respawn)
 * 2. Taller El Ruso Services: Chapa y Pintura ($500) & Motor/Armor Tuning ($2.500)
 * 3. Emergency & Taxi Side-Jobs (Press T inside Taxi, Patrullero FPF, Ambulancia SAME, or Autobomba)
 */
export class WorldActivities {
  constructor(scene, audio, hud, policeAI) {
    this.scene = scene;
    this.audio = audio;
    this.hud = hud;
    this.police = policeAI;

    this.pickups = [];
    this._buildPickups();

    // Service / Taxi Mode state ('taxi' | 'vigilante' | 'paramedic' | 'firefighter' | null)
    this.serviceMode = null;
    this.serviceCompletedCount = 0;
    this.serviceStreak = 0;
    this.serviceVehicle = null;
    this.reenterTimer = 0;
    this._lastReenterSec = -1;
    this.taxiActive = false;
    this.taxiPhase = 'pickup'; // 'pickup' | 'dropoff'
    this.taxiTarget = null;
    this.taxiTimer = 0;
    this.taxiFaresCompleted = 0;
    this.taxiMarker = this._buildTaxiMarker();
    this.scene.add(this.taxiMarker);

    // Fire visual for Bombero side-job
    this.fireGroup = this._buildFireVisual();
    this.scene.add(this.fireGroup);
    this._fireFlames = this.fireGroup.userData.flames || [];
    this._fireHp = 100;
    this._activeFireZone = null;

    // Optional references passed on toggle/update
    this._npcManager = null;
    this._weapons = null;
    this._vigilanteSpawned = false;

    this.inGarageServiceBay = false;
    this.statusToastTimer = 0;
  }

  getSaveState() {
    return {
      taxiFaresCompleted: this.taxiFaresCompleted,
      serviceCompletedCount: this.serviceCompletedCount
    };
  }

  restoreSaveState(data) {
    this.taxiFaresCompleted =
      typeof data?.taxiFaresCompleted === 'number' && Number.isFinite(data.taxiFaresCompleted)
        ? Math.max(0, Math.floor(data.taxiFaresCompleted))
        : 0;
    this.serviceCompletedCount =
      typeof data?.serviceCompletedCount === 'number' && Number.isFinite(data.serviceCompletedCount)
        ? Math.max(0, Math.floor(data.serviceCompletedCount))
        : 0;
  }

  _buildPickups() {
    const hpMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.0, 0.75) });
    const arMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.35, 2.4) });
    const ringGeo = new THREE.RingGeometry(0.7, 1.0, 16);

    for (const spot of PICKUP_SPOTS) {
      const g = new THREE.Group();
      const isHealth = spot.type === 'health';
      const mat = isHealth ? hpMat : arMat;

      if (isHealth) {
        // 3D Medkit Cross
        const barH = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.22), mat);
        const barV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.75, 0.22), mat);
        barH.position.y = 1.1;
        barV.position.y = 1.1;
        g.add(barH, barV);
      } else {
        // 3D Kevlar Armor Shield / Vest Icon
        const vest = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), mat);
        vest.position.y = 1.1;
        g.add(vest);
      }

      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: isHealth ? 0x45e88c : 0x4da6ff,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.34;
      g.add(ring);

      g.position.set(spot.x, 0, spot.z);
      this.scene.add(g);

      this.pickups.push({
        x: spot.x,
        z: spot.z,
        type: spot.type,
        mesh: g,
        respawnTimer: 0
      });
    }
  }

  _buildTaxiMarker() {
    const g = new THREE.Group();
    this.taxiCylMat = new THREE.MeshBasicMaterial({
      color: 0xf4c41c,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 7.0, 16, 1, true), this.taxiCylMat);
    cyl.position.y = 3.5;
    g.add(cyl);

    this.taxiRingMat = new THREE.MeshBasicMaterial({
      color: 0xf4c41c,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.8, 22), this.taxiRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.34;
    g.add(ring);

    g.visible = false;
    return g;
  }

  _buildFireVisual() {
    const g = new THREE.Group();
    const flames = [];
    const outerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.2, 0.72, 0.14),
      transparent: true,
      opacity: 0.88
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.6, 1.5, 0.25),
      transparent: true,
      opacity: 0.92
    });
    const offsets = [
      [0, 0, 1.35],
      [-1.3, 0.9, 1.05],
      [1.3, 0.7, 1.1],
      [-0.8, -1.2, 0.95],
      [1.0, -1.0, 1.0]
    ];
    for (let i = 0; i < offsets.length; i++) {
      const [ox, oz, scale] = offsets[i];
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.75 * scale, 2.5 * scale, 7),
        i % 2 === 0 ? outerMat : innerMat
      );
      cone.position.set(ox, 1.25 * scale, oz);
      g.add(cone);
      flames.push(cone);
    }
    g.userData.flames = flames;
    g.visible = false;
    return g;
  }

  _randomTaxiCorner(avoidX, avoidZ) {
    for (let tries = 0; tries < 20; tries++) {
      const ix = 1 + Math.floor(Math.random() * (ROAD_X.length - 2));
      const iz = 1 + Math.floor(Math.random() * (ROAD_Z.length - 2));
      const rx = ROAD_X[ix] + (Math.random() > 0.5 ? 6 : -6);
      const rz = ROAD_Z[iz] + (Math.random() > 0.5 ? 6 : -6);
      if (Math.hypot(rx - avoidX, rz - avoidZ) > 110) {
        return { x: rx, z: rz, district: getDistrictName(rx, rz) };
      }
    }
    return { x: 80, z: -80, district: 'MICROCENTRO' };
  }

  _randomServiceIntersection(avoidX, avoidZ, minDist = 80, maxDist = 160, cornerOffset = 0) {
    let fallback = null;
    let fallbackDiff = Infinity;
    for (let tries = 0; tries < 40; tries++) {
      const ix = 1 + Math.floor(Math.random() * (ROAD_X.length - 2));
      const iz = 1 + Math.floor(Math.random() * (ROAD_Z.length - 2));
      const ox = cornerOffset ? (Math.random() > 0.5 ? cornerOffset : -cornerOffset) : 0;
      const oz = cornerOffset ? (Math.random() > 0.5 ? cornerOffset : -cornerOffset) : 0;
      const rx = ROAD_X[ix] + ox;
      const rz = ROAD_Z[iz] + oz;
      const d = Math.hypot(rx - avoidX, rz - avoidZ);
      if (d >= minDist && d <= maxDist) {
        return { x: rx, z: rz, district: getDistrictName(rx, rz) };
      }
      const diff = Math.abs(d - (minDist + maxDist) * 0.5);
      if (d >= 45 && diff < fallbackDiff) {
        fallbackDiff = diff;
        fallback = { x: rx, z: rz, district: getDistrictName(rx, rz) };
      }
    }
    return fallback || { x: 80, z: -80, district: 'MICROCENTRO' };
  }

  _clearServiceFireZone() {
    if (this._activeFireZone && this._weapons && Array.isArray(this._weapons.fireZones)) {
      const idx = this._weapons.fireZones.indexOf(this._activeFireZone);
      if (idx !== -1) this._weapons.fireZones.splice(idx, 1);
      if (this._activeFireZone.group) this.scene.remove(this._activeFireZone.group);
      if (this._activeFireZone.ringMat) this._activeFireZone.ringMat.dispose();
      if (this._activeFireZone.flameMat) this._activeFireZone.flameMat.dispose();
    }
    this._activeFireZone = null;
    this.fireGroup.visible = false;
    this._fireHp = 100;
  }

  _spawnVigilanteTarget(player) {
    this.taxiTarget = this._randomServiceIntersection(player.x, player.z, 80, 160, 4);
    this.taxiTimer = 90;
    this._setTaxiMarker(this.taxiTarget.x, this.taxiTarget.z, 0xff4545);
    if (this._npcManager) {
      this._npcManager.spawnHostiles([{ x: this.taxiTarget.x, z: this.taxiTarget.z }]);
      this._vigilanteSpawned = true;
    } else {
      this._vigilanteSpawned = false;
    }
  }

  _spawnParamedicPatient(player) {
    this.taxiPhase = 'pickup';
    this.taxiTarget = this._randomServiceIntersection(player.x, player.z, 80, 160, 6);
    this.taxiTimer = 75;
    this._setTaxiMarker(this.taxiTarget.x, this.taxiTarget.z, 0x38e882);
  }

  _spawnFirefighterTarget(player) {
    this._clearServiceFireZone();
    this.taxiTarget = this._randomServiceIntersection(player.x, player.z, 75, 150, 0);
    this.taxiTimer = 90;
    this._fireHp = 100;
    this._setTaxiMarker(this.taxiTarget.x, this.taxiTarget.z, 0xff7b29);
    this.fireGroup.position.set(this.taxiTarget.x, 0.08, this.taxiTarget.z);
    this.fireGroup.scale.set(1, 1, 1);
    this.fireGroup.visible = true;

    // Register a persistent fireZone so EmergencyServices.sprayFromPlayerFiretruck extinguishes it directly
    if (this._weapons && Array.isArray(this._weapons.fireZones)) {
      const dummyGroup = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 });
      const flameMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 });
      const fz = {
        group: dummyGroup,
        flames: [],
        ringMat,
        flameMat,
        x: this.taxiTarget.x,
        z: this.taxiTarget.z,
        radius: 5.5,
        life: 999,
        maxLife: 999,
        tickTimer: 0,
        serviceFire: true
      };
      this._weapons.fireZones.push(fz);
      this._activeFireZone = fz;
    }
  }

  toggleServiceMode(player, missionActive, npcManager = null, weapons = null) {
    if (npcManager) this._npcManager = npcManager;
    if (weapons) this._weapons = weapons;

    if (this.serviceMode || this.taxiActive) {
      const prevMode = this.serviceMode || 'taxi';
      this.stopTaxiMode();
      const labels = {
        taxi: ['TAXI PORTEÑO:', 'Servicio de taxi finalizado.'],
        vigilante: ['CENTRAL FPF:', 'Patrullaje Vigilante finalizado.'],
        paramedic: ['SAME 107:', 'Guardia de ambulancia finalizada.'],
        firefighter: ['BOMBEROS 100:', 'Guardia de incendios finalizada.']
      };
      const [speaker, msg] = labels[prevMode] || labels.taxi;
      this.hud.showSubtitle(speaker, msg);
      this.statusToastTimer = 3.0;
      return;
    }

    if (missionActive) {
      this.hud.showSubtitle('SERVICIO DE GUARDIA:', 'Terminá la misión activa antes de iniciar un servicio.');
      this.statusToastTimer = 3.0;
      return;
    }

    const veh = player.inVehicle;
    if (!veh || veh.exploded) return;

    this.serviceVehicle = veh;
    this.reenterTimer = 0;
    this._lastReenterSec = -1;

    if (veh.type === 'taxi') {
      this.serviceMode = 'taxi';
      this.taxiActive = true;
      this.serviceStreak = 0;
      this.taxiPhase = 'pickup';
      this.taxiTarget = this._randomTaxiCorner(player.x, player.z);
      this.taxiTimer = 55;
      this._setTaxiMarker(this.taxiTarget.x, this.taxiTarget.z, 0xf4c41c);
      this.audio.playBeep(680, 0.14);
      this.hud.showSubtitle(
        'RADIO TAXI:',
        `Pasajero esperando en ${this.taxiTarget.district}. Acercate y frená en el marcador amarillo.`
      );
      this.statusToastTimer = 4.5;
    } else if (veh.type === 'police' || veh.isPolice) {
      this.serviceMode = 'vigilante';
      this.taxiActive = true;
      this.serviceStreak = 0;
      this._spawnVigilanteTarget(player);
      this.audio.playBeep(720, 0.16);
      this.hud.showSubtitle(
        'CENTRAL FPF · VIGILANTE:',
        `Sospechoso armado en ${this.taxiTarget.district}. Neutralizalo antes de que escape.`
      );
      this.statusToastTimer = 4.5;
    } else if (veh.type === 'ambulance') {
      this.serviceMode = 'paramedic';
      this.taxiActive = true;
      this.serviceStreak = 0;
      this._spawnParamedicPatient(player);
      this.audio.playBeep(760, 0.16);
      this.hud.showSubtitle(
        'SAME 107 · EMERGENCIA:',
        `Código rojo en ${this.taxiTarget.district}. Llegá rápido a levantar al paciente.`
      );
      this.statusToastTimer = 4.5;
    } else if (veh.type === 'firetruck') {
      this.serviceMode = 'firefighter';
      this.taxiActive = true;
      this.serviceStreak = 0;
      this._spawnFirefighterTarget(player);
      this.audio.playBeep(640, 0.18);
      this.hud.showSubtitle(
        'BOMBEROS 100:',
        `¡Foco de incendio en ${this.taxiTarget.district}! Apagalo con el cañón de agua (Click Izquierdo).`
      );
      this.statusToastTimer = 4.5;
    }
  }

  toggleTaxiMode(player, missionActive, npcManager = null, weapons = null) {
    this.toggleServiceMode(player, missionActive, npcManager, weapons);
  }

  stopServiceMode() {
    this.stopTaxiMode();
  }

  stopTaxiMode() {
    if (this._vigilanteSpawned && this._npcManager) {
      this._npcManager.clearHostiles();
    }
    this._vigilanteSpawned = false;
    this._clearServiceFireZone();
    this.serviceMode = null;
    this.serviceStreak = 0;
    this.serviceVehicle = null;
    this.reenterTimer = 0;
    this._lastReenterSec = -1;
    this.taxiActive = false;
    this.taxiTarget = null;
    this.taxiMarker.visible = false;
  }

  _setTaxiMarker(x, z, colorHex) {
    this.taxiMarker.position.set(x, 0, z);
    this.taxiCylMat.color.setHex(colorHex);
    if (this.taxiRingMat) this.taxiRingMat.color.setHex(colorHex);
    this.taxiMarker.visible = true;
  }

  _getLiveVigilantePos() {
    if (this._npcManager && Array.isArray(this._npcManager.hostiles)) {
      for (let i = 0; i < this._npcManager.hostiles.length; i++) {
        const h = this._npcManager.hostiles[i];
        if (h.alive) return { x: h.x, z: h.z };
      }
    }
    return this.taxiTarget;
  }

  getTaxiWaypoint() {
    if (!this.serviceMode || !this.taxiTarget) return null;
    if (this.serviceMode === 'vigilante') {
      const pos = this._getLiveVigilantePos();
      return { x: pos.x, z: pos.z, color: '#ff4545' };
    }
    if (this.serviceMode === 'paramedic') {
      return {
        x: this.taxiTarget.x,
        z: this.taxiTarget.z,
        color: this.taxiPhase === 'pickup' ? '#38e882' : '#4dd2ff'
      };
    }
    if (this.serviceMode === 'firefighter') {
      return { x: this.taxiTarget.x, z: this.taxiTarget.z, color: '#ff7b29' };
    }
    return {
      x: this.taxiTarget.x,
      z: this.taxiTarget.z,
      color: this.taxiPhase === 'pickup' ? '#f4c41c' : '#4dd2ff'
    };
  }

  getTaxiObjectiveInfo() {
    if (!this.serviceMode || !this.taxiTarget) return null;
    if (this.reenterTimer > 0) {
      const sec = Math.max(1, Math.ceil(this.reenterTimer));
      return {
        title: `SERVICIO EN PAUSA (${sec}s)`,
        objective: `VOLVÉ AL VEHÍCULO DE SERVICIO (${sec}s) o presioná T para cancelar.`,
        timer: this.reenterTimer
      };
    }
    if (this.serviceMode === 'vigilante') {
      return {
        title: `MODO VIGILANTE · FPF (CAPTURAS: ${this.serviceStreak})`,
        objective: `Neutralizá al sospechoso en ${this.taxiTarget.district} (T para cancelar).`,
        timer: this.taxiTimer
      };
    }
    if (this.serviceMode === 'paramedic') {
      return {
        title: `MODO PARAMÉDICO · SAME 107 (RESCATES: ${this.serviceStreak})`,
        objective:
          this.taxiPhase === 'pickup'
            ? `Rescatá al paciente en ${this.taxiTarget.district} (T para cancelar).`
            : 'Llevá al paciente de urgencia al Hospital Porteño (SAME).',
        timer: this.taxiTimer
      };
    }
    if (this.serviceMode === 'firefighter') {
      return {
        title: `MODO BOMBERO · 100 (INCENDIOS: ${this.serviceStreak})`,
        objective: `Extinguí el incendio en ${this.taxiTarget.district} con el cañón de agua.`,
        timer: this.taxiTimer
      };
    }
    return {
      title: `MODO TAXISTA (VIAJES: ${this.taxiFaresCompleted})`,
      objective:
        this.taxiPhase === 'pickup'
          ? `Levantá al pasajero en ${this.taxiTarget.district} (T para cancelar).`
          : `Llevá al pasajero hasta ${this.taxiTarget.district}.`,
      timer: this.taxiTimer
    };
  }

  /**
   * Handle Taller El Ruso services: G = Chapa y Pintura ($500), U = Tuning Motor/Blindaje ($2.500).
   */
  handleGarageKeys(input, player) {
    if (!this.inGarageServiceBay || !player.inVehicle || player.inVehicle.exploded) return;
    const v = player.inVehicle;

    if (input.wasPressed('KeyG')) {
      if (player.money >= GARAGE_SERVICES.RESPRAY_COST) {
        player.money -= GARAGE_SERVICES.RESPRAY_COST;
        v.applyRespray();
        this.police.clearWanted();
        this.audio.playGarageService();
        this.hud.showSubtitle(
          'TALLER EL RUSO:',
          '¡Chapa y pintura lista! Auto al 100% y sin pedido de captura.'
        );
        this.statusToastTimer = 3.8;
      } else {
        this.audio.playBeep(240, 0.16);
        this.hud.showSubtitle(
          'TALLER EL RUSO:',
          `Necesitás $${GARAGE_SERVICES.RESPRAY_COST} ARS para Chapa y Pintura.`
        );
        this.statusToastTimer = 3.2;
      }
    }

    if (input.wasPressed('KeyU')) {
      if (v.tuned) {
        this.audio.playBeep(320, 0.12);
        this.hud.showSubtitle('TALLER EL RUSO:', 'Este coche ya tiene Motor y Blindaje al máximo.');
        this.statusToastTimer = 3.0;
      } else if (player.money >= GARAGE_SERVICES.TUNE_COST) {
        player.money -= GARAGE_SERVICES.TUNE_COST;
        v.applyTuning();
        this.audio.playGarageService();
        this.hud.showSubtitle(
          'TALLER EL RUSO:',
          '¡Motor potenciado y carrocería reforzada! Pisalo con Shift para probar el Nitro.'
        );
        this.statusToastTimer = 4.2;
      } else {
        this.audio.playBeep(240, 0.16);
        this.hud.showSubtitle(
          'TALLER EL RUSO:',
          `Necesitás $${GARAGE_SERVICES.TUNE_COST.toLocaleString('es-AR')} ARS para potenciar el motor.`
        );
        this.statusToastTimer = 3.2;
      }
    }
  }

  getGaragePromptText(player) {
    if (!this.inGarageServiceBay || !player.inVehicle) return null;
    const v = player.inVehicle;
    const tuneText = v.tuned
      ? 'MOTOR YA MEJORADO'
      : `[U] MOTOR + BLINDAJE ($${GARAGE_SERVICES.TUNE_COST.toLocaleString('es-AR')})`;
    return `[G] CHAPA Y PINTURA ($${GARAGE_SERVICES.RESPRAY_COST})  ·  ${tuneText}`;
  }

  update(dt, player, missionActive, npcManager = null, weapons = null, isSpraying = false) {
    if (npcManager) this._npcManager = npcManager;
    if (weapons) this._weapons = weapons;

    if (this.statusToastTimer > 0) {
      this.statusToastTimer -= dt;
      if (this.statusToastTimer <= 0 && !missionActive) {
        this.hud.hideSubtitle();
      }
    }

    // 1. Update Health & Armor pickups
    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      if (p.respawnTimer > 0) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) p.mesh.visible = true;
        continue;
      }

      p.mesh.rotation.y += dt * 2.2;
      const dist = Math.hypot(player.x - p.x, player.z - p.z);
      if (dist < 2.2 && player.alive) {
        if (p.type === 'health' && player.health < player.maxHealth) {
          player.health = Math.min(player.maxHealth, player.health + 45);
          p.respawnTimer = 30;
          p.mesh.visible = false;
          this.audio.playPickup();
        } else if (p.type === 'armor' && player.armor < player.maxArmor) {
          player.armor = Math.min(player.maxArmor, player.armor + 50);
          p.respawnTimer = 30;
          p.mesh.visible = false;
          this.audio.playPickup();
        }
      }
    }

    // 2. Check Taller El Ruso service bay proximity
    if (player.inVehicle && !player.inVehicle.exploded) {
      const dBay = Math.hypot(player.x - GARAGE_SERVICES.ZONE_X, player.z - GARAGE_SERVICES.ZONE_Z);
      this.inGarageServiceBay = dBay < GARAGE_SERVICES.ZONE_RADIUS && Math.abs(player.inVehicle.speed) < 5.5;
    } else {
      this.inGarageServiceBay = false;
    }

    // 3. Update Active Service Mode (Taxi, Vigilante FPF, Paramédico SAME, Bombero 100)
    if (!this.serviceMode) return;

    if (missionActive) {
      this.stopTaxiMode();
      return;
    }

    if (this.serviceVehicle && this.serviceVehicle.exploded) {
      this.audio.playMissionFail();
      this.stopTaxiMode();
      this.hud.showSubtitle('SERVICIO CANCELADO:', 'El vehículo de servicio fue destruido.');
      this.statusToastTimer = 3.6;
      return;
    }

    const veh = player.inVehicle;
    const validVehicle =
      veh &&
      !veh.exploded &&
      ((this.serviceMode === 'taxi' && veh.type === 'taxi') ||
        (this.serviceMode === 'vigilante' && (veh.type === 'police' || veh.isPolice)) ||
        (this.serviceMode === 'paramedic' && veh.type === 'ambulance') ||
        (this.serviceMode === 'firefighter' && veh.type === 'firetruck'));

    if (!validVehicle) {
      if (this.reenterTimer <= 0) {
        this.reenterTimer = 15.0;
        this._lastReenterSec = -1;
      }
      this.reenterTimer -= dt;
      if (this.reenterTimer <= 0) {
        this.audio.playMissionFail();
        this.stopTaxiMode();
        this.hud.showSubtitle('SERVICIO CANCELADO:', 'Abandonaste el vehículo de servicio demasiado tiempo.');
        this.statusToastTimer = 3.6;
        return;
      }
      const sec = Math.max(1, Math.ceil(this.reenterTimer));
      if (sec !== this._lastReenterSec) {
        this._lastReenterSec = sec;
        this.hud.showSubtitle('SERVICIO DE GUARDIA:', `VOLVÉ AL VEHÍCULO DE SERVICIO (${sec}s)`);
        this.statusToastTimer = 1.6;
      }
      return;
    }

    // Re-entered service vehicle in time -> resume seamlessly
    this.serviceVehicle = veh;
    if (this.reenterTimer > 0) {
      this.reenterTimer = 0;
      this._lastReenterSec = -1;
      this.hud.hideSubtitle();
      this.statusToastTimer = 0;
    }

    this.taxiMarker.rotation.y += dt * 1.6;
    this.taxiTimer -= dt;
    if (this.taxiTimer <= 0) {
      this.audio.playMissionFail();
      const expiredMode = this.serviceMode;
      this.stopTaxiMode();
      const timeoutMsg = {
        taxi: ['RADIO TAXI:', 'El pasajero se cansó de esperar. Viaje cancelado.'],
        vigilante: ['CENTRAL FPF:', 'El sospechoso se fugó. Operativo cancelado.'],
        paramedic: ['SAME 107:', 'Se agotó el tiempo crítico. Emergencia cancelada.'],
        firefighter: ['BOMBEROS 100:', 'El incendio se salió de control. Guardia cancelada.']
      };
      const [speaker, msg] = timeoutMsg[expiredMode] || timeoutMsg.taxi;
      this.hud.showSubtitle(speaker, msg);
      this.statusToastTimer = 3.6;
      return;
    }

    if (this.serviceMode === 'taxi') {
      const dTarget = Math.hypot(player.x - this.taxiTarget.x, player.z - this.taxiTarget.z);
      if (dTarget < 6.8 && Math.abs(veh.speed) < 8.5) {
        if (this.taxiPhase === 'pickup') {
          this.taxiPhase = 'dropoff';
          this.taxiTarget = this._randomTaxiCorner(player.x, player.z);
          this.taxiTimer = 58;
          this._setTaxiMarker(this.taxiTarget.x, this.taxiTarget.z, 0x4dd2ff);
          this.audio.playBeep(760, 0.16);
          this.hud.showSubtitle('PASAJERO:', `Buenas noches maestro, llevame hasta ${this.taxiTarget.district}.`);
          this.statusToastTimer = 4.2;
        } else {
          const bonus = Math.round(this.taxiTimer * 45);
          const payout = 1800 + bonus;
          player.money += payout;
          this.taxiFaresCompleted++;
          this.serviceCompletedCount++;
          this.audio.playMissionComplete();
          this.hud.showSubtitle(
            'PASAJERO:',
            `¡Gracias campeón! Acá tenés $${payout.toLocaleString('es-AR')} ARS con propina.`
          );
          this.statusToastTimer = 4.2;

          this.taxiPhase = 'pickup';
          this.taxiTarget = this._randomTaxiCorner(player.x, player.z);
          this.taxiTimer = 55;
          this._setTaxiMarker(this.taxiTarget.x, this.taxiTarget.z, 0xf4c41c);
        }
      }
    } else if (this.serviceMode === 'vigilante') {
      const livePos = this._getLiveVigilantePos();
      this.taxiMarker.position.set(livePos.x, 0, livePos.z);

      const neutralized = this._vigilanteSpawned && this._npcManager
        ? this._npcManager.getLivingHostilesCount() === 0
        : Math.hypot(player.x - this.taxiTarget.x, player.z - this.taxiTarget.z) < 6.5;

      if (neutralized) {
        const payout = 4500 + this.serviceStreak * 1000;
        player.money += payout;
        this.serviceStreak++;
        this.serviceCompletedCount++;
        this.audio.playMissionComplete();
        this._spawnVigilanteTarget(player);
        this.hud.showSubtitle(
          'CENTRAL FPF · VIGILANTE:',
          `¡Sospechoso neutralizado! +$${payout.toLocaleString('es-AR')} ARS · Nuevo objetivo en ${this.taxiTarget.district}.`
        );
        this.statusToastTimer = 4.5;
      }
    } else if (this.serviceMode === 'paramedic') {
      const dTarget = Math.hypot(player.x - this.taxiTarget.x, player.z - this.taxiTarget.z);
      if (this.taxiPhase === 'pickup' && dTarget < 8.0) {
        this.taxiPhase = 'dropoff';
        this.taxiTarget = {
          x: LANDMARKS.HOSPITAL.spawnX,
          z: LANDMARKS.HOSPITAL.spawnZ,
          district: 'HOSPITAL PORTEÑO (SAME)'
        };
        this.taxiTimer = 75;
        this._setTaxiMarker(this.taxiTarget.x, this.taxiTarget.z, 0x4dd2ff);
        this.audio.playBeep(780, 0.16);
        this.hud.showSubtitle('SAME 107:', '¡Paciente estabilizado a bordo! Corré al Hospital Porteño.');
        this.statusToastTimer = 4.2;
      } else if (this.taxiPhase === 'dropoff' && dTarget < 9.0) {
        const payout = 3500;
        player.money += payout;
        this.serviceStreak++;
        this.serviceCompletedCount++;
        this.audio.playMissionComplete();
        this._spawnParamedicPatient(player);
        this.hud.showSubtitle(
          'SAME 107:',
          `¡Paciente ingresado a guardia! +$${payout.toLocaleString('es-AR')} ARS · Próximo llamado en ${this.taxiTarget.district}.`
        );
        this.statusToastTimer = 4.5;
      }
    } else if (this.serviceMode === 'firefighter') {
      const now = performance.now() * 0.012;
      const hpRatio = Math.max(0.25, this._fireHp / 100);
      for (let i = 0; i < this._fireFlames.length; i++) {
        this._fireFlames[i].scale.y = (0.78 + Math.sin(now + i * 1.6) * 0.28) * hpRatio;
      }

      const fwdX = Math.sin(veh.yaw);
      const fwdZ = Math.cos(veh.yaw);
      const streamX = veh.x + fwdX * 15;
      const streamZ = veh.z + fwdZ * 15;
      const dStream = Math.hypot(streamX - this.taxiTarget.x, streamZ - this.taxiTarget.z);
      const dTruck = Math.hypot(veh.x - this.taxiTarget.x, veh.z - this.taxiTarget.z);

      let extinguished = false;
      if (this._activeFireZone) {
        const stillInList =
          this._weapons &&
          Array.isArray(this._weapons.fireZones) &&
          this._weapons.fireZones.includes(this._activeFireZone);
        if (!stillInList || this._activeFireZone.life <= 0.25) {
          extinguished = true;
        }
      }

      if (!extinguished) {
        if (isSpraying && dStream < 12) {
          this._fireHp -= dt * 60;
        } else if (dTruck < 13 && Math.abs(veh.speed) < 5.5) {
          this._fireHp -= dt * 45;
        }
        if (this._fireHp <= 0) extinguished = true;
      }

      if (extinguished) {
        const payout = 4000;
        player.money += payout;
        this.serviceStreak++;
        this.serviceCompletedCount++;
        this.audio.playMissionComplete();
        this._spawnFirefighterTarget(player);
        this.hud.showSubtitle(
          'BOMBEROS 100:',
          `¡Incendio extinguido! +$${payout.toLocaleString('es-AR')} ARS · Nuevo foco en ${this.taxiTarget.district}.`
        );
        this.statusToastTimer = 4.5;
      }
    }
  }
}
