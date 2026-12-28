import * as THREE from 'three';
import { Vehicle } from './Vehicle.js';
import { ROAD_X, ROAD_Z, WORLD_MIN, WORLD_MAX } from '../world/CityBuilder.js';
import { computeStreetWaypoint, computeSmartDriveControls } from './RoadNavigator.js';
import { HUMAN_GEO, HUMAN_FACES } from './CharacterMeshLib.js';

/**
 * Distinct pursuit roles with erratic human-like driving & real escape counterplay!
 */
const POLICE_ROLES = [
  { name: 'interceptor', speedMult: 1.0, accelMult: 0.96, leadTime: 0.72, latOffset: 0, standOff: 7.0, wobbleAmp: 0.17 },
  { name: 'flanker_r', speedMult: 0.94, accelMult: 0.9, leadTime: 1.05, latOffset: 7.2, standOff: 12.0, wobbleAmp: 0.22 },
  { name: 'flanker_l', speedMult: 0.9, accelMult: 0.86, leadTime: 1.25, latOffset: -7.2, standOff: 15.0, wobbleAmp: 0.24 },
  { name: 'blocker', speedMult: 0.84, accelMult: 0.82, leadTime: 1.55, latOffset: 3.5, standOff: 18.0, wobbleAmp: 0.2 }
];

// Shared FPF (Fuerza Policial Federal) Officer Accessories (sculpted human anatomy comes from HUMAN_GEO!)
const COP_CAP_TOP_GEO = new THREE.CylinderGeometry(0.155, 0.132, 0.085, 14);
const COP_CAP_BRIM_GEO = new THREE.BoxGeometry(0.2, 0.022, 0.14);
const COP_GUN_GEO = new THREE.BoxGeometry(0.052, 0.082, 0.29);
const COP_BADGE_GEO = new THREE.BoxGeometry(0.065, 0.065, 0.025);
const COP_MARKER_GEO = new THREE.OctahedronGeometry(0.22, 0);

const COP_NAVY_MAT = new THREE.MeshStandardMaterial({ color: 0x16294a, roughness: 0.58, metalness: 0.14 });
const COP_VEST_MAT = new THREE.MeshStandardMaterial({ color: 0x111824, roughness: 0.74 });
const COP_SKIN_MAT = new THREE.MeshStandardMaterial({ color: 0xd5a682, roughness: 0.7 });
const COP_GOLD_MAT = new THREE.MeshStandardMaterial({ color: 0xf0c248, metalness: 0.85, roughness: 0.25 });
const COP_GUN_MAT = new THREE.MeshStandardMaterial({ color: 0x1d2128, metalness: 0.8, roughness: 0.3 });
const COP_BOOT_MAT = new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.75 });
const COP_MARKER_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.25, 3.0) });
const COP_SHADOW_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false });

/**
 * Uniformed Fuerza Policial Federal (FPF) Officer (On Foot):
 * Exits patrol cars near the player, sprints in pursuit, fires 9mm on 2+ stars,
 * tackles the player to the asphalt on close contact, and kneels to handcuff them!
 */
export class PoliceOfficer {
  constructor(scene, x, z, spawnDelay = 0) {
    this.scene = scene;
    this.x = x;
    this.y = 0.28;
    this.z = z;
    this.yaw = 0;
    this.radius = 0.48;

    this.isPoliceOfficer = true;
    this.alive = true;
    this.hp = 85;
    this.deathTimer = 0;
    this.walkCycle = Math.random() * 6;
    this.fireCooldown = 0.9 + Math.random() * 0.7 + spawnDelay;
    this.tackleCooldown = 0.65;
    this.cuffPhase = 0;

    this.mesh = this._buildMesh();
    this.mesh.position.set(this.x, this.y, this.z);
    this.scene.add(this.mesh);
  }

