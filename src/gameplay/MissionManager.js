import * as THREE from 'three';
import { MISSIONS_DATA } from './MissionsData.js';
import { Vehicle } from '../entities/Vehicle.js';

/**
 * State machine for the 4 chained BAIRES: SIN LEY missions.
 * Renders glowing ground cylinders, 3D suitcases, mission vehicles,
 * subtitle queues, and mission complete/fail banners.
 */
export class MissionManager {
  constructor(scene, audio, hud, policeAI, npcManager, allVehicles) {
    this.scene = scene;
    this.audio = audio;
    this.hud = hud;
    this.police = policeAI;
    this.npcManager = npcManager;
    this.allVehicles = allVehicles;

    this.currentMissionIndex = 0; // 0..3, 4 = all completed (free roam)
    this.missionsCompleted = 0;
    this.state = 'waiting_start'; // 'waiting_start' | 'active' | 'all_done'
    this.stage = 0;
    this.timer = 0;
    this.isTimed = false;

    this.activeObjectiveText = '';
    this.activeTitle = '';

    // 3D glowing marker cylinder
    this.markerGroup = this._createMarkerMesh(0xf2c14e);
    this.scene.add(this.markerGroup);
    this.markerPos = { x: 0, z: 0, visible: false, color: '#f2c14e' };

    // Mission-specific dynamic entities
    this.missionVehicle = null;
    this.suitcaseMeshes = [];
    this.suitcaseCollected = [];
    this.mission4BagsRemaining = 0;

    // Subtitle queue
    this.subtitleQueue = [];
    this.subtitleTimer = 0;

    // Banner timer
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
    this.prepareCurrentMissionStart();
  }

  prepareCurrentMissionStart() {
    this._cleanupMissionEntities();
    this.isTimed = false;
    this.timer = 0;

    if (this.currentMissionIndex >= MISSIONS_DATA.length) {
      this.state = 'all_done';
      this.activeTitle = 'MODO LIBRE - BAIRES';
      this.activeObjectiveText = 'Completaste las 4 misiones. Explorá Buenos Aires sin ley.';
      this._hideMarker();
      return;
    }

    const m = MISSIONS_DATA[this.currentMissionIndex];
    this.state = 'waiting_start';
    this.stage = 0;
    this.activeTitle = `PRÓXIMA MISIÓN (${m.id}/4): ${m.title}`;
    this.activeObjectiveText = 'Acercate a pie al marcador amarillo en Taller El Ruso.';
    this._setMarker(m.startMarker.x, m.startMarker.z, 0xf2c14e, '#f2c14e');
  }

  _cleanupMissionEntities() {
    this.npcManager.clearHostiles();
    for (const s of this.suitcaseMeshes) {
      this.scene.remove(s.mesh);
    }
    this.suitcaseMeshes = [];
    this.suitcaseCollected = [];
    if (this.missionVehicle) {
      this.missionVehicle.missionTag = null;
      this.missionVehicle = null;
    }
  }

