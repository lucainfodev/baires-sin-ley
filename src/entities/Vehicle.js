import * as THREE from 'three';
import { NITRO_CONFIG } from '../config/constants.js';

/**
 * 6 iconic procedural Argentine vehicles for BAIRES: SIN LEY v2.0:
 * Sedán Clásico (Falcon/504), Taxi Porteño, Deportivo Tuned, Patrullero Federal,
 * Camioneta F100, and the brand-new Colectivo Porteño (Línea 60)!
 * Supports Nitro boost (Shift), Chapa & Pintura respray, and Motor/Armor tuning.
 */
export const VEHICLE_SPECS = {
  sedan: {
    name: 'Sedán Clásico (Falcon / 504)',
    width: 1.98,
    length: 4.6,
    height: 1.46,
    maxSpeed: 31,
    accel: 19,
    brake: 30,
    turnRate: 2.35,
    driftGrip: 2.6,
    grip: 7.5,
    mass: 1.25,
    maxHp: 150,
    plate: 'FAL 504',
    colors: [0x263f57, 0x344a38, 0x632428, 0x5c646e, 0x4d4332]
  },
  taxi: {
    name: 'Taxi Porteño',
    width: 1.92,
    length: 4.38,
    height: 1.45,
    maxSpeed: 35,
    accel: 24,
    brake: 34,
    turnRate: 2.75,
    driftGrip: 2.4,
    grip: 8.4,
    mass: 1.05,
    maxHp: 120,
    plate: 'TAX 201',
    colors: [0x111318]
  },
  sport: {
    name: 'Deportivo Tuned',
    width: 2.08,
    length: 4.5,
    height: 1.22,
    maxSpeed: 44,
    accel: 30,
    brake: 38,
    turnRate: 2.95,
    driftGrip: 1.85,
    grip: 8.8,
    mass: 1.0,
    maxHp: 115,
    plate: 'GTI 999',
    colors: [0xc41e2a, 0x1a54bd, 0xd97d16]
  },
  police: {
    name: 'Patrullero Federal',
    width: 2.0,
    length: 4.65,
    height: 1.5,
    maxSpeed: 37,
    accel: 25,
    brake: 35,
    turnRate: 2.65,
    driftGrip: 2.3,
    grip: 8.2,
    mass: 1.4,
    maxHp: 145,
    plate: 'PFA 911',
    colors: [0xe3e8f0]
  },
  pickup: {
    name: 'Camioneta F100 / Utilitario',
    width: 2.18,
    length: 5.1,
    height: 1.8,
    maxSpeed: 28,
    accel: 17,
    brake: 26,
    turnRate: 2.05,
    driftGrip: 2.8,
    grip: 6.8,
    mass: 2.1,
    maxHp: 210,
    plate: 'F10 404',
    colors: [0x753822, 0x35495c, 0x5c5b4f, 0x263f2e]
  },
  colectivo: {
    name: 'Colectivo Porteño (Línea 60)',
    width: 2.42,
    length: 8.9,
    height: 2.95,
    maxSpeed: 26,
    accel: 14,
    brake: 24,
    turnRate: 1.65,
    driftGrip: 3.4,
    grip: 7.8,
    mass: 3.5,
    maxHp: 300,
    plate: 'COL 060',
    colors: [0xe5e6e1]
  }
};

const RESPRAY_PALETTE = [0x1c4b82, 0x992229, 0x215c3c, 0xc97b18, 0x454d59, 0x542c6b, 0x1b666b];

// Shared geometries & materials
const WHEEL_GEO = new THREE.CylinderGeometry(0.37, 0.37, 0.3, 12);
WHEEL_GEO.rotateZ(Math.PI / 2);
const BUS_WHEEL_GEO = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 12);
BUS_WHEEL_GEO.rotateZ(Math.PI / 2);

