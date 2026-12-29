import * as THREE from 'three';
import { GARAGE_SERVICES } from '../config/constants.js';

/**
 * Expanded 10x10 Buenos Aires + Zona Residencial + Campo Pampeano grid (752m x 752m),
 * partitioned into 5x5 streamable Zone Chunks (25 chunks of 2x2 blocks each)
 * so RAM/VRAM stays flat at 60 FPS!
 * All classic landmarks (Obelisco, Taller El Ruso, Plaza, Callejón, Puerto) keep
 * their exact world coordinates while extending North & West into Belgrano & La Pampa.
 */
export const ROAD_X = [-440, -368, -296, -224, -152, -80, 0, 80, 152, 224, 296];
export const ROAD_Z = [-440, -368, -296, -224, -152, -80, 0, 80, 152, 224, 296];
export const AVENUE_IDX = 6;
export const GRID_BLOCKS = 10;
export const ZONE_GRID = 5; // 5x5 streamable zones of 2x2 blocks
export const WORLD_MIN = -448;
export const WORLD_MAX = 304;

export function getRoadHalfWidth(index) {
  return index === AVENUE_IDX ? 16 : 8;
}

export function getLaneOffset(index) {
  return index === AVENUE_IDX ? 9.5 : 4.0;
}

/**
 * Exact surface ground height at world (x, z) (zero allocations):
 * - Paved asphalt roads: 0.04 (flush with road surface)
 * - Rural Campo Pampeano grass blocks: 0.08
 * - Urban / Belgrano / Puerto sidewalks & Pier: 0.28
 * - Indoors / Subte (x > 400 or z > 400): 0.28
 */
export function getGroundHeight(x, z) {
  if (x > 400 || z > 400) return 0.28;
  // Puerto Pier deck extends east past WORLD_MAX
  if (x > WORLD_MAX && z >= 36 && z <= 52) return 0.28;

  for (let i = 0; i < ROAD_X.length; i++) {
    if (Math.abs(x - ROAD_X[i]) < getRoadHalfWidth(i)) return 0.04;
  }
  for (let j = 0; j < ROAD_Z.length; j++) {
    if (Math.abs(z - ROAD_Z[j]) < getRoadHalfWidth(j)) return 0.04;
  }

  // Rural Campo Pampeano western columns (x < -296)
  if (x < -296) return 0.08;
  return 0.28;
}

export function isSignalIntersection(ri, rj) {
  // Traffic lights on urban & residential intersections (not rural campo edges or Obelisco center)
  if (ri < 2 || ri > 9 || rj < 2 || rj > 9) return false;
  if (ri === AVENUE_IDX && rj === AVENUE_IDX) return false;
  // Every avenue intersection + checkerboard of city/residential intersections
  return ri === AVENUE_IDX || rj === AVENUE_IDX || (ri + rj) % 2 === 0;
}

export function getBlockBounds(gx, gz) {
  const minX = ROAD_X[gx] + getRoadHalfWidth(gx);
  const maxX = ROAD_X[gx + 1] - getRoadHalfWidth(gx + 1);
  const minZ = ROAD_Z[gz] + getRoadHalfWidth(gz);
  const maxZ = ROAD_Z[gz + 1] - getRoadHalfWidth(gz + 1);
  return {
    gx,
    gz,
    minX,
    maxX,
    minZ,
    maxZ,
    cx: (minX + maxX) * 0.5,
    cz: (minZ + maxZ) * 0.5,
    width: maxX - minX,
    depth: maxZ - minZ
  };
}

export const LANDMARKS = {
  OBELISCO: { x: 0, z: 0, label: 'Obelisco' },
  GARAGE: { x: -188, z: 112, entryX: -188, entryZ: 146, label: 'Taller El Ruso' },
  PLAZA: { x: -116, z: -116, label: 'Plaza Porteña' },
  CALLEJON_SUR: { x: -44, z: 184, entryX: -44, entryZ: 152, label: 'Callejón del Sur' },
  PUERTO_DARSENA: { x: 260, z: 44, entryX: 224, entryZ: 44, label: 'Dársena Sur' },
  OBELISCO_SPORT_SPAWN: { x: 28, z: -26, label: 'Av. 9 de Julio' },
  RESIDENCIAL_BELGRANO: { x: -116, z: -332, label: 'Belgrano Residencial' },
  CAMPO_ESTANCIA: { x: -404, z: -44, label: 'Estancia La Pampa' },
  CAMPO_GALPON: { x: -404, z: -32, label: 'Galpón Rural' },
  HOSPITAL: { x: -116, z: 116, spawnX: -116, spawnZ: 138, label: 'Hospital Porteño (SAME)' },
  COMISARIA: { x: 116, z: -188, spawnX: 116, spawnZ: -166, label: 'Comisaría 1ª (FPF)' }
};

export const STUNT_RAMPS = [
  { id: 'darsena', name: 'SALTO DÁRSENA SUR', x: 224, z: 10, yaw: 0, width: 4.4, length: 9.0, height: 2.2 },
  { id: 'nueve_julio', name: 'SALTO AV. 9 DE JULIO', x: 6, z: 108, yaw: Math.PI, width: 4.4, length: 9.0, height: 2.1 },
  { id: 'campo', name: 'SALTO CAMPO PAMPEANO', x: -368, z: -120, yaw: 0, width: 4.8, length: 9.5, height: 2.3 },
  { id: 'costanera', name: 'SALTO COSTANERA NORTE', x: 224, z: -120, yaw: 0, width: 4.4, length: 9.0, height: 2.2 }
];

export function getDistrictName(x, z) {
  if (x < -368 || (x < -296 && (z < -296 || z > 152))) return 'CAMPO PAMPEANO · RUTA OESTE';
  if (z < -296 || (x < -296 && z >= -296 && z <= 152)) return 'ZONA RESIDENCIAL · BELGRANO';
  if (x > 224) return 'PUERTO / DÁRSENA SUR';
  if (Math.abs(x) < 95 && Math.abs(z) < 95) return 'MICROCENTRO · OBELISCO';
  if (x >= -152 && x <= -16 && z >= -152 && z <= -80) return 'PLAZA PORTEÑA';
  if (z > 140) return 'ZONA SUR · SAN TELMO';
  if (x < -152 && z > 60) return 'BARRIO BOEDO · EL GALPÓN';
  if (z < -152) return 'BARRIO NORTE';
  return 'CENTRO PORTEÑO';
}

export class CityBuilder {
  constructor(scene, textureGen, collisionSystem) {
    this.scene = scene;
    this.tex = textureGen;
    this.collisions = collisionSystem;

    this.exteriorRoot = new THREE.Group();
    this.scene.add(this.exteriorRoot);

    this.waterMesh = null;
    this.waterPBR = null;
    this.rainLines = null;
    this.rainMat = null;
    this.rainPositions = null;
    this.rainCount = 460;
    this.qualityRainRatio = 0.72;

    // 4-phase realistic traffic light cycle:
    // 0: ns_green (8s), 1: ns_yellow (2.2s), 2: ew_green (8s), 3: ew_yellow (2.2s)
    this.trafficLightHeads = [];
    this.trafficLightTimer = 0;
    this.signalPhase = 0;

    // Animated countryside windmills & dynamic destructible street props (lamps, signals, bins, trees, fences)
    this.windmillBlades = [];
    this.breakableProps = [];

    // 5x5 Streaming state (25 chunks total, max 9 loaded at once)
    this.loadedZones = new Map();
    this.loadQueue = [];
    this.currentZoneX = -99;
    this.currentZoneZ = -99;
    this.streamLoadRadius = 1;
    this.streamUnloadRadius = 2;
    this._activeLightSources = [];
    this._landmarkLights = [];

    this.minimapData = {
      worldMin: WORLD_MIN,
      worldMax: WORLD_MAX,
      roadsX: ROAD_X.map((pos, i) => ({ pos, half: getRoadHalfWidth(i) })),
      roadsZ: ROAD_Z.map((pos, i) => ({ pos, half: getRoadHalfWidth(i) })),
      blocks: [],
      buildings: [],
      waterStartX: WORLD_MAX
    };

    this._shared = null;
  }

  getSignalAxisState() {
    if (this.signalPhase === 0) return 'ns_green';
    if (this.signalPhase === 1) return 'ns_yellow';
    if (this.signalPhase === 2) return 'ew_green';
    return 'ew_yellow';
  }

  setQualityRainRatio(ratio) {
    this.qualityRainRatio = ratio;
  }

  setExteriorVisible(visible) {
    this.exteriorRoot.visible = visible;
  }

  getStreamingStats() {
    return {
      loaded: this.loadedZones.size,
      total: ZONE_GRID * ZONE_GRID,
      zoneLabel: `${Math.max(0, this.currentZoneX)},${Math.max(0, this.currentZoneZ)}`
    };
  }

  /**
   * Returns lightweight light descriptors from all currently loaded chunks
   * so Engine.js can bind them to a fixed PointLight pool (zero shader recompile freezes!).
   */
  getActiveLightSources() {
    const out = this._activeLightSources;
    out.length = 0;
    for (let i = 0; i < this._landmarkLights.length; i++) {
      out.push(this._landmarkLights[i]);
    }
    for (const zone of this.loadedZones.values()) {
      const ls = zone.lightSources;
      if (!ls) continue;
      for (let i = 0; i < ls.length; i++) {
        out.push(ls[i]);
      }
    }
    return out;
  }

