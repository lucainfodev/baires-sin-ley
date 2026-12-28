import * as THREE from 'three';
import { Vehicle } from './Vehicle.js';
import { ROAD_X, ROAD_Z, WORLD_MIN, WORLD_MAX } from '../world/CityBuilder.js';

// Shared geometries & materials for Paramedics (SAME 107), Firefighters (Bomberos) & Water Spray FX
const RESPONDER_TORSO_GEO = new THREE.CylinderGeometry(0.2, 0.18, 0.62, 10);
RESPONDER_TORSO_GEO.scale(1.12, 1, 0.7);
const RESPONDER_HEAD_GEO = new THREE.SphereGeometry(0.14, 12, 10);
const RESPONDER_ARM_GEO = new THREE.CapsuleGeometry(0.06, 0.4, 5, 8);
const RESPONDER_LEG_GEO = new THREE.CapsuleGeometry(0.075, 0.54, 5, 8);
const HELMET_GEO = new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
const MEDKIT_GEO = new THREE.BoxGeometry(0.28, 0.22, 0.1);
const WATER_DROP_GEO = new THREE.SphereGeometry(0.14, 6, 6);
const STEAM_GEO = new THREE.DodecahedronGeometry(0.38, 0);

const SAME_WHITE_MAT = new THREE.MeshStandardMaterial({ color: 0xeaf0f5, roughness: 0.6 });
const SAME_GREEN_MAT = new THREE.MeshStandardMaterial({ color: 0x158f50, roughness: 0.55 });
const FIRE_SUIT_MAT = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.72 });
const FIRE_HELMET_MAT = new THREE.MeshStandardMaterial({ color: 0xf4c41c, roughness: 0.35, metalness: 0.2 });
const SKIN_MAT = new THREE.MeshStandardMaterial({ color: 0xd1a380, roughness: 0.74 });
const RED_KIT_MAT = new THREE.MeshStandardMaterial({ color: 0xcc2228, roughness: 0.45 });
const WATER_MAT = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0.55, 0.88, 1.0),
  transparent: true,
  opacity: 0.78
});

class EmergencyResponder {
  constructor(scene, x, z, role = 'paramedic') {
    this.scene = scene;
    this.x = x;
    this.y = 0.28;
    this.z = z;
    this.yaw = 0;
    this.role = role; // 'paramedic' | 'firefighter'
    this.walkCycle = Math.random() * 6;
    this.workPhase = 0;
    this.mesh = this._buildMesh();
    this.mesh.position.set(x, this.y, z);
    this.scene.add(this.mesh);
  }

