import * as THREE from 'three';
import {
  ROAD_X,
  ROAD_Z,
  getRoadHalfWidth,
  isSignalIntersection,
  WORLD_MIN,
  WORLD_MAX
} from '../world/CityBuilder.js';

// Shared high-detail human geometries reused across ALL NPCs (zero per-NPC geometry allocation!)
const TORSO_GEO = new THREE.CylinderGeometry(0.21, 0.18, 0.62, 12);
TORSO_GEO.scale(1.12, 1, 0.68);
const TRENCH_SKIRT_GEO = new THREE.CylinderGeometry(0.21, 0.25, 0.34, 12);
TRENCH_SKIRT_GEO.scale(1.1, 1, 0.72);
const COLLAR_GEO = new THREE.CylinderGeometry(0.14, 0.17, 0.09, 10);
const BELT_GEO = new THREE.CylinderGeometry(0.2, 0.2, 0.055, 12);
BELT_GEO.scale(1.08, 1, 0.68);
const SHOULDER_GEO = new THREE.CapsuleGeometry(0.092, 0.38, 6, 10);
SHOULDER_GEO.rotateZ(Math.PI / 2);
const HEAD_GEO = new THREE.SphereGeometry(0.145, 14, 12);
HEAD_GEO.scale(0.88, 1.05, 0.94);
const HAIR_GEO = new THREE.SphereGeometry(0.152, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
HAIR_GEO.scale(0.92, 1.03, 0.98);
const BEANIE_GEO = new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52);
const GLASSES_GEO = new THREE.BoxGeometry(0.2, 0.05, 0.06);
const BACKPACK_GEO = new THREE.BoxGeometry(0.28, 0.36, 0.14);
const BRIEFCASE_GEO = new THREE.BoxGeometry(0.08, 0.26, 0.34);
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
const DARK_ACC_MAT = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.6 });
const BAG_MAT = new THREE.MeshStandardMaterial({ color: 0x3c2c22, roughness: 0.72 });
const BEANIE_MATS = [
  new THREE.MeshStandardMaterial({ color: 0x7a2222, roughness: 0.9 }),
  new THREE.MeshStandardMaterial({ color: 0x223859, roughness: 0.9 }),
  new THREE.MeshStandardMaterial({ color: 0x2e353d, roughness: 0.9 })
];
const ENEMY_GUN_MAT = new THREE.MeshStandardMaterial({ color: 0x1b1f24, metalness: 0.75, roughness: 0.32 });

const CIV_COAT_COLORS = [0x3d4854, 0x59483c, 0x2b453a, 0x4f3b52, 0x62656b, 0x2a3b52, 0x6b473a, 0x735d42];

/**
 * Upgraded Detailed Pedestrian & Hostile Matón (v3.0):
 * - Rich Porteño civilian outfits: coats, collars, belts, sunglasses, beanies, backpacks, briefcases
 * - Smart Sidewalk Navigation: walks along real sidewalks, crosses at zebra crosswalks
 *   respecting intersection traffic lights, and occasionally jaywalks (~12%) across mid-block streets!
 */
