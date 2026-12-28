import * as THREE from 'three';
import { GARAGE_SERVICES } from '../config/constants.js';

/**
 * Shared 8x8 Buenos Aires grid specification (608m x 608m),
 * partitioned into 4x4 streamable Zone Chunks (16 chunks of 2x2 blocks each).
 */
export const ROAD_X = [-296, -224, -152, -80, 0, 80, 152, 224, 296];
export const ROAD_Z = [-296, -224, -152, -80, 0, 80, 152, 224, 296];
export const WORLD_MIN = -304;
export const WORLD_MAX = 304;

export function getRoadHalfWidth(index) {
  return index === 4 ? 16 : 8;
}

export function getLaneOffset(index) {
  return index === 4 ? 9.5 : 4.0;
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
  OBELISCO_SPORT_SPAWN: { x: 28, z: -26, label: 'Av. 9 de Julio' }
};

export function getDistrictName(x, z) {
  if (x > 224) return 'PUERTO / DÁRSENA SUR';
  if (Math.abs(x) < 95 && Math.abs(z) < 95) return 'MICROCENTRO - OBELISCO';
  if (x >= -152 && x <= -16 && z >= -152 && z <= -80) return 'PLAZA PORTEÑA';
  if (z > 140) return 'ZONA SUR - SAN TELMO';
  if (x < -152 && z > 60) return 'BARRIO BOEDO / EL GALPÓN';
  if (z < -152) return 'BARRIO NORTE';
  return 'CENTRO PORTEÑO';
}

/**
 * Production-Grade 4x4 Zone Chunk Streaming CityBuilder:
 * - Global low-cost skeleton (roads, Rio de la Plata, Obelisco, full collision AABBs & minimap data)
 * - 16 dynamic Zone Chunks (4x4 grid, 2x2 blocks each): lazily built 1 chunk/frame around the player
 *   and cleanly disposed (geometry.dispose + scene removal) when out of range to keep RAM/VRAM flat!
 * - Entire exterior wrapped in `exteriorRoot` so entering 3D interiors hides exterior in 1 flag.
 */
export class CityBuilder {
  constructor(scene, textureGen, collisionSystem) {
    this.scene = scene;
    this.tex = textureGen;
    this.collisions = collisionSystem;

    // Master container for the whole outdoor city (toggled off cleanly when inside an interior!)
    this.exteriorRoot = new THREE.Group();
    this.scene.add(this.exteriorRoot);

    this.waterMesh = null;
    this.waterPBR = null;
    this.rainLines = null;
    this.rainMat = null;
    this.rainPositions = null;
    this.rainCount = 460;
    this.qualityRainRatio = 0.72;

    this.trafficLightBulbs = [];
    this.trafficLightTimer = 0;
    this.signalPhase = 0;

    // 4x4 Streaming state (16 chunks total)
    this.loadedZones = new Map(); // "zx,zz" -> { group, disposableGeos, trafficBulbs }
    this.loadQueue = [];
    this.currentZoneX = -99;
    this.currentZoneZ = -99;
    this.streamLoadRadius = 1;   // 3x3 = max 9 active zones around player
    this.streamUnloadRadius = 2; // hysteresis prevents load/unload thrashing

    this.minimapData = {
      worldMin: WORLD_MIN,
      worldMax: WORLD_MAX,
      roadsX: ROAD_X.map((pos, i) => ({ pos, half: getRoadHalfWidth(i) })),
      roadsZ: ROAD_Z.map((pos, i) => ({ pos, half: getRoadHalfWidth(i) })),
      blocks: [],
      buildings: [],
      waterStartX: WORLD_MAX
    };

    // Shared materials & unit geometries created ONCE and reused across all streamed zones
    this._shared = null;
  }