  _buildMesh() {
    const g = new THREE.Group();
    const shadow = new THREE.Mesh(HUMAN_GEO.shadow, COP_SHADOW_MAT);
    shadow.position.y = 0.03;
    g.add(shadow);

    this.bodyPivot = new THREE.Group();
    g.add(this.bodyPivot);

    this.upperBody = new THREE.Group();
    this.upperBody.position.y = 0.84;
    this.bodyPivot.add(this.upperBody);

    const torso = new THREE.Mesh(HUMAN_GEO.maleTorso, COP_NAVY_MAT);
    torso.castShadow = true;
    const vest = new THREE.Mesh(HUMAN_GEO.tacticalVest, COP_VEST_MAT);
    const belt = new THREE.Mesh(HUMAN_GEO.belt, COP_VEST_MAT);
    belt.position.y = 0.14;
    const badge = new THREE.Mesh(COP_BADGE_GEO, COP_GOLD_MAT);
    badge.position.set(0.11, 0.46, 0.16);
    this.upperBody.add(torso, vest, belt, badge);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.67, 0);
    this.upperBody.add(headGroup);

    const neck = new THREE.Mesh(HUMAN_GEO.neck, COP_SKIN_MAT);
    neck.position.y = 0.05;
    const faceMat = Math.random() > 0.5 ? HUMAN_FACES.maleMustache[0] : HUMAN_FACES.maleStubble[0];
    const head = new THREE.Mesh(HUMAN_GEO.head, faceMat);
    head.position.y = 0.21;
    head.castShadow = true;
    const nose = new THREE.Mesh(HUMAN_GEO.nose, COP_SKIN_MAT);
    nose.position.set(0, 0.2, 0.135);
    const earL = new THREE.Mesh(HUMAN_GEO.ear, COP_SKIN_MAT);
    earL.position.set(-0.12, 0.21, -0.01);
    const earR = new THREE.Mesh(HUMAN_GEO.ear, COP_SKIN_MAT);
    earR.position.set(0.12, 0.21, -0.01);
    const capTop = new THREE.Mesh(COP_CAP_TOP_GEO, COP_NAVY_MAT);
    capTop.position.set(0, 0.34, 0);
    const capBrim = new THREE.Mesh(COP_CAP_BRIM_GEO, COP_VEST_MAT);
    capBrim.position.set(0, 0.3, 0.125);
    const capBadge = new THREE.Mesh(COP_BADGE_GEO, COP_GOLD_MAT);
    capBadge.scale.setScalar(0.62);
    capBadge.position.set(0, 0.35, 0.135);
    headGroup.add(neck, head, nose, earL, earR, capTop, capBrim, capBadge);

    const makeLeg = (ox) => {
      const p = new THREE.Group();
      p.position.set(ox, 0.86, 0);
      const thigh = new THREE.Mesh(HUMAN_GEO.thigh, COP_NAVY_MAT);
      thigh.castShadow = true;
      const knee = new THREE.Group();
      knee.position.y = -0.41;
      const calf = new THREE.Mesh(HUMAN_GEO.calf, COP_NAVY_MAT);
      const shoe = new THREE.Mesh(HUMAN_GEO.shoe, COP_BOOT_MAT);
      shoe.position.set(0, -0.405, 0.055);
      const sole = new THREE.Mesh(HUMAN_GEO.sole, COP_VEST_MAT);
      sole.position.set(0, -0.432, 0.055);
      knee.add(calf, shoe, sole);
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
      const upper = new THREE.Mesh(HUMAN_GEO.upperArm, COP_NAVY_MAT);
      const elbow = new THREE.Group();
      elbow.position.y = -0.27;
      const lower = new THREE.Mesh(HUMAN_GEO.forearm, COP_NAVY_MAT);
      const hand = new THREE.Mesh(HUMAN_GEO.hand, COP_SKIN_MAT);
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

    this.gun = new THREE.Mesh(COP_GUN_GEO, COP_GUN_MAT);
    this.gun.position.set(0, -0.27, 0.13);
    this.rightForearm.add(this.gun);

    this.marker = new THREE.Mesh(COP_MARKER_GEO, COP_MARKER_MAT);
    this.marker.position.y = 2.36;
    g.add(this.marker);

    return g;
  }

