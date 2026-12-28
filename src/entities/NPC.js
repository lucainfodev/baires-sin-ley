import * as THREE from 'three';
import {
  ROAD_X,
  ROAD_Z,
  getRoadHalfWidth,
  isSignalIntersection,
  WORLD_MIN,
  WORLD_MAX
} from '../world/CityBuilder.js';

// Shared high-detail articulated geometries reused across ALL 58+ NPCs (zero per-NPC geo alloc!)
const TORSO_GEO = new THREE.CylinderGeometry(0.21, 0.18, 0.58, 12);
TORSO_GEO.scale(1.12, 1, 0.68);
const TRENCH_SKIRT_GEO = new THREE.CylinderGeometry(0.21, 0.25, 0.36, 12);
TRENCH_SKIRT_GEO.scale(1.1, 1, 0.72);
const COLLAR_GEO = new THREE.CylinderGeometry(0.135, 0.165, 0.09, 10);
const SCARF_GEO = new THREE.TorusGeometry(0.125, 0.045, 7, 12);
SCARF_GEO.rotateX(Math.PI / 2);
const TIE_GEO = new THREE.BoxGeometry(0.052, 0.28, 0.02);
const BELT_GEO = new THREE.CylinderGeometry(0.2, 0.2, 0.055, 12);
BELT_GEO.scale(1.08, 1, 0.68);
const SHOULDER_GEO = new THREE.CapsuleGeometry(0.09, 0.38, 6, 10);
SHOULDER_GEO.rotateZ(Math.PI / 2);
const HEAD_GEO = new THREE.SphereGeometry(0.145, 14, 12);
HEAD_GEO.scale(0.88, 1.05, 0.94);
const NOSE_GEO = new THREE.ConeGeometry(0.02, 0.05, 6);
NOSE_GEO.rotateX(Math.PI / 2);
const HAIR_GEO = new THREE.SphereGeometry(0.152, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
HAIR_GEO.scale(0.92, 1.03, 0.98);
const LONG_HAIR_GEO = new THREE.CapsuleGeometry(0.115, 0.18, 6, 10);
LONG_HAIR_GEO.scale(1.05, 1, 0.55);
const BEANIE_GEO = new THREE.SphereGeometry(0.156, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52);
const CAP_BRIM_GEO = new THREE.BoxGeometry(0.19, 0.024, 0.13);
const GLASSES_GEO = new THREE.BoxGeometry(0.2, 0.05, 0.06);
const BACKPACK_GEO = new THREE.BoxGeometry(0.28, 0.36, 0.14);
const BRIEFCASE_GEO = new THREE.BoxGeometry(0.08, 0.26, 0.34);
const PURSE_GEO = new THREE.BoxGeometry(0.1, 0.22, 0.24);
const NECK_GEO = new THREE.CylinderGeometry(0.06, 0.07, 0.12, 8);

// Two-segment articulated Arms & Legs (with smooth elbow & knee joints!)
const UPPER_ARM_GEO = new THREE.CapsuleGeometry(0.062, 0.18, 6, 10);
const LOWER_ARM_GEO = new THREE.CapsuleGeometry(0.052, 0.18, 6, 10);
const HAND_GEO = new THREE.SphereGeometry(0.046, 8, 8);
const THIGH_GEO = new THREE.CapsuleGeometry(0.078, 0.23, 6, 10);
const CALF_GEO = new THREE.CapsuleGeometry(0.065, 0.24, 6, 10);
const SHOE_GEO = new THREE.CapsuleGeometry(0.054, 0.12, 5, 8);
SHOE_GEO.rotateX(Math.PI / 2);
const SOLE_GEO = new THREE.BoxGeometry(0.12, 0.028, 0.23);
const SHADOW_GEO = new THREE.CircleGeometry(0.48, 12);
SHADOW_GEO.rotateX(-Math.PI / 2);

function makeNpcFaceMat(skinHex) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#201814';
  ctx.fillRect(28, 42, 22, 5);
  ctx.fillRect(78, 42, 22, 5);
  ctx.fillStyle = '#f2f0ea';
  ctx.fillRect(32, 51, 16, 8);
  ctx.fillRect(80, 51, 16, 8);
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(37, 52, 7, 7);
  ctx.fillRect(85, 52, 7, 7);
  ctx.fillStyle = 'rgba(95, 58, 38, 0.28)';
  ctx.fillRect(59, 55, 10, 22);
  ctx.fillStyle = '#825042';
  ctx.fillRect(48, 92, 32, 5);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 });
}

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
const FACE_MATS = [
  makeNpcFaceMat('#d4a684'),
  makeNpcFaceMat('#c4906c'),
  makeNpcFaceMat('#e0b999')
];
const HAIR_MATS = [
  new THREE.MeshStandardMaterial({ color: 0x181412, roughness: 0.9 }),
  new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.9 }),
  new THREE.MeshStandardMaterial({ color: 0x625d58, roughness: 0.9 }),
  new THREE.MeshStandardMaterial({ color: 0x734a28, roughness: 0.88 })
];
const PANTS_MATS = [
  new THREE.MeshStandardMaterial({ color: 0x1c2533, roughness: 0.86 }),
  new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.86 }),
  new THREE.MeshStandardMaterial({ color: 0x3b352e, roughness: 0.86 }),
  new THREE.MeshStandardMaterial({ color: 0x2a4562, roughness: 0.84 })
];
const SHOE_MAT = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.78 });
const WHITE_SOLE_MAT = new THREE.MeshStandardMaterial({ color: 0xd6d9de, roughness: 0.82 });
const DARK_ACC_MAT = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.6 });
const WHITE_SHIRT_MAT = new THREE.MeshStandardMaterial({ color: 0xe4e8ee, roughness: 0.75 });
const TIE_RED_MAT = new THREE.MeshStandardMaterial({ color: 0x9e2228, roughness: 0.65 });
const SCARF_MAT = new THREE.MeshStandardMaterial({ color: 0x7a2a32, roughness: 0.88 });
const BAG_MAT = new THREE.MeshStandardMaterial({ color: 0x3c2c22, roughness: 0.72 });
const BEANIE_MATS = [
  new THREE.MeshStandardMaterial({ color: 0x7a2222, roughness: 0.9 }),
  new THREE.MeshStandardMaterial({ color: 0x223859, roughness: 0.9 }),
  new THREE.MeshStandardMaterial({ color: 0x2e353d, roughness: 0.9 })
];
const ENEMY_GUN_MAT = new THREE.MeshStandardMaterial({ color: 0x1b1f24, metalness: 0.75, roughness: 0.32 });

