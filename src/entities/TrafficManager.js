import { Vehicle } from './Vehicle.js';
import {
  ROAD_X,
  ROAD_Z,
  AVENUE_IDX,
  getRoadHalfWidth,
  getLaneOffset,
  isSignalIntersection
} from '../world/CityBuilder.js';
import { computeSmartDriveControls, nearestRoadIndex } from './RoadNavigator.js';

/**
 * Upgraded Buenos Aires Traffic AI (v3.5):
 * - Includes SUVs 4×4, Taxis, Sedans, Pickups, Sports, Motos & 3 Colectivos Línea 60
 * - Realistic urban speeds & exact lane-centered street driving (never cuts corners into buildings!)
 * - Obeys ALL 3-color intersection traffic lights & yields to crosswalk/jaywalking pedestrians
 * - Smart Crash Recovery: if bumped, spun, or pushed into a wall/sidewalk, automatically reverses
 *   away from the obstacle and smoothly realigns back onto the proper road lane!
 */
export class TrafficManager {
  constructor(scene, allVehicles) {
    this.scene = scene;
    this.allVehicles = allVehicles;
    this.agents = [];
    this.targetCount = 28;
  }

  spawnInitialTraffic() {
    const types = ['taxi', 'sedan', 'suv', 'moto', 'taxi', 'sedan', 'pickup', 'suv', 'moto', 'sport'];

    // 3 drivable Colectivos Línea 60 cruising Av. 9 de Julio & Av. Corrientes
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
        targetSpeed: 8.5,
        turnCooldown: 2.0,
        honkCooldown: 0,
        stuckTimer: 0,
        reverseTimer: 0,
        reverseSteer: 0.75,
        reverseCooldown: 0,
        keepAvenue: true
      });
    }

    for (let i = 0; i < this.targetCount; i++) {
      const axis = i % 2 === 0 ? 'z' : 'x';
      const roadIdx = 1 + (i % (ROAD_X.length - 2));
      const dir = i % 4 < 2 ? 1 : -1;
      const laneOff = getLaneOffset(roadIdx);
      const crossIdx = 1 + ((i * 3) % (ROAD_Z.length - 2));

      let x, z, yaw;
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
        targetSpeed: type === 'moto' ? 12.0 : type === 'sport' ? 11.5 : 8.2 + (i % 4) * 0.9,
        turnCooldown: 1.8,
        honkCooldown: 0,
        stuckTimer: 0,
        reverseTimer: 0,
        reverseSteer: i % 2 === 0 ? 0.8 : -0.8,
        reverseCooldown: 0,
        keepAvenue: false
      });
    }
  }

  _reacquireNearestLane(ag) {
    const v = ag.vehicle;
    if (ag.keepAvenue) {
      ag.roadIdx = AVENUE_IDX;
      return;
    }

    const bestXi = nearestRoadIndex(v.x, ROAD_X);
    const bestZi = nearestRoadIndex(v.z, ROAD_Z);
    const distX = Math.abs(v.x - ROAD_X[bestXi]);
    const distZ = Math.abs(v.z - ROAD_Z[bestZi]);

    if (distX <= distZ) {
      ag.axis = 'z';
      ag.roadIdx = bestXi;
      ag.dir = Math.cos(v.yaw) >= 0 ? 1 : -1;
      if (v.z > 240) ag.dir = -1;
      if (v.z < -380) ag.dir = 1;
    } else {
      ag.axis = 'x';
      ag.roadIdx = bestZi;
      ag.dir = Math.sin(v.yaw) >= 0 ? 1 : -1;
      if (v.x > 240) ag.dir = -1;
      if (v.x < -380) ag.dir = 1;
    }
    ag.turnCooldown = 2.6;
  }

  update(dt, player, collisions, signalState = 'ns_green', audio = null, pedestrians = [], onCrash = null) {
    const now = performance.now();

    for (let i = this.agents.length - 1; i >= 0; i--) {
      const ag = this.agents[i];
      const v = ag.vehicle;

      if (v.driver === player || v.exploded || v.riderEjected || v.beingJacked) {
        v.isTraffic = false;
        this.agents.splice(i, 1);
        continue;
      }

      // Distance culling & neighborhood recycling keeps 28 cars lively at 60 FPS!
      const distPlayerSq = (v.x - player.x) * (v.x - player.x) + (v.z - player.z) * (v.z - player.z);
      v.mesh.visible = distPlayerSq < 210 * 210;
      if (distPlayerSq > 280 * 280 && !ag.keepAvenue) {
        const arr = ag.axis === 'z' ? ROAD_X : ROAD_Z;
        const pCoord = ag.axis === 'z' ? player.x : player.z;
        let bestIdx = 2;
        let bestScore = Infinity;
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
        ag.reverseTimer = 0;
        ag.stuckTimer = 0;
        v.mesh.position.set(v.x, v.y, v.z);
        continue;
      }

      ag.turnCooldown = Math.max(0, ag.turnCooldown - dt);
      ag.honkCooldown = Math.max(0, ag.honkCooldown - dt);

      // Re-acquire nearest lane right after finishing a smart reverse recovery or getting spun!
      const wasReversing = ag.reverseTimer > 0;
      const laneOff = getLaneOffset(ag.roadIdx);
      let stoppedAtSignal = false;
      let wpX = v.x;
      let wpZ = v.z;

      if (ag.axis === 'z') {
        const laneX = ROAD_X[ag.roadIdx] + (ag.dir > 0 ? -laneOff : laneOff);
        wpX = laneX;
        wpZ = v.z + ag.dir * 16;

        // Obey ALL red & yellow intersection signals cleanly before zebra crosswalk!
        if (signalState !== 'ns_green') {
          for (let j = 1; j < ROAD_Z.length - 1; j++) {
            if (!isSignalIntersection(ag.roadIdx, j)) continue;
            const stopDist = getRoadHalfWidth(j) + 3.0;
            const distToCross = (ROAD_Z[j] - v.z) * ag.dir;
            if (distToCross > stopDist - 1.4 && distToCross < stopDist + 9.5) {
              stoppedAtSignal = true;
              break;
            }
          }
        }

        // Only turn right at the actual intersection center so cars NEVER clip sidewalk corners!
        if (ag.turnCooldown <= 0) {
          const hitEdge = (ag.dir > 0 && v.z > 272) || (ag.dir < 0 && v.z < -412);
          if (hitEdge && ag.keepAvenue) {
            ag.dir = -ag.dir;
            ag.turnCooldown = 3.2;
          } else if (!ag.keepAvenue) {
            const nearCross = this._findNearestRoad(v.z, ROAD_Z, 3.8);
            if (hitEdge || (nearCross !== -1 && Math.random() < 0.28)) {
              const crossIdx = nearCross !== -1 ? nearCross : (ag.dir > 0 ? ROAD_Z.length - 2 : 1);
              this._switchAxis(ag, 'x', crossIdx);
            }
          }
        }
      } else {
        const laneZ = ROAD_Z[ag.roadIdx] + (ag.dir > 0 ? laneOff : -laneOff);
        wpX = v.x + ag.dir * 16;
        wpZ = laneZ;

        if (signalState !== 'ew_green') {
          for (let k = 1; k < ROAD_X.length - 1; k++) {
            if (!isSignalIntersection(k, ag.roadIdx)) continue;
            const stopDist = getRoadHalfWidth(k) + 3.0;
            const distToCross = (ROAD_X[k] - v.x) * ag.dir;
            if (distToCross > stopDist - 1.4 && distToCross < stopDist + 9.5) {
              stoppedAtSignal = true;
              break;
            }
          }
        }

        if (ag.turnCooldown <= 0) {
          const hitEdge = (ag.dir > 0 && v.x > 272) || (ag.dir < 0 && v.x < -412);
          if (hitEdge && ag.keepAvenue) {
            ag.dir = -ag.dir;
            ag.turnCooldown = 3.2;
          } else if (!ag.keepAvenue) {
            const nearCross = this._findNearestRoad(v.x, ROAD_X, 3.8);
            if (hitEdge || (nearCross !== -1 && Math.random() < 0.28)) {
              const crossIdx = nearCross !== -1 ? nearCross : (ag.dir > 0 ? ROAD_X.length - 2 : 1);
              this._switchAxis(ag, 'z', crossIdx);
            }
          }
        }
      }

      // Obelisco roundabout safety curve so traffic never rams the central monument
      if (Math.hypot(wpX, wpZ) < 11.5) {
        const ang = Math.atan2(v.x, v.z) + 0.5;
        wpX = Math.sin(ang) * 14.5;
        wpZ = Math.cos(ang) * 14.5;
      }

      const blockInfo = this._isBlockedAhead(v, player, pedestrians);

      if ((blockInfo.blockedByPlayer || blockInfo.blockedByPed) && ag.honkCooldown <= 0 && audio) {
        if (Math.hypot(player.x - v.x, player.z - v.z) < 28) {
          audio.playHorn(v.type === 'colectivo' || v.type === 'pickup', 0.4);
          ag.honkCooldown = 3.6 + Math.random() * 2;
        }
      }

      // If recently bumped far off-lane, re-acquire nearest valid road lane immediately!
      if (now - v.lastImpactTime < 900) {
        const offDist = ag.axis === 'z' ? Math.abs(v.x - ROAD_X[ag.roadIdx]) : Math.abs(v.z - ROAD_Z[ag.roadIdx]);
        if (offDist > getRoadHalfWidth(ag.roadIdx) + 3.5) {
          this._reacquireNearestLane(ag);
        }
      }

      // Wait politely at red lights or behind moving cars/peds, BUT allow reverse-unstick if jammed into a wall/wreck!
      const blockedByWreck = blockInfo.blockedByWreck;
      const mustStop = (stoppedAtSignal || (blockInfo.blocked && !blockedByWreck)) && ag.reverseTimer <= 0;

      const controls = computeSmartDriveControls(
        dt,
        v,
        ag,
        wpX,
        wpZ,
        ag.targetSpeed,
        collisions,
        {
          mustStop,
          allowReverseUnstick: !mustStop || blockedByWreck
        }
      );

      if (wasReversing && ag.reverseTimer <= 0) {
        this._reacquireNearestLane(ag);
      }

      v.updatePhysics(dt, controls, collisions, onCrash);
    }
  }

  _findNearestRoad(coord, arr, tol = 4.2) {
    for (let i = 1; i < arr.length - 1; i++) {
      if (Math.abs(coord - arr[i]) < tol) return i;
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
    ag.turnCooldown = 3.2;
  }

  _isBlockedAhead(v, player, pedestrians) {
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const lookDist = v.halfL + 9.8;

    if (!player.inVehicle && player.alive) {
      const dx = player.x - v.x;
      const dz = player.z - v.z;
      const proj = dx * fwdX + dz * fwdZ;
      const lat = Math.abs(dx * fwdZ - dz * fwdX);
      if (proj > v.halfL && proj < lookDist && lat < v.halfW + 1.1) {
        return { blocked: true, blockedByPlayer: true, blockedByPed: false, blockedByWreck: false };
      }
    }

    if (pedestrians && pedestrians.length) {
      for (let i = 0; i < pedestrians.length; i++) {
        const p = pedestrians[i];
        if (!p.alive) continue;
        const dx = p.x - v.x;
        const dz = p.z - v.z;
        if (dx * dx + dz * dz > 169) continue;
        const proj = dx * fwdX + dz * fwdZ;
        const lat = Math.abs(dx * fwdZ - dz * fwdX);
        if (proj > v.halfL && proj < v.halfL + 8.0 && lat < v.halfW + 0.95) {
          return { blocked: true, blockedByPlayer: false, blockedByPed: true, blockedByWreck: false };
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
      if (proj > v.halfL + 0.5 && proj < lookDist + other.halfL && lat < v.halfW + other.halfW + 0.55) {
        return {
          blocked: true,
          blockedByPlayer: other === player.inVehicle,
          blockedByPed: false,
          blockedByWreck: !!other.exploded
        };
      }
    }
    return { blocked: false, blockedByPlayer: false, blockedByPed: false, blockedByWreck: false };
  }
}
