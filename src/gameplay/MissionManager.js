import * as THREE from 'three';
import { MISSIONS_DATA } from './MissionsData.js';
import { Vehicle } from '../entities/Vehicle.js';

/**
 * State machine for the 6 complex multi-stage BAIRES: SIN LEY missions (v3.0).
 * Supports timed deliveries, ambushes, multi-wave gunfights, vehicle destruction,
 * real police-evasion stages ("perder a la Federal"), residential raids, and countryside escapes!
 */
export class MissionManager {
  constructor(scene, audio, hud, policeAI, npcManager, allVehicles) {
    this.scene = scene;
    this.audio = audio;
    this.hud = hud;
    this.police = policeAI;
    this.npcManager = npcManager;
    this.allVehicles = allVehicles;

    this.currentMissionIndex = 0;
    this.missionsCompleted = 0;
    this.isReplay = false;
    this._returnMissionIndex = null;
    this.state = 'waiting_start'; // 'waiting_start' | 'active' | 'all_done'
    this.stage = 0;
    this.stageTimer = 0;
    this.timer = 0;
    this.isTimed = false;

    this.activeObjectiveText = '';
    this.activeTitle = '';

    this.markerGroup = this._createMarkerMesh(0xf2c14e);
    this.scene.add(this.markerGroup);
    this.markerPos = { x: 0, z: 0, visible: false, color: '#f2c14e' };

    this.missionVehicle = null;
    this.targetDestroyVehicle = null;
    this.missionVehicles = [];
    this.raceRivals = [];
    this.raceCpIndex = 0;
    this.racePoliceTriggered = false;
    this.suitcaseMeshes = [];
    this._suitcaseAssets = null;
    this.mission4BagsRemaining = 0;

    this.subtitleQueue = [];
    this.subtitleTimer = 0;
    this.bannerTimer = 0;
  }

