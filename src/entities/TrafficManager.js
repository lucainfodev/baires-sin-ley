import { Vehicle } from './Vehicle.js';
import { ROAD_X, ROAD_Z, getLaneOffset } from '../world/CityBuilder.js';

/**
 * Upgraded Buenos Aires Traffic AI:
 * - Includes iconic Colectivo Porteño (Línea 60) cruising along Av. 9 de Julio & Corrientes!
 * - Obeys live red traffic lights on central avenues.
 * - Honks horn when blocked by the player.
 */
export class TrafficManager {
  constructor(scene, allVehicles) {
    this.scene = scene;
    this.allVehicles = allVehicles;
    this.agents = [];
    this.targetCount = 16;
  }

  spawnInitialTraffic() {
    const types = ['taxi', 'sedan', 'taxi', 'sedan', 'pickup', 'sedan', 'sport'];

    // Spawn 2 drivable Colectivos Línea 60 cruising the central avenues!
    const busConfigs = [
      { axis: 'z', roadIdx: 4, dir: 1, x: -9.5, z: -120, yaw: 0 },
      { axis: 'x', roadIdx: 4, dir: -1, x: 115, z: -9.5, yaw: -Math.PI / 2 }
    ];
    for (const bc of busConfigs) {
      const bus = new Vehicle(this.scene, 'colectivo', bc.x, bc.z, bc.yaw);
      bus.isTraffic = true;
      this.allVehicles.push(bus);
      this.agents.push({
        vehicle: bus,
        axis: bc.axis,
        roadIdx: bc.roadIdx,
        dir: bc.dir,
        targetSpeed: 10.5,
        turnCooldown: 2.0,
        honkCooldown: 0,
        keepAvenue: true
      });
    }

    for (let i = 0; i < this.targetCount; i++) {
      const axis = i % 2 === 0 ? 'z' : 'x';
      const roadIdx = 1 + (i % (ROAD_X.length - 2));
      const dir = i % 4 < 2 ? 1 : -1;
      const laneOff = getLaneOffset(roadIdx);

      let x, z, yaw;
      const crossIdx = 1 + ((i * 3) % (ROAD_Z.length - 2));

      if (axis === 'z') {
        x = ROAD_X[roadIdx] + (dir > 0 ? -laneOff : laneOff);
        z = ROAD_Z[crossIdx] + dir * 24;
        yaw = dir > 0 ? 0 : Math.PI;
      } else {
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
        turnCooldown: 1.5,
        honkCooldown: 0,
        keepAvenue: false
      });
    }
  }

  update(dt, player, collisions, signalState = 'ns_green', audio = null) {
    for (let i = this.agents.length - 1; i >= 0; i--) {
      const ag = this.agents[i];
      const v = ag.vehicle;

      if (v.driver === player || v.exploded) {
        v.isTraffic = false;
        this.agents.splice(i, 1);
        continue;
      }

      ag.turnCooldown = Math.max(0, ag.turnCooldown - dt);
      ag.honkCooldown = Math.max(0, ag.honkCooldown - dt);

      const laneOff = getLaneOffset(ag.roadIdx);
      let desiredYaw = 0;
      let laneError = 0;
      let stoppedAtRed = false;

      if (ag.axis === 'z') {
        const laneX = ROAD_X[ag.roadIdx] + (ag.dir > 0 ? -laneOff : laneOff);
        desiredYaw = ag.dir > 0 ? 0 : Math.PI;
        laneError = (laneX - v.x) * (ag.dir > 0 ? -1 : 1);

        // Stop on red signal when approaching an intersection on Av. 9 de Julio
        if (ag.roadIdx === 4 && signalState === 'ew_green') {
          for (let j = 1; j < ROAD_Z.length - 1; j++) {
            if (j === 4) continue;
            const distToCross = (ROAD_Z[j] - v.z) * ag.dir;
            if (distToCross > 11 && distToCross < 22) {
              stoppedAtRed = true;
              break;
            }
          }
        }

        if (ag.turnCooldown <= 0) {
          const hitEdge = (ag.dir > 0 && v.z > 272) || (ag.dir < 0 && v.z < -272);
          if (hitEdge && ag.keepAvenue) {
            // Colectivo turns around cleanly onto opposite avenue lane at end of line
            ag.dir = -ag.dir;
            ag.turnCooldown = 3.0;
          } else if (!ag.keepAvenue) {
            const nearCross = this._findNearestRoad(v.z, ROAD_Z);
            if (hitEdge || (nearCross !== -1 && Math.abs(v.z - ROAD_Z[nearCross]) < 5 && Math.random() < 0.35)) {
              const crossIdx = nearCross !== -1 ? nearCross : (ag.dir > 0 ? ROAD_Z.length - 2 : 1);
              this._switchAxis(ag, 'x', crossIdx);
            }
          }
        }
      } else {
        const laneZ = ROAD_Z[ag.roadIdx] + (ag.dir > 0 ? laneOff : -laneOff);
        desiredYaw = ag.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        laneError = (laneZ - v.z) * (ag.dir > 0 ? 1 : -1);

        if (ag.roadIdx === 4 && signalState === 'ns_green') {
          for (let k = 1; k < ROAD_X.length - 1; k++) {
            if (k === 4) continue;
            const distToCross = (ROAD_X[k] - v.x) * ag.dir;
            if (distToCross > 11 && distToCross < 22) {
              stoppedAtRed = true;
              break;
            }
          }
        }

        if (ag.turnCooldown <= 0) {
          const hitEdge = (ag.dir > 0 && v.x > 272) || (ag.dir < 0 && v.x < -272);
          if (hitEdge && ag.keepAvenue) {
            ag.dir = -ag.dir;
            ag.turnCooldown = 3.0;
          } else if (!ag.keepAvenue) {
            const nearCross = this._findNearestRoad(v.x, ROAD_X);
            if (hitEdge || (nearCross !== -1 && Math.abs(v.x - ROAD_X[nearCross]) < 5 && Math.random() < 0.35)) {
              const crossIdx = nearCross !== -1 ? nearCross : (ag.dir > 0 ? ROAD_X.length - 2 : 1);
              this._switchAxis(ag, 'z', crossIdx);
            }
          }
        }
      }

      const aimYaw = desiredYaw + Math.max(-0.45, Math.min(0.45, laneError * 0.09));
      let angleDiff = aimYaw - v.yaw;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      const steer = Math.max(-1, Math.min(1, -angleDiff * 2.2));
      const blockInfo = this._isBlockedAhead(v, player);

      // Honk impatiently if player blocks the lane!
      if (blockInfo.blockedByPlayer && ag.honkCooldown <= 0 && audio) {
        const distPlayer = Math.hypot(player.x - v.x, player.z - v.z);
        if (distPlayer < 24) {
          audio.playHorn(v.type === 'colectivo' || v.type === 'pickup', 0.45);
          ag.honkCooldown = 3.6 + Math.random() * 2;
        }
      }

      const mustStop = blockInfo.blocked || stoppedAtRed;
      let throttle = 0;
      if (mustStop) {
        throttle = v.speed > 0.5 ? -1 : 0;
      } else if (v.speed < ag.targetSpeed) {
        throttle = 0.65;
      }

      v.updatePhysics(dt, { throttle, steer, handbrake: mustStop && v.speed > 2 }, collisions);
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
    const coord = newAxis === 'x' ? ag.vehicle.x : ag.vehicle.z;
    if (coord > 200) ag.dir = -1;
    else if (coord < -200) ag.dir = 1;
    else ag.dir = Math.random() > 0.5 ? 1 : -1;
    ag.turnCooldown = 2.8;
  }

  _isBlockedAhead(v, player) {
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const lookDist = v.halfL + 10.5;

    if (!player.inVehicle && player.alive) {
      const dx = player.x - v.x;
      const dz = player.z - v.z;
      const proj = dx * fwdX + dz * fwdZ;
      const lat = Math.abs(dx * fwdZ - dz * fwdX);
      if (proj > v.halfL && proj < lookDist && lat < v.halfW + 1.2) {
        return { blocked: true, blockedByPlayer: true };
      }
    }

    for (let i = 0; i < this.allVehicles.length; i++) {
      const other = this.allVehicles[i];
      if (other === v) continue;
      const dx = other.x - v.x;
      const dz = other.z - v.z;
      const proj = dx * fwdX + dz * fwdZ;
      const lat = Math.abs(dx * fwdZ - dz * fwdX);
      if (proj > v.halfL + 0.6 && proj < lookDist + other.halfL && lat < v.halfW + other.halfW + 0.6) {
        return { blocked: true, blockedByPlayer: other === player.inVehicle };
      }
    }
    return { blocked: false, blockedByPlayer: false };
  }
}
