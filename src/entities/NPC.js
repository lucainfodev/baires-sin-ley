import * as THREE from 'three';
import { ROAD_X, ROAD_Z, getRoadHalfWidth, WORLD_MIN, WORLD_MAX } from '../world/CityBuilder.js';

const TORSO_GEO = new THREE.BoxGeometry(0.48, 0.68, 0.28);
const HEAD_GEO = new THREE.BoxGeometry(0.3, 0.32, 0.3);
const LIMB_GEO = new THREE.BoxGeometry(0.16, 0.64, 0.16);
const SKIN_MAT = new THREE.MeshStandardMaterial({ color: 0xd0a282, roughness: 0.78 });
const DARK_PANTS_MAT = new THREE.MeshStandardMaterial({ color: 0x1d222b, roughness: 0.85 });
const ENEMY_GUN_MAT = new THREE.MeshStandardMaterial({ color: 0x191b1f, metalness: 0.7 });

const CIV_COAT_COLORS = [0x3d4854, 0x52453b, 0x2d3f37, 0x4b3b4c, 0x5c5c5c, 0x2a3547];

/**
 * Single Pedestrian or Hostile Armed Thug (Matón).
 */
export class NPC {
  constructor(scene, x, z, isHostile = false) {
    this.scene = scene;
    this.x = x;
    this.y = 0.28;
    this.z = z;
    this.yaw = Math.random() * Math.PI * 2;
    this.radius = 0.48;

    this.isHostile = isHostile;
    this.alive = true;
    this.hp = isHostile ? 95 : 40;
    this.fleeTimer = 0;
    this.fleeDirX = 0;
    this.fleeDirZ = 0;

    this.walkCycle = Math.random() * 6;
    this.dirTimer = 1 + Math.random() * 4;
    this.walkDirX = Math.sin(this.yaw);
    this.walkDirZ = Math.cos(this.yaw);

    // Hostile combat state
    this.fireCooldown = 0.6 + Math.random() * 0.8;
    this.deathTimer = 0;
    this.homeX = x;
    this.homeZ = z;

    this.mesh = this._buildMesh();
    this.mesh.position.set(this.x, this.y, this.z);
    this.scene.add(this.mesh);
  }