  _buildMesh() {
    const g = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    g.add(this.bodyPivot);

    const isMed = this.role === 'paramedic';
    const coatMat = isMed ? SAME_WHITE_MAT : FIRE_SUIT_MAT;
    const pantsMat = isMed ? SAME_GREEN_MAT : FIRE_SUIT_MAT;

    const torso = new THREE.Mesh(RESPONDER_TORSO_GEO, coatMat);
    torso.position.y = 1.18;
    torso.castShadow = true;
    const vest = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.38, 0.28),
      isMed ? SAME_GREEN_MAT : FIRE_HELMET_MAT
    );
    vest.position.set(0, 1.22, 0);
    const head = new THREE.Mesh(RESPONDER_HEAD_GEO, SKIN_MAT);
    head.position.y = 1.66;
    this.bodyPivot.add(torso, vest, head);

    if (!isMed) {
      const helmet = new THREE.Mesh(HELMET_GEO, FIRE_HELMET_MAT);
      helmet.position.y = 1.72;
      this.bodyPivot.add(helmet);
    }

    const makeLeg = (ox) => {
      const p = new THREE.Group();
      p.position.set(ox, 0.86, 0);
      const l = new THREE.Mesh(RESPONDER_LEG_GEO, pantsMat);
      l.position.y = -0.36;
      p.add(l);
      this.bodyPivot.add(p);
      return p;
    };
    this.leftLeg = makeLeg(-0.12);
    this.rightLeg = makeLeg(0.12);

    const makeArm = (ox) => {
      const p = new THREE.Group();
      p.position.set(ox, 1.42, 0);
      const a = new THREE.Mesh(RESPONDER_ARM_GEO, coatMat);
      a.position.y = -0.25;
      p.add(a);
      this.bodyPivot.add(p);
      return p;
    };
    this.leftArm = makeArm(-0.28);
    this.rightArm = makeArm(0.28);

    if (isMed) {
      const kit = new THREE.Mesh(MEDKIT_GEO, RED_KIT_MAT);
      kit.position.set(0, -0.52, 0.05);
      this.rightArm.add(kit);
    }

    return g;
  }

  moveToward(dt, tx, tz, speed, collisions) {
    const dx = tx - this.x;
    const dz = tz - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25) return 0;

    this.yaw = Math.atan2(dx, dz);
    const step = Math.min(dist, speed * dt);
    this.x += (dx / dist) * step;
    this.z += (dz / dist) * step;
    const res = collisions.resolveCircle(this.x, this.z, 0.42);
    this.x = res.x;
    this.z = res.z;

    this.bodyPivot.position.y *= 0.8;
    this.bodyPivot.rotation.x *= 0.8;
    this.walkCycle += dt * 10;
    const sw = Math.sin(this.walkCycle) * 0.48;
    this.leftLeg.rotation.x = sw;
    this.rightLeg.rotation.x = -sw;
    this.leftArm.rotation.x = -sw * 0.7;
    this.rightArm.rotation.x = sw * 0.7;

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
    return dist;
  }

  animateWork(dt, tx, tz) {
    this.yaw = Math.atan2(tx - this.x, tz - this.z);
    this.workPhase += dt * 7.5;
    if (this.role === 'paramedic') {
      // Kneeling CPR chest compression animation!
      this.bodyPivot.position.y += (-0.42 - this.bodyPivot.position.y) * Math.min(1, dt * 8);
      this.bodyPivot.rotation.x = 0.45 + Math.sin(this.workPhase) * 0.14;
      this.leftLeg.rotation.x = -0.8;
      this.rightLeg.rotation.x = 0.6;
      this.leftArm.rotation.x = -1.25 + Math.sin(this.workPhase) * 0.22;
      this.rightArm.rotation.x = -1.25 + Math.sin(this.workPhase) * 0.22;
    } else {
      // Standing braced firefighting hose aim stance!
      this.bodyPivot.position.y *= 0.85;
      this.bodyPivot.rotation.x = -0.06;
      this.leftLeg.rotation.x = -0.22;
      this.rightLeg.rotation.x = 0.22;
      this.leftArm.rotation.x = -1.22;
      this.rightArm.rotation.x = -1.28;
    }
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
  }

  dispose() {
    this.scene.remove(this.mesh);
  }
}

/**
 * Autonomous Buenos Aires Emergency Services (v3.4):
 * - SAME 107 Ambulance + 2 Paramedics: dispatches to dead pedestrians, performs CPR animation,
 *   revives (~70%) or removes body (~30%), then boards & departs.
 * - Bomberos de la Ciudad Firetruck + 2 Firefighters: dispatches to burning cars, wrecks or Molotov fires,
 *   sprays 3D water streams + steam clouds to extinguish flames, then departs!
 * - Also powers manual water-cannon spraying when the Player steals & drives a Firetruck!
 */
export class EmergencyServices {
  constructor(scene, allVehicles, hud, audio) {
    this.scene = scene;
    this.allVehicles = allVehicles;
    this.hud = hud;
    this.audio = audio;

    this.ambulanceUnit = null; // { vehicle, state, targetNpc, crew: [], timer, stuckTimer, revTimer }
    this.fireUnit = null;      // { vehicle, state, targetVeh, targetFireZone, crew: [], timer, stuckTimer, revTimer }
    this.scanTimer = 0;

    this.waterParticles = [];
    this.steamParticles = [];
  }

  reset() {
    this._despawnUnit(this.ambulanceUnit);
    this.ambulanceUnit = null;
    this._despawnUnit(this.fireUnit);
    this.fireUnit = null;
    for (const p of this.waterParticles) this.scene.remove(p.mesh);
    this.waterParticles = [];
    for (const s of this.steamParticles) {
      this.scene.remove(s.mesh);
      s.mesh.material.dispose();
    }
    this.steamParticles = [];
  }

  _despawnUnit(unit) {
    if (!unit) return;
    for (const c of unit.crew) c.dispose();
    unit.crew = [];
    if (unit.vehicle && !unit.vehicle.driver) {
      const idx = this.allVehicles.indexOf(unit.vehicle);
      if (idx !== -1) this.allVehicles.splice(idx, 1);
      unit.vehicle.dispose();
    }
  }

