import * as THREE from 'three';

/**
 * Stylized PS2 / Noir Porteño Protagonist (Upgraded Human Proportions):
 * - Sculpted head with procedural noir face texture, eyebrows, stubble, styled dark hair & neck
 * - Open leather bomber jacket with lapels, collar, metallic zipper, belt & dark henley shirt
 * - Two-segment articulated arms (upper arm + elbow + forearm + hand) for realistic aim & swing
 * - Two-segment articulated legs (thigh + knee + calf + detailed boots) for fluid walk & sprint
 * - Detailed 9mm Pistol & Argentine FMK-3 Subfusil weapon models
 */
export class Player {
  constructor(scene) {
    this.scene = scene;

    this.x = -188;
    this.y = 0.28;
    this.z = 122;
    this.vy = 0;
    this.yaw = 0;
    this.radius = 0.55;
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

    this.mesh = this._buildMesh();
    this.mesh.position.set(this.x, this.y, this.z);
    this.scene.add(this.mesh);
  }

  _makeFaceTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');

    // Warm skin base
    ctx.fillStyle = '#d1a380';
    ctx.fillRect(0, 0, 128, 128);

    // Subtle 5-o'clock noir stubble jaw shadow
    ctx.fillStyle = 'rgba(42, 32, 26, 0.28)';
    ctx.fillRect(14, 78, 100, 44);

    // Eyebrows
    ctx.fillStyle = '#1d1714';
    ctx.fillRect(28, 42, 24, 5);
    ctx.fillRect(76, 42, 24, 5);

    // Eyes
    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(32, 51, 18, 8);
    ctx.fillRect(78, 51, 18, 8);
    ctx.fillStyle = '#1b1d22';
    ctx.fillRect(38, 52, 8, 7);
    ctx.fillRect(82, 52, 8, 7);

    // Subtle nose shadow
    ctx.fillStyle = 'rgba(110, 72, 48, 0.35)';
    ctx.fillRect(59, 54, 10, 24);

    // Serious noir mouth line
    ctx.fillStyle = '#754b3a';
    ctx.fillRect(46, 94, 36, 4);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _buildMesh() {
    const root = new THREE.Group();

    // Ground contact shadow disc
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 14),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.44, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.03;
    root.add(shadowDisc);