  _buildMesh() {
    const g = new THREE.Group();
    const coatHex = this.isHostile
      ? 0xb8222a // Distinct red jacket for hostile thugs
      : CIV_COAT_COLORS[Math.floor(Math.random() * CIV_COAT_COLORS.length)];

    this.coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.68, metalness: 0.1 });

    // Subtle ground contact shadow
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.48, 10),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    g.add(shadow);

    const torso = new THREE.Mesh(TORSO_GEO, this.coatMat);
    torso.position.y = 1.12;
    torso.castShadow = true;
    g.add(torso);

    const head = new THREE.Mesh(HEAD_GEO, SKIN_MAT);
    head.position.y = 1.66;
    g.add(head);

    const hair = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.11, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x1b1613, roughness: 0.9 })
    );
    hair.position.set(0, 1.81, -0.02);
    g.add(hair);

    this.leftLeg = new THREE.Mesh(LIMB_GEO, DARK_PANTS_MAT);
    this.leftLeg.position.set(-0.13, 0.45, 0);
    this.rightLeg = new THREE.Mesh(LIMB_GEO, DARK_PANTS_MAT);
    this.rightLeg.position.set(0.13, 0.45, 0);
    g.add(this.leftLeg, this.rightLeg);

    this.rightArm = new THREE.Mesh(LIMB_GEO, this.coatMat);
    this.rightArm.position.set(0.32, 1.12, 0);
    g.add(this.rightArm);

    if (this.isHostile) {
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.36), ENEMY_GUN_MAT);
      gun.position.set(0.32, 1.24, 0.28);
      g.add(gun);

      // HDR glowing floating red diamond indicator over hostile mission enemies
      const marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 0.3, 0.3) })
      );
      marker.position.y = 2.45;
      this.hostileMarker = marker;
      g.add(marker);
    }

    return g;
  }

  fleeFrom(srcX, srcZ, duration = 6.0) {
    if (!this.alive || this.isHostile) return;
    const dx = this.x - srcX;
    const dz = this.z - srcZ;
    const d = Math.hypot(dx, dz) || 1;
    this.fleeDirX = dx / d;
    this.fleeDirZ = dz / d;
    this.fleeTimer = Math.max(this.fleeTimer, duration);
  }

  takeDamage(amount) {
    if (!this.alive) return false;
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.deathTimer = 10;
      // Fall flat on the pavement
      this.mesh.rotation.x = Math.PI / 2;
      this.mesh.position.y = 0.42;
      if (this.hostileMarker) this.hostileMarker.visible = false;
      return true; // killed
    }
    return false;
  }

  update(dt, player, collisions, vehicles, onHostileShoot, onRunOver) {
    if (!this.alive) {
      this.deathTimer -= dt;
      return;
    }

    if (this.hostileMarker) {
      this.hostileMarker.rotation.y += dt * 3;
    }

    // Check if run over by a fast-moving vehicle
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.exploded) continue;
      const spd = Math.hypot(v.vx, v.vz);
      if (spd < 5.5) continue;
      const dx = this.x - v.x;
      const dz = this.z - v.z;
      const hitR = v.halfW + 0.75;
      if (dx * dx + dz * dz < hitR * hitR) {
        this.takeDamage(200);
        if (onRunOver) onRunOver(this, v);
        return;
      }
    }

    if (this.isHostile) {
      this._updateHostile(dt, player, collisions, onHostileShoot);
    } else {
      this._updateCivilian(dt, collisions);
    }

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
  }

  _updateCivilian(dt, collisions) {
    let speed = 2.1;
    let mx = this.walkDirX;
    let mz = this.walkDirZ;

    if (this.fleeTimer > 0) {
      this.fleeTimer -= dt;
      speed = 6.4;
      mx = this.fleeDirX;
      mz = this.fleeDirZ;
    } else {
      this.dirTimer -= dt;
      if (this.dirTimer <= 0) {
        // Choose cardinal sidewalk direction
        const dirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1]
        ];
        const pick = dirs[Math.floor(Math.random() * dirs.length)];
        this.walkDirX = pick[0];
        this.walkDirZ = pick[1];
        this.dirTimer = 3.5 + Math.random() * 5.5;
      }
    }

    this.x += mx * speed * dt;
    this.z += mz * speed * dt;

    const res = collisions.resolveCircle(this.x, this.z, this.radius);
    this.x = res.x;
    this.z = res.z;
    if (res.hit) {
      // Turn away from obstacle
      this.walkDirX = res.normalX !== 0 ? res.normalX : -this.walkDirZ;
      this.walkDirZ = res.normalZ !== 0 ? res.normalZ : this.walkDirX;
      if (this.fleeTimer > 0) {
        this.fleeDirX = this.walkDirX;
        this.fleeDirZ = this.walkDirZ;
      }
    }

    this.yaw = Math.atan2(mx, mz);
    this.walkCycle += dt * (this.fleeTimer > 0 ? 13 : 6);
    const swing = Math.sin(this.walkCycle) * 0.45;
    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;
  }

  _updateHostile(dt, player, collisions, onHostileShoot) {
    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz) || 1;
    this.yaw = Math.atan2(dx, dz);

    // Strafe / advance if player is within 52m
    if (dist < 52 && dist > 11) {
      const step = 3.3 * dt;
      this.x += (dx / dist) * step;
      this.z += (dz / dist) * step;
      const res = collisions.resolveCircle(this.x, this.z, this.radius);
      this.x = res.x;
      this.z = res.z;

      this.walkCycle += dt * 7;
      const swing = Math.sin(this.walkCycle) * 0.4;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    } else {
      this.leftLeg.rotation.x *= 0.85;
      this.rightLeg.rotation.x *= 0.85;
    }

    // Shoot at player if within 42m and line of sight is unobstructed
    this.fireCooldown -= dt;
    if (dist < 42 && this.fireCooldown <= 0 && player.alive) {
      const blocked = collisions.raycastStatic(
        this.x,
        1.45,
        this.z,
        dx / dist,
        0,
        dz / dist,
        dist - 0.8
      );
      if (!blocked) {
        this.fireCooldown = 1.05 + Math.random() * 0.65;
        if (onHostileShoot) onHostileShoot(this, player);
      } else {
        this.fireCooldown = 0.4;
      }
    }
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.coatMat.dispose();
  }
}

