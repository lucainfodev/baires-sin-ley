import * as THREE from 'three';
import { NITRO_CONFIG } from '../config/constants.js';

/**
 * 6 High-Detail Sculpted Argentine Vehicles (BAIRES: SIN LEY v2.2):
 * Uses cached beveled ExtrudeGeometry automotive profiles (sloped hoods, raked windshields,
 * curved rooflines, wheel arches, multi-spoke alloy rims, headlight bezels, door handles,
 * wipers, pushbars, and Colectivo Línea 60 aerodynamic body) for authentic PS2-HD visuals at 60 FPS!
 */
export const VEHICLE_SPECS = {
  sedan: {
    name: 'Sedán Clásico (Falcon / 504)',
    width: 1.98,
    length: 4.68,
    height: 1.48,
    maxSpeed: 31,
    accel: 19,
    brake: 30,
    turnRate: 2.35,
    driftGrip: 2.6,
    grip: 7.5,
    mass: 1.25,
    maxHp: 150,
    plate: 'FAL 504',
    colors: [0x243e59, 0x2f4b36, 0x6b2228, 0x5c6570, 0x4f4432]
  },
  taxi: {
    name: 'Taxi Porteño',
    width: 1.92,
    length: 4.46,
    height: 1.46,
    maxSpeed: 35,
    accel: 24,
    brake: 34,
    turnRate: 2.75,
    driftGrip: 2.4,
    grip: 8.4,
    mass: 1.05,
    maxHp: 120,
    plate: 'TAX 201',
    colors: [0x12141a]
  },
  sport: {
    name: 'Deportivo Tuned',
    width: 2.1,
    length: 4.58,
    height: 1.24,
    maxSpeed: 44,
    accel: 30,
    brake: 38,
    turnRate: 2.95,
    driftGrip: 1.85,
    grip: 8.8,
    mass: 1.0,
    maxHp: 115,
    plate: 'GTI 999',
    colors: [0xc91e2b, 0x1855c4, 0xd97d16]
  },
  police: {
    name: 'Patrullero Federal',
    width: 2.02,
    length: 4.72,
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
    colors: [0xe6ebf2]
  },
  pickup: {
    name: 'Camioneta F100 / Utilitario',
    width: 2.18,
    length: 5.14,
    height: 1.82,
    maxSpeed: 28,
    accel: 17,
    brake: 26,
    turnRate: 2.05,
    driftGrip: 2.8,
    grip: 6.8,
    mass: 2.1,
    maxHp: 210,
    plate: 'F10 404',
    colors: [0x783822, 0x334b60, 0x5d5c4e, 0x264230]
  },
  colectivo: {
    name: 'Colectivo Porteño (Línea 60)',
    width: 2.46,
    length: 8.95,
    height: 2.98,
    maxSpeed: 26,
    accel: 14,
    brake: 24,
    turnRate: 1.65,
    driftGrip: 3.4,
    grip: 7.8,
    mass: 3.5,
    maxHp: 300,
    plate: 'COL 060',
    colors: [0xe8e9e3]
  }
};

const RESPRAY_PALETTE = [0x1c4b82, 0x9e212a, 0x215c3c, 0xc97b18, 0x454d59, 0x542c6b, 0x1b666b];

// ==================== SHARED SCULPTED GEOMETRIES (CACHED ONCE FOR 60 FPS) ====================
const extrudedGeoCache = new Map();

function buildExtrudedProfile(key, points, width, bevel = 0.07) {
  if (extrudedGeoCache.has(key)) return extrudedGeoCache.get(key);
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const innerDepth = Math.max(0.2, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 3
  });
  geo.translate(0, 0, -innerDepth * 0.5);
  // Map 2D shape +X -> +Z (car front) and extrusion depth -> X (car width)
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  extrudedGeoCache.set(key, geo);
  return geo;
}