  takeDamage(amount) {
    if (!this.alive) return false;
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.deathTimer = 10;
      this.mesh.rotation.x = Math.PI / 2;
      this.mesh.position.y = 0.42;
      this.marker.visible = false;
      return true;
    }
    return false;
  }

  /**
   * Animated kneeling handcuff pose right next to the downed player!
   */
  updateArrestCuffPose(dt, player) {
    const targetX = player.x + Math.cos(player.yaw) * 0.72;
    const targetZ = player.z - Math.sin(player.yaw) * 0.72;
    this.x += (targetX - this.x) * Math.min(1, dt * 6);
    this.z += (targetZ - this.z) * Math.min(1, dt * 6);
    this.yaw = Math.atan2(player.x - this.x, player.z - this.z);

    this.cuffPhase += dt * 7.5;
    this.bodyPivot.position.y += (-0.42 - this.bodyPivot.position.y) * Math.min(1, dt * 9);
    this.bodyPivot.rotation.x += (0.38 - this.bodyPivot.rotation.x) * Math.min(1, dt * 9);
    this.leftLeg.rotation.x = -0.85;
    this.rightLeg.rotation.x = 0.65;
    const cuffSwing = Math.sin(this.cuffPhase) * 0.22;
    this.leftArm.rotation.x = -1.15 + cuffSwing;
    this.rightArm.rotation.x = -1.15 - cuffSwing;
    this.gun.visible = false;
    this.marker.visible = false;

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
  }

  update(dt, player, wantedStars, collisions, vehicles, onOfficerShoot) {
    if (!this.alive) {
      this.deathTimer -= dt;
      return { distToPlayer: Infinity, hasLOS: false, tackledPlayer: false };
    }

    this.marker.rotation.y += dt * 3.5;
    this.tackleCooldown = Math.max(0, this.tackleCooldown - dt);

    // Can be run over by fast vehicles
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.exploded) continue;
      const spd = Math.hypot(v.vx, v.vz);
      if (spd < 6.0) continue;
      const dx = this.x - v.x;
      const dz = this.z - v.z;
      const hitR = v.halfW + 0.72;
      if (dx * dx + dz * dz < hitR * hitR) {
        this.takeDamage(200);
        return { distToPlayer: Infinity, hasLOS: false, tackledPlayer: false };
      }
    }

    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz) || 1;
    this.yaw = Math.atan2(dx, dz);

    const hasLOS =
      dist < 62 &&
      !collisions.raycastStatic(this.x, 1.45, this.z, dx / dist, 0, dz / dist, Math.max(0.5, dist - 0.8));

    const playerSpd = player.inVehicle
      ? Math.hypot(player.inVehicle.vx, player.inVehicle.vz)
      : Math.hypot(player.vx, player.vz);

    let tackledPlayer = false;

    // Sprint in pursuit! Slightly slower than player sprint so player can outrun/dodge!
    if (dist > 1.75) {
      const chaseSpeed = dist > 10 ? 5.95 : 5.35;
      this.x += (dx / dist) * chaseSpeed * dt;
      this.z += (dz / dist) * chaseSpeed * dt;
      const res = collisions.resolveCircle(this.x, this.z, this.radius);
      this.x = res.x;
      this.z = res.z;

      this.walkCycle += dt * 11.0;
      const swing = Math.sin(this.walkCycle) * 0.58;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftKnee.rotation.x = Math.max(0.08, -swing * 1.15);
      this.rightKnee.rotation.x = Math.max(0.08, swing * 1.15);
      this.leftArm.rotation.x = -swing * 0.72;
      this.leftForearm.rotation.x = -0.35;
    } else {
      this.leftLeg.rotation.x *= 0.82;
      this.rightLeg.rotation.x *= 0.82;
      this.leftKnee.rotation.x *= 0.82;
      this.rightKnee.rotation.x *= 0.82;
    }

    // Physical Tackle / Arrest Trigger when officer reaches player on foot (or trapped slow car)
    const reachDist = player.inVehicle ? 3.5 : player.knockdownTimer > 0 ? 3.1 : 2.25;
    if (
      dist < reachDist &&
      playerSpd < 4.2 &&
      player.dodgeTimer <= 0 &&
      this.tackleCooldown <= 0
    ) {
      tackledPlayer = true;
    }

    // Aim weapon & fire on 2+ stars
    this.fireCooldown -= dt;
    if (wantedStars >= 2 && dist > 4.2 && dist < 38 && hasLOS && player.alive) {
      this.rightArm.rotation.x = -1.42;
      if (this.fireCooldown <= 0) {
        this.fireCooldown = Math.max(0.75, 1.55 - wantedStars * 0.14) + Math.random() * 0.5;
        if (onOfficerShoot) onOfficerShoot(this, player);
      }
    } else if (dist < 4.5) {
      // Lunging/grabbing stance
      this.rightArm.rotation.x = -1.3;
      this.leftArm.rotation.x = -1.1;
    } else {
      this.rightArm.rotation.x = -0.85;
    }

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;

    return { distToPlayer: dist, hasLOS, tackledPlayer };
  }

  dispose() {
    this.scene.remove(this.mesh);
  }
}

