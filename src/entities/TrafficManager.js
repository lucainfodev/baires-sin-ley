import { Vehicle } from './Vehicle.js';
import {
  ROAD_X,
  ROAD_Z,
  AVENUE_IDX,
  getRoadHalfWidth,
  getLaneOffset,
  isSignalIntersection
} from '../world/CityBuilder.js';

/**
 * Upgraded Buenos Aires Traffic AI (v3.0):
 * - Includes Colectivos Línea 60, Taxis, Sedans, Pickups, Sports & Motorcycles (Motos 150cc)
 * - Obeys ALL 3-color intersection traffic lights (stops cleanly before zebra crosswalks on Red & Yellow)
 * - Yields to crossing pedestrians and nearby vehicles
 * - Smart Post-Crash Recovery: if rammed, spun, or pushed off-lane, backs up and smoothly
 *   realigns with the nearest road lane to resume clean urban driving!
 */
export class TrafficManager {
  constructor(scene, allVehicles) {
    this.scene = scene;
    this.allVehicles = allVehicles;
    this.agents = [];
    this.targetCount = 28;
  }

  spawnInitialTraffic() {
    const types = ['taxi', 'sedan', 'moto', 'taxi', 'sedan', 'pickup', 'moto', 'sedan', 'sport'];

    // 3 drivable Colectivos Línea 60 cruising Av. 9 de Julio & Av. Corrientes (AVENUE_IDX = 6)
    const busConfigs = [
      { axis: 'z', roadIdx: AVENUE_IDX, dir: 1, x: -9.5, z: -120, yaw: 0 },
      { axis: 'x', roadIdx: AVENUE_IDX, dir: -1, x: 115, z: -9.5, yaw: -Math.PI / 2 },
      { axis: 'z', roadIdx: AVENUE_IDX, dir: -1, x: 9.5, z: 140, yaw: Math.PI }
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
        stuckTimer: 0,
        recoverTimer: 0,
        recoverSteer: 0.7,
        keepAvenue: true
      });
    }

    for (let i = 0; i < this.targetCount; i++) {
      const axis = i % 2 === 0 ? 'z' : 'x';
      // Spread across city, residential & edge of countryside (indices 1..9)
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
        targetSpeed: type === 'moto' ? 14.5 : 10.2 + (i % 4) * 2.0,
        turnCooldown: 1.5,
        honkCooldown: 0,
        stuckTimer: 0,
        recoverTimer: 0,
        recoverSteer: i % 2 === 0 ? 0.75 : -0.75,
        keepAvenue: false
      });
    }
  }

  _reacquireNearestLane(ag) {
    const v = ag.vehicle;
    // Find nearest X road and nearest Z road and lock onto whichever is closer
    let bestXi = 1;
    let bestXd = Infinity;
    for (let i = 1; i < ROAD_X.length - 1; i++) {
      const d = Math.abs(v.x - ROAD_X[i]);
      if (d < bestXd) {
        bestXd = d;
        bestXi = i;
      }
    }
    let bestZi = 1;
    let bestZd = Infinity;
    for (let j = 1; j < ROAD_Z.length - 1; j++) {
      const d = Math.abs(v.z - ROAD_Z[j]);
      if (d < bestZd) {
        bestZd = d;
        bestZi = j;
      }
    }

    if (ag.keepAvenue) {
      if (ag.axis === 'z') ag.roadIdx = AVENUE_IDX;
      else ag.roadIdx = AVENUE_IDX;
      return;
    }

    if (bestXd <= bestZd) {
      ag.axis = 'z';
      ag.roadIdx = bestXi;
      const fwdZ = Math.cos(v.yaw);
      ag.dir = fwdZ >= 0 ? 1 : -1;
      if (v.z > 240) ag.dir = -1;
      if (v.z < -380) ag.dir = 1;
    } else {
      ag.axis = 'x';
      ag.roadIdx = bestZi;
      const fwdX = Math.sin(v.yaw);
      ag.dir = fwdX >= 0 ? 1 : -1;
      if (v.x > 240) ag.dir = -1;
      if (v.x < -380) ag.dir = 1;
    }
    ag.turnCooldown = 2.6;
  }

  update(dt, player, collisions, signalState = 'ns_green', audio = null, pedestrians = []) {
    const now = performance.now();

    for (let i = this.agents.length - 1; i >= 0; i--) {
      const ag = this.agents[i];
      const v = ag.vehicle;

      if (v.driver === player || v.exploded) {
        v.isTraffic = false;
        this.agents.splice(i, 1);
        continue;
      }

      // Distance culling & recycling keeps 28 traffic cars lively near the player at 60 FPS!
      const distPlayerSq = (v.x - player.x) * (v.x - player.x) + (v.z - player.z) * (v.z - player.z);
      v.mesh.visible = distPlayerSq < 210 * 210;
      if (distPlayerSq > 280 * 280 && !ag.keepAvenue) {
        // Relocate distant car to a road ~115m away from the player
        let bestIdx = 2;
        let bestScore = Infinity;
        const arr = ag.axis === 'z' ? ROAD_X : ROAD_Z;
        const pCoord = ag.axis === 'z' ? player.x : player.z;
        for (let r = 1; r < arr.length - 1; r++) {
          const sc = Math.abs(Math.abs(arr[r] - pCoord) - 95);
          if (sc < bestScore) {
            bestScore = sc;
            bestIdx = r;
          }
        }
        ag.roadIdx = bestIdx;
        const lo = getLaneOffset(bestIdx);
        if (ag.axis === 'z') {
          v.x = ROAD_X[bestIdx] + (ag.dir > 0 ? -lo : lo);
          v.z = Math.max(-400, Math.min(260, player.z - ag.dir * 95));
          v.yaw = ag.dir > 0 ? 0 : Math.PI;
        } else {
          v.z = ROAD_Z[bestIdx] + (ag.dir > 0 ? lo : -lo);
          v.x = Math.max(-400, Math.min(260, player.x - ag.dir * 95));
          v.yaw = ag.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        v.vx = 0;
        v.vz = 0;
        v.speed = 0;
        v.mesh.position.set(v.x, v.y, v.z);
      }

      ag.turnCooldown = Math.max(0, ag.turnCooldown - dt);
      ag.honkCooldown = Math.max(0, ag.honkCooldown - dt);

      // Post-crash recovery maneuver: back up cleanly & realign to road lane!
      if (ag.recoverTimer > 0) {
        ag.recoverTimer -= dt;
        v.updatePhysics(
          dt,
          { throttle: -0.78, steer: ag.recoverSteer, handbrake: false },
          collisions
        );
        if (ag.recoverTimer <= 0) {
          this._reacquireNearestLane(ag);
        }
        continue;
      }

      const laneOff = getLaneOffset(ag.roadIdx);
      let desiredYaw = 0;
      let laneError = 0;
      let stoppedAtSignal = false;

      if (ag.axis === 'z') {
        const laneX = ROAD_X[ag.roadIdx] + (ag.dir > 0 ? -laneOff : laneOff);
        desiredYaw = ag.dir > 0 ? 0 : Math.PI;
        laneError = (laneX - v.x) * (ag.dir > 0 ? -1 : 1);

        // Obey ALL red & yellow signals along N-S intersections!
        if (signalState !== 'ns_green') {
          for (let j = 1; j < ROAD_Z.length - 1; j++) {
            if (!isSignalIntersection(ag.roadIdx, j)) continue;
            const stopDist = getRoadHalfWidth(j) + 3.2;
            const distToCross = (ROAD_Z[j] - v.z) * ag.dir;
            // Stop cleanly before the zebra crosswalk (never stop inside the intersection!)
            if (distToCross > stopDist - 1.5 && distToCross < stopDist + 10.5) {
              stoppedAtSignal = true;
              break;
            }
          }
        }

        if (ag.turnCooldown <= 0) {
          const hitEdge = (ag.dir > 0 && v.z > 272) || (ag.dir < 0 && v.z < -412);
          if (hitEdge && ag.keepAvenue) {
            ag.dir = -ag.dir;
            ag.turnCooldown = 3.0;
          } else if (!ag.keepAvenue) {
            const nearCross = this._findNearestRoad(v.z, ROAD_Z);
            if (hitEdge || (nearCross !== -1 && Math.abs(v.z - ROAD_Z[nearCross]) < 5.5 && Math.random() < 0.32)) {
              const crossIdx = nearCross !== -1 ? nearCross : (ag.dir > 0 ? ROAD_Z.length - 2 : 1);
              this._switchAxis(ag, 'x', crossIdx);
            }
          }
        }
      } else {
        const laneZ = ROAD_Z[ag.roadIdx] + (ag.dir > 0 ? laneOff : -laneOff);
        desiredYaw = ag.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        laneError = (laneZ - v.z) * (ag.dir > 0 ? 1 : -1);

        // Obey ALL red & yellow signals along E-W intersections!
        if (signalState !== 'ew_green') {
          for (let k = 1; k < ROAD_X.length - 1; k++) {
            if (!isSignalIntersection(k, ag.roadIdx)) continue;
            const stopDist = getRoadHalfWidth(k) + 3.2;
            const distToCross = (ROAD_X[k] - v.x) * ag.dir;
            if (distToCross > stopDist - 1.5 && distToCross < stopDist + 10.5) {
              stoppedAtSignal = true;
              break;
            }
          }
        }

        if (ag.turnCooldown <= 0) {
          const hitEdge = (ag.dir > 0 && v.x > 272) || (ag.dir < 0 && v.x < -412);
          if (hitEdge && ag.keepAvenue) {
            ag.dir = -ag.dir;
            ag.turnCooldown = 3.0;
          } else if (!ag.keepAvenue) {
            const nearCross = this._findNearestRoad(v.x, ROAD_X);
            if (hitEdge || (nearCross !== -1 && Math.abs(v.x - ROAD_X[nearCross]) < 5.5 && Math.random() < 0.32)) {
              const crossIdx = nearCross !== -1 ? nearCross : (ag.dir > 0 ? ROAD_X.length - 2 : 1);
              this._switchAxis(ag, 'z', crossIdx);
            }
          }
        }
      }

      // Smooth steering back onto lane center
      const aimYaw = desiredYaw + Math.max(-0.58, Math.min(0.58, laneError * 0.11));
      let angleDiff = aimYaw - v.yaw;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      const steer = Math.max(-1, Math.min(1, -angleDiff * 2.4));
      const blockInfo = this._isBlockedAhead(v, player, pedestrians);

      // Honk when player or jaywalker blocks the lane
      if ((blockInfo.blockedByPlayer || blockInfo.blockedByPed) && ag.honkCooldown <= 0 && audio) {
        const distPlayer = Math.hypot(player.x - v.x, player.z - v.z);
        if (distPlayer < 28) {
          audio.playHorn(v.type === 'colectivo' || v.type === 'pickup', 0.42);
          ag.honkCooldown = 3.6 + Math.random() * 2;
        }
      }

      // Detect post-crash spinout or off-road wedging -> trigger clean recovery!
      const recentlyHit = now - v.lastImpactTime < 1400;
      const severelyMisaligned = Math.abs(angleDiff) > 1.25 || Math.abs(laneError) > 12;
      if (recentlyHit && severelyMisaligned) {
        this._reacquireNearestLane(ag);
      }

      const mustStop = blockInfo.blocked || stoppedAtSignal;
      if (!mustStop && Math.abs(v.speed) < 0.85) {
        ag.stuckTimer += dt;
        if (ag.stuckTimer > 1.35) {
          ag.stuckTimer = 0;
          ag.recoverTimer = 0.95;
          ag.recoverSteer = laneError >= 0 ? -0.8 : 0.8;
          continue;
        }
      } else {
        ag.stuckTimer = Math.max(0, ag.stuckTimer - dt * 1.5);
      }

      let throttle = 0;
      if (mustStop) {
        throttle = v.speed > 0.5 ? -1 : 0;
      } else {
        // Slow down cleanly while realigning after a bump or turn
        const alignScale = Math.abs(angleDiff) > 0.45 ? 0.45 : 1.0;
        const desiredSpd = ag.targetSpeed * alignScale;
        if (v.speed < desiredSpd) throttle = 0.68;
      }

      v.updatePhysics(dt, { throttle, steer, handbrake: mustStop && v.speed > 1.8 }, collisions);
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
    if (coord > 210) ag.dir = -1;
    else if (coord < -350) ag.dir = 1;
    else ag.dir = Math.random() > 0.5 ? 1 : -1;
    ag.turnCooldown = 2.8;
  }

  _isBlockedAhead(v, player, pedestrians) {
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const lookDist = v.halfL + 10.5;

    if (!player.inVehicle && player.alive) {
      const dx = player.x - v.x;
      const dz = player.z - v.z;
      const proj = dx * fwdX + dz * fwdZ;
      const lat = Math.abs(dx * fwdZ - dz * fwdX);
      if (proj > v.halfL && proj < lookDist && lat < v.halfW + 1.2) {
        return { blocked: true, blockedByPlayer: true, blockedByPed: false };
      }
    }

    // Yield to pedestrians crossing the street (crosswalk or jaywalking!)
    if (pedestrians && pedestrians.length) {
      for (let i = 0; i < pedestrians.length; i++) {
        const p = pedestrians[i];
        if (!p.alive) continue;
        const dx = p.x - v.x;
        const dz = p.z - v.z;
        if (dx * dx + dz * dz > 196) continue;
        const proj = dx * fwdX + dz * fwdZ;
        const lat = Math.abs(dx * fwdZ - dz * fwdX);
        if (proj > v.halfL && proj < v.halfL + 8.5 && lat < v.halfW + 1.0) {
          return { blocked: true, blockedByPlayer: false, blockedByPed: true };
        }
      }
    }

    for (let i = 0; i < this.allVehicles.length; i++) {
      const other = this.allVehicles[i];
      if (other === v) continue;
      const dx = other.x - v.x;
      const dz = other.z - v.z;
      const proj = dx * fwdX + dz * fwdZ;
      const lat = Math.abs(dx * fwdZ - dz * fwdX);
      if (proj > v.halfL + 0.6 && proj < lookDist + other.halfL && lat < v.halfW + other.halfW + 0.65) {
        return { blocked: true, blockedByPlayer: other === player.inVehicle, blockedByPed: false };
      }
    }
    return { blocked: false, blockedByPlayer: false, blockedByPed: false };
  }
}
