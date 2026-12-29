import * as THREE from 'three';
import { NITRO_CONFIG } from '../config/constants.js';
import { HUMAN_GEO, HUMAN_FACES } from './CharacterMeshLib.js';
import { getGroundHeight, STUNT_RAMPS } from '../world/CityBuilder.js';

/**
 * 7 High-Detail Sculpted Argentine Vehicles (BAIRES: SIN LEY v3.0):
 * - True transparent glass windows (`opacity: 0.34`) over open-pillar 3D cabins
 *   with visible seats, dashboard, glowing gauges, steering wheel, and seated driver!
 * - Real visual bodywork damage (popped/crumpled hood, bent bumpers, cracked windshield,
 *   shattered headlight, metal sparks & dark engine smoke; fully repaired at Taller El Ruso).
 * - NEW Motorcycle (`moto` — Moto Urbana 150cc) with banking lean physics, handlebars & rider!
 * - Upgraded suspension pitch/roll physics + volumetric headlight beams & rear brake light glow!
 */
export const VEHICLE_SPECS = {
  sedan: {
    name: 'Sedán Clásico (Falcon / 504)',
    width: 1.98,
    length: 4.68,
    height: 1.48,
    maxSpeed: 21.5,
    accel: 12.5,
    brake: 24,
    turnRate: 2.25,
    driftGrip: 2.6,
    grip: 7.8,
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
    maxSpeed: 23.0,
    accel: 14.5,
    brake: 26,
    turnRate: 2.55,
    driftGrip: 2.4,
    grip: 8.5,
    mass: 1.05,
    maxHp: 125,
    plate: 'TAX 201',
    colors: [0x12141a]
  },
  suv: {
    name: 'SUV 4×4 (SW4 / Cherokee)',
    width: 2.12,
    length: 4.86,
    height: 1.84,
    maxSpeed: 22.0,
    accel: 13.0,
    brake: 24,
    turnRate: 2.1,
    driftGrip: 2.8,
    grip: 7.4,
    mass: 1.95,
    maxHp: 215,
    plate: 'SUV 404',
    colors: [0x1c2530, 0x2c4034, 0x5c2426, 0x525a66, 0x6b5c44]
  },
  sport: {
    name: 'Deportivo Tuned',
    width: 2.1,
    length: 4.58,
    height: 1.24,
    maxSpeed: 30.5,
    accel: 20.5,
    brake: 32,
    turnRate: 2.85,
    driftGrip: 1.85,
    grip: 9.0,
    mass: 1.0,
    maxHp: 115,
    plate: 'GTI 999',
    colors: [0xc91e2b, 0x1855c4, 0xd97d16]
  },
  police: {
    name: 'Patrullero FPF',
    width: 2.02,
    length: 4.72,
    height: 1.5,
    maxSpeed: 24.5,
    accel: 15.8,
    brake: 28,
    turnRate: 2.45,
    driftGrip: 2.3,
    grip: 8.2,
    mass: 1.4,
    maxHp: 150,
    plate: 'FPF 911',
    colors: [0xe6ebf2]
  },
  pickup: {
    name: 'Camioneta F100 / Utilitario',
    width: 2.18,
    length: 5.14,
    height: 1.82,
    maxSpeed: 19.5,
    accel: 11.2,
    brake: 22,
    turnRate: 1.95,
    driftGrip: 2.8,
    grip: 7.0,
    mass: 2.15,
    maxHp: 215,
    plate: 'F10 404',
    colors: [0x783822, 0x334b60, 0x5d5c4e, 0x264230]
  },
  compacto: {
    name: 'Compacto Urbano (Gol / 206)',
    width: 1.78,
    length: 3.72,
    height: 1.42,
    maxSpeed: 23.5,
    accel: 15.8,
    brake: 28,
    turnRate: 2.95,
    driftGrip: 2.2,
    grip: 9.2,
    mass: 0.88,
    maxHp: 118,
    plate: 'GOL 206',
    colors: [0xb82228, 0x1e4d8c, 0xc8ccd4, 0x266346, 0xd4961a, 0x242832]
  },
  camion: {
    name: 'Camión Repartidor (MB 1114 / Cargo)',
    width: 2.38,
    length: 7.45,
    height: 3.05,
    maxSpeed: 16.5,
    accel: 8.8,
    brake: 19,
    turnRate: 1.65,
    driftGrip: 3.2,
    grip: 7.6,
    mass: 3.4,
    maxHp: 310,
    plate: 'CAR 114',
    colors: [0x1d4a7a, 0xa82424, 0xd9dce2, 0x2a5438, 0xc47d1e]
  },
  colectivo: {
    name: 'Colectivo Porteño (Línea 60)',
    width: 2.46,
    length: 8.95,
    height: 2.98,
    maxSpeed: 15.5,
    accel: 8.5,
    brake: 18,
    turnRate: 1.55,
    driftGrip: 3.4,
    grip: 7.8,
    mass: 3.5,
    maxHp: 300,
    plate: 'COL 060',
    colors: [0xe8e9e3]
  },
  moto: {
    name: 'Moto Urbana 150cc (CG Porteña)',
    width: 0.88,
    length: 2.24,
    height: 1.18,
    maxSpeed: 27.0,
    accel: 21.0,
    brake: 30,
    turnRate: 3.15,
    driftGrip: 3.0,
    grip: 9.8,
    mass: 0.42,
    maxHp: 75,
    plate: 'MOT 150',
    isMoto: true,
    colors: [0xb81d24, 0x1a1e26, 0x1b4e8c, 0xd47d17]
  },
  ambulance: {
    name: 'Ambulancia SAME 107',
    width: 2.16,
    length: 5.5,
    height: 2.38,
    maxSpeed: 21.0,
    accel: 13.0,
    brake: 24,
    turnRate: 2.15,
    driftGrip: 2.8,
    grip: 7.8,
    mass: 1.85,
    maxHp: 185,
    plate: 'SAM 107',
    colors: [0xf0f3f7]
  },
  firetruck: {
    name: 'Autobomba Bomberos (100)',
    width: 2.42,
    length: 7.45,
    height: 2.85,
    maxSpeed: 18.0,
    accel: 10.2,
    brake: 20,
    turnRate: 1.75,
    driftGrip: 3.1,
    grip: 7.5,
    mass: 3.15,
    maxHp: 290,
    plate: 'BOM 100',
    colors: [0xc41a1a]
  }
};

const RESPRAY_PALETTE = [0x1c4b82, 0x9e212a, 0x215c3c, 0xc97b18, 0x454d59, 0x542c6b, 0x1b666b];

// 5-speed progressive transmission curves (snappy low-gear launch + true speed ceilings)
const GEAR_TOP = [0, 0.30, 0.54, 0.74, 0.89, 1.0];
const GEAR_FLOOR = [0, 0.0, 0.24, 0.48, 0.68, 0.84];
const GEAR_DOWN = [0, 0.0, 0.22, 0.45, 0.65, 0.80];
const GEAR_DURATION = [0, 1.0, 1.5, 2.0, 3.0, 5.0];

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
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  extrudedGeoCache.set(key, geo);
  SHARED_GEOS.add(geo);
  return geo;
}

const SHARED_GEOS = new Set(Object.values(HUMAN_GEO));
const SHARED_MATS = new Set();
for (const faceGroup of Object.values(HUMAN_FACES)) {
  if (Array.isArray(faceGroup)) {
    for (const m of faceGroup) SHARED_MATS.add(m);
  } else if (faceGroup) {
    SHARED_MATS.add(faceGroup);
  }
}

// Shared wheel & brake disc geometries
const TIRE_GEO = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 18);
TIRE_GEO.rotateZ(Math.PI / 2);
const BUS_TIRE_GEO = new THREE.CylinderGeometry(0.48, 0.48, 0.34, 18);
BUS_TIRE_GEO.rotateZ(Math.PI / 2);
const MOTO_TIRE_GEO = new THREE.CylinderGeometry(0.34, 0.34, 0.14, 18);
MOTO_TIRE_GEO.rotateZ(Math.PI / 2);
const RIM_DISK_GEO = new THREE.CylinderGeometry(0.24, 0.24, 0.3, 14);
RIM_DISK_GEO.rotateZ(Math.PI / 2);
const BUS_RIM_GEO = new THREE.CylinderGeometry(0.3, 0.3, 0.36, 14);
BUS_RIM_GEO.rotateZ(Math.PI / 2);
const MOTO_RIM_GEO = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14);
MOTO_RIM_GEO.rotateZ(Math.PI / 2);
const SPOKE_GEO = new THREE.BoxGeometry(0.32, 0.42, 0.065);
const MOTO_SPOKE_GEO = new THREE.BoxGeometry(0.17, 0.44, 0.035);
const ARCH_GEO = new THREE.TorusGeometry(0.44, 0.06, 8, 14, Math.PI);
ARCH_GEO.rotateY(Math.PI / 2);

const WHEEL_MAT = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9 });
const RIM_MAT = new THREE.MeshStandardMaterial({ color: 0xc2cad6, metalness: 0.85, roughness: 0.22 });
const RIM_INNER_MAT = new THREE.MeshStandardMaterial({ color: 0x262b33, metalness: 0.6, roughness: 0.5 });
const CALIPER_RED_MAT = new THREE.MeshStandardMaterial({ color: 0xb52424, metalness: 0.4, roughness: 0.4 });
const CHROME_MAT = new THREE.MeshStandardMaterial({ color: 0xd8dfe8, metalness: 0.9, roughness: 0.16 });
const DARK_TRIM_MAT = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.62, metalness: 0.28 });

// TRUE TRANSPARENT AUTO GLASS so you can see the interior cabin & driver inside!
const CLEAR_GLASS_MAT = new THREE.MeshPhysicalMaterial({
  color: 0x8cb8d6,
  metalness: 0.12,
  roughness: 0.07,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
  side: THREE.DoubleSide
});

let crackedGlassMatCache = null;
function getCrackedGlassMat() {
  if (crackedGlassMatCache) return crackedGlassMatCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(130, 175, 205, 0.32)';
  ctx.fillRect(0, 0, 256, 128);
  // Spiderweb impact crack on windshield
  const cx = 164;
  const cy = 62;
  ctx.strokeStyle = 'rgba(240, 248, 255, 0.88)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (i % 2) * 0.14;
    const r = 24 + (i % 3) * 26;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
  }
  for (const rad of [14, 30, 48]) {
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  crackedGlassMatCache = new THREE.MeshPhysicalMaterial({
    map: tex,
    color: 0xaad0e8,
    roughness: 0.18,
    metalness: 0.1,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  SHARED_MATS.add(crackedGlassMatCache);
  return crackedGlassMatCache;
}

const INTERIOR_SEAT_MAT = new THREE.MeshStandardMaterial({ color: 0x262932, roughness: 0.85 });
const DASH_GAUGE_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.35, 0.72) });
const BADGE_BLUE_MAT = new THREE.MeshStandardMaterial({ color: 0x1b4d8a, metalness: 0.65, roughness: 0.25 });
const REVERSE_WHITE_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.4, 1.35) });
const REVERSE_OFF_MAT = new THREE.MeshStandardMaterial({ color: 0x62666e, roughness: 0.4 });
const BROKEN_LIGHT_MAT = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.9 });

const HEADLIGHT_HDR_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.05, 1.55) });
const HEADLIGHT_OFF_MAT = new THREE.MeshStandardMaterial({ color: 0x767c84, roughness: 0.35 });
const TURN_AMBER_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.88, 0.18) });
const TAILLIGHT_HDR_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.65, 0.2, 0.16) });
const BRAKELIGHT_HDR_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.1, 0.3, 0.22) });

const NITRO_FLAME_GEO = new THREE.ConeGeometry(0.18, 1.35, 10);
NITRO_FLAME_GEO.rotateX(-Math.PI / 2);
const NITRO_FLAME_MAT = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0.45, 1.6, 3.2),
  transparent: true,
  opacity: 0.88
});

function buildExactQuadGeo(p0, p1, p2, p3) {
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    p0[0], p0[1], p0[2],
    p1[0], p1[1], p1[2],
    p2[0], p2[1], p2[2],
    p0[0], p0[1], p0[2],
    p2[0], p2[1], p2[2],
    p3[0], p3[1], p3[2]
  ]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

let sharedGlowPoolTex = null;
function getLightPoolTex() {
  if (sharedGlowPoolTex) return sharedGlowPoolTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.42)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  sharedGlowPoolTex = new THREE.CanvasTexture(c);
  return sharedGlowPoolTex;
}

const ROAD_BEAM_POOL_GEO = new THREE.PlaneGeometry(5.6, 13.5);
ROAD_BEAM_POOL_GEO.rotateX(-Math.PI / 2);
const ROAD_BEAM_POOL_MAT = new THREE.MeshBasicMaterial({
  map: getLightPoolTex(),
  color: 0xffe8b0,
  transparent: true,
  opacity: 0.22,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});

const REAR_GLOW_POOL_GEO = new THREE.PlaneGeometry(4.4, 5.2);
REAR_GLOW_POOL_GEO.rotateX(-Math.PI / 2);

const SMOKE_GEO = new THREE.DodecahedronGeometry(0.46, 0);
const SPARK_GEO = new THREE.BoxGeometry(0.11, 0.11, 0.11);
const SPARK_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 2.1, 0.5) });
const FIRE_CONE_GEO = new THREE.ConeGeometry(0.36, 1.25, 7);
const EXPLOSION_SPHERE_GEO = new THREE.SphereGeometry(1.0, 12, 10);
const FIRE_OUTER_MAT = new THREE.MeshBasicMaterial({
  color: new THREE.Color(3.4, 1.15, 0.16),
  transparent: true,
  opacity: 0.9
});
const FIRE_INNER_MAT = new THREE.MeshBasicMaterial({
  color: new THREE.Color(3.8, 2.4, 0.55),
  transparent: true,
  opacity: 0.95
});
const CHARRED_MAT = new THREE.MeshStandardMaterial({
  color: 0x0e0f12,
  roughness: 0.98,
  metalness: 0.12
});

const DRIVER_SKIN_MAT = new THREE.MeshStandardMaterial({ color: 0xd1a380, roughness: 0.72 });
const DRIVER_HAIR_MAT = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.88 });
const DRIVER_PLAYER_JACKET_MAT = new THREE.MeshStandardMaterial({ color: 0x6e4124, roughness: 0.48 });
const DRIVER_COP_MAT = new THREE.MeshStandardMaterial({ color: 0x192b4c, roughness: 0.55 });
const DRIVER_CIV_MAT = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.65 });
const HELMET_MAT = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.26, metalness: 0.45 });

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
  SHARED_MATS.add(sharedShadowMat);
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
  SHARED_MATS.add(mat);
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
  SHARED_MATS.add(busMarqueeMat);
  return busMarqueeMat;
}