/**
 * Upgraded Police AI (BAIRES: SIN LEY v3.0):
 * - Erratic human-like pursuit driving (sway, corner oversteer, imperfect lines)
 * - True Line-of-Sight Evasion: break sightlines / distance to make stars flash & lose the cops!
 * - Physical Tackle + Kneeling Handcuff Arrest Animation when tackled to the ground OR downed by police!
 */
export class PoliceAI {
  constructor(scene, allVehicles) {
    this.scene = scene;
    this.allVehicles = allVehicles;
    this.units = [];
    this.officers = [];

    this.wantedStars = 0;
    this.minMissionStars = 0;
    this.isEvading = false;
    this.evasionTimer = 0;
    this.evasionDuration = 18;
    this.justEscapedPolice = false;

    this.lastKnownX = 0;
    this.lastKnownZ = 0;
    this.lastPoliceDamageTime = 0;

    // Active animated arrest sequence ({ officer, timer, duration, reason })
    this.arrestSequence = null;
    this.bustedProgress = 0;
  }

  setMissionMinStars(stars) {
    this.minMissionStars = stars;
    if (this.wantedStars < stars) {
      this.wantedStars = stars;
    }
    this.isEvading = false;
    this.evasionDuration = 14 + this.wantedStars * 3.5;
    this.evasionTimer = this.evasionDuration;
  }

  releaseMissionMinStars() {
    this.minMissionStars = 0;
  }

  addCrime(starBump = 1) {
    this.wantedStars = Math.min(5, Math.max(this.wantedStars, 0) + starBump);
    this.isEvading = false;
    this.evasionDuration = 13 + this.wantedStars * 3.4;
    this.evasionTimer = this.evasionDuration;
  }

  notifyPoliceDamagedPlayer() {
    this.lastPoliceDamageTime = performance.now();
  }

  clearWanted() {
    this.wantedStars = 0;
    this.minMissionStars = 0;
    this.isEvading = false;
    this.evasionTimer = 0;
    this.bustedProgress = 0;
    this.arrestSequence = null;
    for (const u of this.units) {
      u.vehicle.sirenActive = false;
      u.deployedOfficers = false;
    }
    this._clearOfficers();
  }

  _clearOfficers() {
    for (const o of this.officers) o.dispose();
    this.officers = [];
  }

  reset() {
    this.clearWanted();
    for (const u of this.units) {
      const idx = this.allVehicles.indexOf(u.vehicle);
      if (idx !== -1) this.allVehicles.splice(idx, 1);
      u.vehicle.dispose();
    }
    this.units = [];
  }

  getLivingOfficers() {
    const out = [];
    for (let i = 0; i < this.officers.length; i++) {
      if (this.officers[i].alive) out.push(this.officers[i]);
    }
    return out;
  }