const WHEEL_MAT = new THREE.MeshStandardMaterial({ color: 0x131518, roughness: 0.92 });
const RIM_MAT = new THREE.MeshStandardMaterial({ color: 0xb0b8c4, metalness: 0.85, roughness: 0.25 });
const CHROME_MAT = new THREE.MeshStandardMaterial({ color: 0xcfd6e0, metalness: 0.9, roughness: 0.18 });
const DARK_TRIM_MAT = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.65, metalness: 0.25 });
const GLASS_MAT = new THREE.MeshStandardMaterial({
  color: 0x102030,
  metalness: 0.55,
  roughness: 0.14,
  envMapIntensity: 1.2
});

const HEADLIGHT_HDR_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.65, 1.28) });
const TAILLIGHT_HDR_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.55, 0.2, 0.16) });
const BRAKELIGHT_HDR_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 0.28, 0.22) });
const NITRO_FLAME_GEO = new THREE.ConeGeometry(0.18, 1.35, 8);
NITRO_FLAME_GEO.rotateX(-Math.PI / 2);
const NITRO_FLAME_MAT = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0.45, 1.6, 3.2),
  transparent: true,
  opacity: 0.88
});

const BEAM_CONE_GEO = new THREE.ConeGeometry(1.45, 7.6, 10, 1, true);
BEAM_CONE_GEO.rotateX(-Math.PI / 2);
BEAM_CONE_GEO.translate(0, 0, 3.8);
const BEAM_CONE_MAT = new THREE.MeshBasicMaterial({
  color: 0xffe8b5,
  transparent: true,
  opacity: 0.075,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide
});
const SMOKE_GEO = new THREE.DodecahedronGeometry(0.46, 0);

let sharedShadowMat = null;
function getVehicleShadowMat() {
  if (sharedShadowMat) return sharedShadowMat;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
  g.addColorStop(0, 'rgba(0,0,0,0.78)');
  g.addColorStop(0.65, 'rgba(0,0,0,0.38)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  sharedShadowMat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(c),
    transparent: true,
    depthWrite: false
  });
  return sharedShadowMat;
}

const plateMatCache = new Map();
function makePlateMaterial(code) {
  if (plateMatCache.has(code)) return plateMatCache.get(code);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e1014';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#dce2ea';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 56);
  ctx.fillStyle = '#7ec0ff';
  ctx.font = 'bold 11px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('ARGENTINA', 64, 17);
  ctx.fillStyle = '#f5f7fa';
  ctx.font = 'bold 25px monospace';
  ctx.fillText(code, 64, 47);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  plateMatCache.set(code, mat);
  return mat;
}

let busMarqueeMat = null;
function getBusMarqueeMat() {
  if (busMarqueeMat) return busMarqueeMat;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#12151a';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#ffe055';
  ctx.font = '900 32px Arial';
  ctx.fillText('60', 14, 44);
  ctx.fillStyle = '#f2f6fa';
  ctx.font = 'bold 20px Arial';
  ctx.fillText('CONSTITUCIÓN', 72, 40);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  busMarqueeMat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.25, 1.25, 1.25) });
  return busMarqueeMat;
}

export class Vehicle {
  constructor(scene, type = 'sedan', x = 0, z = 0, yaw = 0, colorOverride = null) {
    this.scene = scene;
    this.type = type;
    const baseSpec = VEHICLE_SPECS[type] || VEHICLE_SPECS.sedan;
    // Clone spec per instance so garage tuning upgrades only this vehicle
    this.spec = { ...baseSpec };

    this.x = x;
    this.z = z;
    this.y = 0.04;
    this.yaw = yaw;
    this.vx = 0;
    this.vz = 0;
    this.speed = 0;

    this.halfW = this.spec.width * 0.5;
    this.halfL = this.spec.length * 0.5;

    this.hp = this.spec.maxHp;
    this.maxHp = this.spec.maxHp;
    this.tuned = false;
    this.nitro = NITRO_CONFIG.MAX;
    this.isNitroActive = false;

    this.exploded = false;
    this.driver = null;
    this.isTraffic = false;
    this.isPolice = type === 'police';
    this.sirenActive = false;
    this.sirenPhase = Math.random() * 6;
    this.isDrifting = false;
    this.missionTag = null;

    const palette = this.spec.colors;
    this.bodyColor = colorOverride ?? palette[Math.floor(Math.random() * palette.length)];

    this.wheels = [];
    this.taillights = [];
    this.headlightBeams = [];
    this.sirenPointLight = null;
    this.nitroFlame = null;
    this.smokeParticles = [];
    this.smokeTimer = 0;
    this.explosionMesh = null;
    this.explosionTimer = 0;

    this.mesh = this._buildMesh();
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
    this.scene.add(this.mesh);
  }

