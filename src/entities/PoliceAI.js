import { Vehicle } from './Vehicle.js';
import { ROAD_X, ROAD_Z, WORLD_MIN, WORLD_MAX } from '../world/CityBuilder.js';

/**
 * Wanted Star System (0..5 stars) + active Patrullero Federal pursuit AI.
 * Patrol cars chase, ram, activate flashing sirens, and arrest ("EN CANA")
 * if the player is cornered/stopped close to cops.
 */
export class PoliceAI {
  constructor(scene, allVehicles) {
    this.scene = scene;
    this.allVehicles = allVehicles;

    this.wantedStars = 0;
    this.minMissionStars = 0;
    this.heatDecayTimer = 0;
    this.bustedProgress = 0; // reaches 1.0 -> EN CANA

    this.units = []; // { vehicle, stuckTimer, reverseTimer }
  }

  setMissionMinStars(stars) {
    this.minMissionStars = stars;
    if (this.wantedStars < stars) {
      this.wantedStars = stars;
    }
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

  _spawnPatrolNear(playerX, playerZ) {
    // Pick a nearby road intersection 65m..110m from player
    let bestX = ROAD_X[4];
    let bestZ = ROAD_Z[4];
    let bestScore = Infinity;

    for (let i = 1; i < ROAD_X.length - 1; i++) {
      for (let j = 1; j < ROAD_Z.length - 1; j++) {
        const rx = ROAD_X[i];
        const rz = ROAD_Z[j];
        const d = Math.hypot(rx - playerX, rz - playerZ);
        if (d > 58 && d < 125) {
          const score = Math.abs(d - 82) + Math.random() * 25;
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
    v.sirenActive = true;
    this.allVehicles.push(v);
    this.units.push({ vehicle: v, stuckTimer: 0, reverseTimer: 0 });
  }

  /**
   * Returns { busted: boolean, sirensAudible: boolean }
   */
  update(dt, player, collisions, onCrash) {
    // Cleanup hijacked or exploded patrol units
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

    // Despawn far excess police when wanted drops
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

    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      const v = u.vehicle;

      const dx = player.x - v.x;
      const dz = player.z - v.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (dist < closestPoliceDist) closestPoliceDist = dist;

      // Relocate patrols that fell too far behind during high-speed escape
      if (this.wantedStars > 0 && dist > 190) {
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

      // Stuck recovery (back up briefly if blocked against a corner)
      if (u.reverseTimer > 0) {
        u.reverseTimer -= dt;
        v.updatePhysics(dt, { throttle: -0.9, steer: 0.85, handbrake: false }, collisions, onCrash);
        continue;
      }

      if (Math.abs(v.speed) < 1.8 && dist > 9) {
        u.stuckTimer += dt;
        if (u.stuckTimer > 1.35) {
          u.stuckTimer = 0;
          u.reverseTimer = 0.85;
        }
      } else {
        u.stuckTimer = Math.max(0, u.stuckTimer - dt);
      }

      // Aim slightly ahead of player if player is driving
      let targetX = player.x;
      let targetZ = player.z;
      if (player.inVehicle) {
        targetX += player.inVehicle.vx * 0.45;
        targetZ += player.inVehicle.vz * 0.45;
      }

      // Simple obstacle-avoidance whiskers using CollisionSystem raycast
      let desiredYaw = Math.atan2(targetX - v.x, targetZ - v.z);
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      const hitFront = collisions.raycastStatic(v.x, 1.0, v.z, fwdX, 0, fwdZ, 12);
      if (hitFront) {
        const leftYaw = v.yaw + 0.7;
        const rightYaw = v.yaw - 0.7;
        const hitL = collisions.raycastStatic(v.x, 1.0, v.z, Math.sin(leftYaw), 0, Math.cos(leftYaw), 14);
        desiredYaw = hitL ? rightYaw : leftYaw;
      }

      let diff = desiredYaw - v.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const steer = Math.max(-1, Math.min(1, -diff * 2.1));
      const aggro = 0.78 + this.wantedStars * 0.05;
      const throttle = dist < 5.5 && !player.inVehicle ? 0.1 : Math.min(1, aggro);

      v.updatePhysics(dt, { throttle, steer, handbrake: false }, collisions, onCrash);

      // Keep inside city bounds
      v.x = Math.max(WORLD_MIN + 4, Math.min(WORLD_MAX - 4, v.x));
      v.z = Math.max(WORLD_MIN + 4, Math.min(WORLD_MAX - 4, v.z));
    }

    // Wanted decay if player evades sight (> 75m from all police)
    if (this.wantedStars > this.minMissionStars) {
      if (closestPoliceDist > 78) {
        this.heatDecayTimer -= dt;
        if (this.heatDecayTimer <= 0) {
          this.wantedStars = Math.max(this.minMissionStars, this.wantedStars - 1);
          this.heatDecayTimer = 16;
        }
      } else {
        this.heatDecayTimer = Math.min(22, this.heatDecayTimer + dt * 0.5);
      }
    }

    // Arrest ("EN CANA") check if player is pinned/slow right next to a patrol car
    let busted = false;
    const playerSpeed = player.inVehicle ? Math.abs(player.inVehicle.speed) : 0;
    if (this.wantedStars >= 1 && closestPoliceDist < 7.2 && playerSpeed < 2.2 && player.alive) {
      this.bustedProgress += dt * 0.45;
      if (this.bustedProgress >= 1.0) {
        busted = true;
      }
    } else {
      this.bustedProgress = Math.max(0, this.bustedProgress - dt * 0.6);
    }

    return {
      busted,
      sirensAudible: this.wantedStars > 0 && closestPoliceDist < 120
    };
  }
}
