import * as THREE from 'three';

/**
 * 4 Real Subte Línea B Stations running East-West underneath Av. Corrientes:
 * Every station shares its exact X world coordinate with the city above so the
 * minimap tracks the player and moving train seamlessly across Buenos Aires!
 */
export const SUBWAY_STATIONS = [
  { id: 'medrano', name: 'EST. MEDRANO · BOEDO', x: -184, surfaceX: -184, surfaceZ: 20, exitYaw: 0 },
  { id: 'callao', name: 'EST. CALLAO · PLAZA', x: -92, surfaceX: -92, surfaceZ: 20, exitYaw: 0 },
  { id: 'pellegrini', name: 'EST. C. PELLEGRINI · OBELISCO', x: -24, surfaceX: -24, surfaceZ: 20, exitYaw: 0 },
  { id: 'alem', name: 'EST. L. N. ALEM · PUERTO', x: 144, surfaceX: 144, surfaceZ: 20, exitYaw: 0 }
];

const TRACK_MIN_X = -238;
const TRACK_MAX_X = 204;
const PLATFORM_HALF_L = 22;
export const SUBWAY_OZ = 900; // Isolated Z-plane so surface traffic/NPCs can never clip into the underground tunnel!

const _stationSignTexCache = new Map();

function makeStationSignTex(title) {
  if (_stationSignTexCache.has(title)) return _stationSignTexCache.get(title);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b01c24'; // Iconic Subte Línea B red
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = '#14171d';
  ctx.fillRect(8, 8, 496, 96);
  ctx.fillStyle = '#c9232c';
  ctx.fillRect(14, 14, 72, 84);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('B', 50, 58);
  ctx.textAlign = 'left';
  ctx.font = '700 30px Arial, sans-serif';
  ctx.fillStyle = '#f2f4f8';
  ctx.fillText(title, 102, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _stationSignTexCache.set(title, tex);
  return tex;
}

function makeTileTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cfd3d8';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(40,48,58,0.28)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x < 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  // Iconic Subte B crimson stripe across station ceramic tiles
  ctx.fillStyle = '#a81c24';
  ctx.fillRect(0, 108, 256, 30);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Full Underground Subte Línea B System (BAIRES: SIN LEY v3.3):
 * - Continuous 440m illuminated underground tunnel with rails, sleepers, 4 tiled Porteño stations,
 *   descending/ascending staircases, benches, turnstiles, pillars & waiting commuters.
 * - Articulated 3-car Buenos Aires Subte train running continuously between all 4 stations,
 *   smoothly braking, opening/closing sliding doors, sounding chimes, and carrying the player across the city!
 * - Strict geometric bounds & collision clamping for zero camera clipping and zero out-of-bounds bugs.
 */
export class SubwaySystem {
  constructor(scene, city, audio, hud) {
    this.scene = scene;
    this.city = city;
    this.audio = audio;
    this.hud = hud;

    this.isUnderground = false;
    this.activeStation = null;
    this.ridingTrain = false;
    this.transitionCooldown = 0;

    // Live Train Simulation (runs ALWAYS — even when player is on the surface!)
    this.trainX = SUBWAY_STATIONS[0].x;
    this.trainSpeed = 0;
    this.trainDir = 1; // +1 East (toward Alem), -1 West (toward Medrano)
    this.targetStationIdx = 1;
    this.trainState = 'stopped'; // 'stopped' | 'closing' | 'moving'
    this.dwellTimer = 5.0;
    this.doorOpen = 1.0; // 0..1 sliding doors
    this.trainDoorMeshes = [];
    this.trainGroup = null;
    this.trainHeadlightDesc = null;
    this.eastEndLights = [];
    this.westEndLights = [];
    this._headLightMat = null;
    this._tailLightMat = null;
    this._lastTrainDir = 0;
    this.lightSources = [];
    this._emptyLights = [];
    this.animTime = 0;
    this.commuters = [];

    this.undergroundRoot = new THREE.Group();
    this.undergroundRoot.position.set(0, 0, SUBWAY_OZ);
    this.undergroundRoot.visible = false;
    this.scene.add(this.undergroundRoot);

    this.surfaceRoot = new THREE.Group();
    this.city.exteriorRoot.add(this.surfaceRoot);

    this._buildSurfaceEntrances();
    this._buildUndergroundWorld();
    this._buildTrain();
  }

  /**
   * Returns lightweight underground light descriptors for Engine.js's fixed PointLight pool
   * (zero runtime light add/remove -> zero shader recompilation freezes!).
   */
  getActiveLightSources() {
    return this.isUnderground ? this.lightSources : this._emptyLights;
  }

  _buildSurfaceEntrances() {
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1d232b, metalness: 0.72, roughness: 0.38 });
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x4d545e, roughness: 0.85 });
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x090d14 });
    const beaconMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.35, 2.0, 1.0),
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide
    });
    const ringGeo = new THREE.RingGeometry(1.15, 1.5, 20);
    ringGeo.rotateX(-Math.PI / 2);

    for (const st of SUBWAY_STATIONS) {
      const g = new THREE.Group();
      g.position.set(st.surfaceX, 0.28, st.surfaceZ);

      // Dark descending stairwell opening + visible tiled steps going down!
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 5.2), holeMat);
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(0, 0.03, 0);
      g.add(hole);

      for (let s = 0; s < 6; s++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.55), stepMat);
        step.position.set(0, -0.08 - s * 0.14, 1.8 - s * 0.6);
        g.add(step);
      }

      // Wrought-iron guard railings on left, right, and back (open at front +Z to walk in!)
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 5.3), railMat);
      railL.position.set(-1.55, 0.58, 0);
      const railR = railL.clone();
      railR.position.x = 1.55;
      const railBack = new THREE.Mesh(new THREE.BoxGeometry(3.24, 1.15, 0.14), railMat);
      railBack.position.set(0, 0.58, -2.6);

      // Illuminated iconic red Subte Línea B entrance sign on tall post
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 3.6, 8), railMat);
      post.position.set(1.55, 1.8, 2.5);
      const signMat = new THREE.MeshBasicMaterial({
        map: makeStationSignTex(st.name),
        color: new THREE.Color(1.25, 1.25, 1.25)
      });
      const sign = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.78, 0.18), signMat);
      sign.position.set(0.1, 3.4, 2.5);

      // Subtle glowing entry ring right at the top of the stairs
      const entryRing = new THREE.Mesh(ringGeo, beaconMat);
      entryRing.position.set(0, 0.06, 2.7);

      g.add(railL, railR, railBack, post, sign, entryRing);
      this.surfaceRoot.add(g);

      // Register solid collision boxes for the 3 closed railing sides (leaving front open!)
      this.city.collisions.addBox(st.surfaceX - 1.7, st.surfaceZ - 2.7, st.surfaceX - 1.35, st.surfaceZ + 2.6, 1.4, 'subte_rail');
      this.city.collisions.addBox(st.surfaceX + 1.35, st.surfaceZ - 2.7, st.surfaceX + 1.7, st.surfaceZ + 2.6, 1.4, 'subte_rail');
      this.city.collisions.addBox(st.surfaceX - 1.7, st.surfaceZ - 2.8, st.surfaceX + 1.7, st.surfaceZ - 2.4, 1.4, 'subte_rail');
    }
  }

  _buildUndergroundWorld() {
    const tunnelLen = TRACK_MAX_X - TRACK_MIN_X + 40;
    const midX = (TRACK_MIN_X + TRACK_MAX_X) * 0.5;

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.9 });
    const tunnelWallMat = new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.92 });
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.95 });
    const tileMat = new THREE.MeshStandardMaterial({
      map: makeTileTex(),
      emissive: 0x181c24,
      emissiveIntensity: 0.35,
      roughness: 0.45,
      metalness: 0.08
    });
    const platformMat = new THREE.MeshStandardMaterial({
      color: 0x454b54,
      emissive: 0x101318,
      emissiveIntensity: 0.3,
      roughness: 0.82
    });
    const safetyYellowMat = new THREE.MeshBasicMaterial({ color: 0xf0c22e });
    const railSteelMat = new THREE.MeshStandardMaterial({ color: 0x8f98a6, metalness: 0.85, roughness: 0.25 });
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.94 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1c2838, metalness: 0.65, roughness: 0.4 });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.78 });
    const lightStripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.85, 1.95, 2.15) });

    // 1. Continuous Track Bed & Concrete Tunnel Shell (x: -258..+224)
    const trackFloor = new THREE.Mesh(new THREE.BoxGeometry(tunnelLen, 0.4, 7.6), concreteMat);
    trackFloor.position.set(midX, -0.96, -2.2);
    this.undergroundRoot.add(trackFloor);

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(tunnelLen, 6.2, 0.5), tunnelWallMat);
    northWall.position.set(midX, 2.2, -5.8);
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(tunnelLen, 0.4, 16.4), ceilingMat);
    ceiling.position.set(midX, 5.2, 2.0);
    const westCap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 16.4), tunnelWallMat);
    westCap.position.set(TRACK_MIN_X - 18, 2.2, 2.0);
    const eastCap = westCap.clone();
    eastCap.position.x = TRACK_MAX_X + 18;
    this.undergroundRoot.add(northWall, ceiling, westCap, eastCap);

    // Twin gleaming steel train rails + wooden cross-sleepers along entire tunnel!
    for (const rz of [-3.0, -1.4]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(tunnelLen, 0.14, 0.12), railSteelMat);
      rail.position.set(midX, -0.68, rz);
      this.undergroundRoot.add(rail);
    }
    const sleeperGeo = new THREE.BoxGeometry(0.32, 0.1, 2.6);
    const sleeperCount = Math.floor(tunnelLen / 1.8);
    const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < sleeperCount; i++) {
      dummy.position.set(TRACK_MIN_X - 16 + i * 1.8, -0.74, -2.2);
      dummy.updateMatrix();
      sleeperInst.setMatrixAt(i, dummy.matrix);
    }
    this.undergroundRoot.add(sleeperInst);

    // Tunnel fluorescent overhead lights every 20m along the tracks
    const stripGeo = new THREE.BoxGeometry(3.2, 0.1, 0.32);
    for (let lx = TRACK_MIN_X; lx <= TRACK_MAX_X; lx += 20) {
      const strip = new THREE.Mesh(stripGeo, lightStripMat);
      strip.position.set(lx, 4.92, -2.2);
      this.undergroundRoot.add(strip);
    }

    // South tunnel wall sections between stations (and tiled station walls AT each station!)
    const fullSouthWall = new THREE.Mesh(new THREE.BoxGeometry(tunnelLen, 6.2, 0.5), tileMat);
    fullSouthWall.position.set(midX, 2.2, 9.2);
    this.undergroundRoot.add(fullSouthWall);

    // 2. Build the 4 Detailed Buenos Aires Stations!
    const pillarGeo = new THREE.BoxGeometry(0.45, 5.0, 0.45);
    const benchGeo = new THREE.BoxGeometry(2.6, 0.52, 0.65);
    const commTorsoGeo = new THREE.CylinderGeometry(0.2, 0.17, 0.62, 10);
    const commHeadGeo = new THREE.SphereGeometry(0.14, 10, 8);
    const commLegGeo = new THREE.CapsuleGeometry(0.075, 0.55, 5, 8);
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd1a380, roughness: 0.75 });
    const coatPalette = [0x2b3e54, 0x523a32, 0x2d4a3a, 0x454a54];
    const stairMat = new THREE.MeshStandardMaterial({ color: 0x626a75, roughness: 0.8 });
    const exitGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.85, 2.2) });

    for (let sIdx = 0; sIdx < SUBWAY_STATIONS.length; sIdx++) {
      const st = SUBWAY_STATIONS[sIdx];
      const sg = new THREE.Group();
      sg.position.set(st.x, 0, 0);

      // Raised passenger platform (z: 1.25 .. 9.0, y: 0.28)
      const plat = new THREE.Mesh(new THREE.BoxGeometry(PLATFORM_HALF_L * 2, 1.04, 7.8), platformMat);
      plat.position.set(0, -0.24, 5.15);
      plat.receiveShadow = true;
      sg.add(plat);

      // Yellow safety tactile edge strip
      const safety = new THREE.Mesh(new THREE.BoxGeometry(PLATFORM_HALF_L * 2, 0.04, 0.42), safetyYellowMat);
      safety.position.set(0, 0.29, 1.52);
      sg.add(safety);

      // End safety railings blocking walking into dark tunnel beyond platform ends
      const endBarL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 7.6), pillarMat);
      endBarL.position.set(-PLATFORM_HALF_L + 0.1, 0.9, 5.15);
      const endBarR = endBarL.clone();
      endBarR.position.x = PLATFORM_HALF_L - 0.1;
      sg.add(endBarL, endBarR);

      // Vintage steel platform columns + overhead station lamps
      for (const px of [-14, -5, 5, 14]) {
        const col = new THREE.Mesh(pillarGeo, pillarMat);
        col.position.set(px, 2.75, 4.4);
        sg.add(col);
      }

      // Station overhead fluorescent fixtures & pooled point light descriptors
      for (const lx of [-11, 0, 11]) {
        const fix = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 0.45), lightStripMat);
        fix.position.set(lx, 4.92, 4.8);
        sg.add(fix);
      }
      this.lightSources.push(
        { x: st.x - 9, y: 4.4, z: SUBWAY_OZ + 4.8, color: 0xeef4ff, intensity: 3.6, distance: 28 },
        { x: st.x + 9, y: 4.4, z: SUBWAY_OZ + 4.8, color: 0xffe7c2, intensity: 3.6, distance: 28 }
      );

      // Backlit iconic Subte Línea B station nameplates on both south wall & trackside!
      const signMat = new THREE.MeshBasicMaterial({
        map: makeStationSignTex(st.name),
        color: new THREE.Color(1.22, 1.22, 1.22)
      });
      for (const sx of [-9, 9]) {
        const sSouth = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.2), signMat);
        sSouth.position.set(sx, 3.1, 8.92);
        sSouth.rotation.y = Math.PI;
        const sNorth = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.2), signMat);
        sNorth.position.set(sx, 2.5, -5.52);
        sg.add(sSouth, sNorth);
      }

      // Platform wooden benches
      for (const bx of [-10, 10]) {
        const bench = new THREE.Mesh(benchGeo, benchMat);
        bench.position.set(bx, 0.54, 7.7);
        sg.add(bench);
      }

      // Illuminated Ascending Exit Staircase (x = 0, z = 6.2 -> 9.0) leading back up to the street!
      const stairGroup = new THREE.Group();
      stairGroup.position.set(0, 0.28, 6.2);
      for (let stepIdx = 0; stepIdx < 11; stepIdx++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.24, 0.34), stairMat);
        step.position.set(0, stepIdx * 0.24 + 0.12, stepIdx * 0.28);
        stairGroup.add(step);
      }
      const exitSignMat = new THREE.MeshBasicMaterial({
        map: makeStationSignTex('SALIDA A LA CALLE ↑'),
        color: new THREE.Color(1.3, 1.3, 1.3)
      });
      const exitSign = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.72, 0.16), exitSignMat);
      exitSign.position.set(0, 3.4, 0.4);
      const streetLight = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.2), exitGlowMat);
      streetLight.position.set(0, 3.5, 2.82);
      streetLight.rotation.y = Math.PI;
      stairGroup.add(exitSign, streetLight);
      sg.add(stairGroup);

      // 3 Ambient waiting Porteño commuters on each platform
      for (let c = 0; c < 3; c++) {
        const cg = new THREE.Group();
        const cx = -13 + c * 12 + (sIdx % 2) * 2;
        cg.position.set(cx, 0.28, 3.1 + (c % 2) * 1.4);
        cg.rotation.y = Math.PI; // Facing the train tracks!
        const cMat = new THREE.MeshStandardMaterial({
          color: coatPalette[(sIdx + c) % coatPalette.length],
          roughness: 0.72
        });
        const t = new THREE.Mesh(commTorsoGeo, cMat);
        t.position.y = 1.18;
        const h = new THREE.Mesh(commHeadGeo, skinMat);
        h.position.y = 1.66;
        const l1 = new THREE.Mesh(commLegGeo, pillarMat);
        l1.position.set(-0.11, 0.48, 0);
        const l2 = l1.clone();
        l2.position.x = 0.11;
        cg.add(t, h, l1, l2);
        sg.add(cg);
        this.commuters.push({ group: cg, baseY: 0.28, phase: sIdx * 1.5 + c * 2.1 });
      }

      this.undergroundRoot.add(sg);
    }
  }

  _buildTrain() {
    const train = new THREE.Group();
    train.position.set(this.trainX, -0.62, -2.2);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xbac2cc, metalness: 0.45, roughness: 0.35 });
    const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xb81d24, roughness: 0.4 });
    const yellowStripeMat = new THREE.MeshStandardMaterial({ color: 0xf0c22e, roughness: 0.4 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.65 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.7 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xaad2f0,
      transparent: true,
      opacity: 0.36,
      roughness: 0.1,
      depthWrite: false
    });
    const interiorGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.35, 1.15) });
    const headLightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 2.6, 2.0) });
    const tailLightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.25, 0.2) });
    this._headLightMat = headLightMat;
    this._tailLightMat = tailLightMat;

    // 3 articulated classic Buenos Aires Subte Línea B cars (each 12.2m long, 2.9m wide, 3.2m tall)
    const carOffsets = [-13.0, 0, 13.0];
    const carLen = 12.2;
    const carW = 2.86;

    for (let c = 0; c < carOffsets.length; c++) {
      const cg = new THREE.Group();
      cg.position.x = carOffsets[c];

      // Lower skirt + chassis bogies + roof + iconic Subte B red & yellow side livery
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.6, 0.55, carW - 0.3), darkMat);
      chassis.position.y = 0.28;
      const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(carLen, 1.15, carW), bodyMat);
      lowerBody.position.y = 1.12;
      const redBand = new THREE.Mesh(new THREE.BoxGeometry(carLen + 0.04, 0.44, carW + 0.04), redStripeMat);
      redBand.position.y = 1.25;
      const yelBand = new THREE.Mesh(new THREE.BoxGeometry(carLen + 0.05, 0.12, carW + 0.05), yellowStripeMat);
      yelBand.position.y = 1.54;
      const upperRoof = new THREE.Mesh(new THREE.BoxGeometry(carLen, 0.42, carW), roofMat);
      upperRoof.position.y = 3.15;

      // Illuminated cabin interior visible through transparent windows!
      const cabinBack = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.3, 1.2, 0.15), interiorGlowMat);
      cabinBack.position.set(0, 2.32, -carW * 0.44);
      const cabinCeil = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.4, 0.08, carW - 0.4), interiorGlowMat);
      cabinCeil.position.y = 2.88;
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.2, 1.24, carW - 0.02), glassMat);
      sideGlass.position.y = 2.32;

      // Front & rear end bulkheads
      for (const endSign of [-1, 1]) {
        const endWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, carW), bodyMat);
        endWall.position.set(endSign * (carLen * 0.5 - 0.08), 1.9, 0);
        cg.add(endWall);
      }

      // 2 Animated Sliding Doors per car on the Platform (+Z) side!
      for (const doorX of [-3.1, 3.1]) {
        const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.1, 0.08), redStripeMat);
        doorL.position.set(doorX - 0.38, 1.75, carW * 0.5 + 0.02);
        const doorR = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.1, 0.08), redStripeMat);
        doorR.position.set(doorX + 0.38, 1.75, carW * 0.5 + 0.02);
        cg.add(doorL, doorR);
        this.trainDoorMeshes.push({ left: doorL, right: doorR, baseX: doorX });
      }

      // Headlights & Taillights on east (+X) & west (-X) lead cars (swapped dynamically with trainDir!)
      if (c === 2) {
        for (const lz of [-0.75, 0.75]) {
          const hl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), headLightMat);
          hl.position.set(carLen * 0.5 + 0.04, 1.15, lz);
          cg.add(hl);
          this.eastEndLights.push(hl);
        }
      }
      if (c === 0) {
        for (const lz of [-0.75, 0.75]) {
          const tl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), tailLightMat);
          tl.position.set(-carLen * 0.5 - 0.04, 1.15, lz);
          cg.add(tl);
          this.westEndLights.push(tl);
        }
      }

      cg.add(chassis, lowerBody, redBand, yelBand, upperRoof, cabinBack, cabinCeil, sideGlass);
      train.add(cg);
    }

    // Dynamic front headlight descriptor for Engine.js's pooled PointLights
    this.trainHeadlightDesc = {
      x: this.trainX + this.trainDir * 20.5,
      y: 1.18,
      z: SUBWAY_OZ - 2.2,
      color: 0xfff0cc,
      intensity: 6.0,
      distance: 32
    };
    this.lightSources.push(this.trainHeadlightDesc);

    this.trainGroup = train;
    this.undergroundRoot.add(train);
  }

  /**
   * Returns prompt text if player is at a street Subte entrance on the surface.
   */
  getSurfacePrompt(player) {
    if (this.isUnderground || player.inVehicle || player.vehicleAnim) return null;
    for (const st of SUBWAY_STATIONS) {
      const d = Math.hypot(player.x - st.surfaceX, player.z - (st.surfaceZ + 2.4));
      if (d < 3.6) {
        return `[F / E] BAJAR AL SUBTE LÍNEA B (${st.name})`;
      }
    }
    return null;
  }

  /**
   * Checks if player walked into or pressed F/E at a surface Subte entrance -> enters underground platform!
   */
  tryEnterFromSurface(player, forceInteract = false) {
    if (this.isUnderground || player.inVehicle || player.vehicleAnim || this.transitionCooldown > 0) return false;
    for (const st of SUBWAY_STATIONS) {
      const distEntry = Math.hypot(player.x - st.surfaceX, player.z - (st.surfaceZ + 2.2));
      const walkedIntoStairs = Math.abs(player.x - st.surfaceX) < 1.35 && Math.abs(player.z - st.surfaceZ) < 1.8;
      if ((forceInteract && distEntry < 3.8) || walkedIntoStairs) {
        this._enterUndergroundStation(player, st);
        return true;
      }
    }
    return false;
  }

  _enterUndergroundStation(player, station) {
    this.isUnderground = true;
    this.activeStation = station;
    this.ridingTrain = false;
    this.transitionCooldown = 1.0;

    this.city.setExteriorVisible(false);
    this.undergroundRoot.visible = true;

    player.x = station.x;
    player.y = 0.28;
    player.z = SUBWAY_OZ + 5.4;
    player.vx = 0;
    player.vz = 0;
    player.vy = 0;
    player.yaw = Math.PI; // Facing the train tracks!
    player.mesh.visible = true;
    player.mesh.position.set(player.x, player.y, player.z);
    player.mesh.rotation.y = player.yaw;

    if (this.audio) this.audio.playBeep(540, 0.12);
    if (this.hud) this.hud.showSubtitle('SUBTE LÍNEA B:', `Bajaste a ${station.name}. Esperá la formación en el andén.`);
  }

  exitToSurface(player) {
    if (!this.isUnderground) return;
    const st = this.activeStation || this._nearestStation(player.x);
    this.isUnderground = false;
    this.ridingTrain = false;
    this.transitionCooldown = 1.1;

    this.undergroundRoot.visible = false;
    this.city.setExteriorVisible(true);

    player.x = st.surfaceX;
    player.y = 0.28;
    player.z = st.surfaceZ + 3.4;
    player.vx = 0;
    player.vz = 0;
    player.vy = 0;
    player.yaw = st.exitYaw;
    player.mesh.visible = true;
    player.mesh.position.set(player.x, player.y, player.z);
    player.mesh.rotation.y = player.yaw;

    this.city.forceLoadAround(player.x, player.z);
    if (this.audio) this.audio.playBeep(440, 0.1);
  }

  _nearestStation(x) {
    let best = SUBWAY_STATIONS[0];
    let bestD = Infinity;
    for (const st of SUBWAY_STATIONS) {
      const d = Math.abs(st.x - x);
      if (d < bestD) {
        bestD = d;
        best = st;
      }
    }
    return best;
  }

  getUndergroundPrompt(player) {
    if (!this.isUnderground) return null;
    if (this.ridingTrain) {
      if (this.trainState === 'stopped' && this.doorOpen > 0.6) {
        const st = this._nearestStation(this.trainX);
        return `[F / E] BAJAR DEL SUBTE EN ${st.name}`;
      }
      const nextSt = SUBWAY_STATIONS[this.targetStationIdx];
      const dist = Math.round(Math.abs(nextSt.x - this.trainX));
      return `VIAJANDO EN SUBTE B · PRÓXIMA PARADA: ${nextSt.name} (${dist}m)`;
    }

    const st = this.activeStation || this._nearestStation(player.x);
    const localZ = player.z - SUBWAY_OZ;
    // Near ascending exit staircase
    if (Math.abs(player.x - st.x) < 2.6 && localZ > 5.8) {
      return `[F / E] SUBIR A LA CALLE (${st.name})`;
    }
    // Near train when stopped with open doors!
    if (this.trainState === 'stopped' && this.doorOpen > 0.6 && Math.abs(player.x - this.trainX) < 19.5 && localZ < 3.6) {
      return `[F / E] SUBIR AL SUBTE LÍNEA B (HACIA ${SUBWAY_STATIONS[this.targetStationIdx].name})`;
    }

    const trainDist = Math.round(Math.abs(this.trainX - st.x));
    return trainDist < 22 && this.trainState === 'stopped'
      ? `SUBTE EN ANDÉN · ACERCATE A LAS PUERTAS Y TOCÁ [F / E]`
      : `PRÓXIMA FORMACIÓN LÍNEA B A ${trainDist}m · SUBÍ POR LA ESCALERA PARA SALIR`;
  }

  /**
   * Always ticks the Subte train continuously across Buenos Aires, and handles
   * underground platform movement, boarding, riding, and stair exits when underground!
   */
  update(dt, player, input) {
    if (this.transitionCooldown > 0) {
      this.transitionCooldown = Math.max(0, this.transitionCooldown - dt);
    }

    // 1. Update Continuous Subte Train Movement & Door Cycle (ALWAYS running!)
    const targetSt = SUBWAY_STATIONS[this.targetStationIdx];
    if (this.trainState === 'stopped') {
      this.trainSpeed = 0;
      this.doorOpen = Math.min(1, this.doorOpen + dt * 2.2);
      this.dwellTimer -= dt;
      if (this.dwellTimer <= 0) {
        this.trainState = 'closing';
        if (this.isUnderground && this.audio) {
          this.audio.playBeep(720, 0.14);
        }
      }
    } else if (this.trainState === 'closing') {
      this.doorOpen = Math.max(0, this.doorOpen - dt * 1.9);
      if (this.doorOpen <= 0.01) {
        this.doorOpen = 0;
        this.trainState = 'moving';
      }
    } else {
      // Smooth acceleration + braking toward target station!
      const dx = targetSt.x - this.trainX;
      const dist = Math.abs(dx);
      const dir = Math.sign(dx) || this.trainDir;
      this.trainDir = dir;

      const cruiseSpeed = 24.0;
      const brakeDist = 36.0;
      const desiredSpeed = dist < brakeDist ? Math.max(2.2, cruiseSpeed * (dist / brakeDist)) : cruiseSpeed;

      if (this.trainSpeed < desiredSpeed) {
        this.trainSpeed = Math.min(desiredSpeed, this.trainSpeed + 9.0 * dt);
      } else {
        this.trainSpeed = Math.max(desiredSpeed, this.trainSpeed - 12.0 * dt);
      }

      this.trainX += dir * this.trainSpeed * dt;

      if (dist <= 0.65 || Math.sign(targetSt.x - this.trainX) !== dir) {
        this.trainX = targetSt.x;
        this.trainSpeed = 0;
        this.trainState = 'stopped';
        this.dwellTimer = 7.2;
        if (this.isUnderground && this.audio) {
          this.audio.playBeep(520, 0.12);
        }
        // Advance next station index (ping-pong cleanly between Medrano <-> L.N. Alem)
        if (this.targetStationIdx >= SUBWAY_STATIONS.length - 1) {
          this.trainDir = -1;
          this.targetStationIdx = SUBWAY_STATIONS.length - 2;
        } else if (this.targetStationIdx <= 0) {
          this.trainDir = 1;
          this.targetStationIdx = 1;
        } else {
          this.targetStationIdx += this.trainDir;
        }
      }
    }

    // Update 3D train position, sliding doors & headlight direction
    if (this.trainGroup) {
      this.trainGroup.position.x = this.trainX;
      const slide = this.doorOpen * 0.72;
      for (let i = 0; i < this.trainDoorMeshes.length; i++) {
        const d = this.trainDoorMeshes[i];
        d.left.position.x = d.baseX - 0.38 - slide;
        d.right.position.x = d.baseX + 0.38 + slide;
      }
      if (this.trainHeadlightDesc) {
        this.trainHeadlightDesc.x = this.trainX + this.trainDir * 20.5;
      }
      if (this.trainDir !== this._lastTrainDir) {
        this._lastTrainDir = this.trainDir;
        const eastMat = this.trainDir > 0 ? this._headLightMat : this._tailLightMat;
        const westMat = this.trainDir > 0 ? this._tailLightMat : this._headLightMat;
        for (let i = 0; i < this.eastEndLights.length; i++) this.eastEndLights[i].material = eastMat;
        for (let i = 0; i < this.westEndLights.length; i++) this.westEndLights[i].material = westMat;
      }
    }

    if (!this.isUnderground) return;

    // Gentle idle breathing on platform commuters (pauses cleanly with dt!)
    this.animTime += dt;
    const tNow = this.animTime * 2.0;
    for (let i = 0; i < this.commuters.length; i++) {
      const c = this.commuters[i];
      c.group.position.y = c.baseY + Math.sin(tNow + c.phase) * 0.02;
    }

    // 2. Player Inside Subte Train!
    if (this.ridingTrain) {
      player.x = this.trainX;
      player.y = 0.8;
      player.z = SUBWAY_OZ - 1.6;
      player.yaw = this.trainDir > 0 ? Math.PI / 2 : -Math.PI / 2;
      player.mesh.visible = false;

      if (
        (input.wasPressed('KeyF') || input.wasPressed('KeyE')) &&
        this.trainState === 'stopped' &&
        this.doorOpen > 0.55
      ) {
        const st = this._nearestStation(this.trainX);
        this.activeStation = st;
        this.ridingTrain = false;
        player.x = st.x;
        player.y = 0.28;
        player.z = SUBWAY_OZ + 2.6;
        player.yaw = 0;
        player.mesh.visible = true;
        player.mesh.position.set(player.x, player.y, player.z);
        if (this.audio) this.audio.playBeep(480, 0.1);
        if (this.hud) this.hud.showSubtitle('SUBTE LÍNEA B:', `Bajaste en ${st.name}. Subí la escalera para salir a la calle.`);
      }
      return;
    }

    // 3. Player Walking on Platform (strict zero-bug bounds + pillars/benches + stairs climb + train boarding!)
    const st = this.activeStation || this._nearestStation(player.x);
    const minX = st.x - PLATFORM_HALF_L + 0.9;
    const maxX = st.x + PLATFORM_HALF_L - 0.9;
    const pRad = player.radius || 0.45;
    let localZ = player.z - SUBWAY_OZ;

    // Simple circle-vs-AABB pushout against station pillars & platform benches
    const pushAABB = (bMinX, bMinZ, bMaxX, bMaxZ) => {
      const cx = Math.max(bMinX, Math.min(player.x, bMaxX));
      const cz = Math.max(bMinZ, Math.min(localZ, bMaxZ));
      const dx = player.x - cx;
      const dz = localZ - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < pRad * pRad) {
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const ov = pRad - d;
          player.x += (dx / d) * ov;
          localZ += (dz / d) * ov;
        } else {
          const dL = Math.abs(player.x - bMinX);
          const dR = Math.abs(bMaxX - player.x);
          const dT = Math.abs(localZ - bMinZ);
          const dB = Math.abs(bMaxZ - localZ);
          const m = Math.min(dL, dR, dT, dB);
          if (m === dL) player.x = bMinX - pRad;
          else if (m === dR) player.x = bMaxX + pRad;
          else if (m === dT) localZ = bMinZ - pRad;
          else localZ = bMaxZ + pRad;
        }
      }
    };

    // Station pillars: px = -14, -5, 5, 14 at localZ = 4.4 (half-size 0.225)
    pushAABB(st.x - 14.225, 4.175, st.x - 13.775, 4.625);
    pushAABB(st.x - 5.225, 4.175, st.x - 4.775, 4.625);
    pushAABB(st.x + 4.775, 4.175, st.x + 5.225, 4.625);
    pushAABB(st.x + 13.775, 4.175, st.x + 14.225, 4.625);
    // Platform benches: bx = -10, 10 at localZ = 7.7 (halfX 1.3, halfZ 0.325)
    pushAABB(st.x - 11.3, 7.375, st.x - 8.7, 8.025);
    pushAABB(st.x + 8.7, 7.375, st.x + 11.3, 8.025);

    player.x = Math.max(minX, Math.min(maxX, player.x));

    const inStairLane = Math.abs(player.x - st.x) < 1.65;
    localZ = Math.max(1.65, Math.min(inStairLane ? 8.6 : 8.45, localZ));
    player.z = SUBWAY_OZ + localZ;

    // Smooth visual climb as player walks up the exit staircase (localZ: 6.2 -> 8.6)!
    if (inStairLane && localZ > 6.2) {
      const climbFrac = Math.min(1, (localZ - 6.2) / 2.2);
      player.y = 0.28 + climbFrac * 1.95;
      if (localZ > 8.2 && this.transitionCooldown <= 0) {
        this.exitToSurface(player);
        return;
      }
    } else {
      player.y = 0.28;
    }

    player.mesh.position.set(player.x, player.y, player.z);

    // Handle F / E actions on platform (Board Train OR Quick-Exit Stairs)
    if (input.wasPressed('KeyF') || input.wasPressed('KeyE')) {
      if (inStairLane && localZ > 5.4 && this.transitionCooldown <= 0) {
        this.exitToSurface(player);
        return;
      }
      if (
        this.trainState === 'stopped' &&
        this.doorOpen > 0.55 &&
        Math.abs(player.x - this.trainX) < 19.5 &&
        localZ < 3.8
      ) {
        this.ridingTrain = true;
        player.mesh.visible = false;
        if (this.audio) this.audio.playBeep(620, 0.1);
        if (this.hud) this.hud.showSubtitle('SUBTE LÍNEA B:', `Subiste al tren. Próxima parada: ${SUBWAY_STATIONS[this.targetStationIdx].name}.`);
      }
    }
  }
}
