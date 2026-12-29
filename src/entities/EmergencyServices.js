import * as THREE from 'three';
import { Vehicle } from './Vehicle.js';
import { ROAD_X, ROAD_Z, WORLD_MIN, WORLD_MAX } from '../world/CityBuilder.js';
import { computeStreetWaypoint, computeSmartDriveControls } from './RoadNavigator.js';
import { HUMAN_GEO, HUMAN_FACES } from './CharacterMeshLib.js';

// Shared accessories for Paramedics (SAME 107), Firefighters (Bomberos) & Water Spray FX
const HELMET_GEO = new THREE.SphereGeometry(0.16, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
const MEDKIT_GEO = new THREE.BoxGeometry(0.26, 0.2, 0.09);
const WATER_DROP_GEO = new THREE.SphereGeometry(0.14, 6, 6);
const STEAM_GEO = new THREE.DodecahedronGeometry(0.38, 0);

const SAME_WHITE_MAT = new THREE.MeshStandardMaterial({ color: 0xeaf0f5, roughness: 0.6 });
const SAME_GREEN_MAT = new THREE.MeshStandardMaterial({ color: 0x158f50, roughness: 0.55 });
const FIRE_SUIT_MAT = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.72 });
const FIRE_HELMET_MAT = new THREE.MeshStandardMaterial({ color: 0xf4c41c, roughness: 0.35, metalness: 0.2 });
const SKIN_MAT = new THREE.MeshStandardMaterial({ color: 0xd5a682, roughness: 0.7 });
const BOOT_MAT = new THREE.MeshStandardMaterial({ color: 0x13151a, roughness: 0.78 });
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

    this.upperBody = new THREE.Group();
    this.upperBody.position.y = 0.84;
    this.bodyPivot.add(this.upperBody);

    const torso = new THREE.Mesh(HUMAN_GEO.maleTorso, coatMat);
    torso.castShadow = true;
    const vest = new THREE.Mesh(HUMAN_GEO.tacticalVest, isMed ? SAME_GREEN_MAT : FIRE_HELMET_MAT);
    const belt = new THREE.Mesh(HUMAN_GEO.belt, FIRE_SUIT_MAT);
    belt.position.y = 0.14;
    this.upperBody.add(torso, vest, belt);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.67, 0);
    this.upperBody.add(headGroup);

    const neck = new THREE.Mesh(HUMAN_GEO.neck, SKIN_MAT);
    neck.position.y = 0.05;
    const head = new THREE.Mesh(HUMAN_GEO.head, isMed ? HUMAN_FACES.maleYoung[0] : HUMAN_FACES.maleStubble[0]);
    head.position.y = 0.21;
    head.castShadow = true;
    const nose = new THREE.Mesh(HUMAN_GEO.nose, SKIN_MAT);
    nose.position.set(0, 0.2, 0.135);
    const earL = new THREE.Mesh(HUMAN_GEO.ear, SKIN_MAT);
    earL.position.set(-0.12, 0.21, -0.01);
    const earR = new THREE.Mesh(HUMAN_GEO.ear, SKIN_MAT);
    earR.position.set(0.12, 0.21, -0.01);
    headGroup.add(neck, head, nose, earL, earR);

    if (!isMed) {
      const helmet = new THREE.Mesh(HELMET_GEO, FIRE_HELMET_MAT);
      helmet.position.y = 0.24;
      headGroup.add(helmet);
    } else {
      const hair = new THREE.Mesh(HUMAN_GEO.hairShort, FIRE_SUIT_MAT);
      hair.position.set(0, 0.225, -0.01);
      headGroup.add(hair);
    }

    const makeLeg = (ox) => {
      const p = new THREE.Group();
      p.position.set(ox, 0.86, 0);
      const thigh = new THREE.Mesh(HUMAN_GEO.thigh, pantsMat);
      const knee = new THREE.Group();
      knee.position.y = -0.41;
      const calf = new THREE.Mesh(HUMAN_GEO.calf, pantsMat);
      const shoe = new THREE.Mesh(HUMAN_GEO.shoe, BOOT_MAT);
      shoe.position.set(0, -0.405, 0.055);
      knee.add(calf, shoe);
      p.add(thigh, knee);
      this.bodyPivot.add(p);
      return { hip: p, knee };
    };
    const lLeg = makeLeg(-0.105);
    const rLeg = makeLeg(0.105);
    this.leftLeg = lLeg.hip;
    this.leftKnee = lLeg.knee;
    this.rightLeg = rLeg.hip;
    this.rightKnee = rLeg.knee;

    const makeArm = (ox) => {
      const p = new THREE.Group();
      p.position.set(ox, 0.55, 0);
      const upper = new THREE.Mesh(HUMAN_GEO.upperArm, coatMat);
      const elbow = new THREE.Group();
      elbow.position.y = -0.27;
      const lower = new THREE.Mesh(HUMAN_GEO.forearm, coatMat);
      const hand = new THREE.Mesh(HUMAN_GEO.hand, SKIN_MAT);
      hand.position.y = -0.27;
      elbow.add(lower, hand);
      p.add(upper, elbow);
      this.upperBody.add(p);
      return { sh: p, elbow };
    };
    const lArm = makeArm(-0.218);
    const rArm = makeArm(0.218);
    this.leftArm = lArm.sh;
    this.leftForearm = lArm.elbow;
    this.rightArm = rArm.sh;
    this.rightForearm = rArm.elbow;

    if (isMed) {
      const kit = new THREE.Mesh(MEDKIT_GEO, RED_KIT_MAT);
      kit.position.set(0, -0.34, 0.05);
      this.rightForearm.add(kit);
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

    this.bodyPivot.position.y *= 0.82;
    this.bodyPivot.rotation.x *= 0.82;
    this.walkCycle += dt * 11.2;
    const s = Math.sin(this.walkCycle);
    const c = Math.cos(this.walkCycle);
    this.leftLeg.rotation.x = s * 0.58;
    this.rightLeg.rotation.x = -s * 0.58;
    this.leftKnee.rotation.x = Math.max(0.08, (-s * 0.58 + Math.max(0, c) * 0.28) * 1.18);
    this.rightKnee.rotation.x = Math.max(0.08, (s * 0.58 + Math.max(0, -c) * 0.28) * 1.18);
    this.bodyPivot.rotation.z = s * 0.045;
    this.upperBody.position.y = 0.84 + Math.abs(c) * 0.04;
    this.upperBody.rotation.x = 0.16;
    this.upperBody.rotation.y = -s * 0.22;
    this.leftArm.rotation.x = -s * 0.78;
    this.leftForearm.rotation.x = -0.45 - Math.max(0, s * 0.35);
    this.rightArm.rotation.x = this.role === 'paramedic' ? s * 0.28 : s * 0.78;
    this.rightForearm.rotation.x = this.role === 'paramedic' ? -0.25 : -0.45 - Math.max(0, -s * 0.35);

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
    return dist;
  }

  animateWork(dt, tx, tz) {
    this.yaw = Math.atan2(tx - this.x, tz - this.z);
    this.workPhase += dt * 8.2;
    this.bodyPivot.rotation.z *= 0.82;
    if (this.role === 'paramedic') {
      // Authentic Kneeling CPR Chest Compressions (bent knees + locked arms pumping victim chest!)
      const pump = Math.sin(this.workPhase);
      this.bodyPivot.position.y += (-0.36 - this.bodyPivot.position.y) * Math.min(1, dt * 8);
      this.upperBody.position.y = 0.84;
      this.upperBody.rotation.x = 0.52 + pump * 0.16;
      this.upperBody.rotation.y *= 0.85;
      this.leftLeg.rotation.x = -0.9;
      this.leftKnee.rotation.x = 1.48;
      this.rightLeg.rotation.x = 0.52;
      this.rightKnee.rotation.x = 1.25;
      this.leftArm.rotation.x = -1.35 + pump * 0.18;
      this.rightArm.rotation.x = -1.35 + pump * 0.18;
      this.leftForearm.rotation.x = -0.08;
      this.rightForearm.rotation.x = -0.08;
    } else {
      // Dynamic Braced Firefighter Hose Aim with Water-Pressure Recoil Sway!
      const sweep = Math.sin(this.workPhase * 0.38) * 0.24;
      const vib = Math.sin(this.workPhase * 2.4) * 0.04;
      this.bodyPivot.position.y *= 0.85;
      this.upperBody.position.y = 0.84;
      this.upperBody.rotation.x = -0.1 + vib;
      this.upperBody.rotation.y = sweep;
      this.leftLeg.rotation.x = -0.26;
      this.leftKnee.rotation.x = 0.32;
      this.rightLeg.rotation.x = 0.28;
      this.rightKnee.rotation.x = 0.18;
      this.leftArm.rotation.x = -1.24 + vib;
      this.rightArm.rotation.x = -1.3 - vib;
      this.leftForearm.rotation.x = -0.35;
      this.rightForearm.rotation.x = -0.25;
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

    this.ambulanceUnit = null; // { vehicle, state, stateTimer, targetNpc, crew: [], timer, stuckTimer, revTimer }
    this.fireUnit = null;      // { vehicle, state, stateTimer, targetVeh, targetFireZone, crew: [], timer, stuckTimer, revTimer }
    this.scanTimer = 0;

    // Fixed reusable particle pools (zero runtime GPU allocations!)
    this.waterPool = [];
    for (let i = 0; i < 64; i++) {
      const m = new THREE.Mesh(WATER_DROP_GEO, WATER_MAT);
      m.visible = false;
      this.scene.add(m);
      this.waterPool.push({ mesh: m, active: false, vx: 0, vy: 0, vz: 0, life: 0 });
    }
    this.steamPool = [];
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xdce6f2,
        transparent: true,
        opacity: 0.46,
        depthWrite: false
      });
      const m = new THREE.Mesh(STEAM_GEO, mat);
      m.visible = false;
      this.scene.add(m);
      this.steamPool.push({ mesh: m, active: false, life: 0, maxLife: 0.75 });
    }
  }

  reset() {
    if (this.ambulanceUnit?.targetNpc) {
      this.ambulanceUnit.targetNpc.beingTreated = false;
    }
    this._despawnUnit(this.ambulanceUnit);
    this.ambulanceUnit = null;
    this._despawnUnit(this.fireUnit);
    this.fireUnit = null;
    for (let i = this.allVehicles.length - 1; i >= 0; i--) {
      const v = this.allVehicles[i];
      if ((v.type === 'ambulance' || v.type === 'firetruck') && !v.driver) {
        this.allVehicles.splice(i, 1);
        v.dispose();
      }
    }
    for (let i = 0; i < this.waterPool.length; i++) {
      this.waterPool[i].active = false;
      this.waterPool[i].mesh.visible = false;
    }
    for (let i = 0; i < this.steamPool.length; i++) {
      this.steamPool[i].active = false;
      this.steamPool[i].mesh.visible = false;
    }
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

    // Drive along real streets, allowing urgent sidewalk pull-up ONLY in final 30m with clear LOS!
    const wp = computeStreetWaypoint(v, tx, tz, collisions, true);
    const desiredSpd = dist < stopDist + 16 ? 8.5 : v.spec.maxSpeed * 0.78;
    const controls = computeSmartDriveControls(
      dt,
      v,
      unit,
      wp.x,
      wp.z,
      desiredSpd,
      collisions,
      { allowReverseUnstick: true }
    );

    v.updatePhysics(dt, controls, collisions, onCrash);
    v.x = Math.max(WORLD_MIN + 6, Math.min(WORLD_MAX - 6, v.x));
    v.z = Math.max(WORLD_MIN + 6, Math.min(WORLD_MAX - 6, v.z));
    return false;
  }

  _spawnWaterStream(ox, oy, oz, tx, ty, tz, count = 2) {
    const dx = tx - ox;
    const dy = ty - oy;
    const dz = tz - oz;
    const dist = Math.hypot(dx, dy, dz) || 1;
    const spd = Math.min(26, Math.max(12, dist * 1.9));

    let spawned = 0;
    for (let i = 0; i < this.waterPool.length && spawned < count; i++) {
      const slot = this.waterPool[i];
      if (slot.active) continue;
      slot.active = true;
      slot.mesh.position.set(ox, oy, oz);
      slot.mesh.visible = true;
      slot.vx = (dx / dist) * spd + (Math.random() - 0.5) * 1.4;
      slot.vy = (dy / dist) * spd + 2.6 + Math.random() * 1.0;
      slot.vz = (dz / dist) * spd + (Math.random() - 0.5) * 1.4;
      slot.life = 0.55;
      spawned++;
    }
  }

  _spawnSteam(x, z) {
    for (let i = 0; i < this.steamPool.length; i++) {
      const slot = this.steamPool[i];
      if (slot.active) continue;
      slot.active = true;
      slot.life = 0.75;
      slot.maxLife = 0.75;
      slot.mesh.position.set(x + (Math.random() - 0.5) * 1.4, 0.9, z + (Math.random() - 0.5) * 1.4);
      slot.mesh.scale.set(1, 1, 1);
      slot.mesh.material.opacity = 0.46;
      slot.mesh.visible = true;
      return;
    }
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

    this._updateAmbulance(dt, player, npcManager, collisions, onCrash);
    this._updateFiretruck(dt, player, collisions, onCrash);

    // Reap abandoned/exploded emergency vehicles so allVehicles & VRAM never leak!
    for (let i = this.allVehicles.length - 1; i >= 0; i--) {
      const v = this.allVehicles[i];
      if (!v.exploded) continue;
      if (v.type !== 'ambulance' && v.type !== 'firetruck') continue;
      if (v === player.inVehicle || v.driver === player) continue;
      if (this.ambulanceUnit?.vehicle === v || this.fireUnit?.vehicle === v) continue;
      const distSq = (v.x - player.x) * (v.x - player.x) + (v.z - player.z) * (v.z - player.z);
      if ((v.wreckAge > 18 && distSq > 45 * 45) || v.wreckAge > 40) {
        this.allVehicles.splice(i, 1);
        v.dispose();
      }
    }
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
      stateTimer: 0,
      targetNpc: victim,
      crew: [],
      timer: 0,
      stuckTimer: 0,
      revTimer: 0,
      departX: sp.x,
      departZ: sp.z
    };
  }

  _updateAmbulance(dt, player, npcManager, collisions, onCrash) {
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

    u.stateTimer += dt;
    const npc = u.targetNpc;
    const npcValid = !!(npc && (!npcManager || npcManager.civilians.includes(npc)));

    if (u.state === 'enroute') {
      if (!npcValid || npc.alive || u.stateTimer > 35) {
        if (npc) npc.beingTreated = false;
        u.state = 'departing';
        u.stateTimer = 0;
        v.sirenActive = false;
        return;
      }
      const arrived = this._driveUnitTo(dt, u, npc.x, npc.z, 10.5, collisions, onCrash);
      if (arrived) {
        u.state = 'treating';
        u.stateTimer = 0;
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
      if (!npcValid || npc.alive) {
        if (npc) npc.beingTreated = false;
        u.state = 'boarding';
        u.stateTimer = 0;
        return;
      }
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
      }
      if ((allClose && u.timer <= 0) || u.stateTimer > 16) {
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
        u.stateTimer = 0;
      }
    } else if (u.state === 'boarding') {
      v.updatePhysics(dt, { throttle: 0, steer: 0, handbrake: true }, collisions, onCrash);
      let allBack = true;
      for (const med of u.crew) {
        const d = med.moveToward(dt, v.x, v.z, 4.2, collisions);
        if (d > 2.4) allBack = false;
      }
      if (allBack || u.stateTimer > 12) {
        for (const c of u.crew) c.dispose();
        u.crew = [];
        v.sirenActive = false;
        u.state = 'departing';
        u.stateTimer = 0;
      }
    } else if (u.state === 'departing') {
      this._driveUnitTo(dt, u, u.departX, u.departZ, 6, collisions, onCrash);
      if (
        u.stateTimer > 22 ||
        Math.hypot(v.x - player.x, v.z - player.z) > 135 ||
        Math.hypot(v.x - u.departX, v.z - u.departZ) < 12
      ) {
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
      stateTimer: 0,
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

    u.stateTimer += dt;

    const targetVehAlive = !!(u.targetVeh && this.allVehicles.includes(u.targetVeh));
    if (targetVehAlive) {
      u.fx = u.targetVeh.x;
      u.fz = u.targetVeh.z;
    }

    const fireStillActive =
      (targetVehAlive && (u.targetVeh.isOnFire || u.targetVeh.postExplodeFireTimer > 0.2)) ||
      (u.targetZone && u.targetZone.life > 0.2);

    if (u.state === 'enroute') {
      if (!fireStillActive || u.stateTimer > 35) {
        u.state = 'departing';
        u.stateTimer = 0;
        v.sirenActive = false;
        return;
      }
      const arrived = this._driveUnitTo(dt, u, u.fx, u.fz, 14.5, collisions, onCrash);
      if (arrived) {
        u.state = 'fighting';
        u.stateTimer = 0;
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
      if (u.timer <= 0 || !fireStillActive || u.stateTimer > 16) {
        if (targetVehAlive) u.targetVeh.extinguishFire();
        if (u.targetZone) u.targetZone.life = Math.min(u.targetZone.life, 0.15);
        for (let k = 0; k < 5; k++) this._spawnSteam(u.fx, u.fz);
        if (Math.hypot(player.x - u.fx, player.z - u.fz) < 65 && this.hud) {
          this.hud.showSubtitle('BOMBEROS 100:', 'Incendio controlado y sofocado en la vía pública.');
        }
        u.state = 'boarding';
        u.stateTimer = 0;
      }
    } else if (u.state === 'boarding') {
      v.updatePhysics(dt, { throttle: 0, steer: 0, handbrake: true }, collisions, onCrash);
      let allBack = true;
      for (const ff of u.crew) {
        const d = ff.moveToward(dt, v.x, v.z, 4.4, collisions);
        if (d > 2.8) allBack = false;
      }
      if (allBack || u.stateTimer > 12) {
        for (const c of u.crew) c.dispose();
        u.crew = [];
        v.sirenActive = false;
        u.state = 'departing';
        u.stateTimer = 0;
      }
    } else if (u.state === 'departing') {
      this._driveUnitTo(dt, u, u.departX, u.departZ, 6, collisions, onCrash);
      if (
        u.stateTimer > 22 ||
        Math.hypot(v.x - player.x, v.z - player.z) > 145 ||
        Math.hypot(v.x - u.departX, v.z - u.departZ) < 12
      ) {
        this._despawnUnit(u);
        this.fireUnit = null;
      }
    }
  }

  _updateParticles(dt) {
    for (let i = 0; i < this.waterPool.length; i++) {
      const p = this.waterPool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0 || p.mesh.position.y < 0.08) {
        p.active = false;
        p.mesh.visible = false;
      } else {
        p.vy -= 14 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
      }
    }
    for (let i = 0; i < this.steamPool.length; i++) {
      const s = this.steamPool[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
      } else {
        s.mesh.position.y += dt * 2.8;
        s.mesh.scale.addScalar(dt * 1.4);
        s.mesh.material.opacity = (s.life / s.maxLife) * 0.45;
      }
    }
  }
}
