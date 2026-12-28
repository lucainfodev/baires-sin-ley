import { Vehicle } from './Vehicle.js';
import { ROAD_X, ROAD_Z, WORLD_MIN, WORLD_MAX } from '../world/CityBuilder.js';

const POLICE_ROLES = [
  { name: 'interceptor', speedMult: 1.0, accelMult: 1.02, latOffset: 0, leadTime: 0.35, standOff: 9.5 },
  { name: 'flanker_left', speedMult: 0.93, accelMult: 0.96, latOffset: -11.5, leadTime: 0.85, standOff: 12.5 },
  { name: 'flanker_right', speedMult: 0.89, accelMult: 0.94, latOffset: 11.5, leadTime: 1.05, standOff: 13.5 },
  { name: 'blocker', speedMult: 0.84, accelMult: 0.9, latOffset: 4.5, leadTime: 1.65, standOff: 15.0 }
];

/**
 * Overhauled Tactical Police AI (BAIRES: SIN LEY v2.1):
 * - Distinct roles (Interceptor, Left/Right Flankers, Roadblock Support) with varied top speeds
 * - Inter-unit separation steering so patrol cars fan out across lanes instead of clumping
 * - Cornering deceleration & periodic PIT surges so chases feel dynamic and escapable
 * - Brakes tactically near on-foot players instead of endlessly steamrolling them
 */
export class PoliceAI {
  constructor(scene, allVehicles) {
    this.scene = scene;
    this.allVehicles = allVehicles;

    this.wantedStars = 0;
    this.minMissionStars = 0;
    this.heatDecayTimer = 0;
    this.bustedProgress = 0;

    this.units = []; // { vehicle, role, roleIdx, stuckTimer, reverseTimer, surgePhase }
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
    }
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

  isAnyPoliceNear(x, z, radius = 32) {
    const rSq = radius * radius;
    for (let i = 0; i < this.units.length; i++) {
      const v = this.units[i].vehicle;
      if (v.exploded) continue;
      const dx = v.x - x;
      const dz = v.z - z;
      if (dx * dx + dz * dz < rSq) return true;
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
          // Prefer spawning spread out from existing patrol cars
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
    // Individualize top speed & acceleration per unit so cops never move in identical lockstep!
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
      surgePhase: Math.random() * Math.PI * 2
    });
  }

  update(dt, player, collisions, onCrash) {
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
    let closestSlowPoliceDist = Infinity;

    // Player heading & velocity for flanking/interception calculations
    const pVx = player.inVehicle ? player.inVehicle.vx : player.vx;
    const pVz = player.inVehicle ? player.inVehicle.vz : player.vz;
    const pSpd = Math.hypot(pVx, pVz);
    const pFwdX = pSpd > 1.5 ? pVx / pSpd : Math.sin(player.yaw);
    const pFwdZ = pSpd > 1.5 ? pVz / pSpd : Math.cos(player.yaw);
    const pRightX = pFwdZ;
    const pRightZ = -pFwdX;

    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      const v = u.vehicle;
      const role = u.role;

      const dx = player.x - v.x;
      const dz = player.z - v.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (dist < closestPoliceDist) closestPoliceDist = dist;
      if (Math.abs(v.speed) < 6.5 && dist < closestSlowPoliceDist) {
        closestSlowPoliceDist = dist;
      }

      // Respawn patrols that lost the trail far behind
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

      // Stuck corner recovery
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

      // 1. Tactical Target Position per Role (flankers & blockers cut off instead of tailgating!)
      let targetX = player.x;
      let targetZ = player.z;
      if (player.inVehicle) {
        const leadDist = Math.min(34, pSpd * role.leadTime);
        const lateralScale = dist > 20 ? 1.0 : dist / 20;
        targetX += pFwdX * leadDist + pRightX * role.latOffset * lateralScale;
        targetZ += pFwdZ * leadDist + pRightZ * role.latOffset * lateralScale;
      } else {
        // When player is on foot, flankers box the player from offset sides rather than ramming straight over them
        targetX += pRightX * (role.latOffset * 0.45);
        targetZ += pRightZ * (role.latOffset * 0.45);
      }

      // 2. Inter-Police Separation Force (prevents clumping into a single train!)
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

      // 3. Obstacle-avoidance whiskers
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

      // 4. Realistic Speed Pacing, Corner Slowdown & Tactical Stand-Off
      // Periodic surge wave lets cops fall back slightly and surge in for dramatic chases
      const surgeFactor = 0.86 + Math.sin(u.surgePhase) * 0.14;
      const starAggro = 0.72 + Math.min(4, this.wantedStars) * 0.055;
      let throttle = starAggro * surgeFactor;

      // Slow down naturally on sharp turns so drifting corners lets you shake them off!
      if (absDiff > 0.55) {
        throttle *= Math.max(0.28, 1.0 - (absDiff - 0.55) * 0.75);
      }

      let handbrake = false;
      if (!player.inVehicle) {
        // Tactical brake when closing on an on-foot suspect (box in instead of nonstop bulldozing!)
        if (dist < 10.5) {
          throttle = v.speed > 2.5 ? -0.85 : 0.08;
          handbrake = v.speed > 5.0;
        } else if (dist < 22) {
          throttle *= 0.62;
        }
      } else {
        // Keep natural pursuit spacing instead of gluing permanently to player's bumper
        if (dist < role.standOff && Math.sin(u.surgePhase) < 0.35) {
          throttle *= 0.52;
        }
      }

      v.updatePhysics(dt, { throttle, steer, handbrake }, collisions, onCrash);

      v.x = Math.max(WORLD_MIN + 4, Math.min(WORLD_MAX - 4, v.x));
      v.z = Math.max(WORLD_MIN + 4, Math.min(WORLD_MAX - 4, v.z));
    }

    // Wanted decay when player breaks line/distance (> 72m)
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

    // Fair Arrest ("EN CANA") check: requires a slowed/stopped patrol car nearby while player is cornered
    let busted = false;
    const playerSpeed = player.inVehicle ? Math.abs(player.inVehicle.speed) : Math.hypot(player.vx, player.vz);
    if (
      this.wantedStars >= 1 &&
      closestSlowPoliceDist < 7.5 &&
      playerSpeed < 2.0 &&
      player.knockdownTimer <= 0 &&
      player.alive
    ) {
      this.bustedProgress += dt * 0.42;
      if (this.bustedProgress >= 1.0) busted = true;
    } else {
      this.bustedProgress = Math.max(0, this.bustedProgress - dt * 0.65);
    }

    return {
      busted,
      sirensAudible: this.wantedStars > 0 && closestPoliceDist < 120
    };
  }
}
