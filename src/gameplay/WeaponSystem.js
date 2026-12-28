import * as THREE from 'three';

export const WEAPONS = {
  pistol: {
    id: 'pistol',
    name: 'PISTOLA 9MM',
    damage: 38,
    cooldown: 0.24,
    range: 80,
    spread: 0.016,
    adsSpread: 0.005,
    pellets: 1,
    magSize: 15,
    reloadTime: 1.05,
    auto: false
  },
  smg: {
    id: 'smg',
    name: 'SUBFUSIL FMK-3',
    damage: 22,
    cooldown: 0.095,
    range: 70,
    spread: 0.04,
    adsSpread: 0.016,
    pellets: 1,
    magSize: 32,
    reloadTime: 1.35,
    auto: true
  },
  shotgun: {
    id: 'shotgun',
    name: 'ESCOPETA 12/70',
    damage: 22,
    cooldown: 0.66,
    range: 38,
    spread: 0.088,
    adsSpread: 0.052,
    pellets: 6,
    magSize: 6,
    reloadTime: 1.55,
    auto: false
  }
};

const SPARK_GEO = new THREE.BoxGeometry(0.14, 0.14, 0.14);
const CASING_GEO = new THREE.CylinderGeometry(0.018, 0.018, 0.065, 6);
const CASING_BRASS_MAT = new THREE.MeshStandardMaterial({ color: 0xe8c05a, metalness: 0.85, roughness: 0.25 });
const CASING_SHELL_MAT = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.5 });
const FLASH_GEO = new THREE.SphereGeometry(0.28, 8, 8);
const FLASH_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.5, 0.9) });

/**
 * Upgraded Firearm System (BAIRES: SIN LEY v2.5):
 * - Per-weapon magazines + realistic Reload (key R or auto on empty)
 * - Tightened spread when Aiming Down Sights (ADS / Right-Click) or Crouching
 * - Ejected spinning brass casings / red shotgun shells + glowing tracers + muzzle flash
 * - Dynamic crosshair bloom + Hitmarker feedback (normal hit vs kill!)
 */
export class WeaponSystem {
  constructor(scene) {
    this.scene = scene;
    this.current = WEAPONS.pistol;
    this.shotgunUnlocked = false;
    this.cooldown = 0;

    this.ammo = {
      pistol: WEAPONS.pistol.magSize,
      smg: WEAPONS.smg.magSize,
      shotgun: WEAPONS.shotgun.magSize
    };
    this.reloading = false;
    this.reloadTimer = 0;

    // HUD feedback states
    this.crosshairBloom = 0;
    this.hitmarkerTimer = 0;
    this.hitmarkerKill = false;

    this.effects = [];
    this.muzzleFlash = new THREE.Mesh(FLASH_GEO, FLASH_MAT);
    this.muzzleFlash.visible = false;
    this.muzzleFlashTimer = 0;
    this.scene.add(this.muzzleFlash);
  }

  getCurrentAmmo() {
    return this.ammo[this.current.id];
  }

  getCurrentMagSize() {
    return this.current.magSize;
  }

  refillMagazines() {
    this.ammo.pistol = WEAPONS.pistol.magSize;
    this.ammo.smg = WEAPONS.smg.magSize;
    this.ammo.shotgun = WEAPONS.shotgun.magSize;
    this.reloading = false;
    this.reloadTimer = 0;
    this.cooldown = 0;
    this.crosshairBloom = 0;
    this.hitmarkerTimer = 0;
  }

  switchWeapon(weaponId, player) {
    if (!WEAPONS[weaponId]) return;
    if (weaponId === 'shotgun' && !this.shotgunUnlocked) return;
    if (this.current.id === weaponId) return;
    this.current = WEAPONS[weaponId];
    this.reloading = false;
    this.reloadTimer = 0;
    this.cooldown = 0.16;
    player.setWeaponVisual(weaponId);
  }

