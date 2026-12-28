import { Vehicle } from './Vehicle.js';
import { ROAD_X, ROAD_Z, getLaneOffset } from '../world/CityBuilder.js';

/**
 * Manages AI traffic vehicles cruising along Buenos Aires avenues & streets,
 * following right-hand lanes, making clean turns at intersections, and braking
 * for vehicles or the player ahead.
 */
export class TrafficManager {
  constructor(scene, allVehicles) {
    this.scene = scene;
    this.allVehicles = allVehicles;
    this.agents = []; // { vehicle, axis: 'x'|'z', roadIdx, dir: 1|-1, targetSpeed, turnCooldown }
    this.targetCount = 16;
  }

  spawnInitialTraffic() {
    const types = ['taxi', 'sedan', 'taxi', 'sedan', 'pickup', 'sedan', 'sport'];

    for (let i = 0; i < this.targetCount; i++) {
      const axis = i % 2 === 0 ? 'z' : 'x';
      const roadIdx = 1 + (i % (ROAD_X.length - 2));
      const dir = i % 4 < 2 ? 1 : -1;
      const laneOff = getLaneOffset(roadIdx);

      let x, z, yaw;
      const crossIdx = 1 + ((i * 3) % (ROAD_Z.length - 2));

      if (axis === 'z') {
        // Right-hand driving: going +Z (south) uses West/right-hand lane (-laneOff); going -Z uses +laneOff
        x = ROAD_X[roadIdx] + (dir > 0 ? -laneOff : laneOff);
        z = ROAD_Z[crossIdx] + dir * 24;
        yaw = dir > 0 ? 0 : Math.PI;
      } else {
        // Going +X (east) uses +laneOff; going -X (west) uses -laneOff
        z = ROAD_Z[roadIdx] + (dir > 0 ? laneOff : -laneOff);
        x = ROAD_X[crossIdx] + dir * 24;
        yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }

      const type = types[i % types.length];
      const v = new Vehicle(this.scene, type, x, z, yaw);
      v.isTraffic = true;
      this.allVehicles.push(v);

      this.agents.push({
        vehicle: v,
        axis,
        roadIdx,
        dir,
        targetSpeed: 10.5 + (i % 4) * 2.1,
        turnCooldown: 1.5
      });
    }
  }

  update(dt, player, collisions) {
    for (let i = this.agents.length - 1; i >= 0; i--) {
      const ag = this.agents[i];
      const v = ag.vehicle;

      // If player hijacked this car or it exploded, release from traffic AI
      if (v.driver === player || v.exploded) {
        v.isTraffic = false;
        this.agents.splice(i, 1);
        continue;
      }

      ag.turnCooldown = Math.max(0, ag.turnCooldown - dt);

      // Compute desired lane coordinate & heading
      const laneOff = getLaneOffset(ag.roadIdx);
      let desiredYaw = 0;
      let laneError = 0;

      if (ag.axis === 'z') {
        const laneX = ROAD_X[ag.roadIdx] + (ag.dir > 0 ? -laneOff : laneOff);
        desiredYaw = ag.dir > 0 ? 0 : Math.PI;
        laneError = (laneX - v.x) * (ag.dir > 0 ? -1 : 1);

        // Turn at perimeter or randomly at intersections
        if (ag.turnCooldown <= 0) {
          const hitEdge = (ag.dir > 0 && v.z > 276) || (ag.dir < 0 && v.z < -276);
          const nearCross = this._findNearestRoad(v.z, ROAD_Z);
          if (hitEdge || (nearCross !== -1 && Math.abs(v.z - ROAD_Z[nearCross]) < 5 && Math.random() < 0.35)) {
            const crossIdx = nearCross !== -1 ? nearCross : (ag.dir > 0 ? ROAD_Z.length - 2 : 1);
            this._switchAxis(ag, 'x', crossIdx);
          }
        }
      } else {
        const laneZ = ROAD_Z[ag.roadIdx] + (ag.dir > 0 ? laneOff : -laneOff);
        desiredYaw = ag.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        laneError = (laneZ - v.z) * (ag.dir > 0 ? 1 : -1);

        if (ag.turnCooldown <= 0) {
          const hitEdge = (ag.dir > 0 && v.x > 276) || (ag.dir < 0 && v.x < -276);
          const nearCross = this._findNearestRoad(v.x, ROAD_X);
          if (hitEdge || (nearCross !== -1 && Math.abs(v.x - ROAD_X[nearCross]) < 5 && Math.random() < 0.35)) {
            const crossIdx = nearCross !== -1 ? nearCross : (ag.dir > 0 ? ROAD_X.length - 2 : 1);
            this._switchAxis(ag, 'z', crossIdx);
          }
        }
      }

      // Compute steering toward desired heading + lane centering
      const aimYaw = desiredYaw + Math.max(-0.45, Math.min(0.45, laneError * 0.09));
      let angleDiff = aimYaw - v.yaw;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      const steer = Math.max(-1, Math.min(1, -angleDiff * 2.2));

      // Brake if another vehicle or the player is right in front
      const blockedAhead = this._isBlockedAhead(v, player);
      let throttle = 0;
      if (blockedAhead) {
        throttle = v.speed > 0.5 ? -1 : 0;
      } else if (v.speed < ag.targetSpeed) {
        throttle = 0.65;
      }

      v.updatePhysics(dt, { throttle, steer, handbrake: blockedAhead && v.speed > 2 }, collisions);
    }
  }

  _findNearestRoad(coord, arr) {
    for (let i = 1; i < arr.length - 1; i++) {
      if (Math.abs(coord - arr[i]) < 7) return i;
    }
    return -1;
  }

  _switchAxis(ag, newAxis, newRoadIdx) {
    ag.axis = newAxis;
    ag.roadIdx = Math.max(1, Math.min(ROAD_X.length - 2, newRoadIdx));
    // Choose direction that heads inward if near outer edge
    const coord = newAxis === 'x' ? ag.vehicle.x : ag.vehicle.z;
    if (coord > 200) ag.dir = -1;
    else if (coord < -200) ag.dir = 1;
    else ag.dir = Math.random() > 0.5 ? 1 : -1;
    ag.turnCooldown = 2.8;
  }

  _isBlockedAhead(v, player) {
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);

    // Check player on foot
    if (!player.inVehicle && player.alive) {
      const dx = player.x - v.x;
      const dz = player.z - v.z;
      const proj = dx * fwdX + dz * fwdZ;
      const lat = Math.abs(dx * fwdZ - dz * fwdX);
      if (proj > 1.5 && proj < 11 && lat < 2.2) return true;
    }

    // Check other vehicles
    for (let i = 0; i < this.allVehicles.length; i++) {
      const other = this.allVehicles[i];
      if (other === v) continue;
      const dx = other.x - v.x;
      const dz = other.z - v.z;
      const proj = dx * fwdX + dz * fwdZ;
      const lat = Math.abs(dx * fwdZ - dz * fwdX);
      if (proj > 2.2 && proj < 13 && lat < 2.8) return true;
    }
    return false;
  }
}