  _createMarkerMesh(colorHex) {
    const g = new THREE.Group();

    const cylGeo = new THREE.CylinderGeometry(2.6, 2.6, 7.5, 18, 1, true);
    this.markerMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const cyl = new THREE.Mesh(cylGeo, this.markerMat);
    cyl.position.y = 3.8;
    g.add(cyl);

    const ringGeo = new THREE.RingGeometry(2.1, 2.8, 24);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const ring = new THREE.Mesh(ringGeo, this.ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.34;
    g.add(ring);

    g.visible = false;
    return g;
  }

  _setMarker(x, z, colorHex = 0xf2c14e, cssColor = '#f2c14e') {
    this.markerPos = { x, z, visible: true, color: cssColor };
    this.markerGroup.position.set(x, 0, z);
    this.markerMat.color.setHex(colorHex);
    this.ringMat.color.setHex(colorHex);
    this.markerGroup.visible = true;
  }

  _hideMarker() {
    this.markerPos.visible = false;
    this.markerGroup.visible = false;
  }

  queueSubtitles(lines) {
    if (!lines || !lines.length) return;
    for (const line of lines) {
      this.subtitleQueue.push(line);
    }
    if (this.subtitleTimer <= 0) {
      this._advanceSubtitle();
    }
  }

  _advanceSubtitle() {
    if (this.subtitleQueue.length === 0) {
      this.hud.hideSubtitle();
      this.subtitleTimer = 0;
      return;
    }
    const next = this.subtitleQueue.shift();
    this.hud.showSubtitle(next.speaker, next.text);
    this.subtitleTimer = 5.2;
  }

  startCampaign() {
    this._cleanupMissionEntities();
    this.currentMissionIndex = 0;
    this.missionsCompleted = 0;
    this.isReplay = false;
    this._returnMissionIndex = null;
    this.prepareCurrentMissionStart();
  }

  startMissionById(missionId) {
    const idx = MISSIONS_DATA.findIndex((m) => m.id === Number(missionId));
    if (idx === -1) return false;

    const highestIdx =
      this._returnMissionIndex !== null
        ? this._returnMissionIndex
        : Math.min(MISSIONS_DATA.length, Math.max(this.currentMissionIndex, this.missionsCompleted));

    this._cleanupMissionEntities();
    this.police.clearWanted();
    this.subtitleQueue = [];
    this.subtitleTimer = 0;
    this.isTimed = false;
    this.timer = 0;

    this.isReplay = idx < this.missionsCompleted;
    this._returnMissionIndex = this.isReplay ? highestIdx : null;
    this.currentMissionIndex = idx;

    this._beginMission(MISSIONS_DATA[idx]);
    return true;
  }

  prepareCurrentMissionStart() {
    this._cleanupMissionEntities();
    this.isTimed = false;
    this.timer = 0;

    const total = MISSIONS_DATA.length;
    if (this.currentMissionIndex >= total) {
      this.state = 'all_done';
      this.activeTitle = 'MODO LIBRE · BAIRES Y LA PAMPA';
      this.activeObjectiveText = `Completaste las ${total} misiones. Explorá la ciudad, Belgrano y el Campo.`;
      this._hideMarker();
      return;
    }

    const m = MISSIONS_DATA[this.currentMissionIndex];
    this.state = 'waiting_start';
    this.stage = 0;
    this.stageTimer = 0;
    this.activeTitle = `PRÓXIMA MISIÓN (${m.id}/${total}): ${m.title}`;
    this.activeObjectiveText = 'Acercate a pie al marcador amarillo en Taller El Ruso.';
    this._setMarker(m.startMarker.x, m.startMarker.z, 0xf2c14e, '#f2c14e');
  }

  _cleanupMissionEntities() {
    this.npcManager.clearHostiles();
    for (const s of this.suitcaseMeshes) {
      this.scene.remove(s.mesh);
    }
    this.suitcaseMeshes = [];
    if (this._suitcaseAssets) {
      this._suitcaseAssets.bodyGeo.dispose();
      this._suitcaseAssets.bodyMat.dispose();
      this._suitcaseAssets.ringGeo.dispose();
      this._suitcaseAssets.ringMat.dispose();
      this._suitcaseAssets = null;
    }
    for (const v of this.missionVehicles) {
      v.missionTag = null;
      if (!v.driver) {
        const idx = this.allVehicles.indexOf(v);
        if (idx !== -1) this.allVehicles.splice(idx, 1);
        v.dispose();
      }
    }
    this.missionVehicles = [];
    this.raceRivals = [];
    this.raceCpIndex = 0;
    this.racePoliceTriggered = false;
    if (this.missionVehicle) {
      this.missionVehicle.missionTag = null;
      this.missionVehicle = null;
    }
    if (this.targetDestroyVehicle) {
      this.targetDestroyVehicle.missionTag = null;
      this.targetDestroyVehicle = null;
    }
  }

  _beginMission(m) {
    this.state = 'active';
    this.stage = 1;
    this.stageTimer = 0;
    this.activeTitle = `${this.isReplay ? 'REPLAY · ' : ''}MISIÓN ${m.id}/${MISSIONS_DATA.length}: ${m.title}`;
    this.audio.playBeep(660, 0.2);
    this.queueSubtitles(m.dialogueStart);

    if (m.id === 1) {
      this.isTimed = true;
      this.timer = m.timeLimit;
      this.activeObjectiveText = 'Subite al Taxi, Sedán o Moto en el taller (F / E).';
      this._hideMarker();
    } else if (m.id === 2) {
      const sport = new Vehicle(
        this.scene,
        'sport',
        m.carSpawn.x,
        m.carSpawn.z,
        m.carSpawn.yaw,
        0xc8222d
      );
      sport.missionTag = 'm2_sport';
      this.allVehicles.push(sport);
      this.missionVehicles.push(sport);
      this.missionVehicle = sport;

      this.activeObjectiveText = 'Localizá y robá el Deportivo Tuned cerca del Obelisco.';
      this._setMarker(m.carSpawn.x, m.carSpawn.z, 0x4da6ff, '#4da6ff');
    } else if (m.id === 3) {
      this.npcManager.spawnHostiles(m.thugSpawns);
      this.activeObjectiveText = 'Andá al Callejón del Sur y liquidá a la primera ola de matones (3).';
      this._setMarker(m.alleyPoint.x, m.alleyPoint.z, 0xff4545, '#ff4545');
    } else if (m.id === 4) {
      this.police.setMissionMinStars(3);
      this._spawnSuitcases(m.suitcases);
      this.activeObjectiveText = 'En vehículo, juntá las 3 valijas (0/3) escapando de la Federal.';
      this._hideMarker();
    } else if (m.id === 5) {
      // Spawn tuned Moto 150cc at Taller El Ruso + target cartel Pickup & guards in Belgrano!
      const moto = new Vehicle(
        this.scene,
        'moto',
        m.motoSpawn.x,
        m.motoSpawn.z,
        m.motoSpawn.yaw,
        0xc91e2b
      );
      moto.missionTag = 'm5_moto';
      this.allVehicles.push(moto);
      this.missionVehicles.push(moto);
      this.missionVehicle = moto;

      const truck = new Vehicle(
        this.scene,
        'pickup',
        m.targetTruck.x,
        m.targetTruck.z,
        m.targetTruck.yaw,
        0x1b1e24
      );
      truck.maxHp = 220;
      truck.hp = 220;
      truck.missionTag = 'm5_target';
      this.allVehicles.push(truck);
      this.missionVehicles.push(truck);
      this.targetDestroyVehicle = truck;

      this.npcManager.spawnHostiles(m.guards);
      this.activeObjectiveText = 'Subite a la Moto 150cc en el taller (F / E) para ir a Belgrano.';
      this._setMarker(m.motoSpawn.x, m.motoSpawn.z, 0x4da6ff, '#4da6ff');
    } else if (m.id === 6) {
      this.npcManager.spawnHostiles(m.stashGuards);
      this._spawnSuitcases([{ x: m.stashPoint.x, z: m.stashPoint.z, label: 'Botín del Puerto' }]);
      this.activeObjectiveText = 'Asaltá la Dársena Sur, bajá a la custodia y agarrá el botín.';
      this._setMarker(m.stashPoint.x, m.stashPoint.z, 0xff4545, '#ff4545');
    } else if (m.type === 'race') {
      this.raceCpIndex = 0;
      this.racePoliceTriggered = false;
      this.raceRivals = [];

      if (m.playerVehicle) {
        const pv = m.playerVehicle;
        const veh = new Vehicle(this.scene, pv.type, pv.x, pv.z, pv.yaw, pv.color);
        if (pv.tuned) veh.applyTuning();
        veh.missionTag = `m${m.id}_player`;
        this.allVehicles.push(veh);
        this.missionVehicles.push(veh);
        this.missionVehicle = veh;
      }

      const sl = m.startLine;
      const firstCp = m.checkpoints[0];
      const startYaw = Math.atan2(firstCp.x - sl.x, firstCp.z - sl.z);
      for (let i = 0; i < m.rivals.length; i++) {
        const r = m.rivals[i];
        const rv = new Vehicle(
          this.scene,
          r.type,
          sl.x + (r.offsetX || 0),
          sl.z + (r.offsetZ || 0),
          startYaw,
          r.color
        );
        rv.missionTag = 'race_rival';
        this.allVehicles.push(rv);
        this.missionVehicles.push(rv);
        this.raceRivals.push({
          vehicle: rv,
          cpIdx: 0,
          speedFactor: r.speedFactor || 0.74,
          finished: false
        });
      }

      this.activeObjectiveText = m.requireMoto
        ? 'Subite a la Moto 150cc y acercate a la largada (marcador azul).'
        : 'Subite a un vehículo (Deportivo Tuned afuera) y acercate a la largada.';
      this._setMarker(sl.x, sl.z, 0x4da6ff, '#4da6ff');
    }
  }

  _spawnSuitcases(spots) {
    const bodyGeo = new THREE.BoxGeometry(0.95, 0.65, 0.34);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x26d97f,
      emissive: 0x0f5c35,
      roughness: 0.4
    });
    const ringGeo = new THREE.RingGeometry(1.5, 2.2, 20);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x47f0a6,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide
    });
    this._suitcaseAssets = { bodyGeo, bodyMat, ringGeo, ringMat };

    this.suitcaseMeshes = spots.map((pt) => {
      const g = new THREE.Group();
      const bag = new THREE.Mesh(bodyGeo, bodyMat);
      bag.position.y = 1.15;
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.35;
      g.add(bag, ring);
      g.position.set(pt.x, 0, pt.z);
      this.scene.add(g);
      return { x: pt.x, z: pt.z, label: pt.label, mesh: g, bag, collected: false };
    });
    this.mission4BagsRemaining = spots.length;
  }

  _completeMission(m, player) {
    const payout = this.isReplay ? Math.round(m.reward * 0.5) : m.reward;
    player.money += payout;
    this.police.clearWanted();
    this.audio.playMissionComplete();

    if (this.isReplay) {
      this.hud.showBanner('¡MISIÓN REPETIDA!', `+$${payout.toLocaleString('es-AR')} ARS (50% BONUS)`, false);
      this.currentMissionIndex =
        this._returnMissionIndex !== null
          ? this._returnMissionIndex
          : Math.min(MISSIONS_DATA.length, this.missionsCompleted);
      this.isReplay = false;
      this._returnMissionIndex = null;
    } else {
      this.missionsCompleted = Math.min(MISSIONS_DATA.length, this.missionsCompleted + 1);
      this.hud.showBanner('¡MISIÓN CUMPLIDA!', `+$${payout.toLocaleString('es-AR')} ARS`, false);
      this.currentMissionIndex++;
    }

    this.bannerTimer = 4.4;
    this.queueSubtitles(m.dialogueComplete);
    this.prepareCurrentMissionStart();
  }

  failCurrentMission(reasonText) {
    if (this.state !== 'active') return;
    this.audio.playMissionFail();
    this.police.clearWanted();
    this.hud.showBanner('MISIÓN FALLIDA', reasonText, true);
    this.bannerTimer = 3.8;
    if (this.isReplay) {
      this.currentMissionIndex =
        this._returnMissionIndex !== null
          ? this._returnMissionIndex
          : Math.min(MISSIONS_DATA.length, this.missionsCompleted);
      this.isReplay = false;
      this._returnMissionIndex = null;
    }
    this.prepareCurrentMissionStart();
  }

  abortCurrentMission() {
    if (this.state !== 'active') return false;
    this._cleanupMissionEntities();
    this.police.clearWanted();
    this.subtitleQueue = [];
    this.subtitleTimer = 0;
    this.bannerTimer = 0;
    this.hud.hideBanner();
    this.hud.hideSubtitle();
    if (this.isReplay) {
      this.currentMissionIndex =
        this._returnMissionIndex !== null
          ? this._returnMissionIndex
          : Math.min(MISSIONS_DATA.length, this.missionsCompleted);
      this.isReplay = false;
      this._returnMissionIndex = null;
    }
    this.state = 'idle';
    this.prepareCurrentMissionStart();
    return true;
  }

  getMinimapWaypoints() {
    const out = [];
    if (this.markerPos.visible) {
      out.push({ x: this.markerPos.x, z: this.markerPos.z, color: this.markerPos.color });
    }
    // Race missions (7-9): include upcoming next checkpoint as semi-transparent preview ring
    if (this.state === 'active' && this.stage === 2) {
      const m = MISSIONS_DATA[this.currentMissionIndex];
      if (m && m.type === 'race' && Array.isArray(m.checkpoints)) {
        const nextIdx = this.raceCpIndex + 1;
        if (nextIdx < m.checkpoints.length) {
          const nextCp = m.checkpoints[nextIdx];
          out.push({ x: nextCp.x, z: nextCp.z, color: '#ffe066', label: '', isNext: true });
        }
      }
    }
    for (const s of this.suitcaseMeshes) {
      if (!s.collected) {
        out.push({ x: s.x, z: s.z, color: '#47f0a6' });
      }
    }
    return out;
  }

  update(dt, player, collisions = null) {
    if (this.markerGroup.visible) {
      this.markerGroup.rotation.y += dt * 1.4;
      const s = 1 + Math.sin(performance.now() * 0.005) * 0.08;
      this.markerGroup.scale.set(s, 1, s);
    }

    for (const s of this.suitcaseMeshes) {
      if (!s.collected) {
        s.bag.rotation.y += dt * 2.2;
        s.bag.position.y = 1.15 + Math.sin(performance.now() * 0.004) * 0.2;
      }
    }

    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this._advanceSubtitle();
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.hud.hideBanner();
    }

    if (!player.alive) return;

    if (this.state === 'waiting_start') {
      const m = MISSIONS_DATA[this.currentMissionIndex];
      const dist = Math.hypot(player.x - m.startMarker.x, player.z - m.startMarker.z);
      if (dist < 3.6 && !player.inVehicle) {
        this._beginMission(m);
      }
      return;
    }

    if (this.state !== 'active') return;

    const m = MISSIONS_DATA[this.currentMissionIndex];

    if (this.isTimed) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.failCurrentMission('Se te terminó el tiempo.');
        return;
      }
    }

    // ==================== MISSION 1: LA ENCOMIENDA (+ DOCK AMBUSH) ====================
    if (m.id === 1) {
      if (this.stage === 1) {
        if (player.inVehicle) {
          this.stage = 2;
          this.audio.playBeep(740, 0.14);
          this.activeObjectiveText = 'Llevá el paquete hasta la Dársena Sur (Puerto) antes de que termine el tiempo.';
          this._setMarker(m.deliveryPoint.x, m.deliveryPoint.z, 0xf2c14e, '#f2c14e');
        }
      } else if (this.stage === 2) {
        const dist = Math.hypot(player.x - m.deliveryPoint.x, player.z - m.deliveryPoint.z);
        if (dist < 16) {
          this.stage = 3;
          this.isTimed = false;
          this.npcManager.spawnHostiles(m.ambushGuards);
          this.queueSubtitles(m.dialogueAmbush);
          this.audio.playBeep(480, 0.2);
          this.activeObjectiveText = '¡Emboscada en el muelle! Liquidá a los 2 matones para entregar el paquete.';
          this._setMarker(m.deliveryPoint.x, m.deliveryPoint.z, 0xff4545, '#ff4545');
        }
      } else if (this.stage === 3) {
        const alive = this.npcManager.getLivingHostilesCount();
        this.activeObjectiveText = `Liquidá a los matones del muelle (${alive} restantes).`;
        if (alive === 0) {
          this._completeMission(m, player);
        }
      }
    }

    // ==================== MISSION 2: CHAU FIERRO (REAL EVASION REQUIRED!) ====================
    else if (m.id === 2) {
      if (this.missionVehicle && this.missionVehicle.exploded) {
        this.failCurrentMission('Destruiste el Deportivo del encargo.');
        return;
      }

      if (this.stage === 1) {
        if (this.missionVehicle) {
          this._setMarker(this.missionVehicle.x, this.missionVehicle.z, 0x4da6ff, '#4da6ff');
        }
        if (player.inVehicle === this.missionVehicle) {
          this.stage = 2;
          // Give 2 stars WITHOUT locking minMissionStars so player can genuinely LOSE the police!
          this.police.addCrime(2);
          this.audio.playBeep(520, 0.22);
          this.queueSubtitles(m.dialogueStolen);
          this.activeObjectiveText = '¡Perdé a la Federal (0 estrellas) rompiendo su línea de visión!';
          this._hideMarker();
        }
      } else if (this.stage === 2) {
        if (this.police.wantedStars === 0) {
          this.stage = 3;
          this.audio.playBeep(760, 0.16);
          this.queueSubtitles(m.dialogueLostCops);
          this.activeObjectiveText = '¡Limpio! Guardá el Deportivo en Taller El Ruso.';
          this._setMarker(m.dropPoint.x, m.dropPoint.z, 0xf2c14e, '#f2c14e');
        }
      } else if (this.stage === 3) {
        const dist = Math.hypot(player.x - m.dropPoint.x, player.z - m.dropPoint.z);
        if (dist < 6.5 && player.inVehicle === this.missionVehicle) {
          if (this.police.wantedStars > 0) {
            this.activeObjectiveText = '¡Todavía te persigue la Federal! Perdelos antes de entrar al taller.';
          } else {
            this._completeMission(m, player);
          }
        }
      }
    }

    // ==================== MISSION 3: AJUSTE EN EL CALLEJÓN (2 WAVES) ====================
    else if (m.id === 3) {
      const alive = this.npcManager.getLivingHostilesCount();
      if (this.stage === 1) {
        this.activeObjectiveText = `Liquidá a los matones en el Callejón del Sur (${alive} restantes).`;
        if (alive === 0) {
          this.stage = 2;
          this.npcManager.spawnHostiles(m.reinforcementSpawns);
          this.audio.playBeep(500, 0.18);
          this.queueSubtitles(m.dialogueWave2);
          this.activeObjectiveText = '¡Llegaron 2 refuerzos a la entrada del callejón! Liquidalos.';
        }
      } else if (this.stage === 2) {
        this.activeObjectiveText = `Eliminá a los refuerzos (${alive} restantes).`;
        if (alive === 0) {
          this.stage = 3;
          this.stageTimer = 1.4;
          this.audio.playBeep(780, 0.18);
          this.queueSubtitles(m.dialogueCleared);
          this.activeObjectiveText = '¡Despejado! Salí del callejón hacia la avenida.';
          this._setMarker(m.alleyPoint.x, m.alleyPoint.z - 32, 0x47f0a6, '#47f0a6');
        }
      } else if (this.stage === 3) {
        this.stageTimer = Math.max(0, this.stageTimer - dt);
        const distAlley = Math.hypot(player.x - m.alleyPoint.x, player.z - m.alleyPoint.z);
        const distExit = Math.hypot(player.x - m.alleyPoint.x, player.z - (m.alleyPoint.z - 32));
        if (this.stageTimer <= 0 && (distExit < 8.0 || distAlley > 28)) {
          this._completeMission(m, player);
        }
      }
    }

    // ==================== MISSION 4: FUGA POR LA DÁRSENA ====================
    else if (m.id === 4) {
      if (this.stage === 1) {
        let remaining = 0;
        for (const s of this.suitcaseMeshes) {
          if (s.collected) continue;
          const d = Math.hypot(player.x - s.x, player.z - s.z);
          if (d < 5.0) {
            s.collected = true;
            s.mesh.visible = false;
            this.audio.playBeep(820, 0.14);
          } else {
            remaining++;
          }
        }
        const got = this.suitcaseMeshes.length - remaining;
        this.activeObjectiveText = `Juntá las 3 valijas (${got}/3) escapando de la Federal.`;
        if (remaining === 0) {
          this.stage = 2;
          this.queueSubtitles(m.dialogueAllBags);
          this.activeObjectiveText = '¡Tenés las 3 valijas! Llegá a la Dársena Sur (Puerto) para escapar.';
          this._setMarker(m.escapePoint.x, m.escapePoint.z, 0x47f0a6, '#47f0a6');
        }
      } else if (this.stage === 2) {
        const dist = Math.hypot(player.x - m.escapePoint.x, player.z - m.escapePoint.z);
        if (dist < 7.5) {
          this._completeMission(m, player);
        }
      }
    }

    // ==================== MISSION 5: CONTRABANDO EN BELGRANO (MOTO + TRUCK + EVASION) ====================
    else if (m.id === 5) {
      if (this.stage === 1) {
        if (this.missionVehicle && this.missionVehicle.exploded) {
          this.failCurrentMission('Destruiste la Moto 150cc antes de salir del taller.');
          return;
        }
        const truckDeadEarly = !this.targetDestroyVehicle || this.targetDestroyVehicle.exploded;
        const aliveEarly = this.npcManager.getLivingHostilesCount();
        if (truckDeadEarly && aliveEarly === 0) {
          this.stage = 3;
          this.police.addCrime(2);
          this.audio.playBeep(520, 0.22);
          this.queueSubtitles(m.dialogueDestroyed);
          this.activeObjectiveText = '¡Escapá y perdé a la Federal (0 estrellas) antes de volver al taller!';
          this._hideMarker();
        } else if (truckDeadEarly || (player.inVehicle && player.inVehicle.isMoto)) {
          this.stage = 2;
          this.audio.playBeep(740, 0.14);
          this.activeObjectiveText = 'Andá a Belgrano (Norte), destruí la camioneta del cartel y bajá a los 4 guardias.';
          this._setMarker(m.targetTruck.x, m.targetTruck.z, 0xff4545, '#ff4545');
        }
      } else if (this.stage === 2) {
        const alive = this.npcManager.getLivingHostilesCount();
        const truckDead = !this.targetDestroyVehicle || this.targetDestroyVehicle.exploded;
        this.activeObjectiveText = `Belgrano: ${truckDead ? 'Camioneta destruida ✓' : 'Destruí la camioneta (FAL/Molotov)'} · Guardias: ${alive}`;

        if (truckDead && alive === 0) {
          this.stage = 3;
          this.police.addCrime(2);
          this.audio.playBeep(520, 0.22);
          this.queueSubtitles(m.dialogueDestroyed);
          this.activeObjectiveText = '¡Escapá y perdé a la Federal (0 estrellas) antes de volver al taller!';
          this._hideMarker();
        }
      } else if (this.stage === 3) {
        if (this.police.wantedStars === 0) {
          this.stage = 4;
          this.audio.playBeep(780, 0.16);
          this.queueSubtitles(m.dialogueCleared);
          this.activeObjectiveText = '¡Limpio! Volvé a Taller El Ruso a cobrar los $120.000.';
          this._setMarker(m.returnPoint.x, m.returnPoint.z, 0xf2c14e, '#f2c14e');
        }
      } else if (this.stage === 4) {
        const dist = Math.hypot(player.x - m.returnPoint.x, player.z - m.returnPoint.z);
        if (dist < 7.5 && this.police.wantedStars === 0) {
          this._completeMission(m, player);
        }
      }
    }

    // ==================== MISSION 6: ESCAPE A LA PAMPA (PUERTO -> CAMPO -> ESTANCIA) ====================
    else if (m.id === 6) {
      if (this.stage === 1) {
        const alive = this.npcManager.getLivingHostilesCount();
        const bag = this.suitcaseMeshes[0];
        if (bag && !bag.collected && Math.hypot(player.x - bag.x, player.z - bag.z) < 4.5 && alive === 0) {
          bag.collected = true;
          bag.mesh.visible = false;
          this.stage = 2;
          this.police.addCrime(3);
          this.audio.playBeep(560, 0.25);
          this.queueSubtitles(m.dialogueStashGrabbed);
          this.activeObjectiveText = '¡Escapá al Oeste hacia el Campo Pampeano y perdé a la Federal!';
          this._setMarker(m.estanciaPoint.x, m.estanciaPoint.z, 0x47f0a6, '#47f0a6');
        } else {
          this.activeObjectiveText =
            alive > 0
              ? `Asalto al Puerto: liquidá a los guardias (${alive} restantes) y agarrá el botín.`
              : '¡Despejado! Acercate a agarrar el botín verde en el muelle.';
        }
      } else if (this.stage === 2) {
        if (this.police.wantedStars === 0) {
          this.stage = 3;
          this.audio.playBeep(800, 0.18);
          this.queueSubtitles(m.dialogueSafeRural);
          this.activeObjectiveText = '¡Perdiste a la Federal! Entrá al patio de Estancia La Pampa.';
        } else {
          this.activeObjectiveText = 'Cruzá hacia el Campo (Oeste) y perdé a la Federal (0 estrellas).';
        }
      } else if (this.stage === 3) {
        const dist = Math.hypot(player.x - m.estanciaPoint.x, player.z - m.estanciaPoint.z);
        if (dist < 9.5) {
          if (this.police.wantedStars > 0) {
            this.activeObjectiveText = '¡Todavía tenés policía encima! Perdelos por el campo primero.';
          } else {
            this._completeMission(m, player);
          }
        }
      }
    }

    // ==================== STREET RACING MISSIONS (7, 8, 9) ====================
    else if (m.type === 'race') {
      const cps = m.checkpoints;
      if (this.stage === 1) {
        const sl = m.startLine;
        const distStart = Math.hypot(player.x - sl.x, player.z - sl.z);
        const validVeh = player.inVehicle && !player.inVehicle.exploded && (!m.requireMoto || player.inVehicle.isMoto);
        if (distStart < 13.5 && validVeh) {
          this.stage = 2;
          this.isTimed = true;
          this.timer = m.timeLimit;
          this.raceCpIndex = 0;
          this.audio.playBeep(880, 0.22);
          this.queueSubtitles(m.dialogueRaceGo);
          this._setMarker(cps[0].x, cps[0].z, 0xf2c14e, '#f2c14e');
        } else if (distStart < 13.5 && !validVeh) {
          this.activeObjectiveText = m.requireMoto
            ? 'Necesitás una Moto para largar esta carrera.'
            : 'Necesitás estar en un vehículo para largar la picada.';
        }
      } else if (this.stage === 2) {
        // 1. Update AI rival racers along the checkpoint circuit
        let anyRivalFinished = false;
        for (let i = 0; i < this.raceRivals.length; i++) {
          const r = this.raceRivals[i];
          const rv = r.vehicle;
          if (!rv || rv.exploded || r.finished) continue;
          const target = cps[r.cpIdx];
          const dx = target.x - rv.x;
          const dz = target.z - rv.z;
          const dist = Math.hypot(dx, dz);

          if (dist < 13.5) {
            r.cpIdx++;
            if (r.cpIdx >= cps.length) {
              r.finished = true;
              anyRivalFinished = true;
              continue;
            }
          }

          const nextTarget = cps[r.cpIdx];
          const ndx = nextTarget.x - rv.x;
          const ndz = nextTarget.z - rv.z;
          const desiredYaw = Math.atan2(ndx, ndz);
          let diff = desiredYaw - rv.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;

          const steer = Math.max(-1, Math.min(1, diff * 1.9));
          const maxRivalSpeed = rv.spec.maxSpeed * r.speedFactor;
          const turnSlowdown = Math.abs(diff) > 0.55 ? 0.55 : 1.0;
          const targetSpd = maxRivalSpeed * turnSlowdown;
          const throttle = rv.speed < targetSpd ? 1 : 0.15;
          const handbrake = Math.abs(diff) > 1.05 && rv.speed > 12;

          rv.updatePhysics(dt, { throttle, steer, handbrake, nitro: false }, collisions, null);
        }

        if (anyRivalFinished) {
          this.failCurrentMission('Un rival cruzó la meta primero. Volvé a intentarlo.');
          return;
        }

        // 2. Check player checkpoint progression
        const curCp = cps[this.raceCpIndex];
        const distPlayerCp = Math.hypot(player.x - curCp.x, player.z - curCp.z);
        const inValidVeh = player.inVehicle && !player.inVehicle.exploded && (!m.requireMoto || player.inVehicle.isMoto);

        if (distPlayerCp < 13.5 && inValidVeh) {
          this.raceCpIndex++;
          this.audio.playBeep(700 + this.raceCpIndex * 35, 0.12);

          if (m.policeAtCp && !this.racePoliceTriggered && this.raceCpIndex >= m.policeAtCp) {
            this.racePoliceTriggered = true;
            this.police.addCrime(2);
            if (m.dialoguePoliceRaid) this.queueSubtitles(m.dialoguePoliceRaid);
          }

          if (this.raceCpIndex >= cps.length) {
            this._completeMission(m, player);
            return;
          }

          const nextCp = cps[this.raceCpIndex];
          const isFinal = this.raceCpIndex === cps.length - 1;
          this._setMarker(nextCp.x, nextCp.z, isFinal ? 0x47f0a6 : 0xf2c14e, isFinal ? '#47f0a6' : '#f2c14e');
        }

        // 3. Compute live race standing (1st..N)
        let position = 1;
        const pScore = this.raceCpIndex * 10000 - distPlayerCp;
        for (let i = 0; i < this.raceRivals.length; i++) {
          const r = this.raceRivals[i];
          if (!r.vehicle || r.vehicle.exploded) continue;
          const rCp = cps[Math.min(r.cpIdx, cps.length - 1)];
          const rDist = Math.hypot(r.vehicle.x - rCp.x, r.vehicle.z - rCp.z);
          const rScore = r.cpIdx * 10000 - rDist;
          if (rScore > pScore) position++;
        }

        const totalRacers = this.raceRivals.length + 1;
        this.activeObjectiveText = `POS ${position}º/${totalRacers} · CHECKPOINT ${this.raceCpIndex + 1}/${cps.length}${
          this.raceCpIndex === cps.length - 1 ? ' (META)' : ''
        }`;
      }
    }
  }
}
