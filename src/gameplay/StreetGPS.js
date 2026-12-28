import { ROAD_X, ROAD_Z } from '../world/CityBuilder.js';

/**
 * Lightweight Street-Following GPS Router on the 8x8 Buenos Aires road grid.
 * Produces clean right-angle street waypoints following real avenues/streets
 * (never cutting diagonally across buildings) and computes route distance in meters.
 */
export class StreetGPS {
  constructor() {
    // Reusable path output to keep GC minimal
    this._points = [];
  }

  _nearestRoad(val, roads) {
    let best = roads[0];
    let bestD = Math.abs(val - best);
    for (let i = 1; i < roads.length; i++) {
      const d = Math.abs(val - roads[i]);
      if (d < bestD) {
        bestD = d;
        best = roads[i];
      }
    }
    return best;
  }

  /**
   * Computes a street-following polyline from (sx, sz) to (tx, tz).
   * Returns { points: [{x, z}, ...], distanceMeters: number }.
   */
  computeRoute(sx, sz, tx, tz) {
    const pts = this._points;
    pts.length = 0;

    const directDist = Math.hypot(tx - sx, tz - sz);
    pts.push({ x: sx, z: sz });

    // If very close (< 38m), direct line into courtyard/marker is clearest
    if (directDist < 38) {
      pts.push({ x: tx, z: tz });
      return { points: pts, distanceMeters: Math.round(directDist) };
    }

    const startRoadX = this._nearestRoad(sx, ROAD_X);
    const startRoadZ = this._nearestRoad(sz, ROAD_Z);
    const endRoadX = this._nearestRoad(tx, ROAD_X);
    const endRoadZ = this._nearestRoad(tz, ROAD_Z);

    // Choose whether to travel X-first or Z-first based on whichever road the player is closer to
    const distToXRoad = Math.abs(sx - startRoadX);
    const distToZRoad = Math.abs(sz - startRoadZ);

    if (distToXRoad <= distToZRoad) {
      // Snap onto nearest N-S road, drive along Z to destination's E-W road, then turn along X
      pts.push({ x: startRoadX, z: sz });
      pts.push({ x: startRoadX, z: endRoadZ });
      pts.push({ x: endRoadX, z: endRoadZ });
      pts.push({ x: tx, z: tz });
    } else {
      // Snap onto nearest E-W road, drive along X to destination's N-S road, then turn along Z
      pts.push({ x: sx, z: startRoadZ });
      pts.push({ x: endRoadX, z: startRoadZ });
      pts.push({ x: endRoadX, z: endRoadZ });
      pts.push({ x: tx, z: tz });
    }

    // Calculate total street route length in meters
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }

    return { points: pts, distanceMeters: Math.round(total) };
  }
}