    // Materials
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.44, metalness: 0.22 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.52 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x454e5c, roughness: 0.82 });
    const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1f2d40, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd1a380, roughness: 0.72 });
    const faceMat = new THREE.MeshStandardMaterial({ map: this._makeFaceTexture(), roughness: 0.72 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x171310, roughness: 0.88 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.6 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xbec6d2, metalness: 0.85, roughness: 0.25 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x161518, roughness: 0.68 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0x3b3f47, roughness: 0.9 });
    const gunBodyMat = new THREE.MeshStandardMaterial({ color: 0x22262e, metalness: 0.78, roughness: 0.32 });
    const gunGripMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.85 });

    // Articulated upper body group (allows subtle breathing & sprint lean!)
    this.upperBody = new THREE.Group();
    this.upperBody.position.y = 0.92;
    root.add(this.upperBody);

    // Pelvis & Belt
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.25), jeansMat);
    pelvis.position.y = -0.02;
    this.upperBody.add(pelvis);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.065, 0.27), beltMat);
    belt.position.y = 0.05;
    this.upperBody.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), metalMat);
    buckle.position.set(0, 0.05, 0.14);
    this.upperBody.add(buckle);

    // Tapered Torso (inner shirt + open leather jacket panels + raised collar)
    const innerTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.56, 8), shirtMat);
    innerTorso.scale.set(1.12, 1, 0.68);
    innerTorso.position.y = 0.34;
    innerTorso.castShadow = true;
    this.upperBody.add(innerTorso);

    // Back & Side Leather Jacket Panels
    const jacketBack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.58, 0.16), leatherMat);
    jacketBack.position.set(0, 0.34, -0.07);
    jacketBack.castShadow = true;
    this.upperBody.add(jacketBack);

    const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.57, 0.14), leatherMat);
    lapelL.position.set(-0.17, 0.34, 0.07);
    const lapelR = lapelL.clone();
    lapelR.position.x = 0.17;
    this.upperBody.add(lapelL, lapelR);

    // Subtle silver zipper edge
    const zipL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.52, 0.02), metalMat);
    zipL.position.set(-0.08, 0.33, 0.145);
    const zipR = zipL.clone();
    zipR.position.x = 0.08;
    this.upperBody.add(zipL, zipR);

    // Raised Porteño leather jacket collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.13, 10, 1, true), collarMat);
    collar.position.set(0, 0.65, -0.02);
    this.upperBody.add(collar);

    // Neck + Sculpted Head with Face Texture + Layered Hair
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.66, 0);
    this.upperBody.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 8), skinMat);
    neck.position.y = 0.05;
    this.headGroup.add(neck);

    const headMats = [skinMat, skinMat, hairMat, skinMat, faceMat, hairMat];
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.31, 0.27), headMats);
    head.position.y = 0.24;
    head.castShadow = true;
    this.headGroup.add(head);

    // Styled swept-back dark hair crown & side volume
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.11, 0.3), hairMat);
    hairTop.position.set(0, 0.39, -0.02);
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.24, 0.08), hairMat);
    hairBack.position.set(0, 0.26, -0.14);
    this.headGroup.add(hairTop, hairBack);

    // ==================== TWO-SEGMENT ARTICULATED ARMS ====================
    // Left Arm (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.32, 0.56, 0);
    this.upperBody.add(this.leftArm);

    const lShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), leatherMat);
    const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.31, 8), leatherMat);
    lUpper.position.y = -0.15;
    lUpper.castShadow = true;
    this.leftArm.add(lShoulder, lUpper);

    this.leftForearm = new THREE.Group();
    this.leftForearm.position.y = -0.3;
    this.leftArm.add(this.leftForearm);

    const lLower = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.056, 0.27, 8), leatherMat);
    lLower.position.y = -0.13;
    const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.09), skinMat);
    lHand.position.y = -0.29;
    this.leftForearm.add(lLower, lHand);

    // Right Arm (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand + Weapons)
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.32, 0.56, 0);
    this.upperBody.add(this.rightArm);

    const rShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), leatherMat);
    const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.31, 8), leatherMat);
    rUpper.position.y = -0.15;
    rUpper.castShadow = true;
    this.rightArm.add(rShoulder, rUpper);

    this.rightForearm = new THREE.Group();
    this.rightForearm.position.y = -0.3;
    this.rightArm.add(this.rightForearm);

    const rLower = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.056, 0.27, 8), leatherMat);
    rLower.position.y = -0.13;
    const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.09), skinMat);
    rHand.position.y = -0.29;
    this.rightForearm.add(rLower, rHand);

    // Detailed 9mm Pistol
    this.pistolMesh = new THREE.Group();
    this.pistolMesh.position.set(0, -0.31, 0.08);
    const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.28), gunBodyMat);
    pSlide.position.set(0, 0.02, 0.1);
    const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.13, 0.07), gunGripMat);
    pGrip.position.set(0, -0.05, 0.0);
    pGrip.rotation.x = 0.22;
    this.pistolMesh.add(pSlide, pGrip);
    this.rightForearm.add(this.pistolMesh);

    // Detailed Argentine FMK-3 Subfusil SMG
    this.smgMesh = new THREE.Group();
    this.smgMesh.position.set(0, -0.3, 0.1);
    const sRecv = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.44), gunBodyMat);
    sRecv.position.set(0, 0.02, 0.14);
    const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 6), metalMat);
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

    // ==================== TWO-SEGMENT ARTICULATED LEGS ====================
    const makeLeg = (offsetX) => {
      const hip = new THREE.Group();
      hip.position.set(offsetX, 0.88, 0);
      root.add(hip);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.082, 0.42, 8), jeansMat);
      thigh.position.y = -0.21;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.42;
      hip.add(knee);

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.4, 8), jeansMat);
      calf.position.y = -0.2;
      calf.castShadow = true;
      knee.add(calf);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.26), bootMat);
      boot.position.set(0, -0.42, 0.045);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.035, 0.27), soleMat);
      sole.position.set(0, -0.47, 0.045);
      knee.add(boot, sole);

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
    this.pistolMesh.visible = weaponId === 'pistol';
    this.smgMesh.visible = weaponId === 'smg';
  }

  enterVehicle(vehicle) {
    this.inVehicle = vehicle;
    vehicle.driver = this;
    this.mesh.visible = false;
  }

  exitVehicle(collisions) {
    if (!this.inVehicle) return null;
    const v = this.inVehicle;
    v.driver = null;
    this.inVehicle = null;

    const leftX = v.x + Math.cos(v.yaw) * (v.halfW + 1.15);
    const leftZ = v.z - Math.sin(v.yaw) * (v.halfW + 1.15);
    const res = collisions.resolveCircle(leftX, leftZ, this.radius);

    this.x = res.x;
    this.z = res.z;
    this.y = 0.28;
    this.vy = 0;
    this.yaw = v.yaw;
    this.mesh.visible = true;
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
    return v;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.damageFlash = 1.0;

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

  reset(spawnX = -188, spawnZ = 122) {
    if (this.inVehicle) {
      this.inVehicle.driver = null;
      this.inVehicle = null;
    }
    this.x = spawnX;
    this.y = 0.28;
    this.z = spawnZ;
    this.vy = 0;
    this.yaw = 0;
    this.health = this.maxHealth;
    this.armor = 50;
    this.alive = true;
    this.damageFlash = 0;
    this.aimTimer = 0;
    this.mesh.visible = true;
    this.mesh.position.set(this.x, this.y, this.z);
  }

  update(dt, input, camYaw, collisions, vehicles) {
    this.idleTime += dt;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 3.5);
    if (this.aimTimer > 0) this.aimTimer = Math.max(0, this.aimTimer - dt);

    if (!this.alive) return;

    if (this.inVehicle) {
      this.x = this.inVehicle.x;
      this.z = this.inVehicle.z;
      this.y = 0.8;
      this.yaw = this.inVehicle.yaw;
      return;
    }

    let forward = 0;
    let right = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) forward += 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) forward -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) right += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) right -= 1;

    this.isMoving = forward !== 0 || right !== 0;
    this.isSprinting = this.isMoving && (input.isDown('ShiftLeft') || input.isDown('ShiftRight'));

    const speed = this.isSprinting ? 10.6 : 6.2;

    if (this.isMoving) {
      const len = Math.hypot(forward, right);
      forward /= len;
      right /= len;

      const fwdX = -Math.sin(camYaw);
      const fwdZ = -Math.cos(camYaw);
      const rgtX = Math.cos(camYaw);
      const rgtZ = -Math.sin(camYaw);

      const moveX = fwdX * forward + rgtX * right;
      const moveZ = fwdZ * forward + rgtZ * right;

      this.x += moveX * speed * dt;
      this.z += moveZ * speed * dt;

      const targetYaw = this.aimTimer > 0 ? camYaw + Math.PI : Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 14);
    } else if (this.aimTimer > 0) {
      const targetYaw = camYaw + Math.PI;
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 18);
    }

    // Jump & gravity
    if (this.grounded && input.wasPressed('Space')) {
      this.vy = 7.4;
      this.grounded = false;
    }
    this.vy -= 21.0 * dt;
    this.y += this.vy * dt;

    const floorY = 0.28;
    if (this.y <= floorY) {
      this.y = floorY;
      this.vy = 0;
      this.grounded = true;
    }

    const res = collisions.resolveCircle(this.x, this.z, this.radius);
    this.x = res.x;
    this.z = res.z;

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.exploded) continue;
      const dx = this.x - v.x;
      const dz = this.z - v.z;
      const minD = this.radius + v.halfW * 1.05;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD && distSq > 1e-4) {
        const dist = Math.sqrt(distSq);
        const push = minD - dist;
        this.x += (dx / dist) * push;
        this.z += (dz / dist) * push;
      }
    }

    // Fluid two-segment procedural limb & upper-body animation
    const lerpRate = Math.min(1, dt * 14);
    if (this.isMoving && this.grounded) {
      this.walkCycle += dt * (this.isSprinting ? 13.5 : 9.2);
      const s = Math.sin(this.walkCycle);
      const amp = this.isSprinting ? 0.72 : 0.48;

      this.leftLeg.rotation.x = s * amp;
      this.rightLeg.rotation.x = -s * amp;
      // Natural knee bend when leg swings backward/up
      this.leftKnee.rotation.x = Math.max(0, -s * amp * 1.15);
      this.rightKnee.rotation.x = Math.max(0, s * amp * 1.15);

      // Subtle forward torso lean & vertical stride bob
      this.upperBody.rotation.x += ((this.isSprinting ? 0.16 : 0.06) - this.upperBody.rotation.x) * lerpRate;
      this.upperBody.position.y = 0.92 + Math.abs(Math.cos(this.walkCycle)) * (this.isSprinting ? 0.055 : 0.025);

      if (this.aimTimer > 0) {
        this.rightArm.rotation.x += (-1.42 - this.rightArm.rotation.x) * lerpRate;
        this.rightForearm.rotation.x += (-0.12 - this.rightForearm.rotation.x) * lerpRate;
        this.leftArm.rotation.x += (-0.85 - this.leftArm.rotation.x) * lerpRate;
        this.leftForearm.rotation.x += (-0.55 - this.leftForearm.rotation.x) * lerpRate;
      } else {
        this.leftArm.rotation.x = -s * amp * 0.85;
        this.rightArm.rotation.x = s * amp * 0.85;
        this.leftForearm.rotation.x = -0.28 - Math.max(0, s * 0.45);
        this.rightForearm.rotation.x = -0.28 - Math.max(0, -s * 0.45);
      }
    } else {
      // Relaxed breathing idle / tactical aim pose
      const breath = Math.sin(this.idleTime * 2.4) * 0.015;
      this.upperBody.position.y = 0.92 + breath;
      this.upperBody.rotation.x += (0 - this.upperBody.rotation.x) * lerpRate;

      this.leftLeg.rotation.x *= 0.82;
      this.rightLeg.rotation.x *= 0.82;
      this.leftKnee.rotation.x *= 0.82;
      this.rightKnee.rotation.x *= 0.82;

      if (this.aimTimer > 0) {
        this.rightArm.rotation.x += (-1.48 - this.rightArm.rotation.x) * lerpRate;
        this.rightForearm.rotation.x += (-0.08 - this.rightForearm.rotation.x) * lerpRate;
        this.leftArm.rotation.x += (-1.1 - this.leftArm.rotation.x) * lerpRate;
        this.leftForearm.rotation.x += (-0.55 - this.leftForearm.rotation.x) * lerpRate;
      } else {
        this.leftArm.rotation.x += (0.04 - this.leftArm.rotation.x) * lerpRate;
        this.rightArm.rotation.x += (0.04 - this.rightArm.rotation.x) * lerpRate;
        this.leftForearm.rotation.x += (-0.16 - this.leftForearm.rotation.x) * lerpRate;
        this.rightForearm.rotation.x += (-0.16 - this.rightForearm.rotation.x) * lerpRate;
      }
    }

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
  }

  getMuzzleWorldPos() {
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    return new THREE.Vector3(
      this.x + sinY * 0.85 + cosY * 0.32,
      this.y + 1.48,
      this.z + cosY * 0.85 - sinY * 0.32
    );
  }
}
