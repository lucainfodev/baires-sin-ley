import * as THREE from 'three';
import { GARAGE_SERVICES, PICKUP_SPOTS } from '../config/constants.js';
import { ROAD_X, ROAD_Z, getDistrictName } from '../world/CityBuilder.js';

/**
 * Manages Living-World Side Activities for BAIRES: SIN LEY v2.0:
 * 1. Health & Armor 3D Pickups across Buenos Aires (30s respawn)
 * 2. Taller El Ruso Services: Chapa y Pintura ($500) & Motor/Armor Tuning ($2.500)
 * 3. Optional Taxi Driver Side-Activity (Press T inside any Taxi Porteño!)
 */
export class WorldActivities {
  constructor(scene, audio, hud, policeAI) {
    this.scene = scene;
    this.audio = audio;
    this.hud = hud;
    this.police = policeAI;

    this.pickups = [];
    this._buildPickups();

    // Taxi Mode state
    this.taxiActive = false;
    this.taxiPhase = 'pickup'; // 'pickup' | 'dropoff'
    this.taxiTarget = null;
    this.taxiTimer = 0;
    this.taxiFaresCompleted = 0;
    this.taxiMarker = this._buildTaxiMarker();
    this.scene.add(this.taxiMarker);

    this.inGarageServiceBay = false;
    this.statusToastTimer = 0;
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

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.8, 22),
      new THREE.MeshBasicMaterial({ color: 0xf4c41c, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.34;
    g.add(ring);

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

  toggleTaxiMode(player, missionActive) {
    if (this.taxiActive) {
      this.stopTaxiMode();
      this.hud.showSubtitle('TAXI PORTEÑO:', 'Servicio de taxi finalizado.');
      this.statusToastTimer = 3.0;
      return;
    }

    if (missionActive) {
      this.hud.showSubtitle('TAXI PORTEÑO:', 'Terminá la misión activa antes de levantar pasajeros.');
      this.statusToastTimer = 3.0;
      return;
    }

    if (!player.inVehicle || player.inVehicle.type !== 'taxi') {
      return;
    }

    this.taxiActive = true;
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
  }

  stopTaxiMode() {
    this.taxiActive = false;
    this.taxiTarget = null;
    this.taxiMarker.visible = false;
  }

  _setTaxiMarker(x, z, colorHex) {
    this.taxiMarker.position.set(x, 0, z);
    this.taxiCylMat.color.setHex(colorHex);
    this.taxiMarker.visible = true;
  }

  getTaxiWaypoint() {
    if (!this.taxiActive || !this.taxiTarget) return null;
    return {
      x: this.taxiTarget.x,
      z: this.taxiTarget.z,
      color: this.taxiPhase === 'pickup' ? '#f4c41c' : '#4dd2ff'
    };
  }

  getTaxiObjectiveInfo() {
    if (!this.taxiActive || !this.taxiTarget) return null;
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

  update(dt, player, missionActive) {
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

    // 3. Update Taxi Mode
    if (this.taxiActive) {
      if (missionActive || !player.inVehicle || player.inVehicle.type !== 'taxi') {
        this.stopTaxiMode();
        return;
      }

      this.taxiMarker.rotation.y += dt * 1.6;
      this.taxiTimer -= dt;
      if (this.taxiTimer <= 0) {
        this.audio.playMissionFail();
        this.stopTaxiMode();
        this.hud.showSubtitle('RADIO TAXI:', 'El pasajero se cansó de esperar. Viaje cancelado.');
        this.statusToastTimer = 3.6;
        return;
      }

      const dTarget = Math.hypot(player.x - this.taxiTarget.x, player.z - this.taxiTarget.z);
      if (dTarget < 6.8 && Math.abs(player.inVehicle.speed) < 8.5) {
        if (this.taxiPhase === 'pickup') {
          this.taxiPhase = 'dropoff';
          this.taxiTarget = this._randomTaxiCorner(player.x, player.z);
          this.taxiTimer = 58;
          this._setTaxiMarker(this.taxiTarget.x, this.taxiTarget.z, 0x4dd2ff);
          this.audio.playBeep(760, 0.16);
          this.hud.showSubtitle('PASAJERO:', `Buenas noches maestro, llevame hasta ${this.taxiTarget.district}.`);
          this.statusToastTimer = 4.2;
        } else {
          // Fare completed!
          const bonus = Math.round(this.taxiTimer * 45);
          const payout = 1800 + bonus;
          player.money += payout;
          this.taxiFaresCompleted++;
          this.audio.playMissionComplete();
          this.hud.showSubtitle(
            'PASAJERO:',
            `¡Gracias campeón! Acá tenés $${payout.toLocaleString('es-AR')} ARS con propina.`
          );
          this.statusToastTimer = 4.2;

          // Chain next fare right away
          this.taxiPhase = 'pickup';
          this.taxiTarget = this._randomTaxiCorner(player.x, player.z);
          this.taxiTimer = 55;
          this._setTaxiMarker(this.taxiTarget.x, this.taxiTarget.z, 0xf4c41c);
        }
      }
    }
  }
}
