import * as THREE from 'three';
import {
  ROAD_X,
  ROAD_Z,
  getRoadHalfWidth,
  getGroundHeight,
  isSignalIntersection,
  WORLD_MIN,
  WORLD_MAX
} from '../world/CityBuilder.js';
import { HUMAN_GEO, HUMAN_FACES } from './CharacterMeshLib.js';

// Accessory geometries shared across all 58+ NPCs (anatomy comes from sculpted HUMAN_GEO!)
const TIE_GEO = new THREE.BoxGeometry(0.046, 0.27, 0.018);
const BEANIE_GEO = new THREE.SphereGeometry(0.148, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54);
BEANIE_GEO.scale(0.92, 1.06, 1.02);
const CAP_BRIM_GEO = new THREE.BoxGeometry(0.18, 0.022, 0.13);
const GLASSES_GEO = new THREE.BoxGeometry(0.185, 0.044, 0.055);
const BACKPACK_GEO = new THREE.CapsuleGeometry(0.125, 0.16, 6, 10);
BACKPACK_GEO.scale(1.05, 1.0, 0.55);
const BRIEFCASE_GEO = new THREE.BoxGeometry(0.075, 0.25, 0.34);
const PURSE_GEO = new THREE.BoxGeometry(0.09, 0.22, 0.24);
const ENEMY_GUN_GEO = new THREE.BoxGeometry(0.055, 0.088, 0.31);
const HOSTILE_MARKER_GEO = new THREE.OctahedronGeometry(0.24, 0);