// High-segment rounded tires & 5-spoke alloy wheels
const TIRE_GEO = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 18);
TIRE_GEO.rotateZ(Math.PI / 2);
const BUS_TIRE_GEO = new THREE.CylinderGeometry(0.48, 0.48, 0.34, 18);
BUS_TIRE_GEO.rotateZ(Math.PI / 2);
const RIM_DISK_GEO = new THREE.CylinderGeometry(0.24, 0.24, 0.3, 14);
RIM_DISK_GEO.rotateZ(Math.PI / 2);
const BUS_RIM_GEO = new THREE.CylinderGeometry(0.3, 0.3, 0.36, 14);
BUS_RIM_GEO.rotateZ(Math.PI / 2);
const SPOKE_GEO = new THREE.BoxGeometry(0.32, 0.42, 0.065);
const ARCH_GEO = new THREE.TorusGeometry(0.44, 0.06, 8, 14, Math.PI);
ARCH_GEO.rotateY(Math.PI / 2);

const WHEEL_MAT = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9 });
const RIM_MAT = new THREE.MeshStandardMaterial({ color: 0xc2cad6, metalness: 0.85, roughness: 0.22 });
const RIM_INNER_MAT = new THREE.MeshStandardMaterial({ color: 0x262b33, metalness: 0.6, roughness: 0.5 });
const CHROME_MAT = new THREE.MeshStandardMaterial({ color: 0xd8dfe8, metalness: 0.9, roughness: 0.16 });
const DARK_TRIM_MAT = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.62, metalness: 0.28 });
const GLASS_MAT = new THREE.MeshStandardMaterial({
  color: 0x0e1d2e,
  metalness: 0.55,
  roughness: 0.1,
  transparent: true,
  opacity: 0.72,
  envMapIntensity: 1.35
});
const INTERIOR_SEAT_MAT = new THREE.MeshStandardMaterial({ color: 0x1c1e24, roughness: 0.85 });
const BADGE_BLUE_MAT = new THREE.MeshStandardMaterial({ color: 0x1b4d8a, metalness: 0.65, roughness: 0.25 });
const REVERSE_WHITE_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.4, 1.35) });

const HEADLIGHT_HDR_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.65, 1.28) });
const TURN_AMBER_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 0.85, 0.18) });
const TAILLIGHT_HDR_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.55, 0.2, 0.16) });
const BRAKELIGHT_HDR_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 0.28, 0.22) });

const NITRO_FLAME_GEO = new THREE.ConeGeometry(0.18, 1.35, 10);
NITRO_FLAME_GEO.rotateX(-Math.PI / 2);
const NITRO_FLAME_MAT = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0.45, 1.6, 3.2),
  transparent: true,
  opacity: 0.88
});

