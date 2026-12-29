import * as THREE from 'three';
import { getGroundHeight } from '../world/CityBuilder.js';

// Shared low-poly reusable geometries & materials (60 FPS, zero per-frame allocations!)
const CASH_GEO = new THREE.BoxGeometry(0.42, 0.14, 0.24);
const AMMO_GEO = new THREE.BoxGeometry(0.36, 0.24, 0.28);
const MEDKIT_GEO = new THREE.BoxGeometry(0.38, 0.24, 0.3);
const PICKUP_RING_GEO = new THREE.RingGeometry(0.34, 0.48, 16);
PICKUP_RING_GEO.rotateX(-Math.PI / 2);

const CASH_MAT = new THREE.MeshStandardMaterial({ color: 0x2ecc71, emissive: 0x0f5c2e, emissiveIntensity: 0.7, roughness: 0.45 });
const AMMO_MAT = new THREE.MeshStandardMaterial({ color: 0xd99626, emissive: 0x5c3a0a, emissiveIntensity: 0.65, roughness: 0.4 });
const MEDKIT_MAT = new THREE.MeshStandardMaterial({ color: 0xe8eef4, emissive: 0x6b1414, emissiveIntensity: 0.5, roughness: 0.42 });
const MED_CROSS_MAT = new THREE.MeshBasicMaterial({ color: 0xeb2828 });
const RING_CASH_MAT = new THREE.MeshBasicMaterial({ color: 0x35e07e, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
const RING_AMMO_MAT = new THREE.MeshBasicMaterial({ color: 0xf0aa34, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
const RING_MED_MAT = new THREE.MeshBasicMaterial({ color: 0xff4646, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });

const SKID_GEO = new THREE.PlaneGeometry(0.34, 0.95);
SKID_GEO.rotateX(-Math.PI / 2);
const SKID_MAT = new THREE.MeshBasicMaterial({
  color: 0x0d0e11,
  transparent: true,
  opacity: 0.48,
  depthWrite: false
});

const PIGEON_BODY_GEO = new THREE.SphereGeometry(0.11, 8, 6);
PIGEON_BODY_GEO.scale(0.85, 0.8, 1.35);
const PIGEON_HEAD_GEO = new THREE.SphereGeometry(0.062, 7, 6);
const PIGEON_WING_GEO = new THREE.BoxGeometry(0.24, 0.02, 0.14);
const PIGEON_GREY_MAT = new THREE.MeshStandardMaterial({ color: 0x7b8390, roughness: 0.8 });
const PIGEON_DARK_MAT = new THREE.MeshStandardMaterial({ color: 0x434a54, roughness: 0.85 });

const GRILL_SMOKE_GEO = new THREE.DodecahedronGeometry(0.24, 0);

function makePasacalleTexture(text, subText, accentHex = '#f2c14e') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e8eaee';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#151b26';
  ctx.fillRect(6, 6, 500, 84);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 76);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 256, 46);
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText(subText, 256, 72);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, side: THREE.DoubleSide });
}

function makeAwningTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#c42329' : '#ebeef2';
    ctx.fillRect(i * 16, 0, 16, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 });
}

/**
 * Living Buenos Aires Street Details & Interactive Mechanics (v4.2):
 * 1. Spinning 3D Loot Pickups dropped by downed enemies/officers (ARS cash, ammo, medkits)
 * 2. Persistent Matte Rubber Tire Skidmarks when drifting or handbrake-sliding
 * 3. Iconic Street Choripán / Parrilla Stands (glowing embers + smoke + press E to eat & heal!)
 * 4. Animated Plaza Pigeon Flocks (Obelisco, Parque, San Telmo) that burst into flight when startled!
 * 5. Overhead Porteño Street Pasacalles (banners) strung across neighborhood blocks
 */
export class StreetLifeSystem {
  constructor(scene) {
    this.scene = scene;
    this.time = 0;

    // 1. Loot Pickups
    this.pickups = [];

    // 2. Ring-buffered Tire Skidmarks (max 96 decals, zero allocation in loop!)
    this.skidPool = [];
    this.skidHead = 0;
    this.skidCooldown = 0;
    this._initSkidPool();

    // 3. Interactive Street Choripán Stands + Fixed Reusable Smoke Pool (zero allocation in loop!)
    this.choriStands = [];
    this.grillSmokePool = [];
    this.grillSmokeHead = 0;
    this._initGrillSmokePool();
    this._buildChoripanStands();

    // 4. Animated Plaza Pigeons
    this.pigeons = [];
    this._buildPigeons();

    // 5. Buenos Aires Overhead Pasacalles
    this._buildPasacalles();
  }

