import * as THREE from 'three';

export const WEAPONS = {
  fists: {
    id: 'fists',
    name: 'PUÑOS (CUERPO A CUERPO)',
    damage: 24,
    cooldown: 0.34,
    range: 2.35,
    spread: 0,
    adsSpread: 0,
    pellets: 1,
    magSize: 1,
    reloadTime: 0,
    auto: false,
    isMelee: true
  },
  pistol: {
    id: 'pistol',
    name: 'BERSA 9MM',
    damage: 38,
    cooldown: 0.22,
    range: 82,
    spread: 0.015,
    adsSpread: 0.004,
    pellets: 1,
    magSize: 15,
    reloadTime: 1.0,
    auto: false
  },
  smg: {
    id: 'smg',
    name: 'SUBFUSIL FMK-3',
    damage: 22,
    cooldown: 0.09,
    range: 72,
    spread: 0.038,
    adsSpread: 0.014,
    pellets: 1,
    magSize: 32,
    reloadTime: 1.3,
    auto: true
  },
  shotgun: {
    id: 'shotgun',
    name: 'ESCOPETA 12/70',
    damage: 21,
    cooldown: 0.64,
    range: 40,
    spread: 0.084,
    adsSpread: 0.048,
    pellets: 7,
    magSize: 6,
    reloadTime: 1.5,
    auto: false
  },
  fal: {
    id: 'fal',
    name: 'FUSIL FAL 7.62',
    damage: 56,
    cooldown: 0.24,
    range: 125,
    spread: 0.022,
    adsSpread: 0.003,
    pellets: 1,
    magSize: 20,
    reloadTime: 1.45,
    auto: true
  },
  molotov: {
    id: 'molotov',
    name: 'CÓCTEL MOLOTOV',
    damage: 65,
    cooldown: 0.85,
    range: 34,
    spread: 0,
    adsSpread: 0,
    pellets: 1,
    magSize: 4,
    reloadTime: 1.8,
    auto: false,
    isThrowable: true
  }
};

const SPARK_GEO = new THREE.BoxGeometry(0.14, 0.14, 0.14);
const CASING_GEO = new THREE.CylinderGeometry(0.018, 0.018, 0.065, 6);
const CASING_BRASS_MAT = new THREE.MeshStandardMaterial({ color: 0xe8c05a, metalness: 0.85, roughness: 0.25 });
const CASING_SHELL_MAT = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.5 });
const FLASH_GEO = new THREE.SphereGeometry(0.28, 8, 8);
const FLASH_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.5, 0.9) });

const MOLOTOV_PROJ_GEO = new THREE.CylinderGeometry(0.055, 0.065, 0.28, 8);
const MOLOTOV_PROJ_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.5, 0.3) });
const FLAME_CONE_GEO = new THREE.ConeGeometry(0.42, 1.4, 7);
const FLAME_RING_GEO = new THREE.CircleGeometry(3.8, 18);
FLAME_RING_GEO.rotateX(-Math.PI / 2);

/**
 * Upgraded 5-Weapon Tactical Arsenal (BAIRES: SIN LEY v3.0):
 * - 1: Bersa 9mm, 2: Subfusil FMK-3, 3: Escopeta 12/70, 4: Fusil FAL 7.62mm, 5: Cóctel Molotov
 * - Headshot 2x critical hits with distinct crit hitmarker
 * - Parabolic throwable Molotovs that shatter into burning 3D fire zones
 * - Magazines + Reload (R), ADS accuracy bonus, crouching bonus, ejected spinning brass casings
 */
