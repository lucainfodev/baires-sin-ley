import * as THREE from 'three';
import { HUMAN_GEO, HUMAN_FACES } from './CharacterMeshLib.js';

/**
 * Stylized PS2 / Noir Porteño Protagonist (v2.1 Mobility & Physics Upgrade):
 * - Smooth ground/air acceleration & deceleration inertia (vx, vz)
 * - Responsive sprint, jump with mid-air pose, and Combat Dodge / Esquive (C or Ctrl)
 * - Real Vehicle-Hit Knockback, Knockdown tumble & brief i-frames (never clips/sticks to hoods)
 * - Oriented local-space vehicle pushout so walking next to parked cars is super clean
 */
export class Player {
  constructor(scene) {
    this.scene = scene;

    this.x = -188;
    this.y = 0.28;
    this.z = 122;
    this.vx = 0;
    this.vz = 0;
    this.vy = 0;
    this.yaw = 0;
    this.radius = 0.52;
    this.grounded = true;

    this.health = 100;
    this.maxHealth = 100;
    this.armor = 50;
    this.maxArmor = 100;
    this.money = 0;
    this.alive = true;

    this.inVehicle = null;
    this.walkCycle = 0;
    this.idleTime = 0;
    this.isMoving = false;
    this.isSprinting = false;
    this.aimTimer = 0;
    this.damageFlash = 0;

    // Dodge roll, crouch cover, ADS aiming, recoil & reload animation states
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.dodgeDirX = 0;
    this.dodgeDirZ = 1;
    this.knockdownTimer = 0;
    this.hitVehicleCooldown = 0;
    this.isAiming = false;
    this.isCrouching = false;
    this.isArrestedDown = false;
    this.vehicleAnim = null;
    this.recoilKick = 0;
    this.reloadAnimTimer = 0;
    this.reloadAnimDur = 1.0;
    this.landingSquash = 0;
    this.jumpLeadSide = 1;
    this.hitFlinchTimer = 0;
    this.hitFlinchSide = 1;
    this.knockdownSpinSide = 1;
    this.prevYaw = 0;
    this.turnBank = 0;
    this.currentWeaponId = 'pistol';
    this.meleeTimer = 0;
    this.meleeDur = 0.34;
    this.meleeCombo = 0;
    this.meleeComboReset = 0;

    this.mesh = this._buildMesh();
    this.mesh.position.set(this.x, this.y, this.z);
    this.scene.add(this.mesh);
  }

  _buildMesh() {
    const root = new THREE.Group();

    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 14),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.44, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.03;
    this.shadowDisc = shadowDisc;
    root.add(shadowDisc);

    // Body pivot allows smooth forward roll & knockdown tilt without tipping the shadow disc
    this.bodyPivot = new THREE.Group();
    root.add(this.bodyPivot);

