import * as THREE from 'three';

/**
 * Richly Furnished Enterable Buenos Aires Shops & Purchasable Properties (v2.4):
 * Full 12m x 10m 3D interiors with procedural checkered/parquet floors, wall posters & menus,
 * ceiling fans, animated pizza oven fire, illuminated beverage fridges, 3D gun wall display,
 * pool table (Bar-Billares), mate & termo, CRT TVs, and animated shopkeepers!
 */
export const VENUES = [
  {
    id: 'kiosco',
    kind: 'shop',
    name: 'KIOSCO 24HS "LO DE PEPE"',
    mapColor: '#45e88c',
    mapIcon: '$',
    doorX: -172,
    doorZ: 141,
    exitYaw: 0,
    owned: true,
    price: 0,
    accentHex: 0x4de8ff,
    wallHex: 0x2b3642,
    floorStyle: 'checker',
    actions: [
      { key: 'Digit1', label: '[1] Empanadas + Gaseosa ($250 · +50 Salud)', cost: 250, type: 'heal', value: 50 },
      { key: 'Digit2', label: '[2] Café + Medialunas ($120 · +25 Salud)', cost: 120, type: 'heal', value: 25 },
      { key: 'Digit3', label: '[3] Chaleco de Contrabando ($1.200 · Chaleco 100%)', cost: 1200, type: 'armor', value: 100 },
      { key: 'KeyG', label: '[G] ASALTAR CAJA (Robo a Mano Armada · +$$ / 2★ FPF)', cost: 0, type: 'rob_shop' }
    ]
  },
  {
    id: 'armeria',
    kind: 'gunshop',
    name: 'ARMERÍA CLANDESTINA "EL FIERRO"',
    mapColor: '#ff5252',
    mapIcon: 'A',
    doorX: -28,
    doorZ: -20,
    exitYaw: 0,
    owned: true,
    price: 0,
    accentHex: 0xff5252,
    wallHex: 0x2d2222,
    floorStyle: 'concrete',
    actions: [
      { key: 'Digit1', label: '[1] Escopeta Recortada 12/70 ($4.500 · Tecla 3)', cost: 4500, type: 'unlock_shotgun' },
      { key: 'Digit2', label: '[2] Comprar Munición Completa ($1.200 ARS)', cost: 1200, type: 'buy_ammo' },
      { key: 'Digit3', label: '[3] Soborno FPF ($2.000 · Borrar Estrellas)', cost: 2000, type: 'clear_wanted' },
      { key: 'KeyG', label: '[G] ASALTAR CAJA (Robo a Mano Armada · +$$ / 2★ FPF)', cost: 0, type: 'rob_shop' }
    ]
  },
  {
    id: 'pizzeria',
    kind: 'shop',
    name: 'BAR - BILLARES & PIZZERÍA "EL IMPERIO"',
    mapColor: '#ffba42',
    mapIcon: 'P',
    doorX: 34,
    doorZ: 18,
    exitYaw: Math.PI,
    owned: true,
    price: 0,
    accentHex: 0xffb347,
    wallHex: 0x3f2f26,
    floorStyle: 'warm_tile',
    actions: [
      { key: 'Digit1', label: '[1] Grande de Muzzarella + Fainá ($400 · Salud 100%)', cost: 400, type: 'heal', value: 100 },
      { key: 'Digit2', label: '[2] Fernet con Coca ($300 · +45 Salud)', cost: 300, type: 'heal', value: 45 },
      { key: 'KeyG', label: '[G] ASALTAR CAJA (Robo a Mano Armada · +$$ / 2★ FPF)', cost: 0, type: 'rob_shop' }
    ]
  },
  {
    id: 'taller_oficina',
    kind: 'property',
    name: 'REFUGIO TALLER EL RUSO (PROPIEDAD)',
    mapColor: '#4da6ff',
    mapIcon: 'H',
    doorX: -188,
    doorZ: 108,
    exitYaw: 0,
    owned: true,
    price: 0,
    accentHex: 0xffd04d,
    wallHex: 0x2e2a24,
    floorStyle: 'concrete',
    actions: [
      { key: 'Digit1', label: '[1] Descansar y Guardar Partida (Gratis · Salud 100%)', cost: 0, type: 'save_rest' },
      { key: 'Digit2', label: '[2] Cambiar Ropa / Campera Porteña (Gratis)', cost: 0, type: 'cycle_outfit' },
      { key: 'Digit3', label: '[3] Cobrar Renta de Propiedades', cost: 0, type: 'collect_rent' }
    ]
  },
  {
    id: 'depto_santelmo',
    kind: 'property',
    name: 'DEPTO EN SAN TELMO (PROPIEDAD)',
    mapColor: '#5cd67d',
    mapIcon: 'H',
    doorX: -102,
    doorZ: 162,
    exitYaw: Math.PI,
    owned: false,
    price: 25000,
    rentPerCycle: 1500,
    rentPerMin: 1500,
    accentHex: 0x5cd67d,
    wallHex: 0x343a46,
    floorStyle: 'parquet',
    actions: [
      { key: 'Digit1', label: '[1] Descansar y Guardar Partida (Gratis · Salud 100%)', cost: 0, type: 'save_rest' },
      { key: 'Digit2', label: '[2] Cambiar Ropa / Campera Porteña (Gratis)', cost: 0, type: 'cycle_outfit' },
      { key: 'Digit3', label: '[3] Cobrar Renta Acumulada', cost: 0, type: 'collect_rent' }
    ]
  },
  {
    id: 'bar_santelmo',
    kind: 'property',
    name: 'BAR EL FAROLITO · SAN TELMO (PROPIEDAD)',
    mapColor: '#f0a642',
    mapIcon: 'H',
    doorX: -68,
    doorZ: 164,
    exitYaw: Math.PI,
    owned: false,
    price: 65000,
    rentPerCycle: 1400,
    rentPerMin: 1400,
    accentHex: 0xf0a642,
    wallHex: 0x3b2a22,
    floorStyle: 'warm_tile',
    actions: [
      { key: 'Digit1', label: '[1] Descansar y Guardar Partida (Gratis · Salud 100%)', cost: 0, type: 'save_rest' },
      { key: 'Digit2', label: '[2] Cambiar Ropa / Campera Porteña (Gratis)', cost: 0, type: 'cycle_outfit' },
      { key: 'Digit3', label: '[3] Cobrar Renta Acumulada', cost: 0, type: 'collect_rent' }
    ]
  },
  {
    id: 'quinta_belgrano',
    kind: 'property',
    name: 'QUINTA LOS ROBLES · BELGRANO (PROPIEDAD)',
    mapColor: '#66d9a8',
    mapIcon: 'H',
    doorX: -102,
    doorZ: -312,
    exitYaw: 0,
    owned: false,
    price: 180000,
    rentPerCycle: 3200,
    rentPerMin: 3200,
    accentHex: 0x66d9a8,
    wallHex: 0x2d3834,
    floorStyle: 'parquet',
    actions: [
      { key: 'Digit1', label: '[1] Descansar y Guardar Partida (Gratis · Salud 100%)', cost: 0, type: 'save_rest' },
      { key: 'Digit2', label: '[2] Cambiar Ropa / Campera Porteña (Gratis)', cost: 0, type: 'cycle_outfit' },
      { key: 'Digit3', label: '[3] Cobrar Renta Acumulada', cost: 0, type: 'collect_rent' }
    ]
  }
];

