import * as THREE from 'three';
import { Vehicle } from './Vehicle.js';
import { ROAD_X, ROAD_Z, WORLD_MIN, WORLD_MAX } from '../world/CityBuilder.js';

const POLICE_ROLES = [
  { name: 'interceptor', speedMult: 1.0, accelMult: 1.02, latOffset: 0, leadTime: 0.35, standOff: 9.5 },
  { name: 'flanker_left', speedMult: 0.93, accelMult: 0.96, latOffset: -11.5, leadTime: 0.85, standOff: 12.5 },
  { name: 'flanker_right', speedMult: 0.89, accelMult: 0.94, latOffset: 11.5, leadTime: 1.05, standOff: 13.5 },
  { name: 'blocker', speedMult: 0.84, accelMult: 0.9, latOffset: 4.5, leadTime: 1.65, standOff: 15.0 }
];

// Shared smooth geometries for On-Foot Federal Police Officers
const COP_TORSO_GEO = new THREE.CylinderGeometry(0.21, 0.18, 0.62, 12);
COP_TORSO_GEO.scale(1.12, 1, 0.7);
const COP_VEST_GEO = new THREE.BoxGeometry(0.46, 0.44, 0.32);
const COP_HEAD_GEO = new THREE.SphereGeometry(0.145, 14, 12);
const COP_CAP_GEO = new THREE.CylinderGeometry(0.16, 0.145, 0.1, 12);
const COP_VISOR_GEO = new THREE.BoxGeometry(0.24, 0.03, 0.16);
const COP_ARM_GEO = new THREE.CapsuleGeometry(0.062, 0.42, 6, 10);
const COP_LEG_GEO = new THREE.CapsuleGeometry(0.078, 0.56, 6, 10);
const COP_GUN_GEO = new THREE.BoxGeometry(0.06, 0.1, 0.3);
const COP_SHADOW_GEO = new THREE.CircleGeometry(0.48, 12);
COP_SHADOW_GEO.rotateX(-Math.PI / 2);

const COP_UNIFORM_MAT = new THREE.MeshStandardMaterial({ color: 0x162b4d, roughness: 0.68 });
const COP_VEST_MAT = new THREE.MeshStandardMaterial({ color: 0x101722, roughness: 0.75 });
const COP_PANTS_MAT = new THREE.MeshStandardMaterial({ color: 0x122038, roughness: 0.82 });
const COP_SKIN_MAT = new THREE.MeshStandardMaterial({ color: 0xd1a380, roughness: 0.74 });
const COP_BADGE_MAT = new THREE.MeshStandardMaterial({ color: 0x9fd0ff, metalness: 0.8, roughness: 0.25 });
const COP_GUN_MAT = new THREE.MeshStandardMaterial({ color: 0x1c2026, metalness: 0.78, roughness: 0.3 });
const COP_SHADOW_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false });

/**
 * On-Foot Federal Police Officer who exits a patrol car to chase, shoot, and arrest the player!
 */
export class PoliceOfficer {
  constructor(scene, x, z, speedBonus = 0) {
    this.scene = scene;
    this.x = x;
    this.y = 0.28;
    this.z = z;
    this.yaw = 0;
    this.radius = 0.48;

    this.isPoliceOfficer = true;
    this.alive = true;
    this.hp = 85;
    this.runSpeed = 6.3 + speedBonus;
    this.walkCycle = Math.random() * 6;
    this.fireCooldown = 0.7 + Math.random() * 0.7;
    this.deathTimer = 0;
    this.arresting = false;

    this.mesh = this._buildMesh();
    this.mesh.position.set(this.x, this.y, this.z);
    this.scene.add(this.mesh);
  }