    // Default protagonist palette matched to the cover artwork:
    // Brown leather jacket, charcoal open shirt, classic blue jeans, brown leather boots!
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x6e4124, roughness: 0.48, metalness: 0.14 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x522e18, roughness: 0.54 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.82 });
    this.jacketMat = leatherMat;
    this.shirtMat = shirtMat;
    this.outfitIndex = 0;
    const jeansMat = new THREE.MeshStandardMaterial({ color: 0x2c4b68, roughness: 0.84 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd5a682, roughness: 0.64 });
    const faceMat = HUMAN_FACES.hero;
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x171310, roughness: 0.88 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.6 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xbec6d2, metalness: 0.85, roughness: 0.25 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x523622, roughness: 0.68 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0x281e18, roughness: 0.9 });
    const gunBodyMat = new THREE.MeshStandardMaterial({ color: 0x22262e, metalness: 0.78, roughness: 0.32 });
    const gunGripMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.85 });

    // ==================== HIGH-POLY SMOOTH ORGANIC HUMAN SILHOUETTE ====================
    this.upperBody = new THREE.Group();
    this.upperBody.position.y = 0.94;
    this.bodyPivot.add(this.upperBody);

    // Sculpted Pelvis & Belt with metallic buckle
    const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.14, 8, 14), jeansMat);
    pelvis.rotation.z = Math.PI / 2;
    pelvis.scale.set(0.8, 1, 0.75);
    pelvis.position.y = -0.02;
    this.upperBody.add(pelvis);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 16), beltMat);
    belt.scale.set(1.06, 1, 0.68);
    belt.position.y = 0.05;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.062, 0.04), metalMat);
    buckle.position.set(0, 0.05, 0.145);
    this.upperBody.add(belt, buckle);

    // Smooth tapered chest + open curved leather jacket + broad sculpted shoulders
    const innerTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.56, 16), shirtMat);
    innerTorso.scale.set(1.12, 1, 0.68);
    innerTorso.position.y = 0.34;
    innerTorso.castShadow = true;
    this.upperBody.add(innerTorso);

    // Sculpted Leather Bomber Jacket (curved back + contoured lapels + shoulder yokes)
    const jacketShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.235, 0.2, 0.57, 16, 1, false, Math.PI * 0.22, Math.PI * 1.56),
      leatherMat
    );
    jacketShell.scale.set(1.14, 1, 0.74);
    jacketShell.position.y = 0.34;
    jacketShell.rotation.y = Math.PI;
    jacketShell.castShadow = true;
    this.upperBody.add(jacketShell);

    const shoulderBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.44, 8, 14), leatherMat);
    shoulderBar.rotation.z = Math.PI / 2;
    shoulderBar.position.set(0, 0.56, -0.01);
    shoulderBar.castShadow = true;
    this.upperBody.add(shoulderBar);

    // Metallic zipper trim, angled 3D leather lapels, chest pockets & side gun holster!
    const zipL = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.5, 0.02), metalMat);
    zipL.position.set(-0.075, 0.33, 0.145);
    const zipR = zipL.clone();
    zipR.position.x = 0.075;
    const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.04), leatherMat);
    lapelL.position.set(-0.11, 0.48, 0.15);
    lapelL.rotation.z = 0.26;
    const lapelR = lapelL.clone();
    lapelR.position.x = 0.11;
    lapelR.rotation.z = -0.26;
    const pocketL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.025), collarMat);
    pocketL.position.set(-0.15, 0.22, 0.15);
    const pocketR = pocketL.clone();
    pocketR.position.x = 0.15;
    const holster = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.18, 0.12), beltMat);
    holster.position.set(0.24, -0.02, 0.02);
    const magPouch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.08), beltMat);
    magPouch.position.set(-0.22, 0.03, 0.06);
    // Bomber jacket elastic ribbed waist hem & subtle shoulder epaulette tabs
    const waistRib = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.195, 0.065, 16), collarMat);
    waistRib.scale.set(1.13, 1, 0.72);
    waistRib.position.y = 0.08;
    const epL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.06), collarMat);
    epL.position.set(-0.22, 0.64, -0.01);
    const epR = epL.clone();
    epR.position.x = 0.22;
    this.upperBody.add(zipL, zipR, lapelL, lapelR, pocketL, pocketR, holster, magPouch, waistRib, epL, epR);

    // Raised anatomically curved jacket collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.165, 0.12, 14, 1, true, 0.4, Math.PI * 1.75), collarMat);
    collar.position.set(0, 0.65, -0.02);
    collar.rotation.y = Math.PI;
    this.upperBody.add(collar);

    // Smooth Neck + Oval Sculpted Head + Ears + 3D Nose + Layered Swept-Back Hair
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.65, 0);
    this.upperBody.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.14, 12), skinMat);
    neck.position.y = 0.06;
    this.headGroup.add(neck);

    const headSphere = new THREE.Mesh(HUMAN_GEO.heroHead, faceMat);
    headSphere.position.y = 0.24;
    headSphere.castShadow = true;
    this.headGroup.add(headSphere);

    // Subtle organic nasal tip (blends seamlessly into heroHead's sculpted nasal bridge!) + sculpted ears
    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), skinMat);
    noseTip.scale.set(0.95, 0.85, 1.35);
    noseTip.position.set(0, 0.215, 0.148);
    const earL = new THREE.Mesh(HUMAN_GEO.ear, skinMat);
    earL.scale.setScalar(1.06);
    earL.position.set(-0.132, 0.24, -0.01);
    const earR = earL.clone();
    earR.position.x = 0.132;
    this.headGroup.add(noseTip, earL, earR);

    // Fuller layered dark hair + swept-back pompadour wave, temple taper & sideburns (matches cover art!)
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.156, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hairCap.scale.set(0.93, 1.07, 1.02);
    hairCap.position.set(0, 0.258, -0.012);
    const hairWave = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.13, 8, 12), hairMat);
    hairWave.rotation.z = Math.PI / 2;
    hairWave.rotation.x = -0.18;
    hairWave.position.set(0, 0.378, 0.055);
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.146, 14, 10), hairMat);
    hairBack.scale.set(0.93, 0.88, 0.76);
    hairBack.position.set(0, 0.25, -0.064);
    const sideburnL = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.085, 5, 8), hairMat);
    sideburnL.position.set(-0.128, 0.25, 0.022);
    const sideburnR = sideburnL.clone();
    sideburnR.position.x = 0.128;
    this.headGroup.add(hairCap, hairWave, hairBack, sideburnL, sideburnR);

    // Smooth Two-Segment Capsule Arms snugly seated into jacket shoulders + Rounded Hands
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.275, 0.55, 0);
    this.upperBody.add(this.leftArm);

    const lDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), leatherMat);
    const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.2, 8, 12), leatherMat);
    lUpper.position.y = -0.15;
    lUpper.castShadow = true;
    this.leftArm.add(lDeltoid, lUpper);

    this.leftForearm = new THREE.Group();
    this.leftForearm.position.y = -0.29;
    this.leftArm.add(this.leftForearm);

    const lElbow = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), leatherMat);
    const lLower = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.19, 8, 12), leatherMat);
    lLower.position.y = -0.13;
    const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.054, 0.045, 10), collarMat);
    lCuff.position.y = -0.21;
    const lWatch = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.03, 10), metalMat);
    lWatch.position.y = -0.24;
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 10), skinMat);
    lHand.scale.set(0.85, 1.15, 0.95);
    lHand.position.y = -0.29;
    this.leftForearm.add(lElbow, lLower, lCuff, lWatch, lHand);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.275, 0.55, 0);
    this.upperBody.add(this.rightArm);

    const rDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), leatherMat);
    const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.2, 8, 12), leatherMat);
    rUpper.position.y = -0.15;
    rUpper.castShadow = true;
    this.rightArm.add(rDeltoid, rUpper);

    this.rightForearm = new THREE.Group();
    this.rightForearm.position.y = -0.29;
    this.rightArm.add(this.rightForearm);

    const rElbow = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), leatherMat);
    const rLower = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.19, 8, 12), leatherMat);
    rLower.position.y = -0.13;
    const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.054, 0.045, 10), collarMat);
    rCuff.position.y = -0.21;
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 10), skinMat);
    rHand.scale.set(0.85, 1.15, 0.95);
    rHand.position.y = -0.29;
    this.rightForearm.add(rElbow, rLower, rCuff, rHand);

    // 9mm Pistol
    this.pistolMesh = new THREE.Group();
    this.pistolMesh.position.set(0, -0.3, 0.08);
    const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.068, 0.28), gunBodyMat);
    pSlide.position.set(0, 0.02, 0.1);
    const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.13, 0.068), gunGripMat);
    pGrip.position.set(0, -0.05, 0.0);
    pGrip.rotation.x = 0.22;
    this.pistolMesh.add(pSlide, pGrip);
    this.rightForearm.add(this.pistolMesh);

    // Argentine FMK-3 Subfusil
    this.smgMesh = new THREE.Group();
    this.smgMesh.position.set(0, -0.29, 0.1);
    const sRecv = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.088, 0.44), gunBodyMat);
    sRecv.position.set(0, 0.02, 0.14);
    const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), metalMat);
    sBarrel.rotation.x = Math.PI / 2;
    sBarrel.position.set(0, 0.02, 0.42);
    const sMag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.22, 0.065), gunGripMat);
    sMag.position.set(0, -0.1, 0.12);
    sMag.rotation.x = 0.1;
    const sStock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.18), gunBodyMat);
    sStock.position.set(0, 0.01, -0.14);
    this.smgMesh.add(sRecv, sBarrel, sMag, sStock);
    this.smgMesh.visible = false;
    this.rightForearm.add(this.smgMesh);

    // Sawed-off 12/70 Shotgun
    this.shotgunMesh = new THREE.Group();
    this.shotgunMesh.position.set(0, -0.29, 0.12);
    const sgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.54, 8), gunBodyMat);
    sgBarrel.rotation.x = Math.PI / 2;
    sgBarrel.position.set(0, 0.03, 0.24);
    const sgPump = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.065, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.78 })
    );
    sgPump.position.set(0, -0.01, 0.24);
    const sgStock = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.08, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.78 })
    );
    sgStock.position.set(0, -0.03, -0.04);
    sgStock.rotation.x = 0.25;
    this.shotgunMesh.add(sgBarrel, sgPump, sgStock);
    this.shotgunMesh.visible = false;
    this.rightForearm.add(this.shotgunMesh);

    // Argentine Fusil FAL 7.62mm (long barrel, flash hider, handguard, 20-rd mag & buttstock)
    this.falMesh = new THREE.Group();
    this.falMesh.position.set(0, -0.29, 0.14);
    const falRecv = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.088, 0.44), gunBodyMat);
    falRecv.position.set(0, 0.02, 0.12);
    const falHandguard = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.072, 0.28), gunGripMat);
    falHandguard.position.set(0, 0.018, 0.42);
    const falBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.42, 8), metalMat);
    falBarrel.rotation.x = Math.PI / 2;
    falBarrel.position.set(0, 0.024, 0.66);
    const falMag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.18, 0.082), gunBodyMat);
    falMag.position.set(0, -0.09, 0.22);
    falMag.rotation.x = 0.08;
    const falStock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.1, 0.26), gunGripMat);
    falStock.position.set(0, -0.015, -0.18);
    const falSight = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.055, 0.04), metalMat);
    falSight.position.set(0, 0.08, 0.56);
    this.falMesh.add(falRecv, falHandguard, falBarrel, falMag, falStock, falSight);
    this.falMesh.visible = false;
    this.rightForearm.add(this.falMesh);

    // Cóctel Molotov (amber glass bottle + lit glowing rag flame)
    this.molotovMesh = new THREE.Group();
    this.molotovMesh.position.set(0, -0.29, 0.08);
    const molBottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.048, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: 0x8f4c14, roughness: 0.2, transparent: true, opacity: 0.85 })
    );
    molBottle.position.set(0, 0.02, 0.04);
    const molNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.036, 0.09, 8),
      new THREE.MeshStandardMaterial({ color: 0x8f4c14, roughness: 0.2 })
    );
    molNeck.position.set(0, 0.16, 0.04);
    const molFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.042, 0.12, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 1.8, 0.35) })
    );
    molFlame.position.set(0, 0.25, 0.04);
    this.molotovMesh.add(molBottle, molNeck, molFlame);
    this.molotovMesh.visible = false;
    this.rightForearm.add(this.molotovMesh);

    // Smooth Two-Segment Capsule Legs + Sculpted Boots with rounded toe-cap
    const makeLeg = (offsetX) => {
      const hip = new THREE.Group();
      hip.position.set(offsetX, 0.9, 0);
      this.bodyPivot.add(hip);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.26, 8, 12), jeansMat);
      thigh.position.y = -0.21;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.43;
      hip.add(knee);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), jeansMat);
      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.26, 8, 12), jeansMat);
      calf.position.y = -0.2;
      calf.castShadow = true;
      knee.add(kneeCap, calf);

      const bootAnkle = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.1, 10), bootMat);
      bootAnkle.position.set(0, -0.39, 0.01);
      const bootFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.14, 6, 10), bootMat);
      bootFoot.rotation.x = Math.PI / 2;
      bootFoot.scale.set(1.08, 1, 0.85);
      bootFoot.position.set(0, -0.44, 0.065);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.032, 0.26), soleMat);
      sole.position.set(0, -0.475, 0.06);
      knee.add(bootAnkle, bootFoot, sole);

      return { hip, knee };
    };

    const leftL = makeLeg(-0.125);
    const rightL = makeLeg(0.125);
    this.leftLeg = leftL.hip;
    this.leftKnee = leftL.knee;
    this.rightLeg = rightL.hip;
    this.rightKnee = rightL.knee;

    return root;
  }

  setWeaponVisual(weaponId) {
    this.currentWeaponId = weaponId;
    const hideAll = !!(this.inVehicle && this.inVehicle.isMoto) || weaponId === 'fists';
    this.pistolMesh.visible = !hideAll && weaponId === 'pistol';
    this.smgMesh.visible = !hideAll && weaponId === 'smg';
    if (this.shotgunMesh) this.shotgunMesh.visible = !hideAll && weaponId === 'shotgun';
    if (this.falMesh) this.falMesh.visible = !hideAll && weaponId === 'fal';
    if (this.molotovMesh) this.molotovMesh.visible = !hideAll && weaponId === 'molotov';
  }

  triggerMelee() {
    const step = this.meleeComboReset > 0 ? (this.meleeCombo + 1) % 3 : 0;
    this.meleeCombo = step;
    this.meleeDur = step === 2 ? 0.44 : 0.3;
    this.meleeTimer = this.meleeDur;
    this.meleeComboReset = 0.95;
    // Slight athletic step-in forward momentum on each punch!
    const lunge = step === 2 ? 4.4 : 2.6;
    this.vx += Math.sin(this.yaw) * lunge;
    this.vz += Math.cos(this.yaw) * lunge;
    return { step, isFinisher: step === 2 };
  }

  _detachFromVehicleMesh() {
    if (this.mesh.parent !== this.scene) {
      this.scene.add(this.mesh);
    }
    this.mesh.rotation.set(0, this.yaw, 0);
    if (this.shadowDisc) this.shadowDisc.visible = true;
    this.leftLeg.rotation.set(0, 0, 0);
    this.rightLeg.rotation.set(0, 0, 0);
    this.leftKnee.rotation.set(0, 0, 0);
    this.rightKnee.rotation.set(0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);
    this.leftForearm.rotation.set(0, 0, 0);
    this.rightForearm.rotation.set(0, 0, 0);
    this.bodyPivot.position.set(0, 0, 0);
    this.bodyPivot.rotation.set(0, 0, 0);
    this.upperBody.rotation.set(0, 0, 0);
    this.headGroup.rotation.set(0, 0, 0);
    this.setWeaponVisual(this.currentWeaponId);
  }

  _updateMotoRiderPose(dt, v) {
    const rate = Math.min(1, dt * 14);
    const spd = Math.abs(v.speed || 0);
    const tuck = Math.min(0.26, spd * 0.009 + (v.isNitroActive ? 0.14 : 0));
    const steer = v.steerVisual || 0;

    // Exact saddle fit on the Moto Urbana 150cc bodyPivot (pelvis seated right on leather saddle!)
    this.mesh.position.set(0, 0.04, -0.25);
    this.mesh.rotation.set(0, 0, 0);
    this.bodyPivot.position.set(0, -0.1, 0);
    this.bodyPivot.rotation.set(0, 0, 0);

    // Lean torso forward over tank & look cleanly into turns!
    this.upperBody.position.y = 0.94;
    this.upperBody.rotation.x += (0.28 + tuck - this.upperBody.rotation.x) * rate;
    this.upperBody.rotation.y += (-steer * 0.14 - this.upperBody.rotation.y) * rate;
    this.headGroup.rotation.x += (-0.18 - tuck * 0.65 - this.headGroup.rotation.x) * rate;
    this.headGroup.rotation.y += (-steer * 0.34 - this.headGroup.rotation.y) * rate;

    // Straddle fuel tank with jeans & plant both leather boots cleanly on footpegs!
    this.leftLeg.rotation.set(-0.56, 0, -0.24);
    this.rightLeg.rotation.set(-0.56, 0, 0.24);
    this.leftKnee.rotation.set(1.06, 0, 0);
    this.rightKnee.rotation.set(1.06, 0, 0);

    // Both leather-jacketed arms reach forward gripping the turning chrome handlebars!
    this.leftArm.rotation.set(-1.18 - steer * 0.18 - tuck * 0.22, 0, -0.08);
    this.rightArm.rotation.set(-1.18 + steer * 0.18 - tuck * 0.22, 0, 0.08);
    this.leftForearm.rotation.set(-0.24, 0, 0);
    this.rightForearm.rotation.set(-0.24, 0, 0);
  }

  cycleOutfit() {
    const outfits = [
      { name: 'Campera de Cuero Marrón (Clásica)', jacket: 0x6e4124, shirt: 0x24262b },
      { name: 'Campera de Cuero Negra', jacket: 0x1a1e26, shirt: 0x454e5c },
      { name: 'Piloto Noir Gris Porteño', jacket: 0x454c57, shirt: 0x1b2029 },
      { name: 'Campera Bordo de Barrio', jacket: 0x5e1e26, shirt: 0xd0d4dc }
    ];
    this.outfitIndex = (this.outfitIndex + 1) % outfits.length;
    const o = outfits[this.outfitIndex];
    this.jacketMat.color.setHex(o.jacket);
    this.shirtMat.color.setHex(o.shirt);
    return o.name;
  }

  applyOutfitIndex(idx) {
    const outfits = [
      { jacket: 0x6e4124, shirt: 0x24262b },
      { jacket: 0x1a1e26, shirt: 0x454e5c },
      { jacket: 0x454c57, shirt: 0x1b2029 },
      { jacket: 0x5e1e26, shirt: 0xd0d4dc }
    ];
    this.outfitIndex = Math.max(0, Math.min(outfits.length - 1, idx | 0));
    this.jacketMat.color.setHex(outfits[this.outfitIndex].jacket);
    this.shirtMat.color.setHex(outfits[this.outfitIndex].shirt);
  }

  enterVehicle(vehicle) {
    this.vehicleAnim = null;
    this.inVehicle = vehicle;
    vehicle.driver = this;
    vehicle.beingJacked = false;
    vehicle.riderEjected = false;
    vehicle.setDoorOpen(0);
    if (vehicle.isMoto) vehicle.standMotoUp();
    this.vx = 0;
    this.vz = 0;
    this.vy = 0;
    this.dodgeTimer = 0;
    this.knockdownTimer = 0;
    this.bodyPivot.position.set(0, 0, 0);
    this.bodyPivot.rotation.set(0, 0, 0);
    this.rightLeg.rotation.set(0, 0, 0);
    this.leftLeg.rotation.set(0, 0, 0);
    if (vehicle.isMoto && vehicle.bodyPivot) {
      // Mount the REAL Player character directly onto the motorcycle saddle (1:1 scale, zero dummy swap!)
      vehicle.bodyPivot.add(this.mesh);
      this.mesh.visible = true;
      if (this.shadowDisc) this.shadowDisc.visible = false;
      this.setWeaponVisual(this.currentWeaponId);
      this._updateMotoRiderPose(1.0, vehicle);
    } else {
      this._detachFromVehicleMesh();
      this.mesh.visible = false;
    }
  }

  /**
   * Starts a smooth animated mounting/boarding transition for Cars (door swing + duck-in)
   * and Motorcycles (leg swing high over saddle + suspension dip) — INCLUDING full GTA-style
   * carjack & bike-jack animations when pulling an NPC driver out onto the asphalt!
   */
  startEnterVehicle(vehicle, onComplete = null, jackOptions = null) {
    if (this.vehicleAnim || this.inVehicle || !vehicle || vehicle.exploded) return;
    if (vehicle.isMoto) vehicle.standMotoUp();
    this.isAiming = false;
    this.isCrouching = false;
    this.dodgeTimer = 0;
    this.vx = 0;
    this.vz = 0;
    this.vy = 0;
    this.hitVehicleCooldown = 1.6;

    const hasNpcDriver = !!(jackOptions && jackOptions.hasNpcDriver);
    if (hasNpcDriver) {
      vehicle.beingJacked = true;
      vehicle.isTraffic = false;
      vehicle.vx *= 0.1;
      vehicle.vz *= 0.1;
      vehicle.speed *= 0.1;
    }

    const sideOff = vehicle.isMoto ? 0.78 : vehicle.halfW + 0.92;
    const doorX = vehicle.x + Math.cos(vehicle.yaw) * sideOff;
    const doorZ = vehicle.z - Math.sin(vehicle.yaw) * sideOff;
    const seatOff = vehicle.isMoto ? 0 : vehicle.halfW * 0.25;
    const seatX = vehicle.x + Math.cos(vehicle.yaw) * seatOff;
    const seatZ = vehicle.z - Math.sin(vehicle.yaw) * seatOff;

    this.vehicleAnim = {
      mode: 'enter',
      vehicle,
      isMoto: !!vehicle.isMoto,
      isJacking: hasNpcDriver,
      yanked: false,
      onYankDriver: jackOptions?.onYankDriver || null,
      timer: 0,
      duration: hasNpcDriver ? (vehicle.isMoto ? 1.18 : 1.38) : (vehicle.isMoto ? 0.56 : 0.64),
      startX: this.x,
      startZ: this.z,
      doorX,
      doorZ,
      seatX,
      seatZ,
      onComplete
    };
    this.mesh.visible = true;
  }

  /**
   * Starts a smooth animated dismount/exit transition (door swing + step out, or moto leg-swing dismount)!
   */
  startExitVehicle(collisions) {
    if (!this.inVehicle || this.vehicleAnim) return null;
    const v = this.inVehicle;
    v.driver = null;
    this.inVehicle = null;
    this.hitVehicleCooldown = 1.1;
    this._detachFromVehicleMesh();

    const seatOff = v.isMoto ? 0 : v.halfW * 0.25;
    const seatX = v.x + Math.cos(v.yaw) * seatOff;
    const seatZ = v.z - Math.sin(v.yaw) * seatOff;

    const exitOff = v.isMoto ? 0.96 : v.halfW + 1.18;
    const rawEndX = v.x + Math.cos(v.yaw) * exitOff;
    const rawEndZ = v.z - Math.sin(v.yaw) * exitOff;
    const res = collisions.resolveCircle(rawEndX, rawEndZ, this.radius);

    this.x = seatX;
    this.z = seatZ;
    this.y = 0.28;
    this.vx = 0;
    this.vz = 0;
    this.vy = 0;
    this.yaw = v.yaw;
    this.mesh.visible = true;
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;

    if (!v.isMoto) v.setDoorOpen(1);
    else v.bounceVel = 0.7;

    this.vehicleAnim = {
      mode: 'exit',
      vehicle: v,
      isMoto: !!v.isMoto,
      timer: 0,
      duration: v.isMoto ? 0.5 : 0.58,
      seatX,
      seatZ,
      endX: res.x,
      endZ: res.z
    };
    return v;
  }

  _updateVehicleTransition(dt) {
    const anim = this.vehicleAnim;
    if (!anim) return false;

    anim.timer += dt;
    const t = Math.min(1, anim.timer / anim.duration);
    const v = anim.vehicle;

    // Keep tracking vehicle world coords if it's still rolling slightly
    const seatOff = anim.isMoto ? 0 : v.halfW * 0.25;
    const curSeatX = v.x + Math.cos(v.yaw) * seatOff;
    const curSeatZ = v.z - Math.sin(v.yaw) * seatOff;
    const sideOff = anim.isMoto ? 0.84 : v.halfW + 1.05;
    const curDoorX = v.x + Math.cos(v.yaw) * sideOff;
    const curDoorZ = v.z - Math.sin(v.yaw) * sideOff;

    if (anim.mode === 'enter') {
      if (anim.isJacking && anim.isMoto) {
        // ==================== BIKE-JACKING ANIMATION: SHOVE RIDER OFF MOTO & MOUNT! ====================
        if (t < 0.22) {
          // Step up aggressively beside the seated biker & wind up shove
          const p = t / 0.22;
          this.x = anim.startX + (curDoorX - anim.startX) * p;
          this.z = anim.startZ + (curDoorZ - anim.startZ) * p;
          this.yaw = v.yaw - Math.PI * 0.5;
          this.upperBody.rotation.y = -0.55 * p;
          this.upperBody.rotation.x = 0.18 * p;
          this.leftArm.rotation.x = -0.95 * p;
          this.rightArm.rotation.x = -1.15 * p;
          this.leftForearm.rotation.x = -0.85 * p;
          this.rightForearm.rotation.x = -0.85 * p;
          this.leftLeg.rotation.x = Math.sin(p * Math.PI) * 0.38;
          this.rightLeg.rotation.x = -Math.sin(p * Math.PI) * 0.38;
        } else if (t < 0.54) {
          // Violent two-handed shove throwing the NPC rider off the opposite side onto the pavement!
          const p = (t - 0.22) / 0.32;
          const shove = Math.sin(p * Math.PI);
          this.x = curDoorX - Math.cos(v.yaw) * shove * 0.22;
          this.z = curDoorZ + Math.sin(v.yaw) * shove * 0.22;
          this.yaw = v.yaw - Math.PI * 0.5;
          this.upperBody.rotation.x = 0.36 * shove;
          this.upperBody.rotation.y = -0.55 + p * 1.15;
          this.leftArm.rotation.x = -1.62;
          this.rightArm.rotation.x = -1.68;
          this.leftForearm.rotation.x = -0.15;
          this.rightForearm.rotation.x = -0.15;
          this.leftLeg.rotation.x = -0.28 * shove;
          this.rightLeg.rotation.x = 0.28 * shove;

          if (!anim.yanked && p >= 0.38) {
            anim.yanked = true;
            v.riderEjected = true;
            v.rollAngle = -0.34;
            v.bounceVel = 0.95;
            if (anim.onYankDriver) anim.onYankDriver(v, true);
          }
        } else {
          // Grab handlebars & swing right leg HIGH over saddle to ride!
          const p = (t - 0.54) / 0.46;
          const arc = Math.sin(p * Math.PI);
          this.x = curDoorX + (curSeatX - curDoorX) * p;
          this.z = curDoorZ + (curSeatZ - curDoorZ) * p;
          this.yaw = (v.yaw - Math.PI * 0.5) + (Math.PI * 0.5) * p;
          this.bodyPivot.position.y = 0.08 + arc * 0.15 - p * 0.08;
          this.rightLeg.rotation.z = -arc * 1.28;
          this.rightLeg.rotation.x = -arc * 0.55 - p * 0.45;
          this.rightKnee.rotation.x = arc * 0.85 + p * 0.7;
          this.leftLeg.rotation.x = -p * 0.45;
          this.leftKnee.rotation.x = p * 0.7;
          this.leftArm.rotation.x = -1.05;
          this.rightArm.rotation.x = -1.05;
          this.leftForearm.rotation.x = -0.25;
          this.rightForearm.rotation.x = -0.25;
          this.upperBody.rotation.x = p * 0.24;
          this.upperBody.rotation.y *= 0.82;
        }
      } else if (anim.isJacking && !anim.isMoto) {
        // ==================== CARJACKING ANIMATION: RIP DOOR OPEN, YANK DRIVER TO PAVEMENT & BOARD! ====================
        if (t < 0.22) {
          // Step up to driver's door & rip it wide open!
          const p = t / 0.22;
          v.setDoorOpen(Math.min(1, p * 1.5));
          this.x = anim.startX + (curDoorX - anim.startX) * p;
          this.z = anim.startZ + (curDoorZ - anim.startZ) * p;
          this.yaw = v.yaw - Math.PI * 0.5;
          this.rightArm.rotation.x = -1.25 * p;
          this.leftArm.rotation.x = -0.45 * p;
          this.leftLeg.rotation.x = Math.sin(p * Math.PI) * 0.35;
          this.rightLeg.rotation.x = -Math.sin(p * Math.PI) * 0.35;
        } else if (t < 0.58) {
          // Lean inside cab -> grab NPC driver -> VIOLENTLY YANK & THROW THEM ONTO THE STREET!
          const p = (t - 0.22) / 0.36;
          v.setDoorOpen(1);
          this.yaw = v.yaw - Math.PI * 0.5;
          if (p < 0.42) {
            // Reach deep inside to grab driver by the collar
            const rp = p / 0.42;
            this.x = curDoorX - Math.cos(v.yaw) * rp * 0.26;
            this.z = curDoorZ + Math.sin(v.yaw) * rp * 0.26;
            this.bodyPivot.position.y = -0.14 * rp;
            this.upperBody.rotation.x = 0.48 * rp;
            this.upperBody.rotation.y = 0.32 * rp;
            this.leftArm.rotation.x = -1.52 * rp;
            this.rightArm.rotation.x = -1.55 * rp;
            this.leftForearm.rotation.x = -0.45 * rp;
            this.rightForearm.rotation.x = -0.45 * rp;
          } else {
            // Pull back & fling driver outward onto the asphalt!
            const yp = (p - 0.42) / 0.58;
            const whip = Math.sin(yp * Math.PI);
            this.x = curDoorX + Math.cos(v.yaw) * whip * 0.22;
            this.z = curDoorZ - Math.sin(v.yaw) * whip * 0.22;
            this.bodyPivot.position.y = -0.14 * (1 - yp);
            this.upperBody.rotation.x = 0.48 * (1 - yp) - 0.16 * whip;
            this.upperBody.rotation.y = 0.32 - yp * 1.18;
            this.leftArm.rotation.x = -1.52 + yp * 0.7;
            this.rightArm.rotation.x = -1.55 + yp * 0.65;
            this.leftArm.rotation.z = -0.45 * whip;
            this.rightArm.rotation.z = 0.35 * whip;
            this.leftLeg.rotation.x = 0.24 * whip;
            this.rightLeg.rotation.x = -0.26 * whip;

            if (!anim.yanked) {
              anim.yanked = true;
              v.riderEjected = true;
              v.bounceVel = -0.85;
              v.rollAngle += 0.12;
              if (anim.onYankDriver) anim.onYankDriver(v, false);
            }
          }
        } else if (t < 0.9) {
          // Duck smoothly into the freshly cleared driver's seat!
          const p = (t - 0.58) / 0.32;
          v.setDoorOpen(1);
          this.x = curDoorX + (curSeatX - curDoorX) * p;
          this.z = curDoorZ + (curSeatZ - curDoorZ) * p;
          this.yaw = (v.yaw - Math.PI * 0.5) + (Math.PI * 0.5) * p;
          this.bodyPivot.position.y = -0.34 * p;
          this.upperBody.rotation.x = 0.35 * Math.sin(p * Math.PI);
          this.upperBody.rotation.y *= 0.8;
          this.leftLeg.rotation.x = -0.85 * p;
          this.rightLeg.rotation.x = -0.85 * p;
          this.leftKnee.rotation.x = 1.05 * p;
          this.rightKnee.rotation.x = 1.05 * p;
          this.leftArm.rotation.x = -0.95 * p;
          this.rightArm.rotation.x = -0.95 * p;
          this.leftArm.rotation.z *= 0.8;
          this.rightArm.rotation.z *= 0.8;
        } else {
          v.setDoorOpen(0);
          this.x = curSeatX;
          this.z = curSeatZ;
          this.yaw = v.yaw;
        }
      } else if (anim.isMoto) {
        // Empty Motorcycle Mount: approach saddle -> swing right leg HIGH over seat -> settle onto bike!
        if (t < 0.32) {
          const p = t / 0.32;
          this.x = anim.startX + (curDoorX - anim.startX) * p;
          this.z = anim.startZ + (curDoorZ - anim.startZ) * p;
          this.yaw = v.yaw - Math.PI * 0.5;
          this.leftArm.rotation.x = -0.9 * p;
          this.rightArm.rotation.x = -0.6 * p;
          this.leftLeg.rotation.x = Math.sin(p * Math.PI) * 0.35;
          this.rightLeg.rotation.x = -Math.sin(p * Math.PI) * 0.35;
        } else {
          const p = (t - 0.32) / 0.68;
          const arc = Math.sin(p * Math.PI);
          this.x = curDoorX + (curSeatX - curDoorX) * p;
          this.z = curDoorZ + (curSeatZ - curDoorZ) * p;
          this.yaw = (v.yaw - Math.PI * 0.5) + (Math.PI * 0.5) * p;
          this.bodyPivot.position.y = 0.08 + arc * 0.14 - p * 0.08;
          // Distinct high leg-swing over the saddle!
          this.rightLeg.rotation.z = -arc * 1.25;
          this.rightLeg.rotation.x = -arc * 0.55 - p * 0.45;
          this.rightKnee.rotation.x = arc * 0.85 + p * 0.7;
          this.leftLeg.rotation.x = -p * 0.45;
          this.leftKnee.rotation.x = p * 0.7;
          this.leftArm.rotation.x = -1.05;
          this.rightArm.rotation.x = -1.05;
          this.upperBody.rotation.x = p * 0.24;
        }
      } else {
        // Car Boarding: step to door -> open door -> duck & slide into seat -> close door!
        if (t < 0.34) {
          const p = t / 0.34;
          v.setDoorOpen(Math.min(1, p * 1.35));
          this.x = anim.startX + (curDoorX - anim.startX) * p;
          this.z = anim.startZ + (curDoorZ - anim.startZ) * p;
          this.yaw = v.yaw - Math.PI * 0.5;
          this.rightArm.rotation.x = -1.1 * p;
          this.leftLeg.rotation.x = Math.sin(p * Math.PI) * 0.32;
          this.rightLeg.rotation.x = -Math.sin(p * Math.PI) * 0.32;
        } else if (t < 0.84) {
          const p = (t - 0.34) / 0.5;
          v.setDoorOpen(1);
          this.x = curDoorX + (curSeatX - curDoorX) * p;
          this.z = curDoorZ + (curSeatZ - curDoorZ) * p;
          this.yaw = (v.yaw - Math.PI * 0.5) + (Math.PI * 0.5) * p;
          this.bodyPivot.position.y = -0.34 * p;
          this.upperBody.rotation.x = 0.35 * Math.sin(p * Math.PI);
          this.leftLeg.rotation.x = -0.85 * p;
          this.rightLeg.rotation.x = -0.85 * p;
          this.leftKnee.rotation.x = 1.05 * p;
          this.rightKnee.rotation.x = 1.05 * p;
          this.leftArm.rotation.x = -0.95 * p;
          this.rightArm.rotation.x = -0.95 * p;
        } else {
          v.setDoorOpen(0);
          this.x = curSeatX;
          this.z = curSeatZ;
          this.yaw = v.yaw;
        }
      }

      this.mesh.position.set(this.x, this.y, this.z);
      this.mesh.rotation.y = this.yaw;

      if (t >= 1) {
        const cb = anim.onComplete;
        v.bounceVel = anim.isMoto ? -0.95 : -0.7;
        this.upperBody.rotation.set(0, 0, 0);
        this.leftArm.rotation.set(0, 0, 0);
        this.rightArm.rotation.set(0, 0, 0);
        this.leftLeg.rotation.set(0, 0, 0);
        this.rightLeg.rotation.set(0, 0, 0);
        this.enterVehicle(v);
        if (cb) cb(v);
      }
      return true;
    }

    // ==================== EXITING VEHICLE ====================
    if (anim.isMoto) {
      // Motorcycle Dismount: lift right leg back over saddle -> step onto asphalt!
      const arc = Math.sin(t * Math.PI);
      this.x = curSeatX + (anim.endX - curSeatX) * t;
      this.z = curSeatZ + (anim.endZ - curSeatZ) * t;
      this.yaw = v.yaw;
      this.bodyPivot.position.y = arc * 0.14;
      this.rightLeg.rotation.z = -arc * 1.2;
      this.rightLeg.rotation.x = -0.45 * (1 - t) - arc * 0.4;
      this.rightKnee.rotation.x = 0.7 * (1 - t) + arc * 0.6;
      this.leftLeg.rotation.x = -0.45 * (1 - t);
      this.leftKnee.rotation.x = 0.7 * (1 - t);
      this.leftArm.rotation.x = -0.9 * (1 - t);
      this.rightArm.rotation.x = -0.9 * (1 - t);
      this.upperBody.rotation.x = 0.22 * (1 - t);
    } else {
      // Car Exit: door opens -> step out straightening upright -> close door!
      if (t < 0.22) {
        v.setDoorOpen(1);
        this.x = curSeatX;
        this.z = curSeatZ;
        this.bodyPivot.position.y = -0.34;
        this.leftLeg.rotation.x = -0.8;
        this.rightLeg.rotation.x = -0.8;
        this.leftKnee.rotation.x = 1.0;
        this.rightKnee.rotation.x = 1.0;
      } else if (t < 0.8) {
        const p = (t - 0.22) / 0.58;
        v.setDoorOpen(1);
        this.x = curSeatX + (anim.endX - curSeatX) * p;
        this.z = curSeatZ + (anim.endZ - curSeatZ) * p;
        this.yaw = v.yaw + Math.sin(p * Math.PI) * 0.45;
        this.bodyPivot.position.y = -0.34 * (1 - p);
        this.upperBody.rotation.x = 0.28 * Math.sin(p * Math.PI);
        this.leftLeg.rotation.x = -0.8 * (1 - p) + Math.sin(p * Math.PI) * 0.28;
        this.rightLeg.rotation.x = -0.8 * (1 - p) - Math.sin(p * Math.PI) * 0.28;
        this.leftKnee.rotation.x = 1.0 * (1 - p);
        this.rightKnee.rotation.x = 1.0 * (1 - p);
        this.leftArm.rotation.x = -0.6 * (1 - p);
        this.rightArm.rotation.x = -0.6 * (1 - p);
      } else {
        v.setDoorOpen(0);
        this.x = anim.endX;
        this.z = anim.endZ;
        this.yaw = v.yaw;
        this.bodyPivot.position.y = 0;
      }
      // Additive visceral gunshot hit-flinch jerk on torso & head!
      if (this.hitFlinchTimer > 0) {
        const fl = Math.sin((this.hitFlinchTimer / 0.24) * Math.PI);
        this.upperBody.rotation.x -= fl * 0.26;
        this.upperBody.rotation.y += fl * this.hitFlinchSide * 0.24;
        this.headGroup.rotation.x -= fl * 0.34;
      }

      // Expressive 3-Hit Street-Brawl Punch Combo Overlay (Right Cross -> Left Hook -> Heavy Haymaker!)
      if (this.meleeTimer > 0) {
        const p = 1 - this.meleeTimer / Math.max(0.05, this.meleeDur);
        const strike = Math.sin(p * Math.PI);
        if (this.meleeCombo === 0) {
          // Right Cross
          this.upperBody.rotation.y = 0.62 * strike;
          this.upperBody.rotation.x = 0.22 * strike;
          this.rightArm.rotation.x = -1.62 * strike;
          this.rightForearm.rotation.x = -0.18 * strike;
          this.leftArm.rotation.x = -0.85 * strike;
          this.leftForearm.rotation.x = -1.25 * strike;
        } else if (this.meleeCombo === 1) {
          // Left Hook
          this.upperBody.rotation.y = -0.68 * strike;
          this.upperBody.rotation.x = 0.24 * strike;
          this.leftArm.rotation.x = -1.56 * strike;
          this.leftArm.rotation.z = -0.45 * strike;
          this.leftForearm.rotation.x = -0.78 * strike;
          this.rightArm.rotation.x = -0.8 * strike;
          this.rightForearm.rotation.x = -1.2 * strike;
        } else {
          // Heavy Haymaker Knockout!
          this.upperBody.rotation.y = 0.92 * strike;
          this.upperBody.rotation.x = 0.34 * strike;
          this.rightArm.rotation.x = -1.78 * strike;
          this.rightArm.rotation.z = 0.42 * strike;
          this.rightForearm.rotation.x = -0.35 * strike;
          this.leftArm.rotation.x = -0.7 * strike;
          this.leftForearm.rotation.x = -1.1 * strike;
        }
      }
    }

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;

    if (t >= 1) {
      v.setDoorOpen(0);
      this.vehicleAnim = null;
      this.bodyPivot.position.set(0, 0, 0);
      this.bodyPivot.rotation.set(0, 0, 0);
      this.upperBody.rotation.x = 0;
      this.leftLeg.rotation.set(0, 0, 0);
      this.rightLeg.rotation.set(0, 0, 0);
      this.leftKnee.rotation.set(0, 0, 0);
      this.rightKnee.rotation.set(0, 0, 0);
      this.leftArm.rotation.set(0, 0, 0);
      this.rightArm.rotation.set(0, 0, 0);
    }
    return true;
  }

  exitVehicle(collisions) {
    if (!this.inVehicle) return null;
    const v = this.inVehicle;
    v.driver = null;
    this.inVehicle = null;
    this._detachFromVehicleMesh();

    const leftX = v.x + Math.cos(v.yaw) * (v.halfW + 1.2);
    const leftZ = v.z - Math.sin(v.yaw) * (v.halfW + 1.2);
    const res = collisions.resolveCircle(leftX, leftZ, this.radius);

    this.x = res.x;
    this.z = res.z;
    this.y = 0.28;
    this.vx = v.vx * 0.25;
    this.vz = v.vz * 0.25;
    this.vy = 0;
    this.yaw = v.yaw;
    this.hitVehicleCooldown = 0.65;
    this.bodyPivot.rotation.set(0, 0, 0);
    this.mesh.visible = true;
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
    return v;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.damageFlash = 1.0;
    if (!this.inVehicle && amount >= 3) {
      this.triggerHitFlinch();
    }

    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, amount * 0.7);
      this.armor = Math.max(0, this.armor - absorbed);
      const rem = amount - absorbed;
      this.health = Math.max(0, this.health - rem);
    } else {
      this.health = Math.max(0, this.health - amount);
    }

    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
    }
  }

  triggerHitFlinch() {
    this.hitFlinchTimer = 0.24;
    this.hitFlinchSide = Math.random() > 0.5 ? 1 : -1;
  }

  reset(spawnX = -188, spawnZ = 122) {
    if (this.inVehicle) {
      this.inVehicle.driver = null;
      this.inVehicle = null;
    }
    this.x = spawnX;
    this.y = 0.28;
    this.z = spawnZ;
    this.vx = 0;
    this.vz = 0;
    this.vy = 0;
    this.yaw = 0;
    this.health = this.maxHealth;
    this.armor = 50;
    this.alive = true;
    this.damageFlash = 0;
    this.aimTimer = 0;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.knockdownTimer = 0;
    this.hitVehicleCooldown = 0;
    this.isAiming = false;
    this.isCrouching = false;
    this.isArrestedDown = false;
    this.vehicleAnim = null;
    this.recoilKick = 0;
    this.reloadAnimTimer = 0;
    this.hitFlinchTimer = 0;
    this._detachFromVehicleMesh();
    this.mesh.visible = true;
    this.mesh.position.set(this.x, this.y, this.z);
  }

  /**
   * Violent Motorcycle Crash Ejection: launches the player flying over the handlebars
   * into a full 3-stage ragdoll tumble & asphalt skid with speed-scaled crash damage!
   */
  ejectFromMoto(moto, impactSpeed, meta = null) {
    if (!moto) return;
    moto.driver = null;
    moto.riderEjected = true;
    moto.triggerLayDown(Math.random() > 0.5 ? 1 : -1, impactSpeed);

    this.inVehicle = null;
    this.vehicleAnim = null;
    this.isAiming = false;
    this.isCrouching = false;
    this.dodgeTimer = 0;
    this._detachFromVehicleMesh();

    let lx = meta?.launchVx ?? Math.sin(moto.yaw) * Math.max(9, impactSpeed);
    let lz = meta?.launchVz ?? Math.cos(moto.yaw) * Math.max(9, impactSpeed);
    const hSpd = Math.hypot(lx, lz);
    const targetSpd = Math.min(24.0, Math.max(10.5, hSpd * 1.05));
    if (hSpd > 0.1) {
      lx = (lx / hSpd) * targetSpd;
      lz = (lz / hSpd) * targetSpd;
    } else {
      lx = Math.sin(moto.yaw) * targetSpd;
      lz = Math.cos(moto.yaw) * targetSpd;
    }

    // Start cleanly above the handlebars so player sails through the air!
    this.x = moto.x + (lx / targetSpd) * 0.75;
    this.z = moto.z + (lz / targetSpd) * 0.75;
    this.y = 1.18;
    this.vx = lx;
    this.vz = lz;
    this.vy = Math.min(9.2, 4.8 + impactSpeed * 0.24);
    this.grounded = false;

    this.yaw = Math.atan2(-lx, -lz);
    this.knockdownTimer = 1.48;
    this.knockdownSpinSide = Math.random() > 0.5 ? 1 : -1;
    this.hitVehicleCooldown = 1.75;
    this.bodyPivot.rotation.set(0, 0, 0);
    this.mesh.visible = true;
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;

    // Realistic heavy crash damage scaled by impact velocity!
    const crashDmg = Math.min(54, Math.max(16, Math.round((impactSpeed - 7.5) * 2.75)));
    this.takeDamage(crashDmg);
    return crashDmg;
  }

  /**
   * Called when a moving vehicle hits the player on foot -> realistic knockback + tumble + damage.
   */
  _applyVehicleKnockback(vehicle, impactSpeed, onVehicleHit) {
    const dx = this.x - vehicle.x;
    const dz = this.z - vehicle.z;
    const len = Math.hypot(dx, dz) || 1;
    // Combine away-from-car normal + car velocity direction so player gets thrown off to the side/front!
    const vLen = Math.hypot(vehicle.vx, vehicle.vz) || 1;
    let pushX = (dx / len) * 0.68 + (vehicle.vx / vLen) * 0.55;
    let pushZ = (dz / len) * 0.68 + (vehicle.vz / vLen) * 0.55;
    const pLen = Math.hypot(pushX, pushZ) || 1;
    pushX /= pLen;
    pushZ /= pLen;

    const launchSpeed = Math.min(18.5, 7.8 + impactSpeed * 0.65);
    this.vx = pushX * launchSpeed;
    this.vz = pushZ * launchSpeed;
    this.vy = Math.min(7.4, 4.1 + impactSpeed * 0.19);
    this.grounded = false;

    this.knockdownTimer = 1.15;
    this.knockdownSpinSide = Math.random() > 0.5 ? 1 : -1;
    this.hitVehicleCooldown = 1.35;
    this.dodgeTimer = 0;

    // Face toward the impact so knockdown tilts backward naturally
    this.yaw = Math.atan2(-pushX, -pushZ);

    const dmg = Math.min(34, Math.max(8, (impactSpeed - 3.5) * 1.65));
    this.takeDamage(dmg);

    // Slightly slow the hitting car on impact for tactile weight
    vehicle.vx *= 0.85;
    vehicle.vz *= 0.85;

    if (onVehicleHit) onVehicleHit(vehicle, impactSpeed);
  }

  update(dt, input, camYaw, collisions, vehicles, onVehicleHit = null, camPitch = 0, aimPoint = null) {
    this.idleTime += dt;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 3.5);
    if (this.aimTimer > 0) this.aimTimer = Math.max(0, this.aimTimer - dt);
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.hitVehicleCooldown > 0) this.hitVehicleCooldown = Math.max(0, this.hitVehicleCooldown - dt);
    if (this.recoilKick > 0) this.recoilKick = Math.max(0, this.recoilKick - dt * 7.5);
    if (this.reloadAnimTimer > 0) this.reloadAnimTimer = Math.max(0, this.reloadAnimTimer - dt);
    if (this.landingSquash > 0) this.landingSquash = Math.max(0, this.landingSquash - dt * 6.5);
    if (this.hitFlinchTimer > 0) this.hitFlinchTimer = Math.max(0, this.hitFlinchTimer - dt);
    if (this.meleeTimer > 0) this.meleeTimer = Math.max(0, this.meleeTimer - dt);
    if (this.meleeComboReset > 0) this.meleeComboReset = Math.max(0, this.meleeComboReset - dt);

    if (!this.alive) return;

    if (this.vehicleAnim) {
      this._updateVehicleTransition(dt);
      return;
    }

    if (this.inVehicle) {
      this.isAiming = false;
      this.isCrouching = false;
      this.x = this.inVehicle.x;
      this.z = this.inVehicle.z;
      this.y = 0.8;
      this.yaw = this.inVehicle.yaw;
      if (this.inVehicle.isMoto) {
        this._updateMotoRiderPose(dt, this.inVehicle);
      }
      return;
    }

    // ADS (Right-Click) & Tactical Crouch Cover (Left Ctrl)
    this.isAiming = !!(input.rightMouseDown && this.knockdownTimer <= 0 && this.dodgeTimer <= 0);
    if (this.isAiming) this.aimTimer = Math.max(this.aimTimer, 0.15);
    if (this.knockdownTimer <= 0 && this.dodgeTimer <= 0 && input.wasPressed('ControlLeft')) {
      this.isCrouching = !this.isCrouching;
    }

    // Gather directional input relative to camera
    let forward = 0;
    let right = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) forward += 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) forward -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) right += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) right -= 1;

    let moveX = 0;
    let moveZ = 0;
    const hasInput = forward !== 0 || right !== 0;
    if (hasInput) {
      const len = Math.hypot(forward, right);
      const nf = forward / len;
      const nr = right / len;
      const fwdX = -Math.sin(camYaw);
      const fwdZ = -Math.cos(camYaw);
      const rgtX = Math.cos(camYaw);
      const rgtZ = -Math.sin(camYaw);
      moveX = fwdX * nf + rgtX * nr;
      moveZ = fwdZ * nf + rgtZ * nr;
    }

    // Combat Dodge Roll (Key C) — bursts out of crouch & dodges bullets/patrol cars!
    if (
      this.knockdownTimer <= 0 &&
      this.dodgeTimer <= 0 &&
      this.dodgeCooldown <= 0 &&
      this.grounded &&
      input.wasPressed('KeyC')
    ) {
      this.isCrouching = false;
      this.dodgeTimer = 0.36;
      this.dodgeCooldown = 1.0;
      if (hasInput) {
        this.dodgeDirX = moveX;
        this.dodgeDirZ = moveZ;
      } else {
        this.dodgeDirX = Math.sin(this.yaw);
        this.dodgeDirZ = Math.cos(this.yaw);
      }
      this.yaw = Math.atan2(this.dodgeDirX, this.dodgeDirZ);
      this.vx = this.dodgeDirX * 14.5;
      this.vz = this.dodgeDirZ * 14.5;
      this.vy = 2.9;
      this.grounded = false;
    }

    // Horizontal Velocity Physics (Knockdown vs Dodge vs Crisp Ground/Air/Crouch/ADS Strafe)
    if (this.knockdownTimer > 0) {
      this.knockdownTimer = Math.max(0, this.knockdownTimer - dt);
      const drag = this.grounded ? 7.5 : 1.8;
      this.vx *= Math.exp(-drag * dt);
      this.vz *= Math.exp(-drag * dt);
      this.isMoving = false;
      this.isSprinting = false;
      this.isCrouching = false;
    } else if (this.dodgeTimer > 0) {
      this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
      this.vx = this.dodgeDirX * 13.8;
      this.vz = this.dodgeDirZ * 13.8;
      this.isMoving = true;
      this.isSprinting = true;
    } else {
      const wantsSprint = hasInput && !this.isAiming && (input.isDown('ShiftLeft') || input.isDown('ShiftRight'));
      if (wantsSprint) this.isCrouching = false;
      this.isSprinting = wantsSprint;

      const maxSpd = this.isCrouching
        ? 3.8
        : this.isAiming
          ? 4.6
          : this.isSprinting
            ? 11.6
            : 6.9;
      const targetVx = hasInput ? moveX * maxSpd : 0;
      const targetVz = hasInput ? moveZ * maxSpd : 0;

      // Crisp ground footwork + true ballistic air momentum (never halts dead in mid-air!)
      const accelRate = this.grounded ? (hasInput ? 54 : 38) : (hasInput ? 4.2 : 1.0);
      const step = Math.min(1, accelRate * dt);
      this.vx += (targetVx - this.vx) * step;
      this.vz += (targetVz - this.vz) * step;

      const curSpeed = Math.hypot(this.vx, this.vz);
      this.isMoving = curSpeed > 0.4;

      if (this.isAiming || this.aimTimer > 0) {
        let targetYaw = camYaw + Math.PI;
        if (aimPoint) {
          const adx = aimPoint.x - this.x;
          const adz = aimPoint.z - this.z;
          if (adx * adx + adz * adz > 1.8) {
            targetYaw = Math.atan2(adx, adz);
          }
        }
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 22);
      } else if (hasInput) {
        const targetYaw = Math.atan2(moveX, moveZ);
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * (this.grounded ? 16 : 6));
      }

      if (this.grounded && input.wasPressed('Space')) {
        this.isCrouching = false;
        const runSpd = Math.hypot(this.vx, this.vz);
        this.vy = runSpd > 3.0 ? 7.0 : 6.6;
        this.grounded = false;
        this.landingSquash = 0;
        this.jumpLeadSide = Math.sin(this.walkCycle) >= 0 ? 1 : -1;
        if (runSpd > 1.8) {
          this.vx += (this.vx / runSpd) * 0.9;
          this.vz += (this.vz / runSpd) * 0.9;
        }
      }
    }

    // Integrate position + crisp natural gravity (~0.52s jump arc, zero moon-float!)
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.vy -= 25.5 * dt;
    this.y += this.vy * dt;

    const floorY = 0.28;
    const wasAirborne = !this.grounded;
    if (this.y <= floorY) {
      if (wasAirborne && this.vy < -3.0) {
        this.landingSquash = Math.min(1.0, Math.abs(this.vy) / 8.5);
      }
      this.y = floorY;
      this.vy = 0;
      this.grounded = true;
    }

    // Static building/world collisions (skipped indoors where InteriorManager bounds the room)
    if (collisions) {
      const res = collisions.resolveCircle(this.x, this.z, this.radius);
      this.x = res.x;
      this.z = res.z;
      if (res.hit) {
        const vn = this.vx * res.normalX + this.vz * res.normalZ;
        if (vn < 0) {
          this.vx -= vn * res.normalX;
          this.vz -= vn * res.normalZ;
        }
      }
    }

    // Oriented Box Collision against ALL Vehicles (including Exploded Burnt Wrecks!) + Moving-Car Knockback!
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];

      const dx = this.x - v.x;
      const dz = this.z - v.z;
      const maxReach = v.halfL + this.radius + 1.0;
      if (dx * dx + dz * dz > maxReach * maxReach) continue;

      const sinY = Math.sin(v.yaw);
      const cosY = Math.cos(v.yaw);
      const localZ = dx * sinY + dz * cosY;
      const localX = dx * cosY - dz * sinY;

      const boundX = v.halfW + this.radius;
      const boundZ = v.halfL + this.radius;

      if (Math.abs(localX) < boundX && Math.abs(localZ) < boundZ) {
        const carSpeed = v.exploded ? 0 : Math.hypot(v.vx, v.vz);

        // Moving car hit! Trigger realistic knockback & tumble instead of sticking to car!
        if (!v.exploded && carSpeed > 4.6 && this.hitVehicleCooldown <= 0 && this.dodgeTimer <= 0) {
          const penX = boundX - Math.abs(localX);
          const penZ = boundZ - Math.abs(localZ);
          if (penX < penZ) {
            const sign = localX >= 0 ? 1 : -1;
            this.x += cosY * penX * sign;
            this.z -= sinY * penX * sign;
          } else {
            const sign = localZ >= 0 ? 1 : -1;
            this.x += sinY * penZ * sign;
            this.z += cosY * penZ * sign;
          }
          this._applyVehicleKnockback(v, carSpeed, onVehicleHit);
        } else {
          // Solid oriented pushout against parked cars AND burnt exploded wrecks!
          const penX = boundX - Math.abs(localX);
          const penZ = boundZ - Math.abs(localZ);
          if (penX < penZ) {
            const sign = localX >= 0 ? 1 : -1;
            this.x += cosY * penX * sign;
            this.z -= sinY * penX * sign;
          } else {
            const sign = localZ >= 0 ? 1 : -1;
            this.x += sinY * penZ * sign;
            this.z += cosY * penZ * sign;
          }
          // Subtle burn damage if player presses directly into blazing flames on a burning wreck
          if (v.exploded && v.postExplodeFireTimer > 1.0) {
            this.takeDamage(10 * dt);
          }
        }
      }
    }

    // ==================== NATURAL HUMAN KINEMATICS & FLUID ANIMATION ====================
    const lerpRate = Math.min(1, dt * 15);
    const speedMag = Math.hypot(this.vx, this.vz);

    // Compute smooth human turn-banking angle when curving while running!
    let yawDelta = this.yaw - this.prevYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    this.prevYaw = this.yaw;
    const targetBank = this.grounded && speedMag > 3.5
      ? Math.max(-0.16, Math.min(0.16, -(yawDelta / Math.max(0.008, dt)) * 0.032))
      : 0;
    this.turnBank += (targetBank - this.turnBank) * Math.min(1, dt * 9);

    // Clamp vertical aim pitch for head & aiming arms (negative camPitch = looking UP -> tilt arms/head UP!)
    const aimPitch = Math.max(-0.72, Math.min(0.58, camPitch));

    if (this.knockdownTimer > 0) {
      // Genuine 3-Stage Car-Hit Ragdoll Tumble -> Asphalt Skid -> Athletic Push-Up Recovery!
      const kRate = Math.min(1, dt * 12);
      if (!this.grounded) {
        // Stage 1: Airborne spin & flailing limbs!
        const flail = Math.sin(this.idleTime * 19);
        this.bodyPivot.rotation.x -= dt * 5.8;
        this.bodyPivot.rotation.z += (this.knockdownSpinSide * 0.52 - this.bodyPivot.rotation.z) * kRate;
        this.upperBody.rotation.y += (this.knockdownSpinSide * 0.35 - this.upperBody.rotation.y) * kRate;
        this.leftArm.rotation.x = -2.1 + flail * 0.7;
        this.rightArm.rotation.x = -1.9 - flail * 0.7;
        this.leftArm.rotation.z = -0.65;
        this.rightArm.rotation.z = 0.65;
        this.leftForearm.rotation.x = -0.55;
        this.rightForearm.rotation.x = -0.55;
        this.leftLeg.rotation.x = -0.45 + flail * 0.55;
        this.rightLeg.rotation.x = 0.45 - flail * 0.55;
        this.leftKnee.rotation.x = 0.85;
        this.rightKnee.rotation.x = 0.75;
      } else if (this.knockdownTimer > 0.44) {
        // Stage 2: Hard asphalt slam & friction skid flat on back!
        this.bodyPivot.rotation.x += (-1.48 - this.bodyPivot.rotation.x) * kRate;
        this.bodyPivot.rotation.z += (this.knockdownSpinSide * 0.14 - this.bodyPivot.rotation.z) * kRate;
        this.bodyPivot.position.y += (0.14 - this.bodyPivot.position.y) * kRate;
        this.upperBody.rotation.x += (0 - this.upperBody.rotation.x) * kRate;
        this.leftArm.rotation.x += (-0.45 - this.leftArm.rotation.x) * kRate;
        this.rightArm.rotation.x += (-0.3 - this.rightArm.rotation.x) * kRate;
        this.leftArm.rotation.z += (-0.52 - this.leftArm.rotation.z) * kRate;
        this.rightArm.rotation.z += (0.58 - this.rightArm.rotation.z) * kRate;
        this.leftLeg.rotation.x += (0.2 - this.leftLeg.rotation.x) * kRate;
        this.rightLeg.rotation.x += (-0.1 - this.rightLeg.rotation.x) * kRate;
        this.leftKnee.rotation.x += (0.42 - this.leftKnee.rotation.x) * kRate;
        this.rightKnee.rotation.x += (0.22 - this.rightKnee.rotation.x) * kRate;
      } else {
        // Stage 3: Athletic push-up off one knee back to standing!
        const p = 1 - this.knockdownTimer / 0.44;
        const ease = p * p * (3 - 2 * p);
        this.bodyPivot.rotation.x += ((-1.48 * (1 - ease)) - this.bodyPivot.rotation.x) * kRate;
        this.bodyPivot.rotation.z *= 0.85;
        this.bodyPivot.position.y += ((0.14 * (1 - ease) - Math.sin(p * Math.PI) * 0.22) - this.bodyPivot.position.y) * kRate;
        this.upperBody.rotation.x += ((Math.sin(p * Math.PI) * 0.55) - this.upperBody.rotation.x) * kRate;
        this.leftArm.rotation.x += ((-0.95 * Math.sin(p * Math.PI)) - this.leftArm.rotation.x) * kRate;
        this.rightArm.rotation.x += ((-0.85 * Math.sin(p * Math.PI)) - this.rightArm.rotation.x) * kRate;
        this.leftArm.rotation.z *= 0.82;
        this.rightArm.rotation.z *= 0.82;
        this.leftLeg.rotation.x += ((-0.85 * Math.sin(p * Math.PI)) - this.leftLeg.rotation.x) * kRate;
        this.leftKnee.rotation.x += ((1.25 * Math.sin(p * Math.PI)) - this.leftKnee.rotation.x) * kRate;
        this.rightLeg.rotation.x += ((0.35 * Math.sin(p * Math.PI)) - this.rightLeg.rotation.x) * kRate;
        this.rightKnee.rotation.x += ((0.75 * Math.sin(p * Math.PI)) - this.rightKnee.rotation.x) * kRate;
      }
    } else if (this.dodgeTimer > 0) {
      const progress = 1 - this.dodgeTimer / 0.36;
      this.bodyPivot.rotation.x = progress * Math.PI * 2;
      this.bodyPivot.rotation.z *= 0.8;
      this.upperBody.rotation.y *= 0.8;
      this.leftLeg.rotation.x = 0.7;
      this.rightLeg.rotation.x = 0.7;
      this.leftKnee.rotation.x = 1.1;
      this.rightKnee.rotation.x = 1.1;
    } else {
      this.bodyPivot.rotation.x *= Math.exp(-16 * dt);
      this.bodyPivot.rotation.z = this.turnBank;

      // Exact trigonometric landing absorption dip so boots stay 100% planted ON the asphalt (zero sinking!)
      const squashDip = this.landingSquash * 0.048;
      const targetPivotY = (this.isCrouching ? -0.24 : 0) - squashDip;
      this.bodyPivot.position.y += (targetPivotY - this.bodyPivot.position.y) * lerpRate;
      const recoil = this.recoilKick * 0.34;
      const aimingNow = this.isAiming || this.aimTimer > 0;

      // Head tracks aim pitch when aiming, or looks naturally around in idle!
      const targetHeadPitch = aimingNow ? aimPitch * 0.72 : Math.sin(this.idleTime * 1.2) * 0.03;
      const targetHeadYaw = aimingNow ? 0 : !this.isMoving ? Math.sin(this.idleTime * 0.65) * 0.22 : -this.turnBank * 1.4;
      this.headGroup.rotation.x += (targetHeadPitch - this.headGroup.rotation.x) * lerpRate;
      this.headGroup.rotation.y += (targetHeadYaw - this.headGroup.rotation.y) * lerpRate;

      // Two-phase procedural magazine reload gesture!
      const applyReloadArms = () => {
        const phase = Math.sin(this.reloadAnimTimer * 5.2);
        this.rightArm.rotation.x += (-1.02 - this.rightArm.rotation.x) * lerpRate;
        this.rightArm.rotation.z *= 0.82;
        this.rightForearm.rotation.x += (-0.42 - this.rightForearm.rotation.x) * lerpRate;
        this.leftArm.rotation.x += ((-0.85 + phase * 0.45) - this.leftArm.rotation.x) * lerpRate;
        this.leftArm.rotation.z *= 0.82;
        this.leftForearm.rotation.x += ((-0.72 - phase * 0.35) - this.leftForearm.rotation.x) * lerpRate;
      };

      const applyAimArms = () => {
        // Arms & weapon truly elevate/depress with vertical mouse pitch!
        this.rightArm.rotation.x += (-1.48 + aimPitch - recoil - this.rightArm.rotation.x) * lerpRate;
        this.rightArm.rotation.z *= 0.8;
        this.rightForearm.rotation.x += (-0.06 - this.rightForearm.rotation.x) * lerpRate;
        this.leftArm.rotation.x += (-1.14 + aimPitch * 0.85 - this.leftArm.rotation.x) * lerpRate;
        this.leftArm.rotation.z *= 0.8;
        this.leftForearm.rotation.x += (-0.54 - this.leftForearm.rotation.x) * lerpRate;
      };

      if (!this.grounded) {
        // Genuine 3-Phase Human Jump Animation (Ascent Drive -> Apex Gather -> Descent Landing Prep!)
        const airLerp = Math.min(1, dt * 13);
        const isRunningLeap = speedMag >= 2.2;
        const leadIsLeft = this.jumpLeadSide >= 0;

        let leadHip, leadKnee, trailHip, trailKnee, torsoPitch, leadArmX, trailArmX, armSplay;
        if (this.vy > 2.2) {
          // Phase 1: Athletic Takeoff & Upward Knee Drive
          if (isRunningLeap) {
            leadHip = -0.78; leadKnee = 1.02;
            trailHip = 0.36; trailKnee = 0.24;
            torsoPitch = 0.14;
            leadArmX = 0.44; trailArmX = -0.68;
            armSplay = 0.14;
          } else {
            leadHip = -0.36; leadKnee = 0.64;
            trailHip = -0.26; trailKnee = 0.54;
            torsoPitch = 0.08;
            leadArmX = -0.52; trailArmX = -0.46;
            armSplay = 0.16;
          }
        } else if (this.vy >= -2.0) {
          // Phase 2: Mid-Air Apex Gather & Balance
          leadHip = isRunningLeap ? -0.48 : -0.42;
          leadKnee = 0.78;
          trailHip = isRunningLeap ? -0.12 : -0.3;
          trailKnee = 0.58;
          torsoPitch = 0.05;
          leadArmX = isRunningLeap ? 0.18 : -0.32;
          trailArmX = -0.34;
          armSplay = 0.2;
        } else {
          // Phase 3: Descent — Legs Reach Smoothly Toward Asphalt to Catch Landing!
          leadHip = -0.18; leadKnee = 0.3;
          trailHip = 0.08; trailKnee = 0.22;
          torsoPitch = 0.09;
          leadArmX = -0.24; trailArmX = -0.28;
          armSplay = 0.16;
        }

        const lHip = leadIsLeft ? leadHip : trailHip;
        const rHip = leadIsLeft ? trailHip : leadHip;
        const lKnee = leadIsLeft ? leadKnee : trailKnee;
        const rKnee = leadIsLeft ? trailKnee : leadKnee;
        const lArm = leadIsLeft ? leadArmX : trailArmX;
        const rArm = leadIsLeft ? trailArmX : leadArmX;

        this.upperBody.position.y += (0.94 - this.upperBody.position.y) * airLerp;
        this.upperBody.rotation.x += (torsoPitch - this.upperBody.rotation.x) * airLerp;
        this.upperBody.rotation.y += ((isRunningLeap ? (leadIsLeft ? -0.12 : 0.12) : 0) - this.upperBody.rotation.y) * airLerp;

        this.leftLeg.rotation.x += (lHip - this.leftLeg.rotation.x) * airLerp;
        this.rightLeg.rotation.x += (rHip - this.rightLeg.rotation.x) * airLerp;
        this.leftLeg.rotation.z *= 0.85;
        this.rightLeg.rotation.z *= 0.85;
        this.leftKnee.rotation.x += (lKnee - this.leftKnee.rotation.x) * airLerp;
        this.rightKnee.rotation.x += (rKnee - this.rightKnee.rotation.x) * airLerp;

        if (this.reloadAnimTimer > 0) {
          applyReloadArms();
        } else if (aimingNow) {
          applyAimArms();
        } else {
          this.leftArm.rotation.x += (lArm - this.leftArm.rotation.x) * airLerp;
          this.rightArm.rotation.x += (rArm - this.rightArm.rotation.x) * airLerp;
          this.leftArm.rotation.z += (-armSplay - this.leftArm.rotation.z) * airLerp;
          this.rightArm.rotation.z += (armSplay - this.rightArm.rotation.z) * airLerp;
          this.leftForearm.rotation.x += (-0.42 - this.leftForearm.rotation.x) * airLerp;
          this.rightForearm.rotation.x += (-0.42 - this.rightForearm.rotation.x) * airLerp;
        }
      } else if (this.isMoving) {
        const strideFreq = 7.2 + speedMag * 0.62;
        this.walkCycle += dt * strideFreq;
        const s = Math.sin(this.walkCycle);
        const c = Math.cos(this.walkCycle);
        const amp = Math.min(0.82, 0.26 + speedMag * 0.048);
        const crouchBend = (this.isCrouching ? 0.45 : 0) + this.landingSquash * 0.28;

        // Lateral strafe leg splay when walking sideways in ADS!
        const strafeDot = this.isAiming ? (this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw)) / Math.max(1, speedMag) : 0;
        const strafeRoll = Math.abs(strafeDot) > 0.45 ? s * 0.16 * Math.sign(strafeDot) : 0;
        this.leftLeg.rotation.z += (strafeRoll - this.leftLeg.rotation.z) * lerpRate;
        this.rightLeg.rotation.z += (-strafeRoll - this.rightLeg.rotation.z) * lerpRate;

        this.leftLeg.rotation.x = s * amp - crouchBend * 0.55;
        this.rightLeg.rotation.x = -s * amp - crouchBend * 0.55;
        this.leftKnee.rotation.x = Math.max(crouchBend, (-s * amp + Math.max(0, c) * 0.28) * 1.12 + crouchBend);
        this.rightKnee.rotation.x = Math.max(crouchBend, (s * amp + Math.max(0, -c) * 0.28) * 1.12 + crouchBend);

        // Natural human shoulder/torso counter-rotation & subtle hip bob!
        const targetTwist = aimingNow ? 0.14 : -s * amp * 0.24;
        this.upperBody.rotation.y += (targetTwist - this.upperBody.rotation.y) * lerpRate;
        const targetLean = this.isCrouching ? 0.24 : this.isSprinting ? 0.2 : 0.07;
        this.upperBody.rotation.x += (targetLean - this.upperBody.rotation.x) * lerpRate;
        this.upperBody.position.y = 0.94 + Math.abs(c) * (this.isSprinting ? 0.055 : 0.026);

        if (this.reloadAnimTimer > 0) {
          applyReloadArms();
        } else if (aimingNow) {
          applyAimArms();
        } else {
          this.leftArm.rotation.x = -s * amp * 0.88;
          this.rightArm.rotation.x = s * amp * 0.88;
          this.leftArm.rotation.z *= 0.82;
          this.rightArm.rotation.z *= 0.82;
          this.leftForearm.rotation.x = -0.26 - Math.max(0, s * 0.52);
          this.rightForearm.rotation.x = -0.26 - Math.max(0, -s * 0.52);
        }
      } else {
        const breath = Math.sin(this.idleTime * 2.2) * 0.016;
        const weightSway = Math.sin(this.idleTime * 1.1) * 0.024;
        this.upperBody.position.y = 0.94 + breath;
        this.upperBody.rotation.x += ((this.isCrouching ? 0.22 : 0.02 + this.landingSquash * 0.14) - this.upperBody.rotation.x) * lerpRate;
        this.upperBody.rotation.y += ((aimingNow ? 0.18 : weightSway * 2.2) - this.upperBody.rotation.y) * lerpRate;

        const targetHip = (this.isCrouching ? -0.45 : 0) - this.landingSquash * 0.3;
        const targetKnee = (this.isCrouching ? 0.92 : 0.05) + this.landingSquash * 0.62;
        this.leftLeg.rotation.x += (targetHip - this.leftLeg.rotation.x) * lerpRate;
        this.rightLeg.rotation.x += (targetHip - this.rightLeg.rotation.x) * lerpRate;
        this.leftLeg.rotation.z *= 0.85;
        this.rightLeg.rotation.z *= 0.85;
        this.leftKnee.rotation.x += (targetKnee - this.leftKnee.rotation.x) * lerpRate;
        this.rightKnee.rotation.x += (targetKnee - this.rightKnee.rotation.x) * lerpRate;

        if (this.reloadAnimTimer > 0) {
          applyReloadArms();
        } else if (aimingNow) {
          applyAimArms();
        } else {
          this.leftArm.rotation.x += ((0.04 + breath * 1.4) - this.leftArm.rotation.x) * lerpRate;
          this.rightArm.rotation.x += ((0.04 - breath * 1.4) - this.rightArm.rotation.x) * lerpRate;
          this.leftArm.rotation.z *= 0.82;
          this.rightArm.rotation.z *= 0.82;
          this.leftForearm.rotation.x += (-0.18 - this.leftForearm.rotation.x) * lerpRate;
          this.rightForearm.rotation.x += (-0.18 - this.rightForearm.rotation.x) * lerpRate;
        }
      }
      // Additive visceral gunshot hit-flinch jerk on torso & head!
      if (this.hitFlinchTimer > 0) {
        const fl = Math.sin((this.hitFlinchTimer / 0.24) * Math.PI);
        this.upperBody.rotation.x -= fl * 0.26;
        this.upperBody.rotation.y += fl * this.hitFlinchSide * 0.24;
        this.headGroup.rotation.x -= fl * 0.34;
      }

      // Expressive 3-Hit Street-Brawl Punch Combo Overlay (Right Cross -> Left Hook -> Heavy Haymaker!)
      if (this.meleeTimer > 0) {
        const p = 1 - this.meleeTimer / Math.max(0.05, this.meleeDur);
        const strike = Math.sin(p * Math.PI);
        if (this.meleeCombo === 0) {
          // Right Cross
          this.upperBody.rotation.y = 0.62 * strike;
          this.upperBody.rotation.x = 0.22 * strike;
          this.rightArm.rotation.x = -1.62 * strike;
          this.rightForearm.rotation.x = -0.18 * strike;
          this.leftArm.rotation.x = -0.85 * strike;
          this.leftForearm.rotation.x = -1.25 * strike;
        } else if (this.meleeCombo === 1) {
          // Left Hook
          this.upperBody.rotation.y = -0.68 * strike;
          this.upperBody.rotation.x = 0.24 * strike;
          this.leftArm.rotation.x = -1.56 * strike;
          this.leftArm.rotation.z = -0.45 * strike;
          this.leftForearm.rotation.x = -0.78 * strike;
          this.rightArm.rotation.x = -0.8 * strike;
          this.rightForearm.rotation.x = -1.2 * strike;
        } else {
          // Heavy Haymaker Knockout!
          this.upperBody.rotation.y = 0.92 * strike;
          this.upperBody.rotation.x = 0.34 * strike;
          this.rightArm.rotation.x = -1.78 * strike;
          this.rightArm.rotation.z = 0.42 * strike;
          this.rightForearm.rotation.x = -0.35 * strike;
          this.leftArm.rotation.x = -0.7 * strike;
          this.leftForearm.rotation.x = -1.1 * strike;
        }
      }
    }

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
  }

  updateArrestedAnimation(dt) {
    this.isArrestedDown = true;
    const rate = Math.min(1, dt * 8);
    this.bodyPivot.rotation.x += (Math.PI * 0.48 - this.bodyPivot.rotation.x) * rate;
    this.bodyPivot.position.y += (0.14 - this.bodyPivot.position.y) * rate;
    this.leftArm.rotation.x += (0.85 - this.leftArm.rotation.x) * rate;
    this.rightArm.rotation.x += (0.85 - this.rightArm.rotation.x) * rate;
    this.leftForearm.rotation.x += (-0.7 - this.leftForearm.rotation.x) * rate;
    this.rightForearm.rotation.x += (-0.7 - this.rightForearm.rotation.x) * rate;
    this.leftLeg.rotation.x *= 0.85;
    this.rightLeg.rotation.x *= 0.85;
    this.leftKnee.rotation.x += (0.25 - this.leftKnee.rotation.x) * rate;
    this.rightKnee.rotation.x += (0.25 - this.rightKnee.rotation.x) * rate;
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
  }

  getMuzzleWorldPos() {
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    return new THREE.Vector3(
      this.x + sinY * 0.85 + cosY * 0.32,
      this.y + (this.isCrouching ? 1.18 : 1.48),
      this.z + cosY * 0.85 - sinY * 0.32
    );
  }
}