  applyRespray() {
    this.hp = this.maxHp;
    this.nitro = NITRO_CONFIG.MAX;
    // Keep Taxi/Police/Colectivo iconic liveries intact, repaint civilian/sport/pickup!
    if (this.type !== 'taxi' && this.type !== 'police' && this.type !== 'colectivo') {
      const next = RESPRAY_PALETTE[Math.floor(Math.random() * RESPRAY_PALETTE.length)];
      this.bodyColor = next;
      this.bodyMat.color.setHex(next);
    }
  }

  applyTuning() {
    if (this.tuned) return false;
    this.tuned = true;
    this.spec.maxSpeed = Math.round(this.spec.maxSpeed * 1.24);
    this.spec.accel = Math.round(this.spec.accel * 1.3);
    this.maxHp = Math.round(this.maxHp * 1.6);
    this.hp = this.maxHp;
    this.nitro = NITRO_CONFIG.MAX;
    return true;
  }

  _buildMesh() {
    const g = new THREE.Group();
    const w = this.spec.width;
    const l = this.spec.length;

    this.bodyMat = new THREE.MeshStandardMaterial({
      color: this.bodyColor,
      roughness: this.type === 'sport' ? 0.28 : 0.4,
      metalness: this.type === 'sport' ? 0.48 : 0.28,
      envMapIntensity: 0.9
    });

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.48, l * 1.22),
      getVehicleShadowMat()
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.03;
    g.add(shadowPlane);

    if (this.type === 'colectivo') {
      this._buildColectivoBody(g, w, l);
    } else {
      this._buildStandardCarBody(g, w, l);
    }

    // Nitro exhaust flame mesh (visible while boosting with Shift)
    this.nitroFlame = new THREE.Mesh(NITRO_FLAME_GEO, NITRO_FLAME_MAT);
    this.nitroFlame.position.set(-w * 0.28, 0.34, -l * 0.5 - 0.72);
    this.nitroFlame.visible = false;
    g.add(this.nitroFlame);