// Register all module-level shared geometries & materials so dispose() never touches them
for (const g of [
  TIRE_GEO, BUS_TIRE_GEO, MOTO_TIRE_GEO,
  RIM_DISK_GEO, BUS_RIM_GEO, MOTO_RIM_GEO,
  SPOKE_GEO, MOTO_SPOKE_GEO, ARCH_GEO,
  NITRO_FLAME_GEO, ROAD_BEAM_POOL_GEO, REAR_GLOW_POOL_GEO,
  SMOKE_GEO, SPARK_GEO, FIRE_CONE_GEO, EXPLOSION_SPHERE_GEO
]) {
  SHARED_GEOS.add(g);
}
for (const m of [
  WHEEL_MAT, RIM_MAT, RIM_INNER_MAT, CALIPER_RED_MAT, CHROME_MAT, DARK_TRIM_MAT,
  CLEAR_GLASS_MAT, INTERIOR_SEAT_MAT, DASH_GAUGE_MAT, BADGE_BLUE_MAT,
  REVERSE_WHITE_MAT, REVERSE_OFF_MAT, BROKEN_LIGHT_MAT,
  HEADLIGHT_HDR_MAT, HEADLIGHT_OFF_MAT, TURN_AMBER_MAT,
  TAILLIGHT_HDR_MAT, BRAKELIGHT_HDR_MAT, NITRO_FLAME_MAT,
  ROAD_BEAM_POOL_MAT, SPARK_MAT, FIRE_OUTER_MAT, FIRE_INNER_MAT, CHARRED_MAT,
  DRIVER_SKIN_MAT, DRIVER_HAIR_MAT, DRIVER_PLAYER_JACKET_MAT,
  DRIVER_COP_MAT, DRIVER_CIV_MAT, HELMET_MAT
]) {
  SHARED_MATS.add(m);
}

// Fixed module-level object pools for smoke & spark particles (zero runtime GPU allocations!)
const MAX_SMOKE_POOL = 48;
const MAX_SPARK_POOL = 64;
const SMOKE_POOL = [];
const SPARK_POOL = [];

function acquireSmokeParticle(scene) {
  for (let i = 0; i < SMOKE_POOL.length; i++) {
    if (!SMOKE_POOL[i].active) {
      const slot = SMOKE_POOL[i];
      if (slot.mesh.parent !== scene) scene.add(slot.mesh);
      slot.active = true;
      return slot;
    }
  }
  if (SMOKE_POOL.length >= MAX_SMOKE_POOL) return null;
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.5,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(SMOKE_GEO, mat);
  mesh.visible = false;
  scene.add(mesh);
  const slot = { mesh, active: true, life: 0, maxLife: 0.7 };
  SMOKE_POOL.push(slot);
  return slot;
}

function acquireSparkParticle(scene) {
  for (let i = 0; i < SPARK_POOL.length; i++) {
    if (!SPARK_POOL[i].active) {
      const slot = SPARK_POOL[i];
      if (slot.mesh.parent !== scene) scene.add(slot.mesh);
      slot.active = true;
      return slot;
    }
  }
  if (SPARK_POOL.length >= MAX_SPARK_POOL) return null;
  const mesh = new THREE.Mesh(SPARK_GEO, SPARK_MAT);
  mesh.visible = false;
  scene.add(mesh);
  const slot = { mesh, active: true, vx: 0, vy: 0, vz: 0, spin: 0, life: 0 };
  SPARK_POOL.push(slot);
  return slot;
}

