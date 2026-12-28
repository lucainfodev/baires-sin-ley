import * as THREE from 'three';

export const WEAPONS = {
  pistol: {
    id: 'pistol',
    name: 'PISTOLA 9MM',
    damage: 36,
    cooldown: 0.28,
    range: 75,
    spread: 0.015,
    pellets: 1,
    auto: false
  },
  smg: {
    id: 'smg',
    name: 'SUBFUSIL FMK-3',
    damage: 19,
    cooldown: 0.1,
    range: 65,
    spread: 0.042,
    pellets: 1,
    auto: true
  },
  shotgun: {
    id: 'shotgun',
    name: 'ESCOPETA 12/70',
    damage: 20,
    cooldown: 0.68,
    range: 34,
    spread: 0.095,
    pellets: 5,
    auto: false
  }
};

const SPARK_GEO = new THREE.BoxGeometry(0.14, 0.14, 0.14);
const FLASH_GEO = new THREE.SphereGeometry(0.26, 8, 8);
const FLASH_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.5, 0.9) });

/**
 * Raycast firearm system (9mm Pistol & Argentine FMK-3 Subfusil) with
 * muzzle flash, glowing bullet tracers, and impact spark particles.
 */
export class WeaponSystem {
  constructor(scene) {
    this.scene = scene;
    this.current = WEAPONS.pistol;
    this.shotgunUnlocked = false;
    this.cooldown = 0;

    this.effects = []; // tracers, sparks, flashes
    this.muzzleFlash = new THREE.Mesh(FLASH_GEO, FLASH_MAT);
    this.muzzleFlash.visible = false;
    this.muzzleFlashTimer = 0;
    this.scene.add(this.muzzleFlash);
  }

  switchWeapon(weaponId, player) {
    if (!WEAPONS[weaponId]) return;
    if (weaponId === 'shotgun' && !this.shotgunUnlocked) return;
    this.current = WEAPONS[weaponId];
    player.setWeaponVisual(weaponId);
  }

  unlockShotgun(player) {
    this.shotgunUnlocked = true;
    this.switchWeapon('shotgun', player);
  }

  firePlayer(player, camera, collisions, npcs, vehicles, audio, onHitCallback) {
    if (this.cooldown > 0 || player.inVehicle || !player.alive) return false;
    this.cooldown = this.current.cooldown;
    player.aimTimer = 0.65;

    const camPos = camera.position.clone();
    const baseDir = new THREE.Vector3();
    camera.getWorldDirection(baseDir);

    // Rotate player immediately toward aim direction
    player.yaw = Math.atan2(baseDir.x, baseDir.z);

    const muzzlePos = player.getMuzzleWorldPos();
    const range = this.current.range;
    const pelletCount = this.current.pellets || 1;

    this.muzzleFlash.position.copy(muzzlePos);
    this.muzzleFlash.visible = true;
    this.muzzleFlashTimer = 0.065;

    for (let p = 0; p < pelletCount; p++) {
      const camDir = baseDir.clone();
      camDir.x += (Math.random() - 0.5) * this.current.spread;
      camDir.y += (Math.random() - 0.5) * this.current.spread;
      camDir.z += (Math.random() - 0.5) * this.current.spread;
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

      for (let i = 0; i < npcs.length; i++) {
        const npc = npcs[i];
        if (!npc.alive) continue;
        const t = this._raySphere(camPos, camDir, npc.x, npc.y + 1.15, npc.z, 0.95);
        if (t !== null && t > 1.2 && t < bestDist) {
          bestDist = t;
          hitType = 'npc';
          hitTarget = npc;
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

      this._spawnTracer(muzzlePos, hitPoint, new THREE.Color(2.6, 2.1, 0.8));
      if (hitType !== 'none') {
        const sparkColor = hitType === 'npc' ? new THREE.Color(2.4, 0.25, 0.25) : new THREE.Color(2.8, 1.9, 0.65);
        this._spawnSparks(hitPoint, sparkColor, pelletCount > 1 ? 3 : 7);
      }

      if (onHitCallback) onHitCallback(hitType, hitTarget, hitPoint, this.current.damage);
    }

    if (audio) audio.playGunshot(this.current.id === 'smg', this.current.id === 'shotgun' ? 1.35 : 1.0);
    return true;
  }

  /**
   * Hostile thug fires a tracer shot at the player (Mission 3).
   */
  fireHostile(npc, player, audio) {
    const start = new THREE.Vector3(npc.x, 1.38, npc.z);
    const end = new THREE.Vector3(
      player.x + (Math.random() - 0.5) * 1.4,
      player.y + 1.15 + (Math.random() - 0.5) * 0.6,
      player.z + (Math.random() - 0.5) * 1.4
    );
    this._spawnTracer(start, end, 0xff5a45);
    if (audio) audio.playGunshot(false, 0.55);

    // 55% accuracy so combat feels tense & fair
    const dist = Math.hypot(player.x - npc.x, player.z - npc.z);
    if (Math.random() < (dist < 18 ? 0.62 : 0.42)) {
      if (player.inVehicle) {
        player.inVehicle.takeDamage(10);
      } else {
        player.takeDamage(11);
      }
      this._spawnSparks(end, 0xff4538, 4);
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

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleFlash.visible = false;
      }
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      if (e.life <= 0) {
        this.scene.remove(e.mesh);
        if (e.kind === 'line') e.mesh.geometry.dispose();
        e.mesh.material.dispose();
        this.effects.splice(i, 1);
      } else {
        e.mesh.material.opacity = e.life / e.maxLife;
        if (e.kind === 'spark') {
          e.vy -= 18 * dt;
          e.mesh.position.x += e.vx * dt;
          e.mesh.position.y += e.vy * dt;
          e.mesh.position.z += e.vz * dt;
        }
      }
    }
  }
}