    // HDR Headlights + Volumetric Cones
    const hlY = this.type === 'colectivo' ? 0.86 : 0.68;
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.19, 0.08), HEADLIGHT_HDR_MAT);
    hlL.position.set(-w * 0.33, hlY, l * 0.5 + 0.02);
    const hlR = hlL.clone();
    hlR.position.x = w * 0.33;
    g.add(hlL, hlR);

    const beamL = new THREE.Mesh(BEAM_CONE_GEO, BEAM_CONE_MAT);
    beamL.position.set(-w * 0.33, hlY - 0.04, l * 0.5 + 0.05);
    const beamR = new THREE.Mesh(BEAM_CONE_GEO, BEAM_CONE_MAT);
    beamR.position.set(w * 0.33, hlY - 0.04, l * 0.5 + 0.05);
    g.add(beamL, beamR);
    this.headlightBeams.push(beamL, beamR);

    // HDR Taillights
    const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), TAILLIGHT_HDR_MAT);
    tlL.position.set(-w * 0.33, hlY, -l * 0.5 - 0.02);
    const tlR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), TAILLIGHT_HDR_MAT);
    tlR.position.set(w * 0.33, hlY, -l * 0.5 - 0.02);
    g.add(tlL, tlR);
    this.taillights.push(tlL, tlR);

    // 4 wheels
    const isBus = this.type === 'colectivo';
    const wGeo = isBus ? BUS_WHEEL_GEO : WHEEL_GEO;
    const wy = isBus ? 0.46 : 0.37;
    const wheelOffsets = [
      [-w * 0.48, wy, l * 0.32],
      [w * 0.48, wy, l * 0.32],
      [-w * 0.48, wy, -l * 0.32],
      [w * 0.48, wy, -l * 0.32]
    ];
    for (const [wx, yPos, wz] of wheelOffsets) {
      const wheel = new THREE.Mesh(wGeo, WHEEL_MAT);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(isBus ? 0.25 : 0.2, isBus ? 0.25 : 0.2, 0.35, 8), RIM_MAT);
      hub.rotation.z = Math.PI / 2;
      wheel.add(hub);
      wheel.position.set(wx, yPos, wz);
      g.add(wheel);
      this.wheels.push(wheel);
    }

    return g;
  }

  /**
   * Iconic Buenos Aires Colectivo Porteño (Línea 60):
   * Cream/white upper body, bright yellow beltline, crimson lower skirt,
   * panoramic windows, illuminated "60 CONSTITUCIÓN" marquee & roof AC pods!
   */
  _buildColectivoBody(g, w, l) {
    const redSkirtMat = new THREE.MeshStandardMaterial({ color: 0xb51f29, roughness: 0.42, metalness: 0.2 });
    const yellowBandMat = new THREE.MeshStandardMaterial({ color: 0xf2c12e, roughness: 0.4 });

    // Lower crimson skirt
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w, 0.85, l), redSkirtMat);
    lower.position.y = 0.82;
    lower.castShadow = true;
    lower.receiveShadow = true;
    g.add(lower);

    // Classic yellow stripe band
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.34, l + 0.02), yellowBandMat);
    band.position.y = 1.4;
    g.add(band);

    // Upper passenger cabin with dark panoramic glass band
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.92, l - 0.14), GLASS_MAT);
    glass.position.y = 2.02;
    g.add(glass);

    // Cream/white roof cap + AC unit
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w, 0.38, l), this.bodyMat);
    roof.position.y = 2.66;
    roof.castShadow = true;
    g.add(roof);

    const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.26, 2.4), DARK_TRIM_MAT);
    acPod.position.set(0, 2.95, 0.2);
    g.add(acPod);

    // Front glowing "60 CONSTITUCIÓN" destination marquee
    const marquee = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.44), getBusMarqueeMat());
    marquee.position.set(0, 2.65, l * 0.5 + 0.02);
    g.add(marquee);

    // Bumpers & License plates
    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.24, 0.22), DARK_TRIM_MAT);
    bumperF.position.set(0, 0.48, l * 0.5 + 0.04);
    const bumperR = bumperF.clone();
    bumperR.position.z = -l * 0.5 - 0.04;
    g.add(bumperF, bumperR);

    const plateMat = makePlateMaterial(this.spec.plate);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.26), plateMat);
    plateR.position.set(0, 0.65, -l * 0.5 - 0.02);
    plateR.rotation.y = Math.PI;
    g.add(plateR);
  }

  _buildStandardCarBody(g, w, l) {
    const chassisH = this.type === 'pickup' ? 0.7 : 0.56;
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, chassisH, l), this.bodyMat);
    chassis.position.y = 0.36 + chassisH * 0.5;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    g.add(chassis);

    const bumperMat = this.type === 'sedan' || this.type === 'pickup' ? CHROME_MAT : DARK_TRIM_MAT;
    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.2, 0.22), bumperMat);
    bumperF.position.set(0, 0.4, l * 0.5 + 0.04);
    const bumperR = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.2, 0.22), bumperMat);
    bumperR.position.set(0, 0.4, -l * 0.5 - 0.04);
    g.add(bumperF, bumperR);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.52, 0.26, 0.08), DARK_TRIM_MAT);
    grille.position.set(0, 0.65, l * 0.5 + 0.01);
    g.add(grille);

    const plateMat = makePlateMaterial(this.spec.plate);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.24), plateMat);
    plateR.position.set(0, 0.58, -l * 0.5 - 0.02);
    plateR.rotation.y = Math.PI;
    const plateF = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.21), plateMat);
    plateF.position.set(0, 0.41, l * 0.5 + 0.16);
    g.add(plateR, plateF);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 8), CHROME_MAT);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-w * 0.3, 0.32, -l * 0.5 - 0.12);
    g.add(exhaust);

    const mirrorGeo = new THREE.BoxGeometry(0.18, 0.12, 0.14);
    const mirL = new THREE.Mesh(mirrorGeo, DARK_TRIM_MAT);
    mirL.position.set(-w * 0.54, 0.98, l * 0.12);
    const mirR = mirL.clone();
    mirR.position.x = w * 0.54;
    g.add(mirL, mirR);

    if (this.type === 'pickup') {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.78, l * 0.36), this.bodyMat);
      cab.position.set(0, 1.42, l * 0.1);
      cab.castShadow = true;
      g.add(cab);

      const wind = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.54, l * 0.38), GLASS_MAT);
      wind.position.set(0, 1.44, l * 0.1);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.08, 0.28), DARK_TRIM_MAT);
      visor.position.set(0, 1.78, l * 0.29);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.14, l * 0.44), DARK_TRIM_MAT);
      bed.position.set(0, 1.04, -l * 0.24);
      g.add(wind, visor, bed);
    } else {
      const cabW = w * 0.86;
      const cabH = this.type === 'sport' ? 0.48 : 0.6;
      const cabL = this.type === 'sport' ? l * 0.46 : l * 0.52;
      const cabZ = this.type === 'sport' ? -0.16 : -0.1;

      const cabMat =
        this.type === 'taxi'
          ? new THREE.MeshStandardMaterial({ color: 0xf0c01c, roughness: 0.36, metalness: 0.2, envMapIntensity: 0.85 })
          : this.type === 'police'
            ? new THREE.MeshStandardMaterial({ color: 0x152c52, roughness: 0.38, metalness: 0.25, envMapIntensity: 0.85 })
            : this.bodyMat;

      const roof = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.88, 0.14, cabL * 0.78), cabMat);
      roof.position.set(0, 0.36 + chassisH + cabH - 0.04, cabZ);
      roof.castShadow = true;
      g.add(roof);

      const glassBelt = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.94, cabH * 0.78, cabL * 0.92), GLASS_MAT);
      glassBelt.position.set(0, 0.36 + chassisH + cabH * 0.42, cabZ);
      const frontWind = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.88, 0.06, 0.68), GLASS_MAT);
      frontWind.position.set(0, 0.36 + chassisH + cabH * 0.48, cabZ + cabL * 0.52);
      frontWind.rotation.x = 0.68;
      const rearWind = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.88, 0.06, 0.62), GLASS_MAT);
      rearWind.position.set(0, 0.36 + chassisH + cabH * 0.48, cabZ - cabL * 0.5);
      rearWind.rotation.x = -0.62;
      g.add(glassBelt, frontWind, rearWind);

      if (this.type === 'taxi') {
        const taxiSign = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.22, 0.26),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.85, 0.5) })
        );
        taxiSign.position.set(0, 0.36 + chassisH + cabH + 0.12, cabZ + 0.16);
        g.add(taxiSign);
      }

      if (this.type === 'sport') {
        const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf0f4fa, roughness: 0.25 });
        const sL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, l * 0.96), stripeMat);
        sL.position.set(-0.14, 0.36 + chassisH + 0.01, 0);
        const sR = sL.clone();
        sR.position.x = 0.14;
        const spoiler = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.08, 0.36), DARK_TRIM_MAT);
        spoiler.position.set(0, 1.24, -l * 0.44);
        const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.18), DARK_TRIM_MAT);
        strutL.position.set(-w * 0.34, 1.09, -l * 0.44);
        const strutR = strutL.clone();
        strutR.position.x = w * 0.34;
        g.add(sL, sR, spoiler, strutL, strutR);
      }

      if (this.type === 'police') {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.02, 0.24, l * 0.95),
          new THREE.MeshStandardMaterial({ color: 0x163970, roughness: 0.45 })
        );
        stripe.position.set(0, 0.72, 0);
        const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 0.28), DARK_TRIM_MAT);
        barBase.position.set(0, 0.36 + chassisH + cabH + 0.06, cabZ + 0.08);
        this.sirenRedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.05, 0.05) });
        this.sirenBlueMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.12, 0.4) });
        const redBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.2, 0.25), this.sirenRedMat);
        redBeacon.position.set(-0.29, 0.36 + chassisH + cabH + 0.18, cabZ + 0.08);
        const blueBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.2, 0.25), this.sirenBlueMat);
        blueBeacon.position.set(0.29, 0.36 + chassisH + cabH + 0.18, cabZ + 0.08);
        this.sirenPointLight = new THREE.PointLight(0xff2222, 0, 22, 1.8);
        this.sirenPointLight.position.set(0, 2.2, cabZ + 0.1);
        g.add(stripe, barBase, redBeacon, blueBeacon, this.sirenPointLight);
      }
    }
  }

  _spawnSmoke(colorHex, size = 0.55, offsetZ = 1.4) {
    if (this.smokeParticles.length > 16) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false
    });
    const m = new THREE.Mesh(SMOKE_GEO, mat);
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    m.position.set(
      this.x + sinY * offsetZ + (Math.random() - 0.5) * 0.7,
      0.85 + Math.random() * 0.4,
      this.z + cosY * offsetZ + (Math.random() - 0.5) * 0.7
    );
    m.scale.setScalar(size);
    this.scene.add(m);
    this.smokeParticles.push({ mesh: m, life: 0.7, maxLife: 0.7 });
  }

  takeDamage(amount, onExplode = null) {
    if (this.exploded) return;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) this.explode(onExplode);
  }

  explode(onExplode = null) {
    if (this.exploded) return;
    this.exploded = true;
    this.hp = 0;
    this.vx *= 0.2;
    this.vz *= 0.2;
    this.speed = 0;
    this.isNitroActive = false;
    this.sirenActive = false;
    if (this.nitroFlame) this.nitroFlame.visible = false;
    if (this.sirenPointLight) this.sirenPointLight.intensity = 0;
    for (const b of this.headlightBeams) b.visible = false;

    this.bodyMat.color.setHex(0x161618);
    this.bodyMat.roughness = 0.98;

    const expGeo = new THREE.SphereGeometry(2.7, 14, 12);
    const expMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.4, 1.35, 0.28),
      transparent: true,
      opacity: 0.95
    });
    this.explosionMesh = new THREE.Mesh(expGeo, expMat);
    this.explosionMesh.position.set(this.x, 1.4, this.z);
    this.scene.add(this.explosionMesh);
    this.explosionTimer = 0.75;

    if (onExplode) onExplode(this);
  }

  updatePhysics(dt, controls, collisions, onCrash = null) {
    this._updateFX(dt);
    if (this.exploded) return;

    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let fwdSpeed = this.vx * fwdX + this.vz * fwdZ;
    let latSpeed = this.vx * rightX + this.vz * rightZ;

    const throttle = controls.throttle || 0;
    const steer = controls.steer || 0;
    const handbrake = !!controls.handbrake;
    const wantsNitro = !!controls.nitro && throttle > 0.1 && this.nitro > 4;

    if (wantsNitro) {
      this.isNitroActive = true;
      this.nitro = Math.max(0, this.nitro - NITRO_CONFIG.DRAIN_PER_SEC * dt);
    } else {
      this.isNitroActive = false;
      this.nitro = Math.min(NITRO_CONFIG.MAX, this.nitro + NITRO_CONFIG.REGEN_PER_SEC * dt);
    }

    if (this.nitroFlame) {
      this.nitroFlame.visible = this.isNitroActive;
      if (this.isNitroActive) {
        this.nitroFlame.scale.set(1, 1, 0.8 + Math.random() * 0.55);
      }
    }

    const isBraking = handbrake || (throttle < -0.05 && fwdSpeed > 0.5);
    const tlMat = isBraking ? BRAKELIGHT_HDR_MAT : TAILLIGHT_HDR_MAT;
    for (let i = 0; i < this.taillights.length; i++) {
      this.taillights[i].material = tlMat;
    }

    const lightsOn = !!(this.driver || this.isTraffic || this.sirenActive);
    for (let i = 0; i < this.headlightBeams.length; i++) {
      this.headlightBeams[i].visible = lightsOn;
    }

    if (throttle > 0.05) {
      if (fwdSpeed < -0.5) {
        fwdSpeed += this.spec.brake * dt;
      } else {
        const boost = this.isNitroActive ? NITRO_CONFIG.BOOST_ACCEL : 0;
        fwdSpeed += (this.spec.accel * throttle + boost) * dt;
      }
    } else if (throttle < -0.05) {
      if (fwdSpeed > 0.5) {
        fwdSpeed -= this.spec.brake * dt;
      } else {
        fwdSpeed += this.spec.accel * 0.52 * throttle * dt;
      }
    } else {
      fwdSpeed *= Math.exp(-1.55 * dt);
      if (Math.abs(fwdSpeed) < 0.08) fwdSpeed = 0;
    }

    if (handbrake) fwdSpeed *= Math.exp(-2.8 * dt);

    const topSpeed = this.spec.maxSpeed * (this.isNitroActive ? NITRO_CONFIG.MAX_SPEED_MULT : 1.0);
    fwdSpeed = Math.max(-this.spec.maxSpeed * 0.4, Math.min(topSpeed, fwdSpeed));

    const speedFactor = Math.min(1, Math.abs(fwdSpeed) / 5.5);
    const dirSign = fwdSpeed >= -0.1 ? 1 : -1;
    const steerBoost = handbrake ? 1.32 : 1.0;
    this.yaw -= steer * this.spec.turnRate * steerBoost * speedFactor * dirSign * dt;

    const activeGrip = handbrake ? this.spec.driftGrip : this.spec.grip;
    latSpeed *= Math.exp(-activeGrip * dt);

    const newFwdX = Math.sin(this.yaw);
    const newFwdZ = Math.cos(this.yaw);
    const newRightX = Math.cos(this.yaw);
    const newRightZ = -Math.sin(this.yaw);

    this.vx = newFwdX * fwdSpeed + newRightX * latSpeed;
    this.vz = newFwdZ * fwdSpeed + newRightZ * latSpeed;
    this.speed = fwdSpeed;

    this.isDrifting = Math.abs(latSpeed) > 3.2 || (handbrake && Math.abs(fwdSpeed) > 8);

    this.x += this.vx * dt;
    this.z += this.vz * dt;

    const res = collisions.resolveVehicle(this.x, this.z, this.yaw, this.halfW, this.halfL);
    if (res.hit) {
      this.x = res.x;
      this.z = res.z;

      const vn = this.vx * res.normalX + this.vz * res.normalZ;
      if (vn < 0) {
        const impactSpeed = -vn;
        this.vx -= 1.38 * vn * res.normalX;
        this.vz -= 1.38 * vn * res.normalZ;
        this.vx *= 0.72;
        this.vz *= 0.72;

        if (impactSpeed > 7.5) {
          const dmg = (impactSpeed - 6) * 2.1;
          this.takeDamage(dmg, onCrash ? () => onCrash(this, 'explode') : null);
          if (onCrash) onCrash(this, 'impact', impactSpeed);
        }
      }
    }

    const wheelSpin = fwdSpeed * dt * 2.4;
    for (let i = 0; i < this.wheels.length; i++) {
      this.wheels[i].rotation.x += wheelSpin;
    }

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
    this.mesh.rotation.z = Math.max(-0.08, Math.min(0.08, latSpeed * 0.009));

    if (this.isPolice && this.sirenRedMat && this.sirenBlueMat) {
      if (this.sirenActive) {
        this.sirenPhase += dt * 15;
        const flashRed = Math.sin(this.sirenPhase) > 0;
        if (flashRed) {
          this.sirenRedMat.color.setRGB(3.2, 0.25, 0.25);
          this.sirenBlueMat.color.setRGB(0.08, 0.14, 0.45);
          if (this.sirenPointLight) {
            this.sirenPointLight.color.setHex(0xff2626);
            this.sirenPointLight.intensity = 4.8;
          }
        } else {
          this.sirenRedMat.color.setRGB(0.35, 0.06, 0.06);
          this.sirenBlueMat.color.setRGB(0.25, 1.35, 3.4);
          if (this.sirenPointLight) {
            this.sirenPointLight.color.setHex(0x2b8eff);
            this.sirenPointLight.intensity = 4.8;
          }
        }
      } else {
        this.sirenRedMat.color.setRGB(0.35, 0.06, 0.06);
        this.sirenBlueMat.color.setRGB(0.08, 0.14, 0.42);
        if (this.sirenPointLight) this.sirenPointLight.intensity = 0;
      }
    }

    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      if (this.hp < this.maxHp * 0.48) {
        const smokeCol = this.hp < this.maxHp * 0.22 ? 0x1c1c1c : 0x767d87;
        this._spawnSmoke(smokeCol, 0.65, this.halfL * 0.65);
        this.smokeTimer = 0.14;
      } else if (this.isDrifting) {
        this._spawnSmoke(0xc2cad6, 0.44, -this.halfL * 0.72);
        this.smokeTimer = 0.09;
      }
    }
  }

  _updateFX(dt) {
    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const p = this.smokeParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.smokeParticles.splice(i, 1);
      } else {
        p.mesh.position.y += dt * 2.4;
        p.mesh.scale.addScalar(dt * 1.1);
        p.mesh.material.opacity = (p.life / p.maxLife) * 0.5;
      }
    }

    if (this.explosionMesh) {
      this.explosionTimer -= dt;
      if (this.explosionTimer <= 0) {
        this.scene.remove(this.explosionMesh);
        this.explosionMesh.geometry.dispose();
        this.explosionMesh.material.dispose();
        this.explosionMesh = null;
      } else {
        const t = 1 - this.explosionTimer / 0.75;
        this.explosionMesh.scale.setScalar(1 + t * 2.5);
        this.explosionMesh.material.opacity = (1 - t) * 0.92;
      }
    }
  }

  static resolveVehiclePair(a, b, onCrash = null) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const minDist = (a.halfW + b.halfW) * 1.18;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist || distSq < 1e-5) return;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    const overlap = minDist - dist;

    const totalMass = a.spec.mass + b.spec.mass;
    const ratioA = b.spec.mass / totalMass;
    const ratioB = a.spec.mass / totalMass;

    a.x -= nx * overlap * ratioA;
    a.z -= nz * overlap * ratioA;
    b.x += nx * overlap * ratioB;
    b.z += nz * overlap * ratioB;

    const rvx = b.vx - a.vx;
    const rvz = b.vz - a.vz;
    const velAlongNormal = rvx * nx + rvz * nz;
    if (velAlongNormal > 0) return;

    const restitution = 0.45;
    const impulse = (-(1 + restitution) * velAlongNormal) / (1 / a.spec.mass + 1 / b.spec.mass);

    a.vx -= (impulse / a.spec.mass) * nx;
    a.vz -= (impulse / a.spec.mass) * nz;
    b.vx += (impulse / b.spec.mass) * nx;
    b.vz += (impulse / b.spec.mass) * nz;

    const impactSpeed = -velAlongNormal;
    if (impactSpeed > 8.5) {
      const dmg = (impactSpeed - 7) * 1.6;
      a.takeDamage(dmg * ratioA, onCrash ? () => onCrash(a, 'explode') : null);
      b.takeDamage(dmg * ratioB, onCrash ? () => onCrash(b, 'explode') : null);
      if (onCrash) onCrash(a, 'impact', impactSpeed);
    }
  }

  dispose() {
    this.scene.remove(this.mesh);
    for (const p of this.smokeParticles) {
      this.scene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this.smokeParticles = [];
    if (this.explosionMesh) {
      this.scene.remove(this.explosionMesh);
      this.explosionMesh = null;
    }
  }
}