  _beginMission(m) {
    this.state = 'active';
    this.stage = 1;
    this.activeTitle = `MISIÓN ${m.id}: ${m.title}`;
    this.audio.playBeep(660, 0.2);
    this.queueSubtitles(m.dialogueStart);

    if (m.id === 1) {
      // Misión 1: La Encomienda
      this.isTimed = true;
      this.timer = m.timeLimit;
      this.activeObjectiveText = 'Subite al Taxi o al Sedán en el taller (F / E).';
      this._hideMarker();
    } else if (m.id === 2) {
      // Misión 2: Chau Fierro — spawn red Deportivo Tuned near Obelisco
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
      this.missionVehicle = sport;

      this.activeObjectiveText = 'Localizá y robá el Deportivo Tuned cerca del Obelisco.';
      this._setMarker(m.carSpawn.x, m.carSpawn.z, 0x4da6ff, '#4da6ff');
    } else if (m.id === 3) {
      // Misión 3: Ajuste en el Callejón — spawn 3 armed red thugs in Zona Sur alley
      this.npcManager.spawnHostiles(m.thugSpawns);
      this.activeObjectiveText = 'Andá al Callejón del Sur y liquidá a los 3 matones armados.';
      this._setMarker(m.alleyPoint.x, m.alleyPoint.z, 0xff4545, '#ff4545');
    } else if (m.id === 4) {
      // Misión 4: Fuga por la Dársena — 3 stars + 3 suitcases across Buenos Aires
      this.police.setMissionMinStars(3);
      this._spawnSuitcases(m.suitcases);
      this.activeObjectiveText = 'En auto, juntá las 3 valijas (0/3) escapando de la Federal.';
      this._hideMarker();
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
    player.money += m.reward;
    this.missionsCompleted++;
    this.police.clearWanted();
    this.audio.playMissionComplete();
    this.hud.showBanner('¡MISIÓN CUMPLIDA!', `+$${m.reward.toLocaleString('es-AR')} ARS`, false);
    this.bannerTimer = 4.2;
    this.queueSubtitles(m.dialogueComplete);

    this.currentMissionIndex++;
    this.prepareCurrentMissionStart();
  }

  failCurrentMission(reasonText) {
    if (this.state !== 'active') return;
    this.audio.playMissionFail();
    this.police.clearWanted();
    this.hud.showBanner('MISIÓN FALLIDA', reasonText, true);
    this.bannerTimer = 3.8;
    this.prepareCurrentMissionStart();
  }

  /**
   * Returns waypoint targets for the 2D minimap.
   */
  getMinimapWaypoints() {
    const out = [];
    if (this.markerPos.visible) {
      out.push({ x: this.markerPos.x, z: this.markerPos.z, color: this.markerPos.color });
    }
    for (const s of this.suitcaseMeshes) {
      if (!s.collected) {
        out.push({ x: s.x, z: s.z, color: '#47f0a6' });
      }
    }
    return out;
  }

  update(dt, player) {
    // Animate marker pulse
    if (this.markerGroup.visible) {
      this.markerGroup.rotation.y += dt * 1.4;
      const s = 1 + Math.sin(performance.now() * 0.005) * 0.08;
      this.markerGroup.scale.set(s, 1, s);
    }

    // Rotate Mission 4 suitcases
    for (const s of this.suitcaseMeshes) {
      if (!s.collected) {
        s.bag.rotation.y += dt * 2.2;
        s.bag.position.y = 1.15 + Math.sin(performance.now() * 0.004) * 0.2;
      }
    }

    // Update subtitle & banner timers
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
      // Mission 1 explicitly asks to go on foot; others also trigger on foot cleanly
      if (dist < 3.6 && !player.inVehicle) {
        this._beginMission(m);
      }
      return;
    }

    if (this.state !== 'active') return;

    const m = MISSIONS_DATA[this.currentMissionIndex];

    // Countdown timer if active
    if (this.isTimed) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.failCurrentMission('Se te terminó el tiempo.');
        return;
      }
    }

    // ==================== MISSION 1: LA ENCOMIENDA ====================
    if (m.id === 1) {
      if (this.stage === 1) {
        if (player.inVehicle && (player.inVehicle.type === 'taxi' || player.inVehicle.type === 'sedan')) {
          this.stage = 2;
          this.audio.playBeep(740, 0.14);
          this.activeObjectiveText = 'Llevá el paquete hasta la Dársena Sur (Puerto) antes de que se acabe el tiempo.';
          this._setMarker(m.deliveryPoint.x, m.deliveryPoint.z, 0xf2c14e, '#f2c14e');
        }
      } else if (this.stage === 2) {
        const dist = Math.hypot(player.x - m.deliveryPoint.x, player.z - m.deliveryPoint.z);
        if (dist < 6.5 && player.inVehicle) {
          this._completeMission(m, player);
        }
      }
    }

    // ==================== MISSION 2: CHAU FIERRO ====================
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
          this.police.setMissionMinStars(2);
          this.audio.playBeep(520, 0.22);
          this.queueSubtitles(m.dialogueStolen);
          this.activeObjectiveText = '¡Escapá de la Federal y guardá el Deportivo en Taller El Ruso!';
          this._setMarker(m.dropPoint.x, m.dropPoint.z, 0xf2c14e, '#f2c14e');
        }
      } else if (this.stage === 2) {
        if (player.inVehicle === this.missionVehicle) {
          const dist = Math.hypot(player.x - m.dropPoint.x, player.z - m.dropPoint.z);
          if (dist < 6.5) {
            this._completeMission(m, player);
          }
        }
      }
    }

    // ==================== MISSION 3: AJUSTE EN EL CALLEJÓN ====================
    else if (m.id === 3) {
      const aliveCount = this.npcManager.hostiles.filter((h) => h.alive).length;
      if (this.stage === 1) {
        this.activeObjectiveText = `Liquidá a los matones en el Callejón del Sur (quedan ${aliveCount}/3).`;
        if (aliveCount === 0) {
          this.stage = 2;
          this.audio.playBeep(760, 0.18);
          this.queueSubtitles(m.dialogueCleared);
          this.activeObjectiveText = '¡Matones abatidos! Salí del callejón hacia la avenida para terminar.';
          this._setMarker(m.alleyPoint.x, m.alleyPoint.z - 34, 0x5cd67d, '#5cd67d');
        }
      } else if (this.stage === 2) {
        const distOut = Math.hypot(player.x - m.alleyPoint.x, player.z - m.alleyPoint.z);
        if (distOut > 32) {
          this._completeMission(m, player);
        }
      }
    }

    // ==================== MISSION 4: FUGA POR LA DÁRSENA ====================
    else if (m.id === 4) {
      if (this.stage === 1) {
        let collected = 0;
        for (const s of this.suitcaseMeshes) {
          if (s.collected) {
            collected++;
            continue;
          }
          const d = Math.hypot(player.x - s.x, player.z - s.z);
          if (d < 5.5 && player.inVehicle) {
            s.collected = true;
            s.mesh.visible = false;
            collected++;
            this.audio.playBeep(820, 0.16);
          }
        }
        this.activeObjectiveText = `En auto, juntá las 3 valijas (${collected}/3) con 3 estrellas de búsqueda.`;

        if (collected === this.suitcaseMeshes.length) {
          this.stage = 2;
          this.queueSubtitles(m.dialogueAllBags);
          this.activeObjectiveText = '¡Corré al punto de escape en la Dársena Sur (Puerto)!';
          this._setMarker(m.escapePoint.x, m.escapePoint.z, 0x47f0a6, '#47f0a6');
        }
      } else if (this.stage === 2) {
        const d = Math.hypot(player.x - m.escapePoint.x, player.z - m.escapePoint.z);
        if (d < 7.0) {
          this._completeMission(m, player);
        }
      }
    }
  }
}