  isAnyPoliceNear(x, z, radius = 32) {
    const rSq = radius * radius;
    for (let i = 0; i < this.units.length; i++) {
      const v = this.units[i].vehicle;
      if (v.exploded) continue;
      if ((v.x - x) * (v.x - x) + (v.z - z) * (v.z - z) < rSq) return true;
    }
    for (let i = 0; i < this.officers.length; i++) {
      const o = this.officers[i];
      if (!o.alive) continue;
      if ((o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < rSq) return true;
    }
    return false;
  }

  _desiredUnitCount() {
    if (this.wantedStars <= 0) return 0;
    if (this.wantedStars === 1) return 1;
    if (this.wantedStars === 2) return 2;
    if (this.wantedStars === 3) return 3;
    return 4;
  }

  _pickNextRoleIdx() {
    const used = new Set(this.units.map((u) => u.roleIdx));
    for (let i = 0; i < POLICE_ROLES.length; i++) {
      if (!used.has(i)) return i;
    }
    return this.units.length % POLICE_ROLES.length;
  }

  _spawnPatrolNear(playerX, playerZ) {
    const roleIdx = this._pickNextRoleIdx();
    const role = POLICE_ROLES[roleIdx];

    let bestX = ROAD_X[6];
    let bestZ = ROAD_Z[6];
    let bestScore = Infinity;

    for (let i = 1; i < ROAD_X.length - 1; i++) {
      for (let j = 1; j < ROAD_Z.length - 1; j++) {
        const rx = ROAD_X[i];
        const rz = ROAD_Z[j];
        const d = Math.hypot(rx - playerX, rz - playerZ);
        if (d > 78 && d < 155) {
          let nearOther = false;
          for (let k = 0; k < this.units.length; k++) {
            if (Math.hypot(this.units[k].vehicle.x - rx, this.units[k].vehicle.z - rz) < 38) {
              nearOther = true;
              break;
            }
          }
          const score = Math.abs(d - 108) + (nearOther ? 70 : 0) + Math.random() * 32;
          if (score < bestScore) {
            bestScore = score;
            bestX = rx;
            bestZ = rz;
          }
        }
      }
    }

    const yaw = Math.atan2(playerX - bestX, playerZ - bestZ);
    const v = new Vehicle(this.scene, 'police', bestX, bestZ, yaw);
    const jitter = 0.94 + Math.random() * 0.1;
    v.spec.maxSpeed = Math.round(v.spec.maxSpeed * role.speedMult * jitter);
    v.spec.accel = Math.round(v.spec.accel * role.accelMult * jitter);
    v.sirenActive = true;

    this.allVehicles.push(v);
    this.units.push({
      vehicle: v,
      role,
      roleIdx,
      stuckTimer: 0,
      reverseTimer: 0,
      surgePhase: Math.random() * Math.PI * 2,
      erraticPhase: Math.random() * Math.PI * 2,
      swerveTimer: 1.5 + Math.random() * 3,
      swerveBias: 0,
      deployedOfficers: false
    });
  }

  _deployOfficersFromPatrol(unit, collisions) {
    const v = unit.vehicle;
    const livingCount = this.getLivingOfficers().length;
    const maxOfficers = Math.min(6, 1 + this.wantedStars);
    if (livingCount >= maxOfficers) return;

    unit.deployedOfficers = true;
    const countToSpawn = this.wantedStars >= 2 && livingCount + 2 <= maxOfficers ? 2 : 1;

    for (let s = 0; s < countToSpawn; s++) {
      const side = s === 0 ? 1 : -1;
      const sx = v.x + Math.cos(v.yaw) * (v.halfW + 1.25) * side;
      const sz = v.z - Math.sin(v.yaw) * (v.halfW + 1.25) * side;
      const res = collisions.resolveCircle(sx, sz, 0.5);
      const officer = new PoliceOfficer(this.scene, res.x, res.z, s * 0.45);
      this.officers.push(officer);
    }
  }

  _startArrestSequence(officer, player, collisions, reason = 'tackled') {
    if (this.arrestSequence) return;
    if (player.inVehicle) {
      player.exitVehicle(collisions);
    }
    let arrestingOfficer = officer;
    if (!arrestingOfficer) {
      // Spawn an officer stepping right next to the downed player to handcuff them!
      const res = collisions.resolveCircle(player.x + 1.2, player.z + 0.8, 0.48);
      arrestingOfficer = new PoliceOfficer(this.scene, res.x, res.z, 0);
      this.officers.push(arrestingOfficer);
    }
    this.arrestSequence = {
      officer: arrestingOfficer,
      timer: 2.35,
      duration: 2.35,
      reason
    };
    this.bustedProgress = 1.0;
  }

  update(dt, player, collisions, onCrash, onOfficerShoot = null) {
    this.justEscapedPolice = false;

    // 0. If the cinematic on-ground Tackle + Handcuff Arrest Animation is playing!
    if (this.arrestSequence) {
      this.arrestSequence.timer -= dt;
      player.updateArrestedAnimation(dt);
      if (this.arrestSequence.officer && this.arrestSequence.officer.alive) {
        this.arrestSequence.officer.updateArrestCuffPose(dt, player);
      }
      // Keep sirens flashing on nearby patrol cars
      for (let i = 0; i < this.units.length; i++) {
        this.units[i].vehicle.updatePhysics(dt, { throttle: 0, steer: 0, handbrake: true }, collisions, onCrash);
      }
      const finished = this.arrestSequence.timer <= 0;
      return {
        busted: finished,
        arrestingAnim: true,
        bustedProgress: 1.0,
        isEvading: false,
        evasionRatio: 0,
        justEscaped: false,
        sirensAudible: true
      };
    }

    // If police just downed/killed the player while wanted -> run arrest-on-ground sequence!
    if (!player.alive && this.wantedStars >= 1) {
      const recentlyShotByCop = performance.now() - this.lastPoliceDamageTime < 5000;
      const copNear = this.isAnyPoliceNear(player.x, player.z, 34);
      if (recentlyShotByCop || copNear) {
        const nearestCop = this.getLivingOfficers()[0] || null;
        this._startArrestSequence(nearestCop, player, collisions, 'downed');
        return {
          busted: false,
          arrestingAnim: true,
          bustedProgress: 1.0,
          isEvading: false,
          evasionRatio: 0,
          justEscaped: false,
          sirensAudible: true
        };
      }
    }

    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.vehicle.driver === player || u.vehicle.exploded) {
        u.vehicle.sirenActive = false;
        this.units.splice(i, 1);
      }
    }