const SHADOW_MAT = new THREE.MeshBasicMaterial({
  color: 0x000000,
  transparent: true,
  opacity: 0.38,
  depthWrite: false
});
const SKIN_MATS = [
  new THREE.MeshStandardMaterial({ color: 0xd7aa86, roughness: 0.7 }),
  new THREE.MeshStandardMaterial({ color: 0xc6926e, roughness: 0.7 }),
  new THREE.MeshStandardMaterial({ color: 0xe2bb9c, roughness: 0.7 })
];
const HAIR_MATS = [
  new THREE.MeshStandardMaterial({ color: 0x181412, roughness: 0.88 }),
  new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.88 }),
  new THREE.MeshStandardMaterial({ color: 0x625d58, roughness: 0.88 }),
  new THREE.MeshStandardMaterial({ color: 0x734a28, roughness: 0.86 }),
  new THREE.MeshStandardMaterial({ color: 0x9b7448, roughness: 0.86 })
];
const PANTS_MATS = [
  new THREE.MeshStandardMaterial({ color: 0x1c2533, roughness: 0.86 }),
  new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.86 }),
  new THREE.MeshStandardMaterial({ color: 0x3b352e, roughness: 0.86 }),
  new THREE.MeshStandardMaterial({ color: 0x2a4562, roughness: 0.84 })
];
const SHOE_MAT = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.76 });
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
const HOSTILE_MARKER_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.3, 0.3) });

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
    this.isAngryBrawler = false;
    this.brawlCooldown = 0;
    this.brawlTimer = 0;
    this.punchAnimTimer = 0;
    this.alive = true;
    this.hp = isHostile ? 95 : 40;
    this.fleeTimer = 0;
    this.fleeDirX = 0;
    this.fleeDirZ = 0;

    this.walkCycle = Math.random() * 6;
    this.idlePhase = Math.random() * 6;
    this.fireCooldown = 0.6 + Math.random() * 0.8;
    this.strafeDir = Math.random() > 0.5 ? 1 : -1;
    this.strafeTimer = 1.5 + Math.random() * 1.5;
    this.recoilKick = 0;
    this.deathTimer = 0;
    this.deathFall = 0;
    this.beingTreated = false;
    this.homeX = x;
    this.homeZ = z;

    // Individual human personality & walk cadence (no two pedestrians move identically!)
    this.arch = isHostile ? -1 : Math.floor(Math.random() * 4);
    this.walkSpeed = isHostile ? 3.5 : 1.78 + Math.random() * 0.72;
    this.gaitPhaseOffset = Math.random() * Math.PI * 2;
    this.idleGesture = Math.floor(Math.random() * 3); // 0=look around, 1=check watch/phone, 2=shift weight

    // Dynamic hit-stagger, near-miss car startle & ballistic ragdoll impact state!
    this.hitStaggerTimer = 0;
    this.hitDirX = 0;
    this.hitDirZ = 1;
    this.startleTimer = 0;
    this.startleDirX = 0;
    this.startleDirZ = 0;
    this._avoidVehicle = null;
    this._avoidSide = 1;
    this._avoidTimer = 0;
    this._avoidStuckTimer = 0;
    this._detourX = 0;
    this._detourZ = 0;
    this._detourTimer = 0;
    this._detourCooldown = 0;
    this.ragVx = 0;
    this.ragVy = 0;
    this.ragVz = 0;
    this.ragPitch = 0;
    this.ragRoll = 0;
    this.ragSpinX = 0;
    this.ragSpinZ = 0;
    this.ragBounced = false;
    this.ragTime = 0;
    this.ragActive = false;
    this.ragFaceUp = 1;
    this.surviveRecoverTimer = 0;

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
    const arch = this.arch;
    const isFemale = arch === 1;

    const skinIdx = Math.floor(Math.random() * SKIN_MATS.length);
    const skinMat = SKIN_MATS[skinIdx];
    const faceMat = isFemale
      ? HUMAN_FACES.female[skinIdx % HUMAN_FACES.female.length]
      : this.isHostile
        ? HUMAN_FACES.maleStubble[skinIdx % HUMAN_FACES.maleStubble.length]
        : arch === 3
          ? HUMAN_FACES.maleMustache[skinIdx % HUMAN_FACES.maleMustache.length]
          : HUMAN_FACES.maleYoung[skinIdx % HUMAN_FACES.maleYoung.length];

    const hairMat = HAIR_MATS[Math.floor(Math.random() * HAIR_MATS.length)];
    const pantsMat = PANTS_MATS[Math.floor(Math.random() * PANTS_MATS.length)];

    const coatHex = this.isHostile
      ? 0xa81f28
      : arch === 0
        ? [0x232934, 0x2b3342, 0x3b3d42][Math.floor(Math.random() * 3)]
        : CIV_COAT_COLORS[Math.floor(Math.random() * CIV_COAT_COLORS.length)];

    this.coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.62, metalness: 0.08 });

    const shadow = new THREE.Mesh(HUMAN_GEO.shadow, SHADOW_MAT);
    shadow.position.y = 0.03;
    g.add(shadow);

    this.bodyPivot = new THREE.Group();
    // Natural human height & build variation (zero cloned LEGO uniformity!)
    const hScale = isFemale ? 0.92 + Math.random() * 0.06 : 0.96 + Math.random() * 0.08;
    const wScale = isFemale ? 0.94 + Math.random() * 0.06 : 0.95 + Math.random() * 0.1;
    this.bodyPivot.scale.set(wScale, hScale, wScale);
    g.add(this.bodyPivot);

    // Sculpted LatheGeometry Torso (continuous hips -> waist -> chest -> shoulders -> neck base!)
    this.upperBody = new THREE.Group();
    this.upperBody.position.y = 0.84;
    this.bodyPivot.add(this.upperBody);

    const torso = new THREE.Mesh(isFemale ? HUMAN_GEO.femaleTorso : HUMAN_GEO.maleTorso, this.coatMat);
    torso.castShadow = true;
    const collar = new THREE.Mesh(HUMAN_GEO.collar, arch === 0 ? WHITE_SHIRT_MAT : DARK_ACC_MAT);
    collar.position.y = 0.65;
    const belt = new THREE.Mesh(HUMAN_GEO.belt, DARK_ACC_MAT);
    belt.position.y = 0.14;
    this.upperBody.add(torso, collar, belt);

    if (arch === 0) {
      // Oficinista: red tie + briefcase
      const tie = new THREE.Mesh(TIE_GEO, TIE_RED_MAT);
      tie.position.set(0, 0.44, 0.14);
      this.upperBody.add(tie);
    } else if (arch === 1) {
      // Vecina Porteña: flowing tapered coat skirt + warm scarf + shoulder purse!
      const skirt = new THREE.Mesh(HUMAN_GEO.femaleCoatSkirt, this.coatMat);
      skirt.position.y = -0.22;
      const scarf = new THREE.Mesh(HUMAN_GEO.scarf, SCARF_MAT);
      scarf.position.y = 0.66;
      const purse = new THREE.Mesh(PURSE_GEO, BAG_MAT);
      purse.position.set(-0.22, -0.02, 0.05);
      this.upperBody.add(skirt, scarf, purse);
    } else if (arch === 2) {
      // Estudiante / Barrio: sculpted backpack!
      const pack = new THREE.Mesh(BACKPACK_GEO, BAG_MAT);
      pack.position.set(0, 0.38, -0.17);
      this.upperBody.add(pack);
    } else if (arch === 3) {
      // Señor Noir: classic Porteño trenchcoat + scarf
      const skirt = new THREE.Mesh(HUMAN_GEO.maleCoatSkirt, this.coatMat);
      skirt.position.y = -0.22;
      const scarf = new THREE.Mesh(HUMAN_GEO.scarf, DARK_ACC_MAT);
      scarf.position.y = 0.66;
      this.upperBody.add(skirt, scarf);
    }

    // Articulated Jaw-Sculpted Head Group (native +Z chin & organic Bézier face!)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.67, 0);
    this.upperBody.add(this.headGroup);

    const neck = new THREE.Mesh(HUMAN_GEO.neck, skinMat);
    neck.position.y = 0.05;
    const head = new THREE.Mesh(HUMAN_GEO.head, faceMat);
    head.position.y = 0.21;
    head.castShadow = true;
    const nose = new THREE.Mesh(HUMAN_GEO.nose, skinMat);
    nose.position.set(0, 0.2, 0.135);
    const earL = new THREE.Mesh(HUMAN_GEO.ear, skinMat);
    earL.position.set(-0.12, 0.21, -0.01);
    const earR = new THREE.Mesh(HUMAN_GEO.ear, skinMat);
    earR.position.set(0.12, 0.21, -0.01);
    const hair = new THREE.Mesh(HUMAN_GEO.hairShort, hairMat);
    hair.position.set(0, 0.225, -0.01);
    this.headGroup.add(neck, head, nose, earL, earR, hair);

    if (isFemale) {
      // Long layered feminine hair cascade + side framing locks
      const longHair = new THREE.Mesh(HUMAN_GEO.hairLongBack, hairMat);
      longHair.position.set(0, 0.12, -0.085);
      const lockL = new THREE.Mesh(HUMAN_GEO.hairSideLock, hairMat);
      lockL.position.set(-0.115, 0.16, 0.01);
      const lockR = new THREE.Mesh(HUMAN_GEO.hairSideLock, hairMat);
      lockR.position.set(0.115, 0.16, 0.01);
      this.headGroup.add(longHair, lockL, lockR);
    } else if (arch === 2) {
      const hatMat = BEANIE_MATS[Math.floor(Math.random() * BEANIE_MATS.length)];
      const hat = new THREE.Mesh(BEANIE_GEO, hatMat);
      hat.position.set(0, 0.25, -0.01);
      this.headGroup.add(hat);
      if (Math.random() > 0.45) {
        const brim = new THREE.Mesh(CAP_BRIM_GEO, hatMat);
        brim.position.set(0, 0.255, 0.125);
        this.headGroup.add(brim);
      }
    } else {
      // Classic sculpted male hair quiff/wave
      const quiff = new THREE.Mesh(HUMAN_GEO.hairQuiff, hairMat);
      quiff.position.set(0, 0.34, 0.045);
      this.headGroup.add(quiff);
    }

    if (this.isHostile || arch === 3 || Math.random() > 0.8) {
      const shades = new THREE.Mesh(GLASSES_GEO, DARK_ACC_MAT);
      shades.position.set(0, 0.225, 0.118);
      this.headGroup.add(shades);
    }

    // Anatomically Tapered 2-Segment Legs (pivoted cleanly at y=0 -> ZERO gaps!)
    const makeLeg = (ox) => {
      const hip = new THREE.Group();
      hip.position.set(ox, 0.86, 0);
      this.bodyPivot.add(hip);
      const thigh = new THREE.Mesh(HUMAN_GEO.thigh, pantsMat);
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.41;
      hip.add(knee);
      const calf = new THREE.Mesh(HUMAN_GEO.calf, pantsMat);
      calf.castShadow = true;
      const shoe = new THREE.Mesh(HUMAN_GEO.shoe, SHOE_MAT);
      shoe.position.set(0, -0.405, 0.055);
      const sole = new THREE.Mesh(HUMAN_GEO.sole, arch === 2 ? WHITE_SOLE_MAT : DARK_ACC_MAT);
      sole.position.set(0, -0.432, 0.055);
      knee.add(calf, shoe, sole);
      return { hip, knee };
    };
    const hipOff = isFemale ? 0.095 : 0.105;
    const lLeg = makeLeg(-hipOff);
    const rLeg = makeLeg(hipOff);
    this.leftLeg = lLeg.hip;
    this.leftKnee = lLeg.knee;
    this.rightLeg = rLeg.hip;
    this.rightKnee = rLeg.knee;

    // Anatomically Tapered 2-Segment Arms snugly seated inside torso shoulders (ZERO air gap!)
    const makeArm = (ox) => {
      const sh = new THREE.Group();
      sh.position.set(ox, 0.55, 0);
      this.upperBody.add(sh);
      const upper = new THREE.Mesh(HUMAN_GEO.upperArm, this.coatMat);
      upper.castShadow = true;
      sh.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.27;
      sh.add(elbow);
      const lower = new THREE.Mesh(HUMAN_GEO.forearm, this.coatMat);
      const hand = new THREE.Mesh(HUMAN_GEO.hand, skinMat);
      hand.position.y = -0.27;
      elbow.add(lower, hand);
      return { sh, elbow };
    };
    const shOff = isFemale ? 0.19 : 0.218;
    const lArm = makeArm(-shOff);
    const rArm = makeArm(shOff);
    this.leftArm = lArm.sh;
    this.leftForearm = lArm.elbow;
    this.rightArm = rArm.sh;
    this.rightForearm = rArm.elbow;

    if (arch === 0) {
      const bc = new THREE.Mesh(BRIEFCASE_GEO, BAG_MAT);
      bc.position.set(0, -0.35, 0.04);
      this.leftForearm.add(bc);
    }

    if (this.isHostile) {
      this.rightArm.rotation.x = -1.35;
      const gun = new THREE.Mesh(ENEMY_GUN_GEO, ENEMY_GUN_MAT);
      gun.position.set(0, -0.27, 0.13);
      this.rightForearm.add(gun);

      const marker = new THREE.Mesh(HOSTILE_MARKER_GEO, HOSTILE_MARKER_MAT);
      marker.position.y = 2.4;
      this.hostileMarker = marker;
      g.add(marker);
    }

    return g;
  }

  fleeFrom(srcX, srcZ, duration = 6.0) {
    if (!this.alive || this.isHostile || this.isAngryBrawler) return;
    const dx = this.x - srcX;
    const dz = this.z - srcZ;
    const d = Math.hypot(dx, dz) || 1;
    this.fleeDirX = dx / d;
    this.fleeDirZ = dz / d;
    this.fleeTimer = Math.max(this.fleeTimer, duration);
  }

  takeDamage(amount, hitDirX = 0, hitDirZ = 0, isHeadshot = false) {
    if (!this.alive) return false;
    this.hp -= amount;

    const dLen = Math.hypot(hitDirX, hitDirZ);
    if (dLen > 0.01) {
      this.hitDirX = hitDirX / dLen;
      this.hitDirZ = hitDirZ / dLen;
    } else {
      this.hitDirX = -Math.sin(this.yaw);
      this.hitDirZ = -Math.cos(this.yaw);
    }

    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.deathTimer = 32;
      this.deathFall = 0.01;
      this.beingTreated = false;
      if (this.hostileMarker) this.hostileMarker.visible = false;

      // Launch backward along gunshot vector!
      const kick = isHeadshot ? 5.6 : Math.min(6.4, 2.6 + amount * 0.055);
      this._launchRagdoll(this.hitDirX * kick, isHeadshot ? 2.4 : 1.35, this.hitDirZ * kick, false);
      return true;
    }

    // Non-lethal hit -> visceral stagger flinch + recoil shove!
    this.hitStaggerTimer = 0.42;
    if (!this.isHostile) {
      this.fleeFrom(this.x - this.hitDirX * 10, this.z - this.hitDirZ * 10, 7.5);
    }
    return false;
  }

  _launchRagdoll(vx, vy, vz, isVehicleHit = false) {
    this.ragActive = true;
    this.ragTime = 0;
    this.ragBounced = false;
    this.ragVx = vx;
    this.ragVy = vy;
    this.ragVz = vz;

    // Face either toward or away from launch direction for natural forward/back tumble
    const spd = Math.hypot(vx, vz);
    if (spd > 0.5) {
      this.yaw = Math.atan2(-vx, -vz);
    }
    this.ragFaceUp = isVehicleHit ? (Math.random() > 0.35 ? -1 : 1) : -1;
    this.ragPitch = 0;
    this.ragRoll = (Math.random() - 0.5) * 0.35;
    this.ragSpinX = isVehicleHit
      ? this.ragFaceUp * (6.2 + Math.min(6.0, spd * 0.38))
      : this.ragFaceUp * (3.6 + Math.random() * 1.6);
    this.ragSpinZ = (Math.random() - 0.5) * (isVehicleHit ? 7.5 : 2.6);
  }

  knockbackFromVehicle(vehicle) {
    if (!this.alive) return false;
    const carSpd = Math.hypot(vehicle.vx, vehicle.vz);
    const dx = this.x - vehicle.x;
    const dz = this.z - vehicle.z;
    const dLen = Math.hypot(dx, dz) || 1;
    const vLen = carSpd || 1;
    // Blend car velocity + hood-deflection normal so pedestrians fly off hoods realistically!
    let lx = (vehicle.vx / vLen) * 0.78 + (dx / dLen) * 0.45;
    let lz = (vehicle.vz / vLen) * 0.78 + (dz / dLen) * 0.45;
    const lLen = Math.hypot(lx, lz) || 1;
    lx /= lLen;
    lz /= lLen;

    const launchHoriz = Math.min(19.0, 5.5 + carSpd * 0.88);
    const launchUp = Math.min(8.6, 3.2 + carSpd * 0.27);

    this.hp = 0;
    this.alive = false;
    this.deathTimer = 32;
    this.beingTreated = false;
    if (this.hostileMarker) this.hostileMarker.visible = false;
    this._launchRagdoll(lx * launchHoriz, launchUp, lz * launchHoriz, true);
    return true;
  }

  /**
   * Launches an NPC flying off a crashed motorcycle with real ballistic ragdoll & speed-scaled damage!
   * Moderate crashes leave them tumbled & injured before scrambling up to flee; brutal crashes kill them!
   */
  ejectFromMoto(moto, launchVx, launchVz, impactSpeed) {
    const hSpd = Math.hypot(launchVx, launchVz);
    const targetSpd = Math.min(22.0, Math.max(9.5, hSpd * 1.05));
    const lx = hSpd > 0.1 ? (launchVx / hSpd) * targetSpd : Math.sin(moto.yaw) * targetSpd;
    const lz = hSpd > 0.1 ? (launchVz / hSpd) * targetSpd : Math.cos(moto.yaw) * targetSpd;
    const vy = Math.min(8.8, 4.6 + impactSpeed * 0.24);

    this.x = moto.x + (lx / targetSpd) * 0.55;
    this.z = moto.z + (lz / targetSpd) * 0.55;
    this.y = 1.15;
    this.mesh.position.set(this.x, this.y, this.z);

    const dmg = Math.min(60, Math.max(18, Math.round((impactSpeed - 7.0) * 3.4)));
    this.hp -= dmg;
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.deathTimer = 32;
      this.beingTreated = false;
      this.surviveRecoverTimer = 0;
    } else {
      // Survived the crash with injuries -> ragdoll flies, bounces, skids, then scrambles up to flee!
      this.surviveRecoverTimer = 1.65;
      this.fleeFrom(moto.x, moto.z, 9.0);
    }
    this._launchRagdoll(lx, vy, lz, true);
    return !this.alive;
  }

  /**
   * Throws an NPC driver out of their car door or shoves them off their motorcycle onto the asphalt!
   * They tumble/bounce on the pavement, stay down bruised briefly, then scramble up and flee in panic!
   */
  throwFromCarjack(vehicle, isMoto = false) {
    const rightX = Math.cos(vehicle.yaw);
    const rightZ = -Math.sin(vehicle.yaw);
    // Car: yank driver out through left driver's door (+right side in vehicle local coords).
    // Moto: shove biker violently off the opposite side (-right side) onto the street!
    const throwDir = isMoto ? -1 : 1;
    const spawnDist = isMoto ? 0.72 : vehicle.halfW + 0.85;

    this.x = vehicle.x + rightX * throwDir * spawnDist;
    this.z = vehicle.z + rightZ * throwDir * spawnDist;
    this.y = isMoto ? 0.92 : 0.72;
    this.mesh.position.set(this.x, this.y, this.z);

    const throwSpd = isMoto ? 6.6 : 5.4;
    const lx = rightX * throwDir * throwSpd + (Math.random() - 0.5) * 1.2;
    const lz = rightZ * throwDir * throwSpd + (Math.random() - 0.5) * 1.2;
    const vy = isMoto ? 3.4 : 2.6;

    this.hp = Math.max(12, this.hp - (isMoto ? 14 : 10));
    this.surviveRecoverTimer = 1.65;
    if (this.alive && Math.random() < 0.3) {
      // ~30% of surviving carjacked drivers get furious and come after the player with fists!
      this.isAngryBrawler = true;
      this.fleeTimer = 0;
      this.brawlCooldown = 0.45;
      this.brawlTimer = 18.0;
      this.punchAnimTimer = 0;
    } else {
      this.isAngryBrawler = false;
      this.fleeFrom(vehicle.x, vehicle.z, 10.0);
    }
    this._launchRagdoll(lx, vy, lz, true);
  }

  revive() {
    this.alive = true;
    this.hp = this.isHostile ? 95 : 40;
    this.deathTimer = 0;
    this.deathFall = 0;
    this.beingTreated = false;
    this.fleeTimer = 0;
    this.isAngryBrawler = false;
    this.brawlCooldown = 0;
    this.brawlTimer = 0;
    this.punchAnimTimer = 0;
    this.hitStaggerTimer = 0;
    this.startleTimer = 0;
    this.ragActive = false;
    this.ragVx = 0;
    this.ragVy = 0;
    this.ragVz = 0;
    this.ragPitch = 0;
    this.ragRoll = 0;
    this.navState = 'sidewalk';
    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.position.set(0, 0, 0);
    this.upperBody.rotation.set(0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);
    this.y = 0.28;
    this.mesh.position.set(this.x, this.y, this.z);
    if (this.hostileMarker) this.hostileMarker.visible = this.isHostile;
  }

  _updateRagdoll(dt, collisions) {
    this.ragTime += dt;
    const floorY = 0.14;

    if (this.ragActive) {
      this.x += this.ragVx * dt;
      this.z += this.ragVz * dt;
      this.ragVy -= 23.5 * dt;
      this.y += this.ragVy * dt;

      // Bounce off building walls cleanly while airborne/sliding!
      if (collisions) {
        const res = collisions.resolveCircle(this.x, this.z, this.radius);
        this.x = res.x;
        this.z = res.z;
        if (res.hit) {
          const vn = this.ragVx * res.normalX + this.ragVz * res.normalZ;
          if (vn < 0) {
            this.ragVx -= 1.45 * vn * res.normalX;
            this.ragVz -= 1.45 * vn * res.normalZ;
            this.ragVx *= 0.65;
            this.ragVz *= 0.65;
          }
        }
      }

      if (this.y > floorY + 0.02) {
        // Tumbling & flailing mid-air!
        this.ragPitch += this.ragSpinX * dt;
        this.ragRoll += this.ragSpinZ * dt;
        const flail = Math.sin(this.ragTime * 16);
        this.leftArm.rotation.x = -2.0 + flail * 0.85;
        this.rightArm.rotation.x = -1.8 - flail * 0.85;
        this.leftArm.rotation.z = -0.65 - flail * 0.35;
        this.rightArm.rotation.z = 0.65 + flail * 0.35;
        this.leftForearm.rotation.x = -0.65;
        this.rightForearm.rotation.x = -0.65;
        this.leftLeg.rotation.x = -0.5 + flail * 0.65;
        this.rightLeg.rotation.x = 0.45 - flail * 0.65;
        this.leftKnee.rotation.x = 0.85 + flail * 0.3;
        this.rightKnee.rotation.x = 0.75 - flail * 0.3;
      } else {
        this.y = floorY;
        if (!this.ragBounced && this.ragVy < -3.6) {
          // Real asphalt impact bounce!
          this.ragBounced = true;
          this.ragVy = Math.min(3.8, -this.ragVy * 0.34);
          this.ragVx *= 0.56;
          this.ragVz *= 0.56;
          this.ragSpinX *= 0.45;
          this.ragSpinZ *= 0.45;
        } else {
          this.ragVy = 0;
          const drag = Math.exp(-8.5 * dt);
          this.ragVx *= drag;
          this.ragVz *= drag;

          // Settle flat on back or chest with relaxed splayed limbs!
          const targetPitch = this.ragFaceUp * (Math.PI * 0.48);
          this.ragPitch += (targetPitch - this.ragPitch) * Math.min(1, dt * 11);
          this.ragRoll += (0 - this.ragRoll) * Math.min(1, dt * 9);

          const settle = Math.min(1, dt * 8);
          this.leftArm.rotation.x += (-0.55 - this.leftArm.rotation.x) * settle;
          this.rightArm.rotation.x += (-0.25 - this.rightArm.rotation.x) * settle;
          this.leftArm.rotation.z += (-0.48 - this.leftArm.rotation.z) * settle;
          this.rightArm.rotation.z += (0.58 - this.rightArm.rotation.z) * settle;
          this.leftForearm.rotation.x += (-0.35 - this.leftForearm.rotation.x) * settle;
          this.rightForearm.rotation.x += (-0.45 - this.rightForearm.rotation.x) * settle;
          this.leftLeg.rotation.x += (0.18 - this.leftLeg.rotation.x) * settle;
          this.rightLeg.rotation.x += (-0.12 - this.rightLeg.rotation.x) * settle;
          this.leftKnee.rotation.x += (0.38 - this.leftKnee.rotation.x) * settle;
          this.rightKnee.rotation.x += (0.22 - this.rightKnee.rotation.x) * settle;

          if (Math.hypot(this.ragVx, this.ragVz) < 0.08 && Math.abs(this.ragPitch - targetPitch) < 0.04) {
            this.ragActive = false;
          }
        }
      }

      this.bodyPivot.rotation.set(this.ragPitch, 0, this.ragRoll);
      this.bodyPivot.position.y = 0.06;
      this.mesh.position.set(this.x, this.y, this.z);
      this.mesh.rotation.y = this.yaw;
    }
  }

  update(dt, player, collisions, vehicles, onHostileShoot, onRunOver, signalState = 'ns_green') {
    if (!this.alive) {
      this._updateRagdoll(dt, collisions);
      if (!this.beingTreated) {
        this.deathTimer -= dt;
      }
      return;
    }

    // Non-lethal moto-ejection ragdoll flight + asphalt skid + injured scramble-up!
    if (this.surviveRecoverTimer > 0) {
      this.surviveRecoverTimer = Math.max(0, this.surviveRecoverTimer - dt);
      if (this.ragActive) {
        this._updateRagdoll(dt, collisions);
      } else {
        const recover = Math.min(1, dt * 8);
        this.bodyPivot.rotation.x += (0 - this.bodyPivot.rotation.x) * recover;
        this.bodyPivot.rotation.z *= 0.85;
        this.bodyPivot.position.y += (0 - this.bodyPivot.position.y) * recover;
        this.y += (0.28 - this.y) * recover;
        this.mesh.position.set(this.x, this.y, this.z);
      }
      if (this.surviveRecoverTimer <= 0) {
        this.ragActive = false;
        this.bodyPivot.rotation.set(0, 0, 0);
        this.bodyPivot.position.set(0, 0, 0);
        this.leftArm.rotation.set(0, 0, 0);
        this.rightArm.rotation.set(0, 0, 0);
      }
      return;
    }

    this.idlePhase += dt;
    if (this.recoilKick > 0) this.recoilKick = Math.max(0, this.recoilKick - dt * 7);
    if (this.hostileMarker) this.hostileMarker.rotation.y += dt * 3;

    // Vehicle collision + Near-Miss Startle Jump-Back!
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.exploded) continue;
      const spd = Math.hypot(v.vx, v.vz);
      if (spd < 4.2) continue;
      const dx = this.x - v.x;
      const dz = this.z - v.z;
      const distSq = dx * dx + dz * dz;
      const hitR = v.halfW + 0.78;
      if (distSq < hitR * hitR) {
        this.knockbackFromVehicle(v);
        if (onRunOver) onRunOver(this, v);
        return;
      }
      // Near-miss dodge reaction for civilians when a fast car barrels toward them!
      if (!this.isHostile && this.startleTimer <= 0 && spd > 7.5 && distSq < 72) {
        const dist = Math.sqrt(distSq) || 1;
        const approachDot = (v.vx * dx + v.vz * dz) / (spd * dist);
        if (approachDot > 0.74) {
          // Jump laterally out of the car's lane with raised hands!
          const sideSign = (dx * -v.vz + dz * v.vx) >= 0 ? 1 : -1;
          this.startleDirX = (-v.vz / spd) * sideSign;
          this.startleDirZ = (v.vx / spd) * sideSign;
          this.startleTimer = 0.58;
        }
      }
    }

    // Active gunshot hit-stagger animation (visceral flinch + shove back!)
    if (this.hitStaggerTimer > 0) {
      this.hitStaggerTimer = Math.max(0, this.hitStaggerTimer - dt);
      if (this.hitStaggerTimer <= 0 && this.isHostile) {
        this.strafeDir = -this.strafeDir;
        this.strafeTimer = 1.6 + Math.random() * 1.2;
      }
      const t = this.hitStaggerTimer / 0.42;
      const pulse = Math.sin(t * Math.PI);
      this.x += this.hitDirX * (2.6 * t) * dt;
      this.z += this.hitDirZ * (2.6 * t) * dt;
      const res = collisions.resolveCircle(this.x, this.z, this.radius);
      this.x = res.x;
      this.z = res.z;

      this.upperBody.rotation.x = -0.46 * pulse;
      this.upperBody.rotation.y = (this.hitDirX >= 0 ? 0.35 : -0.35) * pulse;
      this.headGroup.rotation.x = -0.55 * pulse;
      this.leftArm.rotation.x = -1.25 * pulse;
      this.rightArm.rotation.x = -1.1 * pulse;
      this.leftArm.rotation.z = -0.55 * pulse;
      this.rightArm.rotation.z = 0.55 * pulse;
      this.leftKnee.rotation.x = 0.35 * pulse;
      this.rightKnee.rotation.x = 0.25 * pulse;

      this.mesh.position.set(this.x, this.y, this.z);
      this.mesh.rotation.y = this.yaw;
      return;
    }

    // Near-miss startled jump-back animation!
    if (this.startleTimer > 0) {
      this.startleTimer = Math.max(0, this.startleTimer - dt);
      const t = this.startleTimer / 0.58;
      const hop = Math.sin(t * Math.PI);
      this.x += this.startleDirX * 4.4 * dt;
      this.z += this.startleDirZ * 4.4 * dt;
      const res = collisions.resolveCircle(this.x, this.z, this.radius);
      this.x = res.x;
      this.z = res.z;

      this.bodyPivot.position.y = hop * 0.22;
      this.upperBody.rotation.x = -0.22 * hop;
      this.leftArm.rotation.x = -2.15 * hop;
      this.rightArm.rotation.x = -2.05 * hop;
      this.leftArm.rotation.z = -0.42 * hop;
      this.rightArm.rotation.z = 0.42 * hop;
      this.leftForearm.rotation.x = -0.85 * hop;
      this.rightForearm.rotation.x = -0.85 * hop;
      this.leftLeg.rotation.x = -0.35 * hop;
      this.rightLeg.rotation.x = 0.25 * hop;
      this.leftKnee.rotation.x = 0.6 * hop;
      this.rightKnee.rotation.x = 0.45 * hop;

      this.mesh.position.set(this.x, this.y, this.z);
      this.mesh.rotation.y = this.yaw;
      return;
    }

    this.bodyPivot.position.y *= 0.82;
    this.bodyPivot.rotation.x *= 0.82;

    if (this.isHostile) {
      this._updateHostile(dt, player, collisions, onHostileShoot);
    } else if (this.isAngryBrawler && !this.ragActive) {
      this._updateAngryBrawler(dt, player, collisions, vehicles);
    } else {
      this._updateCivilian(dt, collisions, vehicles, signalState);
    }

    // Hard OBB pushout against ALL vehicles (parked, stopped, slow & wrecks) so NPCs NEVER clip through cars!
    this._resolveVehicleObstacles(vehicles);
    const groundY = getGroundHeight(this.x, this.z);
    this.y += (groundY - this.y) * Math.min(1, dt * 14);

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
  }

  /**
   * Committed World-Space Corner Detour around parked/stopped vehicles:
   * - When a vehicle blocks the NPC's path, picks ONE clear corner waypoint past the vehicle
   *   and walks in a straight, steady line to it (ZERO oscillation, ZERO spinning in place!).
   */
  _steerAroundVehicles(dt, mx, mz, vehicles, collisions) {
    if (this._detourCooldown > 0) this._detourCooldown = Math.max(0, this._detourCooldown - dt);

    // 1. Continue walking straight toward active detour corner until reached or expired
    if (this._detourTimer > 0) {
      this._detourTimer -= dt;
      const dx = this._detourX - this.x;
      const dz = this._detourZ - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.9 || this._detourTimer <= 0) {
        this._detourTimer = 0;
        this._detourCooldown = 0.25;
      } else {
        return { x: dx / dist, z: dz / dist, avoiding: true };
      }
    }

    if (!vehicles || vehicles.length === 0 || this._detourCooldown > 0) {
      return { x: mx, z: mz, avoiding: false };
    }

    const mLen = Math.hypot(mx, mz) || 1;
    const dmx = mx / mLen;
    const dmz = mz / mLen;

    // 2. Check if a point 1.15m ahead along our desired heading falls inside any vehicle's padded OBB
    const probeX = this.x + dmx * 1.15;
    const probeZ = this.z + dmz * 1.15;
    let blocker = null;
    let bSin = 0;
    let bCos = 1;

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const dx = probeX - v.x;
      const dz = probeZ - v.z;
      const maxR = v.halfL + 2.4;
      if (dx * dx + dz * dz > maxR * maxR) continue;

      const sinY = Math.sin(v.yaw);
      const cosY = Math.cos(v.yaw);
      const lx = dx * cosY - dz * sinY;
      const lz = dx * sinY + dz * cosY;

      if (Math.abs(lx) < v.halfW + 0.75 && Math.abs(lz) < v.halfL + 0.85) {
        blocker = v;
        bSin = sinY;
        bCos = cosY;
        break;
      }
    }

    if (!blocker) return { x: mx, z: mz, avoiding: false };

    // 3. Evaluate the 4 padded corners around the blocking vehicle & pick the best reachable one!
    const cw = blocker.halfW + 1.35;
    const cl = blocker.halfL + 1.45;
    const corners = [
      { lx: cw, lz: cl },
      { lx: -cw, lz: cl },
      { lx: cw, lz: -cl },
      { lx: -cw, lz: -cl }
    ];

    let bestX = 0;
    let bestZ = 0;
    let bestScore = -Infinity;

    for (let i = 0; i < 4; i++) {
      const c = corners[i];
      const wx = blocker.x + c.lx * bCos + c.lz * bSin;
      const wz = blocker.z - c.lx * bSin + c.lz * bCos;

      // Skip corners that are inside a building/wall
      if (collisions) {
        const hitCheck = collisions.resolveCircle(wx, wz, 0.35);
        if (hitCheck.hit) continue;
      }

      const toX = wx - this.x;
      const toZ = wz - this.z;
      const dist = Math.hypot(toX, toZ);
      if (dist < 0.8) continue;

      // Prefer corners that move forward in our desired direction (dmx, dmz) and are reasonably close
      const forwardDot = (toX * dmx + toZ * dmz) / dist;
      const score = forwardDot * 5.0 - dist * 0.45;
      if (score > bestScore) {
        bestScore = score;
        bestX = wx;
        bestZ = wz;
      }
    }

    if (bestScore > -Infinity) {
      this._detourX = bestX;
      this._detourZ = bestZ;
      this._detourTimer = 2.6;
      const dx = bestX - this.x;
      const dz = bestZ - this.z;
      const d = Math.hypot(dx, dz) || 1;
      return { x: dx / d, z: dz / d, avoiding: true };
    }

    // All 4 corners blocked -> reverse smoothly!
    return { x: -dmx, z: -dmz, avoiding: true };
  }

  /**
   * Exact 2D Circle-vs-OBB collision pushout against ALL vehicles (parked, slow, or wrecked).
   */
  _resolveVehicleObstacles(vehicles) {
    if (!vehicles) return;
    const r = this.radius + 0.12;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const dx = this.x - v.x;
      const dz = this.z - v.z;
      const maxReach = v.halfL + r + 0.6;
      if (dx * dx + dz * dz > maxReach * maxReach) continue;

      const sinY = Math.sin(v.yaw);
      const cosY = Math.cos(v.yaw);
      const lx = dx * cosY - dz * sinY;
      const lz = dx * sinY + dz * cosY;

      const cx = Math.max(-v.halfW, Math.min(v.halfW, lx));
      const cz = Math.max(-v.halfL, Math.min(v.halfL, lz));
      const ox = lx - cx;
      const oz = lz - cz;
      const distSq = ox * ox + oz * oz;

      if (distSq < r * r) {
        let pushLx = 0;
        let pushLz = 0;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const overlap = r - dist;
          pushLx = (ox / dist) * overlap;
          pushLz = (oz / dist) * overlap;
        } else {
          const penX = v.halfW - Math.abs(lx);
          const penZ = v.halfL - Math.abs(lz);
          if (penX < penZ) pushLx = (lx >= 0 ? 1 : -1) * (penX + r);
          else pushLz = (lz >= 0 ? 1 : -1) * (penZ + r);
        }
        this.x += pushLx * cosY + pushLz * sinY;
        this.z += -pushLx * sinY + pushLz * cosY;
      }
    }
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
      const steered = this._steerAroundVehicles(dt, this.fleeDirX, this.fleeDirZ, vehicles, collisions);
      const sLen = Math.hypot(steered.x, steered.z) || 1;
      const fx = steered.x / sLen;
      const fz = steered.z / sLen;
      this.x += fx * speed * dt;
      this.z += fz * speed * dt;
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
    let speed = this.walkSpeed;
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
      const prevX = this.x;
      const prevZ = this.z;
      const steered = this._steerAroundVehicles(dt, mx, mz, vehicles, collisions);
      mx = steered.x;
      mz = steered.z;
      const len = Math.hypot(mx, mz) || 1;
      mx /= len;
      mz /= len;
      this.x += mx * speed * dt;
      this.z += mz * speed * dt;

      const res = collisions.resolveCircle(this.x, this.z, this.radius);
      this.x = res.x;
      this.z = res.z;
      if (res.hit) {
        this._detourTimer = 0;
        if (this.navState === 'sidewalk') {
          this.dir = -this.dir;
        }
      } else if (steered.avoiding) {
        const moved = Math.hypot(this.x - prevX, this.z - prevZ);
        if (moved < speed * dt * 0.25) {
          this._avoidStuckTimer += dt;
          if (this._avoidStuckTimer > 0.85) {
            this._detourTimer = 0;
            this._detourCooldown = 0.6;
            if (this.navState === 'sidewalk') this.dir = -this.dir;
            this._avoidStuckTimer = 0;
          }
        } else {
          this._avoidStuckTimer = Math.max(0, this._avoidStuckTimer - dt);
        }
      }

      // Smooth human turning (eliminates instant 180-degree twitching/spinning!)
      const targetYaw = Math.atan2(mx, mz);
      let dYaw = targetYaw - this.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.yaw += dYaw * Math.min(1, dt * 7.0);
      const strideFreq = this.navState === 'jaywalk' ? 10.4 : 4.2 + this.walkSpeed * 1.15;
      const strideAmp = this.navState === 'jaywalk' ? 0.56 : 0.34 + this.walkSpeed * 0.05;
      this._animateStride(dt, strideFreq, strideAmp, false);
    } else {
      // Expressive Waiting-at-Crosswalk Idle Gestures (checking watch/phone, shifting weight, glancing at traffic!)
      const r = Math.min(1, dt * 8);
      this.leftLeg.rotation.x *= 0.84;
      this.rightLeg.rotation.x *= 0.84;
      this.leftKnee.rotation.x *= 0.84;
      this.rightKnee.rotation.x *= 0.84;
      this.bodyPivot.rotation.z += (Math.sin(this.idlePhase * 1.1 + this.gaitPhaseOffset) * 0.025 - this.bodyPivot.rotation.z) * r;
      this.upperBody.rotation.x *= 0.85;
      this.upperBody.rotation.y += (Math.sin(this.idlePhase * 0.8) * 0.08 - this.upperBody.rotation.y) * r;
      this.upperBody.position.y = 0.84 + Math.sin(this.idlePhase * 2.3) * 0.015;

      if (this.idleGesture === 1) {
        // Looking down at wristwatch / cell phone while waiting for green light!
        this.leftArm.rotation.x += (-0.75 - this.leftArm.rotation.x) * r;
        this.leftForearm.rotation.x += (-1.05 - this.leftForearm.rotation.x) * r;
        this.rightArm.rotation.x *= 0.85;
        this.rightForearm.rotation.x += (-0.22 - this.rightForearm.rotation.x) * r;
        this.headGroup.rotation.x += (0.28 - this.headGroup.rotation.x) * r;
        this.headGroup.rotation.y += (0.22 - this.headGroup.rotation.y) * r;
      } else {
        this.leftArm.rotation.x *= 0.84;
        this.rightArm.rotation.x *= 0.84;
        this.leftArm.rotation.z *= 0.82;
        this.rightArm.rotation.z *= 0.82;
        this.leftForearm.rotation.x += (-0.18 - this.leftForearm.rotation.x) * r;
        this.rightForearm.rotation.x += (-0.18 - this.rightForearm.rotation.x) * r;
        this.headGroup.rotation.x *= 0.85;
        this.headGroup.rotation.y = Math.sin(this.waitTimer * 1.9) * 0.58;
      }
    }

    const targetY = getGroundHeight(this.x, this.z);
    this.y += (targetY - this.y) * Math.min(1, dt * 10);
  }

  _animateStride(dt, freq, amp, isPanic = false) {
    this.walkCycle += dt * freq;
    const s = Math.sin(this.walkCycle);
    const c = Math.cos(this.walkCycle);
    const isFemale = this.arch === 1;

    // Articulated hip & knee bend with natural swing-through lift!
    this.leftLeg.rotation.x = s * amp;
    this.rightLeg.rotation.x = -s * amp;
    this.leftKnee.rotation.x = Math.max(0.06, (-s * amp + Math.max(0, c) * 0.34) * 1.2);
    this.rightKnee.rotation.x = Math.max(0.06, (s * amp + Math.max(0, -c) * 0.34) * 1.2);

    // Expressive pelvis hip-roll & shoulder counter-twist!
    this.bodyPivot.rotation.z = s * (isPanic ? 0.08 : isFemale ? 0.055 : 0.028);
    this.upperBody.rotation.y = -s * amp * (isPanic ? 0.34 : 0.26);
    this.upperBody.rotation.x = isPanic ? 0.3 : 0.055;
    this.upperBody.position.y = 0.84 + Math.abs(c) * (isPanic ? 0.055 : 0.028);

    if (isPanic) {
      // Authentic terrified flee: hunched forward, frantic arm pump / shielding head, glancing back!
      this.leftArm.rotation.x = -1.85 + s * 0.65;
      this.rightArm.rotation.x = -1.75 - s * 0.65;
      this.leftArm.rotation.z = -0.32;
      this.rightArm.rotation.z = 0.32;
      this.leftForearm.rotation.x = -0.95;
      this.rightForearm.rotation.x = -0.95;
      this.headGroup.rotation.x = -0.12;
      this.headGroup.rotation.y = Math.sin(this.idlePhase * 4.8) * 0.55;
    } else {
      // Archetype-specific Porteño arm gestures!
      const lArmAmp = this.arch === 0 ? 0.32 : isFemale ? 0.36 : 0.82; // Briefcase / purse arm steadier!
      this.leftArm.rotation.x = -s * amp * lArmAmp;
      this.rightArm.rotation.x = s * amp * 0.82;
      this.leftArm.rotation.z *= 0.84;
      this.rightArm.rotation.z *= 0.84;
      this.leftForearm.rotation.x = isFemale ? -0.68 : -0.22 - Math.max(0, s * 0.42);
      this.rightForearm.rotation.x = -0.22 - Math.max(0, -s * 0.42);
      this.headGroup.rotation.x *= 0.88;
      this.headGroup.rotation.y = Math.sin(this.idlePhase * 0.75 + this.gaitPhaseOffset) * 0.14;
    }
  }

  _updateAngryBrawler(dt, player, collisions, vehicles) {
    this.brawlTimer -= dt;
    this.brawlCooldown = Math.max(0, this.brawlCooldown - dt);
    this.punchAnimTimer = Math.max(0, this.punchAnimTimer - dt);

    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz) || 1;

    // Give up if player is downed, drove/ran >22m away, or >18s elapsed
    if (!player.alive || this.brawlTimer <= 0 || dist > 22) {
      this.isAngryBrawler = false;
      this.punchAnimTimer = 0;
      this.navState = 'sidewalk';
      return;
    }

    const nx = dx / dist;
    const nz = dz / dist;
    this.yaw = Math.atan2(dx, dz);

    if (dist >= 1.8) {
      const steered = this._steerAroundVehicles(dt, nx, nz, vehicles, collisions);
      const sLen = Math.hypot(steered.x, steered.z) || 1;
      const mx = steered.x / sLen;
      const mz = steered.z / sLen;
      this.x += mx * 5.1 * dt;
      this.z += mz * 5.1 * dt;
      const res = collisions.resolveCircle(this.x, this.z, this.radius);
      this.x = res.x;
      this.z = res.z;
      this._animateStride(dt, 11.2, 0.58, false);
      this.upperBody.rotation.x = 0.22;
    } else {
      this.leftLeg.rotation.x *= 0.82;
      this.rightLeg.rotation.x *= 0.82;
      this.leftKnee.rotation.x *= 0.82;
      this.rightKnee.rotation.x *= 0.82;
      this.bodyPivot.rotation.z *= 0.82;
      this.upperBody.position.y = 0.84;

      if (!player.inVehicle && this.brawlCooldown <= 0) {
        this.brawlCooldown = 1.1;
        this.punchAnimTimer = 0.36;
        player.takeDamage(6, 'melee', nx, nz);
      }
    }

    // Melee punch arm animation & boxer guard up close
    if (this.punchAnimTimer > 0) {
      const p = Math.sin((this.punchAnimTimer / 0.36) * Math.PI);
      this.rightArm.rotation.x = -0.55 - 1.25 * p;
      this.rightForearm.rotation.x = -0.95 + 0.8 * p;
      this.leftArm.rotation.x = -1.15;
      this.leftForearm.rotation.x = -1.25;
      this.upperBody.rotation.y = -0.45 * p;
      this.upperBody.rotation.x = 0.2 * p;
    } else if (dist < 3.2) {
      this.leftArm.rotation.x = -1.1;
      this.leftForearm.rotation.x = -1.2;
      this.rightArm.rotation.x = -1.05;
      this.rightForearm.rotation.x = -1.15;
    }
  }

  _updateHostile(dt, player, collisions, onHostileShoot) {
    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist;
    const nz = dz / dist;
    this.yaw = Math.atan2(dx, dz);

    let moving = false;
    let strideRate = 7.5;

    if (dist < 54) {
      this.strafeTimer -= dt;
      if (this.strafeTimer <= 0) {
        this.strafeDir = -this.strafeDir;
        this.strafeTimer = 1.6 + Math.random() * 1.2;
      }

      const px = -nz * this.strafeDir;
      const pz = nx * this.strafeDir;

      if (dist >= 18) {
        // Advance toward effective combat range
        const step = 3.5 * dt;
        this.x += nx * step;
        this.z += nz * step;
        moving = true;
        strideRate = 7.5;
      } else if (dist >= 6.5) {
        // Tactical lateral strafe while firing
        const step = 2.3 * dt;
        this.x += px * step;
        this.z += pz * step;
        moving = true;
        strideRate = 6.2;
      } else {
        // Too close: backpedal + lateral strafe to avoid standing point-blank
        let mx = -nx * 1.7 + px * 1.85;
        let mz = -nz * 1.7 + pz * 1.85;
        const mLen = Math.hypot(mx, mz) || 1;
        const step = 2.4 * dt;
        this.x += (mx / mLen) * step;
        this.z += (mz / mLen) * step;
        moving = true;
        strideRate = 6.5;
      }

      const res = collisions.resolveCircle(this.x, this.z, this.radius);
      this.x = res.x;
      this.z = res.z;
      if (res.hit) {
        this.strafeDir = -this.strafeDir;
        this.strafeTimer = 1.6 + Math.random() * 1.2;
      }
    }

    if (moving) {
      this.walkCycle += dt * strideRate;
      const s = Math.sin(this.walkCycle);
      this.leftLeg.rotation.x = s * 0.44;
      this.rightLeg.rotation.x = -s * 0.44;
      this.leftKnee.rotation.x = Math.max(0.08, -s * 0.55);
      this.rightKnee.rotation.x = Math.max(0.08, s * 0.55);
      this.upperBody.position.y = 0.84 + Math.abs(Math.cos(this.walkCycle)) * 0.03;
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
      const blocked = collisions.raycastStatic(this.x, 1.45, this.z, nx, 0, nz, dist - 0.8);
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
    if (!this._livingBuf) this._livingBuf = [];
    const out = this._livingBuf;
    out.length = 0;
    for (let i = 0; i < this.hostiles.length; i++) {
      if (this.hostiles[i].alive) out.push(this.hostiles[i]);
    }
    for (let i = 0; i < this.civilians.length; i++) {
      if (this.civilians[i].alive) out.push(this.civilians[i]);
    }
    return out;
  }

  _trimCivilians(refX, refZ) {
    while (this.civilians.length > this.maxCivilians + 8) {
      let pickIdx = -1;
      let bestScore = -Infinity;
      for (let i = 0; i < this.civilians.length - 1; i++) {
        const c = this.civilians[i];
        if (c.beingTreated) continue;
        const dist = Math.hypot(c.x - refX, c.z - refZ);
        const score = (!c.alive ? 10000 : 0) + dist - i * 0.5;
        if (score > bestScore) {
          bestScore = score;
          pickIdx = i;
        }
      }
      if (pickIdx === -1) break;
      const [removed] = this.civilians.splice(pickIdx, 1);
      if (removed) removed.dispose();
    }
  }

  /**
   * Spawns a real ragdolling NPC ejected from an NPC traffic motorcycle during a hard collision!
   */
  spawnEjectedMotoRider(moto, launchVx, launchVz, impactSpeed) {
    const plan = this._randomSidewalkPlanNear(moto.x, moto.z);
    const rider = new NPC(this.scene, moto.x, moto.z, false, plan);
    const killed = rider.ejectFromMoto(moto, launchVx, launchVz, impactSpeed);
    this.civilians.push(rider);
    this._trimCivilians(moto.x, moto.z);
    return { rider, killed };
  }

  /**
   * Spawns a live NPC driver yanked out of a car door or shoved off a motorcycle by the player!
   */
  spawnJackedDriver(vehicle, isMoto = false) {
    const plan = this._randomSidewalkPlanNear(vehicle.x, vehicle.z);
    const victim = new NPC(this.scene, vehicle.x, vehicle.z, false, plan);
    victim.throwFromCarjack(vehicle, isMoto);
    this.civilians.push(victim);
    this._trimCivilians(vehicle.x, vehicle.z);
    return victim;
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
    this._tick = ((this._tick || 0) + 1) & 1023;
    for (let i = this.civilians.length - 1; i >= 0; i--) {
      const c = this.civilians[i];
      const dx = c.x - player.x;
      const dz = c.z - player.z;
      const dSq = dx * dx + dz * dz;

      c.mesh.visible = dSq < 125 * 125;
      if (dSq > 245 * 245 && c.alive) {
        const plan = this._randomSidewalkPlanNear(player.x, player.z);
        c.x = plan.x;
        c.z = plan.z;
        c.axis = plan.axis;
        c.roadIdx = plan.roadIdx;
        c.sideSign = plan.sideSign;
        c.dir = plan.dir;
        c.navState = 'sidewalk';
        continue;
      }

      if (dSq < 135 * 135) {
        // Stagger far civilian updates (72..135m) to cut NPC CPU cost by ~55%!
        if (dSq > 72 * 72 && ((this._tick + i) & 1) !== 0) continue;
        const stepDt = dSq > 72 * 72 ? Math.min(0.08, dt * 2) : dt;
        c.update(stepDt, player, collisions, vehicles, null, onRunOver, signalState);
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
