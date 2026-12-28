import * as THREE from 'three';
import { GARAGE_SERVICES } from '../config/constants.js';

/**
 * Shared 8x8 Buenos Aires grid specification (608m x 608m).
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
 * BAIRES: SIN LEY v2.0 City Builder:
 * - Instanced Buenos Aires urban furniture: green newsstands (puestos de diarios),
 *   SUBTE B entrances, bus stops (paradas de colectivo), sidewalk trees, trash bins.
 * - Live traffic light controller ('ns_green' / 'ew_green') synchronized with TrafficManager.
 * - Taller El Ruso glowing service bay for Chapa y Pintura & Tuning.
 * - Dynamic rain density controlled by weather + quality preset.
 */
export class CityBuilder {
  constructor(scene, textureGen, collisionSystem) {
    this.scene = scene;
    this.tex = textureGen;
    this.collisions = collisionSystem;

    this.waterMesh = null;
    this.waterPBR = null;
    this.rainLines = null;
    this.rainMat = null;
    this.rainPositions = null;
    this.rainCount = 480;
    this.qualityRainRatio = 0.72;

    // Live Traffic Signal State ('ns_green' = North-South avenues green; 'ew_green' = East-West green)
    this.trafficLightBulbs = [];
    this.trafficLightTimer = 0;
    this.signalPhase = 0; // 0 = NS green, 1 = EW green

    // Batched instance buckets
    this._corniceTransforms = [];
    this._balconyTransforms = [];
    this._tankTransforms = [];
    this._sidewalkTransforms = [];
    this._concreteSlabTransforms = [];

    this.minimapData = {
      worldMin: WORLD_MIN,
      worldMax: WORLD_MAX,
      roadsX: ROAD_X.map((pos, i) => ({ pos, half: getRoadHalfWidth(i) })),
      roadsZ: ROAD_Z.map((pos, i) => ({ pos, half: getRoadHalfWidth(i) })),
      blocks: [],
      buildings: [],
      waterStartX: WORLD_MAX
    };
  }

  getSignalAxisState() {
    return this.signalPhase === 0 ? 'ns_green' : 'ew_green';
  }