const BEAM_CONE_GEO = new THREE.ConeGeometry(1.45, 7.6, 12, 1, true);
BEAM_CONE_GEO.rotateX(-Math.PI / 2);
BEAM_CONE_GEO.translate(0, 0, 3.8);
const BEAM_CONE_MAT = new THREE.MeshBasicMaterial({
  color: 0xffe8b5,
  transparent: true,
  opacity: 0.072,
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
    this.spec = { ...baseSpec };

    this.x = x;
    this.z = z;
    this.y = 0.04;
    this.yaw = yaw;
    this.vx = 0;
    this.vz = 0;
    this.speed = 0;
    this.angularVel = 0;

    this.halfW = this.spec.width * 0.5;
    this.halfL = this.spec.length * 0.5;
    this.boundingRadius = Math.hypot(this.halfW, this.halfL);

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
      roughness: this.type === 'sport' ? 0.25 : 0.36,
      metalness: this.type === 'sport' ? 0.52 : 0.3,
      envMapIntensity: 0.95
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
    } else if (this.type === 'pickup') {
      this._buildPickupBody(g, w, l);
    } else if (this.type === 'sport') {
      this._buildSportBody(g, w, l);
    } else {
      this._buildSedanStyleBody(g, w, l);
    }

    // Nitro exhaust flame
    this.nitroFlame = new THREE.Mesh(NITRO_FLAME_GEO, NITRO_FLAME_MAT);
    this.nitroFlame.position.set(-w * 0.28, 0.36, -l * 0.5 - 0.72);
    this.nitroFlame.visible = false;
    g.add(this.nitroFlame);

    // Detailed Headlights (chrome housing + glowing lens + amber corner turn signal + volumetric beam)
    const hlY = this.type === 'colectivo' ? 0.88 : this.type === 'pickup' ? 0.84 : 0.7;
    const hlZ = l * 0.5 + 0.02;
    for (const side of [-1, 1]) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.24, 0.08), CHROME_MAT);
      bezel.position.set(side * w * 0.32, hlY, hlZ - 0.02);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.17, 0.08), HEADLIGHT_HDR_MAT);
      lens.position.set(side * w * 0.3, hlY, hlZ + 0.01);
      const turn = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.08), TURN_AMBER_MAT);
      turn.position.set(side * (w * 0.44), hlY, hlZ);
      g.add(bezel, lens, turn);

      const beam = new THREE.Mesh(BEAM_CONE_GEO, BEAM_CONE_MAT);
      beam.position.set(side * w * 0.32, hlY - 0.04, hlZ + 0.04);
      g.add(beam);
      this.headlightBeams.push(beam);
    }

    // Detailed Taillight Clusters (Brake Red + Amber Turn + White Reverse Lens)
    const tlY = this.type === 'colectivo' ? 0.88 : this.type === 'pickup' ? 0.86 : 0.72;
    const tlZ = -l * 0.5 - 0.02;
    for (const side of [-1, 1]) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.07), DARK_TRIM_MAT);
      bezel.position.set(side * w * 0.31, tlY, tlZ + 0.01);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), TAILLIGHT_HDR_MAT);
      tl.position.set(side * w * 0.35, tlY, tlZ - 0.01);
      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.08), REVERSE_WHITE_MAT);
      rev.position.set(side * w * 0.2, tlY, tlZ - 0.01);
      g.add(bezel, tl, rev);
      this.taillights.push(tl);
    }

    // Sculpted 5-Spoke Wheels + 3D Fender Arches
    const isBus = this.type === 'colectivo';
    const tireGeo = isBus ? BUS_TIRE_GEO : TIRE_GEO;
    const rimGeo = isBus ? BUS_RIM_GEO : RIM_DISK_GEO;
    const wy = isBus ? 0.48 : 0.38;
    const wheelOffsets = [
      [-w * 0.47, wy, l * 0.31],
      [w * 0.47, wy, l * 0.31],
      [-w * 0.47, wy, -l * 0.31],
      [w * 0.47, wy, -l * 0.31]
    ];
    for (const [wx, yPos, wz] of wheelOffsets) {
      const wheelGroup = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, WHEEL_MAT);
      const inner = new THREE.Mesh(rimGeo, RIM_INNER_MAT);
      const spoke1 = new THREE.Mesh(SPOKE_GEO, RIM_MAT);
      const spoke2 = new THREE.Mesh(SPOKE_GEO, RIM_MAT);
      spoke2.rotation.x = Math.PI / 3;
      const spoke3 = new THREE.Mesh(SPOKE_GEO, RIM_MAT);
      spoke3.rotation.x = -Math.PI / 3;
      if (isBus) {
        spoke1.scale.setScalar(1.22);
        spoke2.scale.setScalar(1.22);
        spoke3.scale.setScalar(1.22);
      }
      wheelGroup.add(tire, inner, spoke1, spoke2, spoke3);
      wheelGroup.position.set(wx, yPos, wz);
      g.add(wheelGroup);
      this.wheels.push(wheelGroup);

      // Subtle dark wheel-arch flare on standard vehicles
      if (!isBus) {
        const arch = new THREE.Mesh(ARCH_GEO, DARK_TRIM_MAT);
        arch.position.set(wx > 0 ? w * 0.49 : -w * 0.49, yPos + 0.06, wz);
        g.add(arch);
      }
    }

    return g;
  }

  /**
   * Sculpted 3-box Argentine Sedan (Falcon/504, Taxi Porteño, Patrullero Federal)
   * using beveled ExtrudeGeometry lower body + separate contoured roof greenhouse.
   */
  _buildSedanStyleBody(g, w, l) {
    const hl = l * 0.5;
    // Side silhouette of lower car body (sloped nose, beltline, rear trunk)
    const lowerGeo = buildExtrudedProfile(
      `sedan_lower_${this.type}`,
      [
        [-hl, 0.36],
        [hl, 0.34],
        [hl, 0.78],
        [hl - 0.18, 0.92],
        [hl * 0.38, 0.98],
        [-hl * 0.58, 0.98],
        [-hl + 0.08, 0.94],
        [-hl, 0.8]
      ],
      w,
      0.07
    );
    const lowerMesh = new THREE.Mesh(lowerGeo, this.bodyMat);
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    g.add(lowerMesh);

    // Contoured greenhouse cabin (sloped front windshield & rear glass!)
    const cabMat =
      this.type === 'taxi'
        ? new THREE.MeshStandardMaterial({ color: 0xf4c41c, roughness: 0.34, metalness: 0.2, envMapIntensity: 0.85 })
        : this.type === 'police'
          ? new THREE.MeshStandardMaterial({ color: 0x152c52, roughness: 0.36, metalness: 0.28, envMapIntensity: 0.85 })
          : this.bodyMat;

    const cabGeo = buildExtrudedProfile(
      `sedan_cab_${this.type}`,
      [
        [-hl * 0.56, 0.94],
        [hl * 0.42, 0.94],
        [hl * 0.16, 1.48],
        [-hl * 0.34, 1.48]
      ],
      w * 0.84,
      0.06
    );
    const cabMesh = new THREE.Mesh(cabGeo, cabMat);
    cabMesh.castShadow = true;
    g.add(cabMesh);

    // Inset dark glass wrap around cabin (slightly wider in X and recessed from roof edge)
    const glassGeo = buildExtrudedProfile(
      `sedan_glass_${this.type}`,
      [
        [-hl * 0.52, 0.97],
        [hl * 0.39, 0.97],
        [hl * 0.15, 1.41],
        [-hl * 0.32, 1.41]
      ],
      w * 0.87,
      0.02
    );
    const glassMesh = new THREE.Mesh(glassGeo, GLASS_MAT);
    g.add(glassMesh);

    // Visible cabin interior (dashboard, steering wheel, front seats & headrests) + wipers + fender antenna!
    const dash = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.18, 0.32), DARK_TRIM_MAT);
    dash.position.set(0, 1.02, hl * 0.24);
    const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 12), DARK_TRIM_MAT);
    wheelRing.position.set(w * 0.2, 1.12, hl * 0.14);
    wheelRing.rotation.x = 0.55;
    g.add(dash, wheelRing);
    for (const sx of [-w * 0.2, w * 0.2]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.12), INTERIOR_SEAT_MAT);
      seat.position.set(sx, 1.08, -0.18);
      seat.rotation.x = -0.15;
      const headr = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.1), INTERIOR_SEAT_MAT);
      headr.position.set(sx, 1.34, -0.22);
      g.add(seat, headr);
    }
    // Dual windshield wipers & thin metallic radio antenna on front fender
    for (const wx of [-0.28, 0.22]) {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.025), DARK_TRIM_MAT);
      wiper.position.set(wx, 1.02, hl * 0.39);
      wiper.rotation.z = 0.18;
      g.add(wiper);
    }
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.78, 5), CHROME_MAT);
    antenna.position.set(w * 0.44, 1.34, hl * 0.48);
    antenna.rotation.x = -0.18;
    g.add(antenna);

    // Chrome/dark bumpers, slatted radiator grille with blue oval emblem, door handles & mirrors
    const bumperMat = this.type === 'sedan' ? CHROME_MAT : DARK_TRIM_MAT;
    const bF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.18, 0.22), bumperMat);
    bF.position.set(0, 0.42, hl + 0.06);
    const bR = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.18, 0.22), bumperMat);
    bR.position.set(0, 0.42, -hl - 0.06);
    g.add(bF, bR);

    // Multi-slat radiator grille + classic oval badge (inspired by the Falcon cover art!)
    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, 0.24, 0.08), DARK_TRIM_MAT);
    grille.position.set(0, 0.68, hl + 0.01);
    const slat1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, 0.028, 0.1), CHROME_MAT);
    slat1.position.set(0, 0.73, hl + 0.02);
    const slat2 = slat1.clone();
    slat2.position.y = 0.63;
    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 10), BADGE_BLUE_MAT);
    emblem.rotation.x = Math.PI / 2;
    emblem.scale.set(1.35, 1, 0.72);
    emblem.position.set(0, 0.68, hl + 0.055);
    g.add(grille, slat1, slat2, emblem);

    // Door handles + side trim strip + sculpted mirrors
    for (const side of [-1, 1]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, l * 0.72), DARK_TRIM_MAT);
      trim.position.set(side * (w * 0.5 + 0.01), 0.66, 0);
      const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.18), CHROME_MAT);
      h1.position.set(side * (w * 0.5 + 0.02), 0.86, 0.25);
      const h2 = h1.clone();
      h2.position.z = -0.58;
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.15), DARK_TRIM_MAT);
      mir.position.set(side * (w * 0.52), 1.03, hl * 0.34);
      g.add(trim, h1, h2, mir);
    }

    // Exhaust & Argentine license plates
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 8), CHROME_MAT);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-w * 0.28, 0.34, -hl - 0.14);
    const plateMat = makePlateMaterial(this.spec.plate);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.24), plateMat);
    plateR.position.set(0, 0.62, -hl - 0.02);
    plateR.rotation.y = Math.PI;
    const plateF = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.21), plateMat);
    plateF.position.set(0, 0.42, hl + 0.18);
    g.add(exhaust, plateR, plateF);

    if (this.type === 'taxi') {
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.21, 0.26),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.85, 0.5) })
      );
      taxiSign.position.set(0, 1.6, 0.02);
      g.add(taxiSign);
    }

    if (this.type === 'police') {
      // Heavy front chrome push-bar (defensa policial)
      const pushL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.18), DARK_TRIM_MAT);
      pushL.position.set(-0.34, 0.56, hl + 0.16);
      const pushR = pushL.clone();
      pushR.position.x = 0.34;
      const pushMid = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.12), DARK_TRIM_MAT);
      pushMid.position.set(0, 0.68, hl + 0.22);
      g.add(pushL, pushR, pushMid);

      // Navy blue side stripe + strobe lightbar
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.03, 0.22, l * 0.88),
        new THREE.MeshStandardMaterial({ color: 0x163970, roughness: 0.42 })
      );
      stripe.position.set(0, 0.7, 0);
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.09, 0.28), DARK_TRIM_MAT);
      barBase.position.set(0, 1.54, -0.05);
      this.sirenRedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.05, 0.05) });
      this.sirenBlueMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.12, 0.4) });
      const redB = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.19, 0.24), this.sirenRedMat);
      redB.position.set(-0.3, 1.66, -0.05);
      const blueB = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.19, 0.24), this.sirenBlueMat);
      blueB.position.set(0.3, 1.66, -0.05);
      this.sirenPointLight = new THREE.PointLight(0xff2222, 0, 22, 1.8);
      this.sirenPointLight.position.set(0, 2.25, -0.05);
      g.add(stripe, barBase, redB, blueB, this.sirenPointLight);
    }
  }

  /**
   * Sculpted Low-Slung Fastback Deportivo Tuned with wedge hood, aerodynamic side skirts,
   * twin exhausts, racing stripes, and carbon GT wing.
   */
  _buildSportBody(g, w, l) {
    const hl = l * 0.5;
    const bodyGeo = buildExtrudedProfile(
      'sport_body',
      [
        [-hl, 0.28],
        [hl, 0.26],
        [hl, 0.64],
        [hl - 0.35, 0.8],
        [hl * 0.3, 0.86],
        [-hl * 0.68, 0.92],
        [-hl, 0.86]
      ],
      w,
      0.07
    );
    const body = new THREE.Mesh(bodyGeo, this.bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const cabGeo = buildExtrudedProfile(
      'sport_cab',
      [
        [-hl * 0.64, 0.88],
        [hl * 0.34, 0.84],
        [hl * 0.04, 1.28],
        [-hl * 0.34, 1.26]
      ],
      w * 0.82,
      0.06
    );
    const cab = new THREE.Mesh(cabGeo, this.bodyMat);
    cab.castShadow = true;
    g.add(cab);

    const glassGeo = buildExtrudedProfile(
      'sport_glass',
      [
        [-hl * 0.6, 0.9],
        [hl * 0.3, 0.86],
        [hl * 0.03, 1.22],
        [-hl * 0.32, 1.21]
      ],
      w * 0.85,
      0.02
    );
    g.add(new THREE.Mesh(glassGeo, GLASS_MAT));

    // Front splitter, rear diffuser, dual chrome exhausts & GT wing spoiler
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, 0.32), DARK_TRIM_MAT);
    splitter.position.set(0, 0.26, hl + 0.05);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.16, 0.2), DARK_TRIM_MAT);
    diffuser.position.set(0, 0.32, -hl - 0.04);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, 0.08, 0.38), DARK_TRIM_MAT);
    wing.position.set(0, 1.22, -hl + 0.16);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.18), DARK_TRIM_MAT);
    strutL.position.set(-w * 0.34, 1.04, -hl + 0.16);
    const strutR = strutL.clone();
    strutR.position.x = w * 0.34;
    g.add(splitter, diffuser, wing, strutL, strutR);

    for (const sx of [-0.34, 0.34]) {
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 8), CHROME_MAT);
      ex.rotation.x = Math.PI / 2;
      ex.position.set(sx, 0.32, -hl - 0.12);
      g.add(ex);
    }

    // Racing stripes & plates
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf0f4fa, roughness: 0.25 });
    for (const sx of [-0.15, 0.15]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, l * 0.44), stripeMat);
      st.position.set(sx, 0.85, hl * 0.56);
      st.rotation.x = 0.09;
      g.add(st);
    }
    const plateMat = makePlateMaterial(this.spec.plate);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.22), plateMat);
    plateR.position.set(0, 0.58, -hl - 0.03);
    plateR.rotation.y = Math.PI;
    g.add(plateR);
  }

  /**
   * Sculpted Argentine Camioneta F100 with muscular hood, cab, roll-bar, and open cargo bed.
   */
  _buildPickupBody(g, w, l) {
    const hl = l * 0.5;
    const bodyGeo = buildExtrudedProfile(
      'pickup_body',
      [
        [-hl, 0.44],
        [hl, 0.44],
        [hl, 1.06],
        [hl - 0.14, 1.14],
        [hl * 0.32, 1.18],
        [hl * 0.16, 1.82],
        [-hl * 0.16, 1.82],
        [-hl * 0.2, 1.12],
        [-hl, 1.12]
      ],
      w,
      0.07
    );
    const body = new THREE.Mesh(bodyGeo, this.bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Pickup cab glass & dark bed liner
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.5, 0.96), GLASS_MAT);
    glass.position.set(0, 1.48, hl * 0.04);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.16, hl * 0.78), DARK_TRIM_MAT);
    bed.position.set(0, 1.1, -hl * 0.58);
    // Chrome roll bar behind cab
    const rollTop = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, w * 0.78, 8), CHROME_MAT);
    rollTop.rotation.z = Math.PI / 2;
    rollTop.position.set(0, 1.76, -hl * 0.26);
    const bF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.22, 0.24), CHROME_MAT);
    bF.position.set(0, 0.5, hl + 0.08);
    const bR = bF.clone();
    bR.position.z = -hl - 0.08;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.36, 0.08), CHROME_MAT);
    grille.position.set(0, 0.82, hl + 0.02);
    g.add(glass, bed, rollTop, bF, bR, grille);

    const plateMat = makePlateMaterial(this.spec.plate);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.24), plateMat);
    plateR.position.set(0, 0.72, -hl - 0.03);
    plateR.rotation.y = Math.PI;
    g.add(plateR);
  }

  /**
   * Sculpted Colectivo Porteño (Línea 60) with contoured aerodynamic windshield nose,
   * crimson skirt, yellow beltline, cream beveled roof, AC pods & glowing destination marquee!
   */
  _buildColectivoBody(g, w, l) {
    const hl = l * 0.5;
    const redSkirtMat = new THREE.MeshStandardMaterial({ color: 0xb51f29, roughness: 0.4, metalness: 0.22 });
    const yellowBandMat = new THREE.MeshStandardMaterial({ color: 0xf2c12e, roughness: 0.38 });

    const busGeo = buildExtrudedProfile(
      'colectivo_shell',
      [
        [-hl, 0.46],
        [hl, 0.46],
        [hl, 1.5],
        [hl - 0.24, 2.76],
        [hl - 0.5, 2.88],
        [-hl + 0.18, 2.88],
        [-hl, 2.68]
      ],
      w,
      0.08
    );
    const shell = new THREE.Mesh(busGeo, this.bodyMat);
    shell.castShadow = true;
    shell.receiveShadow = true;
    g.add(shell);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.84, l - 0.06), redSkirtMat);
    lower.position.y = 0.88;
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.32, l - 0.04), yellowBandMat);
    band.position.y = 1.44;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.92, l - 0.32), GLASS_MAT);
    glass.position.y = 2.08;
    const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.26, 2.6), DARK_TRIM_MAT);
    acPod.position.set(0, 2.98, 0.2);
    const marquee = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 0.44), getBusMarqueeMat());
    marquee.position.set(0, 2.65, hl - 0.16);
    marquee.rotation.x = -0.18;
    const bF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.24, 0.22), DARK_TRIM_MAT);
    bF.position.set(0, 0.5, hl + 0.05);
    const bR = bF.clone();
    bR.position.z = -hl - 0.05;
    g.add(lower, band, glass, acPod, marquee, bF, bR);

    // Window mullions, bus side mirrors, double passenger doors & roof clearance lights!
    for (let mz = -hl + 1.1; mz <= hl - 1.1; mz += 1.35) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.94, 0.09), this.bodyMat);
      mullion.position.set(0, 2.08, mz);
      g.add(mullion);
    }
    for (const side of [-1, 1]) {
      const mirArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.05), DARK_TRIM_MAT);
      mirArm.position.set(side * (w * 0.5 + 0.12), 2.15, hl - 0.25);
      const mirHead = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.14), DARK_TRIM_MAT);
      mirHead.position.set(side * (w * 0.5 + 0.24), 2.04, hl - 0.22);
      g.add(mirArm, mirHead);
    }
    // Roof clearance amber/red marker lights
    for (const mx of [-0.95, 0, 0.95]) {
      const roofAmber = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.08), TURN_AMBER_MAT);
      roofAmber.position.set(mx, 2.91, hl - 0.35);
      const roofRed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.08), TAILLIGHT_HDR_MAT);
      roofRed.position.set(mx, 2.91, -hl + 0.14);
      g.add(roofAmber, roofRed);
    }

    const plateMat = makePlateMaterial(this.spec.plate);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.26), plateMat);
    plateR.position.set(0, 0.68, -hl - 0.03);
    plateR.rotation.y = Math.PI;
    g.add(plateR);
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

    // Integrate impact spin (PIT maneuvers / corner collisions) with fast tire-grip damping
    if (Math.abs(this.angularVel) > 0.005) {
      this.yaw += this.angularVel * dt;
      this.angularVel *= Math.exp(-5.8 * dt);
    } else {
      this.angularVel = 0;
    }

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

  /**
   * Exact 2D Oriented Bounding Box (OBB) collision resolver using SAT
   * (Separating Axis Theorem) with mass-weighted positional separation,
   * normal impulse, tangential scrape friction, and realistic corner spin (PIT torque)!
   */
  static resolveVehiclePair(a, b, onCrash = null) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;

    // Ultra-fast broadphase circle rejection
    const maxR = a.boundingRadius + b.boundingRadius;
    if (dx * dx + dz * dz >= maxR * maxR) return;

    const sinA = Math.sin(a.yaw);
    const cosA = Math.cos(a.yaw);
    const sinB = Math.sin(b.yaw);
    const cosB = Math.cos(b.yaw);

    // Local orthonormal axes: Forward = (sin, cos), Right = (cos, -sin)
    const aFx = sinA, aFz = cosA;
    const aRx = cosA, aRz = -sinA;
    const bFx = sinB, bFz = cosB;
    const bRx = cosB, bRz = -sinB;

    let minOverlap = Infinity;
    let bestNx = 0;
    let bestNz = 0;

    // Test the 4 SAT separating axes (zero heap allocations!)
    for (let axisIdx = 0; axisIdx < 4; axisIdx++) {
      let ux, uz;
      if (axisIdx === 0) { ux = aRx; uz = aRz; }
      else if (axisIdx === 1) { ux = aFx; uz = aFz; }
      else if (axisIdx === 2) { ux = bRx; uz = bRz; }
      else { ux = bFx; uz = bFz; }

      const projA =
        Math.abs(ux * aRx + uz * aRz) * a.halfW +
        Math.abs(ux * aFx + uz * aFz) * a.halfL;
      const projB =
        Math.abs(ux * bRx + uz * bRz) * b.halfW +
        Math.abs(ux * bFx + uz * bFz) * b.halfL;

      const centerDot = dx * ux + dz * uz;
      const overlap = projA + projB - Math.abs(centerDot);
      if (overlap <= 0) return; // Separating axis found -> no collision!

      if (overlap < minOverlap) {
        minOverlap = overlap;
        const sign = centerDot >= 0 ? 1 : -1;
        bestNx = ux * sign;
        bestNz = uz * sign;
      }
    }

    const invMassA = a.exploded ? 0.05 : 1 / a.spec.mass;
    const invMassB = b.exploded ? 0.05 : 1 / b.spec.mass;
    const invMassSum = invMassA + invMassB;
    if (invMassSum <= 0) return;

    // 1. Positional separation (with tiny slop to eliminate micro-jitter)
    const correction = Math.max(0, minOverlap - 0.01) * 0.92;
    const ratioA = invMassA / invMassSum;
    const ratioB = invMassB / invMassSum;

    a.x -= bestNx * correction * ratioA;
    a.z -= bestNz * correction * ratioA;
    b.x += bestNx * correction * ratioB;
    b.z += bestNz * correction * ratioB;

    // Sync mesh transforms immediately so cars never visually overlap for a frame
    a.mesh.position.set(a.x, a.y, a.z);
    b.mesh.position.set(b.x, b.y, b.z);

    // 2. Relative velocity along collision normal
    const rvx = b.vx - a.vx;
    const rvz = b.vz - a.vz;
    const velAlongNormal = rvx * bestNx + rvz * bestNz;
    if (velAlongNormal > 0) return;

    // Realistic metallic crunch restitution (0.28)
    const restitution = 0.28;
    const jNormal = (-(1 + restitution) * velAlongNormal) / invMassSum;

    a.vx -= jNormal * invMassA * bestNx;
    a.vz -= jNormal * invMassA * bestNz;
    b.vx += jNormal * invMassB * bestNx;
    b.vz += jNormal * invMassB * bestNz;

    // 3. Tangential friction impulse (realistic metal-on-metal side-swipes)
    const tx = -bestNz;
    const tz = bestNx;
    const velAlongTangent = rvx * tx + rvz * tz;
    const jTangent = Math.max(-jNormal * 0.28, Math.min(jNormal * 0.28, -velAlongTangent / invMassSum));
    a.vx -= jTangent * invMassA * tx;
    a.vz -= jTangent * invMassA * tz;
    b.vx += jTangent * invMassB * tx;
    b.vz += jTangent * invMassB * tz;

    // 4. Realistic corner spin torque (PIT maneuver feel!)
    const contactX = a.x + dx * ratioA;
    const contactZ = a.z + dz * ratioA;
    const rAx = contactX - a.x;
    const rAz = contactZ - a.z;
    const rBx = contactX - b.x;
    const rBz = contactZ - b.z;
    const impX = bestNx * jNormal;
    const impZ = bestNz * jNormal;

    const torqueA = (rAx * -impZ - rAz * -impX) * invMassA * 0.14;
    const torqueB = (rBx * impZ - rBz * impX) * invMassB * 0.14;
    a.angularVel = Math.max(-3.2, Math.min(3.2, a.angularVel + torqueA));
    b.angularVel = Math.max(-3.2, Math.min(3.2, b.angularVel + torqueB));

    // Sync scalar speeds so HUD & physics stay coherent immediately
    a.speed = a.vx * aFx + a.vz * aFz;
    b.speed = b.vx * bFx + b.vz * bFz;

    // 5. Impact damage & FX
    const impactSpeed = -velAlongNormal;
    if (impactSpeed > 7.5) {
      const dmg = (impactSpeed - 6.2) * 1.75;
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