  getSignalAxisState() {
    return this.signalPhase === 0 ? 'ns_green' : 'ew_green';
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
      total: 16,
      zoneLabel: `${Math.max(0, this.currentZoneX)},${Math.max(0, this.currentZoneZ)}`
    };
  }

  _seededRand(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  _getBlockType(gx, gz) {
    if (gx === 1 && gz === 5) return 'garage';
    if (gx === 3 && gz === 6) return 'callejon';
    if ((gx === 2 || gx === 3) && gz === 2) return 'park';
    if (gx === 7 && gz === 4) return 'puerto_dock';
    if (gx === 7) return 'puerto';
    if (gx >= 2 && gx <= 5 && gz >= 2 && gz <= 5) return 'centro';
    return 'barrio';
  }

  _worldToZone(x, z) {
    const nx = (x - WORLD_MIN) / (WORLD_MAX - WORLD_MIN);
    const nz = (z - WORLD_MIN) / (WORLD_MAX - WORLD_MIN);
    return {
      zx: Math.max(0, Math.min(3, Math.floor(nx * 4))),
      zz: Math.max(0, Math.min(3, Math.floor(nz * 4)))
    };
  }

  build() {
    this._initSharedResources();
    this._registerStaticCollisionsAndMinimap();
    this._buildGroundAndRoads();
    this._buildWaterAndQuay();
    this._buildObelisco();
    this._buildSlantedRain();

    // Pre-stream initial zones around Obelisco (for menu) & Garage (for spawn)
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

    this._shared = {
      unitBox: new THREE.BoxGeometry(1, 1, 1),
      unitCyl: new THREE.CylinderGeometry(1, 1, 1, 10),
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
      signalBoxGeo: new THREE.BoxGeometry(0.45, 1.35, 0.45),
      signalLensGeo: new THREE.SphereGeometry(0.16, 6, 6),
      acUnitGeo: new THREE.BoxGeometry(0.95, 0.62, 0.45),
      spireGeo: new THREE.CylinderGeometry(0.06, 0.16, 7.5, 6),
      beaconGeo: new THREE.SphereGeometry(0.22, 6, 6),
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
      trimMat: new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.84 }),
      balconyMat: new THREE.MeshStandardMaterial({ color: 0x454a52, roughness: 0.86 }),
      grassMat: new THREE.MeshStandardMaterial({ map: this.tex.getGrassTexture(), roughness: 0.95 }),
      pathMat: new THREE.MeshStandardMaterial({ color: 0x5c6068, roughness: 0.88 }),
      trunkMat: new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 }),
      crownMat: new THREE.MeshStandardMaterial({ color: 0x1e3f28, roughness: 0.9 }),
      jacarandaMat: new THREE.MeshStandardMaterial({ color: 0x4b386b, roughness: 0.88 }),
      benchMat: new THREE.MeshStandardMaterial({ color: 0x523c29, roughness: 0.82 }),
      awningRedMat: new THREE.MeshStandardMaterial({ color: 0xa62626, roughness: 0.78 }),
      awningBlueMat: new THREE.MeshStandardMaterial({ color: 0x1e538c, roughness: 0.78 }),
      craneMat: new THREE.MeshStandardMaterial({ color: 0xc88f1d, roughness: 0.58, metalness: 0.32 }),
      poleMat: new THREE.MeshStandardMaterial({ color: 0x262c35, metalness: 0.55, roughness: 0.5 }),
      bulbMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.45, 0.82) }),
      poolMat: new THREE.MeshBasicMaterial({
        map: glowTex,
        color: 0xffba63,
        transparent: true,
        opacity: 0.16,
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
      signalBoxMat: new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.6 }),
      newsGreenMat: new THREE.MeshStandardMaterial({ color: 0x164a32, roughness: 0.65, metalness: 0.25 }),
      newsRackMat: new THREE.MeshStandardMaterial({ color: 0xd6c79c, roughness: 0.85 }),
      binMat: new THREE.MeshStandardMaterial({ color: 0x2d3845, roughness: 0.7, metalness: 0.35 }),
      shelterMat: new THREE.MeshStandardMaterial({ color: 0x2a3545, metalness: 0.5, roughness: 0.45 }),
      busSignMat: new THREE.MeshBasicMaterial({
        map: this.tex.getSignTexture('PARADA 60', '#0b1c36', '#4dd2ff', '#4dd2ff')
      }),
      subteRailMat: new THREE.MeshStandardMaterial({ color: 0x20252c, metalness: 0.7, roughness: 0.4 }),
      subteHoleMat: new THREE.MeshBasicMaterial({ color: 0x05070b }),
      subteSignMat: new THREE.MeshBasicMaterial({
        map: this.tex.getSignTexture('SUBTE  B', '#2b090c', '#ff4757', '#ffdd59'),
        color: new THREE.Color(1.3, 1.3, 1.3)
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

  /**
   * Registers lightweight AABB collision boxes & minimap blueprints for all 64 blocks
   * without instantiating any 3D meshes yet (< 15 KB RAM!).
   */
  _registerStaticCollisionsAndMinimap() {
    for (let gx = 0; gx < 8; gx++) {
      for (let gz = 0; gz < 8; gz++) {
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
          for (const [ox, oz] of [[-15, -15], [15, -15], [-15, 15], [15, 15], [-16, -6], [16, 6], [-6, 16], [6, -16]]) {
            this.collisions.addBox(b.cx + ox - 0.6, b.cz + oz - 0.6, b.cx + ox + 0.6, b.cz + oz + 0.6, 6, 'tree');
          }
        } else if (type === 'garage') {
          addCol(b.cx, b.cz - 14, 42, 9.5, 18, 'garage');
          addCol(b.cx - 22, b.cz + 8, 4, 4.5, 24, 'wall');
          addCol(b.cx + 22, b.cz + 8, 4, 4.5, 24, 'wall');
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

  _cloneRoadPBR(pbr, rx, ry) {
    const map = pbr.map.clone();
    map.repeat.set(rx, ry);
    map.needsUpdate = true;
    const normalMap = pbr.normalMap.clone();
    normalMap.repeat.set(rx, ry);
    normalMap.needsUpdate = true;
    return { map, normalMap };
  }

  _buildGroundAndRoads() {
    const totalSize = WORLD_MAX - WORLD_MIN;

    const baseMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(totalSize + 40, totalSize + 40),
      new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.9, metalness: 0.04 })
    );
    baseMesh.rotation.x = -Math.PI / 2;
    baseMesh.position.y = -0.04;
    baseMesh.receiveShadow = true;
    this.exteriorRoot.add(baseMesh);

    const streetBase = this.tex.getRoadPBR(false);
    const avenueBase = this.tex.getRoadPBR(true);
    const interPBR = this.tex.getIntersectionPBR();

    const streetMat = new THREE.MeshStandardMaterial({
      ...this._cloneRoadPBR(streetBase, 1, 26),
      roughness: 0.85,
      metalness: 0.04,
      normalScale: new THREE.Vector2(0.45, 0.45),
      envMapIntensity: 0.3
    });

    const avenueMat = new THREE.MeshStandardMaterial({
      ...this._cloneRoadPBR(avenueBase, 1, 22),
      roughness: 0.82,
      metalness: 0.05,
      normalScale: new THREE.Vector2(0.45, 0.45),
      envMapIntensity: 0.35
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
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, totalSize), i === 4 ? avenueMat : streetMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(ROAD_X[i], 0.0, 0);
      mesh.receiveShadow = true;
      this.exteriorRoot.add(mesh);
    }

    for (let j = 0; j < ROAD_Z.length; j++) {
      const half = getRoadHalfWidth(j);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, totalSize), j === 4 ? avenueMat : streetMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set(0, 0.012, ROAD_Z[j]);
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
    this.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(360, 960), waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(WORLD_MAX + 180, -1.6, 0);
    this.exteriorRoot.add(this.waterMesh);

    const quay = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.5, WORLD_MAX - WORLD_MIN + 40),
      new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.9 })
    );
    quay.position.set(WORLD_MAX + 1.2, -0.7, 0);
    quay.receiveShadow = true;
    this.exteriorRoot.add(quay);

    const bollardGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.85, 8);
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0x22262b, metalness: 0.6, roughness: 0.45 });
    const count = 21;
    const bollardInst = new THREE.InstancedMesh(bollardGeo, bollardMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      dummy.position.set(WORLD_MAX + 0.6, 0.5, -280 + i * 28);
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

    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(5.8, 6.3, 0.48, 16),
      new THREE.MeshStandardMaterial({ color: 0x5c626b, roughness: 0.82 })
    );
    island.position.y = 0.24;
    island.receiveShadow = true;
    group.add(island);

    const accentRing = new THREE.Mesh(
      new THREE.RingGeometry(4.5, 5.0, 24),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.05, 1.7), side: THREE.DoubleSide })
    );
    accentRing.rotation.x = -Math.PI / 2;
    accentRing.position.y = 0.5;
    group.add(accentRing);

    const obPBR = this.tex.getObeliskPBR();
    const stoneMat = new THREE.MeshStandardMaterial({
      map: obPBR.map,
      normalMap: obPBR.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      color: 0xe2dfd5,
      roughness: 0.72,
      metalness: 0.04
    });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.6, 5.2), stoneMat);
    plinth.position.y = 1.25;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 2.38, 43, 4), stoneMat);
    shaft.rotation.y = Math.PI / 4;
    shaft.position.y = 23.4;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.2, 0.75) });
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.12), winMat);
      w.position.set(Math.sin(ang) * 1.15, 42.5, Math.cos(ang) * 1.15);
      w.rotation.y = ang;
      group.add(w);
    }

    const apex = new THREE.Mesh(new THREE.ConeGeometry(1.35, 4.4, 4), stoneMat);
    apex.rotation.y = Math.PI / 4;
    apex.position.y = 47.0;
    group.add(apex);

    const tipLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.3, 0.3) })
    );
    tipLight.position.y = 49.4;
    group.add(tipLight);

    const obeliskGlow = new THREE.PointLight(0xffe0ad, 3.6, 52, 1.5);
    obeliskGlow.position.set(0, 10, 0);
    group.add(obeliskGlow);

    this.exteriorRoot.add(group);
    this.collisions.addBox(-5.2, -5.2, 5.2, 5.2, 50, 'obelisco');
  }

  // ==================== 4x4 ZONE CHUNK STREAMER ====================

  forceLoadAround(x, z) {
    const { zx, zz } = this._worldToZone(x, z);
    this.currentZoneX = zx;
    this.currentZoneZ = zz;
    this.loadQueue = [];

    for (let dz = -this.streamLoadRadius; dz <= this.streamLoadRadius; dz++) {
      for (let dx = -this.streamLoadRadius; dx <= this.streamLoadRadius; dx++) {
        const tx = zx + dx;
        const tz = zz + dz;
        if (tx < 0 || tx > 3 || tz < 0 || tz > 3) continue;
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

      // Enqueue missing zones sorted closest-first
      for (let dz = -this.streamLoadRadius; dz <= this.streamLoadRadius; dz++) {
        for (let dx = -this.streamLoadRadius; dx <= this.streamLoadRadius; dx++) {
          const tx = zx + dx;
          const tz = zz + dz;
          if (tx < 0 || tx > 3 || tz < 0 || tz > 3) continue;
          const key = `${tx},${tz}`;
          if (!this.loadedZones.has(key)) {
            this.loadQueue.push({ tx, tz, dist: dx * dx + dz * dz });
          }
        }
      }
      this.loadQueue.sort((a, b) => a.dist - b.dist);
      this._unloadDistantZones(zx, zz);
    }

    // Build at most 1 chunk per frame for ZERO stutter!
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
        for (let i = 0; i < zone.disposableGeos.length; i++) {
          zone.disposableGeos[i].dispose();
        }
        for (let i = 0; i < zone.disposableMats.length; i++) {
          zone.disposableMats[i].dispose();
        }
        // Remove traffic bulbs belonging to this unloaded zone
        if (zone.trafficBulbs.length) {
          const bulbSet = new Set(zone.trafficBulbs);
          this.trafficLightBulbs = this.trafficLightBulbs.filter((b) => !bulbSet.has(b));
        }
        this.loadedZones.delete(key);
      }
    }
  }

  /**
   * Builds one 2x2-block Zone Chunk (gx: zx*2..zx*2+1, gz: zz*2..zz*2+1) with instanced details.
   */
  _buildZoneChunk(zx, zz) {
    const sh = this._shared;
    const group = new THREE.Group();
    const disposableGeos = [];
    const disposableMats = [];
    const zoneTrafficBulbs = [];

    const sidewalkT = [];
    const concreteT = [];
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
    const treeSpots = [];
    const lampSpots = [];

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
          // 3D wrought-iron top railing & corner posts
          balconyRailT.push({ x: cx, y: by + 0.88, z: cz + d * 0.5 + 0.74, sx: bw, sy: 0.08, sz: 0.08 });
          balconyRailT.push({ x: cx, y: by + 0.46, z: cz + d * 0.5 + 0.74, sx: bw, sy: 0.05, sz: 0.05 });
          balconyRailT.push({ x: cx, y: by + 0.88, z: cz - d * 0.5 - 0.74, sx: bw, sy: 0.08, sz: 0.08 });
          balconyRailT.push({ x: cx, y: by + 0.46, z: cz - d * 0.5 - 0.74, sx: bw, sy: 0.05, sz: 0.05 });
          // Authentic Buenos Aires exterior split AC units mounted beside balconies!
          acUnitT.push({ x: cx + bw * 0.38, y: by + 1.45, z: cz + d * 0.5 + 0.24 });
          acUnitT.push({ x: cx - bw * 0.38, y: by + 1.45, z: cz - d * 0.5 - 0.24 });
        }
      }
      // Rooftop elevator mechanical penthouse & tall-tower aviation spire
      if (h > 18) {
        penthouseT.push({ x: cx - w * 0.16, y: h + 1.8, z: cz + d * 0.14, sx: w * 0.32, sy: 3.0, sz: d * 0.32 });
      }
      if (h > 30) {
        spireT.push({ x: cx + w * 0.18, y: h + 4.0, z: cz - d * 0.18 });
        beaconT.push({ x: cx + w * 0.18, y: h + 7.85, z: cz - d * 0.18 });
      }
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

        if (type === 'puerto' || type === 'puerto_dock') {
          concreteT.push({ x: b.cx, y: 0.14, z: b.cz, sx: b.width, sy: 0.28, sz: b.depth });
        } else {
          sidewalkT.push({ x: b.cx, y: 0.14, z: b.cz, sx: b.width, sy: 0.28, sz: b.depth });
        }

        // Build block architecture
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
            treeSpots.push({ x: b.cx + ox, z: b.cz + oz });
          }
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

          const yardLight = new THREE.PointLight(0xffcb78, 3.0, 44, 1.5);
          yardLight.position.set(b.cx, 7.8, b.cz + 8);
          group.add(yardLight);
        } else if (type === 'callejon') {
          addBuilding(b.cx - 17, b.cz, 14, 11, 44, sh.barrioMats[0], false);
          addBuilding(b.cx + 17, b.cz, 14, 10, 44, sh.barrioMats[2], false);
          addBuilding(b.cx, b.cz + 17, 22, 9.5, 12, sh.barrioMats[3], false);
          addNeon(b.cx, 5.5, b.cz + 10.75, Math.PI, { text: 'BAR LA BOCA', bg: '#1e0608', fg: '#ff3b4e', bd: '#ff3b4e' }, 7.8, 1.9);

          const alleyLight = new THREE.PointLight(0xff4a3d, 2.8, 36, 1.55);
          alleyLight.position.set(b.cx, 6.2, b.cz + 2);
          group.add(alleyLight);
        } else if (type === 'puerto_dock') {
          addContainerStack(b.cx - 10, b.cz - 18, sh.containerMats[0], 2);
          addContainerStack(b.cx + 8, b.cz - 18, sh.containerMats[1], 1);
          addContainerStack(b.cx - 10, b.cz + 18, sh.containerMats[2], 2);
          addContainerStack(b.cx + 8, b.cz + 18, sh.containerMats[3], 1);
          addCrane(b.cx + 16, b.cz - 6);
          addNeon(b.cx - 10, 6.4, b.cz - 15.75, 0, { text: 'DÁRSENA SUR', bg: '#0a1422', fg: '#4bc6ff', bd: '#4bc6ff' }, 8.8, 2.0);
          const dockLight = new THREE.PointLight(0x88c8ff, 3.0, 48, 1.5);
          dockLight.position.set(b.cx, 9.5, b.cz);
          group.add(dockLight);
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

        // Streamed Porteño urban furniture for this block
        if (type !== 'park' && type !== 'garage' && type !== 'callejon' && gx >= 1 && gx <= 6 && gz >= 1 && gz <= 6) {
          binSpots.push({ x: b.minX + 1.6, z: b.minZ + 1.6 });
          if ((gx * 3 + gz) % 3 === 0) newsSpots.push({ x: b.minX + 2.2, z: b.maxZ - 3.6 });
          if (gx === 3 || gx === 4 || gz === 3 || gz === 4) {
            treeSpots.push({ x: b.minX + 2.0, z: b.cz - 10 });
            treeSpots.push({ x: b.maxX - 2.0, z: b.cz + 10 });
          }
          // Bus stops along central avenues
          if (gx === 4 && (gz === 1 || gz === 3 || gz === 5)) {
            this._addBusStop(group, b.minX + 1.4, b.cz, -Math.PI / 2, disposableGeos);
          }
        }

        // Streetlamps & Traffic Signals on corner intersection (gx+1, gz+1)
        const ri = gx + 1;
        const rj = gz + 1;
        if (ri >= 1 && ri < ROAD_X.length - 1 && rj >= 1 && rj < ROAD_Z.length - 1) {
          if (ri === 4 || rj === 4 || (ri + rj) % 2 === 0) {
            const rx = ROAD_X[ri];
            const rz = ROAD_Z[rj];
            const offX = getRoadHalfWidth(ri) + 1.2;
            const offZ = getRoadHalfWidth(rj) + 1.2;
            const corners = ri === 4 || rj === 4 ? [[offX, offZ], [-offX, -offZ]] : [[offX, offZ]];
            for (let cIdx = 0; cIdx < corners.length; cIdx++) {
              const [cx, cz] = corners[cIdx];
              lampSpots.push({
                px: rx + cx,
                pz: rz + cz,
                armDir: cx > 0 ? -1 : 1,
                hasSignal: (ri === 4 || rj === 4) && cIdx === 0 && !(ri === 4 && rj === 4),
                isNS: ri === 4,
                cz
              });
            }
          }
        }
      }
    }

    // SUBTE Línea B entrances inside central zones
    const subteDefs = [
      { zx: 1, zz: 2, x: -24, z: 20, rotY: Math.PI },
      { zx: 2, zz: 1, x: 24, z: -20, rotY: 0 },
      { zx: 1, zz: 2, x: -92, z: 20, rotY: Math.PI },
      { zx: 2, zz: 1, x: 92, z: -20, rotY: 0 }
    ];
    for (const st of subteDefs) {
      if (st.zx === zx && st.zz === zz) {
        this._addSubteEntrance(group, st.x, st.z, st.rotY, disposableGeos);
      }
    }

    // Flush zone InstancedMeshes
    const dummy = new THREE.Object3D();
    const buildInst = (list, geo, mat, receiveShadow = false) => {
      if (!list.length) return;
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      inst.receiveShadow = receiveShadow;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        dummy.position.set(t.x, t.y, t.z);
        dummy.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
        dummy.rotation.set(0, t.ry ?? 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      group.add(inst);
    };

    buildInst(sidewalkT, sh.unitBox, sh.sidewalkMat, true);
    buildInst(concreteT, sh.unitBox, sh.concreteMat, true);
    buildInst(corniceT, sh.unitBox, sh.trimMat, false);
    buildInst(balconyT, sh.unitBox, sh.balconyMat, false);
    buildInst(balconyRailT, sh.unitBox, sh.ironRailMat, false);
    buildInst(acUnitT, sh.acUnitGeo, sh.acMat, false);
    buildInst(penthouseT, sh.unitBox, sh.trimMat, false);
    buildInst(spireT, sh.spireGeo, sh.ironRailMat, false);
    buildInst(beaconT, sh.beaconGeo, sh.beaconMat, false);
    buildInst(tankT, sh.unitCyl, sh.trimMat, false);

    if (newsSpots.length) {
      buildInst(newsSpots.map((s) => ({ x: s.x, y: 1.43, z: s.z })), sh.newsBodyGeo, sh.newsGreenMat);
      buildInst(newsSpots.map((s) => ({ x: s.x, y: 2.65, z: s.z })), sh.newsRoofGeo, sh.newsGreenMat);
      buildInst(newsSpots.map((s) => ({ x: s.x, y: 1.25, z: s.z + 0.82 })), sh.newsRackGeo, sh.newsRackMat);
    }
    if (binSpots.length) {
      buildInst(binSpots.map((s) => ({ x: s.x, y: 0.74, z: s.z })), sh.binGeo, sh.binMat);
    }
    if (treeSpots.length) {
      buildInst(treeSpots.map((s) => ({ x: s.x, y: 1.88, z: s.z })), sh.treeTrunkGeo, sh.trunkMat);
      buildInst(treeSpots.map((s, i) => ({ x: s.x, y: 4.3, z: s.z, ry: i * 0.9 })), sh.treeCrownGeo, sh.crownMat);
    }
    if (lampSpots.length) {
      buildInst(lampSpots.map((s) => ({ x: s.px, y: 3.9, z: s.pz })), sh.poleGeo, sh.poleMat);
      buildInst(lampSpots.map((s) => ({ x: s.px + s.armDir * 1.15, y: 7.7, z: s.pz })), sh.armGeo, sh.poleMat);
      buildInst(lampSpots.map((s) => ({ x: s.px + s.armDir * 2.1, y: 7.55, z: s.pz })), sh.bulbGeo, sh.bulbMat);
      buildInst(lampSpots.map((s) => ({ x: s.px + s.armDir * 2.1, y: 0.06, z: s.pz })), sh.poolGeo, sh.poolMat);

      for (const s of lampSpots) {
        const bx = s.px + s.armDir * 2.1;
        const halo = new THREE.Sprite(sh.lampHaloMat);
        halo.position.set(bx, 7.3, s.pz);
        halo.scale.set(5.4, 5.4, 1);
        group.add(halo);

        if (s.hasSignal) {
          const box = new THREE.Mesh(sh.signalBoxGeo, sh.signalBoxMat);
          box.position.set(s.px + s.armDir * 0.4, 5.1, s.pz);
          group.add(box);
          const isGreen = (this.signalPhase === 0 && s.isNS) || (this.signalPhase === 1 && !s.isNS);
          const lensMat = new THREE.MeshBasicMaterial({
            color: isGreen ? new THREE.Color(0.25, 2.0, 0.8) : new THREE.Color(2.2, 0.25, 0.25)
          });
          disposableMats.push(lensMat);
          const lens = new THREE.Mesh(sh.signalLensGeo, lensMat);
          lens.position.set(s.px + s.armDir * 0.4, 5.1, s.pz + (s.cz > 0 ? -0.25 : 0.25));
          group.add(lens);
          const bulbRec = { mat: lensMat, isNS: s.isNS };
          this.trafficLightBulbs.push(bulbRec);
          zoneTrafficBulbs.push(bulbRec);
        }
      }
    }

    this.exteriorRoot.add(group);
    this.loadedZones.set(`${zx},${zz}`, {
      group,
      disposableGeos,
      disposableMats,
      trafficBulbs: zoneTrafficBulbs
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
  }

  _addSubteEntrance(parent, x, z, rotY, disposableGeos) {
    const sh = this._shared;
    const g = new THREE.Group();
    g.position.set(x, 0.28, z);
    g.rotation.y = rotY;

    const hGeo = new THREE.PlaneGeometry(2.6, 4.4);
    hGeo.rotateX(-Math.PI / 2);
    const rGeo = new THREE.BoxGeometry(0.12, 1.1, 4.5);
    const rbGeo = new THREE.BoxGeometry(2.8, 1.1, 0.12);
    const pGeo = new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6);
    const sGeo = new THREE.BoxGeometry(2.1, 0.62, 0.16);
    disposableGeos.push(hGeo, rGeo, rbGeo, pGeo, sGeo);

    const hole = new THREE.Mesh(hGeo, sh.subteHoleMat);
    hole.position.y = 0.04;
    const railL = new THREE.Mesh(rGeo, sh.subteRailMat);
    railL.position.set(-1.35, 0.55, 0);
    const railR = railL.clone();
    railR.position.x = 1.35;
    const railBack = new THREE.Mesh(rbGeo, sh.subteRailMat);
    railBack.position.set(0, 0.55, -2.25);
    const post = new THREE.Mesh(pGeo, sh.subteRailMat);
    post.position.set(1.35, 1.6, 2.15);
    const sign = new THREE.Mesh(sGeo, sh.subteSignMat);
    sign.position.set(0.55, 3.05, 2.15);

    g.add(hole, railL, railR, railBack, post, sign);
    parent.add(g);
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
    // 1. Live 4x4 Zone Chunk Streaming (1 chunk/frame max + distant chunk disposal!)
    this._updateZoneStreaming(focusX, focusZ);

    if (this.waterPBR) {
      this.waterPBR.map.offset.y += dt * 0.035;
      this.waterPBR.normalMap.offset.y += dt * 0.055;
    }

    // 2. Traffic signals cycle
    this.trafficLightTimer += dt;
    if (this.trafficLightTimer > 8.0) {
      this.trafficLightTimer = 0;
      this.signalPhase = 1 - this.signalPhase;
      for (let i = 0; i < this.trafficLightBulbs.length; i++) {
        const b = this.trafficLightBulbs[i];
        const isGreen = (this.signalPhase === 0 && b.isNS) || (this.signalPhase === 1 && !b.isNS);
        if (isGreen) b.mat.color.setRGB(0.25, 2.0, 0.8);
        else b.mat.color.setRGB(2.2, 0.25, 0.25);
      }
    }

    // 3. Weather + Quality scaled slanted rain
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
}