  _seededRand(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  _getBlockType(gx, gz) {
    // Classic core landmarks shifted +2 into the 10x10 grid so world coords stay identical!
    if (gx === 3 && gz === 7) return 'garage';
    if (gx === 4 && gz === 7) return 'hospital';
    if (gx === 7 && gz === 3) return 'comisaria';
    if (gx === 5 && gz === 8) return 'callejon';
    if ((gx === 4 || gx === 5) && gz === 4) return 'park';
    if (gx === 9 && gz === 6) return 'puerto_dock';
    if (gx === 9 && gz >= 2) return 'puerto';

    // Countryside / Campo Pampeano (West belt & rural corners)
    if (gx === 0 && gz === 5) return 'estancia';
    if (gx === 0 || (gx === 1 && (gz <= 1 || gz >= 8))) return 'campo';

    // Residential Zone (Belgrano / Palermo Viejo — North belt & West residential belt)
    if (gz <= 1 || (gx === 1 && gz >= 2 && gz <= 7)) return 'residencial';

    if (gx >= 4 && gx <= 7 && gz >= 4 && gz <= 7) return 'centro';
    return 'barrio';
  }

  _worldToZone(x, z) {
    const nx = (x - WORLD_MIN) / (WORLD_MAX - WORLD_MIN);
    const nz = (z - WORLD_MIN) / (WORLD_MAX - WORLD_MIN);
    return {
      zx: Math.max(0, Math.min(ZONE_GRID - 1, Math.floor(nx * ZONE_GRID))),
      zz: Math.max(0, Math.min(ZONE_GRID - 1, Math.floor(nz * ZONE_GRID)))
    };
  }

  build() {
    this._initSharedResources();
    this._registerStaticCollisionsAndMinimap();
    this._buildGroundAndRoads();
    this._buildWaterAndQuay();
    this._buildObelisco();
    this._buildStuntRamps();
    this._buildSlantedRain();

    this.forceLoadAround(0, 0);
    return this.minimapData;
  }

  _initSharedResources() {
    const swPBR = this.tex.getSidewalkPBR();
    const glowTex = this.tex.getGlowSpriteTexture();

    const makeFacadeMat = (variant, seed, emissiveIntensity = 0.9) => {
      const pbr = this.tex.getBuildingPBR(variant, seed);
      return new THREE.MeshStandardMaterial({
        map: pbr.map,
        normalMap: pbr.normalMap,
        emissiveMap: pbr.emissiveMap,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity,
        roughness: 0.85,
        metalness: variant === 'office' ? 0.12 : 0.05,
        normalScale: new THREE.Vector2(0.65, 0.65)
      });
    };

    const containerColors = ['#8f2c24', '#1f4970', '#9a5a24', '#26593b'];
    const poolGeo = new THREE.PlaneGeometry(13.5, 13.5);
    poolGeo.rotateX(-Math.PI / 2);

    // Pitched roof prism geometry for residential chalets
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-0.5, 0);
    roofShape.lineTo(0.5, 0);
    roofShape.lineTo(0, 0.5);
    roofShape.closePath();
    const pitchedRoofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 1, bevelEnabled: false });
    pitchedRoofGeo.translate(0, 0, -0.5);

    this._shared = {
      unitBox: new THREE.BoxGeometry(1, 1, 1),
      unitCyl: new THREE.CylinderGeometry(1, 1, 1, 10),
      pitchedRoofGeo,
      hayBaleGeo: new THREE.CylinderGeometry(0.9, 0.9, 1.5, 10),
      poleGeo: new THREE.CylinderGeometry(0.12, 0.18, 7.8, 6),
      armGeo: new THREE.BoxGeometry(2.5, 0.14, 0.14),
      bulbGeo: new THREE.BoxGeometry(0.78, 0.24, 0.38),
      poolGeo,
      newsBodyGeo: new THREE.BoxGeometry(2.6, 2.3, 1.5),
      newsRoofGeo: new THREE.BoxGeometry(2.9, 0.24, 2.0),
      newsRackGeo: new THREE.BoxGeometry(2.2, 0.9, 0.22),
      binGeo: new THREE.CylinderGeometry(0.32, 0.28, 0.92, 8),
      treeTrunkGeo: new THREE.CylinderGeometry(0.22, 0.3, 3.2, 6),
      treeCrownGeo: new THREE.DodecahedronGeometry(2.05, 0),
      eucTrunkGeo: new THREE.CylinderGeometry(0.24, 0.36, 6.2, 6),
      eucCrownGeo: new THREE.DodecahedronGeometry(2.6, 0),
      signalPoleGeo: new THREE.CylinderGeometry(0.11, 0.15, 6.4, 6),
      signalArmGeo: new THREE.BoxGeometry(4.2, 0.14, 0.14),
      signalBoxGeo: new THREE.BoxGeometry(0.52, 1.58, 0.52),
      signalLensGeo: new THREE.SphereGeometry(0.15, 8, 6),
      acUnitGeo: new THREE.BoxGeometry(0.95, 0.62, 0.45),
      spireGeo: new THREE.CylinderGeometry(0.06, 0.16, 7.5, 6),
      beaconGeo: new THREE.SphereGeometry(0.22, 6, 6),
      fencePostGeo: new THREE.CylinderGeometry(0.09, 0.11, 1.35, 6),
      hydrantGeo: new THREE.CylinderGeometry(0.18, 0.22, 0.82, 8),
      phoneBoothGeo: new THREE.BoxGeometry(1.05, 2.35, 1.05),
      umbrellaPoleGeo: new THREE.CylinderGeometry(0.04, 0.05, 2.3, 6),
      umbrellaTopGeo: new THREE.ConeGeometry(1.35, 0.48, 8),
      cafeTableGeo: new THREE.CylinderGeometry(0.55, 0.55, 0.08, 10),

      hydrantMat: new THREE.MeshStandardMaterial({ color: 0xb82222, roughness: 0.45, metalness: 0.35 }),
      phoneMat: new THREE.MeshStandardMaterial({ color: 0x1d4f8c, roughness: 0.38, metalness: 0.4 }),
      umbrellaMat: new THREE.MeshStandardMaterial({ color: 0xb82828, roughness: 0.78 }),
      tableMat: new THREE.MeshStandardMaterial({ color: 0xdcd6c8, roughness: 0.72 }),
      ironRailMat: new THREE.MeshStandardMaterial({ color: 0x16191f, metalness: 0.72, roughness: 0.4 }),
      acMat: new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.68, metalness: 0.2 }),
      beaconMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.3, 0.3) }),

      sidewalkMat: new THREE.MeshStandardMaterial({
        map: swPBR.map,
        normalMap: swPBR.normalMap,
        roughness: 0.88,
        metalness: 0.04,
        normalScale: new THREE.Vector2(0.55, 0.55)
      }),
      concreteMat: new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.88 }),
      roofMat: new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.92 }),
      tileRoofRedMat: new THREE.MeshStandardMaterial({ color: 0x7a3425, roughness: 0.82 }),
      tileRoofSlateMat: new THREE.MeshStandardMaterial({ color: 0x344150, roughness: 0.78 }),
      chaletWallMats: [
        new THREE.MeshStandardMaterial({ color: 0xd2c4aa, roughness: 0.86 }),
        new THREE.MeshStandardMaterial({ color: 0xbda892, roughness: 0.86 }),
        new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.84 }),
        new THREE.MeshStandardMaterial({ color: 0xbfa08a, roughness: 0.86 })
      ],
      chaletWinMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.22, 0.72) }),
      brickFenceMat: new THREE.MeshStandardMaterial({ color: 0x6b3a2e, roughness: 0.9 }),
      woodFenceMat: new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.92 }),
      barnRedMat: new THREE.MeshStandardMaterial({ color: 0x7d2922, roughness: 0.82 }),
      siloMetalMat: new THREE.MeshStandardMaterial({ color: 0x9aa4b0, metalness: 0.65, roughness: 0.38 }),
      hayMat: new THREE.MeshStandardMaterial({ color: 0xba9645, roughness: 0.95 }),
      dirtMat: new THREE.MeshStandardMaterial({ color: 0x5a4834, roughness: 0.96 }),
      pampaGrassMat: new THREE.MeshStandardMaterial({ map: this.tex.getGrassTexture(), color: 0x7a965a, roughness: 0.96 }),

      trimMat: new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.84 }),
      balconyMat: new THREE.MeshStandardMaterial({ color: 0x454a52, roughness: 0.86 }),
      grassMat: new THREE.MeshStandardMaterial({ map: this.tex.getGrassTexture(), roughness: 0.95 }),
      pathMat: new THREE.MeshStandardMaterial({ color: 0x5c6068, roughness: 0.88 }),
      trunkMat: new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 }),
      crownMat: new THREE.MeshStandardMaterial({ color: 0x1e3f28, roughness: 0.9 }),
      jacarandaMat: new THREE.MeshStandardMaterial({ color: 0x5a3f82, roughness: 0.88 }),
      benchMat: new THREE.MeshStandardMaterial({ color: 0x523c29, roughness: 0.82 }),
      awningRedMat: new THREE.MeshStandardMaterial({ color: 0xa62626, roughness: 0.78 }),
      awningBlueMat: new THREE.MeshStandardMaterial({ color: 0x1e538c, roughness: 0.78 }),
      craneMat: new THREE.MeshStandardMaterial({ color: 0xc88f1d, roughness: 0.58, metalness: 0.32 }),
      poleMat: new THREE.MeshStandardMaterial({ color: 0x262c35, metalness: 0.55, roughness: 0.5 }),
      bulbMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.95, 1.4, 0.76) }),
      coolBulbMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.85, 2.35) }),
      poolMat: new THREE.MeshBasicMaterial({
        map: glowTex,
        color: 0xffba63,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }),
      coolPoolMat: new THREE.MeshBasicMaterial({
        map: glowTex,
        color: 0x99d0ff,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }),
      lampHaloMat: new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffc66e,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }),
      coolHaloMat: new THREE.SpriteMaterial({
        map: glowTex,
        color: 0x99d0ff,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }),
      contactShadowGeo: new THREE.CircleGeometry(0.95, 10).rotateX(-Math.PI / 2),
      contactShadowMat: new THREE.MeshBasicMaterial({
        color: 0x05070a,
        transparent: true,
        opacity: 0.30,
        depthWrite: false
      }),
      signalBoxMat: new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.55, metalness: 0.35 }),
      // Shared traffic light bulb materials (updated once per phase — zero per-frame allocations!)
      sigRedOn: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.22, 0.22) }),
      sigRedOff: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 0.04, 0.04) }),
      sigYelOn: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.85, 0.18) }),
      sigYelOff: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 0.16, 0.03) }),
      sigGrnOn: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 2.35, 0.78) }),
      sigGrnOff: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.18, 0.08) }),

      newsGreenMat: new THREE.MeshStandardMaterial({ color: 0x164a32, roughness: 0.65, metalness: 0.25 }),
      newsRackMat: new THREE.MeshStandardMaterial({ color: 0xd6c79c, roughness: 0.85 }),
      binMat: new THREE.MeshStandardMaterial({ color: 0x2d3845, roughness: 0.7, metalness: 0.35 }),
      shelterMat: new THREE.MeshStandardMaterial({ color: 0x2a3545, metalness: 0.5, roughness: 0.45 }),
      busSignMat: new THREE.MeshBasicMaterial({
        map: this.tex.getSignTexture('PARADA 60', '#0b1c36', '#4dd2ff', '#4dd2ff')
      }),

      officeMats: [0, 1, 2, 3].map((s) => makeFacadeMat('office', s, 0.92)),
      barrioMats: [0, 1, 2, 3].map((s) => makeFacadeMat('barrio', s, 0.85)),
      kioscoMats: [0, 1].map((s) => makeFacadeMat('kiosco', s, 1.0)),
      warehouseMats: [0, 1].map((s) => makeFacadeMat('warehouse', s, 0.8)),
      containerMats: containerColors.map((col) => {
        const pbr = this.tex.getContainerPBR(col);
        return new THREE.MeshStandardMaterial({
          map: pbr.map,
          normalMap: pbr.normalMap,
          roughness: 0.68,
          metalness: 0.25
        });
      }),
      neonConfigs: [
        { text: 'KIOSCO 24 HS', bg: '#260b0a', fg: '#f5dec0', bd: '#c94136', glowHex: 0xc94136 },
        { text: 'BAR - BILLARES', bg: '#1c1509', fg: '#f4c65d', bd: '#f4c65d', glowHex: 0xf4c65d },
        { text: 'COMPRO ORO', bg: '#241e09', fg: '#f2d04e', bd: '#f2d04e', glowHex: 0xf2d04e },
        { text: 'ESTACIONAMIENTO', bg: '#1a1a16', fg: '#ece3c2', bd: '#b8aa7a', glowHex: 0xd9cca0 },
        { text: 'HOTEL BAIRES', bg: '#1e0814', fg: '#ff4d79', bd: '#ff4d79', glowHex: 0xff4d79 },
        { text: 'PIZZERÍA', bg: '#1c0a06', fg: '#ff7038', bd: '#ffd166', glowHex: 0xff7038 },
        { text: 'TEATRO SUR', bg: '#201306', fg: '#ffc44d', bd: '#ffc44d', glowHex: 0xffc44d }
      ]
    };
  }

  _registerStaticCollisionsAndMinimap() {
    for (let gx = 0; gx < GRID_BLOCKS; gx++) {
      for (let gz = 0; gz < GRID_BLOCKS; gz++) {
        const b = getBlockBounds(gx, gz);
        const type = this._getBlockType(gx, gz);
        const seed = gx * 31 + gz * 17 + 7;

        this.minimapData.blocks.push({ minX: b.minX, minZ: b.minZ, w: b.width, d: b.depth, type });

        const addCol = (cx, cz, w, h, d, tag) => {
          this.collisions.addBox(cx - w * 0.5, cz - d * 0.5, cx + w * 0.5, cz + d * 0.5, h + 0.3, tag);
          this.minimapData.buildings.push({ x: cx - w * 0.5, z: cz - d * 0.5, w, d });
        };

        if (type === 'park') {
          this.collisions.addBox(b.cx - 3.4, b.cz - 3.4, b.cx + 3.4, b.cz + 3.4, 2, 'fountain');
        } else if (type === 'garage') {
          addCol(b.cx, b.cz - 14, 42, 9.5, 18, 'garage');
          addCol(b.cx - 22, b.cz + 8, 4, 4.5, 24, 'wall');
          addCol(b.cx + 22, b.cz + 8, 4, 4.5, 24, 'wall');
        } else if (type === 'hospital') {
          addCol(b.cx, b.cz - 10, 44, 17, 24, 'hospital');
        } else if (type === 'comisaria') {
          addCol(b.cx, b.cz - 10, 42, 13, 24, 'comisaria');
        } else if (type === 'callejon') {
          addCol(b.cx - 17, b.cz, 14, 11, 44, 'callejon_wall');
          addCol(b.cx + 17, b.cz, 14, 10, 44, 'callejon_wall');
          addCol(b.cx, b.cz + 17, 22, 9.5, 12, 'callejon_wall');
          this.collisions.addBox(b.cx - 7.7, b.cz - 5.2, b.cx - 5.3, b.cz - 2.8, 2, 'crate');
          this.collisions.addBox(b.cx + 5.2, b.cz + 1.1, b.cx + 8.4, b.cz + 2.9, 2, 'dumpster');
        } else if (type === 'puerto_dock') {
          addCol(b.cx - 10, b.cz - 18, 12, 6, 4, 'container');
          addCol(b.cx + 8, b.cz - 18, 12, 3, 4, 'container');
          addCol(b.cx - 10, b.cz + 18, 12, 6, 4, 'container');
          addCol(b.cx + 8, b.cz + 18, 12, 3, 4, 'container');
          this.collisions.addBox(b.cx + 12.8, b.cz - 9.2, b.cx + 19.2, b.cz - 2.8, 20, 'crane');
        } else if (type === 'puerto') {
          const r = this._seededRand(seed);
          if (r > 0.45) {
            addCol(b.cx - 10, b.cz, 22, 10.5, 38, 'puerto');
            addCol(b.cx + 12, b.cz - 10, 12, 6, 4, 'container');
            addCol(b.cx + 12, b.cz + 10, 12, 3, 4, 'container');
          } else {
            addCol(b.cx - 11, b.cz - 12, 12, 6, 4, 'container');
            addCol(b.cx - 11, b.cz + 10, 12, 6, 4, 'container');
            addCol(b.cx + 11, b.cz - 12, 12, 3, 4, 'container');
            addCol(b.cx + 11, b.cz + 10, 12, 6, 4, 'container');
            if (b.gz % 2 === 0) {
              this.collisions.addBox(b.cx + 11.8, b.cz - 3.2, b.cx + 18.2, b.cz + 3.2, 20, 'crane');
            }
          }
        } else if (type === 'estancia') {
          // Estancia La Pampa: main house + rural barn (open front) + twin grain silos + windmill base
          addCol(b.cx - 12, b.cz - 14, 18, 6.2, 12, 'estancia');
          addCol(b.cx + 12, b.cz - 14, 16, 7.2, 14, 'barn');
          this.collisions.addBox(b.cx + 16, b.cz + 2, b.cx + 22, b.cz + 16, 11, 'silo');
          this.collisions.addBox(b.cx - 18, b.cz + 10, b.cx - 14, b.cz + 14, 12, 'windmill');
        } else if (type === 'campo') {
          // Open pampa fields with occasional rural barn & eucalyptus trunks (mostly drivable off-road!)
          const r = this._seededRand(seed);
          if (r > 0.68) {
            addCol(b.cx, b.cz - 8, 14, 5.8, 10, 'barn');
          }
          for (let t = 0; t < 4; t++) {
            const tx = b.minX + 6 + this._seededRand(seed + t * 11) * (b.width - 12);
            const tz = b.minZ + 6 + this._seededRand(seed + t * 23) * (b.depth - 12);
            if (Math.hypot(tx - b.cx, tz - (b.cz - 8)) > 11) {
              this.collisions.addBox(tx - 0.6, tz - 0.6, tx + 0.6, tz + 0.6, 8, 'tree');
            }
          }
        } else if (type === 'residencial') {
          // Belgrano / Palermo Viejo: 4 detached chalets with front gardens
          const lots = [
            { ox: -13, oz: -13, w: 14, d: 12 },
            { ox: 13, oz: -13, w: 14, d: 12 },
            { ox: -13, oz: 13, w: 14, d: 12 },
            { ox: 13, oz: 13, w: 14, d: 12 }
          ];
          for (let i = 0; i < lots.length; i++) {
            const r = this._seededRand(seed + i * 21);
            const h = 4.6 + (r > 0.55 ? 2.6 : 0);
            addCol(b.cx + lots[i].ox, b.cz + lots[i].oz, lots[i].w, h, lots[i].d, 'residencial');
          }
        } else if (type === 'centro') {
          const subOffsets = [[-11.5, -11.5], [11.5, -11.5], [-11.5, 11.5], [11.5, 11.5]];
          for (let i = 0; i < subOffsets.length; i++) {
            const r = this._seededRand(seed + i * 13);
            const w = 18 + r * 3.5;
            const d = 18 + this._seededRand(seed + i * 29) * 3.5;
            const nearObelisco = Math.abs(b.cx) < 120 && Math.abs(b.cz) < 120;
            const h = (nearObelisco ? 24 : 16) + this._seededRand(seed + i * 47) * (nearObelisco ? 26 : 18);
            addCol(b.cx + subOffsets[i][0], b.cz + subOffsets[i][1], w, h, d, 'centro');
          }
        } else {
          const lots = [
            { ox: -12, oz: -13, w: 20, d: 18 },
            { ox: 12, oz: -13, w: 20, d: 18 },
            { ox: -12, oz: 13, w: 20, d: 18 },
            { ox: 12, oz: 13, w: 20, d: 18 }
          ];
          for (let i = 0; i < lots.length; i++) {
            const r = this._seededRand(seed + i * 19);
            const isKiosco = i === 0 && r > 0.35;
            const h = isKiosco ? 7.8 + r * 3.5 : 8.5 + r * 9;
            addCol(b.cx + lots[i].ox, b.cz + lots[i].oz, lots[i].w, h, lots[i].d, 'barrio');
          }
        }
      }
    }
  }

  _setRoadRepeat(pbr, rx, ry) {
    pbr.map.repeat.set(rx, ry);
    pbr.normalMap.repeat.set(rx, ry);
    return pbr;
  }

  _buildGroundAndRoads() {
    const totalSize = WORLD_MAX - WORLD_MIN;
    const mid = (WORLD_MIN + WORLD_MAX) * 0.5;

    const baseMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(totalSize + 60, totalSize + 60),
      new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.9, metalness: 0.04 })
    );
    baseMesh.rotation.x = -Math.PI / 2;
    baseMesh.position.set(mid, -0.04, mid);
    baseMesh.receiveShadow = true;
    this.exteriorRoot.add(baseMesh);

    // Horizon countryside green expanse beyond the western border so the world looks endless
    const pampaHorizon = new THREE.Mesh(
      new THREE.PlaneGeometry(460, totalSize + 400),
      new THREE.MeshStandardMaterial({ color: 0x263520, roughness: 0.98 })
    );
    pampaHorizon.rotation.x = -Math.PI / 2;
    pampaHorizon.position.set(WORLD_MIN - 220, -0.06, mid);
    this.exteriorRoot.add(pampaHorizon);

    const streetBase = this.tex.getRoadPBR(false);
    const avenueBase = this.tex.getRoadPBR(true);
    const interPBR = this.tex.getIntersectionPBR();

    const streetMat = new THREE.MeshStandardMaterial({
      ...this._setRoadRepeat(streetBase, 1, 32),
      roughness: 0.85,
      metalness: 0.04,
      normalScale: new THREE.Vector2(0.45, 0.45),
      envMapIntensity: 0.3
    });

    const avenueMat = new THREE.MeshStandardMaterial({
      ...this._setRoadRepeat(avenueBase, 1, 28),
      roughness: 0.82,
      metalness: 0.05,
      normalScale: new THREE.Vector2(0.45, 0.45),
      envMapIntensity: 0.35
    });

    const ruralRoadMat = new THREE.MeshStandardMaterial({
      color: 0x544535,
      roughness: 0.96,
      metalness: 0.02
    });

    const intersectMat = new THREE.MeshStandardMaterial({
      map: interPBR.map,
      normalMap: interPBR.normalMap,
      roughness: 0.84,
      metalness: 0.04,
      normalScale: new THREE.Vector2(0.42, 0.42),
      envMapIntensity: 0.32
    });

    for (let i = 0; i < ROAD_X.length; i++) {
      const half = getRoadHalfWidth(i);
      const mat = i === 0 ? ruralRoadMat : i === AVENUE_IDX ? avenueMat : streetMat;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, totalSize), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(ROAD_X[i], 0.0, mid);
      mesh.receiveShadow = true;
      this.exteriorRoot.add(mesh);
    }

    for (let j = 0; j < ROAD_Z.length; j++) {
      const half = getRoadHalfWidth(j);
      const mat = j === AVENUE_IDX ? avenueMat : streetMat;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, totalSize), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set(mid, 0.012, ROAD_Z[j]);
      mesh.receiveShadow = true;
      this.exteriorRoot.add(mesh);
    }

    const unitPlane = new THREE.PlaneGeometry(1, 1);
    unitPlane.rotateX(-Math.PI / 2);
    const interInst = new THREE.InstancedMesh(unitPlane, intersectMat, ROAD_X.length * ROAD_Z.length);
    interInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let i = 0; i < ROAD_X.length; i++) {
      for (let j = 0; j < ROAD_Z.length; j++) {
        dummy.position.set(ROAD_X[i], 0.024, ROAD_Z[j]);
        dummy.scale.set(getRoadHalfWidth(i) * 2, 1, getRoadHalfWidth(j) * 2);
        dummy.updateMatrix();
        interInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    this.exteriorRoot.add(interInst);
  }

  _buildWaterAndQuay() {
    const mid = (WORLD_MIN + WORLD_MAX) * 0.5;
    this.waterPBR = this.tex.getWaterPBR();
    const waterMat = new THREE.MeshStandardMaterial({
      map: this.waterPBR.map,
      normalMap: this.waterPBR.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      color: 0x163149,
      roughness: 0.22,
      metalness: 0.65,
      envMapIntensity: 1.15
    });
    this.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(420, 1180), waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(WORLD_MAX + 210, -1.6, mid);
    this.exteriorRoot.add(this.waterMesh);

    const quay = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.5, WORLD_MAX - WORLD_MIN + 60),
      new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.9 })
    );
    quay.position.set(WORLD_MAX + 1.2, -0.7, mid);
    quay.receiveShadow = true;
    this.exteriorRoot.add(quay);

    const bollardGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.85, 8);
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0x22262b, metalness: 0.6, roughness: 0.45 });
    const count = 26;
    const bollardInst = new THREE.InstancedMesh(bollardGeo, bollardMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      dummy.position.set(WORLD_MAX + 0.6, 0.5, WORLD_MIN + 24 + i * 28);
      dummy.updateMatrix();
      bollardInst.setMatrixAt(i, dummy.matrix);
    }
    this.exteriorRoot.add(bollardInst);

    const pierDeck = new THREE.Mesh(
      new THREE.BoxGeometry(32, 0.6, 12),
      new THREE.MeshStandardMaterial({ color: 0x3f362c, roughness: 0.92 })
    );
    pierDeck.position.set(WORLD_MAX + 16, -0.1, 44);
    pierDeck.receiveShadow = true;
    this.exteriorRoot.add(pierDeck);
  }

  _buildObelisco() {
    const group = new THREE.Group();

    // 1. Wide Plaza de la República stepped granite roundabout esplanade
    const graniteMat = new THREE.MeshStandardMaterial({ color: 0x6c717a, roughness: 0.78 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x8b9099, roughness: 0.72 });
    const grassPlazaMat = new THREE.MeshStandardMaterial({ color: 0x264d2b, roughness: 0.92 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3b3024, metalness: 0.72, roughness: 0.38 });
    const ironFenceMat = new THREE.MeshStandardMaterial({ color: 0x1b2028, metalness: 0.75, roughness: 0.42 });

    const outerCurb = new THREE.Mesh(new THREE.CylinderGeometry(10.6, 11.0, 0.36, 32), curbMat);
    outerCurb.position.y = 0.18;
    outerCurb.receiveShadow = true;
    const innerPlaza = new THREE.Mesh(new THREE.CylinderGeometry(9.4, 9.6, 0.48, 32), graniteMat);
    innerPlaza.position.y = 0.24;
    innerPlaza.receiveShadow = true;
    const lawnRing = new THREE.Mesh(new THREE.RingGeometry(6.8, 9.3, 32), grassPlazaMat);
    lawnRing.rotation.x = -Math.PI / 2;
    lawnRing.position.y = 0.49;
    const basePlatform = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.38, 8.2), curbMat);
    basePlatform.position.y = 0.56;
    basePlatform.receiveShadow = true;
    group.add(outerCurb, innerPlaza, lawnRing, basePlatform);

    // Subtle decorative low black perimeter bollards around the Obelisco esplanade
    const bollardGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.85, 8);
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const b = new THREE.Mesh(bollardGeo, ironFenceMat);
      b.position.set(Math.cos(ang) * 9.8, 0.78, Math.sin(ang) * 9.8);
      group.add(b);
    }

    // 2. Iconic Bright White Córdoba-Stone Obelisk Shaft (authentic 67.5m proportions: 6.4m base -> 3.3m top!)
    const obPBR = this.tex.getObeliskPBR();
    const stoneMat = new THREE.MeshStandardMaterial({
      map: obPBR.map,
      normalMap: obPBR.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: 0xf4f2ea,
      emissive: new THREE.Color(0x2d2b25),
      emissiveIntensity: 0.38,
      roughness: 0.62,
      metalness: 0.04
    });

    // Clean sleek 4-sided tapered shaft rising directly from basePlatform (no blocky pedestal!)
    // Cylinder radius for square of side S is S / sqrt(2): base 6.4m -> r=4.525, top 3.3m -> r=2.333
    const shaftH = 59.8;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.333, 4.525, shaftH, 4, 1, false), stoneMat);
    shaft.rotation.y = Math.PI / 4;
    shaft.position.y = 0.74 + shaftH * 0.5; // y = 0.74 to y = 60.54
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    // Subtle crisp architectural molding band right beneath the pyramidion apex
    const crownBand = new THREE.Mesh(new THREE.BoxGeometry(3.44, 0.28, 3.44), curbMat);
    crownBand.position.y = 60.5;
    group.add(crownBand);

    // 3. Authentic Sharp Monumental Pyramidion Apex (y = 60.54 -> 67.54m!)
    const apexH = 7.0;
    const apex = new THREE.Mesh(new THREE.ConeGeometry(2.333, apexH, 4), stoneMat);
    apex.rotation.y = Math.PI / 4;
    apex.position.y = 60.54 + apexH * 0.5;
    apex.castShadow = true;
    group.add(apex);

    // Lightning rod (pararrayos) + subtle aviation red beacon at the very tip (69.5m)
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 2.4, 6), ironFenceMat);
    rod.position.y = 68.6;
    const tipLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 8, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.28, 0.25) })
    );
    tipLight.position.y = 69.85;
    group.add(rod, tipLight);

    // 4. Four Iconic Recessed Apex Windows with Venetian-Style Louvers right below the pyramidion!
    const winFrameMat = new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.6 });
    const winGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.32, 0.95) });
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      const wg = new THREE.Group();
      const faceDist = 1.72; // half-width of shaft at y=58.5m (~3.42m wide)
      wg.position.set(Math.sin(ang) * faceDist, 58.6, Math.cos(ang) * faceDist);
      wg.rotation.y = ang;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.32, 0.12), winFrameMat);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.12), winGlowMat);
      pane.position.z = 0.068;
      // 3 horizontal louver slats
      for (const ly of [-0.3, 0, 0.3]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.14), winFrameMat);
        slat.position.set(0, ly, 0.02);
        wg.add(slat);
      }
      wg.add(frame, pane);
      group.add(wg);
    }

    // 5. Iconic Bronze West Entry Door + 4 Commemorative Historical Inscription Plaques!
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-3.14, 2.2, 0);
    doorGroup.rotation.y = -Math.PI / 2;
    const doorSurround = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.3, 0.26), curbMat);
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.8, 0.3), bronzeMat);
    doorPanel.position.y = -0.15;
    const doorStep = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 0.9), curbMat);
    doorStep.position.set(0, -1.45, 0.45);
    doorGroup.add(doorSurround, doorPanel, doorStep);
    group.add(doorGroup);

    // Commemorative bronze inscription tablets on all 4 lower faces
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.78, 0.1), bronzeMat);
      const dist = 3.04;
      plaque.position.set(Math.sin(ang) * dist, 5.4, Math.cos(ang) * dist);
      plaque.rotation.y = ang;
      group.add(plaque);
    }

    // 6. Famous "BA" Green Civic Monument Sign on the South-East plaza garden!
    const baTex = this.tex.getSignTexture('  BA  ', '#154d2b', '#e8f7ea', '#43b868');
    const baMat = new THREE.MeshBasicMaterial({ map: baTex, color: new THREE.Color(1.15, 1.15, 1.15) });
    const baSign = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.55, 0.45), baMat);
    baSign.position.set(0, 1.32, 8.2);
    group.add(baSign);

    // 7. Dramatic Warm Architectural Floodlights routed via Engine.lightPool (zero idle PBR cost at 400m!)
    const floodSpots = [
      [0, 14, 7.5],
      [0, 14, -7.5],
      [7.5, 42, 0],
      [-7.5, 42, 0]
    ];
    for (const [fx, fy, fz] of floodSpots) {
      this._landmarkLights.push({
        x: fx,
        y: fy,
        z: fz,
        color: 0xffe6bd,
        intensity: 5.5,
        distance: 62
      });
    }

    this.exteriorRoot.add(group);
    // Circular/square collision footprint matches the 8.4m central monument base (allowing cars around the roundabout!)
    this.collisions.addBox(-4.6, -4.6, 4.6, 4.6, 70, 'obelisco');
  }

  _buildStuntRamps() {
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x2a2f38,
      roughness: 0.76,
      metalness: 0.42
    });
    const timberMat = new THREE.MeshStandardMaterial({
      color: 0x4b3b2c,
      roughness: 0.88,
      metalness: 0.08
    });
    const hazardRailMat = new THREE.MeshStandardMaterial({
      color: 0xf2b01e,
      emissive: new THREE.Color(0x523400),
      emissiveIntensity: 0.45,
      roughness: 0.45,
      metalness: 0.35
    });
    const apexGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.6, 1.65, 0.22)
    });
    const beaconGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);

    for (let i = 0; i < STUNT_RAMPS.length; i++) {
      const ramp = STUNT_RAMPS[i];
      const group = new THREE.Group();
      group.position.set(ramp.x, 0, ramp.z);
      group.rotation.y = ramp.yaw;

      const halfL = ramp.length * 0.5;
      const halfW = ramp.width * 0.5;
      const startY = 0.04;
      const rise = ramp.height - startY;
      const slopeLen = Math.hypot(ramp.length, rise);
      const slopeAngle = Math.atan2(rise, ramp.length);

      // Sloped dark steel/timber wedge from y=0.04 at -length/2 up to y=height at +length/2
      const shape = new THREE.Shape();
      shape.moveTo(-halfL, 0.0);
      shape.lineTo(halfL, 0.0);
      shape.lineTo(halfL, ramp.height);
      shape.lineTo(-halfL, startY);
      shape.closePath();

      const wedgeGeo = new THREE.ExtrudeGeometry(shape, { depth: ramp.width, bevelEnabled: false });
      wedgeGeo.translate(0, 0, -halfW);
      wedgeGeo.rotateY(-Math.PI / 2);
      wedgeGeo.computeVertexNormals();

      const wedge = new THREE.Mesh(wedgeGeo, deckMat);
      wedge.castShadow = true;
      wedge.receiveShadow = true;
      group.add(wedge);

      // Recessed timber/steel traction deck strip along the sloped surface
      const tread = new THREE.Mesh(new THREE.BoxGeometry(ramp.width - 0.56, 0.06, slopeLen - 0.5), timberMat);
      tread.position.set(0, startY + rise * 0.5 + 0.02, 0);
      tread.rotation.x = -slopeAngle;
      tread.receiveShadow = true;
      group.add(tread);

      // Yellow/amber hazard side rails following the slope on both edges
      const railGeo = new THREE.BoxGeometry(0.22, 0.28, slopeLen);
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(railGeo, hazardRailMat);
        rail.position.set(side * (halfW - 0.11), startY + rise * 0.5 + 0.14, 0);
        rail.rotation.x = -slopeAngle;
        rail.castShadow = true;
        group.add(rail);

        const beacon = new THREE.Mesh(beaconGeo, apexGlowMat);
        beacon.position.set(side * (halfW - 0.12), ramp.height + 0.34, halfL - 0.14);
        group.add(beacon);
      }

      // Glowing amber apex launch strip at the top lip so players spot ramps at night
      const apexStrip = new THREE.Mesh(new THREE.BoxGeometry(ramp.width - 0.24, 0.10, 0.42), apexGlowMat);
      apexStrip.position.set(0, ramp.height + 0.02, halfL - 0.22);
      apexStrip.rotation.x = -slopeAngle;
      group.add(apexStrip);

      this.exteriorRoot.add(group);
    }
  }

  // ==================== 5x5 ZONE CHUNK STREAMER ====================

  forceLoadAround(x, z) {
    const { zx, zz } = this._worldToZone(x, z);
    this.currentZoneX = zx;
    this.currentZoneZ = zz;
    this.loadQueue = [];

    for (let dz = -this.streamLoadRadius; dz <= this.streamLoadRadius; dz++) {
      for (let dx = -this.streamLoadRadius; dx <= this.streamLoadRadius; dx++) {
        const tx = zx + dx;
        const tz = zz + dz;
        if (tx < 0 || tx >= ZONE_GRID || tz < 0 || tz >= ZONE_GRID) continue;
        const key = `${tx},${tz}`;
        if (!this.loadedZones.has(key)) {
          this._buildZoneChunk(tx, tz);
        }
      }
    }
    this._unloadDistantZones(zx, zz);
  }

  _updateZoneStreaming(focusX, focusZ) {
    const { zx, zz } = this._worldToZone(focusX, focusZ);
    if (zx !== this.currentZoneX || zz !== this.currentZoneZ) {
      this.currentZoneX = zx;
      this.currentZoneZ = zz;
      this.loadQueue = [];

      for (let dz = -this.streamLoadRadius; dz <= this.streamLoadRadius; dz++) {
        for (let dx = -this.streamLoadRadius; dx <= this.streamLoadRadius; dx++) {
          const tx = zx + dx;
          const tz = zz + dz;
          if (tx < 0 || tx >= ZONE_GRID || tz < 0 || tz >= ZONE_GRID) continue;
          const key = `${tx},${tz}`;
          if (!this.loadedZones.has(key)) {
            this.loadQueue.push({ tx, tz, dist: dx * dx + dz * dz });
          }
        }
      }
      this.loadQueue.sort((a, b) => a.dist - b.dist);
      this._unloadDistantZones(zx, zz);
    }

    if (this.loadQueue.length > 0) {
      const next = this.loadQueue.shift();
      const key = `${next.tx},${next.tz}`;
      if (!this.loadedZones.has(key)) {
        this._buildZoneChunk(next.tx, next.tz);
      }
    }
  }

  _unloadDistantZones(curZx, curZz) {
    for (const [key, zone] of this.loadedZones.entries()) {
      const [zx, zz] = key.split(',').map(Number);
      if (Math.max(Math.abs(zx - curZx), Math.abs(zz - curZz)) > this.streamUnloadRadius) {
        this.exteriorRoot.remove(zone.group);
        for (let i = 0; i < zone.disposableGeos.length; i++) zone.disposableGeos[i].dispose();
        for (let i = 0; i < zone.disposableMats.length; i++) zone.disposableMats[i].dispose();
        if (zone.instancedMeshes) {
          for (let i = 0; i < zone.instancedMeshes.length; i++) zone.instancedMeshes[i].dispose();
        }
        if (zone.signalHeads.length) {
          const headSet = new Set(zone.signalHeads);
          this.trafficLightHeads = this.trafficLightHeads.filter((h) => !headSet.has(h));
        }
        if (zone.windmills.length) {
          const wmSet = new Set(zone.windmills);
          this.windmillBlades = this.windmillBlades.filter((w) => !wmSet.has(w));
        }
        if (zone.props && zone.props.length) {
          const propSet = new Set(zone.props);
          this.breakableProps = this.breakableProps.filter((p) => !propSet.has(p));
        }
        this.loadedZones.delete(key);
      }
    }
  }

  _applySignalHeadVisual(head) {
    const sh = this._shared;
    if (head.broken) {
      head.redMesh.material = sh.sigRedOff;
      head.yelMesh.material = sh.sigYelOff;
      head.grnMesh.material = sh.sigGrnOff;
      return;
    }
    // Phase 0: NS green / EW red; 1: NS yellow / EW red; 2: NS red / EW green; 3: NS red / EW yellow
    let state = 'red';
    if (head.isNS) {
      if (this.signalPhase === 0) state = 'green';
      else if (this.signalPhase === 1) state = 'yellow';
    } else {
      if (this.signalPhase === 2) state = 'green';
      else if (this.signalPhase === 3) state = 'yellow';
    }
    head.redMesh.material = state === 'red' ? sh.sigRedOn : sh.sigRedOff;
    head.yelMesh.material = state === 'yellow' ? sh.sigYelOn : sh.sigYelOff;
    head.grnMesh.material = state === 'green' ? sh.sigGrnOn : sh.sigGrnOff;
  }

  _buildZoneChunk(zx, zz) {
    const sh = this._shared;
    const group = new THREE.Group();
    const disposableGeos = [];
    const disposableMats = [];
    const instancedMeshes = [];
    const zoneLightSources = [];
    const zoneSignalHeads = [];
    const zoneWindmills = [];
    const zoneProps = [];

    const registerBreakable = (propGroup, x, z, radius, breakSpeed, kind, extras = {}) => {
      const rec = {
        group: propGroup,
        x,
        z,
        y: propGroup.position.y,
        radius,
        breakSpeed,
        kind,
        broken: false,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinZ: 0,
        fallTime: 0,
        settled: false,
        ...extras
      };
      this.breakableProps.push(rec);
      zoneProps.push(rec);
      return rec;
    };

    const sidewalkT = [];
    const concreteT = [];
    const pampaT = [];
    const corniceT = [];
    const balconyT = [];
    const balconyRailT = [];
    const acUnitT = [];
    const penthouseT = [];
    const spireT = [];
    const beaconT = [];
    const tankT = [];
    const newsSpots = [];
    const binSpots = [];
    const hydrantSpots = [];
    const phoneSpots = [];
    const cafeSpots = [];
    const treeSpots = [];
    const jacarandaSpots = [];
    const eucSpots = [];
    const fencePosts = [];
    const haySpots = [];
    const lampSpots = [];
    const signalSpots = [];

    const addBuilding = (cx, cz, w, h, d, sideMat, addBalconies = false) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      disposableGeos.push(geo);
      const mesh = new THREE.Mesh(geo, [sideMat, sideMat, sh.roofMat, sh.roofMat, sideMat, sideMat]);
      mesh.position.set(cx, h * 0.5 + 0.28, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);

      corniceT.push({ x: cx, y: h + 0.4, z: cz, sx: w + 0.55, sy: 0.65, sz: d + 0.55 });
      if (addBalconies && h >= 9) {
        for (let by = 4.6; by < h - 1.5; by += 3.2) {
          const bw = w * 0.72;
          balconyT.push({ x: cx, y: by, z: cz + d * 0.5 + 0.38, sx: bw, sy: 0.24, sz: 0.8 });
          balconyT.push({ x: cx, y: by, z: cz - d * 0.5 - 0.38, sx: bw, sy: 0.24, sz: 0.8 });
          balconyRailT.push({ x: cx, y: by + 0.88, z: cz + d * 0.5 + 0.74, sx: bw, sy: 0.08, sz: 0.08 });
          balconyRailT.push({ x: cx, y: by + 0.46, z: cz + d * 0.5 + 0.74, sx: bw, sy: 0.05, sz: 0.05 });
          balconyRailT.push({ x: cx, y: by + 0.88, z: cz - d * 0.5 - 0.74, sx: bw, sy: 0.08, sz: 0.08 });
          balconyRailT.push({ x: cx, y: by + 0.46, z: cz - d * 0.5 - 0.74, sx: bw, sy: 0.05, sz: 0.05 });
          acUnitT.push({ x: cx + bw * 0.38, y: by + 1.45, z: cz + d * 0.5 + 0.24 });
          acUnitT.push({ x: cx - bw * 0.38, y: by + 1.45, z: cz - d * 0.5 - 0.24 });
        }
      }
      if (h > 18) {
        penthouseT.push({ x: cx - w * 0.16, y: h + 1.8, z: cz + d * 0.14, sx: w * 0.32, sy: 3.0, sz: d * 0.32 });
      }
      if (h > 30) {
        spireT.push({ x: cx + w * 0.18, y: h + 4.0, z: cz - d * 0.18 });
        beaconT.push({ x: cx + w * 0.18, y: h + 7.85, z: cz - d * 0.18 });
      }
    };

    const addChalet = (cx, cz, w, h, d, seedIdx) => {
      const wallMat = sh.chaletWallMats[seedIdx % sh.chaletWallMats.length];
      const roofMat = seedIdx % 2 === 0 ? sh.tileRoofRedMat : sh.tileRoofSlateMat;
      const bodyGeo = new THREE.BoxGeometry(w, h, d);
      disposableGeos.push(bodyGeo);
      const body = new THREE.Mesh(bodyGeo, wallMat);
      body.position.set(cx, h * 0.5 + 0.28, cz);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      // Pitched terracotta/slate tile roof
      const roof = new THREE.Mesh(sh.pitchedRoofGeo, roofMat);
      roof.scale.set(w + 1.1, 3.2, d + 0.9);
      roof.position.set(cx, h + 0.26, cz);
      roof.castShadow = false;
      group.add(roof);

      // Warm glowing chalet windows on front & back
      const winGeo = new THREE.PlaneGeometry(1.6, 1.35);
      disposableGeos.push(winGeo);
      for (const sx of [-w * 0.26, w * 0.26]) {
        const wF = new THREE.Mesh(winGeo, sh.chaletWinMat);
        wF.position.set(cx + sx, 2.3, cz + d * 0.5 + 0.05);
        const wB = new THREE.Mesh(winGeo, sh.chaletWinMat);
        wB.position.set(cx + sx, 2.3, cz - d * 0.5 - 0.05);
        wB.rotation.y = Math.PI;
        group.add(wF, wB);
      }

      // Low brick garden front wall
      const fenceGeo = new THREE.BoxGeometry(w + 2.4, 0.95, 0.28);
      disposableGeos.push(fenceGeo);
      const fence = new THREE.Mesh(fenceGeo, sh.brickFenceMat);
      fence.position.set(cx, 0.74, cz + d * 0.5 + 3.2);
      group.add(fence);
    };

    const addBarn = (cx, cz, w, h, d) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      disposableGeos.push(geo);
      const m = new THREE.Mesh(geo, sh.barnRedMat);
      m.position.set(cx, h * 0.5 + 0.04, cz);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      const roof = new THREE.Mesh(sh.pitchedRoofGeo, sh.siloMetalMat);
      roof.scale.set(w + 1.2, 3.6, d + 0.8);
      roof.position.set(cx, h + 0.02, cz);
      group.add(roof);
    };

    const addWindmill = (wx, wz) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.04, wz);
      const towerGeo = new THREE.CylinderGeometry(0.35, 1.2, 11.5, 4);
      disposableGeos.push(towerGeo);
      const tower = new THREE.Mesh(towerGeo, sh.siloMetalMat);
      tower.position.y = 5.75;
      wg.add(tower);

      const rotor = new THREE.Group();
      rotor.position.set(0, 11.2, 0.65);
      const bladeGeo = new THREE.BoxGeometry(0.45, 2.8, 0.08);
      disposableGeos.push(bladeGeo);
      for (let b = 0; b < 6; b++) {
        const pivot = new THREE.Group();
        pivot.rotation.z = (b / 6) * Math.PI * 2;
        const blade = new THREE.Mesh(bladeGeo, sh.siloMetalMat);
        blade.position.y = 1.45;
        pivot.add(blade);
        rotor.add(pivot);
      }
      wg.add(rotor);
      group.add(wg);
      this.windmillBlades.push(rotor);
      zoneWindmills.push(rotor);
    };

    const addNeon = (x, y, z, rotY, cfg, width = 7.2, height = 1.8) => {
      const tex = this.tex.getSignTexture(cfg.text, cfg.bg, cfg.fg, cfg.bd);
      const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.32, 1.32, 1.32) });
      const geo = new THREE.PlaneGeometry(width, height);
      disposableGeos.push(geo);
      disposableMats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      group.add(mesh);
    };

    const addContainerStack = (cx, cz, mat, count) => {
      const geo = new THREE.BoxGeometry(12, 3.0, 4.0);
      disposableGeos.push(geo);
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(cx, 0.28 + 1.5 + i * 3.0, cz);
        m.receiveShadow = true;
        group.add(m);
      }
    };

    const addCrane = (x, z) => {
      const cg = new THREE.Group();
      cg.position.set(x, 0.28, z);
      const legGeo = new THREE.BoxGeometry(1.1, 18, 1.1);
      const boomGeo = new THREE.BoxGeometry(24, 1.5, 2.2);
      disposableGeos.push(legGeo, boomGeo);
      for (const [lx, lz] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) {
        const leg = new THREE.Mesh(legGeo, sh.craneMat);
        leg.position.set(lx, 9, lz);
        cg.add(leg);
      }
      const boom = new THREE.Mesh(boomGeo, sh.craneMat);
      boom.position.set(6, 18.2, 0);
      cg.add(boom);
      group.add(cg);
    };

    for (let gx = zx * 2; gx < zx * 2 + 2; gx++) {
      for (let gz = zz * 2; gz < zz * 2 + 2; gz++) {
        const b = getBlockBounds(gx, gz);
        const type = this._getBlockType(gx, gz);
        const seed = gx * 31 + gz * 17 + 7;

        if (type === 'campo' || type === 'estancia') {
          pampaT.push({ x: b.cx, y: 0.04, z: b.cz, sx: b.width, sy: 0.08, sz: b.depth });
        } else if (type === 'puerto' || type === 'puerto_dock') {
          concreteT.push({ x: b.cx, y: 0.14, z: b.cz, sx: b.width, sy: 0.28, sz: b.depth });
        } else {
          sidewalkT.push({ x: b.cx, y: 0.14, z: b.cz, sx: b.width, sy: 0.28, sz: b.depth });
        }

        if (type === 'park') {
          const gGeo = new THREE.PlaneGeometry(b.width - 8, b.depth - 8);
          gGeo.rotateX(-Math.PI / 2);
          disposableGeos.push(gGeo);
          const grass = new THREE.Mesh(gGeo, sh.grassMat);
          grass.position.set(b.cx, 0.3, b.cz);
          grass.receiveShadow = true;
          group.add(grass);

          const p1Geo = new THREE.PlaneGeometry(5, b.depth - 6);
          p1Geo.rotateX(-Math.PI / 2);
          const p2Geo = new THREE.PlaneGeometry(b.width - 6, 5);
          p2Geo.rotateX(-Math.PI / 2);
          disposableGeos.push(p1Geo, p2Geo);
          const p1 = new THREE.Mesh(p1Geo, sh.pathMat);
          p1.position.set(b.cx, 0.32, b.cz);
          const p2 = new THREE.Mesh(p2Geo, sh.pathMat);
          p2.position.set(b.cx, 0.32, b.cz);
          group.add(p1, p2);

          const fGeo = new THREE.CylinderGeometry(3.4, 3.8, 0.9, 14);
          disposableGeos.push(fGeo);
          const fountain = new THREE.Mesh(fGeo, sh.pathMat);
          fountain.position.set(b.cx, 0.72, b.cz);
          group.add(fountain);

          for (const [ox, oz] of [[-15, -15], [15, -15], [-15, 15], [15, 15], [-16, -6], [16, 6], [-6, 16], [6, -16]]) {
            if ((ox + oz) % 4 === 0) jacarandaSpots.push({ x: b.cx + ox, z: b.cz + oz });
            else treeSpots.push({ x: b.cx + ox, z: b.cz + oz });
          }
        } else if (type === 'estancia') {
          // Estancia La Pampa: dirt yard, main country house, red barn, twin silos, animated windmill & hay bales!
          const yardGeo = new THREE.PlaneGeometry(b.width - 10, b.depth - 10);
          yardGeo.rotateX(-Math.PI / 2);
          disposableGeos.push(yardGeo);
          const yard = new THREE.Mesh(yardGeo, sh.dirtMat);
          yard.position.set(b.cx, 0.1, b.cz);
          yard.receiveShadow = true;
          group.add(yard);

          addChalet(b.cx - 12, b.cz - 14, 18, 5.6, 12, 0);
          addBarn(b.cx + 12, b.cz - 14, 16, 7.2, 14);
          addNeon(b.cx + 12, 6.2, b.cz - 6.8, 0, { text: 'ESTANCIA LA PAMPA', bg: '#211408', fg: '#f4c65d', bd: '#f4c65d' }, 9.2, 1.9);

          // Twin metallic grain silos
          const siloGeo = new THREE.CylinderGeometry(2.6, 2.6, 9.2, 12);
          const siloCapGeo = new THREE.ConeGeometry(2.7, 2.4, 12);
          disposableGeos.push(siloGeo, siloCapGeo);
          for (const sz of [5.5, 12.2]) {
            const silo = new THREE.Mesh(siloGeo, sh.siloMetalMat);
            silo.position.set(b.cx + 19, 4.7, b.cz + sz);
            const cap = new THREE.Mesh(siloCapGeo, sh.siloMetalMat);
            cap.position.set(b.cx + 19, 10.5, b.cz + sz);
            group.add(silo, cap);
          }

          addWindmill(b.cx - 16, b.cz + 12);
          haySpots.push({ x: b.cx - 6, z: b.cz + 16 }, { x: b.cx - 3.5, z: b.cz + 17.5 }, { x: b.cx + 4, z: b.cz + 15 });

          zoneLightSources.push({ x: b.cx, y: 8.2, z: b.cz + 4, color: 0xffcb78, intensity: 3.2, distance: 46 });
        } else if (type === 'campo') {
          const r = this._seededRand(seed);
          if (r > 0.68) addBarn(b.cx, b.cz - 8, 14, 5.8, 10);
          // Wooden post perimeter fences along the road edge
          for (let fx = b.minX + 3; fx <= b.maxX - 3; fx += 7.5) {
            fencePosts.push({ x: fx, z: b.minZ + 1.2 }, { x: fx, z: b.maxZ - 1.2 });
          }
          // Hay bales & tall eucalyptus trees
          haySpots.push({ x: b.cx + 8, z: b.cz + 10 }, { x: b.cx + 11, z: b.cz + 12 });
          for (let t = 0; t < 4; t++) {
            const tx = b.minX + 6 + this._seededRand(seed + t * 11) * (b.width - 12);
            const tz = b.minZ + 6 + this._seededRand(seed + t * 23) * (b.depth - 12);
            if (Math.hypot(tx - b.cx, tz - (b.cz - 8)) > 11) {
              eucSpots.push({ x: tx, z: tz });
            }
          }
        } else if (type === 'residencial') {
          // Belgrano / Palermo Viejo: green lawns, detached chalets with pitched roofs & jacarandá trees!
          const lawnGeo = new THREE.PlaneGeometry(b.width - 6, b.depth - 6);
          lawnGeo.rotateX(-Math.PI / 2);
          disposableGeos.push(lawnGeo);
          const lawn = new THREE.Mesh(lawnGeo, sh.grassMat);
          lawn.position.set(b.cx, 0.3, b.cz);
          lawn.receiveShadow = true;
          group.add(lawn);

          const lots = [
            { ox: -13, oz: -13, w: 14, d: 12 },
            { ox: 13, oz: -13, w: 14, d: 12 },
            { ox: -13, oz: 13, w: 14, d: 12 },
            { ox: 13, oz: 13, w: 14, d: 12 }
          ];
          for (let i = 0; i < lots.length; i++) {
            const r = this._seededRand(seed + i * 21);
            const h = 4.6 + (r > 0.55 ? 2.6 : 0);
            addChalet(b.cx + lots[i].ox, b.cz + lots[i].oz, lots[i].w, h, lots[i].d, seed + i);
          }
          jacarandaSpots.push({ x: b.minX + 2.4, z: b.cz - 8 }, { x: b.maxX - 2.4, z: b.cz + 8 });
          treeSpots.push({ x: b.cx, z: b.cz });
        } else if (type === 'garage') {
          addBuilding(b.cx, b.cz - 14, 42, 9.5, 18, sh.warehouseMats[0], false);
          addBuilding(b.cx - 22, b.cz + 8, 4, 4.5, 24, sh.warehouseMats[0], false);
          addBuilding(b.cx + 22, b.cz + 8, 4, 4.5, 24, sh.warehouseMats[0], false);
          addNeon(b.cx, 6.4, b.cz - 4.82, 0, { text: 'TALLER EL RUSO', bg: '#161008', fg: '#ffd04d', bd: '#ffd04d' }, 11.8, 2.4);

          const bayGeo = new THREE.RingGeometry(4.2, 4.8, 28);
          bayGeo.rotateX(-Math.PI / 2);
          const bayMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(0.35, 1.25, 1.75),
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide
          });
          disposableGeos.push(bayGeo);
          disposableMats.push(bayMat);
          const bay = new THREE.Mesh(bayGeo, bayMat);
          bay.position.set(GARAGE_SERVICES.ZONE_X, 0.31, GARAGE_SERVICES.ZONE_Z);
          group.add(bay);

          zoneLightSources.push({ x: b.cx, y: 7.8, z: b.cz + 8, color: 0xffcb78, intensity: 3.0, distance: 44 });
        } else if (type === 'hospital') {
          // Hospital General Porteño (SAME 107) — white medical complex + glowing 3D Red Cross + ambulance bay!
          const hospMat = new THREE.MeshStandardMaterial({ color: 0xdce4ec, roughness: 0.65, metalness: 0.08 });
          disposableMats.push(hospMat);
          const hGeo = new THREE.BoxGeometry(44, 17, 24);
          disposableGeos.push(hGeo);
          const hMesh = new THREE.Mesh(hGeo, [sh.officeMats[0], sh.officeMats[0], sh.roofMat, sh.roofMat, hospMat, sh.officeMats[0]]);
          hMesh.position.set(b.cx, 8.78, b.cz - 10);
          hMesh.castShadow = true;
          hMesh.receiveShadow = true;
          group.add(hMesh);

          // Emergency canopy over front entrance + glowing 3D Red Cross!
          const canopyGeo = new THREE.BoxGeometry(16, 0.5, 6.5);
          const crossVGeo = new THREE.BoxGeometry(1.1, 3.6, 0.35);
          const crossHGeo = new THREE.BoxGeometry(3.6, 1.1, 0.35);
          const redCrossMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 0.25, 0.25) });
          disposableGeos.push(canopyGeo, crossVGeo, crossHGeo);
          disposableMats.push(redCrossMat);
          const canopy = new THREE.Mesh(canopyGeo, hospMat);
          canopy.position.set(b.cx, 4.6, b.cz + 5.0);
          const crossV = new THREE.Mesh(crossVGeo, redCrossMat);
          crossV.position.set(b.cx, 12.2, b.cz + 2.2);
          const crossH = new THREE.Mesh(crossHGeo, redCrossMat);
          crossH.position.set(b.cx, 12.2, b.cz + 2.2);
          group.add(canopy, crossV, crossH);

          addNeon(b.cx, 6.6, b.cz + 2.25, 0, { text: 'HOSPITAL PORTEÑO · SAME', bg: '#102436', fg: '#ffffff', bd: '#ff4242' }, 14.5, 2.2);
          zoneLightSources.push({ x: b.cx, y: 7.5, z: b.cz + 10, color: 0xdaf0ff, intensity: 3.8, distance: 48 });
        } else if (type === 'comisaria') {
          // Comisaría 1ª Fuerza Policial Federal (FPF) — institutional dark navy/stone headquarters + blue beacons!
          const polMat = new THREE.MeshStandardMaterial({ color: 0x22385c, roughness: 0.68, metalness: 0.14 });
          disposableMats.push(polMat);
          const pGeo = new THREE.BoxGeometry(42, 13, 24);
          disposableGeos.push(pGeo);
          const pMesh = new THREE.Mesh(pGeo, [sh.officeMats[1], sh.officeMats[1], sh.roofMat, sh.roofMat, polMat, sh.officeMats[1]]);
          pMesh.position.set(b.cx, 6.78, b.cz - 10);
          pMesh.castShadow = true;
          pMesh.receiveShadow = true;
          group.add(pMesh);

          const canopyGeo = new THREE.BoxGeometry(14, 0.55, 5.5);
          const blueBeaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.3, 3.2) });
          disposableGeos.push(canopyGeo);
          disposableMats.push(blueBeaconMat);
          const canopy = new THREE.Mesh(canopyGeo, polMat);
          canopy.position.set(b.cx, 4.4, b.cz + 4.6);
          group.add(canopy);
          for (const bx of [-6.2, 6.2]) {
            const lamp = new THREE.Mesh(sh.beaconGeo, blueBeaconMat);
            lamp.scale.setScalar(1.8);
            lamp.position.set(b.cx + bx, 4.95, b.cz + 7.0);
            group.add(lamp);
          }

          addNeon(b.cx, 6.8, b.cz + 2.25, 0, { text: 'COMISARÍA 1ª · FPF', bg: '#0c1b36', fg: '#68b8ff', bd: '#3f96eb' }, 13.5, 2.2);
          zoneLightSources.push({ x: b.cx, y: 7.5, z: b.cz + 10, color: 0x5caeff, intensity: 3.6, distance: 46 });
        } else if (type === 'callejon') {
          addBuilding(b.cx - 17, b.cz, 14, 11, 44, sh.barrioMats[0], false);
          addBuilding(b.cx + 17, b.cz, 14, 10, 44, sh.barrioMats[2], false);
          addBuilding(b.cx, b.cz + 17, 22, 9.5, 12, sh.barrioMats[3], false);
          addNeon(b.cx, 5.5, b.cz + 10.75, Math.PI, { text: 'BAR LA BOCA', bg: '#1e0608', fg: '#ff3b4e', bd: '#ff3b4e' }, 7.8, 1.9);

          zoneLightSources.push({ x: b.cx, y: 6.2, z: b.cz + 2, color: 0xff4a3d, intensity: 2.8, distance: 36 });
        } else if (type === 'puerto_dock') {
          addContainerStack(b.cx - 10, b.cz - 18, sh.containerMats[0], 2);
          addContainerStack(b.cx + 8, b.cz - 18, sh.containerMats[1], 1);
          addContainerStack(b.cx - 10, b.cz + 18, sh.containerMats[2], 2);
          addContainerStack(b.cx + 8, b.cz + 18, sh.containerMats[3], 1);
          addCrane(b.cx + 16, b.cz - 6);
          addNeon(b.cx - 10, 6.4, b.cz - 15.75, 0, { text: 'DÁRSENA SUR', bg: '#0a1422', fg: '#4bc6ff', bd: '#4bc6ff' }, 8.8, 2.0);
          zoneLightSources.push({ x: b.cx, y: 9.5, z: b.cz, color: 0x88c8ff, intensity: 3.0, distance: 48 });
        } else if (type === 'puerto') {
          const r = this._seededRand(seed);
          if (r > 0.45) {
            addBuilding(b.cx - 10, b.cz, 22, 10.5, 38, sh.warehouseMats[seed % 2], false);
            addContainerStack(b.cx + 12, b.cz - 10, sh.containerMats[seed % 4], 2);
            addContainerStack(b.cx + 12, b.cz + 10, sh.containerMats[(seed + 1) % 4], 1);
          } else {
            addContainerStack(b.cx - 11, b.cz - 12, sh.containerMats[0], 2);
            addContainerStack(b.cx - 11, b.cz + 10, sh.containerMats[1], 2);
            addContainerStack(b.cx + 11, b.cz - 12, sh.containerMats[2], 1);
            addContainerStack(b.cx + 11, b.cz + 10, sh.containerMats[3], 2);
            if (b.gz % 2 === 0) addCrane(b.cx + 15, b.cz);
          }
        } else if (type === 'centro') {
          const subOffsets = [[-11.5, -11.5], [11.5, -11.5], [-11.5, 11.5], [11.5, 11.5]];
          for (let i = 0; i < subOffsets.length; i++) {
            const r = this._seededRand(seed + i * 13);
            const w = 18 + r * 3.5;
            const d = 18 + this._seededRand(seed + i * 29) * 3.5;
            const nearObelisco = Math.abs(b.cx) < 120 && Math.abs(b.cz) < 120;
            const h = (nearObelisco ? 24 : 16) + this._seededRand(seed + i * 47) * (nearObelisco ? 26 : 18);
            const cx = b.cx + subOffsets[i][0];
            const cz = b.cz + subOffsets[i][1];
            addBuilding(cx, cz, w, h, d, sh.officeMats[(seed + i) % 4], false);
            if (r > 0.42) tankT.push({ x: cx + 2.4, y: h + 2.0, z: cz - 2.2, sx: 1.6, sy: 3.2, sz: 1.6 });
            if (r > 0.56) {
              const cfg = sh.neonConfigs[(seed + i) % sh.neonConfigs.length];
              const faceSouth = subOffsets[i][1] > 0;
              addNeon(cx, 5.4, faceSouth ? cz + d * 0.5 + 0.16 : cz - d * 0.5 - 0.16, faceSouth ? 0 : Math.PI, cfg, 7.8, 1.9);
            }
          }
        } else {
          const lots = [
            { ox: -12, oz: -13, w: 20, d: 18 },
            { ox: 12, oz: -13, w: 20, d: 18 },
            { ox: -12, oz: 13, w: 20, d: 18 },
            { ox: 12, oz: 13, w: 20, d: 18 }
          ];
          for (let i = 0; i < lots.length; i++) {
            const lot = lots[i];
            const r = this._seededRand(seed + i * 19);
            const isKiosco = i === 0 && r > 0.35;
            const h = isKiosco ? 7.8 + r * 3.5 : 8.5 + r * 9;
            const cx = b.cx + lot.ox;
            const cz = b.cz + lot.oz;
            addBuilding(cx, cz, lot.w, h, lot.d, isKiosco ? sh.kioscoMats[(seed + i) % 2] : sh.barrioMats[(seed + i) % 4], !isKiosco);
            if (isKiosco) {
              addNeon(cx, 4.3, cz - lot.d * 0.5 - 0.16, Math.PI, sh.neonConfigs[0], 6.4, 1.5);
              const awGeo = new THREE.BoxGeometry(8.5, 0.18, 2.2);
              disposableGeos.push(awGeo);
              const awning = new THREE.Mesh(awGeo, (seed + i) % 2 === 0 ? sh.awningRedMat : sh.awningBlueMat);
              awning.position.set(cx + 3.5, 3.05, cz - lot.d * 0.5 - 1.0);
              awning.rotation.x = -0.28;
              group.add(awning);
            } else if (i === 3 && r > 0.62) {
              const cfg = sh.neonConfigs[1 + ((seed + i) % (sh.neonConfigs.length - 1))];
              addNeon(cx, 4.3, cz + lot.d * 0.5 + 0.16, 0, cfg, 6.4, 1.5);
            }
          }
        }

        // Urban furniture (urban & residential blocks only, not countryside)
        if (type !== 'park' && type !== 'garage' && type !== 'callejon' && type !== 'campo' && type !== 'estancia' && gx >= 2 && gx <= 8 && gz >= 2 && gz <= 8) {
          binSpots.push({ x: b.minX + 1.6, z: b.minZ + 1.6 });
          hydrantSpots.push({ x: b.maxX - 1.5, z: b.minZ + 1.8 });
          if ((gx * 3 + gz) % 3 === 0) newsSpots.push({ x: b.minX + 2.2, z: b.maxZ - 3.6 });
          if ((gx + gz) % 2 === 0) phoneSpots.push({ x: b.maxX - 2.0, z: b.maxZ - 2.4 });
          if ((type === 'centro' || type === 'barrio') && (gx * 2 + gz) % 3 === 1) {
            cafeSpots.push({ x: b.minX + 2.6, z: b.cz + 4.5 });
            cafeSpots.push({ x: b.minX + 2.6, z: b.cz + 8.0 });
          }
          if (gx === 5 || gx === 6 || gz === 5 || gz === 6) {
            treeSpots.push({ x: b.minX + 2.0, z: b.cz - 10 });
            treeSpots.push({ x: b.maxX - 2.0, z: b.cz + 10 });
          }
          if (gx === 6 && (gz === 3 || gz === 5 || gz === 7)) {
            const busStopGrp = this._addBusStop(group, b.minX + 1.4, b.cz, -Math.PI / 2, disposableGeos);
            registerBreakable(busStopGrp, b.minX + 1.4, b.cz, 1.35, 13.0, 'signal');
          }
        }

        // Streetlamps & Full 3-Bulb Traffic Signals at corner intersection (gx+1, gz+1)
        const ri = gx + 1;
        const rj = gz + 1;
        if (ri >= 1 && ri < ROAD_X.length - 1 && rj >= 1 && rj < ROAD_Z.length - 1) {
          const rx = ROAD_X[ri];
          const rz = ROAD_Z[rj];
          const offX = getRoadHalfWidth(ri) + 1.25;
          const offZ = getRoadHalfWidth(rj) + 1.25;

          if (ri >= 2 && (ri === AVENUE_IDX || rj === AVENUE_IDX || (ri + rj) % 2 === 0)) {
            const corners = ri === AVENUE_IDX || rj === AVENUE_IDX ? [[offX, offZ], [-offX, -offZ]] : [[offX, offZ]];
            for (let cIdx = 0; cIdx < corners.length; cIdx++) {
              const [cx, cz] = corners[cIdx];
              lampSpots.push({ px: rx + cx, pz: rz + cz, armDir: cx > 0 ? -1 : 1 });
            }
          }

          // Real dual-axis cantilevered 3-lens traffic signals at every signal intersection!
          if (isSignalIntersection(ri, rj)) {
            signalSpots.push({ rx, rz, offX, offZ });
          }
        }
      }
    }

    // Functional Subte Línea B entrances are now managed by SubwaySystem (with real underground stairs & train!)

    // Flush InstancedMeshes
    const dummy = new THREE.Object3D();
    const buildInst = (list, geo, mat, receiveShadow = false) => {
      if (!list.length) return;
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      inst.receiveShadow = receiveShadow;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        dummy.position.set(t.x, t.y, t.z);
        dummy.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
        dummy.rotation.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      group.add(inst);
      instancedMeshes.push(inst);
    };

    buildInst(sidewalkT, sh.unitBox, sh.sidewalkMat, true);
    buildInst(concreteT, sh.unitBox, sh.concreteMat, true);
    buildInst(pampaT, sh.unitBox, sh.pampaGrassMat, true);
    buildInst(corniceT, sh.unitBox, sh.trimMat, false);
    buildInst(balconyT, sh.unitBox, sh.balconyMat, false);
    buildInst(balconyRailT, sh.unitBox, sh.ironRailMat, false);
    buildInst(acUnitT, sh.acUnitGeo, sh.acMat, false);
    buildInst(penthouseT, sh.unitBox, sh.trimMat, false);
    buildInst(spireT, sh.spireGeo, sh.ironRailMat, false);
    buildInst(beaconT, sh.beaconGeo, sh.beaconMat, false);
    buildInst(tankT, sh.unitCyl, sh.trimMat, false);

    // Destructible Countryside Wooden Fence Posts (snap on impact!)
    for (const s of fencePosts) {
      const pg = new THREE.Group();
      pg.position.set(s.x, 0.04, s.z);
      const post = new THREE.Mesh(sh.fencePostGeo, sh.woodFenceMat);
      post.position.y = 0.68;
      pg.add(post);
      group.add(pg);
      registerBreakable(pg, s.x, s.z, 0.3, 2.4, 'fence');
    }
    // Destructible Countryside Hay Bales (roll & scatter when hit!)
    for (let i = 0; i < haySpots.length; i++) {
      const s = haySpots[i];
      const hg = new THREE.Group();
      hg.position.set(s.x, 0.04, s.z);
      const bale = new THREE.Mesh(sh.hayBaleGeo, sh.hayMat);
      bale.position.y = 0.9;
      bale.rotation.set(Math.PI / 2, i * 0.7, 0);
      hg.add(bale);
      group.add(hg);
      registerBreakable(hg, s.x, s.z, 0.92, 2.4, 'bin');
    }

    // Solid Porteño Newsstands (Puestos de Diarios) with real collisions!
    for (const s of newsSpots) {
      const ng = new THREE.Group();
      ng.position.set(s.x, 0.28, s.z);
      const body = new THREE.Mesh(sh.newsBodyGeo, sh.newsGreenMat);
      body.position.y = 1.15;
      const roof = new THREE.Mesh(sh.newsRoofGeo, sh.newsGreenMat);
      roof.position.y = 2.37;
      const rack = new THREE.Mesh(sh.newsRackGeo, sh.newsRackMat);
      rack.position.set(0, 0.97, 0.82);
      ng.add(body, roof, rack);
      group.add(ng);
      registerBreakable(ng, s.x, s.z, 1.35, 999, 'solid');
    }

    // Destructible Red Fire Hydrants, Classic Blue Phone Booths & Porteño Café Tables with Umbrellas!
    for (const s of hydrantSpots) {
      const hg = new THREE.Group();
      hg.position.set(s.x, 0.28, s.z);
      const hyd = new THREE.Mesh(sh.hydrantGeo, sh.hydrantMat);
      hyd.position.y = 0.41;
      hg.add(hyd);
      group.add(hg);
      registerBreakable(hg, s.x, s.z, 0.34, 2.6, 'bin');
    }
    for (const s of phoneSpots) {
      const pg = new THREE.Group();
      pg.position.set(s.x, 0.28, s.z);
      const booth = new THREE.Mesh(sh.phoneBoothGeo, sh.phoneMat);
      booth.position.y = 1.18;
      pg.add(booth);
      group.add(pg);
      registerBreakable(pg, s.x, s.z, 0.62, 5.2, 'lamp');
    }
    for (const s of cafeSpots) {
      const cg = new THREE.Group();
      cg.position.set(s.x, 0.28, s.z);
      const pole = new THREE.Mesh(sh.umbrellaPoleGeo, sh.poleMat);
      pole.position.y = 1.15;
      const top = new THREE.Mesh(sh.umbrellaTopGeo, sh.umbrellaMat);
      top.position.y = 2.3;
      const tbl = new THREE.Mesh(sh.cafeTableGeo, sh.tableMat);
      tbl.position.y = 0.78;
      cg.add(pole, top, tbl);
      group.add(cg);
      registerBreakable(cg, s.x, s.z, 0.58, 1.8, 'bin');
    }

    // Destructible Trash Bins (fly & spin across the street when hit!)
    for (const s of binSpots) {
      const bg = new THREE.Group();
      bg.position.set(s.x, 0.28, s.z);
      const bin = new THREE.Mesh(sh.binGeo, sh.binMat);
      bin.position.y = 0.46;
      bg.add(bin);
      group.add(bg);
      registerBreakable(bg, s.x, s.z, 0.42, 2.0, 'bin');
    }

    // Destructible Sidewalk, Park & Residential Trees + Jacarandás (solid at low speed, snap at high speed!)
    const addBreakableTree = (s, crownMat, i) => {
      const tg = new THREE.Group();
      tg.position.set(s.x, 0.28, s.z);
      const trunk = new THREE.Mesh(sh.treeTrunkGeo, sh.trunkMat);
      trunk.position.y = 1.6;
      const crown = new THREE.Mesh(sh.treeCrownGeo, crownMat);
      crown.position.y = 4.02;
      crown.rotation.y = i * 0.9;
      tg.add(trunk, crown);
      group.add(tg);
      registerBreakable(tg, s.x, s.z, 0.56, 7.2, 'tree');
    };
    for (let i = 0; i < treeSpots.length; i++) addBreakableTree(treeSpots[i], sh.crownMat, i);
    for (let i = 0; i < jacarandaSpots.length; i++) addBreakableTree(jacarandaSpots[i], sh.jacarandaMat, i + 7);

    if (eucSpots.length) {
      buildInst(eucSpots.map((s) => ({ x: s.x, y: 3.1, z: s.z })), sh.eucTrunkGeo, sh.trunkMat);
      buildInst(eucSpots.map((s, i) => ({ x: s.x, y: 7.2, z: s.z, ry: i * 0.7 })), sh.eucCrownGeo, sh.crownMat);
    }

    // Destructible Streetlamps (snap off, shut off bulb/halo/ground light pool & tumble onto asphalt!)
    for (const s of lampSpots) {
      const lg = new THREE.Group();
      lg.position.set(s.px, 0, s.pz);
      const pole = new THREE.Mesh(sh.poleGeo, sh.poleMat);
      pole.position.y = 3.9;
      const arm = new THREE.Mesh(sh.armGeo, sh.poleMat);
      arm.position.set(s.armDir * 1.15, 7.7, 0);
      const isAvenueLamp = Math.abs(s.px) < 28 || Math.abs(s.pz) < 28;
      const bulb = new THREE.Mesh(sh.bulbGeo, isAvenueLamp ? sh.coolBulbMat : sh.bulbMat);
      bulb.position.set(s.armDir * 2.1, 7.55, 0);
      const halo = new THREE.Sprite(isAvenueLamp ? sh.coolHaloMat : sh.lampHaloMat);
      halo.position.set(s.armDir * 2.1, 7.3, 0);
      halo.scale.set(5.4, 5.4, 1);
      const baseShadow = new THREE.Mesh(sh.contactShadowGeo, sh.contactShadowMat);
      baseShadow.position.set(0, 0.02, 0);
      lg.add(pole, arm, bulb, halo, baseShadow);
      group.add(lg);

      const pool = new THREE.Mesh(sh.poolGeo, isAvenueLamp ? sh.coolPoolMat : sh.poolMat);
      pool.position.set(s.px + s.armDir * 2.1, 0.06, s.pz);
      group.add(pool);

      registerBreakable(lg, s.px, s.pz, 0.42, 4.0, 'lamp', { halo, pool, bulb });
    }

    // Destructible 3-Bulb Cantilevered Traffic Signals (snap off & shut down lights on impact!)
    for (const sp of signalSpots) {
      const configs = [
        { px: sp.rx + sp.offX, pz: sp.rz + sp.offZ, armX: -2.0, armZ: 0, isNS: true },
        { px: sp.rx - sp.offX, pz: sp.rz - sp.offZ, armX: 0, armZ: 2.0, isNS: false }
      ];
      for (const cfg of configs) {
        const sg = new THREE.Group();
        sg.position.set(cfg.px, 0, cfg.pz);
        const pole = new THREE.Mesh(sh.signalPoleGeo, sh.poleMat);
        pole.position.y = 3.2;
        sg.add(pole);

        const arm = new THREE.Mesh(sh.signalArmGeo, sh.poleMat);
        if (cfg.armZ !== 0) arm.rotation.y = Math.PI / 2;
        arm.position.set(cfg.armX, 6.2, cfg.armZ);
        sg.add(arm);

        const headX = cfg.armX * 1.45;
        const headZ = cfg.armZ * 1.45;
        const box = new THREE.Mesh(sh.signalBoxGeo, sh.signalBoxMat);
        box.position.set(headX, 5.55, headZ);
        sg.add(box);

        const redMesh = new THREE.Mesh(sh.signalLensGeo, sh.sigRedOff);
        redMesh.position.set(headX, 6.02, headZ);
        redMesh.scale.set(1.65, 1, 1.65);
        const yelMesh = new THREE.Mesh(sh.signalLensGeo, sh.sigYelOff);
        yelMesh.position.set(headX, 5.55, headZ);
        yelMesh.scale.set(1.65, 1, 1.65);
        const grnMesh = new THREE.Mesh(sh.signalLensGeo, sh.sigGrnOff);
        grnMesh.position.set(headX, 5.08, headZ);
        grnMesh.scale.set(1.65, 1, 1.65);

        sg.add(redMesh, yelMesh, grnMesh);
        group.add(sg);

        const headRec = { redMesh, yelMesh, grnMesh, isNS: cfg.isNS, broken: false };
        this._applySignalHeadVisual(headRec);
        this.trafficLightHeads.push(headRec);
        zoneSignalHeads.push(headRec);

        registerBreakable(sg, cfg.px, cfg.pz, 0.46, 4.6, 'signal', { signalHead: headRec });
      }
    }

    this.exteriorRoot.add(group);
    this.loadedZones.set(`${zx},${zz}`, {
      group,
      disposableGeos,
      disposableMats,
      instancedMeshes,
      lightSources: zoneLightSources,
      signalHeads: zoneSignalHeads,
      windmills: zoneWindmills,
      props: zoneProps
    });
  }

  _addBusStop(parent, x, z, rotY, disposableGeos) {
    const sh = this._shared;
    const g = new THREE.Group();
    g.position.set(x, 0.28, z);
    g.rotation.y = rotY;
    const rGeo = new THREE.BoxGeometry(3.8, 0.14, 1.5);
    const bGeo = new THREE.BoxGeometry(3.6, 2.4, 0.12);
    const sGeo = new THREE.PlaneGeometry(1.7, 0.48);
    disposableGeos.push(rGeo, bGeo, sGeo);
    const roof = new THREE.Mesh(rGeo, sh.shelterMat);
    roof.position.set(0, 2.65, 0);
    const back = new THREE.Mesh(bGeo, sh.shelterMat);
    back.position.set(0, 1.3, -0.65);
    const sign = new THREE.Mesh(sGeo, sh.busSignMat);
    sign.position.set(0, 2.85, 0.78);
    g.add(roof, back, sign);
    parent.add(g);
    return g;
  }

  _buildSlantedRain() {
    const verts = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 78;
      const ry = Math.random() * 32;
      const rz = (Math.random() - 0.5) * 78;
      const base = i * 6;
      verts[base] = rx;
      verts[base + 1] = ry;
      verts[base + 2] = rz;
      verts[base + 3] = rx - 0.14;
      verts[base + 4] = ry - 1.2;
      verts[base + 5] = rz;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0x9ab8d8,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    });

    this.rainLines = new THREE.LineSegments(geo, this.rainMat);
    this.rainPositions = geo.attributes.position;
    this.exteriorRoot.add(this.rainLines);
  }

  update(dt, focusX, focusZ, weatherRainStrength = 0.8) {
    this._updateZoneStreaming(focusX, focusZ);

    if (this.waterPBR) {
      this.waterPBR.map.offset.y = (this.waterPBR.map.offset.y + dt * 0.035) % 1;
      this.waterPBR.normalMap.offset.y = (this.waterPBR.normalMap.offset.y + dt * 0.055) % 1;
    }

    // Rotate countryside windmills smoothly
    for (let i = 0; i < this.windmillBlades.length; i++) {
      this.windmillBlades[i].rotation.z -= dt * 1.15;
    }

    // 4-phase Traffic Signal Cycle (Green 8s -> Yellow 2.2s -> Red)
    const phaseDur = this.signalPhase === 0 || this.signalPhase === 2 ? 8.0 : 2.2;
    this.trafficLightTimer += dt;
    if (this.trafficLightTimer >= phaseDur) {
      this.trafficLightTimer = 0;
      this.signalPhase = (this.signalPhase + 1) % 4;
      for (let i = 0; i < this.trafficLightHeads.length; i++) {
        this._applySignalHeadVisual(this.trafficLightHeads[i]);
      }
    }

    const effectiveRain = weatherRainStrength * this.qualityRainRatio;
    if (this.rainLines && this.rainPositions && this.exteriorRoot.visible) {
      this.rainLines.visible = effectiveRain > 0.04;
      if (this.rainLines.visible) {
        this.rainMat.opacity = Math.min(0.32, effectiveRain * 0.34);
        this.rainLines.geometry.setDrawRange(0, Math.floor(this.rainCount * effectiveRain) * 2);
        this.rainLines.position.set(focusX, 0, focusZ);
        const arr = this.rainPositions.array;
        const fallY = dt * 34;
        const windX = dt * 3.4;
        for (let i = 0; i < arr.length; i += 6) {
          arr[i] -= windX;
          arr[i + 1] -= fallY;
          arr[i + 3] = arr[i] - 0.14;
          arr[i + 4] = arr[i + 1] - 1.2;
          if (arr[i + 1] < 0) {
            const rx = (Math.random() - 0.5) * 78;
            const ry = 30 + Math.random() * 4;
            const rz = (Math.random() - 0.5) * 78;
            arr[i] = rx;
            arr[i + 1] = ry;
            arr[i + 2] = rz;
            arr[i + 3] = rx - 0.14;
            arr[i + 4] = ry - 1.2;
            arr[i + 5] = rz;
          }
        }
        this.rainPositions.needsUpdate = true;
      }
    }
  }

  /**
   * Real collisions & destruction physics for streetlamps, traffic lights, trash bins,
   * street/park trees, and wooden rural fence posts!
   * - On foot: solid circle pushout so the player never walks through poles/bins/trees.
   * - In vehicles: fast impacts snap & launch props tumbling across the street with sparks & crash SFX;
   *   slow taps against solid poles/trees bounce realistically!
   */
  updateBreakableProps(dt, vehicles, player, onPropBreak = null) {
    const props = this.breakableProps;
    const len = props.length;
    if (!len) return;

    const playerOnFoot = player && player.alive && !player.inVehicle && !player.vehicleAnim;
    const vLen = vehicles ? vehicles.length : 0;

    // Fast global AABB covering player + all active vehicles to skip distant props in O(1)
    let actMinX = Infinity;
    let actMaxX = -Infinity;
    let actMinZ = Infinity;
    let actMaxZ = -Infinity;
    if (playerOnFoot) {
      const m = (player.radius || 0.45) + 2.0;
      actMinX = player.x - m;
      actMaxX = player.x + m;
      actMinZ = player.z - m;
      actMaxZ = player.z + m;
    }
    for (let vIdx = 0; vIdx < vLen; vIdx++) {
      const v = vehicles[vIdx];
      if (v.exploded) continue;
      const m = v.boundingRadius + 2.0;
      if (v.x - m < actMinX) actMinX = v.x - m;
      if (v.x + m > actMaxX) actMaxX = v.x + m;
      if (v.z - m < actMinZ) actMinZ = v.z - m;
      if (v.z + m > actMaxZ) actMaxZ = v.z + m;
    }

    for (let i = 0; i < len; i++) {
      const p = props[i];

      // 1. Animate flying / toppling / settling broken props!
      if (p.broken) {
        if (!p.settled) {
          p.fallTime += dt;
          p.vy -= 18.5 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;

          const floorY = p.kind === 'bin' ? 0.36 : 0.24;
          if (p.y < floorY) {
            p.y = floorY;
            p.vy = -p.vy * 0.26;
            p.vx *= 0.62;
            p.vz *= 0.62;
            p.spinX *= 0.55;
            p.spinZ *= 0.55;
            if (Math.abs(p.vy) < 0.7 && Math.hypot(p.vx, p.vz) < 0.6) {
              p.settled = true;
              p.vx = p.vy = p.vz = 0;
            }
          }

          p.group.position.set(p.x, p.y, p.z);
          // Clamp tilt once lying flat on asphalt for tall poles/trees
          if (p.kind === 'lamp' || p.kind === 'signal' || p.kind === 'tree') {
            p.group.rotation.x = Math.max(-Math.PI * 0.49, Math.min(Math.PI * 0.49, p.group.rotation.x + p.spinX * dt));
            p.group.rotation.z = Math.max(-Math.PI * 0.49, Math.min(Math.PI * 0.49, p.group.rotation.z + p.spinZ * dt));
          } else {
            p.group.rotation.x += p.spinX * dt;
            p.group.rotation.z += p.spinZ * dt;
          }
        }
        continue;
      }

      // Fast global AABB early-out for props far from all vehicles and player
      if (p.x < actMinX || p.x > actMaxX || p.z < actMinZ || p.z > actMaxZ) continue;

      // 2. Solid collision against Player on foot
      if (playerOnFoot) {
        const minR = player.radius + p.radius;
        const pdx = player.x - p.x;
        if (pdx < minR && pdx > -minR) {
          const pdz = player.z - p.z;
          if (pdz < minR && pdz > -minR) {
            const dSq = pdx * pdx + pdz * pdz;
            if (dSq < minR * minR && dSq > 1e-6) {
              const d = Math.sqrt(dSq);
              const overlap = minR - d;
              player.x += (pdx / d) * overlap;
              player.z += (pdz / d) * overlap;
              player.mesh.position.set(player.x, player.y, player.z);
            }
          }
        }
      }

      // 3. Vehicle Collision & Destruction!
      for (let vIdx = 0; vIdx < vLen; vIdx++) {
        const v = vehicles[vIdx];
        if (v.exploded) continue;

        const broadR = v.boundingRadius + p.radius + 0.4;
        const dx = p.x - v.x;
        if (dx > broadR || dx < -broadR) continue;
        const dz = p.z - v.z;
        if (dz > broadR || dz < -broadR) continue;
        if (dx * dx + dz * dz > broadR * broadR) continue;

        // Exact oriented local-space vehicle box check
        const sinY = Math.sin(v.yaw);
        const cosY = Math.cos(v.yaw);
        const localZ = dx * sinY + dz * cosY;
        const localX = dx * cosY - dz * sinY;
        const bx = v.halfW + p.radius;
        const bz = v.halfL + p.radius;

        if (Math.abs(localX) < bx && Math.abs(localZ) < bz) {
          const carSpeed = Math.hypot(v.vx, v.vz);
          const massHelp = Math.min(1.6, Math.max(0.6, v.spec.mass));
          const effectiveSpeed = carSpeed * massHelp;

          if (effectiveSpeed >= p.breakSpeed) {
            // SNAP & LAUNCH THE PROP!
            p.broken = true;
            const nx = carSpeed > 0.5 ? v.vx / carSpeed : sinY;
            const nz = carSpeed > 0.5 ? v.vz / carSpeed : cosY;
            const launch = Math.min(20, 4.5 + carSpeed * 0.72);

            p.vx = nx * launch + (Math.random() - 0.5) * 3.2;
            p.vz = nz * launch + (Math.random() - 0.5) * 3.2;
            p.vy = p.kind === 'bin' || p.kind === 'fence' ? 4.8 + Math.random() * 2.5 : 2.8 + Math.random() * 1.6;
            // Topple away from vehicle impact direction!
            p.spinX = nz * (3.8 + carSpeed * 0.14);
            p.spinZ = -nx * (3.8 + carSpeed * 0.14);

            // Shut off streetlamp halo/pool/bulb or traffic signal bulbs immediately!
            if (p.halo) p.halo.visible = false;
            if (p.pool) p.pool.visible = false;
            if (p.bulb) p.bulb.material = this._shared.poleMat;
            if (p.signalHead) {
              p.signalHead.broken = true;
              this._applySignalHeadVisual(p.signalHead);
            }

            // Realistic impact weight on the vehicle
            const slowMult = p.kind === 'tree' ? 0.78 : p.kind === 'signal' || p.kind === 'lamp' ? 0.88 : 0.96;
            v.vx *= slowMult;
            v.vz *= slowMult;
            v.speed *= slowMult;
            v.bounceVel = Math.min(1.8, carSpeed * 0.08);
            const bumpDmg = p.kind === 'tree' ? 9 : p.kind === 'signal' || p.kind === 'lamp' ? 5 : 1.5;
            v.takeDamage(bumpDmg, null, 'front');
            v._spawnSparks(p.kind === 'lamp' || p.kind === 'signal' ? 8 : 4, p.x, p.z);

            if (onPropBreak) onPropBreak(p, v, carSpeed);
            break;
          } else {
            // Slow nudge -> solid elastic pushout so you feel the obstacle!
            const penX = bx - Math.abs(localX);
            const penZ = bz - Math.abs(localZ);
            if (penX < penZ) {
              const sign = localX >= 0 ? -1 : 1;
              v.x += cosY * penX * sign;
              v.z -= sinY * penX * sign;
            } else {
              const sign = localZ >= 0 ? -1 : 1;
              v.x += sinY * penZ * sign;
              v.z += cosY * penZ * sign;
            }
            v.vx *= -0.35;
            v.vz *= -0.35;
            v.speed *= -0.35;
            v.mesh.position.set(v.x, v.y, v.z);
          }
        }
      }
    }
  }
}
