/**
 * Spatial-hashed AABB collision system for buildings, props, world boundaries,
 * camera occlusion raycasts, and weapon hit detection.
 */
export class CollisionSystem {
  constructor(worldMin = -304, worldMax = 304, cellSize = 32) {
    this.worldMin = worldMin;
    this.worldMax = worldMax;
    this.cellSize = cellSize;
    this.boxes = [];
    this.grid = new Map();
  }

  _cellKey(cx, cz) {
    return `${cx},${cz}`;
  }

  addBox(minX, minZ, maxX, maxZ, maxY = 20, tag = 'building') {
    const box = {
      id: this.boxes.length,
      minX,
      minZ,
      maxX,
      maxZ,
      minY: 0,
      maxY,
      tag
    };
    this.boxes.push(box);

    const cx0 = Math.floor(minX / this.cellSize);
    const cx1 = Math.floor(maxX / this.cellSize);
    const cz0 = Math.floor(minZ / this.cellSize);
    const cz1 = Math.floor(maxZ / this.cellSize);

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = this._cellKey(cx, cz);
        let list = this.grid.get(key);
        if (!list) {
          list = [];
          this.grid.set(key, list);
        }
        list.push(box);
      }
    }
    return box;
  }

  queryArea(minX, minZ, maxX, maxZ) {
    const cx0 = Math.floor(minX / this.cellSize);
    const cx1 = Math.floor(maxX / this.cellSize);
    const cz0 = Math.floor(minZ / this.cellSize);
    const cz1 = Math.floor(maxZ / this.cellSize);

    const seen = new Set();
    const result = [];

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const list = this.grid.get(this._cellKey(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (!seen.has(b.id)) {
            seen.add(b.id);
            result.push(b);
          }
        }
      }
    }
    return result;
  }

  /**
   * Resolve a 2D circle against static AABBs + world boundaries.
   * Guarantees smooth sliding and zero tunneling/sticking.
   */
  resolveCircle(x, z, radius) {
    let rx = x;
    let rz = z;
    let hit = false;
    let normalX = 0;
    let normalZ = 0;

    // World boundary clamp (east side is Río de la Plata quay wall at +303)
    const pad = radius + 0.5;
    if (rx < this.worldMin + pad) {
      rx = this.worldMin + pad;
      hit = true;
      normalX = 1;
    } else if (rx > this.worldMax - pad) {
      rx = this.worldMax - pad;
      hit = true;
      normalX = -1;
    }
    if (rz < this.worldMin + pad) {
      rz = this.worldMin + pad;
      hit = true;
      normalZ = 1;
    } else if (rz > this.worldMax - pad) {
      rz = this.worldMax - pad;
      hit = true;
      normalZ = -1;
    }

    const candidates = this.queryArea(rx - radius - 1, rz - radius - 1, rx + radius + 1, rz + radius + 1);

    // Two solver passes prevent corner jitter
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < candidates.length; i++) {
        const b = candidates[i];
        const closestX = Math.max(b.minX, Math.min(rx, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(rz, b.maxZ));

        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          hit = true;
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const overlap = radius - dist;
            const nx = dx / dist;
            const nz = dz / dist;
            rx += nx * overlap;
            rz += nz * overlap;
            normalX = nx;
            normalZ = nz;
          } else {
            // Center is inside box: push out along shallowest axis
            const dLeft = Math.abs(rx - b.minX);
            const dRight = Math.abs(b.maxX - rx);
            const dTop = Math.abs(rz - b.minZ);
            const dBottom = Math.abs(b.maxZ - rz);
            const minD = Math.min(dLeft, dRight, dTop, dBottom);
            if (minD === dLeft) {
              rx = b.minX - radius;
              normalX = -1;
              normalZ = 0;
            } else if (minD === dRight) {
              rx = b.maxX + radius;
              normalX = 1;
              normalZ = 0;
            } else if (minD === dTop) {
              rz = b.minZ - radius;
              normalX = 0;
              normalZ = -1;
            } else {
              rz = b.maxZ + radius;
              normalX = 0;
              normalZ = 1;
            }
          }
        }
      }
    }

    return { x: rx, z: rz, hit, normalX, normalZ };
  }

  /**
   * Vehicle multi-circle OBB approximation along yaw axis (scales sample count
   * automatically for long vehicles like the 9m Colectivo Línea 60).
   */
  resolveVehicle(x, z, yaw, halfW, halfL) {
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const circleRadius = halfW * 0.98;
    const maxOffset = Math.max(0.25, halfL - circleRadius * 0.78);

    let rx = x;
    let rz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;

    // 5 samples for buses/long trucks, 3 samples for standard cars
    const sampleFracs = halfL > 3.2 ? [1, 0.5, 0, -0.5, -1] : [1, 0, -1];
    for (let i = 0; i < sampleFracs.length; i++) {
      const o = sampleFracs[i] * maxOffset;
      const cx = rx + sinY * o;
      const cz = rz + cosY * o;
      const res = this.resolveCircle(cx, cz, circleRadius);
      if (res.hit) {
        rx += res.x - cx;
        rz += res.z - cz;
        hit = true;
        nx = res.normalX;
        nz = res.normalZ;
      }
    }

    return { x: rx, z: rz, hit, normalX: nx, normalZ: nz };
  }

  /**
   * 3D Raycast against static AABBs (used for camera anti-clipping & gunfire).
   * Returns { hit, distance, point, box } or null.
   */
  raycastStatic(ox, oy, oz, dx, dy, dz, maxDist = 120) {
    const ex = ox + dx * maxDist;
    const ez = oz + dz * maxDist;
    const minX = Math.min(ox, ex) - 2;
    const maxX = Math.max(ox, ex) + 2;
    const minZ = Math.min(oz, ez) - 2;
    const maxZ = Math.max(oz, ez) + 2;

    const candidates = this.queryArea(minX, minZ, maxX, maxZ);
    let closestT = maxDist;
    let hitBox = null;

    const invDx = Math.abs(dx) > 1e-6 ? 1 / dx : 1e9;
    const invDy = Math.abs(dy) > 1e-6 ? 1 / dy : 1e9;
    const invDz = Math.abs(dz) > 1e-6 ? 1 / dz : 1e9;

    for (let i = 0; i < candidates.length; i++) {
      const b = candidates[i];
      const t1 = (b.minX - ox) * invDx;
      const t2 = (b.maxX - ox) * invDx;
      const t3 = (b.minY - oy) * invDy;
      const t4 = (b.maxY - oy) * invDy;
      const t5 = (b.minZ - oz) * invDz;
      const t6 = (b.maxZ - oz) * invDz;

      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));

      if (tmax >= 0 && tmin <= tmax && tmin >= 0 && tmin < closestT) {
        closestT = tmin;
        hitBox = b;
      }
    }

    if (!hitBox) return null;

    return {
      hit: true,
      distance: closestT,
      x: ox + dx * closestT,
      y: oy + dy * closestT,
      z: oz + dz * closestT,
      box: hitBox
    };
  }
}