    // Only spawn new patrols while actively spotted (so you can truly lose them when evading!)
    const desired = this._desiredUnitCount();
    if (!this.isEvading && this.units.length < desired) {
      this._spawnPatrolNear(player.x, player.z);
    }

    if (this.wantedStars === 0 && this.units.length > 0) {
      for (let i = this.units.length - 1; i >= 0; i--) {
        const v = this.units[i].vehicle;
        v.sirenActive = false;
        if (Math.hypot(v.x - player.x, v.z - player.z) > 120) {
          const idx = this.allVehicles.indexOf(v);
          if (idx !== -1) this.allVehicles.splice(idx, 1);
          v.dispose();
          this.units.splice(i, 1);
        }
      }
    }

    let closestPoliceDist = Infinity;
    let anyHasLOS = false;

    const pVx = player.inVehicle ? player.inVehicle.vx : player.vx;
    const pVz = player.inVehicle ? player.inVehicle.vz : player.vz;
    const pSpd = Math.hypot(pVx, pVz);
    const pFwdX = pSpd > 1.5 ? pVx / pSpd : Math.sin(player.yaw);
    const pFwdZ = pSpd > 1.5 ? pVz / pSpd : Math.cos(player.yaw);
    const pRightX = pFwdZ;
    const pRightZ = -pFwdX;

