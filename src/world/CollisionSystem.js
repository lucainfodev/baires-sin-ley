/**
 * Spatial-hashed AABB collision system for buildings, props, world boundaries,
 * camera occlusion raycasts, and weapon hit detection.
 */
export class CollisionSystem {
  constructor(worldMin = -448, worldMax = 304, cellSize = 32) {
    this.worldMin = worldMin;
    this.worldMax = worldMax;
    this.cellSize = cellSize;
    this.boxes = [];
    this.grid = new Map();

    // Zero-GC scratch buffers & query deduplication stamp
    this._queryBuf = [];
    this._queryStamp = 0;
    this._samples5 = [1, 0.5, 0, -0.5, -1];
    this._samples3 = [1, 0, -1];
    this._circleRes = { x: 0, z: 0, hit: false, normalX: 0, normalZ: 0 };
    this._vehicleRes = { x: 0, z: 0, hit: false, normalX: 0, normalZ: 0 };
  }

  _cellKey(cx, cz) {
    return (cx + 512) * 1024 + (cz + 512);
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
      tag,
      _qStamp: 0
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

    const stamp = ++this._queryStamp;
    const result = this._queryBuf;
    result.length = 0;

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const list = this.grid.get(this._cellKey(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (b._qStamp !== stamp) {
            b._qStamp = stamp;
            result.push(b);
          }
        }
      }
    }
    return result;
  }

  _clampWorld(res, pad) {
    const pierMinZ = 38 + pad;
    const pierMaxZ = 50 - pad;
    const pierMaxX = 328;

    if (res.x > this.worldMax - pad) {
      // Already out on the Puerto Pier: clamp z inside pier rails instead of teleporting x back
      const clampMinZ = Math.max(37.5, pierMinZ);
      const clampMaxZ = Math.min(50.5, pierMaxZ);
      if (res.z < clampMinZ) {
        res.z = clampMinZ;
        res.hit = true;
        res.normalZ = 1;
      } else if (res.z > clampMaxZ) {
        res.z = clampMaxZ;
        res.hit = true;
        res.normalZ = -1;
      }
      if (res.x > pierMaxX) {
        res.x = pierMaxX;
        res.hit = true;
        res.normalX = -1;
      }
      return;
    }

    const eastMax = res.z >= pierMinZ && res.z <= pierMaxZ ? pierMaxX : this.worldMax - pad;
    if (res.x < this.worldMin + pad) {
      res.x = this.worldMin + pad;
      res.hit = true;
      res.normalX = 1;
    } else if (res.x > eastMax) {
      res.x = eastMax;
      res.hit = true;
      res.normalX = -1;
    }
    if (res.z < this.worldMin + pad) {
      res.z = this.worldMin + pad;
      res.hit = true;
      res.normalZ = 1;
    } else if (res.z > this.worldMax - pad) {
      res.z = this.worldMax - pad;
      res.hit = true;
      res.normalZ = -1;
    }
  }

  /**
   * Resolve a 2D circle against static AABBs + world boundaries.
   * Guarantees smooth sliding and zero tunneling/sticking.
   * Allows walking onto the Puerto Pier (z in [38, 50], x up to 328).
   */
  resolveCircle(x, z, radius) {
    const out = this._circleRes;
    out.x = x;
    out.z = z;
    out.hit = false;
    out.normalX = 0;
    out.normalZ = 0;

    const pad = radius + 0.5;

    // Initial clamp before spatial query
    this._clampWorld(out, pad);

    let rx = out.x;
    let rz = out.z;
    let hit = out.hit;
    let normalX = out.normalX;
    let normalZ = out.normalZ;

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

    out.x = rx;
    out.z = rz;
    out.hit = hit;
    out.normalX = normalX;
    out.normalZ = normalZ;

    // Re-apply world boundary clamp AFTER pushout so entities can never be pushed out of bounds
    this._clampWorld(out, pad);

    return out;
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

    // 5 samples for buses/long trucks, 3 samples for standard cars (pre-allocated)
    const sampleFracs = halfL > 3.2 ? this._samples5 : this._samples3;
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

    const out = this._vehicleRes;
    out.x = rx;
    out.z = rz;
    out.hit = hit;
    out.normalX = nx;
    out.normalZ = nz;
    return out;
  }

  /**
   * 3D Raycast against static AABBs (used for camera anti-clipping & gunfire).
   * Returns { hit, distance, x, y, z, box } or null.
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

    const invDx = Math.abs(dx) > 1e-6 ? 1 / dx : Infinity;
    const invDy = Math.abs(dy) > 1e-6 ? 1 / dy : Infinity;
    const invDz = Math.abs(dz) > 1e-6 ? 1 / dz : Infinity;

    for (let i = 0; i < candidates.length; i++) {
      const b = candidates[i];

      let txMin, txMax;
      if (invDx === Infinity) {
        if (ox < b.minX || ox > b.maxX) continue;
        txMin = -Infinity;
        txMax = Infinity;
      } else {
        const t1 = (b.minX - ox) * invDx;
        const t2 = (b.maxX - ox) * invDx;
        txMin = t1 < t2 ? t1 : t2;
        txMax = t1 < t2 ? t2 : t1;
      }

      let tyMin, tyMax;
      if (invDy === Infinity) {
        if (oy < b.minY || oy > b.maxY) continue;
        tyMin = -Infinity;
        tyMax = Infinity;
      } else {
        const t3 = (b.minY - oy) * invDy;
        const t4 = (b.maxY - oy) * invDy;
        tyMin = t3 < t4 ? t3 : t4;
        tyMax = t3 < t4 ? t4 : t3;
      }

      let tzMin, tzMax;
      if (invDz === Infinity) {
        if (oz < b.minZ || oz > b.maxZ) continue;
        tzMin = -Infinity;
        tzMax = Infinity;
      } else {
        const t5 = (b.minZ - oz) * invDz;
        const t6 = (b.maxZ - oz) * invDz;
        tzMin = t5 < t6 ? t5 : t6;
        tzMax = t5 < t6 ? t6 : t5;
      }

      const tmin = Math.max(txMin, tyMin, tzMin);
      const tmax = Math.min(txMax, tyMax, tzMax);

      if (tmax >= 0 && tmin <= tmax) {
        const hitT = tmin >= 0 ? tmin : 0.01;
        if (hitT < closestT) {
          closestT = hitT;
          hitBox = b;
        }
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
