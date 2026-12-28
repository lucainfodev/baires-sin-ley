import * as THREE from 'three';
import { ROAD_X, ROAD_Z, getRoadHalfWidth, WORLD_MIN, WORLD_MAX } from '../world/CityBuilder.js';

// Shared smooth high-poly geometries reused across ALL NPCs (zero per-NPC geometry allocation!)
const TORSO_GEO = new THREE.CylinderGeometry(0.21, 0.18, 0.62, 12);
TORSO_GEO.scale(1.12, 1, 0.68);
const TRENCH_SKIRT_GEO = new THREE.CylinderGeometry(0.21, 0.25, 0.34, 12);
TRENCH_SKIRT_GEO.scale(1.1, 1, 0.72);
const SHOULDER_GEO = new THREE.CapsuleGeometry(0.092, 0.38, 6, 10);
SHOULDER_GEO.rotateZ(Math.PI / 2);
const HEAD_GEO = new THREE.SphereGeometry(0.145, 14, 12);
HEAD_GEO.scale(0.88, 1.05, 0.94);
const HAIR_GEO = new THREE.SphereGeometry(0.152, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
HAIR_GEO.scale(0.92, 1.03, 0.98);
const NECK_GEO = new THREE.CylinderGeometry(0.062, 0.072, 0.12, 8);
const ARM_GEO = new THREE.CapsuleGeometry(0.062, 0.42, 6, 10);
const HAND_GEO = new THREE.SphereGeometry(0.048, 8, 8);
const LEG_GEO = new THREE.CapsuleGeometry(0.078, 0.56, 6, 10);
const SHOE_GEO = new THREE.CapsuleGeometry(0.056, 0.12, 5, 8);
SHOE_GEO.rotateX(Math.PI / 2);
const SHADOW_GEO = new THREE.CircleGeometry(0.48, 12);
SHADOW_GEO.rotateX(-Math.PI / 2);

const SHADOW_MAT = new THREE.MeshBasicMaterial({
  color: 0x000000,
  transparent: true,
  opacity: 0.38,
  depthWrite: false
});
const SKIN_MATS = [
  new THREE.MeshStandardMaterial({ color: 0xd4a684, roughness: 0.74 }),
  new THREE.MeshStandardMaterial({ color: 0xc4906c, roughness: 0.74 }),
  new THREE.MeshStandardMaterial({ color: 0xe0b999, roughness: 0.74 })
];
const HAIR_MATS = [
  new THREE.MeshStandardMaterial({ color: 0x181412, roughness: 0.9 }),
  new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.9 }),
  new THREE.MeshStandardMaterial({ color: 0x5c5854, roughness: 0.9 })
];
const PANTS_MATS = [
  new THREE.MeshStandardMaterial({ color: 0x1c2533, roughness: 0.86 }),
  new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.86 }),
  new THREE.MeshStandardMaterial({ color: 0x3b352e, roughness: 0.86 })
];
const SHOE_MAT = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.78 });
const ENEMY_GUN_MAT = new THREE.MeshStandardMaterial({ color: 0x1b1f24, metalness: 0.75, roughness: 0.32 });

const CIV_COAT_COLORS = [0x3d4854, 0x59483c, 0x2b453a, 0x4f3b52, 0x62656b, 0x2a3b52, 0x6b473a];

/**
 * Upgraded Smooth-Silhouette Pedestrian or Hostile Armed Thug (Matón).
 * Uses rounded Capsule/Sphere human anatomy with varied Porteño outfits (trenchcoats, jackets, sweaters).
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
      ? 0xb8222a
      : CIV_COAT_COLORS[Math.floor(Math.random() * CIV_COAT_COLORS.length)];
    const skinMat = SKIN_MATS[Math.floor(Math.random() * SKIN_MATS.length)];
    const hairMat = HAIR_MATS[Math.floor(Math.random() * HAIR_MATS.length)];
    const pantsMat = PANTS_MATS[Math.floor(Math.random() * PANTS_MATS.length)];
    const isTrench = !this.isHostile && Math.random() > 0.55;

    this.coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.64, metalness: 0.1 });

    const shadow = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
    shadow.position.y = 0.03;
    g.add(shadow);

    // Smooth torso, shoulders & optional long Porteño coat skirt
    const torso = new THREE.Mesh(TORSO_GEO, this.coatMat);
    torso.position.y = 1.18;
    torso.castShadow = true;
    const shoulders = new THREE.Mesh(SHOULDER_GEO, this.coatMat);
    shoulders.position.y = 1.44;
    g.add(torso, shoulders);

    if (isTrench) {
      const skirt = new THREE.Mesh(TRENCH_SKIRT_GEO, this.coatMat);
      skirt.position.y = 0.82;
      g.add(skirt);
    }

    // Neck + smooth head + sculpted hair
    const neck = new THREE.Mesh(NECK_GEO, skinMat);
    neck.position.y = 1.52;
    const head = new THREE.Mesh(HEAD_GEO, skinMat);
    head.position.y = 1.68;
    head.castShadow = true;
    const hair = new THREE.Mesh(HAIR_GEO, hairMat);
    hair.position.set(0, 1.7, -0.01);
    g.add(neck, head, hair);

    // Articulated smooth legs with rounded shoes
    const makeLeg = (ox) => {
      const pivot = new THREE.Group();
      pivot.position.set(ox, 0.86, 0);
      const leg = new THREE.Mesh(LEG_GEO, pantsMat);
      leg.position.y = -0.38;
      const shoe = new THREE.Mesh(SHOE_GEO, SHOE_MAT);
      shoe.position.set(0, -0.78, 0.05);
      pivot.add(leg, shoe);
      g.add(pivot);
      return pivot;
    };
    this.leftLeg = makeLeg(-0.12);
    this.rightLeg = makeLeg(0.12);

    // Articulated smooth arms with hands
    const makeArm = (ox) => {
      const pivot = new THREE.Group();
      pivot.position.set(ox, 1.42, 0);
      const arm = new THREE.Mesh(ARM_GEO, this.coatMat);
      arm.position.y = -0.26;
      const hand = new THREE.Mesh(HAND_GEO, skinMat);
      hand.position.y = -0.54;
      pivot.add(arm, hand);
      g.add(pivot);
      return pivot;
    };
    this.leftArm = makeArm(-0.29);
    this.rightArm = makeArm(0.29);

    if (this.isHostile) {
      this.rightArm.rotation.x = -1.35;
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.1, 0.34), ENEMY_GUN_MAT);
      gun.position.set(0, -0.56, 0.16);
      this.rightArm.add(gun);

      const marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.3, 0.3) })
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
      this.mesh.rotation.x = Math.PI / 2;
      this.mesh.position.y = 0.42;
      if (this.hostileMarker) this.hostileMarker.visible = false;
      return true;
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
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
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
    this.leftArm.rotation.x = -swing * 0.7;
    this.rightArm.rotation.x = swing * 0.7;
  }

  _updateHostile(dt, player, collisions, onHostileShoot) {
    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz) || 1;
    this.yaw = Math.atan2(dx, dz);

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
      this.leftArm.rotation.x = -swing * 0.5;
    } else {
      this.leftLeg.rotation.x *= 0.85;
      this.rightLeg.rotation.x *= 0.85;
    }

    this.fireCooldown -= dt;
    if (dist < 42 && this.fireCooldown <= 0 && player.alive) {
      const blocked = collisions.raycastStatic(this.x, 1.45, this.z, dx / dist, 0, dz / dist, dist - 0.8);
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