    // 1. Update Motorized Patrol Units (Erratic Pursuit + Real LOS Tracking)
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      const v = u.vehicle;
      const role = u.role;

      const dx = player.x - v.x;
      const dz = player.z - v.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (dist < closestPoliceDist) closestPoliceDist = dist;

      // Real Line-of-Sight check (buildings, alleys & countryside distance break LOS!)
      const unitSeesPlayer =
        this.wantedStars > 0 &&
        dist < 86 &&
        !collisions.raycastStatic(v.x, 1.4, v.z, dx / dist, 0, dz / dist, Math.max(0.5, dist - 2.0));

      if (unitSeesPlayer) {
        anyHasLOS = true;
        this.lastKnownX = player.x;
        this.lastKnownZ = player.z;
      }

      if (this.wantedStars > 0 && dist > 185) {
        const idx = this.allVehicles.indexOf(v);
        if (idx !== -1) this.allVehicles.splice(idx, 1);
        v.dispose();
        this.units.splice(i, 1);
        i--;
        continue;
      }

      if (this.wantedStars <= 0) {
        v.sirenActive = false;
        v.updatePhysics(dt, { throttle: 0, steer: 0, handbrake: true }, collisions, onCrash);
        continue;
      }

      v.sirenActive = true;
      u.surgePhase += dt * 0.85;
      u.erraticPhase += dt * (1.8 + u.roleIdx * 0.35);
      u.swerveTimer -= dt;
      if (u.swerveTimer <= 0) {
        u.swerveTimer = 1.6 + Math.random() * 2.4;
        u.swerveBias = (Math.random() - 0.5) * 0.32;
      }

      if (u.deployedOfficers) {
        if (dist < 46) {
          v.updatePhysics(dt, { throttle: 0, steer: 0, handbrake: true }, collisions, onCrash);
          continue;
        } else {
          u.deployedOfficers = false;
        }
      }

      const playerSlowOrOnFoot = !player.inVehicle || Math.abs(player.inVehicle.speed) < 3.8;
      const deployRange = player.inVehicle ? 13.5 : 16.5;
      if (unitSeesPlayer && playerSlowOrOnFoot && dist < deployRange && Math.abs(v.speed) < 8.5) {
        this._deployOfficersFromPatrol(u, collisions);
        v.updatePhysics(dt, { throttle: 0, steer: 0, handbrake: true }, collisions, onCrash);
        continue;
      }

      // Follow real Buenos Aires streets (allowing urgent sidewalk mount ONLY within 30m clear LOS!)
      let destX = unitSeesPlayer ? player.x : this.lastKnownX;
      let destZ = unitSeesPlayer ? player.z : this.lastKnownZ;
      if (unitSeesPlayer && player.inVehicle) {
        const leadDist = Math.min(24, pSpd * role.leadTime);
        const lateralScale = dist > 20 ? 1.0 : dist / 20;
        destX += pFwdX * leadDist + pRightX * role.latOffset * lateralScale;
        destZ += pFwdZ * leadDist + pRightZ * role.latOffset * lateralScale;
      }

      const wp = computeStreetWaypoint(v, destX, destZ, collisions, true);
      let targetX = wp.x;
      let targetZ = wp.z;

      // Inter-police separation
      for (let j = 0; j < this.units.length; j++) {
        if (i === j) continue;
        const other = this.units[j].vehicle;
        const odx = v.x - other.x;
        const odz = v.z - other.z;
        const oDist = Math.hypot(odx, odz);
        if (oDist > 0.1 && oDist < 14.0) {
          const push = ((14.0 - oDist) / 14.0) * 12.0;
          targetX += (odx / oDist) * push;
          targetZ += (odz / oDist) * push;
        }
      }

      const surgeFactor = 0.84 + Math.sin(u.surgePhase) * 0.16;
      const starSpeedScale = 0.72 + Math.min(4, this.wantedStars) * 0.065;
      let desiredSpd = v.spec.maxSpeed * starSpeedScale * surgeFactor;