export class Vehicle {
  constructor(scene, type = 'sedan', x = 0, z = 0, yaw = 0, colorOverride = null) {
    this.scene = scene;
    this.type = type;
    const baseSpec = VEHICLE_SPECS[type] || VEHICLE_SPECS.sedan;
    this.spec = { ...baseSpec };

    this.x = x;
    this.z = z;
    this._lastGroundY = getGroundHeight(x, z);
    this.y = this._lastGroundY + 0.04;
    this.yaw = yaw;
    this.vx = 0;
    this.vz = 0;
    this.speed = 0;
    this.angularVel = 0;

    // Smooth suspension & motorcycle lean physics
    this.pitchAngle = 0;
    this.rollAngle = 0;
    this.bounceY = 0;
    this.bounceVel = 0;
    this.steerVisual = 0;
    this.isBraking = false;
    this.isReversing = false;

    // 5-speed transmission & RPM state
    this.gear = 1; // -1 = Reverse, 0 = Neutral, 1..5 = forward gears
    this.rpm = 0.14; // normalized 0.12 (idle) .. 1.0 (redline)
    this.shiftTimer = 0; // clutch cut duration during upshift/downshift
    this.gearTime = 0; // time spent pulling in current gear (1s -> 1.5s -> 2s -> 2s)
    this.justShifted = 0; // 1 = upshift, -1 = downshift
    this.justPoppedTire = false;

    // Stunt ramp & airborne jump physics state (F7)
    this.vy = 0;
    this.airborne = false;
    this.airTime = 0;
    this.jumpStartX = 0;
    this.jumpStartZ = 0;
    this.lastRampName = '';

    this.halfW = this.spec.width * 0.5;
    this.halfL = this.spec.length * 0.5;
    this.boundingRadius = Math.hypot(this.halfW, this.halfL);

    this.hp = this.spec.maxHp;
    this.maxHp = this.spec.maxHp;
    this.frontDamage = 0; // 0..1 visual crumple
    this.rearDamage = 0;  // 0..1 visual crumple
    this.sideDamage = 0;  // 0..1 visual dents
    this.tuned = false;
    this.nitro = NITRO_CONFIG.MAX;
    this.isNitroActive = false;

    this.exploded = false;
    this.wreckAge = 0;
    this.isOnFire = false;
    this.burnTimer = 0;
    this.postExplodeFireTimer = 0;
    this._pendingExplodeCb = null;
    this.fireGroup = null;
    this.fireFlames = [];
    this.driver = null;
    this.isTraffic = false;
    this.isPolice = type === 'police';
    this.isMoto = !!this.spec.isMoto;
    this.flatTires = this.isMoto ? [false, false] : [false, false, false, false];
    this.flatTireCount = 0;
    this.sirenActive = false;
    this.sirenPhase = Math.random() * 6;
    this.isDrifting = false;
    this.missionTag = null;
    this.lastImpactTime = 0;

    // Dedicated Motorcycle Lean, Wheelie, Laid-Down Skid & Rider Ejection State!
    this.motoLean = 0;
    this.motoLaidDown = false;
    this.motoLaySide = 1;
    this.motoLayTimer = 0;
    this.riderEjected = false;
    this.beingJacked = false;

    const palette = this.spec.colors;
    this.bodyColor = colorOverride ?? palette[Math.floor(Math.random() * palette.length)];

    this.wheels = [];
    this.frontWheels = [];
    this.wheelSusp = [];
    this.taillights = [];
    this.reverseLights = [];
    this.headlightLenses = [];
    this.headlightBeams = [];
    this.roadLightPool = null;
    this.rearLightPool = null;
    this.rearPoolMat = null;

    // Deformable bodywork parts
    this.bodyPivot = null;
    this.hoodGroup = null;
    this.frontBumper = null;
    this.rearBumper = null;
    this.windshieldMesh = null;
    this.dentPatches = [];
    this.driverMesh = null;
    this.driverTorso = null;
    this.driverDoorPivot = null;
    this.doorOpenAmount = 0;
    this.doorOpenTarget = 0;
    this.motoHandlebar = null;

    this.sirenPointLight = null;
    this.nitroFlame = null;
    this.smokeParticles = [];
    this.sparkParticles = [];
    this.smokeTimer = 0;
    this.explosionMesh = null;
    this.explosionTimer = 0;

    this.mesh = this._buildMesh();
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
    this.scene.add(this.mesh);

    // Record per-instance geometries & materials before explode() can overwrite obj.material
    this._ownedGeos = new Set();
    this._ownedMats = new Set();
    this.mesh.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.geometry && !SHARED_GEOS.has(obj.geometry)) {
        this._ownedGeos.add(obj.geometry);
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !SHARED_MATS.has(m)) this._ownedMats.add(m);
        }
      }
    });
    for (const m of [this.bodyMat, this.rearPoolMat, this.sirenRedMat, this.sirenBlueMat]) {
      if (m && !SHARED_MATS.has(m)) this._ownedMats.add(m);
    }
  }

  applyRespray() {
    this.hp = this.maxHp;
    this.frontDamage = 0;
    this.rearDamage = 0;
    this.sideDamage = 0;
    this.flatTires.fill(false);
    this.flatTireCount = 0;
    this.nitro = NITRO_CONFIG.MAX;
    if (this.type !== 'taxi' && this.type !== 'police' && this.type !== 'colectivo' && this.type !== 'ambulance' && this.type !== 'firetruck') {
      const next = RESPRAY_PALETTE[Math.floor(Math.random() * RESPRAY_PALETTE.length)];
      this.bodyColor = next;
      this.bodyMat.color.setHex(next);
    }
    this._updateDamageVisuals();
  }

  applyTuning() {
    if (this.tuned) return false;
    this.tuned = true;
    this.spec.maxSpeed = Math.round(this.spec.maxSpeed * 1.24);
    this.spec.accel = Math.round(this.spec.accel * 1.3);
    this.maxHp = Math.round(this.maxHp * 1.6);
    this.hp = this.maxHp;
    this.frontDamage = 0;
    this.rearDamage = 0;
    this.sideDamage = 0;
    this.flatTires.fill(false);
    this.flatTireCount = 0;
    this.nitro = NITRO_CONFIG.MAX;
    this._updateDamageVisuals();
    return true;
  }

  punctureTireAt(hitX, hitZ) {
    if (this.exploded || this.wheelSusp.length === 0) return false;
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);
    let bestIdx = -1;
    let bestDistSq = 1.25 * 1.25;
    let bestWx = this.x;
    let bestWz = this.z;

    for (let i = 0; i < this.wheelSusp.length; i++) {
      const ws = this.wheelSusp[i];
      const wx = this.x + ws.lx * cosY + ws.lz * sinY;
      const wz = this.z - ws.lx * sinY + ws.lz * cosY;
      const dx = hitX - wx;
      const dz = hitZ - wz;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
        bestWx = wx;
        bestWz = wz;
      }
    }

    if (bestIdx >= 0 && !this.flatTires[bestIdx]) {
      this.flatTires[bestIdx] = true;
      this.flatTireCount++;
      this.justPoppedTire = true;
      this.bounceVel -= 1.2;
      this._spawnSparks(8, bestWx, bestWz);
      return true;
    }
    return false;
  }

  _buildMesh() {
    const g = new THREE.Group();
    const w = this.spec.width;
    const l = this.spec.length;

    const isGlossy = this.type === 'sport' || this.isMoto || this.type === 'compacto';
    const isWorkTruck = this.type === 'pickup' || this.type === 'camion';
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: this.bodyColor,
      roughness: isGlossy ? 0.22 : isWorkTruck ? 0.38 : 0.30,
      metalness: isGlossy ? 0.56 : isWorkTruck ? 0.26 : 0.36,
      clearcoat: isGlossy ? 0.88 : isWorkTruck ? 0.42 : 0.72,
      clearcoatRoughness: isGlossy ? 0.12 : 0.20,
      envMapIntensity: 1.08
    });

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(w * (this.isMoto ? 1.85 : 1.48), l * 1.22),
      getVehicleShadowMat()
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.03;
    g.add(shadowPlane);

    // Body pivot handles suspension pitch/roll/bounce independently of ground shadow & road pools!
    this.bodyPivot = new THREE.Group();
    g.add(this.bodyPivot);

    if (this.isMoto) {
      this._buildMotoBody(this.bodyPivot, w, l);
    } else if (this.type === 'colectivo') {
      this._buildColectivoBody(this.bodyPivot, w, l);
    } else if (this.type === 'ambulance') {
      this._buildAmbulanceBody(this.bodyPivot, w, l);
    } else if (this.type === 'firetruck') {
      this._buildFiretruckBody(this.bodyPivot, w, l);
    } else if (this.type === 'pickup') {
      this._buildPickupBody(this.bodyPivot, w, l);
    } else if (this.type === 'compacto') {
      this._buildCompactoBody(this.bodyPivot, w, l);
    } else if (this.type === 'camion') {
      this._buildCamionBody(this.bodyPivot, w, l);
    } else if (this.type === 'suv') {
      this._buildSuvBody(this.bodyPivot, w, l);
    } else if (this.type === 'sport') {
      this._buildSportBody(this.bodyPivot, w, l);
    } else {
      this._buildSedanStyleBody(this.bodyPivot, w, l);
    }

    // Road headlight illumination pool & rear brake-light asphalt glow pool!
    this.roadLightPool = new THREE.Mesh(ROAD_BEAM_POOL_GEO, ROAD_BEAM_POOL_MAT);
    this.roadLightPool.position.set(0, 0.06, l * 0.5 + 6.4);
    this.roadLightPool.scale.set(this.isMoto ? 0.62 : 1.0, 1, this.isMoto ? 0.72 : 1.0);
    g.add(this.roadLightPool);

    this.rearPoolMat = new THREE.MeshBasicMaterial({
      map: getLightPoolTex(),
      color: 0xff2820,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.rearLightPool = new THREE.Mesh(REAR_GLOW_POOL_GEO, this.rearPoolMat);
    this.rearLightPool.position.set(0, 0.06, -l * 0.5 - 2.2);
    this.rearLightPool.scale.set(this.isMoto ? 0.55 : 1.0, 1, this.isMoto ? 0.65 : 1.0);
    g.add(this.rearLightPool);

    // Nitro exhaust flame
    this.nitroFlame = new THREE.Mesh(NITRO_FLAME_GEO, NITRO_FLAME_MAT);
    this.nitroFlame.position.set(this.isMoto ? 0.24 : -w * 0.28, 0.36, -l * 0.5 - 0.68);
    this.nitroFlame.visible = false;
    this.bodyPivot.add(this.nitroFlame);

    if (!this.isMoto) {
      this._addStandardLightsAndWheels(this.bodyPivot, w, l);
    }

    return g;
  }

  _buildSeatedDriver(x, y, z, isBiker = false) {
    // True 1:1 human-scale sculpted driver/biker using CharacterMeshLib (zero ugly stubby blocks!)
    const dg = new THREE.Group();
    dg.position.set(x, isBiker ? 0.84 : y - 0.34, z);
    if (!isBiker) dg.scale.setScalar(0.88);

    const torsoMat = this.isPolice ? DRIVER_COP_MAT : DRIVER_CIV_MAT;
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e2836, roughness: 0.85 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.78 });

    const upper = new THREE.Group();
    if (isBiker) upper.rotation.x = 0.28;
    dg.add(upper);

    const torso = new THREE.Mesh(HUMAN_GEO.maleTorso, torsoMat);
    torso.castShadow = true;
    this.driverTorso = torso;
    upper.add(torso);

    const neck = new THREE.Mesh(HUMAN_GEO.neck, DRIVER_SKIN_MAT);
    neck.position.y = 0.71;
    const head = new THREE.Mesh(HUMAN_GEO.head, HUMAN_FACES.maleYoung[0]);
    head.position.y = 0.87;
    upper.add(neck, head);

    if (!isBiker) {
      const hair = new THREE.Mesh(HUMAN_GEO.hairShort, DRIVER_HAIR_MAT);
      hair.position.set(0, 0.885, -0.01);
      upper.add(hair);
    } else {
      // Sleek rounded motorcycle helmet + dark curved visor at true head scale!
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.162, 16, 12), HELMET_MAT);
      helmet.scale.set(0.95, 1.04, 1.04);
      helmet.position.set(0, 0.88, -0.005);
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.158, 0.158, 0.095, 14, 1, true, -0.95, 1.9),
        CLEAR_GLASS_MAT
      );
      visor.position.set(0, 0.885, 0.015);
      upper.add(helmet, visor);

      // True 2-segment biker arms gripping handlebars + straddling legs on footpegs!
      for (const side of [-1, 1]) {
        const sh = new THREE.Group();
        sh.position.set(side * 0.22, 0.55, 0);
        sh.rotation.set(-1.14, 0, side * 0.08);
        const uArm = new THREE.Mesh(HUMAN_GEO.upperArm, torsoMat);
        const elbow = new THREE.Group();
        elbow.position.y = -0.27;
        elbow.rotation.x = -0.28;
        const lArm = new THREE.Mesh(HUMAN_GEO.forearm, torsoMat);
        const hand = new THREE.Mesh(HUMAN_GEO.hand, DRIVER_SKIN_MAT);
        hand.position.y = -0.27;
        elbow.add(lArm, hand);
        sh.add(uArm, elbow);
        upper.add(sh);

        const hip = new THREE.Group();
        hip.position.set(side * 0.12, 0.06, 0.02);
        hip.rotation.set(-0.56, 0, side * 0.24);
        const thigh = new THREE.Mesh(HUMAN_GEO.thigh, pantsMat);
        const knee = new THREE.Group();
        knee.position.y = -0.41;
        knee.rotation.x = 1.04;
        const calf = new THREE.Mesh(HUMAN_GEO.calf, pantsMat);
        const shoe = new THREE.Mesh(HUMAN_GEO.shoe, bootMat);
        shoe.position.set(0, -0.405, 0.055);
        knee.add(calf, shoe);
        hip.add(thigh, knee);
        dg.add(hip);
      }
    }

    this.driverMesh = dg;
    return dg;
  }

  _addStandardLightsAndWheels(g, w, l) {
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
      this.headlightLenses.push(lens);
    }

    const tlY = this.type === 'colectivo' ? 0.88 : this.type === 'pickup' ? 0.86 : 0.72;
    const tlZ = -l * 0.5 - 0.02;
    for (const side of [-1, 1]) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.07), DARK_TRIM_MAT);
      bezel.position.set(side * w * 0.31, tlY, tlZ + 0.01);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), TAILLIGHT_HDR_MAT);
      tl.position.set(side * w * 0.35, tlY, tlZ - 0.01);
      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.08), REVERSE_OFF_MAT);
      rev.position.set(side * w * 0.2, tlY, tlZ - 0.01);
      g.add(bezel, tl, rev);
      this.taillights.push(tl);
      this.reverseLights.push(rev);
    }

    // 5-Spoke Alloy Wheels with brake calipers + front steering pivots
    const isBus = this.type === 'colectivo' || this.type === 'camion';
    const tireGeo = isBus ? BUS_TIRE_GEO : TIRE_GEO;
    const rimGeo = isBus ? BUS_RIM_GEO : RIM_DISK_GEO;
    const wy = isBus ? 0.48 : 0.38;
    const wheelOffsets = [
      { pos: [-w * 0.47, wy, l * 0.31], front: true },
      { pos: [w * 0.47, wy, l * 0.31], front: true },
      { pos: [-w * 0.47, wy, -l * 0.31], front: false },
      { pos: [w * 0.47, wy, -l * 0.31], front: false }
    ];
    for (const wo of wheelOffsets) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wo.pos[0], wo.pos[1], wo.pos[2]);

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
      } else if (this.type === 'sport') {
        const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.09), CALIPER_RED_MAT);
        caliper.position.set(0, 0.08, -0.14);
        steerPivot.add(caliper);
      }
      wheelGroup.add(tire, inner, spoke1, spoke2, spoke3);
      steerPivot.add(wheelGroup);
      g.add(steerPivot);
      this.wheels.push(wheelGroup);
      this.wheelSusp.push({
        pivot: steerPivot,
        lx: wo.pos[0],
        lz: wo.pos[2],
        baseY: wo.pos[1],
        offsetY: 0,
        velY: 0,
        lastGround: this._lastGroundY
      });
      if (wo.front) this.frontWheels.push(steerPivot);

      if (!isBus) {
        const arch = new THREE.Mesh(ARCH_GEO, DARK_TRIM_MAT);
        arch.position.set(wo.pos[0] > 0 ? w * 0.49 : -w * 0.49, wy + 0.06, wo.pos[2]);
        g.add(arch);
      }
    }
  }

  /**
   * Builds a true open-pillar greenhouse with TRANSPARENT glass windows so you can see
   * the detailed interior seats, dashboard, gauges, steering wheel, and driver inside!
   */
  _addTransparentCabin(g, w, cabFrontZ, cabRearZ, baseY, roofY, roofMat, addRearSeat = true) {
    const cabW = w * 0.84;
    const roofW = w * 0.74;
    const roofFrontZ = cabFrontZ - 0.56;
    const roofRearZ = cabRearZ + 0.42;
    const roofLen = Math.max(0.8, roofFrontZ - roofRearZ);
    const roofMidZ = (roofFrontZ + roofRearZ) * 0.5;

    // 1. Solid Roof Panel (elevated on thin A/B/C pillars -> cabin interior is truly hollow!)
    const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.085, roofLen), roofMat);
    roofMesh.position.set(0, roofY, roofMidZ);
    roofMesh.castShadow = true;
    g.add(roofMesh);

    // 2. Sculpted A, B, and C Pillars
    const addPillar = (x0, y0, z0, x1, y1, z1, thick = 0.068) => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dy, dz);
      const p = new THREE.Mesh(new THREE.BoxGeometry(thick, len, thick), roofMat);
      p.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
      g.add(p);
    };

    for (const s of [-1, 1]) {
      // Front A-pillar (raked windshield frame)
      addPillar(s * cabW * 0.49, baseY, cabFrontZ, s * roofW * 0.48, roofY, roofFrontZ, 0.065);
      // Center B-pillar
      addPillar(s * cabW * 0.49, baseY, roofMidZ, s * roofW * 0.49, roofY, roofMidZ, 0.072);
      // Rear C-pillar
      addPillar(s * cabW * 0.49, baseY, cabRearZ, s * roofW * 0.48, roofY, roofRearZ, 0.09);
    }

    // 3. Exact Tapered Front Windshield (connected directly to A-pillar corners -> swaps to cracked glass!)
    const hwB = cabW * 0.485;
    const hwT = roofW * 0.475;
    const wsGeo = buildExactQuadGeo(
      [-hwB, baseY, cabFrontZ],
      [hwB, baseY, cabFrontZ],
      [hwT, roofY, roofFrontZ],
      [-hwT, roofY, roofFrontZ]
    );
    const wsMesh = new THREE.Mesh(wsGeo, CLEAR_GLASS_MAT);
    g.add(wsMesh);
    this.windshieldMesh = wsMesh;

    // 4. Exact Tapered Rear Window / Luneta Trasera (connected directly to C-pillar corners -> 100% flush!)
    const rwGeo = buildExactQuadGeo(
      [hwB, baseY, cabRearZ],
      [-hwB, baseY, cabRearZ],
      [-hwT, roofY, roofRearZ],
      [hwT, roofY, roofRearZ]
    );
    const rwMesh = new THREE.Mesh(rwGeo, CLEAR_GLASS_MAT);
    g.add(rwMesh);

    // 5. Exact Flush Trapezoid Left & Right Side Windows (tapered seamlessly along A & C pillars!)
    for (const s of [-1, 1]) {
      const sideGeo = buildExactQuadGeo(
        [s * hwB, baseY, cabRearZ],
        [s * hwB, baseY, cabFrontZ],
        [s * hwT, roofY, roofFrontZ],
        [s * hwT, roofY, roofRearZ]
      );
      g.add(new THREE.Mesh(sideGeo, CLEAR_GLASS_MAT));
    }

    // 6. Detailed Interior Cabin visible right through the glass!
    const cabinFloor = new THREE.Mesh(
      new THREE.BoxGeometry(cabW * 0.9, 0.08, cabFrontZ - cabRearZ),
      DARK_TRIM_MAT
    );
    cabinFloor.position.set(0, baseY - 0.16, (cabFrontZ + cabRearZ) * 0.5);
    g.add(cabinFloor);

    // Dashboard + Glowing Speedometer Cluster + Rearview Mirror + Steering Wheel
    const dash = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.92, 0.22, 0.36), DARK_TRIM_MAT);
    dash.position.set(0, baseY + 0.04, cabFrontZ - 0.24);
    const gauges = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.1), DASH_GAUGE_MAT);
    gauges.position.set(cabW * 0.22, baseY + 0.09, cabFrontZ - 0.43);
    gauges.rotation.y = Math.PI;
    const steering = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 6, 14), DARK_TRIM_MAT);
    steering.position.set(cabW * 0.23, baseY + 0.14, cabFrontZ - 0.48);
    steering.rotation.x = 0.55;
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.04), DARK_TRIM_MAT);
    mirror.position.set(0, roofY - 0.1, roofFrontZ + 0.06);
    g.add(dash, gauges, steering, mirror);

    // Front Bucket Seats + Headrests
    const seatZ = roofMidZ - 0.06;
    for (const sx of [-cabW * 0.23, cabW * 0.23]) {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.44), INTERIOR_SEAT_MAT);
      cushion.position.set(sx, baseY - 0.08, seatZ + 0.15);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.11), INTERIOR_SEAT_MAT);
      back.position.set(sx, baseY + 0.12, seatZ - 0.06);
      back.rotation.x = -0.16;
      const headr = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.09), INTERIOR_SEAT_MAT);
      headr.position.set(sx, baseY + 0.38, seatZ - 0.11);
      g.add(cushion, back, headr);
    }

    if (addRearSeat) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.82, 0.34, 0.16), INTERIOR_SEAT_MAT);
      bench.position.set(0, baseY + 0.08, cabRearZ + 0.34);
      bench.rotation.x = -0.15;
      g.add(bench);
    }

    // Visible seated driver inside the left (Argentine driver side = +X in +Z forward space) seat!
    g.add(this._buildSeatedDriver(cabW * 0.23, baseY - 0.12, seatZ + 0.06, false));

    // Flush-contoured Hinged Driver's Door (hidden seamlessly into body when closed, swings out cleanly on enter/exit!)
    const doorPivot = new THREE.Group();
    const hingeX = w * 0.485;
    const hingeZ = cabFrontZ - 0.06;
    const doorLen = Math.max(0.75, hingeZ - roofMidZ);
    const lowerH = Math.min(0.48, baseY - 0.4);
    doorPivot.position.set(hingeX, baseY, hingeZ);

    const doorSkin = new THREE.Mesh(new THREE.BoxGeometry(0.045, lowerH, doorLen), this.bodyMat);
    doorSkin.position.set(0, -lowerH * 0.5, -doorLen * 0.5);

    // Sloped door window matching the exact A-pillar -> B-pillar taper!
    const dXTop = roofW * 0.475 - hingeX;
    const dXBot = cabW * 0.485 - hingeX;
    const dZTopFront = roofFrontZ - hingeZ;
    const dZTopBack = roofMidZ - hingeZ;
    const dH = roofY - baseY;
    const doorGlassGeo = buildExactQuadGeo(
      [dXBot, 0, -doorLen],
      [dXBot, 0, 0],
      [dXTop, dH, dZTopFront],
      [dXTop, dH, dZTopBack]
    );
    const doorGlass = new THREE.Mesh(doorGlassGeo, CLEAR_GLASS_MAT);

    // Thin top door rail matching roof contour
    const topRailLen = Math.max(0.4, dZTopFront - dZTopBack);
    const doorTopFrame = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, topRailLen), roofMat);
    doorTopFrame.position.set(dXTop, dH, (dZTopFront + dZTopBack) * 0.5);

    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.036, 0.14), CHROME_MAT);
    doorHandle.position.set(0.028, -0.09, -doorLen * 0.78);

    doorPivot.add(doorSkin, doorGlass, doorTopFrame, doorHandle);
    doorPivot.visible = false; // Completely flush with sculpted car silhouette when closed!
    g.add(doorPivot);
    this.driverDoorPivot = doorPivot;
  }

  setDoorOpen(amount) {
    this.doorOpenTarget = Math.max(0, Math.min(1, amount));
  }

  _addDeformableHoodAndDents(g, w, hoodY, frontZ, hoodLen) {
    // Separate hinged hood panel that pops up & crumples on front collisions!
    this.hoodGroup = new THREE.Group();
    const hingeZ = frontZ - hoodLen;
    this.hoodGroup.position.set(0, hoodY, hingeZ);
    const hoodMesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.09, hoodLen), this.bodyMat);
    hoodMesh.position.set(0, 0, hoodLen * 0.5);
    hoodMesh.castShadow = true;
    this.hoodGroup.add(hoodMesh);
    g.add(this.hoodGroup);

    // Subtle metallic scratch/dent decals on sides (revealed as sideDamage rises)
    const dentMat = new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.78, metalness: 0.5 });
    for (const s of [-1, 1]) {
      const dent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.72), dentMat);
      dent.position.set(s * (w * 0.5 + 0.008), 0.72, 0.15);
      dent.visible = false;
      g.add(dent);
      this.dentPatches.push(dent);
    }
  }

  _buildSedanStyleBody(g, w, l) {
    const hl = l * 0.5;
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

    const cabMat =
      this.type === 'taxi'
        ? new THREE.MeshStandardMaterial({ color: 0xf4c41c, roughness: 0.34, metalness: 0.2, envMapIntensity: 0.85 })
        : this.type === 'police'
          ? new THREE.MeshStandardMaterial({ color: 0x152c52, roughness: 0.36, metalness: 0.28, envMapIntensity: 0.85 })
          : this.bodyMat;

    // Open-pillar Transparent Glass Cabin with detailed visible interior & driver!
    this._addTransparentCabin(g, w, hl * 0.42, -hl * 0.56, 0.95, 1.48, cabMat, true);
    this._addDeformableHoodAndDents(g, w, 0.96, hl - 0.14, hl * 0.56);

    // Wipers & antenna
    for (const wx of [-0.28, 0.22]) {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.025), DARK_TRIM_MAT);
      wiper.position.set(wx, 1.01, hl * 0.41);
      wiper.rotation.z = 0.18;
      g.add(wiper);
    }
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.78, 5), CHROME_MAT);
    antenna.position.set(w * 0.44, 1.34, hl * 0.48);
    antenna.rotation.x = -0.18;
    g.add(antenna);

    // Deformable front & rear bumpers
    const bumperMat = this.type === 'sedan' ? CHROME_MAT : DARK_TRIM_MAT;
    this.frontBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.18, 0.22), bumperMat);
    this.frontBumper.position.set(0, 0.42, hl + 0.06);
    this.rearBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.18, 0.22), bumperMat);
    this.rearBumper.position.set(0, 0.42, -hl - 0.06);
    g.add(this.frontBumper, this.rearBumper);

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
      const pushL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.18), DARK_TRIM_MAT);
      pushL.position.set(-0.34, 0.56, hl + 0.16);
      const pushR = pushL.clone();
      pushR.position.x = 0.34;
      const pushMid = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.12), DARK_TRIM_MAT);
      pushMid.position.set(0, 0.68, hl + 0.22);
      g.add(pushL, pushR, pushMid);

      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.03, 0.22, l * 0.88),
        new THREE.MeshStandardMaterial({ color: 0x163970, roughness: 0.42 })
      );
      stripe.position.set(0, 0.7, 0);
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.09, 0.28), DARK_TRIM_MAT);
      barBase.position.set(0, 1.56, -0.05);
      this.sirenRedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.05, 0.05) });
      this.sirenBlueMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.12, 0.4) });
      const redB = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.19, 0.24), this.sirenRedMat);
      redB.position.set(-0.3, 1.68, -0.05);
      const blueB = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.19, 0.24), this.sirenBlueMat);
      blueB.position.set(0.3, 1.68, -0.05);
      this.sirenLightDesc = { x: 0, y: 2.3, z: 0, color: 0xff2222, intensity: 0, distance: 22 };
      g.add(stripe, barBase, redB, blueB);
    }
  }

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

    this._addTransparentCabin(g, w, hl * 0.34, -hl * 0.6, 0.85, 1.3, this.bodyMat, false);
    this._addDeformableHoodAndDents(g, w, 0.84, hl - 0.28, hl * 0.62);

    this.frontBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.1, 0.34), DARK_TRIM_MAT);
    this.frontBumper.position.set(0, 0.28, hl + 0.05);
    this.rearBumper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.16, 0.22), DARK_TRIM_MAT);
    this.rearBumper.position.set(0, 0.32, -hl - 0.04);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, 0.08, 0.38), DARK_TRIM_MAT);
    wing.position.set(0, 1.24, -hl + 0.16);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.18), DARK_TRIM_MAT);
    strutL.position.set(-w * 0.34, 1.04, -hl + 0.16);
    const strutR = strutL.clone();
    strutR.position.x = w * 0.34;
    g.add(this.frontBumper, this.rearBumper, wing, strutL, strutR);

    for (const sx of [-0.34, 0.34]) {
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 8), CHROME_MAT);
      ex.rotation.x = Math.PI / 2;
      ex.position.set(sx, 0.32, -hl - 0.12);
      g.add(ex);
    }

    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf0f4fa, roughness: 0.25 });
    for (const sx of [-0.15, 0.15]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, l * 0.42), stripeMat);
      st.position.set(sx, 0.055, hl * 0.3);
      this.hoodGroup.add(st);
    }
    const plateMat = makePlateMaterial(this.spec.plate);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.22), plateMat);
    plateR.position.set(0, 0.58, -hl - 0.03);
    plateR.rotation.y = Math.PI;
    g.add(plateR);
  }

  _buildPickupBody(g, w, l) {
    const hl = l * 0.5;
    const lowerGeo = buildExtrudedProfile(
      'pickup_lower_v3',
      [
        [-hl, 0.44],
        [hl, 0.44],
        [hl, 1.06],
        [hl - 0.14, 1.14],
        [hl * 0.32, 1.16],
        [-hl, 1.12]
      ],
      w,
      0.07
    );
    const body = new THREE.Mesh(lowerGeo, this.bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    this._addTransparentCabin(g, w, hl * 0.34, -hl * 0.24, 1.14, 1.82, this.bodyMat, false);
    this._addDeformableHoodAndDents(g, w, 1.15, hl - 0.12, hl * 0.6);

    const bed = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.16, hl * 0.72), DARK_TRIM_MAT);
    bed.position.set(0, 1.1, -hl * 0.62);
    const rollTop = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, w * 0.78, 8), CHROME_MAT);
    rollTop.rotation.z = Math.PI / 2;
    rollTop.position.set(0, 1.78, -hl * 0.28);
    this.frontBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.22, 0.24), CHROME_MAT);
    this.frontBumper.position.set(0, 0.5, hl + 0.08);
    this.rearBumper = this.frontBumper.clone();
    this.rearBumper.position.z = -hl - 0.08;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.36, 0.08), CHROME_MAT);
    grille.position.set(0, 0.82, hl + 0.02);
    g.add(bed, rollTop, this.frontBumper, this.rearBumper, grille);

    const plateMat = makePlateMaterial(this.spec.plate);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.24), plateMat);
    plateR.position.set(0, 0.72, -hl - 0.03);
    plateR.rotation.y = Math.PI;
    g.add(plateR);
  }

  _buildCompactoBody(g, w, l) {
    const hl = l * 0.5;
    // Nimble 2001 Argentine hatchback silhouette (Gol / 206 / Clio — short nose, steep rear hatch)
    const lowerGeo = buildExtrudedProfile(
      'compacto_lower_v1',
      [
        [-hl, 0.36],
        [hl, 0.34],
        [hl, 0.80],
        [hl - 0.16, 0.96],
        [hl * 0.36, 1.00],
        [-hl + 0.06, 1.00],
        [-hl, 0.88]
      ],
      w,
      0.06
    );
    const body = new THREE.Mesh(lowerGeo, this.bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    this._addTransparentCabin(g, w, hl * 0.36, -hl + 0.12, 0.98, 1.44, this.bodyMat, true);
    this._addDeformableHoodAndDents(g, w, 0.99, hl - 0.14, hl * 0.54);

    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.055, 0.18), this.bodyMat);
    spoiler.position.set(0, 1.45, -hl + 0.14);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.50, 0.16, 0.07), DARK_TRIM_MAT);
    grille.position.set(0, 0.66, hl + 0.01);
    this.frontBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.20, 0.18), DARK_TRIM_MAT);
    this.frontBumper.position.set(0, 0.42, hl + 0.05);
    this.rearBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.22, 0.18), DARK_TRIM_MAT);
    this.rearBumper.position.set(0, 0.43, -hl - 0.05);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.22, 8), CHROME_MAT);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-w * 0.28, 0.34, -hl - 0.06);
    const plateMat = makePlateMaterial(this.spec.plate);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.20), plateMat);
    plateR.position.set(0, 0.68, -hl - 0.02);
    plateR.rotation.y = Math.PI;
    g.add(spoiler, grille, this.frontBumper, this.rearBumper, exhaust, plateR);
  }

  _buildCamionBody(g, w, l) {
    const hl = l * 0.5;
    // Heavy Argentine urban freight truck (Mercedes-Benz 1114 / Cargo style)
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.28, l - 0.16), DARK_TRIM_MAT);
    chassis.position.set(0, 0.62, 0);
    chassis.castShadow = true;
    g.add(chassis);

    const cabLen = 2.05;
    const cabCenterZ = hl - cabLen * 0.5 - 0.06;
    const cabLower = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.92, cabLen), this.bodyMat);
    cabLower.position.set(0, 1.14, cabCenterZ);
    cabLower.castShadow = true;
    cabLower.receiveShadow = true;
    g.add(cabLower);

    this._addTransparentCabin(g, w * 0.92, hl - 0.18, hl - cabLen, 1.56, 2.48, this.bodyMat, false);

    const boxLen = l - cabLen - 0.38;
    const boxCenterZ = -hl + boxLen * 0.5 + 0.08;
    const cargoMat = new THREE.MeshStandardMaterial({ color: 0xe2e6ec, roughness: 0.52, metalness: 0.18 });
    const cargoBox = new THREE.Mesh(new THREE.BoxGeometry(w, 2.18, boxLen), cargoMat);
    cargoBox.position.set(0, 1.92, boxCenterZ);
    cargoBox.castShadow = true;
    cargoBox.receiveShadow = true;
    g.add(cargoBox);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.24, boxLen - 0.12), this.bodyMat);
    stripe.position.set(0, 1.72, boxCenterZ);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.09, boxLen + 0.04), CHROME_MAT);
    roofCap.position.set(0, 3.02, boxCenterZ);
    const rearLatchL = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.85, 6), CHROME_MAT);
    rearLatchL.position.set(-0.24, 1.9, -hl + 0.05);
    const rearLatchR = rearLatchL.clone();
    rearLatchR.position.x = 0.24;

    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.52, 0.09), CHROME_MAT);
    grille.position.set(0, 1.14, hl - 0.02);
    this.frontBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.28, 0.26), DARK_TRIM_MAT);
    this.frontBumper.position.set(0, 0.62, hl + 0.06);
    this.rearBumper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.22, 0.20), DARK_TRIM_MAT);
    this.rearBumper.position.set(0, 0.56, -hl - 0.04);
    const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.15, 10), CHROME_MAT);
    fuelTank.rotation.x = Math.PI / 2;
    fuelTank.position.set(w * 0.44, 0.62, 0.35);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.25, 8), CHROME_MAT);
    stack.position.set(-w * 0.48, 1.92, hl - cabLen - 0.12);
    const clearanceMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.6, 0.25) });
    for (const cx of [-0.46, 0, 0.46]) {
      const cl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.08), clearanceMat);
      cl.position.set(cx, 2.52, hl - 0.22);
      g.add(cl);
    }

    const plateMat = makePlateMaterial(this.spec.plate);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.24), plateMat);
    plateR.position.set(0, 0.72, -hl - 0.04);
    plateR.rotation.y = Math.PI;

    g.add(stripe, roofCap, rearLatchL, rearLatchR, grille, this.frontBumper, this.rearBumper, fuelTank, stack, plateR);
  }

  /**
   * Sculpted Argentine SUV 4×4 (SW4 / Cherokee style) with elevated chassis,
   * full-length transparent cabin, roof luggage rails, running boards, front grille guard
   * & rear tailgate spare tire!
   */
  _buildSuvBody(g, w, l) {
    const hl = l * 0.5;
    const lowerGeo = buildExtrudedProfile(
      'suv_lower',
      [
        [-hl, 0.44],
        [hl, 0.42],
        [hl, 1.02],
        [hl - 0.18, 1.14],
        [hl * 0.34, 1.16],
        [-hl + 0.06, 1.16],
        [-hl, 1.04]
      ],
      w,
      0.07
    );
    const body = new THREE.Mesh(lowerGeo, this.bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Full-length 3-row transparent cabin greenhouse!
    this._addTransparentCabin(g, w, hl * 0.36, -hl + 0.14, 1.14, 1.84, this.bodyMat, true);
    this._addDeformableHoodAndDents(g, w, 1.15, hl - 0.14, hl * 0.56);

    // Roof luggage rails + crossbars
    for (const sx of [-w * 0.32, w * 0.32]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, l * 0.44), DARK_TRIM_MAT);
      rail.position.set(sx, 1.91, -0.35);
      g.add(rail);
    }
    for (const cz of [-1.05, 0.25]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, 0.045, 0.07), DARK_TRIM_MAT);
      bar.position.set(0, 1.94, cz);
      g.add(bar);
    }

    // Side running boards (estribos) & mirrors
    for (const s of [-1, 1]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, l * 0.48), DARK_TRIM_MAT);
      board.position.set(s * (w * 0.52), 0.42, 0.0);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.16), DARK_TRIM_MAT);
      mir.position.set(s * (w * 0.53), 1.24, hl * 0.3);
      g.add(board, mir);
    }

    // Front brush guard + slatted grille + rear tailgate-mounted spare tire!
    this.frontBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.22, 0.24), DARK_TRIM_MAT);
    this.frontBumper.position.set(0, 0.5, hl + 0.08);
    this.rearBumper = this.frontBumper.clone();
    this.rearBumper.position.z = -hl - 0.08;
    const guardBar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.06, 0.06), CHROME_MAT);
    guardBar.position.set(0, 0.88, hl + 0.18);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.54, 0.34, 0.08), DARK_TRIM_MAT);
    grille.position.set(0, 0.84, hl + 0.02);

    const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 16), WHEEL_MAT);
    spareTire.rotation.x = Math.PI / 2;
    spareTire.position.set(0, 1.02, -hl - 0.14);
    const spareHub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 12), DARK_TRIM_MAT);
    spareHub.rotation.x = Math.PI / 2;
    spareHub.position.set(0, 1.02, -hl - 0.14);
    g.add(this.frontBumper, this.rearBumper, guardBar, grille, spareTire, spareHub);

    const plateMat = makePlateMaterial(this.spec.plate);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.22), plateMat);
    plateR.position.set(-0.55, 0.78, -hl - 0.03);
    plateR.rotation.y = Math.PI;
    g.add(plateR);
  }

  _buildColectivoBody(g, w, l) {
    const hl = l * 0.5;
    const redSkirtMat = new THREE.MeshStandardMaterial({ color: 0xb51f29, roughness: 0.4, metalness: 0.22 });
    const yellowBandMat = new THREE.MeshStandardMaterial({ color: 0xf2c12e, roughness: 0.38 });

    // Lower deck solid + open transparent upper passenger window band showing bus seats inside!
    const lowerDeck = new THREE.Mesh(new THREE.BoxGeometry(w, 1.14, l), redSkirtMat);
    lowerDeck.position.y = 1.03;
    lowerDeck.castShadow = true;
    lowerDeck.receiveShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.26, l + 0.02), yellowBandMat);
    band.position.y = 1.54;
    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.32, l), this.bodyMat);
    roofDeck.position.y = 2.74;
    roofDeck.castShadow = true;
    g.add(lowerDeck, band, roofDeck);

    // Transparent wrap-around passenger glass + visible bus passenger seats & driver!
    const glassWrap = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.94, l - 0.06), CLEAR_GLASS_MAT);
    glassWrap.position.y = 2.12;
    g.add(glassWrap);
    this.windshieldMesh = glassWrap;

    for (let sz = -hl + 1.2; sz <= hl - 1.8; sz += 1.25) {
      for (const sx of [-0.66, 0.66]) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.24), INTERIOR_SEAT_MAT);
        seat.position.set(sx, 1.88, sz);
        g.add(seat);
      }
    }
    g.add(this._buildSeatedDriver(0.68, 1.65, hl - 1.15, false));

    for (let mz = -hl + 0.1; mz <= hl - 0.1; mz += 1.42) {
      for (const s of [-1, 1]) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.96, 0.1), this.bodyMat);
        mullion.position.set(s * (w * 0.5), 2.12, mz);
        g.add(mullion);
      }
    }

    const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.26, 2.6), DARK_TRIM_MAT);
    acPod.position.set(0, 3.02, 0.2);
    const marquee = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 0.44), getBusMarqueeMat());
    marquee.position.set(0, 2.72, hl + 0.02);
    this.frontBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.24, 0.22), DARK_TRIM_MAT);
    this.frontBumper.position.set(0, 0.5, hl + 0.05);
    this.rearBumper = this.frontBumper.clone();
    this.rearBumper.position.z = -hl - 0.05;
    g.add(acPod, marquee, this.frontBumper, this.rearBumper);

    for (const side of [-1, 1]) {
      const mirArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.05), DARK_TRIM_MAT);
      mirArm.position.set(side * (w * 0.5 + 0.12), 2.15, hl - 0.25);
      const mirHead = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.14), DARK_TRIM_MAT);
      mirHead.position.set(side * (w * 0.5 + 0.24), 2.04, hl - 0.22);
      g.add(mirArm, mirHead);
    }

    const plateMat = makePlateMaterial(this.spec.plate);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.26), plateMat);
    plateR.position.set(0, 0.68, -hl - 0.03);
    plateR.rotation.y = Math.PI;
    g.add(plateR);
  }

  /**
   * Sculpted Buenos Aires SAME 107 Ambulance with forward transparent cab,
   * rear medical box, green/red reflective stripes, 3D Red Crosses & strobe lightbar!
   */
  _buildAmbulanceBody(g, w, l) {
    const hl = l * 0.5;
    const sameGreenMat = new THREE.MeshStandardMaterial({ color: 0x148c4e, roughness: 0.4 });
    const crossRedMat = new THREE.MeshStandardMaterial({ color: 0xc91e24, roughness: 0.35 });

    const lowerGeo = buildExtrudedProfile(
      'amb_lower',
      [
        [-hl, 0.42],
        [hl, 0.42],
        [hl, 1.06],
        [hl - 0.16, 1.15],
        [hl * 0.36, 1.18],
        [-hl, 1.16]
      ],
      w,
      0.06
    );
    const lower = new THREE.Mesh(lowerGeo, this.bodyMat);
    lower.castShadow = true;
    lower.receiveShadow = true;
    g.add(lower);

    // Forward transparent cab with visible paramedic driver
    this._addTransparentCabin(g, w, hl * 0.42, -hl * 0.06, 1.16, 1.98, this.bodyMat, false);
    this._addDeformableHoodAndDents(g, w, 1.17, hl - 0.12, hl * 0.52);

    // Tall rear medical patient compartment box
    const boxLen = hl * 1.12;
    const medBox = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 1.24, boxLen), this.bodyMat);
    medBox.position.set(0, 1.76, -hl + boxLen * 0.5 + 0.02);
    medBox.castShadow = true;
    const stripeG = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.24, boxLen + 0.02), sameGreenMat);
    stripeG.position.set(0, 1.24, -hl + boxLen * 0.5 + 0.02);
    g.add(medBox, stripeG);

    // 3D Red Medical Crosses on both sides & top front brow!
    for (const s of [-1, 1]) {
      const cV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, 0.18), crossRedMat);
      cV.position.set(s * (w * 0.5 + 0.02), 1.82, -hl * 0.45);
      const cH = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.58), crossRedMat);
      cH.position.set(s * (w * 0.5 + 0.02), 1.82, -hl * 0.45);
      g.add(cV, cH);
    }

    // Emergency roof lightbar (flashing green/white & red!)
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 0.28), DARK_TRIM_MAT);
    barBase.position.set(0, 2.42, hl * 0.02);
    this.sirenRedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.05, 0.05) });
    this.sirenBlueMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.35, 0.18) });
    const lA = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.24), this.sirenRedMat);
    lA.position.set(-0.34, 2.54, hl * 0.02);
    const lB = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.24), this.sirenBlueMat);
    lB.position.set(0.34, 2.54, hl * 0.02);
    this.sirenLightDesc = { x: 0, y: 3.0, z: 0, color: 0xff2a2a, intensity: 0, distance: 22 };
    g.add(barBase, lA, lB);

    this.frontBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.22, 0.22), CHROME_MAT);
    this.frontBumper.position.set(0, 0.48, hl + 0.06);
    this.rearBumper = this.frontBumper.clone();
    this.rearBumper.position.z = -hl - 0.06;
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.24), makePlateMaterial(this.spec.plate));
    plateR.position.set(0, 0.72, -hl - 0.03);
    plateR.rotation.y = Math.PI;
    g.add(this.frontBumper, this.rearBumper, plateR);
  }

  /**
   * Heavy Bomberos de la Ciudad Firetruck (Autobomba 100) with transparent front cab,
   * silver equipment roll-up bays, extendable roof ladder, rotating water cannon turret & strobes!
   */
  _buildFiretruckBody(g, w, l) {
    const hl = l * 0.5;
    const silverBayMat = new THREE.MeshStandardMaterial({ color: 0xbac4cf, metalness: 0.72, roughness: 0.32 });
    const yelStripeMat = new THREE.MeshStandardMaterial({ color: 0xf4c41c, roughness: 0.38 });

    // Cab-over front chassis + rear fire-engine equipment body
    const frontCabLower = new THREE.Mesh(new THREE.BoxGeometry(w, 1.08, 2.2), this.bodyMat);
    frontCabLower.position.set(0, 1.0, hl - 1.1);
    frontCabLower.castShadow = true;
    const rearEngineBody = new THREE.Mesh(new THREE.BoxGeometry(w, 2.05, l - 2.35), this.bodyMat);
    rearEngineBody.position.set(0, 1.48, -1.18);
    rearEngineBody.castShadow = true;
    const yelBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.2, l - 0.08), yelStripeMat);
    yelBand.position.set(0, 1.18, 0);
    g.add(frontCabLower, rearEngineBody, yelBand);

    // Transparent forward cab glass + visible driver!
    this._addTransparentCabin(g, w, hl - 0.06, hl - 2.05, 1.54, 2.52, this.bodyMat, false);

    // Silver roll-up equipment bays along both sides
    for (const s of [-1, 1]) {
      for (const bz of [-0.1, -1.65, -3.0]) {
        const bay = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 1.18), silverBayMat);
        bay.position.set(s * (w * 0.5 + 0.01), 1.72, bz);
        g.add(bay);
      }
    }

    // Extendable chrome ladder rack mounted on top of the firetruck!
    const ladderRailL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 4.9), CHROME_MAT);
    ladderRailL.position.set(-0.34, 2.66, -1.1);
    const ladderRailR = ladderRailL.clone();
    ladderRailR.position.x = 0.34;
    g.add(ladderRailL, ladderRailR);
    for (let rz = -3.3; rz <= 1.1; rz += 0.55) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.06), CHROME_MAT);
      rung.position.set(0, 2.66, rz);
      g.add(rung);
    }

    // Roof water-cannon monitor turret
    const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.32, 10), CHROME_MAT);
    turretBase.position.set(0.55, 2.66, hl - 2.5);
    const turretNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.72, 8), CHROME_MAT);
    turretNozzle.rotation.x = Math.PI / 2 - 0.15;
    turretNozzle.position.set(0.55, 2.86, hl - 2.15);
    g.add(turretBase, turretNozzle);

    // Flashing red/white roof emergency strobes
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.3), DARK_TRIM_MAT);
    barBase.position.set(0, 2.58, hl - 0.85);
    this.sirenRedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.05, 0.05) });
    this.sirenBlueMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.32, 0.32) });
    const fA = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 0.26), this.sirenRedMat);
    fA.position.set(-0.42, 2.72, hl - 0.85);
    const fB = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 0.26), this.sirenBlueMat);
    fB.position.set(0.42, 2.72, hl - 0.85);
    this.sirenLightDesc = { x: 0, y: 3.25, z: 0, color: 0xff2222, intensity: 0, distance: 26 };
    g.add(barBase, fA, fB);

    this.frontBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.28, 0.28), CHROME_MAT);
    this.frontBumper.position.set(0, 0.52, hl + 0.1);
    this.rearBumper = this.frontBumper.clone();
    this.rearBumper.position.z = -hl - 0.08;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.42, 0.08), CHROME_MAT);
    grille.position.set(0, 0.92, hl + 0.02);
    const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.26), makePlateMaterial(this.spec.plate));
    plateR.position.set(0, 0.72, -hl - 0.03);
    plateR.rotation.y = Math.PI;
    g.add(this.frontBumper, this.rearBumper, grille, plateR);
  }

  /**
   * Sculpted Argentine Street Motorcycle (Moto Urbana 150cc / Honda CG Porteña)
   * with spoked wheels, telescopic forks, fuel tank, engine block, chrome muffler,
   * steering handlebars, round chrome headlight & visible seated biker!
   */
  _buildMotoBody(g, _w, l) {
    const hl = l * 0.5;

    // Tubular lower chassis + engine block with cooling ribs
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.96), DARK_TRIM_MAT);
    frame.position.set(0, 0.56, 0.02);
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.32, 10), CHROME_MAT);
    engine.rotation.z = Math.PI / 2;
    engine.position.set(0, 0.44, 0.08);
    g.add(frame, engine);

    // Sculpted teardrop painted fuel tank + black leather saddle seat
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 8, 12), this.bodyMat);
    tank.rotation.x = Math.PI / 2;
    tank.scale.set(1.12, 1, 0.9);
    tank.position.set(0, 0.84, 0.26);
    tank.castShadow = true;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.72), INTERIOR_SEAT_MAT);
    seat.position.set(0, 0.78, -0.32);
    const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.36), this.bodyMat);
    tailCowl.position.set(0, 0.84, -0.78);
    g.add(tank, seat, tailCowl);

    // Chrome exhaust muffler on right side + rear twin shock springs
    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.065, 0.88, 10), CHROME_MAT);
    muffler.rotation.x = Math.PI / 2 - 0.14;
    muffler.position.set(0.22, 0.44, -0.44);
    g.add(muffler);
    for (const s of [-1, 1]) {
      const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.48, 6), CHROME_MAT);
      shock.position.set(s * 0.14, 0.56, -0.58);
      shock.rotation.x = 0.28;
      g.add(shock);
    }

    // Steering front fork + handlebars + round chrome headlight + volumetric beam
    this.motoHandlebar = new THREE.Group();
    this.motoHandlebar.position.set(0, 0.96, 0.62);
    for (const s of [-1, 1]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.82, 8), CHROME_MAT);
      fork.position.set(s * 0.11, -0.32, 0.08);
      fork.rotation.x = -0.34;
      this.motoHandlebar.add(fork);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.76, 8), CHROME_MAT);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.1, -0.04);
    this.motoHandlebar.add(bar);

    // Round headlight housing & bright lens (no fake cone!)
    const hlHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.14, 12), CHROME_MAT);
    hlHousing.rotation.x = Math.PI / 2;
    hlHousing.position.set(0, -0.02, 0.14);
    const hlLens = new THREE.Mesh(new THREE.CircleGeometry(0.095, 12), HEADLIGHT_HDR_MAT);
    hlLens.position.set(0, -0.02, 0.22);
    this.motoHandlebar.add(hlHousing, hlLens);
    this.headlightLenses.push(hlLens);
    g.add(this.motoHandlebar);

    // Rear taillight & plate
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.08), TAILLIGHT_HDR_MAT);
    tl.position.set(0, 0.82, -hl + 0.12);
    g.add(tl);
    this.taillights.push(tl);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.16), makePlateMaterial(this.spec.plate));
    plate.position.set(0, 0.65, -hl + 0.08);
    plate.rotation.y = Math.PI;
    g.add(plate);

    // Front & Rear Spoked Moto Wheels
    const wheelZ = [0.76, -0.74];
    for (let i = 0; i < 2; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.34, wheelZ[i]);
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(MOTO_TIRE_GEO, WHEEL_MAT);
      const rim = new THREE.Mesh(MOTO_RIM_GEO, RIM_INNER_MAT);
      const sp1 = new THREE.Mesh(MOTO_SPOKE_GEO, RIM_MAT);
      const sp2 = new THREE.Mesh(MOTO_SPOKE_GEO, RIM_MAT);
      sp2.rotation.x = Math.PI / 3;
      const sp3 = new THREE.Mesh(MOTO_SPOKE_GEO, RIM_MAT);
      sp3.rotation.x = -Math.PI / 3;
      wg.add(tire, rim, sp1, sp2, sp3);
      pivot.add(wg);
      g.add(pivot);
      this.wheels.push(wg);
      this.wheelSusp.push({
        pivot,
        lx: 0,
        lz: wheelZ[i],
        baseY: 0.34,
        offsetY: 0,
        velY: 0,
        lastGround: this._lastGroundY
      });
      if (i === 0) this.frontWheels.push(pivot);
    }

    // Visible seated biker figure!
    g.add(this._buildSeatedDriver(0, 0.88, -0.26, true));
  }

  _spawnSmoke(colorHex, size = 0.55, offsetZ = 1.4) {
    if (this.smokeParticles.length > 16) return;
    const slot = acquireSmokeParticle(this.scene);
    if (!slot) return;
    const m = slot.mesh;
    m.material.color.setHex(colorHex);
    m.material.opacity = 0.5;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    m.position.set(
      this.x + sinY * offsetZ + (Math.random() - 0.5) * 0.7,
      0.85 + Math.random() * 0.4,
      this.z + cosY * offsetZ + (Math.random() - 0.5) * 0.7
    );
    m.scale.setScalar(size);
    m.visible = true;
    slot.life = 0.7;
    slot.maxLife = 0.7;
    this.smokeParticles.push(slot);
  }

  triggerLayDown(side = 1, slideSpd = 8) {
    if (!this.isMoto) return;
    this.motoLaidDown = true;
    this.motoLaySide = side >= 0 ? 1 : -1;
    this.motoLayTimer = Math.max(0.8, Math.min(2.4, slideSpd * 0.14));
  }

  standMotoUp() {
    if (!this.isMoto) return;
    this.motoLaidDown = false;
    this.motoLayTimer = 0;
    this.riderEjected = false;
  }

  applyCrashJolt(normalX, normalZ, impactSpeed) {
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const rgtX = Math.cos(this.yaw);
    const rgtZ = -Math.sin(this.yaw);
    const dotFwd = normalX * fwdX + normalZ * fwdZ;
    const dotRight = normalX * rgtX + normalZ * rgtZ;
    const mag = Math.min(1.0, impactSpeed / 22);
    // Frontal impact slams nose down; rear hit kicks nose up; T-bone side hit violently rocks suspension!
    this.pitchAngle += Math.max(-0.22, Math.min(0.22, -dotFwd * mag * 0.19));
    this.rollAngle += Math.max(-0.26, Math.min(0.26, dotRight * mag * 0.24));
    this.bounceVel = Math.max(this.bounceVel, Math.min(2.8, 0.65 + impactSpeed * 0.11));
  }

  _spawnSparks(count = 6, wx = this.x, wz = this.z) {
    if (this.sparkParticles.length > 34) return;
    for (let i = 0; i < count; i++) {
      const slot = acquireSparkParticle(this.scene);
      if (!slot) break;
      const isDebris = i % 3 === 0;
      const m = slot.mesh;
      m.material = isDebris ? DARK_TRIM_MAT : SPARK_MAT;
      if (isDebris) m.scale.set(1.9, 0.7, 2.2);
      else m.scale.set(1, 1, 1);
      m.rotation.set(0, 0, 0);
      m.position.set(wx + (Math.random() - 0.5) * 0.65, 0.52 + Math.random() * 0.45, wz + (Math.random() - 0.5) * 0.65);
      m.visible = true;
      slot.vx = (Math.random() - 0.5) * (isDebris ? 7.5 : 10.5);
      slot.vy = (isDebris ? 2.8 : 2.2) + Math.random() * 5.2;
      slot.vz = (Math.random() - 0.5) * (isDebris ? 7.5 : 10.5);
      slot.spin = isDebris ? (Math.random() - 0.5) * 16 : 0;
      slot.life = isDebris ? 0.55 + Math.random() * 0.35 : 0.32 + Math.random() * 0.22;
      this.sparkParticles.push(slot);
    }
  }

  _updateDamageVisuals() {
    const hpRatio = this.hp / Math.max(1, this.maxHp);
    const overallDmg = Math.min(1, 1 - hpRatio);

    // 1. Popped / crumpled hood deformation!
    if (this.hoodGroup) {
      const fDmg = Math.max(this.frontDamage, overallDmg * 0.75);
      this.hoodGroup.rotation.x = -fDmg * 0.28; // Pops upward from front impact!
      this.hoodGroup.rotation.z = fDmg * 0.06;
      this.hoodGroup.scale.set(1, 1, Math.max(0.84, 1 - fDmg * 0.14));
    }

    // 2. Sagging / bent front & rear bumpers!
    if (this.frontBumper) {
      const f = this.frontDamage;
      this.frontBumper.rotation.z = f * 0.13;
      this.frontBumper.position.y = (this.type === 'sport' ? 0.28 : this.type === 'pickup' ? 0.5 : 0.42) - f * 0.1;
    }
    if (this.rearBumper) {
      const r = this.rearDamage;
      this.rearBumper.rotation.z = -r * 0.12;
      this.rearBumper.position.y = (this.type === 'sport' ? 0.32 : this.type === 'pickup' ? 0.5 : 0.42) - r * 0.09;
    }

    // 3. Cracked windshield when heavily damaged!
    if (this.windshieldMesh) {
      this.windshieldMesh.material = (this.frontDamage > 0.45 || hpRatio < 0.58)
        ? getCrackedGlassMat()
        : CLEAR_GLASS_MAT;
    }

    // 4. Side dent/scrape patches
    for (let i = 0; i < this.dentPatches.length; i++) {
      this.dentPatches[i].visible = this.sideDamage > 0.28 || hpRatio < 0.65;
    }

    // 5. Subtle bodywork darkening/scuffing when beaten up
    if (!this.exploded) {
      this.bodyMat.roughness = Math.min(0.85, (this.type === 'sport' ? 0.24 : 0.34) + overallDmg * 0.45);
    }
  }

  _ensureFireGroup(fullWreck = false) {
    if (!this.fireGroup) {
      this.fireGroup = new THREE.Group();
      this.fireFlames = [];
      const spots = this.isMoto
        ? [[0, 0.72, 0.15, 0.85], [0, 0.68, -0.25, 0.7]]
        : this.type === 'colectivo'
          ? [[0, 1.8, 3.2, 1.5], [0, 2.2, 0, 1.8], [0, 1.8, -3.2, 1.5], [0.6, 1.7, 1.6, 1.3], [-0.6, 1.7, -1.6, 1.3]]
          : [[0, 0.95, this.halfL * 0.55, 1.1], [-0.35, 0.9, this.halfL * 0.45, 0.85], [0.35, 0.9, this.halfL * 0.45, 0.85], [0, 1.15, 0, 1.25], [0, 0.92, -this.halfL * 0.45, 0.95]];

      for (let i = 0; i < spots.length; i++) {
        const [fx, fy, fz, sc] = spots[i];
        const fg = new THREE.Group();
        fg.position.set(fx, fy, fz);
        const outer = new THREE.Mesh(FIRE_CONE_GEO, FIRE_OUTER_MAT);
        outer.position.y = 0.55 * sc;
        outer.scale.setScalar(sc);
        const inner = new THREE.Mesh(FIRE_CONE_GEO, FIRE_INNER_MAT);
        inner.position.y = 0.4 * sc;
        inner.scale.setScalar(sc * 0.6);
        fg.add(outer, inner);
        this.fireGroup.add(fg);
        this.fireFlames.push({ group: fg, baseScale: sc, phase: i * 1.4, engineOnly: i < 3 });
      }
      this.bodyPivot.add(this.fireGroup);
    }
    if (this.fireGroup) {
      this.fireGroup.visible = true;
      for (let i = 0; i < this.fireFlames.length; i++) {
        this.fireFlames[i].group.visible = fullWreck || this.fireFlames[i].engineOnly;
      }
    }
  }

  /**
   * Called by Bomberos firefighters (or Firetruck water cannon) to extinguish flames!
   */
  extinguishFire() {
    if (!this.isOnFire && this.postExplodeFireTimer <= 0) return false;
    this.isOnFire = false;
    this.burnTimer = 0;
    this.postExplodeFireTimer = 0;
    if (this.fireGroup) this.fireGroup.visible = false;
    if (!this.exploded) {
      this.hp = Math.max(this.hp, Math.round(this.maxHp * 0.28));
    }
    return true;
  }

  takeDamage(amount, onExplode = null, hitZone = 'front') {
    if (this.exploded) return;
    if (onExplode) this._pendingExplodeCb = onExplode;

    this.hp = Math.max(0, this.hp - amount);
    const norm = Math.min(1, amount / (this.maxHp * 0.55));
    if (hitZone === 'front') this.frontDamage = Math.min(1, this.frontDamage + norm);
    else if (hitZone === 'rear') this.rearDamage = Math.min(1, this.rearDamage + norm);
    else this.sideDamage = Math.min(1, this.sideDamage + norm);

    this._updateDamageVisuals();

    // Catch fire for ~3.4s BEFORE exploding so player sees flames & can bail out!
    if (!this.isOnFire && this.hp <= this.maxHp * 0.22) {
      this.isOnFire = true;
      this.burnTimer = 3.4;
      this.hp = Math.max(1, this.hp);
      this._ensureFireGroup(false);
    } else if (this.isOnFire) {
      // Extra bullets/impacts on an already burning vehicle accelerate detonation
      this.burnTimer -= Math.min(0.9, amount * 0.022);
      if (this.burnTimer <= 0) {
        this.explode(this._pendingExplodeCb || onExplode);
      }
    }
  }

  explode(onExplode = null) {
    if (this.exploded) return;
    this.exploded = true;
    this.wreckAge = 0;
    this.isOnFire = true;
    this.burnTimer = 0;
    this.postExplodeFireTimer = 28.0;
    this.hp = 0;
    this.vx *= 0.22;
    this.vz *= 0.22;
    this.speed = 0;
    this.isNitroActive = false;
    this.sirenActive = false;
    if (this.nitroFlame) this.nitroFlame.visible = false;
    if (this.sirenLightDesc) this.sirenLightDesc.intensity = 0;
    if (this.roadLightPool) this.roadLightPool.visible = false;
    if (this.rearLightPool) this.rearLightPool.visible = false;
    if (this.driverMesh) this.driverMesh.visible = false;
    if (this.driverDoorPivot) this.driverDoorPivot.visible = false;

    // 1. Remove ALL wheels so the charred carcass drops directly onto the asphalt!
    for (let i = 0; i < this.wheels.length; i++) this.wheels[i].visible = false;
    for (let i = 0; i < this.frontWheels.length; i++) this.frontWheels[i].visible = false;

    // 2. Turn entire remaining vehicle shape into a blackened charred metal hulk & shatter glass/lights!
    this.bodyPivot.traverse((obj) => {
      if (!obj.isMesh) return;
      if (this.fireGroup && (obj === this.fireGroup || obj.parent?.parent === this.fireGroup)) return;
      if (obj.material === CLEAR_GLASS_MAT || obj.material === getCrackedGlassMat()) {
        obj.visible = false;
        return;
      }
      obj.material = CHARRED_MAT;
    });
    this.bodyMat.color.setHex(0x0e0f12);
    this.bodyMat.roughness = 0.98;

    // 3. Physical explosion pop + drop chassis low without wheels + crumple hood!
    this.y = this.isMoto ? -0.04 : -0.18;
    this.bounceVel = this.isMoto ? 3.8 : 4.8;
    if (this.hoodGroup) {
      this.hoodGroup.rotation.x = -0.34;
      this.hoodGroup.rotation.z = 0.1;
    }

    // 4. Keep flames burning across the charred wreck!
    this._ensureFireGroup(true);

    // 5. Big initial fireball sphere (reuses shared EXPLOSION_SPHERE_GEO — zero geometry allocation!)
    const expMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.6, 1.4, 0.25),
      transparent: true,
      opacity: 0.96
    });
    this.explosionBaseScale = this.isMoto ? 2.1 : 3.2;
    this.explosionMesh = new THREE.Mesh(EXPLOSION_SPHERE_GEO, expMat);
    this.explosionMesh.position.set(this.x, this.y + 1.4, this.z);
    this.explosionMesh.scale.setScalar(this.explosionBaseScale);
    this.scene.add(this.explosionMesh);
    this.explosionTimer = 0.8;

    const cb = onExplode || this._pendingExplodeCb;
    if (cb) cb(this);
  }

  updatePhysics(dt, controls, collisions, onCrash = null, rainStrength = 0) {
    this.justShifted = 0;
    this._updateFX(dt);

    // Animate burning fire flames (both pre-explosion engine fire AND post-explosion charred wreck fire!)
    if (this.isOnFire && this.fireGroup) {
      const now = performance.now() * 0.016;
      const fireScale = this.exploded ? Math.min(1, this.postExplodeFireTimer / 4.0) : 1.0;
      this.fireGroup.visible = fireScale > 0.04;
      if (this.fireGroup.visible) {
        for (let i = 0; i < this.fireFlames.length; i++) {
          const fl = this.fireFlames[i];
          if (!fl.group.visible) continue;
          const flick = 0.78 + Math.sin(now + fl.phase) * 0.28 + Math.cos(now * 1.9 + fl.phase) * 0.14;
          fl.group.scale.set(fireScale, flick * fireScale, fireScale);
        }
      }
    }

    // Post-explosion charred wreck physics: finish bounce landing, slow slide, burn & emit black smoke!
    if (this.exploded) {
      this.wreckAge += dt;
      this.vx *= Math.exp(-4.5 * dt);
      this.vz *= Math.exp(-4.5 * dt);
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      const wreckTargetY = getGroundHeight(this.x, this.z) + (this.isMoto ? -0.04 : -0.18);
      this.y += (wreckTargetY - this.y) * Math.min(1, dt * 16);
      this.bounceVel -= 18 * dt;
      this.bounceY += this.bounceVel * dt;
      if (this.bounceY < 0) {
        this.bounceY = 0;
        this.bounceVel = Math.abs(this.bounceVel) > 1.2 ? -this.bounceVel * 0.25 : 0;
      }
      this.mesh.position.set(this.x, this.y, this.z);
      if (this.bodyPivot) {
        this.bodyPivot.position.y = this.bounceY;
        this.bodyPivot.rotation.z = this.isMoto ? 1.15 : 0.04;
      }
      if (this.postExplodeFireTimer > 0) {
        this.postExplodeFireTimer = Math.max(0, this.postExplodeFireTimer - dt);
        this.smokeTimer -= dt;
        if (this.smokeTimer <= 0) {
          this._spawnSmoke(0x111214, this.isMoto ? 0.55 : 0.95, (Math.random() - 0.5) * this.halfL);
          this.smokeTimer = 0.16;
        }
      }
      return;
    }

    // Pre-explosion fire countdown (flames + heavy dark smoke for ~3.4s before detonation!)
    if (this.isOnFire) {
      this.burnTimer -= dt;
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this._spawnSmoke(0x18181a, this.isMoto ? 0.45 : 0.78, this.halfL * 0.55);
        this.smokeTimer = 0.11;
      }
      if (this.burnTimer <= 0) {
        this.explode(this._pendingExplodeCb || (onCrash ? () => onCrash(this, 'explode') : null));
        return;
      }
    }

    // Show visible seated NPC driver (on motos, when the Player drives we mount the REAL Player mesh directly!)
    if (this.driverMesh) {
      const occupied =
        !this.riderEjected &&
        !(this.isMoto && this.driver) &&
        !!(this.driver || this.isTraffic || this.sirenActive || this.beingJacked);
      this.driverMesh.visible = occupied;
      if (occupied && this.driverTorso) {
        this.driverTorso.material = this.driver
          ? DRIVER_PLAYER_JACKET_MAT
          : this.isPolice
            ? DRIVER_COP_MAT
            : DRIVER_CIV_MAT;
      }
      if (occupied && this.isMoto) {
        const tuck = Math.min(0.24, Math.abs(this.speed) * 0.008);
        this.driverMesh.rotation.x = tuck;
      }
    }

    // Laid-down crashed motorcycle sliding across the asphalt on its side throwing sparks!
    if (this.isMoto && this.motoLaidDown && !this.driver) {
      this.vx *= Math.exp(-3.4 * dt);
      this.vz *= Math.exp(-3.4 * dt);
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      this.speed = Math.hypot(this.vx, this.vz);
      const res = collisions.resolveVehicle(this.x, this.z, this.yaw, this.halfW, this.halfL);
      if (res.hit) {
        this.x = res.x;
        this.z = res.z;
        this.vx *= -0.35;
        this.vz *= -0.35;
      }
      if (this.speed > 2.2) {
        this.yaw += this.motoLaySide * dt * Math.min(3.5, this.speed * 0.25);
        if (Math.random() < 0.45) this._spawnSparks(2, this.x, this.z);
      }
      this.rollAngle += (this.motoLaySide * 1.38 - this.rollAngle) * Math.min(1, dt * 11);
      this.pitchAngle *= Math.exp(-8 * dt);
      const layGroundY = getGroundHeight(this.x, this.z) + 0.04;
      this.y += (layGroundY - this.y) * Math.min(1, dt * 18);
      this.mesh.position.set(this.x, this.y, this.z);
      this.mesh.rotation.y = this.yaw;
      if (this.bodyPivot) {
        this.bodyPivot.position.y = -0.14;
        this.bodyPivot.rotation.x = this.pitchAngle;
        this.bodyPivot.rotation.z = this.rollAngle;
      }
      return;
    }

    // Update swinging driver's door animation (auto-closes if car drives off & hides flush when shut!)
    if (this.driverDoorPivot) {
      if (Math.abs(this.speed) > 3.5 && this.doorOpenTarget > 0) {
        this.doorOpenTarget = 0;
      }
      this.doorOpenAmount += (this.doorOpenTarget - this.doorOpenAmount) * Math.min(1, dt * 11);
      this.driverDoorPivot.visible = this.doorOpenAmount > 0.02;
      this.driverDoorPivot.rotation.y = this.doorOpenAmount * 1.05;
    }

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

    this.isBraking = handbrake || (throttle < -0.05 && fwdSpeed > 0.5);
    this.isReversing = throttle < -0.05 && fwdSpeed <= 0.35;

    const tlMat = this.isBraking ? BRAKELIGHT_HDR_MAT : TAILLIGHT_HDR_MAT;
    for (let i = 0; i < this.taillights.length; i++) {
      this.taillights[i].material = tlMat;
    }
    const revMat = this.isReversing ? REVERSE_WHITE_MAT : REVERSE_OFF_MAT;
    for (let i = 0; i < this.reverseLights.length; i++) {
      this.reverseLights[i].material = revMat;
    }

    const lightsOn = !!(this.driver || this.isTraffic || this.sirenActive);
    const rightBroken = this.frontDamage > 0.62;
    for (let i = 0; i < this.headlightBeams.length; i++) {
      const broken = i === 1 && rightBroken;
      this.headlightBeams[i].visible = lightsOn && !broken;
      if (this.headlightLenses[i]) {
        this.headlightLenses[i].material = broken
          ? BROKEN_LIGHT_MAT
          : lightsOn
            ? HEADLIGHT_HDR_MAT
            : HEADLIGHT_OFF_MAT;
      }
    }

    if (this.roadLightPool) {
      this.roadLightPool.visible = lightsOn;
    }
    if (this.rearLightPool && this.rearPoolMat) {
      this.rearLightPool.visible = lightsOn;
      if (this.isReversing) {
        this.rearPoolMat.color.setHex(0xe8eef8);
        this.rearPoolMat.opacity = 0.24;
      } else if (this.isBraking) {
        this.rearPoolMat.color.setHex(0xff2018);
        this.rearPoolMat.opacity = 0.34;
      } else {
        this.rearPoolMat.color.setHex(0xd41c14);
        this.rearPoolMat.opacity = 0.13;
      }
    }

    const prevSpeed = fwdSpeed;
    // F1: Rain & Campo Pampeano surface traction/braking modifiers
    const rain = rainStrength > 0 ? Math.min(1, rainStrength) : 0;
    const rainGripMult = 1 - rain * 0.18;
    const rainBrakeMult = 1 - rain * 0.10;
    const inCampo = this.x < -296;
    const isStreetCar =
      this.type === 'sedan' ||
      this.type === 'taxi' ||
      this.type === 'sport' ||
      this.type === 'compacto' ||
      this.type === 'colectivo';
    const campoGripMult = inCampo && isStreetCar ? 0.84 : 1.0;
    const campoSpeedMult = inCampo && isStreetCar ? 0.86 : 1.0;

    const flatSpeedMult = this.flatTireCount > 0 ? 1 - this.flatTireCount * 0.10 : 1.0;
    const effectiveMaxSpeed =
      this.spec.maxSpeed *
      (this.isNitroActive ? NITRO_CONFIG.MAX_SPEED_MULT : 1.0) *
      flatSpeedMult *
      campoSpeedMult;

    // Realistic 5-speed transmission: each gear has its own speed ceiling & pull duration
    // (1st: ~1.0s -> 24%, 2nd: ~1.5s -> 46%, 3rd: ~2.0s -> 68%, 4th: ~2.0s -> 86%, 5th: ~2.5s -> 100%)
    let gearAccel = this.spec.accel;
    let gearMaxSpeed = effectiveMaxSpeed;
    let targetRpm = 0.14;

    if (fwdSpeed < -0.4) {
      this.gear = -1;
      this.gearTime = 0;
      this.shiftTimer = Math.max(0, this.shiftTimer - dt);
      targetRpm = 0.16 + Math.min(0.84, (Math.abs(fwdSpeed) / Math.max(1, this.spec.maxSpeed * 0.35)) * 0.84);
    } else if (Math.abs(fwdSpeed) < 0.35 && Math.abs(throttle) < 0.05) {
      this.gear = 0;
      this.gearTime = 0;
      this.shiftTimer = Math.max(0, this.shiftTimer - dt);
      targetRpm = 0.14;
    } else {
      if (this.gear <= 0) {
        this.gear = 1;
        this.gearTime = 0;
      }
      const ratio = Math.max(0, fwdSpeed) / Math.max(1, effectiveMaxSpeed);
      const gTop = GEAR_TOP[this.gear];
      const gFloor = GEAR_FLOOR[this.gear];

      if (this.shiftTimer > 0) {
        this.shiftTimer = Math.max(0, this.shiftTimer - dt);
        gearAccel = 0; // True clutch cut during shift
      } else {
        if (throttle > 0.15) {
          this.gearTime += dt;
        }
        // Upshift ONLY when speed truly reaches the top of the current gear (never past 5th!)
        if (this.gear < 5 && throttle > 0.15 && ratio >= gTop - 0.012) {
          this.gear++;
          this.gearTime = 0;
          this.shiftTimer = 0.15;
          this.justShifted = 1;
          this.rpm = Math.max(0.36, this.rpm - 0.44);
          this.pitchAngle += 0.028;
          this.bounceVel -= 0.2;
          gearAccel = 0;
        } else if (this.gear > 1 && ratio < GEAR_DOWN[this.gear]) {
          // Automatic downshift when slowing down
          this.gear--;
          this.gearTime = 0;
          this.shiftTimer = 0.09;
          this.justShifted = -1;
          this.rpm = Math.min(0.82, this.rpm + 0.18);
          gearAccel = 0;
        } else {
          // Calibrate acceleration to exact gear span & duration, with snappy low-end launch punch
          const prevTop = this.gear === 1 ? 0 : GEAR_TOP[this.gear - 1];
          const spanSpeed = Math.max(2.0, (GEAR_TOP[this.gear] - prevTop) * effectiveMaxSpeed);
          const dur = GEAR_DURATION[this.gear];
          const perfFactor = Math.max(0.86, Math.min(1.22, this.spec.accel / 14.5));
          const launchPunch = this.gear === 1 && ratio < 0.16 ? 1.28 : this.gear === 2 && ratio < 0.38 ? 1.12 : 1.0;
          gearAccel = (spanSpeed / dur) * perfFactor * launchPunch;
        }
      }

      gearMaxSpeed = effectiveMaxSpeed * GEAR_TOP[this.gear];
      const curFloor = GEAR_FLOOR[this.gear];
      const curTop = GEAR_TOP[this.gear];
      const speedBandFrac = Math.max(0, Math.min(1, (ratio - curFloor) / Math.max(0.05, curTop - curFloor)));
      const throttleRev =
        throttle > 0.05
          ? throttle * (0.04 + (this.isNitroActive ? 0.05 : 0) + (rain > 0.3 && this.gear <= 2 ? 0.04 : 0))
          : 0;
      targetRpm = Math.min(
        1.0,
        (this.gear === 1 ? 0.14 + speedBandFrac * 0.83 : 0.34 + speedBandFrac * 0.63) + throttleRev
      );
    }

    const rpmSmooth = targetRpm < this.rpm ? 12.0 : this.shiftTimer > 0 ? 3.5 : 8.5;
    this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * rpmSmooth);
    this.rpm = Math.max(0.12, Math.min(1.0, this.rpm));

    if (this.airborne) {
      // Preserve ballistic momentum mid-air with minimal air drag
      fwdSpeed *= Math.exp(-0.18 * dt);
    } else if (throttle > 0.05) {
      if (fwdSpeed < -0.5) {
        fwdSpeed += this.spec.brake * rainBrakeMult * dt;
      } else if (this.shiftTimer <= 0) {
        const boost = this.isNitroActive ? NITRO_CONFIG.BOOST_ACCEL * 0.55 : 0;
        const nextSpd = fwdSpeed + (gearAccel * throttle + boost) * dt;
        // Never exceed current gear's mechanical rev-limiter ceiling while accelerating
        fwdSpeed = Math.min(nextSpd, gearMaxSpeed);
      }
    } else if (throttle < -0.05) {
      if (fwdSpeed > 0.5) {
        fwdSpeed -= this.spec.brake * rainBrakeMult * dt;
      } else {
        fwdSpeed += this.spec.accel * 0.52 * throttle * dt;
      }
    } else {
      fwdSpeed *= Math.exp(-1.55 * dt);
      if (Math.abs(fwdSpeed) < 0.08) fwdSpeed = 0;
    }

    if (handbrake && !this.airborne) fwdSpeed *= Math.exp(-2.8 * rainBrakeMult * dt);

    fwdSpeed = Math.max(-this.spec.maxSpeed * 0.4, Math.min(effectiveMaxSpeed, fwdSpeed));

    const speedFactor = Math.min(1, Math.abs(fwdSpeed) / 5.0);
    const dirSign = fwdSpeed >= -0.1 ? 1 : -1;
    let effectiveSteer = this.airborne ? steer * 0.18 : steer;
    if (!this.isMoto && !this.airborne && this.flatTireCount > 0) {
      const flatLeft = (this.flatTires[0] ? 1 : 0) + (this.flatTires[2] ? 1 : 0);
      const flatRight = (this.flatTires[1] ? 1 : 0) + (this.flatTires[3] ? 1 : 0);
      effectiveSteer += (flatRight - flatLeft) * 0.22;
    }
    if (this.isMoto) {
      // Authentic Motorcycle Physics: progressive counter-steering lean drives agile cornering & high-speed stability!
      const speedStab = Math.max(0.56, 1.0 - Math.max(0, Math.abs(fwdSpeed) - 12) * 0.022);
      const targetLean = effectiveSteer * speedFactor * 0.56 * dirSign;
      this.motoLean += (targetLean - this.motoLean) * Math.min(1, dt * 8.5);
      const leanTurn = (effectiveSteer * 0.45 + (this.motoLean / 0.56) * 0.65) * this.spec.turnRate * speedStab * speedFactor * dirSign;
      this.yaw -= leanTurn * (handbrake ? 1.24 : 1.0) * dt;
    } else {
      const steerBoost = handbrake ? 1.32 : 1.0;
      this.yaw -= effectiveSteer * this.spec.turnRate * steerBoost * speedFactor * dirSign * dt;
    }

    if (Math.abs(this.angularVel) > 0.005) {
      this.yaw += this.angularVel * dt;
      this.angularVel *= Math.exp(-5.8 * dt);
    } else {
      this.angularVel = 0;
    }

    const flatGripMult = this.flatTireCount > 0 ? 1 - this.flatTireCount * 0.14 : 1.0;
    const activeGrip = this.airborne
      ? 0.45
      : (handbrake ? this.spec.driftGrip : this.spec.grip) * flatGripMult * rainGripMult * campoGripMult;
    latSpeed *= Math.exp(-activeGrip * dt);

    const newFwdX = Math.sin(this.yaw);
    const newFwdZ = Math.cos(this.yaw);
    const newRightX = Math.cos(this.yaw);
    const newRightZ = -Math.sin(this.yaw);

    const preImpactVx = newFwdX * fwdSpeed + newRightX * latSpeed;
    const preImpactVz = newFwdZ * fwdSpeed + newRightZ * latSpeed;
    this.vx = preImpactVx;
    this.vz = preImpactVz;
    this.speed = fwdSpeed;

    this.isDrifting = !this.isMoto && !this.airborne && (Math.abs(latSpeed) > 3.2 || (handbrake && Math.abs(fwdSpeed) > 8));

    // F4: Sub-stepping CCD anti-tunneling for high-speed vehicles
    const subSteps = Math.hypot(this.vx, this.vz) * dt > 0.72 ? 2 : 1;
    const subDt = dt / subSteps;
    let impactHandled = false;

    for (let step = 0; step < subSteps; step++) {
      this.x += this.vx * subDt;
      this.z += this.vz * subDt;

      const res = collisions.resolveVehicle(this.x, this.z, this.yaw, this.halfW, this.halfL);
      if (res.hit) {
        this.x = res.x;
        this.z = res.z;

        const vn = this.vx * res.normalX + this.vz * res.normalZ;
        if (vn < 0) {
          const impactSpeed = -vn;
          this.vx -= 1.34 * vn * res.normalX;
          this.vz -= 1.34 * vn * res.normalZ;
          this.vx *= 0.72;
          this.vz *= 0.72;
          this.lastImpactTime = performance.now();

          if (!impactHandled) {
            impactHandled = true;
            if (impactSpeed > 4.2) {
              // Determine whether hit was front, rear, or side for realistic chassis jolt & deformation!
              const dotFwd = res.normalX * newFwdX + res.normalZ * newFwdZ;
              const hitZone = dotFwd < -0.45 ? 'front' : dotFwd > 0.45 ? 'rear' : 'side';
              this.applyCrashJolt(res.normalX, res.normalZ, impactSpeed);
              this._spawnSparks(Math.min(12, Math.max(4, Math.floor(impactSpeed * 0.55))), this.x - res.normalX * this.halfW, this.z - res.normalZ * this.halfW);
              if (impactSpeed > 5.8) {
                const dmg = (impactSpeed - 5.2) * 2.15;
                this.takeDamage(dmg, onCrash ? () => onCrash(this, 'explode') : null, hitZone);
              }
              // Violent Motorcycle Wall Crash -> EJECT RIDER FLYING OVER THE HANDLEBARS!
              if (this.isMoto && !this.riderEjected && (this.driver || this.isTraffic) && impactSpeed > 11.2) {
                const launchVx = preImpactVx * 0.78 + res.normalX * (impactSpeed * 0.35);
                const launchVz = preImpactVz * 0.78 + res.normalZ * (impactSpeed * 0.35);
                if (onCrash) onCrash(this, 'moto_eject', impactSpeed, { launchVx, launchVz, normalX: res.normalX, normalZ: res.normalZ });
              }
              if (onCrash) onCrash(this, 'impact', impactSpeed);
            } else if (impactSpeed > 1.0) {
              if (impactSpeed > 2.4) {
                this._spawnSparks(2 + (Math.random() < 0.5 ? 1 : 0), this.x - res.normalX * this.halfW, this.z - res.normalZ * this.halfW);
              }
              if (onCrash) onCrash(this, 'impact', impactSpeed);
            }
          }
        }
      }
    }

    // Visual front wheel / handlebar steering + wheel spin
    this.steerVisual += (steer - this.steerVisual) * Math.min(1, dt * 11);
    const wheelSpin = fwdSpeed * dt * (this.isMoto ? 3.2 : 2.4);
    for (let i = 0; i < this.wheels.length; i++) {
      this.wheels[i].rotation.x += wheelSpin;
    }
    for (let i = 0; i < this.frontWheels.length; i++) {
      this.frontWheels[i].rotation.y = -this.steerVisual * 0.36;
    }
    if (this.motoHandlebar) {
      this.motoHandlebar.rotation.y = -this.steerVisual * 0.38;
    }

    // Independent 4-Wheel / 2-Wheel Suspension System (per-wheel ground sampling, spring-damper travel & chassis pitch/roll!)
    let terrainPitch = 0;
    let terrainRoll = 0;
    let targetVehY = this._lastGroundY + 0.04;
    const nSusp = this.wheelSusp.length;
    if (nSusp >= 2) {
      const sY = Math.sin(this.yaw);
      const cY = Math.cos(this.yaw);
      let hSum = 0;
      let curbThump = 0;

      // Sample exact ground elevation independently under every wheel!
      for (let i = 0; i < nSusp; i++) {
        const ws = this.wheelSusp[i];
        const wx = this.x + ws.lx * cY + ws.lz * sY;
        const wz = this.z - ws.lx * sY + ws.lz * cY;
        const h = getGroundHeight(wx, wz);
        if (!this.airborne && Math.abs(h - ws.lastGround) > 0.12 && Math.abs(fwdSpeed) > 1.5) {
          curbThump += h > ws.lastGround ? 0.55 : -0.38;
        }
        if (!this.airborne && this.flatTires[i] && Math.abs(fwdSpeed) > 6.5 && Math.random() < 0.25) {
          this._spawnSparks(1, wx, wz);
        }
        ws._curH = h;
        ws.lastGround = h;
        hSum += h;
      }

      const avgGround = hSum / nSusp;
      this._lastGroundY = avgGround;
      targetVehY = avgGround + 0.04;

      if (curbThump !== 0) {
        this.bounceVel += Math.max(-1.4, Math.min(1.6, curbThump));
      }

      if (this.isMoto && nSusp === 2) {
        const hF = this.wheelSusp[0]._curH;
        const hR = this.wheelSusp[1]._curH;
        terrainPitch = -Math.atan2(hF - hR, 1.5);
      } else if (nSusp === 4) {
        // wheelSusp order: 0=FL (-x,+z), 1=FR (+x,+z), 2=RL (-x,-z), 3=RR (+x,-z)
        const hFL = this.wheelSusp[0]._curH;
        const hFR = this.wheelSusp[1]._curH;
        const hRL = this.wheelSusp[2]._curH;
        const hRR = this.wheelSusp[3]._curH;
        const frontAvg = (hFL + hFR) * 0.5;
        const rearAvg = (hRL + hRR) * 0.5;
        const leftAvg = (hFL + hRL) * 0.5;
        const rightAvg = (hFR + hRR) * 0.5;

        const wheelBase = Math.max(1.2, (this.spec.length || 4.5) * 0.62);
        const trackWidth = Math.max(0.8, (this.spec.width || 1.9) * 0.94);
        terrainPitch = -Math.atan2(frontAvg - rearAvg, wheelBase);
        terrainRoll = Math.atan2(rightAvg - leftAvg, trackWidth);
      }
    } else {
      const groundY = getGroundHeight(this.x, this.z);
      this._lastGroundY = groundY;
      targetVehY = groundY + 0.04;
    }

    // F7: Stunt Ramp OBB Climbing, Launch & Airborne Ballistic Physics
    let onRamp = false;
    if (!this.airborne) {
      for (let i = 0; i < STUNT_RAMPS.length; i++) {
        const ramp = STUNT_RAMPS[i];
        const dx = this.x - ramp.x;
        const dz = this.z - ramp.z;
        if (dx * dx + dz * dz > 64) continue;
        const sinR = Math.sin(ramp.yaw);
        const cosR = Math.cos(ramp.yaw);
        const lz = dx * sinR + dz * cosR;
        const lx = dx * cosR - dz * sinR;
        if (Math.abs(lx) < ramp.width * 0.55 && Math.abs(lz) < ramp.length * 0.55) {
          onRamp = true;
          const rampFrac = Math.max(0, Math.min(1, (lz + ramp.length * 0.5) / ramp.length));
          const rampH = rampFrac * ramp.height;
          this.y += (targetVehY + rampH - this.y) * Math.min(1, dt * 24);

          const align = newFwdX * sinR + newFwdZ * cosR;
          terrainPitch = -Math.atan2(ramp.height, ramp.length) * align;

          if (lz > ramp.length * 0.36 && fwdSpeed > 10.5 && align > 0.35) {
            this.airborne = true;
            this.vy = Math.min(11.5, fwdSpeed * 0.35);
            this.airTime = 0;
            this.jumpStartX = this.x;
            this.jumpStartZ = this.z;
            this.lastRampName = ramp.name;
          }
          break;
        }
      }
    }

    if (this.airborne) {
      this.vy -= 19.5 * dt;
      this.y += this.vy * dt;
      this.airTime += dt;
      if (this.y <= targetVehY) {
        this.y = targetVehY;
        this.bounceVel = -Math.min(2.6, Math.abs(this.vy) * 0.25);
        this.airborne = false;
        this.vy = 0;
        if (this.airTime > 0.45) {
          const jumpDist = Math.hypot(this.x - this.jumpStartX, this.z - this.jumpStartZ);
          if (jumpDist >= 16) {
            onCrash?.(this, 'stunt_land', jumpDist, { rampName: this.lastRampName });
          }
        }
      }
    } else if (!onRamp) {
      this.y += (targetVehY - this.y) * Math.min(1, dt * 18);
    }

    // Per-wheel Hooke's law spring-damper travel (droop slightly while airborne)
    if (this.isMoto && nSusp === 2) {
      for (let i = 0; i < 2; i++) {
        const ws = this.wheelSusp[i];
        const planeY = (this.y - 0.04) - ws.lz * Math.sin(terrainPitch);
        const flatDrop = this.flatTires[i] ? -0.14 : 0;
        const targetOff = this.airborne
          ? -0.14
          : Math.max(-0.24, Math.min(0.14, (ws._curH - planeY) + flatDrop));
        ws.velY += ((targetOff - ws.offsetY) * 150 - ws.velY * 18) * dt;
        ws.offsetY = Math.max(-0.24, Math.min(0.14, ws.offsetY + ws.velY * dt));
        ws.pivot.position.y = ws.baseY + ws.offsetY;
      }
    } else if (nSusp === 4) {
      const baseGround = this.y - 0.04;
      for (let i = 0; i < 4; i++) {
        const ws = this.wheelSusp[i];
        const flatDrop = this.flatTires[i] ? -0.14 : 0;
        const targetOff = this.airborne
          ? -0.18
          : onRamp
            ? flatDrop
            : Math.max(-0.34, Math.min(0.22, (ws._curH - baseGround) + flatDrop));
        ws.velY += ((targetOff - ws.offsetY) * 145 - ws.velY * 17) * dt;
        ws.offsetY = Math.max(-0.34, Math.min(0.22, ws.offsetY + ws.velY * dt));
        ws.pivot.position.y = ws.baseY + ws.offsetY;
      }
    }

    // Realistic suspension pitch (airborne nose arc, moto wheelie/stoppie, terrain/ramp slope), lean banking & bump spring!
    const accelG = (fwdSpeed - prevSpeed) / Math.max(0.008, dt);
    let targetPitch, targetRoll;
    if (this.airborne) {
      targetPitch = Math.max(-0.36, Math.min(0.32, -this.vy * 0.032));
      targetRoll = this.isMoto ? Math.max(-0.56, Math.min(0.56, this.motoLean * 0.5)) : 0;
    } else if (this.isMoto) {
      const wheelieLift = this.isNitroActive ? -0.24 : (throttle > 0.7 && fwdSpeed > 2 && fwdSpeed < 15 ? -0.15 : 0);
      const stoppieDive = this.isBraking && fwdSpeed > 4 ? 0.14 : 0;
      targetPitch = Math.max(-0.34, Math.min(0.26, -accelG * 0.0075 + wheelieLift + stoppieDive + terrainPitch));
      targetRoll = Math.max(-0.56, Math.min(0.56, this.motoLean));
    } else {
      targetPitch = Math.max(-0.24, Math.min(0.24, -accelG * 0.0022 + terrainPitch));
      targetRoll = Math.max(-0.28, Math.min(0.28, (latSpeed * 0.009) - steer * speedFactor * 0.032 + terrainRoll));
    }

    this.pitchAngle += (targetPitch - this.pitchAngle) * Math.min(1, dt * 11);
    this.rollAngle += (targetRoll - this.rollAngle) * Math.min(1, dt * 10);

    // Damped spring suspension bounce
    this.bounceVel += (-this.bounceY * 65 - this.bounceVel * 9.5) * dt;
    this.bounceY += this.bounceVel * dt;

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
    if (this.bodyPivot) {
      this.bodyPivot.position.y = Math.max(-0.05, this.bounceY);
      this.bodyPivot.rotation.x = this.pitchAngle;
      this.bodyPivot.rotation.z = this.rollAngle;
    }

    const hasEmergencyBar = this.isPolice || this.type === 'ambulance' || this.type === 'firetruck';
    if (hasEmergencyBar && this.sirenRedMat && this.sirenBlueMat) {
      if (this.sirenActive) {
        this.sirenPhase += dt * 15;
        const flashA = Math.sin(this.sirenPhase) > 0;
        const isAmb = this.type === 'ambulance';
        const isFire = this.type === 'firetruck';
        if (flashA) {
          this.sirenRedMat.color.setRGB(3.2, 0.25, 0.25);
          this.sirenBlueMat.color.setRGB(0.08, 0.14, 0.25);
          if (this.sirenLightDesc) {
            this.sirenLightDesc.x = this.x;
            this.sirenLightDesc.y = this.y + (isFire ? 3.25 : isAmb ? 3.0 : 2.3);
            this.sirenLightDesc.z = this.z;
            this.sirenLightDesc.color = 0xff2626;
            this.sirenLightDesc.intensity = 4.8;
          }
        } else {
          this.sirenRedMat.color.setRGB(0.35, 0.06, 0.06);
          if (isAmb) this.sirenBlueMat.color.setRGB(0.25, 2.8, 1.15);
          else if (isFire) this.sirenBlueMat.color.setRGB(3.0, 2.8, 2.4);
          else this.sirenBlueMat.color.setRGB(0.25, 1.35, 3.4);
          if (this.sirenLightDesc) {
            this.sirenLightDesc.x = this.x;
            this.sirenLightDesc.y = this.y + (isFire ? 3.25 : isAmb ? 3.0 : 2.3);
            this.sirenLightDesc.z = this.z;
            this.sirenLightDesc.color = isAmb ? 0x26e88a : isFire ? 0xfff0cc : 0x2b8eff;
            this.sirenLightDesc.intensity = 4.8;
          }
        }
      } else {
        this.sirenRedMat.color.setRGB(0.35, 0.06, 0.06);
        this.sirenBlueMat.color.setRGB(0.08, 0.14, 0.28);
        if (this.sirenLightDesc) this.sirenLightDesc.intensity = 0;
      }
    }

    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      if (this.hp < this.maxHp * 0.48) {
        const smokeCol = this.hp < this.maxHp * 0.22 ? 0x1c1c1c : 0x767d87;
        this._spawnSmoke(smokeCol, this.isMoto ? 0.35 : 0.65, this.halfL * 0.65);
        this.smokeTimer = 0.14;
      } else if (this.isDrifting) {
        this._spawnSmoke(0xc2cad6, 0.44, -this.halfL * 0.72);
        this.smokeTimer = 0.09;
      } else if ((this.type === 'camion' || this.type === 'colectivo') && throttle > 0.5 && Math.abs(fwdSpeed) > 2.5) {
        this._spawnSmoke(0x3a3e46, 0.34, -this.halfL * 0.78);
        this.smokeTimer = 0.26;
      }
    }
  }

  _updateFX(dt) {
    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const p = this.smokeParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        p.active = false;
        this.smokeParticles.splice(i, 1);
      } else {
        p.mesh.position.y += dt * 2.4;
        p.mesh.scale.addScalar(dt * 1.1);
        p.mesh.material.opacity = (p.life / p.maxLife) * 0.5;
      }
    }

    for (let i = this.sparkParticles.length - 1; i >= 0; i--) {
      const s = this.sparkParticles[i];
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
        s.active = false;
        this.sparkParticles.splice(i, 1);
      } else {
        s.vy -= 15.5 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y = Math.max(0.08, s.mesh.position.y + s.vy * dt);
        s.mesh.position.z += s.vz * dt;
        if (s.spin) {
          s.mesh.rotation.x += s.spin * dt;
          s.mesh.rotation.z += s.spin * 0.7 * dt;
        }
      }
    }

    if (this.explosionMesh) {
      this.explosionTimer -= dt;
      if (this.explosionTimer <= 0) {
        this.scene.remove(this.explosionMesh);
        this.explosionMesh.material.dispose();
        this.explosionMesh = null;
      } else {
        const t = 1 - this.explosionTimer / 0.8;
        this.explosionMesh.scale.setScalar((this.explosionBaseScale || 3.0) * (1 + t * 2.2));
        this.explosionMesh.material.opacity = Math.max(0, (1 - t) * 0.92);
      }
    }
  }

  /**
   * Exact 2D OBB SAT Vehicle-to-Vehicle collision resolver with localized damage zones & sparks!
   */
  static resolveVehiclePair(a, b, onCrash = null) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;

    const maxR = a.boundingRadius + b.boundingRadius;
    if (dx * dx + dz * dz >= maxR * maxR) return;

    const sinA = Math.sin(a.yaw);
    const cosA = Math.cos(a.yaw);
    const sinB = Math.sin(b.yaw);
    const cosB = Math.cos(b.yaw);

    const aFx = sinA, aFz = cosA;
    const aRx = cosA, aRz = -sinA;
    const bFx = sinB, bFz = cosB;
    const bRx = cosB, bRz = -sinB;

    let minOverlap = Infinity;
    let bestNx = 0;
    let bestNz = 0;

    for (let axisIdx = 0; axisIdx < 4; axisIdx++) {
      let ux, uz;
      if (axisIdx === 0) { ux = aRx; uz = aRz; }
      else if (axisIdx === 1) { ux = aFx; uz = aFz; }
      else if (axisIdx === 2) { ux = bRx; uz = bRz; }
      else { ux = bFx; uz = bFz; }

      const projA = Math.abs(ux * aRx + uz * aRz) * a.halfW + Math.abs(ux * aFx + uz * aFz) * a.halfL;
      const projB = Math.abs(ux * bRx + uz * bRz) * b.halfW + Math.abs(ux * bFx + uz * bFz) * b.halfL;
      const centerDot = dx * ux + dz * uz;
      const overlap = projA + projB - Math.abs(centerDot);
      if (overlap <= 0) return;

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

    const correction = Math.max(0, minOverlap - 0.01) * 0.92;
    const ratioA = invMassA / invMassSum;
    const ratioB = invMassB / invMassSum;

    a.x -= bestNx * correction * ratioA;
    a.z -= bestNz * correction * ratioA;
    b.x += bestNx * correction * ratioB;
    b.z += bestNz * correction * ratioB;

    a.mesh.position.set(a.x, a.y, a.z);
    b.mesh.position.set(b.x, b.y, b.z);

    const preVxA = a.vx;
    const preVzA = a.vz;
    const preVxB = b.vx;
    const preVzB = b.vz;

    const rvx = b.vx - a.vx;
    const rvz = b.vz - a.vz;
    const velAlongNormal = rvx * bestNx + rvz * bestNz;
    if (velAlongNormal > 0) return;

    const restitution = 0.28;
    const jNormal = (-(1 + restitution) * velAlongNormal) / invMassSum;

    a.vx -= jNormal * invMassA * bestNx;
    a.vz -= jNormal * invMassA * bestNz;
    b.vx += jNormal * invMassB * bestNx;
    b.vz += jNormal * invMassB * bestNz;

    const tx = -bestNz;
    const tz = bestNx;
    const velAlongTangent = rvx * tx + rvz * tz;
    const jTangent = Math.max(-jNormal * 0.28, Math.min(jNormal * 0.28, -velAlongTangent / invMassSum));
    a.vx -= jTangent * invMassA * tx;
    a.vz -= jTangent * invMassA * tz;
    b.vx += jTangent * invMassB * tx;
    b.vz += jTangent * invMassB * tz;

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

    a.speed = a.vx * aFx + a.vz * aFz;
    b.speed = b.vx * bFx + b.vz * bFz;

    const impactSpeed = -velAlongNormal;
    if (impactSpeed > 4.2) {
      const now = performance.now();
      a.lastImpactTime = now;
      b.lastImpactTime = now;

      const dotA = bestNx * aFx + bestNz * aFz;
      const dotB = -bestNx * bFx - bestNz * bFz;
      const zoneA = dotA > 0.45 ? 'front' : dotA < -0.45 ? 'rear' : 'side';
      const zoneB = dotB > 0.45 ? 'front' : dotB < -0.45 ? 'rear' : 'side';

      a.applyCrashJolt(-bestNx, -bestNz, impactSpeed);
      b.applyCrashJolt(bestNx, bestNz, impactSpeed);
      a._spawnSparks(Math.min(10, Math.max(4, Math.floor(impactSpeed * 0.5))), contactX, contactZ);

      if (impactSpeed > 5.8) {
        const dmg = (impactSpeed - 5.2) * 1.85;
        a.takeDamage(dmg * ratioA, onCrash ? () => onCrash(a, 'explode') : null, zoneA);
        b.takeDamage(dmg * ratioB, onCrash ? () => onCrash(b, 'explode') : null, zoneB);
      }

      // Heavy Vehicle-vs-Moto Crash -> EJECT MOTO RIDER FLYING THROUGH THE AIR (Player OR NPC)!
      if (a.isMoto && !a.riderEjected && (a.driver || a.isTraffic) && impactSpeed > 9.5) {
        const launchVx = preVxA * 0.65 - bestNx * (impactSpeed * 0.72);
        const launchVz = preVzA * 0.65 - bestNz * (impactSpeed * 0.72);
        if (onCrash) onCrash(a, 'moto_eject', impactSpeed, { launchVx, launchVz, normalX: -bestNx, normalZ: -bestNz, hitter: b });
      }
      if (b.isMoto && !b.riderEjected && (b.driver || b.isTraffic) && impactSpeed > 9.5) {
        const launchVx = preVxB * 0.65 + bestNx * (impactSpeed * 0.72);
        const launchVz = preVzB * 0.65 + bestNz * (impactSpeed * 0.72);
        if (onCrash) onCrash(b, 'moto_eject', impactSpeed, { launchVx, launchVz, normalX: bestNx, normalZ: bestNz, hitter: a });
      }

      if (onCrash) onCrash(a, 'impact', impactSpeed);
      if (onCrash) onCrash(b, 'impact', impactSpeed);
    } else if (impactSpeed > 1.0) {
      if (onCrash) onCrash(a, 'impact', impactSpeed);
      if (onCrash) onCrash(b, 'impact', impactSpeed);
    }
  }

  dispose() {
    this.scene.remove(this.mesh);
    if (this._ownedGeos) {
      for (const geo of this._ownedGeos) geo.dispose();
      this._ownedGeos.clear();
    }
    if (this._ownedMats) {
      for (const mat of this._ownedMats) mat.dispose();
      this._ownedMats.clear();
    }
    for (const p of this.smokeParticles) {
      p.mesh.visible = false;
      p.active = false;
    }
    this.smokeParticles = [];
    for (const s of this.sparkParticles) {
      s.mesh.visible = false;
      s.active = false;
    }
    this.sparkParticles = [];
    if (this.explosionMesh) {
      this.scene.remove(this.explosionMesh);
      this.explosionMesh.material.dispose();
      this.explosionMesh = null;
    }
  }
}