/**
 * Manages ambient sidewalk pedestrians + mission hostile NPCs.
 */
export class NPCManager {
  constructor(scene) {
    this.scene = scene;
    this.civilians = [];
    this.hostiles = [];
    this.maxCivilians = 34;
  }

  spawnInitialCivilians() {
    this.clearCivilians();
    for (let i = 0; i < this.maxCivilians; i++) {
      const pt = this._randomSidewalkPoint();
      this.civilians.push(new NPC(this.scene, pt.x, pt.z, false));
    }
  }

  _randomSidewalkPoint() {
    // Pick a road edge (sidewalk apron just outside road bounds)
    const rxIdx = 1 + Math.floor(Math.random() * (ROAD_X.length - 2));
    const rzIdx = 1 + Math.floor(Math.random() * (ROAD_Z.length - 2));
    const side = Math.random() > 0.5 ? 1 : -1;
    const x = ROAD_X[rxIdx] + side * (getRoadHalfWidth(rxIdx) + 2.2);
    const z = ROAD_Z[rzIdx] + (Math.random() - 0.5) * 44;
    return {
      x: Math.max(WORLD_MIN + 8, Math.min(WORLD_MAX - 8, x)),
      z: Math.max(WORLD_MIN + 8, Math.min(WORLD_MAX - 8, z))
    };
  }

  spawnHostiles(positions) {
    this.clearHostiles();
    for (const p of positions) {
      this.hostiles.push(new NPC(this.scene, p.x, p.z, true));
    }
    return this.hostiles;
  }

  clearHostiles() {
    for (const h of this.hostiles) h.dispose();
    this.hostiles = [];
  }

  clearCivilians() {
    for (const c of this.civilians) c.dispose();
    this.civilians = [];
  }

  alertPanic(x, z, radius = 36) {
    const rSq = radius * radius;
    for (let i = 0; i < this.civilians.length; i++) {
      const c = this.civilians[i];
      if (!c.alive) continue;
      const dx = c.x - x;
      const dz = c.z - z;
      if (dx * dx + dz * dz < rSq) {
        c.fleeFrom(x, z, 7.0);
      }
    }
  }

  getAllLivingNPCs() {
    const out = [];
    for (let i = 0; i < this.hostiles.length; i++) {
      if (this.hostiles[i].alive) out.push(this.hostiles[i]);
    }
    for (let i = 0; i < this.civilians.length; i++) {
      if (this.civilians[i].alive) out.push(this.civilians[i]);
    }
    return out;
  }

  update(dt, player, collisions, vehicles, onHostileShoot, onRunOver) {
    // Update civilians and recycle dead/far ones
    for (let i = this.civilians.length - 1; i >= 0; i--) {
      const c = this.civilians[i];
      c.update(dt, player, collisions, vehicles, null, onRunOver);

      if (!c.alive && c.deathTimer <= 0) {
        c.dispose();
        const pt = this._randomSidewalkPoint();
        this.civilians[i] = new NPC(this.scene, pt.x, pt.z, false);
      }
    }

    for (let i = 0; i < this.hostiles.length; i++) {
      this.hostiles[i].update(dt, player, collisions, vehicles, onHostileShoot, onRunOver);
    }
  }
}