  setQualityRainRatio(ratio) {
    this.qualityRainRatio = ratio;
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

  build() {
    this._buildGroundAndRoads();
    this._buildWaterAndQuay();
    this._buildObelisco();
    this._buildCityBlocks();
    this._flushInstancedDetails();
    this._buildStreetLightsAndTrafficSignals();
    this._buildPortenoUrbanProps();
    this._buildSlantedRain();
    return this.minimapData;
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
    this.scene.add(baseMesh);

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
      this.scene.add(mesh);
    }

    for (let j = 0; j < ROAD_Z.length; j++) {
      const half = getRoadHalfWidth(j);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, totalSize), j === 4 ? avenueMat : streetMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set(0, 0.012, ROAD_Z[j]);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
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
    this.scene.add(interInst);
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
    this.scene.add(this.waterMesh);

    const quay = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.5, WORLD_MAX - WORLD_MIN + 40),
      new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.9 })
    );
    quay.position.set(WORLD_MAX + 1.2, -0.7, 0);
    quay.receiveShadow = true;
    this.scene.add(quay);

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
    this.scene.add(bollardInst);

    const pierMat = new THREE.MeshStandardMaterial({ color: 0x3f362c, roughness: 0.92 });
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(32, 0.6, 12), pierMat);
    pierDeck.position.set(WORLD_MAX + 16, -0.1, 44);
    pierDeck.receiveShadow = true;
    this.scene.add(pierDeck);

    const glowTex = this.tex.getGlowSpriteTexture();
    const beaconGeo = new THREE.SphereGeometry(0.55, 8, 8);
    const redHdr = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 0.35, 0.3) });
    const greenHdr = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.9, 0.9) });

    for (let i = 0; i < 6; i++) {
      const isRed = i % 2 === 0;
      const bx = WORLD_MAX + 45 + (i % 3) * 32;
      const bz = -220 + i * 88;
      const m = new THREE.Mesh(beaconGeo, isRed ? redHdr : greenHdr);
      m.position.set(bx, 1.1, bz);
      this.scene.add(m);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: isRed ? 0xff4040 : 0x38ff98,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      halo.position.set(bx, 1.2, bz);
      halo.scale.set(5.5, 5.5, 1);
      this.scene.add(halo);
    }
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

    this.scene.add(group);
    this.collisions.addBox(-5.2, -5.2, 5.2, 5.2, 50, 'obelisco');
  }

  _buildCityBlocks() {
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.92 });
    const grassMat = new THREE.MeshStandardMaterial({
      map: this.tex.getGrassTexture(),
      roughness: 0.95
    });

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

    const officeMats = [0, 1, 2, 3].map((s) => makeFacadeMat('office', s, 0.92));
    const barrioMats = [0, 1, 2, 3].map((s) => makeFacadeMat('barrio', s, 0.85));
    const kioscoMats = [0, 1].map((s) => makeFacadeMat('kiosco', s, 1.0));
    const warehouseMats = [0, 1].map((s) => makeFacadeMat('warehouse', s, 0.8));

    const containerColors = ['#8f2c24', '#1f4970', '#9a5a24', '#26593b'];
    const containerMats = containerColors.map((col) => {
      const pbr = this.tex.getContainerPBR(col);
      return new THREE.MeshStandardMaterial({
        map: pbr.map,
        normalMap: pbr.normalMap,
        roughness: 0.68,
        metalness: 0.25
      });
    });

    const neonConfigs = [
      { text: 'KIOSCO 24HS', bg: '#0c1220', fg: '#4de8ff', bd: '#4de8ff', glowHex: 0x4de8ff },
      { text: 'HOTEL BAIRES', bg: '#1e0814', fg: '#ff4d79', bd: '#ff4d79', glowHex: 0xff4d79 },
      { text: 'TEATRO SUR', bg: '#201306', fg: '#ffc44d', bd: '#ffc44d', glowHex: 0xffc44d },
      { text: 'PIZZERÍA', bg: '#1c0a06', fg: '#ff7038', bd: '#ffd166', glowHex: 0xff7038 },
      { text: 'BAR EL SUR', bg: '#081c16', fg: '#47f5aa', bd: '#47f5aa', glowHex: 0x47f5aa },
      { text: 'CAMBIO $', bg: '#0a1e10', fg: '#68ff7a', bd: '#68ff7a', glowHex: 0x68ff7a },
      { text: 'ALMACÉN', bg: '#1c140a', fg: '#ffd460', bd: '#ff8a3d', glowHex: 0xffb347 }
    ];

    let neonIdx = 0;

    for (let gx = 0; gx < 8; gx++) {
      for (let gz = 0; gz < 8; gz++) {
        const b = getBlockBounds(gx, gz);
        const type = this._getBlockType(gx, gz);
        const blockSeed = gx * 31 + gz * 17 + 7;

        this.minimapData.blocks.push({
          minX: b.minX,
          minZ: b.minZ,
          w: b.width,
          d: b.depth,
          type
        });

        if (type === 'puerto' || type === 'puerto_dock') {
          this._concreteSlabTransforms.push({ x: b.cx, y: 0.14, z: b.cz, sx: b.width, sy: 0.28, sz: b.depth });
        } else {
          this._sidewalkTransforms.push({ x: b.cx, y: 0.14, z: b.cz, sx: b.width, sy: 0.28, sz: b.depth });
        }

        if (type === 'park') {
          this._buildParkBlock(b, grassMat, blockSeed);
        } else if (type === 'garage') {
          this._buildGarageBlock(b, warehouseMats[0], roofMat);
        } else if (type === 'callejon') {
          this._buildCallejonBlock(b, barrioMats, roofMat);
        } else if (type === 'puerto_dock') {
          this._buildPuertoDockBlock(b, warehouseMats[1], containerMats, roofMat);
        } else if (type === 'puerto') {
          this._buildPuertoBlock(b, warehouseMats, containerMats, roofMat, blockSeed);
        } else if (type === 'centro') {
          neonIdx = this._buildCentroBlock(b, officeMats, roofMat, neonConfigs, neonIdx, blockSeed);
        } else {
          neonIdx = this._buildBarrioBlock(b, barrioMats, kioscoMats, roofMat, neonConfigs, neonIdx, blockSeed);
        }
      }
    }
  }

  _addBuildingMesh(cx, cz, w, h, d, sideMat, roofMat, addCornice = true, addBalconies = false, tag = 'building') {
    const mats = [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
    mesh.position.set(cx, h * 0.5 + 0.28, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    if (addCornice) {
      this._corniceTransforms.push({ x: cx, y: h + 0.4, z: cz, sx: w + 0.55, sy: 0.65, sz: d + 0.55 });
    }

    if (addBalconies && h >= 9) {
      for (let by = 4.6; by < h - 1.5; by += 3.2) {
        this._balconyTransforms.push({ x: cx, y: by, z: cz + d * 0.5 + 0.35, sx: w * 0.72, sy: 0.24, sz: 0.75 });
        this._balconyTransforms.push({ x: cx, y: by, z: cz - d * 0.5 - 0.35, sx: w * 0.72, sy: 0.24, sz: 0.75 });
      }
    }

    this.collisions.addBox(cx - w * 0.5, cz - d * 0.5, cx + w * 0.5, cz + d * 0.5, h + 0.3, tag);
    this.minimapData.buildings.push({ x: cx - w * 0.5, z: cz - d * 0.5, w, d });
    return mesh;
  }

  _flushInstancedDetails() {
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const dummy = new THREE.Object3D();

    const buildInst = (list, geo, mat, receiveShadow = false) => {
      if (!list.length) return;
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      inst.receiveShadow = receiveShadow;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        dummy.position.set(t.x, t.y, t.z);
        dummy.scale.set(t.sx, t.sy, t.sz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      this.scene.add(inst);
    };

    const swPBR = this.tex.getSidewalkPBR();
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: swPBR.map,
      normalMap: swPBR.normalMap,
      roughness: 0.88,
      metalness: 0.04,
      normalScale: new THREE.Vector2(0.55, 0.55)
    });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.88 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.84 });
    const balconyMat = new THREE.MeshStandardMaterial({ color: 0x454a52, roughness: 0.86 });

    buildInst(this._sidewalkTransforms, unitBox, sidewalkMat, true);
    buildInst(this._concreteSlabTransforms, unitBox, concreteMat, true);
    buildInst(this._corniceTransforms, unitBox, trimMat, false);
    buildInst(this._balconyTransforms, unitBox, balconyMat, false);
    buildInst(this._tankTransforms, new THREE.CylinderGeometry(1, 1, 1, 10), trimMat, false);
  }

  _addNeonSign(x, y, z, rotY, cfg, width = 7.2, height = 1.8) {
    const tex = this.tex.getSignTexture(cfg.text, cfg.bg, cfg.fg, cfg.bd);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: new THREE.Color(1.32, 1.32, 1.32)
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.scene.add(mesh);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tex.getGlowSpriteTexture(),
        color: cfg.glowHex || 0xffc44d,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    halo.position.set(x, y, z);
    halo.scale.set(width * 1.35, height * 2.2, 1);
    this.scene.add(halo);
  }

  _buildCentroBlock(b, officeMats, roofMat, neonConfigs, neonIdx, seed) {
    const subOffsets = [
      [-11.5, -11.5],
      [11.5, -11.5],
      [-11.5, 11.5],
      [11.5, 11.5]
    ];

    for (let i = 0; i < subOffsets.length; i++) {
      const r = this._seededRand(seed + i * 13);
      const w = 18 + r * 3.5;
      const d = 18 + this._seededRand(seed + i * 29) * 3.5;
      const nearObelisco = Math.abs(b.cx) < 120 && Math.abs(b.cz) < 120;
      const h = (nearObelisco ? 24 : 16) + this._seededRand(seed + i * 47) * (nearObelisco ? 26 : 18);

      const cx = b.cx + subOffsets[i][0];
      const cz = b.cz + subOffsets[i][1];
      const mat = officeMats[(seed + i) % officeMats.length];

      this._addBuildingMesh(cx, cz, w, h, d, mat, roofMat, true, false, 'centro');

      if (r > 0.42) {
        this._tankTransforms.push({ x: cx + 2.4, y: h + 2.0, z: cz - 2.2, sx: 1.6, sy: 3.2, sz: 1.6 });
      }

      if (r > 0.56) {
        const cfg = neonConfigs[neonIdx % neonConfigs.length];
        neonIdx++;
        const faceSouth = subOffsets[i][1] > 0;
        const signZ = faceSouth ? cz + d * 0.5 + 0.16 : cz - d * 0.5 - 0.16;
        const rotY = faceSouth ? 0 : Math.PI;
        this._addNeonSign(cx, 5.4, signZ, rotY, cfg, 7.8, 1.9);
      }
    }
    return neonIdx;
  }

  _buildBarrioBlock(b, barrioMats, kioscoMats, roofMat, neonConfigs, neonIdx, seed) {
    const lots = [
      { ox: -12, oz: -13, w: 20, d: 18 },
      { ox: 12, oz: -13, w: 20, d: 18 },
      { ox: -12, oz: 13, w: 20, d: 18 },
      { ox: 12, oz: 13, w: 20, d: 18 }
    ];
    const awningRedMat = new THREE.MeshStandardMaterial({ color: 0xa62626, roughness: 0.78 });
    const awningBlueMat = new THREE.MeshStandardMaterial({ color: 0x1e538c, roughness: 0.78 });

    for (let i = 0; i < lots.length; i++) {
      const lot = lots[i];
      const r = this._seededRand(seed + i * 19);
      const isKiosco = i === 0 && r > 0.35;
      const h = isKiosco ? 7.8 + r * 3.5 : 8.5 + r * 9;
      const mat = isKiosco
        ? kioscoMats[(seed + i) % kioscoMats.length]
        : barrioMats[(seed + i) % barrioMats.length];

      const cx = b.cx + lot.ox;
      const cz = b.cz + lot.oz;
      this._addBuildingMesh(cx, cz, lot.w, h, lot.d, mat, roofMat, true, !isKiosco, 'barrio');

      if (isKiosco) {
        this._addNeonSign(cx, 4.3, cz - lot.d * 0.5 - 0.16, Math.PI, neonConfigs[0], 6.4, 1.5);
        const awning = new THREE.Mesh(
          new THREE.BoxGeometry(8.5, 0.18, 2.2),
          (seed + i) % 2 === 0 ? awningRedMat : awningBlueMat
        );
        awning.position.set(cx + 3.5, 3.05, cz - lot.d * 0.5 - 1.0);
        awning.rotation.x = -0.28;
        this.scene.add(awning);
      } else if (i === 3 && r > 0.62) {
        const cfg = neonConfigs[(neonIdx % (neonConfigs.length - 1)) + 1];
        neonIdx++;
        this._addNeonSign(cx, 4.3, cz + lot.d * 0.5 + 0.16, 0, cfg, 6.4, 1.5);
      }
    }
    return neonIdx;
  }

  _buildParkBlock(b, grassMat, seed) {
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(b.width - 8, b.depth - 8), grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(b.cx, 0.3, b.cz);
    grass.receiveShadow = true;
    this.scene.add(grass);

    const pathMat = new THREE.MeshStandardMaterial({ color: 0x5c6068, roughness: 0.88 });
    const path1 = new THREE.Mesh(new THREE.PlaneGeometry(5, b.depth - 6), pathMat);
    path1.rotation.x = -Math.PI / 2;
    path1.position.set(b.cx, 0.32, b.cz);
    path1.receiveShadow = true;
    this.scene.add(path1);

    const path2 = new THREE.Mesh(new THREE.PlaneGeometry(b.width - 6, 5), pathMat);
    path2.rotation.x = -Math.PI / 2;
    path2.position.set(b.cx, 0.32, b.cz);
    path2.receiveShadow = true;
    this.scene.add(path2);

    const fountain = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.8, 0.9, 14),
      new THREE.MeshStandardMaterial({ color: 0x676d75, roughness: 0.78 })
    );
    fountain.position.set(b.cx, 0.72, b.cz);
    fountain.castShadow = true;
    this.scene.add(fountain);

    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 2.8, 0.12, 14),
      new THREE.MeshStandardMaterial({ color: 0x225577, emissive: 0x0f2f4a, roughness: 0.2 })
    );
    basin.position.set(b.cx, 1.15, b.cz);
    this.scene.add(basin);
    this.collisions.addBox(b.cx - 3.4, b.cz - 3.4, b.cx + 3.4, b.cz + 3.4, 2, 'fountain');

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 });
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x1c3d27, roughness: 0.88 });
    const jacarandaMat = new THREE.MeshStandardMaterial({ color: 0x4b386b, roughness: 0.88 });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x523c29, roughness: 0.82 });

    const treeSpots = [
      [-15, -15], [15, -15], [-15, 15], [15, 15],
      [-16, -6], [16, 6], [-6, 16], [6, -16]
    ];
    for (let i = 0; i < treeSpots.length; i++) {
      const tx = b.cx + treeSpots[i][0];
      const tz = b.cz + treeSpots[i][1];
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 3.8, 7), trunkMat);
      trunk.position.set(tx, 2.1, tz);
      this.scene.add(trunk);

      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.9 + (i % 2) * 0.6, 1),
        (seed + i) % 3 === 0 ? jacarandaMat : crownMat
      );
      crown.position.set(tx, 5.2, tz);
      crown.castShadow = true;
      this.scene.add(crown);
      this.collisions.addBox(tx - 0.6, tz - 0.6, tx + 0.6, tz + 0.6, 6, 'tree');
    }

    const benchSpots = [
      [b.cx - 4.2, b.cz - 10, Math.PI / 2],
      [b.cx + 4.2, b.cz + 10, -Math.PI / 2],
      [b.cx - 10, b.cz + 4.2, 0],
      [b.cx + 10, b.cz - 4.2, Math.PI]
    ];
    for (const [bx, bz, rot] of benchSpots) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.9), benchMat);
      bench.position.set(bx, 0.58, bz);
      bench.rotation.y = rot;
      this.scene.add(bench);
    }
  }

  _buildGarageBlock(b, warehouseMat, roofMat) {
    this._addBuildingMesh(b.cx, b.cz - 14, 42, 9.5, 18, warehouseMat, roofMat, true, false, 'garage');
    this._addBuildingMesh(b.cx - 22, b.cz + 8, 4, 4.5, 24, warehouseMat, roofMat, true, false, 'wall');
    this._addBuildingMesh(b.cx + 22, b.cz + 8, 4, 4.5, 24, warehouseMat, roofMat, true, false, 'wall');

    this._addNeonSign(
      b.cx,
      6.4,
      b.cz - 4.82,
      0,
      { text: 'TALLER EL RUSO', bg: '#161008', fg: '#ffd04d', bd: '#ffd04d', glowHex: 0xffc842 },
      11.8,
      2.4
    );

    // Chapa y Pintura / Tuning illuminated service bay ring on the garage floor
    const bayRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.8, 28),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.35, 1.25, 1.75),
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide
      })
    );
    bayRing.rotation.x = -Math.PI / 2;
    bayRing.position.set(GARAGE_SERVICES.ZONE_X, 0.31, GARAGE_SERVICES.ZONE_Z);
    this.scene.add(bayRing);

    const yardLight = new THREE.PointLight(0xffcb78, 3.0, 44, 1.5);
    yardLight.position.set(b.cx, 7.8, b.cz + 8);
    this.scene.add(yardLight);
  }

  _buildCallejonBlock(b, barrioMats, roofMat) {
    this._addBuildingMesh(b.cx - 17, b.cz, 14, 11, 44, barrioMats[0], roofMat, true, false, 'callejon_wall');
    this._addBuildingMesh(b.cx + 17, b.cz, 14, 10, 44, barrioMats[2], roofMat, true, false, 'callejon_wall');
    this._addBuildingMesh(b.cx, b.cz + 17, 22, 9.5, 12, barrioMats[3], roofMat, true, false, 'callejon_wall');

    const crateMat = new THREE.MeshStandardMaterial({ color: 0x523f2c, roughness: 0.9 });
    const dumpMat = new THREE.MeshStandardMaterial({ color: 0x263b2d, roughness: 0.8 });

    const c1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 2.4), crateMat);
    c1.position.set(b.cx - 6.5, 1.08, b.cz - 4);
    this.scene.add(c1);
    this.collisions.addBox(b.cx - 7.7, b.cz - 5.2, b.cx - 5.3, b.cz - 2.8, 2, 'crate');

    const d1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, 1.8), dumpMat);
    d1.position.set(b.cx + 6.8, 1.03, b.cz + 2);
    this.scene.add(d1);
    this.collisions.addBox(b.cx + 5.2, b.cz + 1.1, b.cx + 8.4, b.cz + 2.9, 2, 'dumpster');

    this._addNeonSign(
      b.cx,
      5.5,
      b.cz + 10.75,
      Math.PI,
      { text: 'BAR LA BOCA', bg: '#1e0608', fg: '#ff3b4e', bd: '#ff3b4e', glowHex: 0xff3b4e },
      7.8,
      1.9
    );

    const alleyLight = new THREE.PointLight(0xff4a3d, 2.8, 36, 1.55);
    alleyLight.position.set(b.cx, 6.2, b.cz + 2);
    this.scene.add(alleyLight);
  }

  _buildPuertoDockBlock(b, warehouseMat, containerMats, roofMat) {
    this._addContainerStack(b.cx - 10, b.cz - 18, containerMats[0], 2);
    this._addContainerStack(b.cx + 8, b.cz - 18, containerMats[1], 1);
    this._addContainerStack(b.cx - 10, b.cz + 18, containerMats[2], 2);
    this._addContainerStack(b.cx + 8, b.cz + 18, containerMats[3], 1);

    this._buildPortCrane(b.cx + 16, b.cz - 6);

    this._addNeonSign(
      b.cx - 10,
      6.4,
      b.cz - 15.75,
      0,
      { text: 'DÁRSENA SUR', bg: '#0a1422', fg: '#4bc6ff', bd: '#4bc6ff', glowHex: 0x4bc6ff },
      8.8,
      2.0
    );

    const dockLight = new THREE.PointLight(0x88c8ff, 3.0, 48, 1.5);
    dockLight.position.set(b.cx, 9.5, b.cz);
    this.scene.add(dockLight);
  }

  _buildPuertoBlock(b, warehouseMats, containerMats, roofMat, seed) {
    const r = this._seededRand(seed);
    if (r > 0.45) {
      this._addBuildingMesh(b.cx - 10, b.cz, 22, 10.5, 38, warehouseMats[seed % warehouseMats.length], roofMat, true, false, 'puerto');
      this._addContainerStack(b.cx + 12, b.cz - 10, containerMats[seed % containerMats.length], 2);
      this._addContainerStack(b.cx + 12, b.cz + 10, containerMats[(seed + 1) % containerMats.length], 1);
    } else {
      this._addContainerStack(b.cx - 11, b.cz - 12, containerMats[0], 2);
      this._addContainerStack(b.cx - 11, b.cz + 10, containerMats[1], 2);
      this._addContainerStack(b.cx + 11, b.cz - 12, containerMats[2], 1);
      this._addContainerStack(b.cx + 11, b.cz + 10, containerMats[3], 2);
      if (b.gz % 2 === 0) {
        this._buildPortCrane(b.cx + 15, b.cz);
      }
    }
  }

  _addContainerStack(cx, cz, mat, heightCount = 1) {
    const w = 12;
    const h = 3.0;
    const d = 4.0;
    for (let i = 0; i < heightCount; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(cx, 0.28 + h * 0.5 + i * h, cz);
      m.receiveShadow = true;
      this.scene.add(m);
    }
    this.collisions.addBox(cx - w * 0.5, cz - d * 0.5, cx + w * 0.5, cz + d * 0.5, heightCount * h + 0.3, 'container');
    this.minimapData.buildings.push({ x: cx - w * 0.5, z: cz - d * 0.5, w, d });
  }

  _buildPortCrane(x, z) {
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xc88f1d, roughness: 0.58, metalness: 0.32 });
    const g = new THREE.Group();
    g.position.set(x, 0.28, z);

    const legGeo = new THREE.BoxGeometry(1.1, 18, 1.1);
    for (const [lx, lz] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) {
      const leg = new THREE.Mesh(legGeo, craneMat);
      leg.position.set(lx, 9, lz);
      g.add(leg);
    }
    const boom = new THREE.Mesh(new THREE.BoxGeometry(24, 1.5, 2.2), craneMat);
    boom.position.set(6, 18.2, 0);
    g.add(boom);

    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.6, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xdca936, roughness: 0.5 })
    );
    cab.position.set(2, 15.8, 0);
    g.add(cab);

    this.scene.add(g);
    this.collisions.addBox(x - 3.2, z - 3.2, x + 3.2, z + 3.2, 20, 'crane');
  }

  _buildStreetLightsAndTrafficSignals() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262c35, metalness: 0.55, roughness: 0.5 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.45, 0.82) });
    const glowTex = this.tex.getGlowSpriteTexture();
    const lampHaloMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffc66e,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const signalBoxGeo = new THREE.BoxGeometry(0.45, 1.35, 0.45);
    const signalLensGeo = new THREE.SphereGeometry(0.16, 6, 6);
    const signalBoxMat = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.6 });

    const lampSpots = [];
    for (let i = 1; i < ROAD_X.length - 1; i++) {
      for (let j = 1; j < ROAD_Z.length - 1; j++) {
        if (i !== 4 && j !== 4 && (i + j) % 2 !== 0) continue;
        const rx = ROAD_X[i];
        const rz = ROAD_Z[j];
        const offX = getRoadHalfWidth(i) + 1.2;
        const offZ = getRoadHalfWidth(j) + 1.2;
        const corners = i === 4 || j === 4 ? [[offX, offZ], [-offX, -offZ]] : [[offX, offZ]];
        for (let cIdx = 0; cIdx < corners.length; cIdx++) {
          const [cx, cz] = corners[cIdx];
          lampSpots.push({
            px: rx + cx,
            pz: rz + cz,
            armDir: cx > 0 ? -1 : 1,
            hasSignal: (i === 4 || j === 4) && cIdx === 0 && !(i === 4 && j === 4),
            isNS: i === 4,
            cz
          });
        }
      }
    }

    const n = lampSpots.length;
    const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.18, 7.8, 6), poleMat, n);
    const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.14, 0.14), poleMat, n);
    const bulbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.78, 0.24, 0.38), bulbMat, n);

    // Warm sodium-vapor ground light pools under every streetlamp (1 single InstancedMesh draw call!)
    const poolGeo = new THREE.PlaneGeometry(13.5, 13.5);
    poolGeo.rotateX(-Math.PI / 2);
    const poolMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xffba63,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const poolInst = new THREE.InstancedMesh(poolGeo, poolMat, n);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const s = lampSpots[i];
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(s.px, 3.9, s.pz);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.px + s.armDir * 1.15, 7.7, s.pz);
      dummy.updateMatrix();
      armInst.setMatrixAt(i, dummy.matrix);

      const bx = s.px + s.armDir * 2.1;
      dummy.position.set(bx, 7.55, s.pz);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, 0.06, s.pz);
      dummy.updateMatrix();
      poolInst.setMatrixAt(i, dummy.matrix);

      const halo = new THREE.Sprite(lampHaloMat);
      halo.position.set(bx, 7.3, s.pz);
      halo.scale.set(5.4, 5.4, 1);
      this.scene.add(halo);

      if (s.hasSignal) {
        const box = new THREE.Mesh(signalBoxGeo, signalBoxMat);
        box.position.set(s.px + s.armDir * 0.4, 5.1, s.pz);
        this.scene.add(box);

        const lensMat = new THREE.MeshBasicMaterial({
          color: s.isNS ? new THREE.Color(0.25, 2.0, 0.8) : new THREE.Color(2.2, 0.25, 0.25)
        });
        const lens = new THREE.Mesh(signalLensGeo, lensMat);
        lens.position.set(s.px + s.armDir * 0.4, 5.1, s.pz + (s.cz > 0 ? -0.25 : 0.25));
        this.scene.add(lens);
        this.trafficLightBulbs.push({ mat: lensMat, isNS: s.isNS });
      }
    }

    this.scene.add(poleInst, armInst, bulbInst, poolInst);
  }

  /**
   * 100% Instanced Buenos Aires street furniture:
   * - Green Porteño Newsstands (Puestos de Diarios)
   * - SUBTE Línea B entrances along Av. Corrientes & Av. 9 de Julio
   * - Bus stops (Paradas de Colectivo Línea 60)
   * - Sidewalk Trees & Urban Trash Bins
   */
  _buildPortenoUrbanProps() {
    const newsstandSpots = [];
    const binSpots = [];
    const treeSpots = [];
    const busStopSpots = [];

    for (let gx = 1; gx < 7; gx++) {
      for (let gz = 1; gz < 7; gz++) {
        const type = this._getBlockType(gx, gz);
        if (type === 'park' || type === 'garage' || type === 'callejon') continue;
        const b = getBlockBounds(gx, gz);

        // Trash bins on sidewalk corners
        binSpots.push({ x: b.minX + 1.6, z: b.minZ + 1.6 });
        if ((gx + gz) % 2 === 0) {
          binSpots.push({ x: b.maxX - 1.6, z: b.maxZ - 1.6 });
        }

        // Iconic green Porteño newsstand on every 3rd block corner
        if ((gx * 3 + gz) % 3 === 0) {
          newsstandSpots.push({ x: b.minX + 2.2, z: b.maxZ - 3.6 });
        }

        // Sidewalk trees along central avenues & residential corridors
        if (gx === 3 || gx === 4 || gz === 3 || gz === 4) {
          treeSpots.push({ x: b.minX + 2.0, z: b.cz - 10 });
          treeSpots.push({ x: b.maxX - 2.0, z: b.cz + 10 });
        }

        // Bus stops along Av. 9 de Julio (gx=3,4) and Av. Corrientes (gz=3,4)
        if (gx === 4 && (gz === 1 || gz === 3 || gz === 5)) {
          busStopSpots.push({ x: b.minX + 1.4, z: b.cz, rotY: -Math.PI / 2 });
        }
        if (gz === 4 && (gx === 2 || gx === 5)) {
          busStopSpots.push({ x: b.cx, z: b.minZ + 1.4, rotY: Math.PI });
        }
      }
    }

    const dummy = new THREE.Object3D();

    // 1. Puestos de Diarios (Iconic Buenos Aires dark-green steel newsstands!)
    if (newsstandSpots.length) {
      const greenMat = new THREE.MeshStandardMaterial({ color: 0x164a32, roughness: 0.65, metalness: 0.25 });
      const rackMat = new THREE.MeshStandardMaterial({ color: 0xd6c79c, roughness: 0.85 });
      const bodyInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 2.3, 1.5), greenMat, newsstandSpots.length);
      const roofInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.9, 0.24, 2.0), greenMat, newsstandSpots.length);
      const paperInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.9, 0.22), rackMat, newsstandSpots.length);

      for (let i = 0; i < newsstandSpots.length; i++) {
        const s = newsstandSpots[i];
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(s.x, 1.43, s.z);
        dummy.updateMatrix();
        bodyInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(s.x, 2.65, s.z);
        dummy.updateMatrix();
        roofInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(s.x, 1.25, s.z + 0.82);
        dummy.updateMatrix();
        paperInst.setMatrixAt(i, dummy.matrix);
      }
      this.scene.add(bodyInst, roofInst, paperInst);
    }

    // 2. Urban Trash Bins (Tachos)
    if (binSpots.length) {
      const binInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.32, 0.28, 0.92, 8),
        new THREE.MeshStandardMaterial({ color: 0x2d3845, roughness: 0.7, metalness: 0.35 }),
        binSpots.length
      );
      for (let i = 0; i < binSpots.length; i++) {
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(binSpots[i].x, 0.74, binSpots[i].z);
        dummy.updateMatrix();
        binInst.setMatrixAt(i, dummy.matrix);
      }
      this.scene.add(binInst);
    }

    // 3. Sidewalk Trees (Instanced Trunks + Crowns -> 2 draw calls!)
    if (treeSpots.length) {
      const trunkInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.22, 0.3, 3.2, 6),
        new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 }),
        treeSpots.length
      );
      const crownInst = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(2.05, 0),
        new THREE.MeshStandardMaterial({ color: 0x1e3f28, roughness: 0.9 }),
        treeSpots.length
      );
      for (let i = 0; i < treeSpots.length; i++) {
        dummy.rotation.set(0, i * 0.9, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(treeSpots[i].x, 1.88, treeSpots[i].z);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(treeSpots[i].x, 4.3, treeSpots[i].z);
        dummy.updateMatrix();
        crownInst.setMatrixAt(i, dummy.matrix);
      }
      this.scene.add(trunkInst, crownInst);
    }

    // 4. Bus Stop Shelters (Paradas de Colectivo Línea 60)
    const shelterMat = new THREE.MeshStandardMaterial({ color: 0x2a3545, metalness: 0.5, roughness: 0.45 });
    const busSignTex = this.tex.getSignTexture('PARADA 60', '#0b1c36', '#4dd2ff', '#4dd2ff');
    const busSignMat = new THREE.MeshBasicMaterial({ map: busSignTex });
    for (const s of busStopSpots) {
      const g = new THREE.Group();
      g.position.set(s.x, 0.28, s.z);
      g.rotation.y = s.rotY;

      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.5), shelterMat);
      roof.position.set(0, 2.65, 0);
      const back = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 0.12), shelterMat);
      back.position.set(0, 1.3, -0.65);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.48), busSignMat);
      sign.position.set(0, 2.85, 0.78);
      g.add(roof, back, sign);
      this.scene.add(g);
    }

    // 5. Iconic SUBTE Línea B Entrances along Av. Corrientes near Obelisco!
    const subteSpots = [
      { x: -24, z: 20, rotY: Math.PI },
      { x: 24, z: -20, rotY: 0 },
      { x: -92, z: 20, rotY: Math.PI },
      { x: 92, z: -20, rotY: 0 }
    ];
    const railMat = new THREE.MeshStandardMaterial({ color: 0x20252c, metalness: 0.7, roughness: 0.4 });
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x05070b });
    const subteTex = this.tex.getSignTexture('SUBTE  B', '#2b090c', '#ff4757', '#ffdd59');
    const subteSignMat = new THREE.MeshBasicMaterial({ map: subteTex, color: new THREE.Color(1.3, 1.3, 1.3) });

    for (const st of subteSpots) {
      const g = new THREE.Group();
      g.position.set(st.x, 0.28, st.z);
      g.rotation.y = st.rotY;

      // Dark stairwell opening + iron surround railings
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.4), holeMat);
      hole.rotation.x = -Math.PI / 2;
      hole.position.y = 0.04;
      g.add(hole);

      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 4.5), railMat);
      railL.position.set(-1.35, 0.55, 0);
      const railR = railL.clone();
      railR.position.x = 1.35;
      const railBack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 0.12), railMat);
      railBack.position.set(0, 0.55, -2.25);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), railMat);
      post.position.set(1.35, 1.6, 2.15);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.62, 0.16), subteSignMat);
      sign.position.set(0.55, 3.05, 2.15);

      g.add(railL, railR, railBack, post, sign);
      this.scene.add(g);
    }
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
    this.scene.add(this.rainLines);
  }

  update(dt, focusX, focusZ, weatherRainStrength = 0.8) {
    if (this.waterPBR) {
      this.waterPBR.map.offset.y += dt * 0.035;
      this.waterPBR.normalMap.offset.y += dt * 0.055;
    }

    // Cycle central avenue traffic signals every 8 seconds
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

    // Scale rain visibility by weather & graphic quality preset
    const effectiveRain = weatherRainStrength * this.qualityRainRatio;
    if (this.rainLines && this.rainPositions) {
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