  _buildMesh() {
    const g = new THREE.Group();

    const shadow = new THREE.Mesh(COP_SHADOW_GEO, COP_SHADOW_MAT);
    shadow.position.y = 0.03;
    g.add(shadow);

    const torso = new THREE.Mesh(COP_TORSO_GEO, COP_UNIFORM_MAT);
    torso.position.y = 1.18;
    torso.castShadow = true;
    const vest = new THREE.Mesh(COP_VEST_GEO, COP_VEST_MAT);
    vest.position.y = 1.2;
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.03), COP_BADGE_MAT);
    badge.position.set(-0.11, 1.32, 0.165);
    g.add(torso, vest, badge);

    // Head + Peaked Argentine Police Cap (Gorra Policial) with visor & emblem
    const head = new THREE.Mesh(COP_HEAD_GEO, COP_SKIN_MAT);
    head.position.y = 1.68;
    head.castShadow = true;
    const cap = new THREE.Mesh(COP_CAP_GEO, COP_UNIFORM_MAT);
    cap.position.y = 1.81;
    const visor = new THREE.Mesh(COP_VISOR_GEO, COP_VEST_MAT);
    visor.position.set(0, 1.77, 0.13);
    const capBadge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.03), COP_BADGE_MAT);
    capBadge.position.set(0, 1.82, 0.15);
    g.add(head, cap, visor, capBadge);

    // Articulated Legs
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.12, 0.86, 0);
    const lLeg = new THREE.Mesh(COP_LEG_GEO, COP_PANTS_MAT);
    lLeg.position.y = -0.38;
    this.leftLeg.add(lLeg);
    g.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.12, 0.86, 0);
    const rLeg = new THREE.Mesh(COP_LEG_GEO, COP_PANTS_MAT);
    rLeg.position.y = -0.38;
    this.rightLeg.add(rLeg);
    g.add(this.rightLeg);

    // Articulated Arms + 9mm Service Pistol
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.29, 1.42, 0);
    const lArm = new THREE.Mesh(COP_ARM_GEO, COP_UNIFORM_MAT);
    lArm.position.y = -0.26;
    this.leftArm.add(lArm);
    g.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.29, 1.42, 0);
    const rArm = new THREE.Mesh(COP_ARM_GEO, COP_UNIFORM_MAT);
    rArm.position.y = -0.26;
    const gun = new THREE.Mesh(COP_GUN_GEO, COP_GUN_MAT);
    gun.position.set(0, -0.54, 0.16);
    this.rightArm.add(rArm, gun);
    g.add(this.rightArm);

    // Subtle glowing blue police marker above head
    this.marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.45, 3.0) })
    );
    this.marker.position.y = 2.38;
    g.add(this.marker);

    return g;
  }

  takeDamage(amount) {
    if (!this.alive) return false;
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.arresting = false;
      this.deathTimer = 11;
      this.mesh.rotation.x = Math.PI / 2;
      this.mesh.position.y = 0.42;
      this.marker.visible = false;
      return true;
    }
    return false;
  }

  update(dt, player, wantedStars, collisions, vehicles, onOfficerShoot) {
    if (!this.alive) {
      this.deathTimer -= dt;
      return { distToPlayer: Infinity, arresting: false };
    }

    this.marker.rotation.y += dt * 3.2;

    // Can be run over by a speeding vehicle!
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
        return { distToPlayer: Infinity, arresting: false };
      }
    }

    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz) || 1;
    this.yaw = Math.atan2(dx, dz);

    const arrestReach = player.inVehicle ? 4.1 : 3.2;
    const playerSpeed = player.inVehicle ? Math.abs(player.inVehicle.speed) : Math.hypot(player.vx, player.vz);
    const canArrestNow = dist < arrestReach && playerSpeed < 3.4 && player.knockdownTimer <= 0 && player.alive;
    this.arresting = canArrestNow;

    if (canArrestNow) {
      // Arrest stance: raise weapon & step closely beside suspect
      this.leftLeg.rotation.x *= 0.8;
      this.rightLeg.rotation.x *= 0.8;
      this.rightArm.rotation.x = -1.48;
      this.leftArm.rotation.x = -1.1;
    } else if (dist > 2.3) {
      // Sprint after player!
      const moveStep = this.runSpeed * dt;
      this.x += (dx / dist) * moveStep;
      this.z += (dz / dist) * moveStep;
      const res = collisions.resolveCircle(this.x, this.z, this.radius);
      this.x = res.x;
      this.z = res.z;

      this.walkCycle += dt * 11.5;
      const swing = Math.sin(this.walkCycle) * 0.58;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.7;
      this.rightArm.rotation.x = wantedStars >= 2 ? -1.35 : swing * 0.7;
    }

    // With 2+ stars, officers at medium range shoot bursts while closing in!
    this.fireCooldown -= dt;
    if (wantedStars >= 2 && !canArrestNow && dist > 7.5 && dist < 32 && this.fireCooldown <= 0 && player.alive) {
      const blocked = collisions.raycastStatic(this.x, 1.45, this.z, dx / dist, 0, dz / dist, dist - 0.8);
      if (!blocked) {
        this.fireCooldown = 1.15 + Math.random() * 0.7;
        this.rightArm.rotation.x = -1.48;
        if (onOfficerShoot) onOfficerShoot(this, player);
      } else {
        this.fireCooldown = 0.45;
      }
    }

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;

    return { distToPlayer: dist, arresting: canArrestNow };
  }

  dispose() {
    this.scene.remove(this.mesh);
  }
}

