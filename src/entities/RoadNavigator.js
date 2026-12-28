import { ROAD_X, ROAD_Z, getRoadHalfWidth, getLaneOffset } from '../world/CityBuilder.js';

/**
 * Shared Buenos Aires Street-Grid Pathfinder & Smart Collision-Recovery AI (v3.5).
 * Ensures Traffic, Police, Ambulances, and Firetrucks:
 * - Follow actual city streets & right-hand lanes instead of driving blindly into buildings!
 * - Respect corner turning speeds so they don't overshoot intersections into walls.
 * - Allow emergency vehicles to mount sidewalks ONLY in urgent final meters or gridlock bypass.
 * - Immediately execute smart clearance-checked REVERSE + steer-out whenever hitting an obstacle,
 *   then smoothly rejoin the nearest road lane!
 */

export function nearestRoadIndex(val, roadArr, minIdx = 1, maxIdx = roadArr.length - 2) {
  let best = minIdx;
  let bestD = Infinity;
  for (let i = minIdx; i <= maxIdx; i++) {
    const d = Math.abs(val - roadArr[i]);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/**
 * Computes the next clean street-following waypoint from vehicle `v` to destination `(tx, tz)`.
 * Never cuts diagonally across building blocks; navigates around the Obelisco roundabout cleanly!
 */
export function computeStreetWaypoint(v, tx, tz, collisions, allowUrgentSidewalk = false) {
  const dx = tx - v.x;
  const dz = tz - v.z;
  const dist = Math.hypot(dx, dz) || 1;

  // Urgent close-range direct approach (lets Police / Ambulance / Firetruck pull onto curb/sidewalk if clear!)
  const directRange = allowUrgentSidewalk ? 30 : 18;
  if (dist < directRange) {
    const blocked = collisions.raycastStatic(v.x, 1.0, v.z, dx / dist, 0, dz / dist, Math.max(0.5, dist - 2.0));
    if (!blocked) {
      return { x: tx, z: tz, isDirect: true };
    }
  }

  const curXi = nearestRoadIndex(v.x, ROAD_X);
  const curZi = nearestRoadIndex(v.z, ROAD_Z);
  const dstXi = nearestRoadIndex(tx, ROAD_X);
  const dstZi = nearestRoadIndex(tz, ROAD_Z);

  const distToXRoad = Math.abs(v.x - ROAD_X[curXi]);
  const distToZRoad = Math.abs(v.z - ROAD_Z[curZi]);
  const xHalf = getRoadHalfWidth(curXi);
  const zHalf = getRoadHalfWidth(curZi);

  const onXRoad = distToXRoad <= xHalf + 2.5;
  const onZRoad = distToZRoad <= zHalf + 2.5;

  // 1. If knocked off the road (e.g. onto sidewalk/plaza/courtyard), steer back onto closest road first!
  if (!onXRoad && !onZRoad) {
    if (distToXRoad <= distToZRoad) {
      const dirZ = tz >= v.z ? 1 : -1;
      const lo = getLaneOffset(curXi);
      return { x: ROAD_X[curXi] + (dirZ > 0 ? -lo : lo), z: v.z + dirZ * 10, isDirect: false };
    } else {
      const dirX = tx >= v.x ? 1 : -1;
      const lo = getLaneOffset(curZi);
      return { x: v.x + dirX * 10, z: ROAD_Z[curZi] + (dirX > 0 ? lo : -lo), isDirect: false };
    }
  }

  // 2. Follow street grid along current road toward target cross-street!
  const preferZAxis =
    (onXRoad && !onZRoad) ||
    (onXRoad && onZRoad && Math.abs(tz - v.z) >= Math.abs(tx - v.x));

  let wx, wz;
  if (preferZAxis) {
    // Traveling North/South along ROAD_X[curXi] toward ROAD_Z[dstZi]
    const targetZ = Math.abs(v.z - ROAD_Z[dstZi]) > 14 ? ROAD_Z[dstZi] : tz;
    const dirZ = targetZ >= v.z ? 1 : -1;
    const lo = getLaneOffset(curXi);
    wx = ROAD_X[curXi] + (dirZ > 0 ? -lo : lo);
    wz = v.z + Math.sign(targetZ - v.z) * Math.min(28, Math.abs(targetZ - v.z));
    // If already aligned with destination's cross street, turn onto E-W street!
    if (Math.abs(v.z - ROAD_Z[dstZi]) <= 13 && Math.abs(tx - v.x) > 12) {
      const dirX = tx >= v.x ? 1 : -1;
      const loZ = getLaneOffset(dstZi);
      wx = v.x + dirX * Math.min(28, Math.abs(tx - v.x));
      wz = ROAD_Z[dstZi] + (dirX > 0 ? loZ : -loZ);
    }
  } else {
    // Traveling East/West along ROAD_Z[curZi] toward ROAD_X[dstXi]
    const targetX = Math.abs(v.x - ROAD_X[dstXi]) > 14 ? ROAD_X[dstXi] : tx;
    const dirX = targetX >= v.x ? 1 : -1;
    const lo = getLaneOffset(curZi);
    wx = v.x + Math.sign(targetX - v.x) * Math.min(28, Math.abs(targetX - v.x));
    wz = ROAD_Z[curZi] + (dirX > 0 ? lo : -lo);
    if (Math.abs(v.x - ROAD_X[dstXi]) <= 13 && Math.abs(tz - v.z) > 12) {
      const dirZ = tz >= v.z ? 1 : -1;
      const loX = getLaneOffset(dstXi);
      wx = ROAD_X[dstXi] + (dirZ > 0 ? -loX : loX);
      wz = v.z + dirZ * Math.min(28, Math.abs(tz - v.z));
    }
  }

  // 3. Avoid cutting through the Obelisco roundabout island at (0, 0)!
  if (Math.hypot(wx, wz) < 11.5) {
    const ang = Math.atan2(v.x, v.z) + 0.55;
    wx = Math.sin(ang) * 14.5;
    wz = Math.cos(ang) * 14.5;
  }

  return { x: wx, z: wz, isDirect: false };
}

/**
 * Picks the clearest steering side for reversing out of a building/wall/car collision.
 */
export function pickSmartReverseSteer(v, collisions) {
  const leftHit = collisions.raycastStatic(
    v.x, 1.0, v.z,
    Math.sin(v.yaw + 0.65), 0, Math.cos(v.yaw + 0.65),
    12
  );
  const rightHit = collisions.raycastStatic(
    v.x, 1.0, v.z,
    Math.sin(v.yaw - 0.65), 0, Math.cos(v.yaw - 0.65),
    12
  );
  const leftDist = leftHit ? leftHit.distance : 14;
  const rightDist = rightHit ? rightHit.distance : 14;
  // When reversing, steer sign flips yaw opposite to forward; turn rear toward the tighter side so nose swings to open space!
  return leftDist > rightDist ? -0.85 : 0.85;
}

/**
 * Multi-ray obstacle-aware steering + automatic smart reverse recovery for any AI vehicle!
 * Returns `{ throttle, steer, handbrake }`.
 */
export function computeSmartDriveControls(dt, v, navState, wx, wz, desiredSpeed, collisions, opts = {}) {
  const {
    wobble = 0,
    allowHandbrakeDrift = false,
    allowReverseUnstick = true,
    mustStop = false
  } = opts;

  if (navState.reverseTimer === undefined) navState.reverseTimer = 0;
  if (navState.reverseSteer === undefined) navState.reverseSteer = 0.8;
  if (navState.stuckTimer === undefined) navState.stuckTimer = 0;
  if (navState.reverseCooldown === undefined) navState.reverseCooldown = 0;
  navState.reverseCooldown = Math.max(0, navState.reverseCooldown - dt);

  // 1. Active Smart Reverse Maneuver (backs away from building/car & aims back toward road!)
  if (navState.reverseTimer > 0) {
    navState.reverseTimer -= dt;
    // Check if something is directly behind us while reversing; stop reverse early if rear is blocked
    const rearBlocked = collisions.raycastStatic(
      v.x, 1.0, v.z,
      -Math.sin(v.yaw), 0, -Math.cos(v.yaw),
      v.halfL + 1.8
    );
    if (rearBlocked && navState.reverseTimer < 0.75) {
      navState.reverseTimer = 0;
    } else {
      return { throttle: -0.82, steer: navState.reverseSteer, handbrake: false };
    }
  }

  if (mustStop) {
    navState.stuckTimer = Math.max(0, navState.stuckTimer - dt * 2);
    return { throttle: v.speed > 0.6 ? -1 : 0, steer: 0, handbrake: v.speed > 1.8 };
  }

  // 2. Detect Wall Slam or Prolonged Stuck -> trigger Smart Reverse automatically!
  if (allowReverseUnstick && navState.reverseCooldown <= 0) {
    const now = performance.now();
    const frontWallHit = collisions.raycastStatic(
      v.x, 1.0, v.z,
      Math.sin(v.yaw), 0, Math.cos(v.yaw),
      v.halfL + 1.35
    );
    const justSlammed = now - v.lastImpactTime < 350 && Math.abs(v.speed) < 2.2 && frontWallHit;
    if (justSlammed) {
      navState.stuckTimer = 0;
      navState.reverseTimer = 1.15;
      navState.reverseCooldown = 2.0;
      navState.reverseSteer = pickSmartReverseSteer(v, collisions);
      return { throttle: -0.82, steer: navState.reverseSteer, handbrake: false };
    }

    if (Math.abs(v.speed) < 1.15) {
      navState.stuckTimer += dt;
      if (navState.stuckTimer > 0.78) {
        navState.stuckTimer = 0;
        navState.reverseTimer = 1.25;
        navState.reverseCooldown = 2.1;
        navState.reverseSteer = pickSmartReverseSteer(v, collisions);
        return { throttle: -0.82, steer: navState.reverseSteer, handbrake: false };
      }
    } else {
      navState.stuckTimer = Math.max(0, navState.stuckTimer - dt * 1.5);
    }
  }

  // 3. Target Yaw + 5-Ray Proactive Obstacle Avoidance!
  let desiredYaw = Math.atan2(wx - v.x, wz - v.z);
  const lookAhead = Math.min(18, Math.max(8, Math.abs(v.speed) * 0.75 + v.halfL));

  const hitC = collisions.raycastStatic(v.x, 1.0, v.z, Math.sin(v.yaw), 0, Math.cos(v.yaw), lookAhead);
  const hitL1 = collisions.raycastStatic(v.x, 1.0, v.z, Math.sin(v.yaw + 0.4), 0, Math.cos(v.yaw + 0.4), lookAhead * 0.85);
  const hitR1 = collisions.raycastStatic(v.x, 1.0, v.z, Math.sin(v.yaw - 0.4), 0, Math.cos(v.yaw - 0.4), lookAhead * 0.85);

  if (hitC || hitL1 || hitR1) {
    const dL = hitL1 ? hitL1.distance : lookAhead;
    const dR = hitR1 ? hitR1.distance : lookAhead;
    if (hitC && hitC.distance < v.halfL + 3.2) {
      // Very close to a wall: steer decisively toward the open side
      desiredYaw = v.yaw + (dL >= dR ? 0.95 : -0.95);
    } else {
      // Gentle avoidance bias away from closer wall/corner
      const avoidBias = ((dL - dR) / lookAhead) * 0.85;
      desiredYaw += avoidBias;
    }
  }

  let diff = desiredYaw - v.yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  const absDiff = Math.abs(diff);
  const steer = Math.max(-1, Math.min(1, -diff * 2.25 + wobble));

  // Corner-aware speed limiting so AI takes 90-degree city corners cleanly without slamming buildings!
  let targetSpd = desiredSpeed;
  if (absDiff > 0.35) {
    targetSpd *= Math.max(0.32, 1.0 - (absDiff - 0.35) * 0.65);
  }
  if (hitC && hitC.distance < 8.5) {
    targetSpd *= 0.45;
  }

  let throttle = 0;
  if (v.speed < targetSpd - 0.4) {
    throttle = Math.min(1.0, 0.35 + (targetSpd - v.speed) * 0.14);
  } else if (v.speed > targetSpd + 2.5) {
    throttle = -0.65;
  }

  const handbrake = allowHandbrakeDrift && absDiff > 0.92 && v.speed > 12;
  return { throttle, steer, handbrake };
}