const CIV_COAT_COLORS = [0x3d4854, 0x59483c, 0x2b453a, 0x4f3b52, 0x62656b, 0x2a3b52, 0x6b473a, 0x735d42, 0x78353b];

/**
 * High-Detail Articulated Porteño Pedestrian & Hostile Matón (v3.6):
 * - Full two-segment articulated knees & elbows + sculpted facial textures + 5 distinct Porteño archetypes
 * - Fluid human walking gait (knee bend, elbow swing, torso counter-rotation, head glancing at crosswalks,
 *   panic arms-up fleeing, and smooth animated collapse when downed!)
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
    this.idlePhase = Math.random() * 6;
    this.fireCooldown = 0.6 + Math.random() * 0.8;
    this.recoilKick = 0;
    this.deathTimer = 0;
    this.deathFall = 0; // 0..1 smooth collapse animation!
    this.beingTreated = false;
    this.homeX = x;
    this.homeZ = z;

    this.navState = 'sidewalk';
    this.axis = walkPlan?.axis || 'z';
    this.roadIdx = walkPlan?.roadIdx ?? 6;
    this.sideSign = walkPlan?.sideSign ?? 1;
    this.dir = walkPlan?.dir ?? 1;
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
    const skinIdx = Math.floor(Math.random() * SKIN_MATS.length);
    const skinMat = SKIN_MATS[skinIdx];
    const faceMat = FACE_MATS[skinIdx];
    const hairMat = HAIR_MATS[Math.floor(Math.random() * HAIR_MATS.length)];
    const pantsMat = PANTS_MATS[Math.floor(Math.random() * PANTS_MATS.length)];

    // 4 distinct civilian Porteño archetypes: 0=oficinista, 1=vecina, 2=estudiante, 3=noir
    const arch = this.isHostile ? -1 : Math.floor(Math.random() * 4);
    const coatHex = this.isHostile
      ? 0xa81f28
      : arch === 0
        ? [0x232934, 0x2b3342, 0x3b3d42][Math.floor(Math.random() * 3)]
        : CIV_COAT_COLORS[Math.floor(Math.random() * CIV_COAT_COLORS.length)];

    this.coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.62, metalness: 0.1 });

    const shadow = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
    shadow.position.y = 0.03;
    g.add(shadow);

    this.bodyPivot = new THREE.Group();
    g.add(this.bodyPivot);

    // Upper body pivot allows natural torso counter-rotation, lean & breathing!
    this.upperBody = new THREE.Group();
    this.upperBody.position.y = 0.9;
    this.bodyPivot.add(this.upperBody);

    const torso = new THREE.Mesh(TORSO_GEO, this.coatMat);
    torso.position.y = 0.3;
    torso.castShadow = true;
    const shoulders = new THREE.Mesh(SHOULDER_GEO, this.coatMat);
    shoulders.position.y = 0.54;
    const collar = new THREE.Mesh(COLLAR_GEO, arch === 0 ? WHITE_SHIRT_MAT : DARK_ACC_MAT);
    collar.position.y = 0.6;
    const belt = new THREE.Mesh(BELT_GEO, DARK_ACC_MAT);
    belt.position.y = 0.03;
    this.upperBody.add(torso, shoulders, collar, belt);

    if (arch === 0) {
      // Oficinista: white shirt V + red tie!
      const tie = new THREE.Mesh(TIE_GEO, TIE_RED_MAT);
      tie.position.set(0, 0.4, 0.145);
      this.upperBody.add(tie);
    } else if (arch === 1) {
      // Vecina Porteña: long coat skirt + warm scarf + shoulder purse!
      const skirt = new THREE.Mesh(TRENCH_SKIRT_GEO, this.coatMat);
      skirt.position.y = -0.06;
      const scarf = new THREE.Mesh(SCARF_GEO, SCARF_MAT);
      scarf.position.y = 0.61;
      const purse = new THREE.Mesh(PURSE_GEO, BAG_MAT);
      purse.position.set(-0.24, -0.02, 0.04);
      this.upperBody.add(skirt, scarf, purse);
    } else if (arch === 2) {
      // Estudiante / Barrio: backpack!
      const pack = new THREE.Mesh(BACKPACK_GEO, BAG_MAT);
      pack.position.set(0, 0.34, -0.17);
      this.upperBody.add(pack);
    } else if (arch === 3) {
      // Señor Noir: classic trenchcoat skirt + scarf
      const skirt = new THREE.Mesh(TRENCH_SKIRT_GEO, this.coatMat);
      skirt.position.y = -0.06;
      const scarf = new THREE.Mesh(SCARF_GEO, DARK_ACC_MAT);
      scarf.position.y = 0.61;
      this.upperBody.add(skirt, scarf);
    }

    // Articulated Head Group (glances left/right at crosswalks!)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.62, 0);
    this.upperBody.add(this.headGroup);

    const neck = new THREE.Mesh(NECK_GEO, skinMat);
    neck.position.y = 0.05;
    const head = new THREE.Mesh(HEAD_GEO, faceMat);
    head.rotation.y = -Math.PI / 2;
    head.position.y = 0.2;
    head.castShadow = true;
    const nose = new THREE.Mesh(NOSE_GEO, skinMat);
    nose.position.set(0, 0.19, 0.135);
    const hair = new THREE.Mesh(HAIR_GEO, hairMat);
    hair.position.set(0, 0.22, -0.01);
    this.headGroup.add(neck, head, nose, hair);

    if (arch === 1) {
      // Long hair cascade for Vecina Porteña
      const longHair = new THREE.Mesh(LONG_HAIR_GEO, hairMat);
      longHair.position.set(0, 0.12, -0.09);
      this.headGroup.add(longHair);
    } else if (arch === 2) {
      const hatMat = BEANIE_MATS[Math.floor(Math.random() * BEANIE_MATS.length)];
      const hat = new THREE.Mesh(BEANIE_GEO, hatMat);
      hat.position.set(0, 0.25, -0.01);
      this.headGroup.add(hat);
      if (Math.random() > 0.45) {
        const brim = new THREE.Mesh(CAP_BRIM_GEO, hatMat);
        brim.position.set(0, 0.26, 0.13);
        this.headGroup.add(brim);
      }
    }

    if (this.isHostile || arch === 3 || Math.random() > 0.78) {
      const shades = new THREE.Mesh(GLASSES_GEO, DARK_ACC_MAT);
      shades.position.set(0, 0.22, 0.118);
      this.headGroup.add(shades);
    }

    // Two-Segment Articulated Legs (Hip + Knee + Shoe with sneaker/boot sole!)
    const makeLeg = (ox) => {
      const hip = new THREE.Group();
      hip.position.set(ox, 0.88, 0);
      this.bodyPivot.add(hip);
      const thigh = new THREE.Mesh(THIGH_GEO, pantsMat);
      thigh.position.y = -0.2;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.42;
      hip.add(knee);
      const calf = new THREE.Mesh(CALF_GEO, pantsMat);
      calf.position.y = -0.2;
      const shoe = new THREE.Mesh(SHOE_GEO, SHOE_MAT);
      shoe.position.set(0, -0.42, 0.05);
      const sole = new THREE.Mesh(SOLE_GEO, arch === 2 ? WHITE_SOLE_MAT : DARK_ACC_MAT);
      sole.position.set(0, -0.455, 0.05);
      knee.add(calf, shoe, sole);
      return { hip, knee };
    };
    const lLeg = makeLeg(-0.12);
    const rLeg = makeLeg(0.12);
    this.leftLeg = lLeg.hip;
    this.leftKnee = lLeg.knee;
    this.rightLeg = rLeg.hip;
    this.rightKnee = rLeg.knee;

    // Two-Segment Articulated Arms (Shoulder + Elbow + Hand!)
    const makeArm = (ox) => {
      const sh = new THREE.Group();
      sh.position.set(ox, 0.53, 0);
      this.upperBody.add(sh);
      const upper = new THREE.Mesh(UPPER_ARM_GEO, this.coatMat);
      upper.position.y = -0.14;
      sh.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.28;
      sh.add(elbow);
      const lower = new THREE.Mesh(LOWER_ARM_GEO, this.coatMat);
      lower.position.y = -0.13;
      const hand = new THREE.Mesh(HAND_GEO, skinMat);
      hand.position.y = -0.27;
      elbow.add(lower, hand);
      return { sh, elbow };
    };
    const lArm = makeArm(-0.29);
    const rArm = makeArm(0.29);
    this.leftArm = lArm.sh;
    this.leftForearm = lArm.elbow;
    this.rightArm = rArm.sh;
    this.rightForearm = rArm.elbow;

    if (arch === 0) {
      const bc = new THREE.Mesh(BRIEFCASE_GEO, BAG_MAT);
      bc.position.set(0, -0.36, 0.04);
      this.leftForearm.add(bc);
    }

    if (this.isHostile) {
      this.rightArm.rotation.x = -1.35;
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.1, 0.34), ENEMY_GUN_MAT);
      gun.position.set(0, -0.28, 0.14);
      this.rightForearm.add(gun);

      const marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.26, 0),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.3, 0.3) })
      );
      marker.position.y = 2.42;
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
      this.deathTimer = 32;
      this.deathFall = 0.01;
      this.beingTreated = false;
      if (this.hostileMarker) this.hostileMarker.visible = false;
      return true;
    }
    return false;
  }

  revive() {
    this.alive = true;
    this.hp = this.isHostile ? 95 : 40;
    this.deathTimer = 0;
    this.deathFall = 0;
    this.beingTreated = false;
    this.fleeTimer = 0;
    this.navState = 'sidewalk';
    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.position.set(0, 0, 0);
    this.y = 0.28;
    this.mesh.position.set(this.x, this.y, this.z);
    if (this.hostileMarker) this.hostileMarker.visible = this.isHostile;
  }

  update(dt, player, collisions, vehicles, onHostileShoot, onRunOver, signalState = 'ns_green') {
    if (!this.alive) {
      // Smooth animated collapse onto asphalt!
      if (this.deathFall < 1) {
        this.deathFall = Math.min(1, this.deathFall + dt * 3.1);
        const ease = 1 - (1 - this.deathFall) * (1 - this.deathFall);
        this.bodyPivot.rotation.x = ease * (Math.PI * 0.49);
        this.bodyPivot.position.y = ease * 0.14;
        this.leftArm.rotation.x = -ease * 0.6;
        this.rightArm.rotation.x = -ease * 0.4;
        this.leftKnee.rotation.x = ease * 0.35;
      }
      if (!this.beingTreated) {
        this.deathTimer -= dt;
      }
      return;
    }

    this.idlePhase += dt;
    if (this.recoilKick > 0) this.recoilKick = Math.max(0, this.recoilKick - dt * 7);
    if (this.hostileMarker) this.hostileMarker.rotation.y += dt * 3;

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
    // 1. Panic Flee override (arms raised in panic, leaning forward, glancing back!)
    if (this.fleeTimer > 0) {
      this.fleeTimer -= dt;
      const speed = 6.0;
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
      this._animateStride(dt, 13.5, 0.68, true);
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
      speed = 3.55;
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
      isWalking = false;
      this.waitTimer += dt;
      const ri = this.axis === 'z' ? this.roadIdx : this.crossRoadIdx;
      const rj = this.axis === 'z' ? this.crossRoadIdx : this.roadIdx;
      const hasSig = isSignalIntersection(ri, rj);
      const walkSignalGreen = !hasSig || (this.axis === 'z' ? signalState === 'ns_green' : signalState === 'ew_green');
      const checkX = this.axis === 'z' ? this.x : ROAD_X[this.crossRoadIdx];
      const checkZ = this.axis === 'z' ? ROAD_Z[this.crossRoadIdx] : this.z;
      const carThreat = this._isCarDangerousNearby(vehicles, checkX, checkZ);

      if ((walkSignalGreen && !carThreat) || this.waitTimer > 11) {
        this.waitTimer = 0;
        this.navState = 'crosswalk';
      }
    } else {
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
          this.crossRoadIdx = nearCornerIdx;
          this.crossTarget = crossArr[nearCornerIdx] + this.dir * (crossHalf + 2.5);
          this.navState = 'waiting_cross';
          this.waitTimer = 0;
        } else {
          const oldAxis = this.axis;
          const oldSide = this.sideSign;
          this.axis = oldAxis === 'z' ? 'x' : 'z';
          this.roadIdx = nearCornerIdx;
          this.sideSign = -this.dir;
          this.dir = oldSide;
        }
      } else if (this.jaywalkCooldown <= 0) {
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
      this._animateStride(dt, this.navState === 'jaywalk' ? 10.2 : 6.4, this.navState === 'jaywalk' ? 0.54 : 0.42, false);
    } else {
      // Waiting at crosswalk: natural breathing + looking left & right for traffic!
      this.leftLeg.rotation.x *= 0.84;
      this.rightLeg.rotation.x *= 0.84;
      this.leftKnee.rotation.x *= 0.84;
      this.rightKnee.rotation.x *= 0.84;
      this.leftArm.rotation.x *= 0.84;
      this.rightArm.rotation.x *= 0.84;
      this.leftForearm.rotation.x += (-0.16 - this.leftForearm.rotation.x) * Math.min(1, dt * 8);
      this.rightForearm.rotation.x += (-0.16 - this.rightForearm.rotation.x) * Math.min(1, dt * 8);
      this.upperBody.rotation.x *= 0.85;
      this.upperBody.rotation.y *= 0.85;
      this.upperBody.position.y = 0.9 + Math.sin(this.idlePhase * 2.3) * 0.014;
      this.headGroup.rotation.y = Math.sin(this.waitTimer * 1.9) * 0.58;
    }

    const onStreet = this.navState === 'crosswalk' || this.navState === 'jaywalk';
    const targetY = onStreet ? 0.04 : 0.28;
    this.y += (targetY - this.y) * Math.min(1, dt * 10);
  }

  _animateStride(dt, freq, amp, isPanic = false) {
    this.walkCycle += dt * freq;
    const s = Math.sin(this.walkCycle);
    const c = Math.cos(this.walkCycle);

    this.leftLeg.rotation.x = s * amp;
    this.rightLeg.rotation.x = -s * amp;
    this.leftKnee.rotation.x = Math.max(0.05, (-s * amp + Math.max(0, c) * 0.24) * 1.15);
    this.rightKnee.rotation.x = Math.max(0.05, (s * amp + Math.max(0, -c) * 0.24) * 1.15);

    this.upperBody.rotation.y = -s * amp * 0.24;
    this.upperBody.rotation.x = isPanic ? 0.22 : 0.05;
    this.upperBody.position.y = 0.9 + Math.abs(c) * (isPanic ? 0.05 : 0.025);

    if (isPanic) {
      // Classic panic sprint: arms raised & flailing, head glancing over shoulder!
      this.leftArm.rotation.x = -2.1 + s * 0.45;
      this.rightArm.rotation.x = -2.1 - s * 0.45;
      this.leftForearm.rotation.x = -0.65;
      this.rightForearm.rotation.x = -0.65;
      this.headGroup.rotation.y = Math.sin(this.idlePhase * 4.5) * 0.42;
    } else {
      this.leftArm.rotation.x = -s * amp * 0.78;
      this.rightArm.rotation.x = s * amp * 0.78;
      this.leftForearm.rotation.x = -0.22 - Math.max(0, s * 0.36);
      this.rightForearm.rotation.x = -0.22 - Math.max(0, -s * 0.36);
      this.headGroup.rotation.y *= 0.88;
    }
  }

  _updateHostile(dt, player, collisions, onHostileShoot) {
    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz) || 1;
    this.yaw = Math.atan2(dx, dz);

    if (dist < 54 && dist > 11) {
      const step = 3.5 * dt;
      this.x += (dx / dist) * step;
      this.z += (dz / dist) * step;
      const res = collisions.resolveCircle(this.x, this.z, this.radius);
      this.x = res.x;
      this.z = res.z;

      this.walkCycle += dt * 7.5;
      const s = Math.sin(this.walkCycle);
      this.leftLeg.rotation.x = s * 0.44;
      this.rightLeg.rotation.x = -s * 0.44;
      this.leftKnee.rotation.x = Math.max(0.08, -s * 0.55);
      this.rightKnee.rotation.x = Math.max(0.08, s * 0.55);
      this.upperBody.position.y = 0.9 + Math.abs(Math.cos(this.walkCycle)) * 0.03;
    } else {
      this.leftLeg.rotation.x *= 0.85;
      this.rightLeg.rotation.x *= 0.85;
      this.leftKnee.rotation.x *= 0.85;
      this.rightKnee.rotation.x *= 0.85;
    }

    // Two-handed combat stance with gun recoil kick!
    this.rightArm.rotation.x = -1.42 - this.recoilKick * 0.3;
    this.rightForearm.rotation.x = -0.08;
    this.leftArm.rotation.x = -1.08;
    this.leftForearm.rotation.x = -0.5;
    this.upperBody.rotation.y = 0.16;

    this.fireCooldown -= dt;
    if (dist < 44 && this.fireCooldown <= 0 && player.alive) {
      const blocked = collisions.raycastStatic(this.x, 1.45, this.z, dx / dist, 0, dz / dist, dist - 0.8);
      if (!blocked) {
        this.fireCooldown = 1.05 + Math.random() * 0.65;
        this.recoilKick = 0.85;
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

      c.mesh.visible = dSq < 155 * 155;
      if (dSq > 265 * 265 && c.alive) {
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
