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

const DEFAULT_RESERVE_AMMO = {
  fists: Infinity,
  pistol: 90,
  smg: 160,
  shotgun: 30,
  fal: 100,
  molotov: 4
};

const MAX_RESERVE_AMMO = {
  fists: Infinity,
  pistol: 150,
  smg: 256,
  shotgun: 48,
  fal: 160,
  molotov: 8
};

const SPARK_GEO = new THREE.BoxGeometry(0.14, 0.14, 0.14);
const SPARK_MAT_METAL = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.9, 0.65) });
const SPARK_MAT_BLOOD = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.25, 0.25) });
const SPARK_MAT_CRIT = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.8, 0.2) });
const SPARK_MAT_MELEE = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.2, 1.5) });
const SPARK_MAT_FIRE = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 1.5, 0.2) });

const COL_TRACER_DEFAULT = new THREE.Color(2.6, 2.1, 0.85);
const COL_TRACER_FAL = new THREE.Color(3.2, 2.4, 0.7);
const COL_TRACER_DRIVEBY = new THREE.Color(2.9, 2.2, 0.75);
const COL_TRACER_HOSTILE = new THREE.Color(0xff5a45);

const CASING_GEO = new THREE.CylinderGeometry(0.018, 0.018, 0.065, 6);
const CASING_BRASS_MAT = new THREE.MeshStandardMaterial({ color: 0xe8c05a, metalness: 0.85, roughness: 0.25 });
const CASING_SHELL_MAT = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.5 });
const FLASH_GEO = new THREE.SphereGeometry(0.16, 8, 8);
const FLASH_PLANE_GEO = new THREE.PlaneGeometry(0.56, 0.18);
const FLASH_MAT = new THREE.MeshBasicMaterial({
  color: new THREE.Color(3.6, 2.5, 0.85),
  transparent: true,
  opacity: 0.95,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide
});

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
    this.shotgunUnlocked = false;
    this.cooldown = 0;

    this.ammo = {
      fists: 1,
      pistol: WEAPONS.pistol.magSize,
      smg: WEAPONS.smg.magSize,
      shotgun: WEAPONS.shotgun.magSize,
      fal: WEAPONS.fal.magSize,
      molotov: WEAPONS.molotov.magSize
    };
    this.reserveAmmo = { ...DEFAULT_RESERVE_AMMO };
    this.reloading = false;
    this.reloadingWeaponId = null;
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
    this._tmpV1 = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._tmpV3 = new THREE.Vector3();
    this.aimPoint = new THREE.Vector3();
    this.aimDistance = 40;
    this.aimTargetActor = null;

    this.effects = [];
    this.projectiles = [];
    this.fireZones = [];

    // Fixed zero-allocation pools for tracers (24) & impact sparks (32)
    this._tracerPool = [];
    this._tracerHead = 0;
    for (let i = 0; i < 24; i++) {
      const posArr = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      line.visible = false;
      this.scene.add(line);
      this._tracerPool.push({ line, posArr, life: 0, maxLife: 0.08, active: false });
    }

    this._sparkPool = [];
    this._sparkHead = 0;
    for (let i = 0; i < 32; i++) {
      const mesh = new THREE.Mesh(SPARK_GEO, SPARK_MAT_METAL);
      mesh.visible = false;
      this.scene.add(mesh);
      this._sparkPool.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.35, active: false });
    }

    // 3D Star/Cross HDR Muzzle Flash (replaces plain sphere with crisp directional flash!)
    this.muzzleFlash = new THREE.Group();
    const fCore = new THREE.Mesh(FLASH_GEO, FLASH_MAT);
    const fCross1 = new THREE.Mesh(FLASH_PLANE_GEO, FLASH_MAT);
    const fCross2 = new THREE.Mesh(FLASH_PLANE_GEO, FLASH_MAT);
    fCross2.rotation.x = Math.PI / 2;
    const fCross3 = new THREE.Mesh(FLASH_PLANE_GEO, FLASH_MAT);
    fCross3.rotation.y = Math.PI / 2;
    this.muzzleFlash.add(fCore, fCross1, fCross2, fCross3);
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

  getCurrentReserveAmmo() {
    if (this.current.id === 'fists') return Infinity;
    return this.reserveAmmo[this.current.id] ?? 0;
  }

  getCurrentMagSize() {
    return this.current.magSize;
  }

  getReloadProgress() {
    const w = this.reloadingWeaponId ? WEAPONS[this.reloadingWeaponId] : this.current;
    if (!this.reloading || !w || w.reloadTime <= 0) return 0;
    return Math.max(0, Math.min(1, 1 - this.reloadTimer / w.reloadTime));
  }

  getSaveState() {
    return {
      shotgunUnlocked: this.shotgunUnlocked,
      currentId: this.current.id,
      magAmmo: { ...this.ammo },
      reserveAmmo: {
        pistol: this.reserveAmmo.pistol,
        smg: this.reserveAmmo.smg,
        shotgun: this.reserveAmmo.shotgun,
        fal: this.reserveAmmo.fal,
        molotov: this.reserveAmmo.molotov
      }
    };
  }

  restoreSaveState(data, player = null) {
    if (!data) return;
    if (typeof data.shotgunUnlocked === 'boolean') {
      this.shotgunUnlocked = data.shotgunUnlocked;
    }
    if (data.magAmmo && typeof data.magAmmo === 'object') {
      for (const id of Object.keys(this.ammo)) {
        if (typeof data.magAmmo[id] === 'number' && WEAPONS[id]) {
          this.ammo[id] = Math.max(0, Math.min(WEAPONS[id].magSize, Math.floor(data.magAmmo[id])));
        }
      }
    }
    if (data.reserveAmmo && typeof data.reserveAmmo === 'object') {
      for (const id of Object.keys(this.reserveAmmo)) {
        if (id === 'fists') {
          this.reserveAmmo.fists = Infinity;
        } else if (typeof data.reserveAmmo[id] === 'number' && Number.isFinite(data.reserveAmmo[id])) {
          this.reserveAmmo[id] = Math.max(0, Math.min(MAX_RESERVE_AMMO[id], Math.floor(data.reserveAmmo[id])));
        }
      }
    }
    this.reloading = false;
    this.reloadingWeaponId = null;
    this.reloadTimer = 0;
    if (player) player.reloadAnimTimer = 0;
    if (data.currentId && WEAPONS[data.currentId]) {
      const targetId = data.currentId === 'shotgun' && !this.shotgunUnlocked ? 'pistol' : data.currentId;
      this.current = WEAPONS[targetId];
      if (player) player.setWeaponVisual(targetId);
    }
  }

  addAmmoPack(mult = 1.0) {
    for (const id of Object.keys(this.ammo)) {
      if (id === 'fists' || !WEAPONS[id]) continue;
      this.ammo[id] = WEAPONS[id].magSize;
      const add = Math.round((DEFAULT_RESERVE_AMMO[id] || 0) * 0.65 * mult);
      const maxRes = MAX_RESERVE_AMMO[id] ?? 0;
      this.reserveAmmo[id] = Math.min(maxRes, (this.reserveAmmo[id] || 0) + add);
    }
    this.reloading = false;
    this.reloadingWeaponId = null;
    this.reloadTimer = 0;
  }

  resetAmmo(player = null) {
    this.ammo = {
      fists: 1,
      pistol: WEAPONS.pistol.magSize,
      smg: WEAPONS.smg.magSize,
      shotgun: WEAPONS.shotgun.magSize,
      fal: WEAPONS.fal.magSize,
      molotov: WEAPONS.molotov.magSize
    };
    this.reserveAmmo = { ...DEFAULT_RESERVE_AMMO };
    this.reloading = false;
    this.reloadingWeaponId = null;
    this.reloadTimer = 0;
    this.cooldown = 0;
    if (player) player.reloadAnimTimer = 0;
  }

  refillMagazines() {
    this.ammo.pistol = WEAPONS.pistol.magSize;
    this.ammo.smg = WEAPONS.smg.magSize;
    this.ammo.shotgun = WEAPONS.shotgun.magSize;
    this.ammo.fal = WEAPONS.fal.magSize;
    this.ammo.molotov = WEAPONS.molotov.magSize;
    for (const id of Object.keys(DEFAULT_RESERVE_AMMO)) {
      if (id === 'fists') {
        this.reserveAmmo.fists = Infinity;
      } else {
        this.reserveAmmo[id] = Math.max(this.reserveAmmo[id] || 0, DEFAULT_RESERVE_AMMO[id]);
      }
    }
    this.reloading = false;
    this.reloadingWeaponId = null;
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
    this.reloadingWeaponId = null;
    this.reloadTimer = 0;
    this.cooldown = 0.14;
    if (player) {
      player.reloadAnimTimer = 0;
      player.setWeaponVisual(weaponId);
    }
  }

  unlockShotgun(player) {
    this.shotgunUnlocked = true;
    this.ammo.shotgun = WEAPONS.shotgun.magSize;
    this.ammo.fal = WEAPONS.fal.magSize;
    this.ammo.molotov = WEAPONS.molotov.magSize;
    this.switchWeapon('shotgun', player);
  }

  startReload(player, audio, overrideWeaponId = null) {
    if (this.reloading) return false;
    const id = overrideWeaponId || this.current.id;
    const w = WEAPONS[id];
    if (!w || w.reloadTime <= 0) return false;
    if (this.ammo[id] >= w.magSize) return false;
    if ((this.reserveAmmo[id] ?? 0) <= 0) {
      audio?.playEmptyClick();
      return false;
    }
    this.reloading = true;
    this.reloadingWeaponId = id;
    this.reloadTimer = w.reloadTime;
    if (player) player.reloadAnimTimer = w.reloadTime;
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
      const hitPos = this._tmpV1.set(hitActor.x, hitActor.y + 1.28, hitActor.z);
      this._spawnSparks(hitPos, SPARK_MAT_MELEE, combo.isFinisher ? 8 : 5);
      if (audio) audio.playMeleePunch(combo.isFinisher);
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
    if (this.cooldown > 0 || this.reloading || !vehicle || vehicle.exploded || !player.alive) return false;
    const driveById = this.current.id === 'smg' ? 'smg' : 'pistol';
    if (this.ammo[driveById] <= 0) {
      this.startReload(player, audio, driveById);
      return false;
    }

    this.ammo[driveById]--;
    this.cooldown = driveById === 'smg' ? 0.105 : 0.18;

    this._fireCamPos.copy(camera.position);
    camera.getWorldDirection(this._fireBaseDir);
    this._fireRayDir.copy(this._fireBaseDir);
    this._fireRayDir.x += (Math.random() - 0.5) * 0.036;
    this._fireRayDir.y += (Math.random() - 0.5) * 0.036;
    this._fireRayDir.z += (Math.random() - 0.5) * 0.036;
    this._fireRayDir.normalize();

    const sideOff = vehicle.isMoto ? 0.35 : vehicle.halfW + 0.24;
    const muzzlePos = this._tmpV1.set(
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
    const hitPoint = this._tmpV2;
    if (staticHit) {
      hitPoint.set(staticHit.x, staticHit.y, staticHit.z);
    } else {
      hitPoint.copy(this._fireCamPos).addScaledVector(this._fireRayDir, range);
    }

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
          hitPoint.copy(this._fireCamPos).addScaledVector(this._fireRayDir, h.dist);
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
          hitPoint.copy(this._fireCamPos).addScaledVector(this._fireRayDir, t);
        }
      }
    }

    this._spawnTracer(muzzlePos, hitPoint, COL_TRACER_DRIVEBY);
    if (hitType !== 'none') {
      const isFlesh = hitType === 'npc' || hitType === 'police_officer';
      this._spawnSparks(hitPoint, isFlesh ? SPARK_MAT_BLOOD : SPARK_MAT_METAL, 4);
    }
    if (hitType === 'vehicle' && hitTarget && hitPoint.y < hitTarget.y + 0.82) {
      hitTarget.punctureTireAt?.(hitPoint.x, hitPoint.z);
    }

    if (hitType === 'npc' || hitType === 'police_officer') {
      audio?.playHitmarker?.(isHeadshot);
    }

    if (onHitCallback) {
      const dmg = isHeadshot ? 46 : 24;
      onHitCallback(hitType, hitTarget, hitPoint, dmg, isHeadshot, this._fireRayDir.x, this._fireRayDir.z);
    }
    if (audio) audio.playGunshot(driveById, 0.92);
    if (this.ammo[driveById] <= 0) {
      this.startReload(player, audio, driveById);
    }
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
      if (audio) audio.playEmptyClick();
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
    let anyHumanoidHit = false;
    let anyHumanoidHeadshot = false;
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
      const hitPoint = this._tmpV2;
      if (staticHit) {
        hitPoint.set(staticHit.x, staticHit.y, staticHit.z);
      } else {
        hitPoint.copy(this._fireCamPos).addScaledVector(this._fireRayDir, range);
      }

      for (let i = 0; i < targetActors.length; i++) {
        const actor = targetActors[i];
        if (!actor.alive) continue;
        const h = this._rayHumanoid(this._fireCamPos, this._fireRayDir, actor);
        if (h !== null && h.dist > 0.8 && h.dist < bestDist) {
          bestDist = h.dist;
          hitType = actor.isPoliceOfficer ? 'police_officer' : 'npc';
          hitTarget = actor;
          isHeadshot = h.isHeadshot;
          hitPoint.copy(this._fireCamPos).addScaledVector(this._fireRayDir, h.dist);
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
          hitPoint.copy(this._fireCamPos).addScaledVector(this._fireRayDir, t);
        }
      }

      const tracerCol = wId === 'fal' ? COL_TRACER_FAL : COL_TRACER_DEFAULT;
      this._spawnTracer(muzzlePos, hitPoint, tracerCol);
      if (hitType !== 'none') {
        const isFlesh = hitType === 'npc' || hitType === 'police_officer';
        const sparkMat = isHeadshot
          ? SPARK_MAT_CRIT
          : isFlesh
            ? SPARK_MAT_BLOOD
            : SPARK_MAT_METAL;
        this._spawnSparks(hitPoint, sparkMat, pelletCount > 1 ? 3 : 6);
      }
      if (hitType === 'vehicle' && hitTarget && hitPoint.y < hitTarget.y + 0.82) {
        hitTarget.punctureTireAt?.(hitPoint.x, hitPoint.z);
      }

      if (hitType === 'npc' || hitType === 'police_officer') {
        anyHumanoidHit = true;
        if (isHeadshot) anyHumanoidHeadshot = true;
      }

      const isCloseShotgunHit =
        wId === 'shotgun' &&
        (hitType === 'npc' || hitType === 'police_officer') &&
        hitTarget &&
        bestDist <= 9.5;
      let finalDmg = isHeadshot ? this.current.damage * 2.0 : this.current.damage;
      if (isCloseShotgunHit) {
        finalDmg *= 1.18;
      }
      let dirX = this._fireRayDir.x;
      let dirZ = this._fireRayDir.z;
      let kx = dirX;
      let kz = dirZ;
      if (isCloseShotgunHit) {
        const hLen = Math.hypot(dirX, dirZ) || 1;
        kx = dirX / hLen;
        kz = dirZ / hLen;
        dirX = kx * 1.45;
        dirZ = kz * 1.45;
      }
      if (onHitCallback) {
        const res = onHitCallback(
          hitType,
          hitTarget,
          hitPoint,
          finalDmg,
          isHeadshot,
          dirX,
          dirZ
        );
        if (isCloseShotgunHit) {
          const proximity = Math.max(0, 1 - bestDist / 9.5);
          if (res && res.killed && typeof hitTarget._launchRagdoll === 'function') {
            const blast = 8.4 + proximity * 4.6;
            hitTarget._launchRagdoll(kx * blast, 2.7 + proximity * 1.5, kz * blast, true);
          } else if (hitTarget.alive) {
            hitTarget.hitStaggerTimer = Math.max(hitTarget.hitStaggerTimer || 0, 0.52);
            const shove = 0.08 + proximity * 0.08;
            const nx = hitTarget.x + kx * shove;
            const nz = hitTarget.z + kz * shove;
            if (collisions) {
              const cRes = collisions.resolveCircle(nx, nz, hitTarget.radius || 0.45);
              hitTarget.x = cRes.x;
              hitTarget.z = cRes.z;
            } else {
              hitTarget.x = nx;
              hitTarget.z = nz;
            }
          }
        }
        if (hitType === 'npc' || hitType === 'police_officer' || hitType === 'vehicle') {
          anyActorHit = true;
          if (isHeadshot) anyCrit = true;
          if (res && res.killed) anyKill = true;
        }
      }
    }

    if (anyHumanoidHit) {
      audio?.playHitmarker?.(anyHumanoidHeadshot);
    }

    if (anyActorHit) {
      this.hitmarkerTimer = anyKill || anyCrit ? 0.28 : 0.16;
      this.hitmarkerKill = anyKill;
      this.hitmarkerCrit = anyCrit;
    }

    if (audio) {
      const vol = wId === 'shotgun' ? 1.4 : wId === 'fal' ? 1.25 : 1.0;
      audio.playGunshot(wId, vol);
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

  _detonateMolotov(x, z, actors, vehicles, audio, onHitCallback, player = null) {
    if (audio) audio.playMolotovBreak();
    this._spawnSparks(this._tmpV1.set(x, 0.6, z), SPARK_MAT_FIRE, 14);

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
    this._applyFireDamage(x, z, 4.8, 52, actors, vehicles, onHitCallback, player, 6);
  }

  _applyFireDamage(fx, fz, radius, dmg, actors, vehicles, onHitCallback, player = null, playerDmg = 0) {
    const rSq = radius * radius;
    if (actors) {
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        if (!a.alive) continue;
        const dx = a.x - fx;
        const dz = a.z - fz;
        if (dx * dx + dz * dz < rSq && onHitCallback) {
          const hitType = a.isPoliceOfficer ? 'police_officer' : 'npc';
          const res = onHitCallback(hitType, a, this._tmpV3.set(a.x, 1, a.z), dmg, false);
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
          onHitCallback('vehicle', v, this._tmpV3.set(v.x, 1, v.z), dmg * 0.85, false);
        }
      }
    }
    if (player && playerDmg > 0 && player.alive && !player.inVehicle) {
      const dx = player.x - fx;
      const dz = player.z - fz;
      if (dx * dx + dz * dz < rSq) {
        player.takeDamage(playerDmg);
      }
    }
  }

  _segmentIntersectsVehicleOBB(x1, z1, x2, z2, v) {
    const sinY = Math.sin(v.yaw);
    const cosY = Math.cos(v.yaw);
    const dx1 = x1 - v.x;
    const dz1 = z1 - v.z;
    const lx1 = dx1 * cosY - dz1 * sinY;
    const lz1 = dx1 * sinY + dz1 * cosY;

    const dx2 = x2 - v.x;
    const dz2 = z2 - v.z;
    const lx2 = dx2 * cosY - dz2 * sinY;
    const lz2 = dx2 * sinY + dz2 * cosY;

    const dlx = lx2 - lx1;
    const dlz = lz2 - lz1;
    let tMin = 0;
    let tMax = 1;

    if (Math.abs(dlx) < 1e-6) {
      if (lx1 < -v.halfW || lx1 > v.halfW) return -1;
    } else {
      let tx1 = (-v.halfW - lx1) / dlx;
      let tx2 = (v.halfW - lx1) / dlx;
      if (tx1 > tx2) {
        const tmp = tx1;
        tx1 = tx2;
        tx2 = tmp;
      }
      if (tx1 > tMin) tMin = tx1;
      if (tx2 < tMax) tMax = tx2;
      if (tMin > tMax) return -1;
    }

    if (Math.abs(dlz) < 1e-6) {
      if (lz1 < -v.halfL || lz1 > v.halfL) return -1;
    } else {
      let tz1 = (-v.halfL - lz1) / dlz;
      let tz2 = (v.halfL - lz1) / dlz;
      if (tz1 > tz2) {
        const tmp = tz1;
        tz1 = tz2;
        tz2 = tmp;
      }
      if (tz1 > tMin) tMin = tz1;
      if (tz2 < tMax) tMax = tz2;
      if (tMin > tMax) return -1;
    }

    return tMin;
  }

  fireHostile(shooter, player, audio, onVehicleExplode = null, vehicles = null) {
    const start = this._tmpV1.set(shooter.x, 1.38, shooter.z);
    const dist = Math.hypot(player.x - shooter.x, player.z - shooter.z);
    const shotVol = Math.max(0.14, Math.min(0.62, (1 - dist / 95) * 0.65));

    // Real Vehicle Cover Ballistics: check if a car OBB blocks the line of fire to the on-foot player!
    if (!player.inVehicle && vehicles && vehicles.length > 0) {
      let coverVeh = null;
      let bestT = 2;
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        if (v.isMoto) continue;
        const t = this._segmentIntersectsVehicleOBB(shooter.x, shooter.z, player.x, player.z, v);
        if (t >= 0 && t < bestT) {
          const distToPlayer = Math.hypot(v.x - player.x, v.z - player.z);
          if (player.isCrouching || distToPlayer <= 14) {
            bestT = t;
            coverVeh = v;
          }
        }
      }
      if (coverVeh) {
        const hitX = shooter.x + (player.x - shooter.x) * bestT;
        const hitZ = shooter.z + (player.z - shooter.z) * bestT;
        const hitY = 0.85 + Math.random() * 0.45;
        const coverHit = this._tmpV2.set(hitX, hitY, hitZ);
        this._spawnTracer(start, coverHit, COL_TRACER_HOSTILE);
        if (audio) audio.playGunshot(false, shotVol);
        this._spawnSparks(coverHit, SPARK_MAT_METAL, 5);
        if (!coverVeh.exploded) {
          coverVeh.takeDamage(5, onVehicleExplode ? () => onVehicleExplode(coverVeh) : null);
        }
        return false;
      }
    }

    const end = this._tmpV2.set(
      player.x + (Math.random() - 0.5) * 1.4,
      player.y + (player.isCrouching ? 0.8 : 1.15) + (Math.random() - 0.5) * 0.5,
      player.z + (Math.random() - 0.5) * 1.4
    );
    this._spawnTracer(start, end, COL_TRACER_HOSTILE);
    if (audio) audio.playGunshot(false, shotVol);

    let hitChance = dist < 18 ? 0.56 : 0.36;
    if (player.dodgeTimer > 0) hitChance = 0.0;
    else if (player.isCrouching) hitChance *= 0.65;

    if (Math.random() < hitChance) {
      if (player.inVehicle) {
        const veh = player.inVehicle;
        veh.takeDamage(9, onVehicleExplode ? () => onVehicleExplode(veh) : null);
      } else {
        player.takeDamage(shooter.isPoliceOfficer ? 9 : 11);
      }
      this._spawnSparks(end, SPARK_MAT_BLOOD, 4);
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

  _spawnTracer(start, end, colorVal) {
    const slot = this._tracerPool[this._tracerHead];
    this._tracerHead = (this._tracerHead + 1) % this._tracerPool.length;
    slot.posArr[0] = start.x;
    slot.posArr[1] = start.y;
    slot.posArr[2] = start.z;
    slot.posArr[3] = end.x;
    slot.posArr[4] = end.y;
    slot.posArr[5] = end.z;
    slot.line.geometry.attributes.position.needsUpdate = true;
    slot.line.material.color.set(colorVal);
    slot.line.material.opacity = 0.9;
    slot.line.visible = true;
    slot.life = 0.08;
    slot.maxLife = 0.08;
    slot.active = true;
  }

  _spawnSparks(pos, materialOrColor, count = 6) {
    const mat = materialOrColor && materialOrColor.isMaterial ? materialOrColor : SPARK_MAT_METAL;
    for (let i = 0; i < count; i++) {
      const slot = this._sparkPool[this._sparkHead];
      this._sparkHead = (this._sparkHead + 1) % this._sparkPool.length;
      slot.mesh.material = mat;
      slot.mesh.position.copy(pos);
      slot.mesh.scale.setScalar(1);
      slot.mesh.visible = true;
      slot.vx = (Math.random() - 0.5) * 9;
      slot.vy = 1.5 + Math.random() * 5;
      slot.vz = (Math.random() - 0.5) * 9;
      slot.life = 0.28 + Math.random() * 0.15;
      slot.maxLife = 0.4;
      slot.active = true;
    }
  }

  update(dt, collisions = null, actors = null, vehicles = null, audio = null, player = null) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.crosshairBloom > 0) this.crosshairBloom = Math.max(0, this.crosshairBloom - dt * 2.8);
    if (this.hitmarkerTimer > 0) this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const reloadId = this.reloadingWeaponId || this.current.id;
        this.reloading = false;
        this.reloadingWeaponId = null;
        this.reloadTimer = 0;
        if (WEAPONS[reloadId]) {
          const need = WEAPONS[reloadId].magSize - this.ammo[reloadId];
          const take = Math.min(need, this.reserveAmmo[reloadId] ?? 0);
          this.ammo[reloadId] += take;
          if (Number.isFinite(this.reserveAmmo[reloadId])) {
            this.reserveAmmo[reloadId] -= take;
          }
        }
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
        this._detonateMolotov(p.x, p.z, actors, vehicles, audio, p.onHitCallback, player);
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
      if (player && player.alive && !player.inVehicle) {
        const pdx = player.x - f.x;
        const pdz = player.z - f.z;
        if (pdx * pdx + pdz * pdz < f.radius * f.radius) {
          player.takeDamage(10 * dt);
        }
      }
      f.tickTimer -= dt;
      if (f.tickTimer <= 0) {
        f.tickTimer = 0.42;
        this._applyFireDamage(f.x, f.z, f.radius, 18, actors, vehicles, f.onHitCallback);
      }
    }

    // Update pooled tracers (zero GC!)
    for (let i = 0; i < this._tracerPool.length; i++) {
      const t = this._tracerPool[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        t.line.visible = false;
      } else {
        t.line.material.opacity = (t.life / t.maxLife) * 0.9;
      }
    }

    // Update pooled sparks (zero GC!)
    for (let i = 0; i < this._sparkPool.length; i++) {
      const s = this._sparkPool[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
      } else {
        s.vy -= 18 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.mesh.scale.setScalar(Math.max(0.15, s.life / s.maxLife));
      }
    }

    // Update ejected brass casings
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      if (e.life <= 0) {
        this.scene.remove(e.mesh);
        this.effects.splice(i, 1);
      } else {
        e.vy -= 18 * dt;
        e.mesh.position.x += e.vx * dt;
        e.mesh.position.y += e.vy * dt;
        e.mesh.position.z += e.vz * dt;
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