export class NPC {
  constructor(scene, x, z, isHostile = false, walkPlan = null) {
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
    this.fireCooldown = 0.6 + Math.random() * 0.8;
    this.deathTimer = 0;
    this.homeX = x;
    this.homeZ = z;

    // Structured sidewalk + crosswalk + occasional jaywalking state machine
    this.navState = 'sidewalk'; // 'sidewalk' | 'waiting_cross' | 'crosswalk' | 'jaywalk'
    this.axis = walkPlan?.axis || 'z';
    this.roadIdx = walkPlan?.roadIdx ?? 6;
    this.sideSign = walkPlan?.sideSign ?? 1; // +1 or -1 side of road sidewalk
    this.dir = walkPlan?.dir ?? 1;           // +1 or -1 travel along axis
    this.crossTarget = 0;
    this.crossRoadIdx = -1;
    this.jaywalkCooldown = 6 + Math.random() * 14;
    this.waitTimer = 0;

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
    const styleRoll = Math.random();
    const isTrench = !this.isHostile && styleRoll > 0.56;
    const hasBeanie = !this.isHostile && styleRoll < 0.24;
    const hasSunglasses = this.isHostile || styleRoll > 0.72;
    const hasBackpack = !this.isHostile && styleRoll >= 0.24 && styleRoll < 0.48;
    const hasBriefcase = !this.isHostile && styleRoll >= 0.48 && styleRoll < 0.66;

    this.coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.62, metalness: 0.1 });

    const shadow = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
    shadow.position.y = 0.03;
    g.add(shadow);

    const torso = new THREE.Mesh(TORSO_GEO, this.coatMat);
    torso.position.y = 1.18;
    torso.castShadow = true;
    const shoulders = new THREE.Mesh(SHOULDER_GEO, this.coatMat);
    shoulders.position.y = 1.44;
    const collar = new THREE.Mesh(COLLAR_GEO, DARK_ACC_MAT);
    collar.position.y = 1.5;
    const belt = new THREE.Mesh(BELT_GEO, DARK_ACC_MAT);
    belt.position.y = 0.92;
    g.add(torso, shoulders, collar, belt);

    if (isTrench) {
      const skirt = new THREE.Mesh(TRENCH_SKIRT_GEO, this.coatMat);
      skirt.position.y = 0.82;
      g.add(skirt);
    }
    if (hasBackpack) {
      const pack = new THREE.Mesh(BACKPACK_GEO, BAG_MAT);
      pack.position.set(0, 1.24, -0.17);
      g.add(pack);
    }

    const neck = new THREE.Mesh(NECK_GEO, skinMat);
    neck.position.y = 1.52;
    const head = new THREE.Mesh(HEAD_GEO, skinMat);
    head.position.y = 1.68;
    head.castShadow = true;
    const hair = new THREE.Mesh(HAIR_GEO, hairMat);
    hair.position.set(0, 1.7, -0.01);
    g.add(neck, head, hair);

    if (hasBeanie) {
      const beanie = new THREE.Mesh(BEANIE_GEO, BEANIE_MATS[Math.floor(Math.random() * BEANIE_MATS.length)]);
      beanie.position.set(0, 1.74, -0.01);
      g.add(beanie);
    }
    if (hasSunglasses) {
      const shades = new THREE.Mesh(GLASSES_GEO, DARK_ACC_MAT);
      shades.position.set(0, 1.7, 0.118);
      g.add(shades);
    }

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

    if (hasBriefcase) {
      const bc = new THREE.Mesh(BRIEFCASE_GEO, BAG_MAT);
      bc.position.set(0, -0.64, 0.04);
      this.leftArm.add(bc);
    }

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
      this.deathTimer = 32; // Stays on asphalt long enough for SAME Ambulance & Paramedics to arrive!
      this.beingTreated = false;
      this.mesh.rotation.x = Math.PI / 2;
      this.mesh.position.y = 0.42;
      if (this.hostileMarker) this.hostileMarker.visible = false;
      return true;
    }
    return false;
  }

  /**
   * Called by SAME 107 Paramedics after CPR animation to revive a downed pedestrian!
   */
  revive() {
    this.alive = true;
    this.hp = this.isHostile ? 95 : 40;
    this.deathTimer = 0;
    this.beingTreated = false;
    this.fleeTimer = 0;
    this.navState = 'sidewalk';
    this.mesh.rotation.x = 0;
    this.y = 0.28;
    this.mesh.position.set(this.x, this.y, this.z);
    if (this.hostileMarker) this.hostileMarker.visible = this.isHostile;
  }

  update(dt, player, collisions, vehicles, onHostileShoot, onRunOver, signalState = 'ns_green') {
    if (!this.alive) {
      if (!this.beingTreated) {
        this.deathTimer -= dt;
      }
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
      const hitR = v.halfW + 0.72;
      if (dx * dx + dz * dz < hitR * hitR) {
        this.takeDamage(200);
        if (onRunOver) onRunOver(this, v);
        return;
      }
    }

    if (this.isHostile) {
      this._updateHostile(dt, player, collisions, onHostileShoot);
    } else {
      this._updateCivilian(dt, collisions, vehicles, signalState);
    }

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
  }

  _isCarDangerousNearby(vehicles, tx, tz) {
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.exploded) continue;
      const spd = Math.hypot(v.vx, v.vz);
      if (spd < 4.5) continue;
      const d = Math.hypot(v.x - tx, v.z - tz);
      if (d < 13) return true;
    }
    return false;
  }

  _updateCivilian(dt, collisions, vehicles, signalState) {
    // 1. Panic Flee override
    if (this.fleeTimer > 0) {
      this.fleeTimer -= dt;
      const speed = 6.2;
      this.x += this.fleeDirX * speed * dt;
      this.z += this.fleeDirZ * speed * dt;
      const res = collisions.resolveCircle(this.x, this.z, this.radius);
      this.x = res.x;
      this.z = res.z;
      if (res.hit) {
        this.fleeDirX = res.normalX !== 0 ? res.normalX : -this.fleeDirZ;
        this.fleeDirZ = res.normalZ !== 0 ? res.normalZ : this.fleeDirX;
      }
      this.yaw = Math.atan2(this.fleeDirX, this.fleeDirZ);
      this._animateStride(dt, 13, 0.55);
      return;
    }

    let mx = 0;
    let mz = 0;
    let speed = 2.05;
    let isWalking = true;

    const roadArr = this.axis === 'z' ? ROAD_X : ROAD_Z;
    const crossArr = this.axis === 'z' ? ROAD_Z : ROAD_X;
    const roadHalf = getRoadHalfWidth(this.roadIdx);
    const sidewalkOffset = roadHalf + 2.35;

    if (this.navState === 'jaywalk') {
      // Dashing straight across the middle of the street to the opposite sidewalk!
      speed = 3.45;
      if (this.axis === 'z') {
        const dx = this.crossTarget - this.x;
        mx = Math.sign(dx);
        if (Math.abs(dx) < 0.65) {
          this.x = this.crossTarget;
          this.sideSign = -this.sideSign;
          this.navState = 'sidewalk';
          this.jaywalkCooldown = 14 + Math.random() * 18;
        }
      } else {
        const dz = this.crossTarget - this.z;
        mz = Math.sign(dz);
        if (Math.abs(dz) < 0.65) {
          this.z = this.crossTarget;
          this.sideSign = -this.sideSign;
          this.navState = 'sidewalk';
          this.jaywalkCooldown = 14 + Math.random() * 18;
        }
      }
    } else if (this.navState === 'crosswalk') {
      // Crossing cleanly across the zebra crosswalk to the opposite corner sidewalk!
      speed = 2.45;
      if (this.axis === 'z') {
        mz = this.dir;
        const laneX = ROAD_X[this.roadIdx] + this.sideSign * sidewalkOffset;
        mx = Math.max(-0.5, Math.min(0.5, (laneX - this.x) * 0.6));
        if ((this.dir > 0 && this.z >= this.crossTarget) || (this.dir < 0 && this.z <= this.crossTarget)) {
          this.navState = 'sidewalk';
        }
      } else {
        mx = this.dir;
        const laneZ = ROAD_Z[this.roadIdx] + this.sideSign * sidewalkOffset;
        mz = Math.max(-0.5, Math.min(0.5, (laneZ - this.z) * 0.6));
        if ((this.dir > 0 && this.x >= this.crossTarget) || (this.dir < 0 && this.x <= this.crossTarget)) {
          this.navState = 'sidewalk';
        }
      }
    } else if (this.navState === 'waiting_cross') {
      // Waiting politely on the curb at the zebra crosswalk for green light & clear cars!
      isWalking = false;
      this.waitTimer += dt;
      const ri = this.axis === 'z' ? this.roadIdx : this.crossRoadIdx;
      const rj = this.axis === 'z' ? this.crossRoadIdx : this.roadIdx;
      const hasSig = isSignalIntersection(ri, rj);
      // Pedestrians walking parallel to Z cross an E-W road when NS is green!
      const walkSignalGreen = !hasSig || (this.axis === 'z' ? signalState === 'ns_green' : signalState === 'ew_green');
      const checkX = this.axis === 'z' ? this.x : ROAD_X[this.crossRoadIdx];
      const checkZ = this.axis === 'z' ? ROAD_Z[this.crossRoadIdx] : this.z;
      const carThreat = this._isCarDangerousNearby(vehicles, checkX, checkZ);

      if ((walkSignalGreen && !carThreat) || this.waitTimer > 11) {
        this.waitTimer = 0;
        this.navState = 'crosswalk';
      }
    } else {
      // Normal 'sidewalk' walking along the block curb!
      this.jaywalkCooldown -= dt;
      const primaryCoord = this.axis === 'z' ? this.z : this.x;
      const sidewalkLine = roadArr[this.roadIdx] + this.sideSign * sidewalkOffset;

      if (this.axis === 'z') {
        mz = this.dir;
        mx = Math.max(-0.6, Math.min(0.6, (sidewalkLine - this.x) * 0.8));
      } else {
        mx = this.dir;
        mz = Math.max(-0.6, Math.min(0.6, (sidewalkLine - this.z) * 0.8));
      }

      // Check if approaching a cross-street corner (zebra crosswalk!)
      let nearCornerIdx = -1;
      for (let i = 1; i < crossArr.length - 1; i++) {
        const crossHalf = getRoadHalfWidth(i);
        const curbPos = crossArr[i] - this.dir * (crossHalf + 1.9);
        const distAhead = (curbPos - primaryCoord) * this.dir;
        if (distAhead >= -0.6 && distAhead < 1.4) {
          nearCornerIdx = i;
          break;
        }
      }

      if (nearCornerIdx !== -1) {
        const crossHalf = getRoadHalfWidth(nearCornerIdx);
        const atEdge = (this.dir > 0 && nearCornerIdx >= crossArr.length - 2) || (this.dir < 0 && nearCornerIdx <= 1);
        const roll = Math.random();

        if (!atEdge && roll < 0.66) {
          // Cross straight across the zebra crosswalk!
          this.crossRoadIdx = nearCornerIdx;
          this.crossTarget = crossArr[nearCornerIdx] + this.dir * (crossHalf + 2.5);
          this.navState = 'waiting_cross';
          this.waitTimer = 0;
        } else {
          // Turn 90 degrees onto the perpendicular sidewalk around this city block!
          const oldAxis = this.axis;
          const oldSide = this.sideSign;
          this.axis = oldAxis === 'z' ? 'x' : 'z';
          this.roadIdx = nearCornerIdx;
          this.sideSign = -this.dir;
          this.dir = oldSide;
        }
      } else if (this.jaywalkCooldown <= 0) {
        // Occasional daring Porteño jaywalker crossing mid-block (~12% chance)!
        this.jaywalkCooldown = 9 + Math.random() * 14;
        if (Math.random() < 0.14) {
          const midX = this.axis === 'z' ? ROAD_X[this.roadIdx] : this.x;
          const midZ = this.axis === 'z' ? this.z : ROAD_Z[this.roadIdx];
          if (!this._isCarDangerousNearby(vehicles, midX, midZ)) {
            this.crossTarget = roadArr[this.roadIdx] - this.sideSign * sidewalkOffset;
            this.navState = 'jaywalk';
          }
        }
      }
    }

    if (isWalking) {
      const len = Math.hypot(mx, mz) || 1;
      mx /= len;
      mz /= len;
      this.x += mx * speed * dt;
      this.z += mz * speed * dt;

      const res = collisions.resolveCircle(this.x, this.z, this.radius);
      this.x = res.x;
      this.z = res.z;
      if (res.hit && this.navState === 'sidewalk') {
        this.dir = -this.dir;
      }

      this.yaw = Math.atan2(mx, mz);
      this._animateStride(dt, this.navState === 'jaywalk' ? 9.5 : 6.0, 0.44);
    } else {
      // Idle standing at crosswalk curb
      this.leftLeg.rotation.x *= 0.84;
      this.rightLeg.rotation.x *= 0.84;
      this.leftArm.rotation.x *= 0.84;
      this.rightArm.rotation.x *= 0.84;
    }

    // Subtle elevation: curb height on sidewalks vs road level when crossing street
    const onStreet = this.navState === 'crosswalk' || this.navState === 'jaywalk';
    const targetY = onStreet ? 0.04 : 0.28;
    this.y += (targetY - this.y) * Math.min(1, dt * 10);
  }

  _animateStride(dt, freq, amp) {
    this.walkCycle += dt * freq;
    const swing = Math.sin(this.walkCycle) * amp;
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

    if (dist < 54 && dist > 11) {
      const step = 3.4 * dt;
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
    if (dist < 44 && this.fireCooldown <= 0 && player.alive) {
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

export class NPCManager {
  constructor(scene) {
    this.scene = scene;
    this.civilians = [];
    this.hostiles = [];
    this.maxCivilians = 58;
  }

  spawnInitialCivilians() {
    this.clearCivilians();
    for (let i = 0; i < this.maxCivilians; i++) {
      const plan = this._randomSidewalkPlan();
      this.civilians.push(new NPC(this.scene, plan.x, plan.z, false, plan));
    }
  }

  _randomSidewalkPlan() {
    const axis = Math.random() > 0.5 ? 'z' : 'x';
    // Urban & residential roads (indices 2..9) so peds populate city & Belgrano sidewalks
    const roadIdx = 2 + Math.floor(Math.random() * (ROAD_X.length - 3));
    const crossIdx = 2 + Math.floor(Math.random() * (ROAD_Z.length - 3));
    const sideSign = Math.random() > 0.5 ? 1 : -1;
    const dir = Math.random() > 0.5 ? 1 : -1;
    const off = getRoadHalfWidth(roadIdx) + 2.35;

    let x, z;
    if (axis === 'z') {
      x = ROAD_X[roadIdx] + sideSign * off;
      z = ROAD_Z[crossIdx] + (Math.random() > 0.5 ? 1 : -1) * (16 + Math.random() * 22);
    } else {
      z = ROAD_Z[roadIdx] + sideSign * off;
      x = ROAD_X[crossIdx] + (Math.random() > 0.5 ? 1 : -1) * (16 + Math.random() * 22);
    }
    return {
      x: Math.max(WORLD_MIN + 12, Math.min(WORLD_MAX - 12, x)),
      z: Math.max(WORLD_MIN + 12, Math.min(WORLD_MAX - 12, z)),
      axis,
      roadIdx,
      sideSign,
      dir
    };
  }

  clearCivilians() {
    for (const c of this.civilians) c.dispose();
    this.civilians = [];
  }

  spawnHostiles(positions) {
    this.clearHostiles();
    for (const p of positions) {
      this.hostiles.push(new NPC(this.scene, p.x, p.z, true));
    }
  }

  clearHostiles() {
    for (const h of this.hostiles) h.dispose();
    this.hostiles = [];
  }

  getLivingHostilesCount() {
    let n = 0;
    for (let i = 0; i < this.hostiles.length; i++) {
      if (this.hostiles[i].alive) n++;
    }
    return n;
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

  alertPanic(srcX, srcZ, radius = 38) {
    const rSq = radius * radius;
    for (let i = 0; i < this.civilians.length; i++) {
      const c = this.civilians[i];
      if (!c.alive) continue;
      const dx = c.x - srcX;
      const dz = c.z - srcZ;
      if (dx * dx + dz * dz < rSq) {
        c.fleeFrom(srcX, srcZ, 7.0);
      }
    }
  }

  update(dt, player, collisions, vehicles, onHostileShoot, onRunOver, signalState = 'ns_green') {
    for (let i = this.civilians.length - 1; i >= 0; i--) {
      const c = this.civilians[i];
      const dx = c.x - player.x;
      const dz = c.z - player.z;
      const dSq = dx * dx + dz * dz;

      // Distance culling keeps 58 pedestrians running at rock-solid 60 FPS!
      c.mesh.visible = dSq < 155 * 155;
      if (dSq > 265 * 265 && c.alive) {
        // Recycle very distant pedestrian closer to the player's neighborhood
        const plan = this._randomSidewalkPlanNear(player.x, player.z);
        c.x = plan.x;
        c.z = plan.z;
        c.axis = plan.axis;
        c.roadIdx = plan.roadIdx;
        c.sideSign = plan.sideSign;
        c.dir = plan.dir;
        c.navState = 'sidewalk';
      }

      if (dSq < 175 * 175) {
        c.update(dt, player, collisions, vehicles, null, onRunOver, signalState);
      }
      if (!c.alive && c.deathTimer <= 0) {
        c.dispose();
        const plan = this._randomSidewalkPlanNear(player.x, player.z);
        this.civilians[i] = new NPC(this.scene, plan.x, plan.z, false, plan);
      }
    }

    for (let i = this.hostiles.length - 1; i >= 0; i--) {
      const h = this.hostiles[i];
      h.update(dt, player, collisions, vehicles, onHostileShoot, onRunOver, signalState);
    }
  }

  _randomSidewalkPlanNear(px, pz) {
    for (let tries = 0; tries < 8; tries++) {
      const plan = this._randomSidewalkPlan();
      const d = Math.hypot(plan.x - px, plan.z - pz);
      if (d > 48 && d < 155) return plan;
    }
    return this._randomSidewalkPlan();
  }
}