const ROOM_OX = 900;
const ROOM_OZ = 900;
const ROOM_HALF_W = 6.0;
const ROOM_HALF_D = 5.0;

function makeFloorTexture(style) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  if (style === 'checker') {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#d8d5cc' : '#242932';
        ctx.fillRect(x * 32, y * 32, 32, 32);
      }
    }
  } else if (style === 'warm_tile') {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#8c4c38' : '#d1bc9a';
        ctx.fillRect(x * 32, y * 32, 32, 32);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.strokeRect(x * 32, y * 32, 32, 32);
      }
    }
  } else if (style === 'parquet') {
    ctx.fillStyle = '#5c3c24';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      for (let x = 0; x < 256; x += 64) {
        const shade = 75 + (((x * 7 + y * 13) % 24) - 12);
        ctx.fillStyle = `rgb(${shade + 18}, ${shade - 8}, ${shade - 32})`;
        ctx.fillRect(x + ((y / 16) % 2) * 32 - 32, y + 1, 62, 14);
      }
    }
  } else {
    ctx.fillStyle = '#363a42';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1200; i++) {
      const v = 45 + (i % 24);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect((i * 73) % 256, (i * 139) % 256, 3, 3);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.strokeRect(0, 0, 128, 128);
    ctx.strokeRect(128, 128, 128, 128);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWallPosterTexture(title, lines, bg = '#1a140e', fg = '#f2c45a', accent = '#c94136') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.fillStyle = fg;
  ctx.font = '900 40px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 62);
  ctx.fillStyle = '#ece6d8';
  ctx.font = 'bold 24px monospace';
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, 256, 118 + idx * 38);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class InteriorManager {
  constructor(scene, city, audio, hud, police) {
    this.scene = scene;
    this.city = city;
    this.audio = audio;
    this.hud = hud;
    this.police = police;

    this.venues = VENUES.map((v) => ({ ...v }));
    this.activeVenue = null;
    this.roomGroup = null;
    this.doorMarkers = [];
    this.interiorObstacles = [];

    // Animated indoor props (ceiling fans, fire glow, clerk idle)
    this.animFans = [];
    this.animFireLight = null;
    this.animClerk = null;
    this.animTime = 0;
    this.robPanicTimer = 0;

    this.pendingRent = 0;
    this.rentTimer = 0;
    this.toastTimer = 0;
    this.onRentReady = null;
    this._lastNotifiedRent = 0;

    this._buildOutdoorDoorMarkers();
  }

  _buildOutdoorDoorMarkers() {
    const ringGeo = new THREE.RingGeometry(1.1, 1.55, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const beamGeo = new THREE.CylinderGeometry(1.2, 1.2, 3.2, 14, 1, true);

    for (const v of this.venues) {
      const g = new THREE.Group();
      const col = v.owned ? v.accentHex : 0x5cd67d;
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const beamMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.position.y = 0.34;
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 1.85;
      g.add(ring, beam);
      g.position.set(v.doorX, 0, v.doorZ);
      this.city.exteriorRoot.add(g);
      this.doorMarkers.push({ venue: v, group: g, mat, beamMat });
    }
  }

  isIndoors() {
    return this.activeVenue !== null;
  }

  getOwnedPropertyIds() {
    return this.venues.filter((v) => v.kind === 'property' && v.owned).map((v) => v.id);
  }

  restoreOwnedProperties(ids = []) {
    const set = new Set(ids);
    for (const dm of this.doorMarkers) {
      if (set.has(dm.venue.id)) {
        dm.venue.owned = true;
        dm.mat.color.setHex(dm.venue.accentHex);
        dm.beamMat.color.setHex(dm.venue.accentHex);
      }
    }
  }

  getSaveState() {
    return {
      ownedProperties: this.getOwnedPropertyIds(),
      pendingRent: this.pendingRent
    };
  }

  restoreSaveState(data) {
    if (!data) return;
    if (Array.isArray(data.ownedProperties)) {
      this.restoreOwnedProperties(data.ownedProperties);
    }
    if (typeof data.pendingRent === 'number' && Number.isFinite(data.pendingRent)) {
      this.pendingRent = Math.max(0, Math.min(80000, data.pendingRent));
      this._lastNotifiedRent = this.pendingRent;
    }
  }

  _addObstacle(lx, lz, halfW, halfD) {
    this.interiorObstacles.push({
      x: ROOM_OX + lx,
      z: ROOM_OZ + lz,
      hw: halfW,
      hd: halfD
    });
  }

  findNearbyDoor(player) {
    if (this.activeVenue || player.inVehicle) return null;
    for (let i = 0; i < this.venues.length; i++) {
      const v = this.venues[i];
      if (Math.hypot(player.x - v.doorX, player.z - v.doorZ) < 2.6) {
        return v;
      }
    }
    return null;
  }

  tryInteractDoor(player) {
    const venue = this.findNearbyDoor(player);
    if (!venue) return false;

    if (!venue.owned) {
      if (player.money >= venue.price) {
        player.money -= venue.price;
        venue.owned = true;
        this.audio.playMissionComplete();
        const rentAmt = venue.rentPerMin || venue.rentPerCycle || 0;
        this.hud.showSubtitle(
          'INMOBILIARIA PORTEÑA:',
          `¡Compraste ${venue.name}! Genera $${rentAmt.toLocaleString('es-AR')}/min de renta y podés guardar tu partida adentro.`
        );
        this.toastTimer = 5.0;
        this.enterVenue(venue, player);
      } else {
        this.audio.playBeep(240, 0.16);
        this.hud.showSubtitle(
          'PROPIEDAD EN VENTA:',
          `Necesitás $${venue.price.toLocaleString('es-AR')} ARS para comprar ${venue.name}.`
        );
        this.toastTimer = 3.6;
      }
      return true;
    }

    this.enterVenue(venue, player);
    return true;
  }

  enterVenue(venue, player) {
    this.activeVenue = venue;
    this.city.setExteriorVisible(false);
    this._buildInteriorRoom(venue);

    player.x = ROOM_OX;
    player.z = ROOM_OZ + ROOM_HALF_D - 1.25;
    player.y = 0.28;
    player.vx = 0;
    player.vz = 0;
    player.yaw = Math.PI;
    player.mesh.position.set(player.x, player.y, player.z);
    player.mesh.rotation.y = player.yaw;

    this.audio.playBeep(620, 0.12);
    this.hud.showSubtitle(venue.name + ':', 'Recorré el local o usá las teclas 1, 2, 3. Salí por la puerta verde (F / E).');
    this.toastTimer = 4.2;
  }

  exitVenue(player) {
    if (!this.activeVenue) return;
    const v = this.activeVenue;
    this._disposeInteriorRoom();
    this.activeVenue = null;
    this.city.setExteriorVisible(true);

    player.x = v.doorX;
    player.z = v.doorZ + (v.exitYaw === 0 ? 1.8 : -1.8);
    player.y = 0.28;
    player.vx = 0;
    player.vz = 0;
    player.yaw = v.exitYaw;
    player.mesh.position.set(player.x, player.y, player.z);
    player.mesh.rotation.y = player.yaw;
    this.city.forceLoadAround(player.x, player.z);
    this.audio.playBeep(460, 0.1);
  }

  _addCeilingFan(parent, x, y, z, mat) {
    const fan = new THREE.Group();
    fan.position.set(x, y, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 8), mat);
    stem.position.y = 0.2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 10), mat);
    fan.add(stem, hub);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.16), mat);
      blade.rotation.y = (i * Math.PI) / 2;
      blade.position.set(Math.cos((i * Math.PI) / 2) * 0.56, -0.02, -Math.sin((i * Math.PI) / 2) * 0.56);
      fan.add(blade);
    }
    parent.add(fan);
    this.animFans.push(fan);
  }

  _addClerkNPC(parent, x, z, shirtHex) {
    const clerk = new THREE.Group();
    clerk.position.set(x, 0.28, z);
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd1a380, roughness: 0.74 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.7 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x26211d, roughness: 0.9 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.62, 6, 12), shirtMat);
    body.position.y = 1.15;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), skinMat);
    head.position.y = 1.72;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.168, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
    hair.position.set(0, 1.75, -0.01);
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.42, 6, 8), shirtMat);
    armL.position.set(-0.29, 1.18, 0.14);
    armL.rotation.x = -0.5;
    const armR = armL.clone();
    armR.position.x = 0.29;
    clerk.add(body, head, hair, armL, armR);
    parent.add(clerk);
    this.animClerk = clerk;
  }

  _buildInteriorRoom(venue) {
    this._disposeInteriorRoom();
    this.animFans = [];
    this.animFireLight = null;
    this.animClerk = null;

    const g = new THREE.Group();
    g.position.set(ROOM_OX, 0, ROOM_OZ);

    const floorTex = makeFloorTexture(venue.floorStyle);
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 });
    const wallMat = new THREE.MeshStandardMaterial({ color: venue.wallHex, roughness: 0.85 });
    const wainscotMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.72 });
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.92 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x543824, roughness: 0.7 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x2d1e15, roughness: 0.75 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x3a424d, metalness: 0.7, roughness: 0.36 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e2, metalness: 0.88, roughness: 0.2 });

    const W = ROOM_HALF_W * 2;
    const D = ROOM_HALF_D * 2;
    const H = 4.0;

    // Room shell + baseboard trim + ceiling beams
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.56, D), floorMat);
    floor.receiveShadow = true;
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(W, 0.2, D), ceilMat);
    ceil.position.y = H;
    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.3), wallMat);
    wallBack.position.set(0, H * 0.5, -ROOM_HALF_D);
    const wallFront = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.3), wallMat);
    wallFront.position.set(0, H * 0.5, ROOM_HALF_D);
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.3, H, D), wallMat);
    wallL.position.set(-ROOM_HALF_W, H * 0.5, 0);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.3, H, D), wallMat);
    wallR.position.set(ROOM_HALF_W, H * 0.5, 0);
    g.add(floor, ceil, wallBack, wallFront, wallL, wallR);

    // Lower wooden paneling / baseboard around walls
    const baseBack = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 1.05, 0.08), wainscotMat);
    baseBack.position.set(0, 0.8, -ROOM_HALF_D + 0.17);
    const baseL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, D - 0.3), wainscotMat);
    baseL.position.set(-ROOM_HALF_W + 0.17, 0.8, 0);
    const baseR = baseL.clone();
    baseR.position.x = ROOM_HALF_W - 0.17;
    g.add(baseBack, baseL, baseR);

    // Ceiling structural beams + multi-point atmospheric lighting
    for (const bz of [-2.4, 0.2, 2.8]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.24, 0.26), darkWoodMat);
      beam.position.set(0, H - 0.18, bz);
      g.add(beam);
    }

    const mainLight = new THREE.PointLight(0xffe4b8, 4.2, 22, 1.25);
    mainLight.position.set(0, 3.4, 0.4);
    const accentLight = new THREE.PointLight(venue.accentHex, 2.5, 14, 1.45);
    accentLight.position.set(0, 2.8, -3.0);
    g.add(mainLight, accentLight);

    // Glowing EXIT door frame + green floor mat at +Z
    const exitPad = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 1.25),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.9, 0.8), side: THREE.DoubleSide })
    );
    exitPad.rotation.x = -Math.PI / 2;
    exitPad.position.set(0, 0.31, ROOM_HALF_D - 0.88);
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.55, 0.18), darkWoodMat);
    doorPanel.position.set(0, 1.55, ROOM_HALF_D - 0.14);
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.32),
      new THREE.MeshBasicMaterial({
        map: makeWallPosterTexture('SALIDA', [], '#0b2416', '#56ff9b', '#56ff9b')
      })
    );
    exitSign.position.set(0, 3.08, ROOM_HALF_D - 0.22);
    exitSign.rotation.y = Math.PI;
    g.add(exitPad, doorPanel, exitSign);

    // ==================== VENUE-SPECIFIC HIGH-DETAIL INTERIORS ====================
    if (venue.id === 'kiosco') {
      this._buildKioscoInterior(g, woodMat, metalMat, chromeMat);
    } else if (venue.id === 'armeria') {
      this._buildArmeriaInterior(g, woodMat, metalMat, chromeMat);
    } else if (venue.id === 'pizzeria') {
      this._buildPizzeriaInterior(g, woodMat, darkWoodMat, metalMat, chromeMat);
    } else if (venue.id === 'taller_oficina') {
      this._buildTallerOfficeInterior(g, woodMat, darkWoodMat, metalMat, chromeMat);
    } else if (venue.id === 'bar_santelmo') {
      this._buildBarFarolitoInterior(g, woodMat, darkWoodMat, metalMat, chromeMat);
    } else {
      this._buildSanTelmoDeptoInterior(g, woodMat, darkWoodMat, metalMat, chromeMat);
    }

    this.roomGroup = g;
    this.scene.add(g);
  }

  _buildKioscoInterior(g, woodMat, metalMat, chromeMat) {
    this._addObstacle(-0.4, -2.0, 3.4, 0.5);
    this._addObstacle(-5.45, 0.6, 0.38, 2.2);
    this._addObstacle(5.45, 0.6, 0.38, 2.2);
    this._addCeilingFan(g, 0, 3.65, 0.5, metalMat);
    this._addClerkNPC(g, -0.4, -3.15, 0x2a5485);

    // L-shaped glazed snack counter + vintage cash register + espresso machine
    const counter = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.05, 0.95), woodMat);
    counter.position.set(-0.4, 0.8, -2.0);
    const glassTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.36, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x99d6ff, transparent: true, opacity: 0.38, roughness: 0.1 })
    );
    glassTop.position.set(-1.7, 1.48, -2.0);
    const register = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.5), metalMat);
    register.position.set(1.2, 1.52, -2.0);
    const regScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.14),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.0, 0.7) })
    );
    regScreen.position.set(1.2, 1.62, -1.74);
    const coffeeMach = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.48), chromeMat);
    coffeeMach.position.set(2.3, 1.58, -2.0);
    g.add(counter, glassTop, register, regScreen, coffeeMach);

    // Colorful alfajor / candy rows inside glass display!
    const snackColors = [0xd93838, 0xf2c438, 0x3b8ce6, 0x38b86a, 0xd96b27];
    for (let i = 0; i < 10; i++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.14, 0.22),
        new THREE.MeshStandardMaterial({ color: snackColors[i % snackColors.length], roughness: 0.5 })
      );
      box.position.set(-3.1 + i * 0.3, 1.42, -2.0);
      g.add(box);
    }

    // Dual illuminated beverage fridges with rows of colorful bottles inside
    for (const fx of [-4.6, -2.9]) {
      const fridgeBody = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.55, 0.9), metalMat);
      fridgeBody.position.set(fx, 1.55, -4.25);
      const fridgeGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.25, 2.15),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 1.25, 1.75) })
      );
      fridgeGlow.position.set(fx, 1.62, -3.78);
      g.add(fridgeBody, fridgeGlow);
      for (let row = 0; row < 4; row++) {
        for (let b = 0; b < 5; b++) {
          const bottle = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.055, 0.28, 6),
            new THREE.MeshStandardMaterial({ color: snackColors[(row + b) % snackColors.length], roughness: 0.3 })
          );
          bottle.position.set(fx - 0.44 + b * 0.22, 0.85 + row * 0.48, -3.72);
          g.add(bottle);
        }
      }
    }

    // Side grocery shelves stocked with colorful packs
    for (const sx of [-5.45, 5.45]) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 4.4), woodMat);
      rack.position.set(sx, 1.38, 0.6);
      g.add(rack);
      for (let r = 0; r < 3; r++) {
        for (let p = 0; p < 6; p++) {
          const pack = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.28, 0.42),
            new THREE.MeshStandardMaterial({ color: snackColors[(r * 2 + p) % snackColors.length], roughness: 0.6 })
          );
          pack.position.set(sx > 0 ? sx - 0.28 : sx + 0.28, 0.82 + r * 0.58, -1.0 + p * 0.66);
          g.add(pack);
        }
      }
    }

    // Illuminated Porteño Price Board on back wall
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.65),
      new THREE.MeshBasicMaterial({
        map: makeWallPosterTexture(
          'KIOSCO 24 HS · LO DE PEPE',
          ['EMPANADAS + GASEOSA ... $250', 'CAFÉ + MEDIALUNAS ..... $120', 'CHALECO REFORZADO .... $1200'],
          '#1b0c0c',
          '#f5d68a',
          '#c94136'
        )
      })
    );
    board.position.set(1.2, 2.65, -4.82);
    g.add(board);
  }

  _buildArmeriaInterior(g, woodMat, metalMat, chromeMat) {
    this._addObstacle(0, -2.0, 3.6, 0.55);
    this._addObstacle(-4.6, -2.4, 0.75, 1.3);
    this._addObstacle(4.6, -2.25, 0.75, 1.25);
    this._addClerkNPC(g, 0, -3.2, 0x262930);

    // Heavy armored counter + iron security cage bars!
    const counter = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.1, 1.0), metalMat);
    counter.position.set(0, 0.83, -2.0);
    g.add(counter);

    for (let bx = -3.4; bx <= 3.4; bx += 0.48) {
      if (Math.abs(bx) < 0.65) continue; // transaction pass-through window
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.65, 6), metalMat);
      bar.position.set(bx, 2.65, -2.0);
      g.add(bar);
    }

    // Back illuminated tactical pegboard displaying real 3D weapon silhouettes!
    const pegboard = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 2.1, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: 0.8 })
    );
    pegboard.position.set(0, 2.4, -4.78);
    g.add(pegboard);

    const gunMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.85, roughness: 0.25 });
    const stockMat = new THREE.MeshStandardMaterial({ color: 0x633b22, roughness: 0.72 });
    // Mounted 3D Shotguns, SMGs & Pistols on display wall
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const rx = -2.0 + col * 2.0;
        const ry = 2.85 - row * 0.85;
        const barrel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.11, 0.08), gunMat);
        barrel.position.set(rx + 0.12, ry, -4.64);
        const stock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.08), row === 0 ? stockMat : gunMat);
        stock.position.set(rx - 0.56, ry - 0.05, -4.64);
        stock.rotation.z = 0.2;
        const mag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.07), gunMat);
        mag.position.set(rx, ry - 0.16, -4.64);
        g.add(barrel, stock, mag);
      }
    }

    // Military green ammo crates stacked on left & right + tactical Kevlar vest mannequin
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x2c4228, roughness: 0.85 });
    const cratePositions = [
      [-4.6, 0.72, -3.2], [-4.6, 1.56, -3.2], [-4.6, 0.72, -1.6],
      [4.6, 0.72, -3.0], [4.6, 0.72, -1.5], [4.6, 1.56, -3.0]
    ];
    for (const [cx, cy, cz] of cratePositions) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.82, 0.95), crateMat);
      c.position.set(cx, cy, cz);
      g.add(c);
    }

    // Industrial hanging pendant lamp shade
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.35, 12, 1, true), metalMat);
    shade.position.set(0, 3.25, -2.0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.8, 0.9) }));
    bulb.position.set(0, 3.12, -2.0);
    g.add(shade, bulb);

    // Side price sign
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.55),
      new THREE.MeshBasicMaterial({
        map: makeWallPosterTexture(
          'EL FIERRO · CATÁLOGO',
          ['ESCOPETA 12/70 ...... $4500', 'MUNICIÓN COMPLETA ... $1200', 'SOBORNO FPF ......... $2000'],
          '#160a0a',
          '#ff6666',
          '#ff4040'
        )
      })
    );
    sign.position.set(-5.82, 2.35, 0.8);
    sign.rotation.y = Math.PI / 2;
    g.add(sign);
  }

  _buildPizzeriaInterior(g, woodMat, darkWoodMat, metalMat, chromeMat) {
    this._addObstacle(1.2, -2.0, 3.4, 0.5);
    this._addObstacle(-4.3, -3.5, 1.45, 1.45);
    this._addObstacle(-3.8, 1.4, 1.05, 1.72);
    this._addObstacle(3.8, 0.5, 0.7, 0.7);
    this._addObstacle(3.8, 2.9, 0.7, 0.7);
    this._addCeilingFan(g, 0, 3.65, 0.6, darkWoodMat);
    this._addClerkNPC(g, 1.2, -3.2, 0xe8e4d8);

    // Classic Buenos Aires long wooden bar + chrome beer tap + illuminated bottle backbar!
    const bar = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.08, 0.95), woodMat);
    bar.position.set(1.2, 0.82, -2.0);
    const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.55, 10), chromeMat);
    tap.position.set(2.4, 1.62, -2.0);
    g.add(bar, tap);

    // 4 Bar Stools
    const stoolMat = new THREE.MeshStandardMaterial({ color: 0x8f2424, roughness: 0.5 });
    for (let i = 0; i < 4; i++) {
      const sx = -1.2 + i * 1.45;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.72, 8), chromeMat);
      leg.position.set(sx, 0.64, -1.1);
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 12), stoolMat);
      seat.position.set(sx, 1.02, -1.1);
      g.add(leg, seat);
    }

    // Backbar bottle shelves (Fernet / Vermouth / Wine bottles)
    const backShelf = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.1, 0.42), darkWoodMat);
    backShelf.position.set(1.6, 1.9, -4.65);
    g.add(backShelf);
    const bottleCols = [0x1c3d1e, 0x6e1f1c, 0x211d1a, 0xb87e22];
    for (let r = 0; r < 2; r++) {
      for (let b = 0; b < 11; b++) {
        const bt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.06, 0.34, 6),
          new THREE.MeshStandardMaterial({ color: bottleCols[(r + b) % bottleCols.length], roughness: 0.25 })
        );
        bt.position.set(-0.9 + b * 0.48, 1.52 + r * 0.58, -4.42);
        g.add(bt);
      }
    }

    // Brick Wood-Fired Pizza Oven with animated flickering orange glow!
    const ovenMat = new THREE.MeshStandardMaterial({ color: 0x733529, roughness: 0.9 });
    const oven = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 2.4, 12), ovenMat);
    oven.position.set(-4.3, 1.48, -3.5);
    const fire = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.58, 0.22),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.05, 0.22) })
    );
    fire.position.set(-4.3, 1.25, -2.18);
    this.animFireLight = new THREE.PointLight(0xff7722, 3.2, 10, 1.6);
    this.animFireLight.position.set(-4.3, 1.35, -1.7);
    g.add(oven, fire, this.animFireLight);

    // Classic Porteño Pool Table (BAR - BILLARES homage to cover art!) on the left side
    const feltMat = new THREE.MeshStandardMaterial({ color: 0x166b3c, roughness: 0.85 });
    const poolBase = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.78, 3.4), darkWoodMat);
    poolBase.position.set(-3.8, 0.67, 1.4);
    const felt = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 3.06), feltMat);
    felt.position.set(-3.8, 1.08, 1.4);
    g.add(poolBase, felt);
    // Billiard balls & cue stick
    const ballCols = [0xf2f2f2, 0xf2c42e, 0xc92a2a, 0x2258b8, 0x141414];
    for (let i = 0; i < 5; i++) {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        new THREE.MeshStandardMaterial({ color: ballCols[i], roughness: 0.2 })
      );
      ball.position.set(-3.8 + (i - 2) * 0.16, 1.17, 1.2 + (i % 2) * 0.22);
      g.add(ball);
    }

    // 2 Dining tables with red-white checkered tablecloths & 3D Muzzarella pizzas!
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xb82b2b, roughness: 0.8 });
    const pizzaMat = new THREE.MeshStandardMaterial({ color: 0xf0be54, roughness: 0.65 });
    for (const tz of [0.5, 2.9]) {
      const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.82, 1.35), clothMat);
      tbl.position.set(3.8, 0.69, tz);
      const pizza = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 14), pizzaMat);
      pizza.position.set(3.8, 1.13, tz);
      g.add(tbl, pizza);
    }

    // Menu Poster on right wall
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 1.55),
      new THREE.MeshBasicMaterial({
        map: makeWallPosterTexture(
          'BAR - BILLARES · EL IMPERIO',
          ['GRANDE DE MUZZARELLA .. $400', 'FERNET CON COCA ....... $300', 'MESA DE BILLAR LIBRE'],
          '#1f140a',
          '#f5c85c',
          '#e09f3e'
        )
      })
    );
    sign.position.set(5.82, 2.45, 1.4);
    sign.rotation.y = -Math.PI / 2;
    g.add(sign);
  }

  _buildTallerOfficeInterior(g, woodMat, darkWoodMat, metalMat, chromeMat) {
    this._addObstacle(-0.6, -3.5, 1.45, 0.6);
    this._addObstacle(1.5, -3.65, 0.52, 0.48);
    this._addObstacle(-4.6, -2.5, 0.65, 1.45);
    this._addObstacle(-4.4, 1.6, 0.58, 1.42);
    this._addObstacle(4.2, -2.5, 0.92, 1.22);
    this._addObstacle(4.4, 1.6, 0.74, 0.42);
    this._addCeilingFan(g, 0, 3.65, 0, metalMat);

    // Metal desk + CRT PC monitor + Heavy Safe + Leather Sofa + Cot + Stacked Tires + Corkboard
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.84, 1.1), metalMat);
    desk.position.set(-0.6, 0.7, -3.5);
    const crt = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.54), new THREE.MeshStandardMaterial({ color: 0x9ea096, roughness: 0.7 }));
    crt.position.set(-1.1, 1.4, -3.55);
    const crtScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.25, 0.8) }));
    crtScreen.position.set(-1.1, 1.42, -3.27);
    const safe = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.85), metalMat);
    safe.position.set(1.5, 0.85, -3.65);
    const safeDial = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10), chromeMat);
    safeDial.rotation.x = Math.PI / 2;
    safeDial.position.set(1.5, 0.95, -3.21);
    g.add(desk, crt, crtScreen, safe, safeDial);

    // Stacked rubber tires & red toolbox in garage corner
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.9 });
    for (let i = 0; i < 3; i++) {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 8, 14), tireMat);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(-4.6, 0.44 + i * 0.32, -3.4);
      g.add(tire);
    }
    const toolbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.95, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xa62626, roughness: 0.45, metalness: 0.4 })
    );
    toolbox.position.set(-4.6, 0.75, -1.6);
    g.add(toolbox);

    // Worn leather couch + cot + wardrobe locker
    const sofaMat = new THREE.MeshStandardMaterial({ color: 0x452b20, roughness: 0.65 });
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 1.05), sofaMat);
    sofa.position.set(-4.4, 0.7, 1.6);
    sofa.rotation.y = Math.PI / 2;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.58, 2.4), new THREE.MeshStandardMaterial({ color: 0x2b3c4f, roughness: 0.9 }));
    bed.position.set(4.2, 0.57, -2.5);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.45), new THREE.MeshStandardMaterial({ color: 0xd9d5c8, roughness: 0.9 }));
    pillow.position.set(4.2, 0.94, -3.35);
    const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 0.75), woodMat);
    wardrobe.position.set(4.4, 1.43, 1.6);
    g.add(sofa, bed, pillow, wardrobe);

    // Corkboard planning poster on back wall
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 1.6),
      new THREE.MeshBasicMaterial({
        map: makeWallPosterTexture(
          'REFUGIO · TALLER EL RUSO',
          ['[1] GUARDAR Y DESCANSAR', '[2] CAMBIAR CAMPERA', '[3] COBRAR RENTA'],
          '#211810',
          '#f2c45a',
          '#9e7832'
        )
      })
    );
    board.position.set(-0.5, 2.55, -4.82);
    g.add(board);
  }

  _buildBarFarolitoInterior(g, woodMat, darkWoodMat, metalMat, chromeMat) {
    this._addObstacle(0.8, -2.6, 3.0, 0.5);
    this._addObstacle(-4.2, 0.8, 0.85, 1.45);
    this._addObstacle(4.2, 1.2, 0.78, 0.44);
    this._addObstacle(-4.2, -3.5, 0.75, 0.75);
    this._addCeilingFan(g, 0, 3.65, 0.4, darkWoodMat);

    // Classic San Telmo bodegón bar counter + bottles + safe + wardrobe + lounge booth
    const bar = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.08, 0.95), woodMat);
    bar.position.set(0.8, 0.82, -2.6);
    const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.55, 10), chromeMat);
    tap.position.set(2.0, 1.62, -2.6);
    const safe = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.85), metalMat);
    safe.position.set(-4.2, 0.85, -3.5);
    const sofa = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.85, 1.05),
      new THREE.MeshStandardMaterial({ color: 0x5e2121, roughness: 0.65 })
    );
    sofa.position.set(-4.2, 0.7, 0.8);
    sofa.rotation.y = Math.PI / 2;
    const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 0.75), darkWoodMat);
    wardrobe.position.set(4.2, 1.43, 1.2);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 1.55),
      new THREE.MeshBasicMaterial({
        map: makeWallPosterTexture(
          'BAR EL FAROLITO · SAN TELMO',
          ['[1] GUARDAR Y DESCANSAR', '[2] CAMBIAR CAMPERA', '[3] COBRAR RENTA'],
          '#1f120b',
          '#f5c85c',
          '#e09f3e'
        )
      })
    );
    sign.position.set(0.8, 2.55, -4.82);
    g.add(bar, tap, safe, sofa, wardrobe, sign);
  }

  _buildSanTelmoDeptoInterior(g, woodMat, darkWoodMat, metalMat, chromeMat) {
    this._addObstacle(-4.4, 0.6, 0.58, 1.42);
    this._addObstacle(-2.2, 0.6, 0.72, 0.45);
    this._addObstacle(-1.6, -3.9, 1.02, 0.4);
    this._addObstacle(-4.6, -4.2, 0.92, 0.3);
    this._addObstacle(3.8, -2.5, 1.15, 1.3);
    this._addObstacle(1.2, -4.1, 0.48, 0.42);
    this._addObstacle(4.5, 1.8, 0.78, 0.44);
    this._addCeilingFan(g, 0, 3.65, 0.2, darkWoodMat);

    // Woven living room rug
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x6b2826, roughness: 0.95 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-1.6, 0.3, 0.6);
    g.add(rug);

    // 3-seat leather couch + glass coffee table with Mate & Termo!
    const couchMat = new THREE.MeshStandardMaterial({ color: 0x3b241b, roughness: 0.58 });
    const couch = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 1.05), couchMat);
    couch.position.set(-4.4, 0.7, 0.6);
    couch.rotation.y = Math.PI / 2;
    const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.85), woodMat);
    coffeeTbl.position.set(-2.2, 0.5, 0.6);
    // Termo & Mate Porteño on coffee table!
    const termo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 8), chromeMat);
    termo.position.set(-2.35, 0.9, 0.5);
    const mate = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), new THREE.MeshStandardMaterial({ color: 0x6e4222, roughness: 0.75 }));
    mate.position.set(-2.1, 0.78, 0.65);
    const bombilla = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 5), chromeMat);
    bombilla.position.set(-2.08, 0.86, 0.65);
    bombilla.rotation.z = -0.35;
    g.add(couch, coffeeTbl, termo, mate, bombilla);

    // Media console + Glowing CRT TV + Bookshelf with colorful books
    const tvStand = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.68, 0.72), darkWoodMat);
    tvStand.position.set(-1.6, 0.62, -3.9);
    const tv = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.82, 0.62), metalMat);
    tv.position.set(-1.6, 1.38, -3.9);
    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.64),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 1.05, 1.85) })
    );
    tvScreen.position.set(-1.6, 1.4, -3.57);
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.4, 0.48), woodMat);
    shelf.position.set(-4.6, 1.48, -4.2);
    g.add(tvStand, tv, tvScreen, shelf);

    // Queen Bed + Nightstand + Wardrobe + Safe + Moonlight Window
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.62, 2.5), new THREE.MeshStandardMaterial({ color: 0x2a3e59, roughness: 0.88 }));
    bed.position.set(3.8, 0.59, -2.5);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.25, 0.16), darkWoodMat);
    headboard.position.set(3.8, 1.05, -3.78);
    const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.78), woodMat);
    wardrobe.position.set(4.5, 1.48, 1.8);
    const safe = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.75), metalMat);
    safe.position.set(1.2, 0.75, -4.1);
    const windowGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.1),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 0.75, 1.2) })
    );
    windowGlow.position.set(5.82, 2.25, -1.6);
    windowGlow.rotation.y = -Math.PI / 2;
    g.add(bed, headboard, wardrobe, safe, windowGlow);
  }

  _disposeInteriorRoom() {
    if (!this.roomGroup) return;
    this.scene.remove(this.roomGroup);
    this.roomGroup.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else {
          if (obj.material.map) obj.material.map.dispose();
          obj.material.dispose();
        }
      }
    });
    this.roomGroup = null;
    this.interiorObstacles = [];
    this.animFans = [];
    this.animFireLight = null;
    this.animClerk = null;
  }

  _clampPlayerInside(player) {
    const minX = ROOM_OX - ROOM_HALF_W + 0.85;
    const maxX = ROOM_OX + ROOM_HALF_W - 0.85;
    const minZ = ROOM_OZ - ROOM_HALF_D + 0.95;
    const maxZ = ROOM_OZ + ROOM_HALF_D - 0.7;

    player.x = Math.max(minX, Math.min(maxX, player.x));
    player.z = Math.max(minZ, Math.min(maxZ, player.z));
    if (this.activeVenue && this.activeVenue.kind !== 'property' && player.z < ROOM_OZ - 0.95) {
      player.z = ROOM_OZ - 0.95;
    }

    // Resolve player circle against interior furniture AABBs
    const r = 0.42;
    for (let i = 0; i < this.interiorObstacles.length; i++) {
      const ob = this.interiorObstacles[i];
      const cx = Math.max(ob.x - ob.hw, Math.min(player.x, ob.x + ob.hw));
      const cz = Math.max(ob.z - ob.hd, Math.min(player.z, ob.z + ob.hd));
      const dx = player.x - cx;
      const dz = player.z - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = r - dist;
          player.x += (dx / dist) * push;
          player.z += (dz / dist) * push;
        } else {
          // Center inside AABB: push out along shallowest axis
          const penX = ob.hw + r - Math.abs(player.x - ob.x);
          const penZ = ob.hd + r - Math.abs(player.z - ob.z);
          if (penX < penZ) {
            player.x += player.x >= ob.x ? penX : -penX;
          } else {
            player.z += player.z >= ob.z ? penZ : -penZ;
          }
        }
      }
    }

    player.x = Math.max(minX, Math.min(maxX, player.x));
    player.z = Math.max(minZ, Math.min(maxZ, player.z));
    player.mesh.position.set(player.x, player.y, player.z);
  }

  update(dt, player, input, hooks) {
    const rentRate = this.venues.reduce(
      (sum, v) => sum + (v.owned ? v.rentPerMin || v.rentPerCycle || 0 : 0),
      0
    );
    if (rentRate > 0) {
      this.rentTimer += dt;
      if (this.rentTimer >= 60) {
        this.rentTimer = 0;
        const prevRent = this.pendingRent;
        this.pendingRent = Math.min(80000, this.pendingRent + rentRate);
        if (this.pendingRent >= 2500 && (prevRent < 2500 || this.pendingRent - this._lastNotifiedRent >= 2500)) {
          this._lastNotifiedRent = this.pendingRent;
          this.onRentReady?.(this.pendingRent);
        }
      }
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0 && !this.activeVenue) {
        this.hud.hideSubtitle();
      }
    }

    if (!this.activeVenue) return;

    // Live interior animations (ceiling fans, pizza oven fire flicker, clerk breathing)
    this.animTime += dt;
    for (let i = 0; i < this.animFans.length; i++) {
      this.animFans[i].rotation.y += dt * 3.4;
    }
    if (this.animFireLight) {
      this.animFireLight.intensity = 2.8 + Math.sin(this.animTime * 11) * 0.45 + Math.cos(this.animTime * 17) * 0.25;
    }
    if (this.animClerk) {
      if (this.robPanicTimer > 0) {
        this.robPanicTimer = Math.max(0, this.robPanicTimer - dt);
        this.animClerk.position.y = 0.24 + Math.sin(this.animTime * 22) * 0.03;
        this.animClerk.rotation.z = Math.sin(this.animTime * 18) * 0.08;
      } else {
        this.animClerk.position.y = 0.28 + Math.sin(this.animTime * 2.2) * 0.02;
        this.animClerk.rotation.z = 0;
      }
    }

    // Room bounds + furniture AABB clamping
    this._clampPlayerInside(player);

    const distExit = Math.hypot(player.x - ROOM_OX, player.z - (ROOM_OZ + ROOM_HALF_D - 0.88));
    if (distExit < 1.6 && (input.wasPressed('KeyF') || input.wasPressed('KeyE'))) {
      this.exitVenue(player);
      return;
    }

    for (const act of this.activeVenue.actions) {
      if (input.wasPressed(act.key)) {
        this._executeAction(act, player, hooks);
      }
    }
  }

  _executeAction(act, player, hooks) {
    if (act.cost > 0 && player.money < act.cost) {
      this.audio.playBeep(240, 0.16);
      this.hud.showSubtitle(this.activeVenue.name + ':', `No te alcanza la plata (sale $${act.cost.toLocaleString('es-AR')} ARS).`);
      return;
    }

    if (act.type === 'heal') {
      player.money -= act.cost;
      player.health = Math.min(player.maxHealth, player.health + act.value);
      this.audio.playPickup();
      this.hud.showSubtitle(this.activeVenue.name + ':', '¡Buen provecho! Salud recuperada.');
    } else if (act.type === 'armor') {
      player.money -= act.cost;
      player.armor = player.maxArmor;
      this.audio.playPickup();
      this.hud.showSubtitle(this.activeVenue.name + ':', 'Chaleco antibalas al 100%.');
    } else if (act.type === 'unlock_shotgun') {
      if (hooks.isShotgunUnlocked && hooks.isShotgunUnlocked()) {
        this.audio.playBeep(360, 0.1);
        this.hud.showSubtitle('EL FIERRO:', 'Ya tenés la Escopeta Recortada 12/70 (apretá la tecla 3).');
        return;
      }
      player.money -= act.cost;
      if (hooks.onUnlockShotgun) hooks.onUnlockShotgun();
      this.audio.playMissionComplete();
      this.hud.showSubtitle('EL FIERRO:', '¡Escopeta 12/70 comprada! Seleccionala con la tecla 3.');
    } else if (act.type === 'buy_ammo') {
      player.money -= act.cost;
      if (hooks && hooks.onBuyAmmo) hooks.onBuyAmmo();
      this.audio.playPickup();
      this.hud.showSubtitle('EL FIERRO:', '¡Munición completa recargada para todo tu arsenal!');
    } else if (act.type === 'clear_wanted') {
      player.money -= act.cost;
      this.police.clearWanted();
      this.audio.playMissionComplete();
      this.hud.showSubtitle('EL FIERRO:', 'Llamado hecho. La FPF borró tus estrellas de búsqueda.');
    } else if (act.type === 'save_rest') {
      player.health = player.maxHealth;
      const minStars = this.police.minMissionStars || 0;
      if (minStars > 0) {
        this.police.wantedStars = minStars;
        this.police.isEvading = false;
        this.police.bustedProgress = 0;
      } else {
        this.police.clearWanted();
      }
      if (hooks.onSaveGame) hooks.onSaveGame();
      this.audio.playMissionComplete();
      this.hud.showSubtitle(
        'REFUGIO:',
        minStars > 0
          ? '¡Partida guardada! Salud al 100%. La FPF mantiene la búsqueda por la misión activa.'
          : '¡Partida guardada! Salud al 100% y búsqueda en 0 estrellas.'
      );
    } else if (act.type === 'cycle_outfit') {
      const lookName = hooks.onCycleOutfit ? hooks.onCycleOutfit() : 'Nuevo look';
      this.audio.playPickup();
      this.hud.showSubtitle('GUARDARROPA:', `Te cambiaste a: ${lookName}.`);
    } else if (act.type === 'rob_shop') {
      const now = performance.now();
      if (this.activeVenue.robCooldownUntil && now < this.activeVenue.robCooldownUntil) {
        const secs = Math.ceil((this.activeVenue.robCooldownUntil - now) / 1000);
        this.audio.playBeep(240, 0.14);
        this.hud.showSubtitle(this.activeVenue.name + ':', `La caja está vacía. Esperá ${secs}s antes de volver a robar.`);
        return;
      }
      const loot = 3800 + Math.floor(Math.random() * 2400);
      player.money += loot;
      this.activeVenue.robCooldownUntil = now + 90000;
      this.robPanicTimer = 8.0;
      this.police.addCrime(2);
      this.audio.playMissionComplete();
      this.hud.showSubtitle(
        'CAJERO ASUSTADO:',
        `"¡No tires, flaco! Llevate toda la caja..." (+$${loot.toLocaleString('es-AR')} ARS · ¡2★ FPF afuera!)`
      );
    } else if (act.type === 'collect_rent') {
      if (this.pendingRent <= 0) {
        this.audio.playBeep(300, 0.12);
        this.hud.showSubtitle('CAJA FUERTE:', 'Todavía no hay renta acumulada. Comprá propiedades en San Telmo o Belgrano para generar ingresos.');
      } else {
        const amt = this.pendingRent;
        player.money += amt;
        this.pendingRent = 0;
        this._lastNotifiedRent = 0;
        this.audio.playMissionComplete();
        this.hud.showSubtitle('CAJA FUERTE:', `¡Cobraste $${amt.toLocaleString('es-AR')} ARS de renta!`);
      }
    }
  }

  getIndoorPrompt(player) {
    if (!this.activeVenue) return null;
    const distExit = Math.hypot(player.x - ROOM_OX, player.z - (ROOM_OZ + ROOM_HALF_D - 0.88));
    if (distExit < 1.65) {
      return '[F / E] SALIR A LA CALLE';
    }
    const items = this.activeVenue.actions.map((a) => {
      if (a.type === 'collect_rent') {
        return `[3] Cobrar Renta ($${this.pendingRent.toLocaleString('es-AR')})`;
      }
      return a.label;
    });
    return items.join('  ·  ');
  }

  getOutdoorDoorPrompt(player) {
    const v = this.findNearbyDoor(player);
    if (!v) return null;
    if (!v.owned) {
      return `[F / E] COMPRAR ${v.name} ($${v.price.toLocaleString('es-AR')} ARS)`;
    }
    return `[F / E] ENTRAR A ${v.name}`;
  }
}