  unlockShotgun(player) {
    this.shotgunUnlocked = true;
    this.ammo.shotgun = WEAPONS.shotgun.magSize;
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

  firePlayer(player, camera, collisions, targetActors, vehicles, audio, isAds, isCrouching, onHitCallback) {
    if (this.cooldown > 0 || this.reloading || player.inVehicle || !player.alive || player.knockdownTimer > 0) {
      return false;
    }

    const wId = this.current.id;
    if (this.ammo[wId] <= 0) {
      this.startReload(player, audio);
      return false;
    }

    this.ammo[wId]--;
    this.cooldown = this.current.cooldown;
    player.aimTimer = 0.75;
    player.recoilKick = wId === 'shotgun' ? 1.0 : wId === 'pistol' ? 0.65 : 0.35;
    this.crosshairBloom = Math.min(1.0, this.crosshairBloom + (wId === 'shotgun' ? 0.65 : wId === 'smg' ? 0.22 : 0.32));

    const camPos = camera.position.clone();
    const baseDir = new THREE.Vector3();
    camera.getWorldDirection(baseDir);

    player.yaw = Math.atan2(baseDir.x, baseDir.z);

    const muzzlePos = player.getMuzzleWorldPos();
    const range = this.current.range;
    const pelletCount = this.current.pellets || 1;
    let spread = isAds ? this.current.adsSpread : this.current.spread;
    if (isCrouching) spread *= 0.65;

    this.muzzleFlash.position.copy(muzzlePos);
    this.muzzleFlash.visible = true;
    this.muzzleFlashTimer = 0.06;

    // Eject spinning brass casing / shotgun shell to the right of the gun!
    this._spawnCasing(muzzlePos, player.yaw, wId === 'shotgun');

    let anyActorHit = false;
    let anyKill = false;

    for (let p = 0; p < pelletCount; p++) {
      const camDir = baseDir.clone();
      camDir.x += (Math.random() - 0.5) * spread;
      camDir.y += (Math.random() - 0.5) * spread;
      camDir.z += (Math.random() - 0.5) * spread;
      camDir.normalize();

      const staticHit = collisions.raycastStatic(
        camPos.x, camPos.y, camPos.z,
        camDir.x, camDir.y, camDir.z,
        range
      );
      let bestDist = staticHit ? staticHit.distance : range;
      let hitType = staticHit ? 'world' : 'none';
      let hitTarget = null;
      let hitPoint = staticHit
        ? new THREE.Vector3(staticHit.x, staticHit.y, staticHit.z)
        : camPos.clone().addScaledVector(camDir, range);

      // Generous humanoid torso/head hit capsule for snappy TPS gunplay
      for (let i = 0; i < targetActors.length; i++) {
        const actor = targetActors[i];
        if (!actor.alive) continue;
        const t = this._raySphere(camPos, camDir, actor.x, actor.y + 1.15, actor.z, 1.05);
        if (t !== null && t > 1.0 && t < bestDist) {
          bestDist = t;
          hitType = actor.isPoliceOfficer ? 'police_officer' : 'npc';
          hitTarget = actor;
          hitPoint = camPos.clone().addScaledVector(camDir, t);
        }
      }

      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        if (v.exploded) continue;
        const t = this._raySphere(camPos, camDir, v.x, 1.0, v.z, Math.max(v.halfW, v.halfL) * 0.95);
        if (t !== null && t > 1.5 && t < bestDist) {
          bestDist = t;
          hitType = 'vehicle';
          hitTarget = v;
          hitPoint = camPos.clone().addScaledVector(camDir, t);
        }
      }

      this._spawnTracer(muzzlePos, hitPoint, new THREE.Color(2.6, 2.1, 0.85));
      if (hitType !== 'none') {
        const isFlesh = hitType === 'npc' || hitType === 'police_officer';
        const sparkColor = isFlesh ? new THREE.Color(2.4, 0.25, 0.25) : new THREE.Color(2.8, 1.9, 0.65);
        this._spawnSparks(hitPoint, sparkColor, pelletCount > 1 ? 3 : 6);
      }

      if (onHitCallback) {
        const res = onHitCallback(hitType, hitTarget, hitPoint, this.current.damage);
        if (hitType === 'npc' || hitType === 'police_officer' || hitType === 'vehicle') {
          anyActorHit = true;
          if (res && res.killed) anyKill = true;
        }
      }
    }

    if (anyActorHit) {
      this.hitmarkerTimer = anyKill ? 0.26 : 0.16;
      this.hitmarkerKill = anyKill;
    }

    if (audio) audio.playGunshot(wId === 'smg', wId === 'shotgun' ? 1.35 : 1.0);

    // Auto-reload cleanly when magazine hits 0
    if (this.ammo[wId] <= 0) {
      this.startReload(player, audio);
    }

    return true;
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
    let hitChance = dist < 18 ? 0.58 : 0.38;
    if (player.dodgeTimer > 0) hitChance = 0.0; // Dodge roll grants invulnerability!
    else if (player.isCrouching) hitChance *= 0.65; // Crouching reduces incoming hit chance!

    if (Math.random() < hitChance) {
      if (player.inVehicle) {
        player.inVehicle.takeDamage(9);
      } else {
        player.takeDamage(shooter.isPoliceOfficer ? 9 : 11);
      }
      this._spawnSparks(end, new THREE.Color(2.4, 0.25, 0.25), 4);
    }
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

  update(dt) {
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
              e.vy = Math.abs(e.vy) * 0.35;
              e.vx *= 0.65;
              e.vz *= 0.65;
            }
          }
        }
      }
    }
  }
}