  _findSpawnRoad(tx, tz) {
    let bestX = ROAD_X[6];
    let bestZ = ROAD_Z[6];
    let bestScore = Infinity;
    for (let i = 1; i < ROAD_X.length - 1; i++) {
      for (let j = 1; j < ROAD_Z.length - 1; j++) {
        const d = Math.hypot(ROAD_X[i] - tx, ROAD_Z[j] - tz);
        if (d > 62 && d < 130) {
          const sc = Math.abs(d - 88) + Math.random() * 20;
          if (sc < bestScore) {
            bestScore = sc;
            bestX = ROAD_X[i];
            bestZ = ROAD_Z[j];
          }
        }
      }
    }
    return { x: bestX, z: bestZ };
  }

  _driveUnitTo(dt, unit, tx, tz, stopDist, collisions, onCrash) {
    const v = unit.vehicle;
    const dx = tx - v.x;
    const dz = tz - v.z;
    const dist = Math.hypot(dx, dz) || 1;

    if (dist <= stopDist) {
      v.updatePhysics(dt, { throttle: v.speed > 1.5 ? -0.9 : 0, steer: 0, handbrake: true }, collisions, onCrash);
      return Math.abs(v.speed) < 1.8;
    }

    if (unit.revTimer > 0) {
      unit.revTimer -= dt;
      v.updatePhysics(dt, { throttle: -0.8, steer: 0.75, handbrake: false }, collisions, onCrash);
      return false;
    }

    if (Math.abs(v.speed) < 1.2) {
      unit.stuckTimer += dt;
      if (unit.stuckTimer > 1.35) {
        unit.stuckTimer = 0;
        unit.revTimer = 0.9;
      }
    } else {
      unit.stuckTimer = Math.max(0, unit.stuckTimer - dt);
    }

    let desiredYaw = Math.atan2(dx, dz);
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    if (collisions.raycastStatic(v.x, 1.0, v.z, fwdX, 0, fwdZ, 13)) {
      const hitL = collisions.raycastStatic(v.x, 1.0, v.z, Math.sin(v.yaw + 0.75), 0, Math.cos(v.yaw + 0.75), 14);
      desiredYaw = hitL ? v.yaw - 0.75 : v.yaw + 0.75;
    }

    let diff = desiredYaw - v.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const steer = Math.max(-1, Math.min(1, -diff * 2.2));
    let throttle = dist < stopDist + 14 ? 0.38 : 0.74;
    if (Math.abs(diff) > 0.6) throttle *= 0.45;

    v.updatePhysics(dt, { throttle, steer, handbrake: false }, collisions, onCrash);
    v.x = Math.max(WORLD_MIN + 6, Math.min(WORLD_MAX - 6, v.x));
    v.z = Math.max(WORLD_MIN + 6, Math.min(WORLD_MAX - 6, v.z));
    return false;
  }