      if (unitSeesPlayer && playerSlowOrOnFoot && dist < deployRange + 4) {
        desiredSpd = 3.2;
      } else if (!unitSeesPlayer && Math.hypot(destX - v.x, destZ - v.z) < 14) {
        desiredSpd = 6.5;
      }

      const wobble = Math.sin(u.erraticPhase) * role.wobbleAmp + u.swerveBias;
      const controls = computeSmartDriveControls(
        dt,
        v,
        u,
        targetX,
        targetZ,
        desiredSpd,
        collisions,
        {
          wobble,
          allowHandbrakeDrift: true,
          allowReverseUnstick: true
        }
      );

      v.updatePhysics(dt, controls, collisions, onCrash);
      v.x = Math.max(WORLD_MIN + 4, Math.min(WORLD_MAX - 4, v.x));
      v.z = Math.max(WORLD_MIN + 4, Math.min(WORLD_MAX - 4, v.z));
    }

    // 2. Update On-Foot Fuerza Policial Federal (FPF) Officers (Sprint, Shoot & Tackle-Arrest!)
    let officerTackled = null;
    for (let i = this.officers.length - 1; i >= 0; i--) {
      const o = this.officers[i];
      const info = o.update(dt, player, this.wantedStars, collisions, this.allVehicles, onOfficerShoot);

      if (o.alive && info.distToPlayer < closestPoliceDist) {
        closestPoliceDist = info.distToPlayer;
      }
      if (o.alive && info.hasLOS) {
        anyHasLOS = true;
        this.lastKnownX = player.x;
        this.lastKnownZ = player.z;
      }
      if (o.alive && info.tackledPlayer) {
        officerTackled = o;
      }

      if ((!o.alive && o.deathTimer <= 0) || (o.alive && info.distToPlayer > 72)) {
        o.dispose();
        this.officers.splice(i, 1);
      }
    }

    // Trigger physical Tackle + Handcuff Arrest Animation if a cop reaches & downs you!
    if (this.wantedStars >= 1 && officerTackled) {
      this.bustedProgress += dt * 1.15;
      if (this.bustedProgress >= 1.0 || player.knockdownTimer > 0) {
        this._startArrestSequence(officerTackled, player, collisions, 'tackled');
        return {
          busted: false,
          arrestingAnim: true,
          bustedProgress: 1.0,
          isEvading: false,
          evasionRatio: 0,
          justEscaped: false,
          sirensAudible: true
        };
      }
    } else {
      this.bustedProgress = Math.max(0, this.bustedProgress - dt * 0.9);
    }

    // 3. True GTA-Style Evasion: lose Line-of-Sight -> Stars flash -> Lose the Police!
    if (this.wantedStars > this.minMissionStars) {
      if (!anyHasLOS) {
        this.isEvading = true;
        const speedMult = closestPoliceDist > 95 ? 1.65 : 1.0;
        this.evasionTimer -= dt * speedMult;
        if (this.evasionTimer <= 0) {
          this.wantedStars = this.minMissionStars;
          this.isEvading = false;
          this.evasionTimer = 0;
          this.justEscapedPolice = true;
          if (this.wantedStars === 0) {
            this._clearOfficers();
            for (const u of this.units) u.vehicle.sirenActive = false;
          }
        }
      } else {
        this.isEvading = false;
        this.evasionDuration = 13 + this.wantedStars * 3.4;
        this.evasionTimer = this.evasionDuration;
      }
    } else {
      this.isEvading = false;
    }

    return {
      busted: false,
      arrestingAnim: false,
      bustedProgress: this.bustedProgress,
      isEvading: this.isEvading,
      evasionRatio: this.isEvading ? Math.max(0, 1 - this.evasionTimer / Math.max(1, this.evasionDuration)) : 0,
      justEscaped: this.justEscapedPolice,
      sirensAudible: this.wantedStars > 0 && closestPoliceDist < 120
    };
  }
}