export class WeaponSystem {
  constructor(scene) {
    this.scene = scene;
    this.current = WEAPONS.pistol;
    this.shotgunUnlocked = true;
    this.cooldown = 0;

    this.ammo = {
      fists: 1,
      pistol: WEAPONS.pistol.magSize,
      smg: WEAPONS.smg.magSize,
      shotgun: WEAPONS.shotgun.magSize,
      fal: WEAPONS.fal.magSize,
      molotov: WEAPONS.molotov.magSize
    };
    this.reloading = false;
    this.reloadTimer = 0;

    this.crosshairBloom = 0;
    this.hitmarkerTimer = 0;
    this.hitmarkerKill = false;
    this.hitmarkerCrit = false;

    // Live center-screen target scanner (zero per-frame heap allocation!)
    this.aimTargetType = 'none'; // 'none' | 'enemy' | 'civ' | 'vehicle'
    this._scanCamPos = new THREE.Vector3();
    this._scanCamDir = new THREE.Vector3();
    this._fireCamPos = new THREE.Vector3();
    this._fireBaseDir = new THREE.Vector3();
    this._fireRayDir = new THREE.Vector3();
    this.aimPoint = new THREE.Vector3();
    this.aimDistance = 40;
    this.aimTargetActor = null;

    this.effects = [];
    this.projectiles = [];
    this.fireZones = [];

    this.muzzleFlash = new THREE.Mesh(FLASH_GEO, FLASH_MAT);
    this.muzzleFlash.visible = false;
    this.muzzleFlashTimer = 0;
    this.scene.add(this.muzzleFlash);

    // Tactical ADS Laser Sight (visible when holding Right-Click for surgical aim convergence!)
    const laserPos = new Float32Array(6);
    const laserGeo = new THREE.BufferGeometry();
    laserGeo.setAttribute('position', new THREE.BufferAttribute(laserPos, 3));
    this.laserLine = new THREE.Line(
      laserGeo,
      new THREE.LineBasicMaterial({
        color: 0xff2b2b,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.laserLine.frustumCulled = false;
    this.laserLine.visible = false;
    this.scene.add(this.laserLine);

    this.laserDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 8, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 0.3, 0.25) })
    );
    this.laserDot.visible = false;
    this.scene.add(this.laserDot);
  }

  getCurrentAmmo() {
    return this.ammo[this.current.id];
  }

  getCurrentMagSize() {
    return this.current.magSize;
  }

  getReloadProgress() {
    if (!this.reloading || this.current.reloadTime <= 0) return 0;
    return Math.max(0, Math.min(1, 1 - this.reloadTimer / this.current.reloadTime));
  }

  refillMagazines() {
    this.ammo.pistol = WEAPONS.pistol.magSize;
    this.ammo.smg = WEAPONS.smg.magSize;
    this.ammo.shotgun = WEAPONS.shotgun.magSize;
    this.ammo.fal = WEAPONS.fal.magSize;
    this.ammo.molotov = WEAPONS.molotov.magSize;
    this.reloading = false;
    this.reloadTimer = 0;
    this.cooldown = 0;
    this.crosshairBloom = 0;
    this.hitmarkerTimer = 0;
    this.hitmarkerCrit = false;
    this._clearProjectilesAndFire();
  }

  _clearProjectilesAndFire() {
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const f of this.fireZones) {
      this.scene.remove(f.group);
      f.ringMat.dispose();
      f.flameMat.dispose();
    }
    this.fireZones = [];
  }

  switchWeapon(weaponId, player) {
    if (!WEAPONS[weaponId]) return;
    if (this.current.id === weaponId) return;
    this.current = WEAPONS[weaponId];
    this.reloading = false;
    this.reloadTimer = 0;
    this.cooldown = 0.14;
    player.setWeaponVisual(weaponId);
  }

  unlockShotgun(player) {
    this.shotgunUnlocked = true;
    this.ammo.shotgun = WEAPONS.shotgun.magSize;
    this.ammo.fal = WEAPONS.fal.magSize;
    this.ammo.molotov = WEAPONS.molotov.magSize;
    this.switchWeapon('shotgun', player);
  }

  startReload(player, audio) {
    if (this.reloading) return false;
    const id = this.current.id;
    if (this.ammo[id] >= this.current.magSize) return false;
    this.reloading = true;
    this.reloadTimer = this.current.reloadTime;
    if (player) player.reloadAnimTimer = this.current.reloadTime;
    if (audio) audio.playReload();
    return true;
  }

  /**
   * Scans exact screen center every frame on foot so the tactical crosshair & ADS laser sight
   * lock cleanly onto the exact 3D impact point on enemies, officers, vehicles, or walls!
   */
  updateAimTarget(camera, collisions, targetActors, vehicles, player = null) {
    this._scanCamPos.copy(camera.position);
    camera.getWorldDirection(this._scanCamDir);
    const range = this.current.range;
    const staticHit = collisions.raycastStatic(
      this._scanCamPos.x, this._scanCamPos.y, this._scanCamPos.z,
      this._scanCamDir.x, this._scanCamDir.y, this._scanCamDir.z,
      range
    );
    let bestDist = staticHit ? staticHit.distance : range;
    let found = 'none';
    let bestActor = null;

    if (targetActors) {
      for (let i = 0; i < targetActors.length; i++) {
        const a = targetActors[i];
        if (!a.alive) continue;
        const t = this._rayHumanoid(this._scanCamPos, this._scanCamDir, a);
        if (t !== null && t.dist > 0.8 && t.dist < bestDist) {
          bestDist = t.dist;
          bestActor = a;
          found = a.isHostile || a.isPoliceOfficer ? 'enemy' : 'civ';
        }
      }
    }
    if (vehicles) {
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const t = this._raySphere(this._scanCamPos, this._scanCamDir, v.x, 1.0, v.z, Math.max(v.halfW, v.halfL) * 0.92);
        if (t !== null && t > 1.2 && t < bestDist) {
          bestDist = t;
          bestActor = null;
          found = v.exploded ? 'none' : 'vehicle';
        }
      }
    }
    this.aimTargetType = found;
    this.aimTargetActor = bestActor;
    this.aimDistance = bestDist;
    this.aimPoint.copy(this._scanCamPos).addScaledVector(this._scanCamDir, bestDist);

    // Update ADS red laser sight line from gun muzzle -> exact 3D reticle aimPoint!
    const showLaser = !!(
      player &&
      player.isAiming &&
      player.alive &&
      !player.inVehicle &&
      !player.vehicleAnim &&
      !this.current.isThrowable &&
      !this.current.isMelee &&
      !this.reloading
    );
    this.laserLine.visible = showLaser;
    this.laserDot.visible = showLaser && bestDist < range - 0.5;
    if (showLaser) {
      const m = player.getMuzzleWorldPos();
      const attr = this.laserLine.geometry.attributes.position;
      attr.setXYZ(0, m.x, m.y, m.z);
      attr.setXYZ(1, this.aimPoint.x, this.aimPoint.y, this.aimPoint.z);
      attr.needsUpdate = true;
      this.laserDot.position.copy(this.aimPoint);
    }
  }

  hideLaser() {
    if (this.laserLine) this.laserLine.visible = false;
    if (this.laserDot) this.laserDot.visible = false;
  }

  /**
   * Exact multi-sphere humanoid hitbox (head + upper torso + lower torso) so shots hit reliably
   * whether aiming horizontally, steeply upward, or downward!
   */
  _rayHumanoid(origin, dir, actor) {
    const tHead = this._raySphere(origin, dir, actor.x, actor.y + 1.66, actor.z, 0.34);
    const tChest = this._raySphere(origin, dir, actor.x, actor.y + 1.18, actor.z, 0.56);
    const tLower = this._raySphere(origin, dir, actor.x, actor.y + 0.62, actor.z, 0.52);

    let best = null;
    if (tHead !== null) best = { dist: tHead, isHeadshot: true };
    if (tChest !== null && (!best || tChest < best.dist)) best = { dist: tChest, isHeadshot: false };
    if (tLower !== null && (!best || tLower < best.dist)) best = { dist: tLower, isHeadshot: false };
    return best;
  }

  /**
   * Close-Quarters 3-Hit Street Brawl Melee Attack (Key V anytime, or Left-Click with Fists [0])!
   */
  performMeleeAttack(player, targetActors, audio, onHitCallback) {
    if (
      this.cooldown > 0 ||
      player.inVehicle ||
      player.vehicleAnim ||
      !player.alive ||
      player.knockdownTimer > 0
    ) {
      return { swung: false, hit: false, isFinisher: false };
    }

    const combo = player.triggerMelee();
    this.cooldown = combo.isFinisher ? 0.48 : 0.32;
    const dmg = combo.step === 2 ? 48 : combo.step === 1 ? 26 : 22;
    const fwdX = Math.sin(player.yaw);
    const fwdZ = Math.cos(player.yaw);

    let hitActor = null;
    let bestDist = 2.45;
    if (targetActors) {
      for (let i = 0; i < targetActors.length; i++) {
        const a = targetActors[i];
        if (!a.alive) continue;
        const dx = a.x - player.x;
        const dz = a.z - player.z;
        const dist = Math.hypot(dx, dz);
        if (dist > bestDist) continue;
        const dot = dist > 0.05 ? (dx * fwdX + dz * fwdZ) / dist : 1;
        if (dot > 0.25) {
          bestDist = dist;
          hitActor = a;
        }
      }
    }

    if (hitActor) {
      const hitPos = new THREE.Vector3(hitActor.x, hitActor.y + 1.28, hitActor.z);
      this._spawnSparks(hitPos, new THREE.Color(2.6, 2.2, 1.5), combo.isFinisher ? 8 : 5);
      if (audio) audio.playImpact(combo.isFinisher ? 11.5 : 7.5);
      const hitType = hitActor.isPoliceOfficer ? 'police_officer' : 'npc';
      let killed = false;
      if (onHitCallback) {
        const res = onHitCallback(hitType, hitActor, hitPos, dmg, combo.isFinisher, fwdX, fwdZ);
        if (res && res.killed) killed = true;
      }
      this.hitmarkerTimer = killed || combo.isFinisher ? 0.26 : 0.16;
      this.hitmarkerKill = killed;
      this.hitmarkerCrit = combo.isFinisher;
      return { swung: true, hit: true, isFinisher: combo.isFinisher };
    }

    if (audio) audio.playBeep(175, 0.05);
    return { swung: true, hit: false, isFinisher: combo.isFinisher };
  }

  /**
   * Classic GTA Drive-By Shooting right out the car window or motorcycle handlebars!
   */
  fireDriveBy(vehicle, player, camera, collisions, targetActors, vehicles, audio, onHitCallback) {
    if (this.cooldown > 0 || !vehicle || vehicle.exploded || !player.alive) return false;
    this.cooldown = 0.125;

    this._fireCamPos.copy(camera.position);
    camera.getWorldDirection(this._fireBaseDir);
    this._fireRayDir.copy(this._fireBaseDir);
    this._fireRayDir.x += (Math.random() - 0.5) * 0.036;
    this._fireRayDir.y += (Math.random() - 0.5) * 0.036;
    this._fireRayDir.z += (Math.random() - 0.5) * 0.036;
    this._fireRayDir.normalize();

    const sideOff = vehicle.isMoto ? 0.35 : vehicle.halfW + 0.24;
    const muzzlePos = new THREE.Vector3(
      vehicle.x + Math.cos(vehicle.yaw) * sideOff,
      vehicle.isMoto ? 1.25 : 1.15,
      vehicle.z - Math.sin(vehicle.yaw) * sideOff
    );

    this.muzzleFlash.position.copy(muzzlePos);
    this.muzzleFlash.scale.setScalar(0.8 + Math.random() * 0.35);
    this.muzzleFlash.visible = true;
    this.muzzleFlashTimer = 0.05;
    this._spawnCasing(muzzlePos, vehicle.yaw, false);

    const range = 68;
    const staticHit = collisions.raycastStatic(
      this._fireCamPos.x, this._fireCamPos.y, this._fireCamPos.z,
      this._fireRayDir.x, this._fireRayDir.y, this._fireRayDir.z,
      range
    );
    let bestDist = staticHit ? staticHit.distance : range;
    let hitType = staticHit ? 'world' : 'none';
    let hitTarget = null;
    let isHeadshot = false;
    let hitPoint = staticHit
      ? new THREE.Vector3(staticHit.x, staticHit.y, staticHit.z)
      : this._fireCamPos.clone().addScaledVector(this._fireRayDir, range);

    if (targetActors) {
      for (let i = 0; i < targetActors.length; i++) {
        const actor = targetActors[i];
        if (!actor.alive) continue;
        const h = this._rayHumanoid(this._fireCamPos, this._fireRayDir, actor);
        if (h !== null && h.dist > 1.0 && h.dist < bestDist) {
          bestDist = h.dist;
          hitType = actor.isPoliceOfficer ? 'police_officer' : 'npc';
          hitTarget = actor;
          isHeadshot = h.isHeadshot;
          hitPoint = this._fireCamPos.clone().addScaledVector(this._fireRayDir, h.dist);
        }
      }
    }

    if (vehicles) {
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        if (v === vehicle) continue;
        const t = this._raySphere(this._fireCamPos, this._fireRayDir, v.x, 1.0, v.z, Math.max(v.halfW, v.halfL) * 0.95);
        if (t !== null && t > 1.5 && t < bestDist) {
          bestDist = t;
          hitType = v.exploded ? 'world' : 'vehicle';
          hitTarget = v.exploded ? null : v;
          isHeadshot = false;
          hitPoint = this._fireCamPos.clone().addScaledVector(this._fireRayDir, t);
        }
      }
    }

    this._spawnTracer(muzzlePos, hitPoint, new THREE.Color(2.9, 2.2, 0.75));
    if (hitType !== 'none') {
      const isFlesh = hitType === 'npc' || hitType === 'police_officer';
      this._spawnSparks(hitPoint, isFlesh ? new THREE.Color(2.4, 0.25, 0.25) : new THREE.Color(2.8, 1.9, 0.65), 4);
    }

    if (onHitCallback) {
      const dmg = isHeadshot ? 46 : 24;
      onHitCallback(hitType, hitTarget, hitPoint, dmg, isHeadshot, this._fireRayDir.x, this._fireRayDir.z);
    }
    if (audio) audio.playGunshot(true, 0.92);
    return { fired: true, muzzlePos };
  }

  firePlayer(player, camera, collisions, targetActors, vehicles, audio, isAds, isCrouching, onHitCallback) {
    if (this.current.isMelee) {
      return this.performMeleeAttack(player, targetActors, audio, onHitCallback);
    }
    if (
      this.cooldown > 0 ||
      this.reloading ||
      player.inVehicle ||
      player.vehicleAnim ||
      !player.alive ||
      player.knockdownTimer > 0
    ) {
      return false;
    }

    const wId = this.current.id;
    if (this.ammo[wId] <= 0) {
      this.startReload(player, audio);
      return false;
    }

    this.ammo[wId]--;
    this.cooldown = this.current.cooldown;
    player.aimTimer = 0.85;

    this._fireCamPos.copy(camera.position);
    camera.getWorldDirection(this._fireBaseDir);
    player.yaw = Math.atan2(this._fireBaseDir.x, this._fireBaseDir.z);

    // Throwable Molotov Cocktail!
    if (this.current.isThrowable) {
      player.recoilKick = 0.7;
      const startPos = player.getMuzzleWorldPos();
      const throwSpeed = isAds ? 25 : 21;
      const projMesh = new THREE.Mesh(MOLOTOV_PROJ_GEO, MOLOTOV_PROJ_MAT);
      projMesh.position.copy(startPos);
      this.scene.add(projMesh);
      this.projectiles.push({
        mesh: projMesh,
        x: startPos.x,
        y: startPos.y,
        z: startPos.z,
        vx: this._fireBaseDir.x * throwSpeed,
        vy: Math.max(3.2, this._fireBaseDir.y * throwSpeed + 6.2),
        vz: this._fireBaseDir.z * throwSpeed,
        life: 3.5,
        onHitCallback
      });
      if (audio) audio.playBeep(260, 0.08);
      if (this.ammo[wId] <= 0) this.startReload(player, audio);
      return { fired: true, recoilPitch: 0.015 };
    }

    player.recoilKick = wId === 'shotgun' ? 1.0 : wId === 'fal' ? 0.85 : wId === 'pistol' ? 0.6 : 0.34;
    this.crosshairBloom = Math.min(
      1.0,
      this.crosshairBloom + (wId === 'shotgun' ? 0.72 : wId === 'fal' ? 0.44 : wId === 'smg' ? 0.22 : 0.32)
    );

    const muzzlePos = player.getMuzzleWorldPos();
    const range = this.current.range;
    const pelletCount = this.current.pellets || 1;
    let spread = isAds ? this.current.adsSpread * 0.65 : this.current.spread;
    if (isCrouching) spread *= 0.6;
    if (!player.isMoving) spread *= 0.8;

    this.muzzleFlash.position.copy(muzzlePos);
    this.muzzleFlash.scale.setScalar(0.85 + Math.random() * 0.45);
    this.muzzleFlash.visible = true;
    this.muzzleFlashTimer = 0.055;

    this._spawnCasing(muzzlePos, player.yaw, wId === 'shotgun');

    let anyActorHit = false;
    let anyKill = false;
    let anyCrit = false;

    for (let p = 0; p < pelletCount; p++) {
      this._fireRayDir.copy(this._fireBaseDir);
      this._fireRayDir.x += (Math.random() - 0.5) * spread;
      this._fireRayDir.y += (Math.random() - 0.5) * spread;
      this._fireRayDir.z += (Math.random() - 0.5) * spread;
      this._fireRayDir.normalize();

      const staticHit = collisions.raycastStatic(
        this._fireCamPos.x, this._fireCamPos.y, this._fireCamPos.z,
        this._fireRayDir.x, this._fireRayDir.y, this._fireRayDir.z,
        range
      );
      let bestDist = staticHit ? staticHit.distance : range;
      let hitType = staticHit ? 'world' : 'none';
      let hitTarget = null;
      let isHeadshot = false;
      let hitPoint = staticHit
        ? new THREE.Vector3(staticHit.x, staticHit.y, staticHit.z)
        : this._fireCamPos.clone().addScaledVector(this._fireRayDir, range);

      for (let i = 0; i < targetActors.length; i++) {
        const actor = targetActors[i];
        if (!actor.alive) continue;
        const h = this._rayHumanoid(this._fireCamPos, this._fireRayDir, actor);
        if (h !== null && h.dist > 0.8 && h.dist < bestDist) {
          bestDist = h.dist;
          hitType = actor.isPoliceOfficer ? 'police_officer' : 'npc';
          hitTarget = actor;
          isHeadshot = h.isHeadshot;
          hitPoint = this._fireCamPos.clone().addScaledVector(this._fireRayDir, h.dist);
        }
      }

      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const t = this._raySphere(this._fireCamPos, this._fireRayDir, v.x, 1.0, v.z, Math.max(v.halfW, v.halfL) * 0.95);
        if (t !== null && t > 1.2 && t < bestDist) {
          bestDist = t;
          hitType = v.exploded ? 'world' : 'vehicle';
          hitTarget = v.exploded ? null : v;
          isHeadshot = false;
          hitPoint = this._fireCamPos.clone().addScaledVector(this._fireRayDir, t);
        }
      }

      const tracerCol = wId === 'fal' ? new THREE.Color(3.2, 2.4, 0.7) : new THREE.Color(2.6, 2.1, 0.85);
      this._spawnTracer(muzzlePos, hitPoint, tracerCol);
      if (hitType !== 'none') {
        const isFlesh = hitType === 'npc' || hitType === 'police_officer';
        const sparkColor = isHeadshot
          ? new THREE.Color(3.2, 1.8, 0.2)
          : isFlesh
            ? new THREE.Color(2.4, 0.25, 0.25)
            : new THREE.Color(2.8, 1.9, 0.65);
        this._spawnSparks(hitPoint, sparkColor, pelletCount > 1 ? 3 : 6);
      }

      const finalDmg = isHeadshot ? this.current.damage * 2.0 : this.current.damage;
      if (onHitCallback) {
        const res = onHitCallback(
          hitType,
          hitTarget,
          hitPoint,
          finalDmg,
          isHeadshot,
          this._fireRayDir.x,
          this._fireRayDir.z
        );
        if (hitType === 'npc' || hitType === 'police_officer' || hitType === 'vehicle') {
          anyActorHit = true;
          if (isHeadshot) anyCrit = true;
          if (res && res.killed) anyKill = true;
        }
      }
    }

    if (anyActorHit) {
      this.hitmarkerTimer = anyKill || anyCrit ? 0.28 : 0.16;
      this.hitmarkerKill = anyKill;
      this.hitmarkerCrit = anyCrit;
    }

    if (audio) {
      const vol = wId === 'shotgun' ? 1.4 : wId === 'fal' ? 1.25 : 1.0;
      audio.playGunshot(wId === 'smg', vol);
    }

    if (this.ammo[wId] <= 0) {
      this.startReload(player, audio);
    }

    const recoilPitch =
      (wId === 'shotgun' ? 0.055 : wId === 'fal' ? 0.036 : wId === 'pistol' ? 0.022 : 0.014) *
      (isAds ? 0.72 : 1.0) *
      (isCrouching ? 0.72 : 1.0);
    return { fired: true, recoilPitch };
  }

  _detonateMolotov(x, z, actors, vehicles, audio, onHitCallback) {
    if (audio) audio.playExplosion();
    this._spawnSparks(new THREE.Vector3(x, 0.6, z), new THREE.Color(3.5, 1.5, 0.2), 14);

    // Create burning 3D fire zone!
    const g = new THREE.Group();
    g.position.set(x, 0.08, z);

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.6, 0.9, 0.15),
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ring = new THREE.Mesh(FLAME_RING_GEO, ringMat);
    g.add(ring);

    const flameMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.4, 1.45, 0.22),
      transparent: true,
      opacity: 0.85
    });
    const flames = [];
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const rad = i === 0 ? 0 : 1.1 + (i % 3) * 0.75;
      const cone = new THREE.Mesh(FLAME_CONE_GEO, flameMat);
      cone.position.set(Math.cos(ang) * rad, 0.65, Math.sin(ang) * rad);
      cone.scale.setScalar(0.75 + (i % 3) * 0.28);
      g.add(cone);
      flames.push(cone);
    }

    this.scene.add(g);
    this.fireZones.push({
      group: g,
      flames,
      ringMat,
      flameMat,
      x,
      z,
      radius: 4.5,
      life: 5.2,
      maxLife: 5.2,
      tickTimer: 0,
      onHitCallback
    });

    // Immediate blast damage to actors & vehicles inside radius
    this._applyFireDamage(x, z, 4.8, 52, actors, vehicles, onHitCallback);
  }

  _applyFireDamage(fx, fz, radius, dmg, actors, vehicles, onHitCallback) {
    const rSq = radius * radius;
    if (actors) {
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        if (!a.alive) continue;
        const dx = a.x - fx;
        const dz = a.z - fz;
        if (dx * dx + dz * dz < rSq && onHitCallback) {
          const hitType = a.isPoliceOfficer ? 'police_officer' : 'npc';
          const res = onHitCallback(hitType, a, new THREE.Vector3(a.x, 1, a.z), dmg, false);
          this.hitmarkerTimer = 0.2;
          if (res && res.killed) this.hitmarkerKill = true;
        }
      }
    }
    if (vehicles) {
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        if (v.exploded) continue;
        const dx = v.x - fx;
        const dz = v.z - fz;
        if (dx * dx + dz * dz < (radius + v.halfL) * (radius + v.halfL) && onHitCallback) {
          onHitCallback('vehicle', v, new THREE.Vector3(v.x, 1, v.z), dmg * 0.85, false);
        }
      }
    }
  }

  fireHostile(shooter, player, audio) {
    const start = new THREE.Vector3(shooter.x, 1.38, shooter.z);
    const end = new THREE.Vector3(
      player.x + (Math.random() - 0.5) * 1.4,
      player.y + (player.isCrouching ? 0.8 : 1.15) + (Math.random() - 0.5) * 0.5,
      player.z + (Math.random() - 0.5) * 1.4
    );
    this._spawnTracer(start, end, 0xff5a45);
    if (audio) audio.playGunshot(false, 0.55);

    const dist = Math.hypot(player.x - shooter.x, player.z - shooter.z);
    let hitChance = dist < 18 ? 0.56 : 0.36;
    if (player.dodgeTimer > 0) hitChance = 0.0;
    else if (player.isCrouching) hitChance *= 0.65;

    if (Math.random() < hitChance) {
      if (player.inVehicle) {
        player.inVehicle.takeDamage(9);
      } else {
        player.takeDamage(shooter.isPoliceOfficer ? 9 : 11);
      }
      this._spawnSparks(end, new THREE.Color(2.4, 0.25, 0.25), 4);
      return true;
    }
    return false;
  }

  _raySphere(origin, dir, cx, cy, cz, radius) {
    const ox = origin.x - cx;
    const oy = origin.y - cy;
    const oz = origin.z - cz;
    const b = ox * dir.x + oy * dir.y + oz * dir.z;
    const c = ox * ox + oy * oy + oz * oz - radius * radius;
    const disc = b * b - c;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    return t >= 0 ? t : null;
  }

  _spawnCasing(pos, yaw, isShotgun) {
    if (this.effects.length > 55) return;
    const m = new THREE.Mesh(CASING_GEO, isShotgun ? CASING_SHELL_MAT : CASING_BRASS_MAT);
    m.position.copy(pos);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    this.scene.add(m);
    this.effects.push({
      kind: 'casing',
      mesh: m,
      vx: rightX * (2.6 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.8,
      vy: 2.0 + Math.random() * 1.2,
      vz: rightZ * (2.6 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.8,
      life: 0.75,
      maxLife: 0.75
    });
  }

  _spawnTracer(start, end, colorHex) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.effects.push({ kind: 'line', mesh: line, life: 0.08, maxLife: 0.08 });
  }

  _spawnSparks(pos, colorHex, count = 6) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(SPARK_GEO, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.effects.push({
        kind: 'spark',
        mesh: m,
        vx: (Math.random() - 0.5) * 9,
        vy: 1.5 + Math.random() * 5,
        vz: (Math.random() - 0.5) * 9,
        life: 0.28 + Math.random() * 0.15,
        maxLife: 0.4
      });
    }
  }

  update(dt, collisions = null, actors = null, vehicles = null, audio = null) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.crosshairBloom > 0) this.crosshairBloom = Math.max(0, this.crosshairBloom - dt * 2.8);
    if (this.hitmarkerTimer > 0) this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.reloadTimer = 0;
        this.ammo[this.current.id] = this.current.magSize;
      }
    }

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.muzzleFlash.visible = false;
    }

    // Update thrown Molotov projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vy -= 19.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.x += dt * 11;
      p.mesh.rotation.z += dt * 7;

      const hitWall = collisions ? collisions.resolveCircle(p.x, p.z, 0.25).hit : false;
      if (p.y <= 0.25 || hitWall || p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        this._detonateMolotov(p.x, p.z, actors, vehicles, audio, p.onHitCallback);
      }
    }

    // Update active burning fire zones!
    const now = performance.now() * 0.012;
    for (let i = this.fireZones.length - 1; i >= 0; i--) {
      const f = this.fireZones[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.scene.remove(f.group);
        f.ringMat.dispose();
        f.flameMat.dispose();
        this.fireZones.splice(i, 1);
        continue;
      }
      const fade = Math.min(1, f.life / 1.2);
      f.ringMat.opacity = 0.42 * fade;
      f.flameMat.opacity = 0.85 * fade;
      for (let j = 0; j < f.flames.length; j++) {
        f.flames[j].scale.y = (0.7 + Math.sin(now + j * 1.7) * 0.35) * fade;
      }
      f.tickTimer -= dt;
      if (f.tickTimer <= 0) {
        f.tickTimer = 0.42;
        this._applyFireDamage(f.x, f.z, f.radius, 18, actors, vehicles, f.onHitCallback);
      }
    }

    // Update tracers, sparks & ejected brass casings
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      if (e.life <= 0) {
        this.scene.remove(e.mesh);
        if (e.kind === 'line') e.mesh.geometry.dispose();
        if (e.kind !== 'casing') e.mesh.material.dispose();
        this.effects.splice(i, 1);
      } else {
        if (e.kind !== 'casing') {
          e.mesh.material.opacity = e.life / e.maxLife;
        }
        if (e.kind === 'spark' || e.kind === 'casing') {
          e.vy -= 18 * dt;
          e.mesh.position.x += e.vx * dt;
          e.mesh.position.y += e.vy * dt;
          e.mesh.position.z += e.vz * dt;
          if (e.kind === 'casing') {
            e.mesh.rotation.x += dt * 16;
            e.mesh.rotation.z += dt * 12;
            if (e.mesh.position.y < 0.32) {
              e.mesh.position.y = 0.32;
              e.vy = Math.abs(e.vy) * 0.32;
              e.vx *= 0.65;
              e.vz *= 0.65;
            }
          }
        }
      }
    }
  }
}