  _spawnWaterStream(ox, oy, oz, tx, ty, tz, count = 2) {
    if (this.waterParticles.length > 64) return;
    const dx = tx - ox;
    const dy = ty - oy;
    const dz = tz - oz;
    const dist = Math.hypot(dx, dy, dz) || 1;
    const spd = Math.min(26, Math.max(12, dist * 1.9));

    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(WATER_DROP_GEO, WATER_MAT);
      m.position.set(ox, oy, oz);
      this.scene.add(m);
      this.waterParticles.push({
        mesh: m,
        vx: (dx / dist) * spd + (Math.random() - 0.5) * 1.4,
        vy: (dy / dist) * spd + 2.6 + Math.random() * 1.0,
        vz: (dz / dist) * spd + (Math.random() - 0.5) * 1.4,
        life: 0.55
      });
    }
  }

  _spawnSteam(x, z) {
    if (this.steamParticles.length > 24) return;
    const mat = new THREE.MeshBasicMaterial({
      color: 0xdce6f2,
      transparent: true,
      opacity: 0.46,
      depthWrite: false
    });
    const m = new THREE.Mesh(STEAM_GEO, mat);
    m.position.set(x + (Math.random() - 0.5) * 1.4, 0.9, z + (Math.random() - 0.5) * 1.4);
    this.scene.add(m);
    this.steamParticles.push({ mesh: m, life: 0.75, maxLife: 0.75 });
  }

  /**
   * Lets the player fire the Firetruck roof water cannon when driving a stolen Firetruck!
   */
  sprayFromPlayerFiretruck(v, dt, weapons) {
    if (!v || v.type !== 'firetruck' || v.exploded) return;
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const ox = v.x + fwdX * 1.4;
    const oz = v.z + fwdZ * 1.4;
    const tx = v.x + fwdX * 16;
    const tz = v.z + fwdZ * 16;
    this._spawnWaterStream(ox, 2.9, oz, tx, 0.8, tz, 3);

    // Extinguish any burning vehicle or Molotov fire in front of the truck!
    for (let i = 0; i < this.allVehicles.length; i++) {
      const other = this.allVehicles[i];
      if (other === v) continue;
      if (!other.isOnFire && other.postExplodeFireTimer <= 0) continue;
      if (Math.hypot(other.x - tx, other.z - tz) < 11) {
        other.extinguishFire();
        this._spawnSteam(other.x, other.z);
      }
    }
    if (weapons && weapons.fireZones) {
      for (let i = weapons.fireZones.length - 1; i >= 0; i--) {
        const fz = weapons.fireZones[i];
        if (Math.hypot(fz.x - tx, fz.z - tz) < 11) {
          fz.life = Math.min(fz.life, 0.15);
          this._spawnSteam(fz.x, fz.z);
        }
      }
    }
  }

  update(dt, player, npcManager, weapons, collisions, onCrash) {
    this._updateParticles(dt);

    // Periodically scan for fallen civilians (SAME) and active fires (Bomberos)
    this.scanTimer -= dt;
    if (this.scanTimer <= 0) {
      this.scanTimer = 1.6;
      if (!this.ambulanceUnit) this._tryDispatchAmbulance(player, npcManager);
      if (!this.fireUnit) this._tryDispatchFiretruck(player, weapons);
    }

    this._updateAmbulance(dt, player, collisions, onCrash);
    this._updateFiretruck(dt, player, collisions, onCrash);
  }

  _tryDispatchAmbulance(player, npcManager) {
    let victim = null;
    let bestD = 155;
    for (let i = 0; i < npcManager.civilians.length; i++) {
      const c = npcManager.civilians[i];
      if (c.alive || c.beingTreated || c.deathTimer < 6) continue;
      const d = Math.hypot(c.x - player.x, c.z - player.z);
      if (d < bestD) {
        bestD = d;
        victim = c;
      }
    }
    if (!victim) return;

    const sp = this._findSpawnRoad(victim.x, victim.z);
    const yaw = Math.atan2(victim.x - sp.x, victim.z - sp.z);
    const v = new Vehicle(this.scene, 'ambulance', sp.x, sp.z, yaw);
    v.sirenActive = true;
    this.allVehicles.push(v);
    victim.beingTreated = true;

    this.ambulanceUnit = {
      vehicle: v,
      state: 'enroute', // 'enroute' | 'treating' | 'boarding' | 'departing'
      targetNpc: victim,
      crew: [],
      timer: 0,
      stuckTimer: 0,
      revTimer: 0,
      departX: sp.x,
      departZ: sp.z
    };
  }

  _updateAmbulance(dt, player, collisions, onCrash) {
    const u = this.ambulanceUnit;
    if (!u) return;
    const v = u.vehicle;

    // If player stole the ambulance or blew it up, release unit cleanly!
    if (v.driver === player || v.exploded) {
      if (u.targetNpc) u.targetNpc.beingTreated = false;
      for (const c of u.crew) c.dispose();
      u.crew = [];
      this.ambulanceUnit = null;
      return;
    }

    if (u.state === 'enroute') {
      const npc = u.targetNpc;
      if (!npc || npc.alive) {
        u.state = 'departing';
        v.sirenActive = false;
        return;
      }
      const arrived = this._driveUnitTo(dt, u, npc.x, npc.z, 10.5, collisions, onCrash);
      if (arrived) {
        u.state = 'treating';
        u.timer = 3.2;
        for (const side of [-1, 1]) {
          const sx = v.x + Math.cos(v.yaw) * (v.halfW + 1.1) * side;
          const sz = v.z - Math.sin(v.yaw) * (v.halfW + 1.1) * side;
          const res = collisions.resolveCircle(sx, sz, 0.45);
          u.crew.push(new EmergencyResponder(this.scene, res.x, res.z, 'paramedic'));
        }
      }
    } else if (u.state === 'treating') {
      v.updatePhysics(dt, { throttle: 0, steer: 0, handbrake: true }, collisions, onCrash);
      const npc = u.targetNpc;
      let allClose = true;
      for (let i = 0; i < u.crew.length; i++) {
        const med = u.crew[i];
        const sideOff = i === 0 ? 0.85 : -0.85;
        const d = Math.hypot(npc.x + sideOff - med.x, npc.z - med.z);
        if (d > 0.9) {
          med.moveToward(dt, npc.x + sideOff, npc.z, 4.4, collisions);
          allClose = false;
        } else {
          med.animateWork(dt, npc.x, npc.z);
        }
      }
      if (allClose) {
        u.timer -= dt;
        if (u.timer <= 0) {
          // 70% revive pedestrian on the spot; 30% lift & evacuate into ambulance!
          if (Math.random() < 0.72) {
            npc.revive();
            if (Math.hypot(player.x - npc.x, player.z - npc.z) < 55 && this.hud) {
              this.hud.showSubtitle('SAME 107:', 'Paramédicos reanimaron a un herido en la vía pública.');
            }
          } else {
            npc.beingTreated = false;
            npc.deathTimer = 0;
            npc.mesh.visible = false;
            if (Math.hypot(player.x - npc.x, player.z - npc.z) < 55 && this.hud) {
              this.hud.showSubtitle('SAME 107:', 'Ambulancia retiró al caído hacia el Hospital Porteño.');
            }
          }
          u.state = 'boarding';
        }
      }
    } else if (u.state === 'boarding') {
      v.updatePhysics(dt, { throttle: 0, steer: 0, handbrake: true }, collisions, onCrash);
      let allBack = true;
      for (const med of u.crew) {
        const d = med.moveToward(dt, v.x, v.z, 4.2, collisions);
        if (d > 2.4) allBack = false;
      }
      if (allBack) {
        for (const c of u.crew) c.dispose();
        u.crew = [];
        v.sirenActive = false;
        u.state = 'departing';
      }
    } else if (u.state === 'departing') {
      this._driveUnitTo(dt, u, u.departX, u.departZ, 6, collisions, onCrash);
      if (Math.hypot(v.x - player.x, v.z - player.z) > 135 || Math.hypot(v.x - u.departX, v.z - u.departZ) < 12) {
        this._despawnUnit(u);
        this.ambulanceUnit = null;
      }
    }
  }

  _tryDispatchFiretruck(player, weapons) {
    let targetVeh = null;
    let targetZone = null;
    let fx = 0;
    let fz = 0;
    let bestD = 165;

    for (let i = 0; i < this.allVehicles.length; i++) {
      const v = this.allVehicles[i];
      if (!v.isOnFire && !(v.exploded && v.postExplodeFireTimer > 2.5)) continue;
      const d = Math.hypot(v.x - player.x, v.z - player.z);
      if (d < bestD) {
        bestD = d;
        targetVeh = v;
        fx = v.x;
        fz = v.z;
      }
    }

    if (!targetVeh && weapons && weapons.fireZones) {
      for (let i = 0; i < weapons.fireZones.length; i++) {
        const z = weapons.fireZones[i];
        if (z.life < 1.5) continue;
        const d = Math.hypot(z.x - player.x, z.z - player.z);
        if (d < bestD) {
          bestD = d;
          targetZone = z;
          fx = z.x;
          fz = z.z;
        }
      }
    }

    if (!targetVeh && !targetZone) return;

    const sp = this._findSpawnRoad(fx, fz);
    const yaw = Math.atan2(fx - sp.x, fz - sp.z);
    const truck = new Vehicle(this.scene, 'firetruck', sp.x, sp.z, yaw);
    truck.sirenActive = true;
    this.allVehicles.push(truck);

    this.fireUnit = {
      vehicle: truck,
      state: 'enroute',
      targetVeh,
      targetZone,
      fx,
      fz,
      crew: [],
      timer: 0,
      stuckTimer: 0,
      revTimer: 0,
      departX: sp.x,
      departZ: sp.z
    };
  }

  _updateFiretruck(dt, player, collisions, onCrash) {
    const u = this.fireUnit;
    if (!u) return;
    const v = u.vehicle;

    if (v.driver === player || v.exploded) {
      for (const c of u.crew) c.dispose();
      u.crew = [];
      this.fireUnit = null;
      return;
    }

    if (u.targetVeh) {
      u.fx = u.targetVeh.x;
      u.fz = u.targetVeh.z;
    }

    const fireStillActive =
      (u.targetVeh && (u.targetVeh.isOnFire || u.targetVeh.postExplodeFireTimer > 0.2)) ||
      (u.targetZone && u.targetZone.life > 0.2);

    if (u.state === 'enroute') {
      if (!fireStillActive) {
        u.state = 'departing';
        v.sirenActive = false;
        return;
      }
      const arrived = this._driveUnitTo(dt, u, u.fx, u.fz, 14.5, collisions, onCrash);
      if (arrived) {
        u.state = 'fighting';
        u.timer = 3.8;
        for (const side of [-1, 1]) {
          const sx = v.x + Math.cos(v.yaw) * (v.halfW + 1.3) * side;
          const sz = v.z - Math.sin(v.yaw) * (v.halfW + 1.3) * side;
          const res = collisions.resolveCircle(sx, sz, 0.45);
          u.crew.push(new EmergencyResponder(this.scene, res.x, res.z, 'firefighter'));
        }
      }
    } else if (u.state === 'fighting') {
      v.updatePhysics(dt, { throttle: 0, steer: 0, handbrake: true }, collisions, onCrash);

      // Truck roof cannon sprays water jet onto the flames!
      this._spawnWaterStream(v.x, 2.9, v.z, u.fx, 0.9, u.fz, 2);

      for (let i = 0; i < u.crew.length; i++) {
        const ff = u.crew[i];
        const ang = Math.atan2(v.x - u.fx, v.z - u.fz) + (i === 0 ? 0.35 : -0.35);
        const standX = u.fx + Math.sin(ang) * 6.5;
        const standZ = u.fz + Math.cos(ang) * 6.5;
        const d = Math.hypot(standX - ff.x, standZ - ff.z);
        if (d > 1.2) {
          ff.moveToward(dt, standX, standZ, 4.6, collisions);
        } else {
          ff.animateWork(dt, u.fx, u.fz);
          this._spawnWaterStream(ff.x, 1.25, ff.z, u.fx, 0.8, u.fz, 1);
        }
      }

      if (Math.random() < 0.35) this._spawnSteam(u.fx, u.fz);
      u.timer -= dt;
      if (u.timer <= 0 || !fireStillActive) {
        if (u.targetVeh) u.targetVeh.extinguishFire();
        if (u.targetZone) u.targetZone.life = Math.min(u.targetZone.life, 0.15);
        for (let k = 0; k < 5; k++) this._spawnSteam(u.fx, u.fz);
        if (Math.hypot(player.x - u.fx, player.z - u.fz) < 65 && this.hud) {
          this.hud.showSubtitle('BOMBEROS 100:', 'Incendio controlado y sofocado en la vía pública.');
        }
        u.state = 'boarding';
      }
    } else if (u.state === 'boarding') {
      v.updatePhysics(dt, { throttle: 0, steer: 0, handbrake: true }, collisions, onCrash);
      let allBack = true;
      for (const ff of u.crew) {
        const d = ff.moveToward(dt, v.x, v.z, 4.4, collisions);
        if (d > 2.8) allBack = false;
      }
      if (allBack) {
        for (const c of u.crew) c.dispose();
        u.crew = [];
        v.sirenActive = false;
        u.state = 'departing';
      }
    } else if (u.state === 'departing') {
      this._driveUnitTo(dt, u, u.departX, u.departZ, 6, collisions, onCrash);
      if (Math.hypot(v.x - player.x, v.z - player.z) > 145 || Math.hypot(v.x - u.departX, v.z - u.departZ) < 12) {
        this._despawnUnit(u);
        this.fireUnit = null;
      }
    }
  }

  _updateParticles(dt) {
    for (let i = this.waterParticles.length - 1; i >= 0; i--) {
      const p = this.waterParticles[i];
      p.life -= dt;
      if (p.life <= 0 || p.mesh.position.y < 0.08) {
        this.scene.remove(p.mesh);
        this.waterParticles.splice(i, 1);
      } else {
        p.vy -= 14 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
      }
    }
    for (let i = this.steamParticles.length - 1; i >= 0; i--) {
      const s = this.steamParticles[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mesh.material.dispose();
        this.steamParticles.splice(i, 1);
      } else {
        s.mesh.position.y += dt * 2.8;
        s.mesh.scale.addScalar(dt * 1.4);
        s.mesh.material.opacity = (s.life / s.maxLife) * 0.45;
      }
    }
  }
}