/**
 * Tactical Police AI v2.5:
 * - Motorized multi-role pursuit (Interceptor, Flankers, Blocker)
 * - Patrol cars stop near the player and DEPLOY ON-FOOT FEDERAL OFFICERS
 *   who chase, shoot (2+ stars), and physically arrest the player ("EN CANA")!
 */
export class PoliceAI {
  constructor(scene, allVehicles) {
    this.scene = scene;
    this.allVehicles = allVehicles;

    this.wantedStars = 0;
    this.minMissionStars = 0;
    this.heatDecayTimer = 0;
    this.bustedProgress = 0;

    this.units = [];    // { vehicle, role, roleIdx, stuckTimer, reverseTimer, surgePhase, deployedOfficers }
    this.officers = []; // PoliceOfficer instances on foot
  }

  setMissionMinStars(stars) {
    this.minMissionStars = stars;
    if (this.wantedStars < stars) this.wantedStars = stars;
    this.heatDecayTimer = 18;
  }

  addCrime(starBump = 1) {
    this.wantedStars = Math.min(5, Math.max(this.wantedStars, 0) + starBump);
    this.heatDecayTimer = 22;
  }

  clearWanted() {
    this.wantedStars = 0;
    this.minMissionStars = 0;
    this.bustedProgress = 0;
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

    let bestX = ROAD_X[4];
    let bestZ = ROAD_Z[4];
    let bestScore = Infinity;

    for (let i = 1; i < ROAD_X.length - 1; i++) {
      for (let j = 1; j < ROAD_Z.length - 1; j++) {
        const rx = ROAD_X[i];
        const rz = ROAD_Z[j];
        const d = Math.hypot(rx - playerX, rz - playerZ);
        if (d > 64 && d < 138) {
          let nearOther = false;
          for (let k = 0; k < this.units.length; k++) {
            if (Math.hypot(this.units[k].vehicle.x - rx, this.units[k].vehicle.z - rz) < 35) {
              nearOther = true;
              break;
            }
          }
          const score = Math.abs(d - 92) + (nearOther ? 65 : 0) + Math.random() * 28;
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
    const jitter = 0.96 + Math.random() * 0.08;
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

  update(dt, player, collisions, onCrash, onOfficerShoot = null) {
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.vehicle.driver === player || u.vehicle.exploded) {
        u.vehicle.sirenActive = false;
        this.units.splice(i, 1);
      }
    }

    const desired = this._desiredUnitCount();
    while (this.units.length < desired) {
      this._spawnPatrolNear(player.x, player.z);
    }

    if (this.wantedStars === 0 && this.units.length > 0) {
      for (let i = this.units.length - 1; i >= 0; i--) {
        const v = this.units[i].vehicle;
        v.sirenActive = false;
        if (Math.hypot(v.x - player.x, v.z - player.z) > 130) {
          const idx = this.allVehicles.indexOf(v);
          if (idx !== -1) this.allVehicles.splice(idx, 1);
          v.dispose();
          this.units.splice(i, 1);
        }
      }
    }

    let closestPoliceDist = Infinity;

    const pVx = player.inVehicle ? player.inVehicle.vx : player.vx;
    const pVz = player.inVehicle ? player.inVehicle.vz : player.vz;
    const pSpd = Math.hypot(pVx, pVz);
    const pFwdX = pSpd > 1.5 ? pVx / pSpd : Math.sin(player.yaw);
    const pFwdZ = pSpd > 1.5 ? pVz / pSpd : Math.cos(player.yaw);
    const pRightX = pFwdZ;
    const pRightZ = -pFwdX;

    // 1. Update Motorized Patrol Units & Deploy On-Foot Officers!
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      const v = u.vehicle;
      const role = u.role;

      const dx = player.x - v.x;
      const dz = player.z - v.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (dist < closestPoliceDist) closestPoliceDist = dist;

      if (this.wantedStars > 0 && dist > 195) {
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
      u.surgePhase += dt * 0.75;

      // If this patrol already deployed its officers and player is still close, stay parked with sirens flashing!
      if (u.deployedOfficers) {
        if (dist < 46) {
          v.updatePhysics(dt, { throttle: 0, steer: 0, handbrake: true }, collisions, onCrash);
          continue;
        } else {
          // Player drove away — patrol resumes chase!
          u.deployedOfficers = false;
        }
      }

      // Check if close enough & slow enough to deploy officers on foot!
      const playerSlowOrOnFoot = !player.inVehicle || Math.abs(player.inVehicle.speed) < 3.6;
      const deployRange = player.inVehicle ? 13.0 : 16.5;
      if (playerSlowOrOnFoot && dist < deployRange && Math.abs(v.speed) < 8.5) {
        this._deployOfficersFromPatrol(u, collisions);
        v.updatePhysics(dt, { throttle: 0, steer: 0, handbrake: true }, collisions, onCrash);
        continue;
      }

      if (u.reverseTimer > 0) {
        u.reverseTimer -= dt;
        v.updatePhysics(dt, { throttle: -0.85, steer: u.roleIdx % 2 === 0 ? 0.85 : -0.85, handbrake: false }, collisions, onCrash);
        continue;
      }

      if (Math.abs(v.speed) < 1.6 && dist > 13) {
        u.stuckTimer += dt;
        if (u.stuckTimer > 1.35) {
          u.stuckTimer = 0;
          u.reverseTimer = 0.85;
        }
      } else {
        u.stuckTimer = Math.max(0, u.stuckTimer - dt);
      }

      let targetX = player.x;
      let targetZ = player.z;
      if (player.inVehicle) {
        const leadDist = Math.min(34, pSpd * role.leadTime);
        const lateralScale = dist > 20 ? 1.0 : dist / 20;
        targetX += pFwdX * leadDist + pRightX * role.latOffset * lateralScale;
        targetZ += pFwdZ * leadDist + pRightZ * role.latOffset * lateralScale;
      } else {
        targetX += pRightX * (role.latOffset * 0.45);
        targetZ += pRightZ * (role.latOffset * 0.45);
      }

      // Inter-police separation
      let sepX = 0;
      let sepZ = 0;
      for (let j = 0; j < this.units.length; j++) {
        if (i === j) continue;
        const other = this.units[j].vehicle;
        const odx = v.x - other.x;
        const odz = v.z - other.z;
        const oDist = Math.hypot(odx, odz);
        if (oDist > 0.1 && oDist < 15.5) {
          const push = ((15.5 - oDist) / 15.5) * 18.0;
          sepX += (odx / oDist) * push;
          sepZ += (odz / oDist) * push;
        }
      }
      targetX += sepX;
      targetZ += sepZ;

      let desiredYaw = Math.atan2(targetX - v.x, targetZ - v.z);
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      const hitFront = collisions.raycastStatic(v.x, 1.0, v.z, fwdX, 0, fwdZ, 13);
      if (hitFront) {
        const leftYaw = v.yaw + 0.72;
        const rightYaw = v.yaw - 0.72;
        const hitL = collisions.raycastStatic(v.x, 1.0, v.z, Math.sin(leftYaw), 0, Math.cos(leftYaw), 15);
        desiredYaw = hitL ? rightYaw : leftYaw;
      }

      let diff = desiredYaw - v.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const absDiff = Math.abs(diff);
      const steer = Math.max(-1, Math.min(1, -diff * 2.15));
      const surgeFactor = 0.86 + Math.sin(u.surgePhase) * 0.14;
      const starAggro = 0.72 + Math.min(4, this.wantedStars) * 0.055;
      let throttle = starAggro * surgeFactor;

      if (absDiff > 0.55) {
        throttle *= Math.max(0.28, 1.0 - (absDiff - 0.55) * 0.75);
      }

      let handbrake = false;
      if (playerSlowOrOnFoot) {
        if (dist < deployRange + 3) {
          throttle = v.speed > 3.5 ? -0.9 : 0.15;
          handbrake = v.speed > 5.0;
        } else if (dist < 26) {
          throttle *= 0.65;
        }
      } else if (dist < role.standOff && Math.sin(u.surgePhase) < 0.35) {
        throttle *= 0.52;
      }

      v.updatePhysics(dt, { throttle, steer, handbrake }, collisions, onCrash);
      v.x = Math.max(WORLD_MIN + 4, Math.min(WORLD_MAX - 4, v.x));
      v.z = Math.max(WORLD_MIN + 4, Math.min(WORLD_MAX - 4, v.z));
    }

    // 2. Update On-Foot Federal Police Officers (Chase, Shoot & Physically Arrest!)
    let anyOfficerArresting = false;
    for (let i = this.officers.length - 1; i >= 0; i--) {
      const o = this.officers[i];
      const info = o.update(dt, player, this.wantedStars, collisions, this.allVehicles, onOfficerShoot);

      if (o.alive && info.distToPlayer < closestPoliceDist) {
        closestPoliceDist = info.distToPlayer;
      }
      if (info.arresting) {
        anyOfficerArresting = true;
      }

      // Cleanup dead or left-far-behind officers
      if ((!o.alive && o.deathTimer <= 0) || (o.alive && info.distToPlayer > 68)) {
        o.dispose();
        this.officers.splice(i, 1);
      }
    }

    // Wanted decay when player breaks distance (> 72m)
    if (this.wantedStars > this.minMissionStars) {
      if (closestPoliceDist > 72) {
        this.heatDecayTimer -= dt;
        if (this.heatDecayTimer <= 0) {
          this.wantedStars = Math.max(this.minMissionStars, this.wantedStars - 1);
          this.heatDecayTimer = 15;
        }
      } else {
        this.heatDecayTimer = Math.min(22, this.heatDecayTimer + dt * 0.45);
      }
    }

    // Physical On-Foot Arrest ("EN CANA") — ONLY happens when a live cop on foot reaches & corners you!
    let busted = false;
    if (this.wantedStars >= 1 && anyOfficerArresting) {
      this.bustedProgress += dt * 0.56; // ~1.8s to complete arrest unless you escape/dodge/shoot!
      if (this.bustedProgress >= 1.0) {
        this.bustedProgress = 1.0;
        busted = true;
      }
    } else {
      this.bustedProgress = Math.max(0, this.bustedProgress - dt * 0.85);
    }

    return {
      busted,
      bustedProgress: this.bustedProgress,
      sirensAudible: this.wantedStars > 0 && closestPoliceDist < 120
    };
  }
}