  _initSkidPool() {
    for (let i = 0; i < 96; i++) {
      const m = new THREE.Mesh(SKID_GEO, SKID_MAT);
      m.visible = false;
      this.scene.add(m);
      this.skidPool.push(m);
    }
  }

  _initGrillSmokePool() {
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xcbd3dc,
        transparent: true,
        opacity: 0.32,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(GRILL_SMOKE_GEO, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.grillSmokePool.push({ mesh, life: 0, maxLife: 1.5, active: false });
    }
  }

  _buildChoripanStands() {
    const awningMat = makeAwningTexture();
    const cartMat = new THREE.MeshStandardMaterial({ color: 0x262b34, roughness: 0.65, metalness: 0.35 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c4, roughness: 0.35, metalness: 0.78 });
    const emberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.95, 0.2) });
    const signMat = makePasacalleTexture('CHORIPÁN AL PASO', 'CON CHIMICHURRI · $250', '#ff9d3b');
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.7 });

    const spots = [
      { x: 20.5, z: 20.5, yaw: -Math.PI * 0.75, label: 'Puesto del Obelisco' },
      { x: 92.5, z: -20.5, yaw: Math.PI, label: 'Parrilla del Parque' },
      { x: 166.0, z: 139.5, yaw: 0, label: 'Carrito de la Dársena' },
      { x: -139.5, z: 122.0, yaw: -Math.PI * 0.5, label: 'Chori de San Telmo' }
    ];

    for (const s of spots) {
      const g = new THREE.Group();
      const baseGroundY = getGroundHeight(s.x, s.z);
      g.position.set(s.x, baseGroundY, s.z);
      g.rotation.y = s.yaw;

      // Cart body + stainless steel grill counter
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.02, 1.15), cartMat);
      base.position.y = 0.51;
      base.castShadow = true;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.24), steelMat);
      counter.position.y = 1.05;
      const grillBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.72), poleMat);
      grillBox.position.set(-0.45, 1.14, 0);
      const embers = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.58), emberMat);
      embers.rotation.x = -Math.PI / 2;
      embers.position.set(-0.45, 1.23, 0);

      // Four corner poles + striped porteño awning + sign board
      for (const px of [-1.18, 1.18]) {
        for (const pz of [-0.52, 0.52]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.35, 6), poleMat);
          pole.position.set(px, 1.22, pz);
          g.add(pole);
        }
      }
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.1, 1.65), awningMat);
      awning.position.set(0, 2.42, 0.05);
      awning.rotation.x = 0.14;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.44), signMat);
      sign.position.set(0, 2.16, 0.62);

      // Warm charcoal/bulb glow
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 6),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.1, 1.0) })
      );
      bulb.position.set(0.35, 2.22, 0.15);

      g.add(base, counter, grillBox, embers, awning, sign, bulb);
      this.scene.add(g);

      this.choriStands.push({
        mesh: g,
        awning,
        sign,
        embers,
        origX: s.x,
        origY: baseGroundY,
        origZ: s.z,
        origYaw: s.yaw,
        x: s.x,
        y: baseGroundY,
        z: s.z,
        label: s.label,
        broken: false,
        respawnTimer: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinZ: 0,
        settled: false,
        cooldown: 0,
        smokeTimer: Math.random() * 0.4
      });
    }
  }

  _buildPigeons() {
    const flockCenters = [
      { x: -16, z: 16 },
      { x: 18, z: -18 },
      { x: 94, z: -48 }
    ];

    for (const fc of flockCenters) {
      for (let i = 0; i < 6; i++) {
        const pg = new THREE.Group();
        const body = new THREE.Mesh(PIGEON_BODY_GEO, i % 2 === 0 ? PIGEON_GREY_MAT : PIGEON_DARK_MAT);
        const head = new THREE.Mesh(PIGEON_HEAD_GEO, PIGEON_DARK_MAT);
        head.position.set(0, 0.08, 0.11);
        const lWing = new THREE.Mesh(PIGEON_WING_GEO, PIGEON_GREY_MAT);
        lWing.position.set(-0.14, 0.03, 0);
        const rWing = new THREE.Mesh(PIGEON_WING_GEO, PIGEON_GREY_MAT);
        rWing.position.set(0.14, 0.03, 0);
        pg.add(body, head, lWing, rWing);

        const homeX = fc.x + (Math.random() - 0.5) * 9;
        const homeZ = fc.z + (Math.random() - 0.5) * 9;
        pg.position.set(homeX, 0.36, homeZ);
        this.scene.add(pg);

        this.pigeons.push({
          mesh: pg,
          lWing,
          rWing,
          homeX,
          homeZ,
          x: homeX,
          y: 0.36,
          z: homeZ,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: Math.random() * Math.PI * 2,
          state: 'ground', // 'ground' | 'flying'
          flightTimer: 0,
          phase: Math.random() * 6
        });
      }
    }
  }

  _buildPasacalles() {
    const banners = [
      { x: -160, z: 118, yaw: 0, text: 'TALLER EL RUSO · 24HS', sub: 'CHAPA, PINTURA Y NITRO', col: '#ffae3b' },
      { x: -72, z: -10, yaw: Math.PI / 2, text: 'BAIRES ROCK 2001', sub: 'ESTE SÁBADO EN SAN TELMO', col: '#58b8ff' },
      { x: 64, z: 118, yaw: 0, text: 'NOCHE SIN LEY · PUERTO SUR', sub: 'PARRILLA Y MILONGA HASTA EL ALBA', col: '#ff5d5d' },
      { x: 188, z: -80, yaw: Math.PI / 2, text: 'BARRIO BELGRANO', sub: 'CUIDE LAS VEREDAS · VECINOS UNIDOS', col: '#6ce08c' }
    ];

    const ropeMat = new THREE.MeshBasicMaterial({ color: 0x1b2028 });
    for (const b of banners) {
      const g = new THREE.Group();
      g.position.set(b.x, 7.6, b.z);
      g.rotation.y = b.yaw;

      const mat = makePasacalleTexture(b.text, b.sub, b.col);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.85), mat);
      const ropeTop = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.05, 0.05), ropeMat);
      ropeTop.position.y = 0.94;
      const ropeBot = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.05, 0.05), ropeMat);
      ropeBot.position.y = -0.94;
      g.add(cloth, ropeTop, ropeBot);
      this.scene.add(g);
    }
  }

  /**
   * Drops a spinning 3D collectible pickup on the asphalt (cash ARS, ammo, or medkit)!
   */
  spawnDrop(x, z, kind = 'cash', amount = 850) {
    if (this.pickups.length > 26) {
      const old = this.pickups.shift();
      if (old) this.scene.remove(old.group);
    }
    const group = new THREE.Group();
    group.position.set(x, 0.42, z);

    let mesh;
    let ringMat;
    if (kind === 'ammo') {
      mesh = new THREE.Mesh(AMMO_GEO, AMMO_MAT);
      ringMat = RING_AMMO_MAT;
    } else if (kind === 'medkit') {
      mesh = new THREE.Group();
      const box = new THREE.Mesh(MEDKIT_GEO, MEDKIT_MAT);
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.06), MED_CROSS_MAT);
      c1.position.y = 0.13;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.18), MED_CROSS_MAT);
      c2.position.y = 0.13;
      mesh.add(box, c1, c2);
      ringMat = RING_MED_MAT;
    } else {
      mesh = new THREE.Mesh(CASH_GEO, CASH_MAT);
      ringMat = RING_CASH_MAT;
    }

    const ring = new THREE.Mesh(PICKUP_RING_GEO, ringMat);
    ring.position.y = -0.34;
    group.add(mesh, ring);
    this.scene.add(group);

    this.pickups.push({
      group,
      mesh,
      x,
      z,
      kind,
      amount,
      life: 48.0,
      phase: Math.random() * 6
    });
  }

  /**
   * Lays realistic matte dark rubber tire tracks behind drifting/braking vehicles!
   */
  recordTireSkid(vehicle) {
    if (!vehicle || vehicle.exploded) return;
    const fwdX = Math.sin(vehicle.yaw);
    const fwdZ = Math.cos(vehicle.yaw);
    const rgtX = Math.cos(vehicle.yaw);
    const rgtZ = -Math.sin(vehicle.yaw);
    const rearOff = -vehicle.halfL * 0.62;
    const wheelOffsets = vehicle.isMoto ? [0] : [-vehicle.halfW * 0.72, vehicle.halfW * 0.72];

    for (let i = 0; i < wheelOffsets.length; i++) {
      const m = this.skidPool[this.skidHead];
      this.skidHead = (this.skidHead + 1) % this.skidPool.length;
      const ox = wheelOffsets[i];
      const sx = vehicle.x + fwdX * rearOff + rgtX * ox;
      const sz = vehicle.z + fwdZ * rearOff + rgtZ * ox;
      m.position.set(sx, getGroundHeight(sx, sz) + 0.012, sz);
      m.rotation.y = vehicle.yaw;
      m.visible = true;
    }
  }

  /**
   * Startles nearby pigeon flocks into flapping flight (called on gunshots, horns, or sprints)!
   */
  startlePigeons(srcX, srcZ, radius = 16) {
    const rSq = radius * radius;
    for (let i = 0; i < this.pigeons.length; i++) {
      const p = this.pigeons[i];
      if (p.state !== 'ground') continue;
      const dx = p.x - srcX;
      const dz = p.z - srcZ;
      if (dx * dx + dz * dz < rSq) {
        const d = Math.hypot(dx, dz) || 1;
        p.state = 'flying';
        p.flightTimer = 3.2 + Math.random() * 2.4;
        p.vx = (dx / d) * (5.5 + Math.random() * 3.5) + (Math.random() - 0.5) * 3;
        p.vz = (dz / d) * (5.5 + Math.random() * 3.5) + (Math.random() - 0.5) * 3;
        p.vy = 4.2 + Math.random() * 2.4;
      }
    }
  }

  /**
   * Returns nearby interactive Choripán stand prompt if player is on foot close to one.
   */
  getNearbyChoripanStand(player) {
    if (!player || player.inVehicle || !player.alive) return null;
    for (let i = 0; i < this.choriStands.length; i++) {
      const s = this.choriStands[i];
      if (s.broken) continue;
      if (Math.hypot(player.x - s.x, player.z - s.z) < 3.6) return s;
    }
    return null;
  }

  tryBuyChoripan(player, hud, audio) {
    const stand = this.getNearbyChoripanStand(player);
    if (!stand) return false;
    if (player.health >= player.maxHealth) {
      if (audio) audio.playBeep(360, 0.08);
      if (hud) hud.showSubtitle('PARRILLERO:', 'Ya estás al 100% de salud, maestro.');
      return true;
    }
    const price = 250;
    if (player.money < price) {
      if (audio) audio.playBeep(240, 0.14);
      if (hud) hud.showSubtitle('PARRILLERO:', 'El choripán sale $250 ARS, capo. Te falta plata.');
      return true;
    }
    player.money -= price;
    player.health = Math.min(player.maxHealth, player.health + 40);
    if (audio) audio.playPickup();
    if (hud) hud.showSubtitle('PARRILLERO:', '¡Marcha un chori completo con chimichurri! (+40 Salud · -$250 ARS)');
    return true;
  }

  update(dt, player, weapons, hud, audio, vehicles = null, onStandSmash = null) {
    this.time += dt;

    // 1. Update & collect 3D Loot Pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) {
        this.scene.remove(pk.group);
        this.pickups.splice(i, 1);
        continue;
      }
      pk.mesh.rotation.y += dt * 2.6;
      pk.mesh.position.y = Math.sin(this.time * 4.2 + pk.phase) * 0.12;

      if (player && player.alive && !player.inVehicle) {
        const dx = player.x - pk.x;
        const dz = player.z - pk.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < 6.25) {
          // Gentle magnetic pull toward player
          pk.x += dx * Math.min(1, dt * 7);
          pk.z += dz * Math.min(1, dt * 7);
          pk.group.position.set(pk.x, 0.42, pk.z);
        }
        if (dSq < 1.25) {
          if (pk.kind === 'cash') {
            player.money += pk.amount;
            if (hud) hud.showSubtitle('BOTÍN:', `Agarraste +$${pk.amount.toLocaleString('es-AR')} ARS.`);
          } else if (pk.kind === 'ammo') {
            if (weapons) weapons.refillMagazines();
            if (hud) hud.showSubtitle('MUNICIÓN:', 'Cargadores recargados al máximo.');
          } else if (pk.kind === 'medkit') {
            player.health = Math.min(player.maxHealth, player.health + 35);
            if (hud) hud.showSubtitle('BOTIQUÍN:', 'Curaste +35 de salud.');
          }
          if (audio) audio.playPickup();
          this.scene.remove(pk.group);
          this.pickups.splice(i, 1);
        }
      }
    }

    // 2. Tire skidmarks behind drifting/braking player vehicle
    this.skidCooldown = Math.max(0, this.skidCooldown - dt);
    const pv = player?.inVehicle;
    if (pv && !pv.exploded && this.skidCooldown <= 0) {
      const spd = Math.abs(pv.speed || 0);
      if ((pv.isDrifting && spd > 5.5) || (pv.isBraking && spd > 13.0)) {
        this.recordTireSkid(pv);
        this.skidCooldown = 0.045;
      }
    }

    // 3. Choripán stands: vehicle smash physics + grill ember smoke (pooled, zero GC!)
    for (let i = 0; i < this.choriStands.length; i++) {
      const s = this.choriStands[i];

      if (!s.broken && vehicles) {
        // Check vehicle collision against intact Choripán cart!
        for (let vi = 0; vi < vehicles.length; vi++) {
          const v = vehicles[vi];
          if (v.exploded) continue;
          const dx = s.x - v.x;
          const dz = s.z - v.z;
          const hitR = v.halfW + 1.35;
          if (dx * dx + dz * dz < hitR * hitR) {
            const spd = Math.hypot(v.vx, v.vz);
            if (spd > 2.2) {
              s.broken = true;
              s.respawnTimer = 90;
              s.settled = false;
              const d = Math.hypot(dx, dz) || 1;
              const launch = Math.min(18, 5.5 + spd * 0.72);
              s.vx = (v.vx / (spd || 1)) * launch * 0.7 + (dx / d) * launch * 0.45;
              s.vz = (v.vz / (spd || 1)) * launch * 0.7 + (dz / d) * launch * 0.45;
              s.vy = Math.min(7.5, 3.4 + spd * 0.22);
              s.spinX = (Math.random() > 0.5 ? 1 : -1) * (4.5 + spd * 0.25);
              s.spinZ = (Math.random() > 0.5 ? 1 : -1) * (4.0 + spd * 0.22);
              // Detach/crumple awning & embers on impact!
              s.awning.position.set(0.35, 1.55, 0.4);
              s.awning.rotation.set(0.65, 0.2, 0.45);
              s.sign.visible = false;
              s.embers.visible = false;
              // Tactile vehicle impact slowdown + suspension jolt
              v.vx *= 0.86;
              v.vz *= 0.86;
              if (v.applyCrashJolt) v.applyCrashJolt(-Math.sin(v.yaw), -Math.cos(v.yaw), Math.min(10, 4 + spd * 0.35));
              if (onStandSmash) onStandSmash(s, v, spd);
              break;
            }
          }
        }
      }

      if (s.broken) {
        s.respawnTimer -= dt;
        if (
          s.respawnTimer <= 0 &&
          Math.hypot(player.x - s.origX, player.z - s.origZ) > 55 &&
          Math.hypot(player.x - s.x, player.z - s.z) > 55
        ) {
          s.broken = false;
          s.settled = false;
          s.respawnTimer = 0;
          s.x = s.origX;
          s.y = s.origY;
          s.z = s.origZ;
          s.vx = 0;
          s.vy = 0;
          s.vz = 0;
          s.spinX = 0;
          s.spinZ = 0;
          s.mesh.position.set(s.origX, s.origY, s.origZ);
          s.mesh.rotation.set(0, s.origYaw, 0);
          s.awning.position.set(0, 2.42, 0.05);
          s.awning.rotation.set(0.14, 0, 0);
          s.sign.visible = true;
          s.embers.visible = true;
          continue;
        }
        if (!s.settled) {
          s.vy -= 19.5 * dt;
          s.x += s.vx * dt;
          s.z += s.vz * dt;
          s.y += s.vy * dt;
          s.mesh.rotation.x += s.spinX * dt;
          s.mesh.rotation.z += s.spinZ * dt;

          const floorY = getGroundHeight(s.x, s.z) + 0.32;
          if (s.y <= floorY) {
            s.y = floorY;
            if (Math.abs(s.vy) > 1.8) {
              s.vy = -s.vy * 0.34;
              s.vx *= 0.62;
              s.vz *= 0.62;
              s.spinX *= 0.5;
              s.spinZ *= 0.5;
            } else {
              s.vy = 0;
              s.vx *= Math.exp(-8 * dt);
              s.vz *= Math.exp(-8 * dt);
              s.spinX *= Math.exp(-8 * dt);
              s.spinZ *= Math.exp(-8 * dt);
              if (Math.hypot(s.vx, s.vz) < 0.15) s.settled = true;
            }
          }
          s.mesh.position.set(s.x, s.y, s.z);
        }
        continue;
      }

      if (Math.hypot(player.x - s.x, player.z - s.z) > 65) continue;
      s.smokeTimer -= dt;
      if (s.smokeTimer <= 0) {
        s.smokeTimer = 0.35 + Math.random() * 0.25;
        const slot = this.grillSmokePool[this.grillSmokeHead];
        this.grillSmokeHead = (this.grillSmokeHead + 1) % this.grillSmokePool.length;
        slot.mesh.position.set(s.x + (Math.random() - 0.5) * 0.5, s.y + 1.38, s.z + (Math.random() - 0.5) * 0.5);
        slot.mesh.scale.setScalar(1);
        slot.mesh.material.opacity = 0.32;
        slot.mesh.visible = true;
        slot.life = 1.5;
        slot.maxLife = 1.5;
        slot.active = true;
      }
    }
    for (let i = 0; i < this.grillSmokePool.length; i++) {
      const g = this.grillSmokePool[i];
      if (!g.active) continue;
      g.life -= dt;
      if (g.life <= 0) {
        g.active = false;
        g.mesh.visible = false;
      } else {
        g.mesh.position.y += dt * 1.15;
        g.mesh.scale.addScalar(dt * 0.55);
        g.mesh.material.opacity = (g.life / g.maxLife) * 0.32;
      }
    }

    // 4. Animated Plaza Pigeons (peck on ground, burst into flapping flight when player approaches!)
    const px = player.x;
    const pz = player.z;
    for (let i = 0; i < this.pigeons.length; i++) {
      const p = this.pigeons[i];
      const dSq = (p.x - px) * (p.x - px) + (p.z - pz) * (p.z - pz);
      p.mesh.visible = dSq < 110 * 110;
      if (!p.mesh.visible) continue;

      if (p.state === 'ground') {
        if (dSq < 64) {
          this.startlePigeons(px, pz, 11);
          continue;
        }
        // Subtle pecking bob & casual waddle
        const peck = Math.max(0, Math.sin(this.time * 4.5 + p.phase) - 0.55);
        p.mesh.rotation.x = peck * 0.75;
        p.lWing.rotation.z = 0.18;
        p.rWing.rotation.z = -0.18;
      } else {
        p.flightTimer -= dt;
        const flap = Math.sin(this.time * 26 + p.phase) * 0.85;
        p.lWing.rotation.z = flap;
        p.rWing.rotation.z = -flap;

        if (p.flightTimer > 1.2) {
          p.vy = Math.max(0.2, p.vy - 2.2 * dt);
        } else {
          // Glide back down gently toward plaza home
          const hdx = p.homeX - p.x;
          const hdz = p.homeZ - p.z;
          p.vx += (hdx * 0.65 - p.vx) * Math.min(1, dt * 2.2);
          p.vz += (hdz * 0.65 - p.vz) * Math.min(1, dt * 2.2);
          p.vy = (0.36 - p.y) * 1.6;
        }
        p.x += p.vx * dt;
        p.y = Math.max(0.36, p.y + p.vy * dt);
        p.z += p.vz * dt;
        p.yaw = Math.atan2(p.vx, p.vz);
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.set(-0.18, p.yaw, 0);

        if (p.flightTimer <= 0 && p.y <= 0.42) {
          p.y = 0.36;
          p.state = 'ground';
          p.mesh.position.y = 0.36;
          p.mesh.rotation.x = 0;
        }
      }
    }
  }

  reset() {
    for (const pk of this.pickups) this.scene.remove(pk.group);
    this.pickups = [];
    for (const s of this.choriStands) {
      s.broken = false;
      s.respawnTimer = 0;
      s.settled = false;
      s.x = s.origX;
      s.y = s.origY;
      s.z = s.origZ;
      s.vx = 0;
      s.vy = 0;
      s.vz = 0;
      s.spinX = 0;
      s.spinZ = 0;
      s.mesh.position.set(s.origX, s.origY, s.origZ);
      s.mesh.rotation.set(0, s.origYaw, 0);
      s.awning.position.set(0, 2.42, 0.05);
      s.awning.rotation.set(0.14, 0, 0);
      s.sign.visible = true;
      s.embers.visible = true;
    }
    for (const m of this.skidPool) m.visible = false;
    for (const g of this.grillSmokePool) {
      g.active = false;
      g.life = 0;
      g.mesh.visible = false;
    }
  }
}
