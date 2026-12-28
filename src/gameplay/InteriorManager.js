import * as THREE from 'three';

/**
 * Enterable Buenos Aires Shops & Purchasable Properties (BAIRES: SIN LEY v2.3):
 * Seamless 3D interiors mounted on demand at an isolated interior stage (while hiding
 * the exterior city for zero GPU overhead!) and disposed cleanly on exit.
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
    wallHex: 0x26323e,
    floorHex: 0x3a404a,
    actions: [
      { key: 'Digit1', label: '[1] Empanadas + Gaseosa ($250 · +50 Salud)', cost: 250, type: 'heal', value: 50 },
      { key: 'Digit2', label: '[2] Café + Medialunas ($120 · +25 Salud)', cost: 120, type: 'heal', value: 25 },
      { key: 'Digit3', label: '[3] Chaleco de Contrabando ($1.200 · Chaleco 100%)', cost: 1200, type: 'armor', value: 100 }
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
    wallHex: 0x2a2122,
    floorHex: 0x222428,
    actions: [
      { key: 'Digit1', label: '[1] Escopeta Recortada 12/70 ($4.500 · Tecla 3)', cost: 4500, type: 'unlock_shotgun' },
      { key: 'Digit2', label: '[2] Chaleco Táctico Pesado ($1.500 · Chaleco 100%)', cost: 1500, type: 'armor', value: 100 },
      { key: 'Digit3', label: '[3] Soborno Policial ($2.000 · Borrar Estrellas)', cost: 2000, type: 'clear_wanted' }
    ]
  },
  {
    id: 'pizzeria',
    kind: 'shop',
    name: 'PIZZERÍA BAR "EL IMPERIO PORTEÑO"',
    mapColor: '#ffba42',
    mapIcon: 'P',
    doorX: 34,
    doorZ: 18,
    exitYaw: Math.PI,
    owned: true,
    price: 0,
    accentHex: 0xffa63d,
    wallHex: 0x3b2c24,
    floorHex: 0x453b34,
    actions: [
      { key: 'Digit1', label: '[1] Grande de Muzzarella + Fainá ($400 · Salud 100%)', cost: 400, type: 'heal', value: 100 },
      { key: 'Digit2', label: '[2] Fernet con Coca ($300 · +45 Salud)', cost: 300, type: 'heal', value: 45 }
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
    floorHex: 0x36302a,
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
    accentHex: 0x5cd67d,
    wallHex: 0x333844,
    floorHex: 0x4d3a2c,
    actions: [
      { key: 'Digit1', label: '[1] Descansar y Guardar Partida (Gratis · Salud 100%)', cost: 0, type: 'save_rest' },
      { key: 'Digit2', label: '[2] Cambiar Ropa / Campera Porteña (Gratis)', cost: 0, type: 'cycle_outfit' },
      { key: 'Digit3', label: '[3] Cobrar Renta Acumulada', cost: 0, type: 'collect_rent' }
    ]
  }
];

// Dedicated isolated interior room origin (completely separate from the 608x608m outdoor city)
const ROOM_OX = 900;
const ROOM_OZ = 900;
const ROOM_HALF_W = 5.2;
const ROOM_HALF_D = 4.4;

export class InteriorManager {
  constructor(scene, city, audio, hud, police) {
    this.scene = scene;
    this.city = city;
    this.audio = audio;
    this.hud = hud;
    this.police = police;

    this.venues = VENUES.map((v) => ({ ...v }));
    this.activeVenue = null; // null = outdoors, object = currently inside that 3D interior
    this.roomGroup = null;
    this.doorMarkers = [];

    // Passive rent accumulation from purchased properties
    this.pendingRent = 0;
    this.rentTimer = 0;
    this.toastTimer = 0;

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

  /**
   * Enter a shop/property (or purchase an unowned property if player has enough ARS).
   */
  tryInteractDoor(player) {
    const venue = this.findNearbyDoor(player);
    if (!venue) return false;

    if (!venue.owned) {
      if (player.money >= venue.price) {
        player.money -= venue.price;
        venue.owned = true;
        this.audio.playMissionComplete();
        this.hud.showSubtitle(
          'INMOBILIARIA PORTEÑA:',
          `¡Compraste ${venue.name}! Ahora genera $${venue.rentPerCycle}/45s de renta y podés guardar tu partida adentro.`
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

    // Place player just inside the front door facing the counter/room
    player.x = ROOM_OX;
    player.z = ROOM_OZ + ROOM_HALF_D - 1.1;
    player.y = 0.28;
    player.vx = 0;
    player.vz = 0;
    player.yaw = Math.PI;
    player.mesh.position.set(player.x, player.y, player.z);
    player.mesh.rotation.y = player.yaw;

    this.audio.playBeep(620, 0.12);
    this.hud.showSubtitle(venue.name + ':', 'Acercate al mostrador/escritorio o usá las teclas 1, 2, 3. Salí por la puerta verde.');
    this.toastTimer = 4.2;
  }

  exitVenue(player) {
    if (!this.activeVenue) return;
    const v = this.activeVenue;
    this._disposeInteriorRoom();
    this.activeVenue = null;
    this.city.setExteriorVisible(true);

    // Return cleanly to the Buenos Aires sidewalk right outside the venue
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

  _buildInteriorRoom(venue) {
    this._disposeInteriorRoom();
    const g = new THREE.Group();
    g.position.set(ROOM_OX, 0, ROOM_OZ);

    const floorMat = new THREE.MeshStandardMaterial({ color: venue.floorHex, roughness: 0.78 });
    const wallMat = new THREE.MeshStandardMaterial({ color: venue.wallHex, roughness: 0.85 });
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.92 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4d3524, roughness: 0.72 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x353c45, metalness: 0.65, roughness: 0.4 });

    const W = ROOM_HALF_W * 2;
    const D = ROOM_HALF_D * 2;
    const H = 3.8;

    // Floor, ceiling & 4 walls
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.56, D), floorMat);
    floor.position.y = 0.0;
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

    // Warm interior ceiling light + subtle accent light
    const mainLight = new THREE.PointLight(0xffe4b8, 3.8, 18, 1.3);
    mainLight.position.set(0, 3.3, 0);
    const accentLight = new THREE.PointLight(venue.accentHex, 2.2, 12, 1.5);
    accentLight.position.set(0, 2.5, -2.5);
    g.add(mainLight, accentLight);

    // Glowing green EXIT mat & door frame at front wall (+Z)
    const exitMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.9, 0.8), side: THREE.DoubleSide });
    const exitPad = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.2), exitMat);
    exitPad.rotation.x = -Math.PI / 2;
    exitPad.position.set(0, 0.31, ROOM_HALF_D - 0.85);
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.4, 0.2), woodMat);
    doorFrame.position.set(0, 1.48, ROOM_HALF_D - 0.14);
    g.add(exitPad, doorFrame);

    // Tailored 3D furniture per venue archetype!
    if (venue.kind === 'shop' || venue.kind === 'gunshop') {
      // Sales counter + NPC clerk behind it
      const counter = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 0.9), venue.kind === 'gunshop' ? metalMat : woodMat);
      counter.position.set(0, 0.83, -1.8);
      g.add(counter);

      // Clerk NPC silhouette behind counter
      const clerkBody = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.22, 0.65, 6, 10),
        new THREE.MeshStandardMaterial({ color: venue.kind === 'gunshop' ? 0x2a2d33 : 0x2a4f78, roughness: 0.7 })
      );
      clerkBody.position.set(0, 1.32, -2.85);
      const clerkHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xd1a380, roughness: 0.75 })
      );
      clerkHead.position.set(0, 1.92, -2.85);
      g.add(clerkBody, clerkHead);

      if (venue.id === 'kiosco') {
        // Illuminated beverage fridge + snack shelves
        const fridge = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 2.3, 0.9),
          new THREE.MeshStandardMaterial({ color: 0x3b7bc4, emissive: 0x164478, roughness: 0.3 })
        );
        fridge.position.set(-3.8, 1.43, -3.5);
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.8, 0.5), woodMat);
        shelf.position.set(3.2, 1.18, -3.7);
        g.add(fridge, shelf);
      } else if (venue.id === 'armeria') {
        // Weapon display rack & green military ammo crates
        const rack = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 0.25), metalMat);
        rack.position.set(0, 1.9, -4.1);
        const crateMat = new THREE.MeshStandardMaterial({ color: 0x2b3e28, roughness: 0.85 });
        const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.8, 0.9), crateMat);
        crate1.position.set(-3.6, 0.68, -2.6);
        const crate2 = crate1.clone();
        crate2.position.set(3.6, 0.68, -2.2);
        g.add(rack, crate1, crate2);
      } else if (venue.id === 'pizzeria') {
        // Glowing brick pizza oven + bar tables
        const oven = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.2, 2.1, 10),
          new THREE.MeshStandardMaterial({ color: 0x6b3228, roughness: 0.9 })
        );
        oven.position.set(-3.7, 1.33, -3.2);
        const fire = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 0.55, 0.2),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.95, 0.22) })
        );
        fire.position.set(-3.7, 1.15, -2.15);
        const table = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 1.3), woodMat);
        table.position.set(3.4, 0.7, 0.6);
        g.add(oven, fire, table);
      }
    } else {
      // Property / Safehouse interior: Bed, Leather Sofa, Desk + Safe, Glowing CRT TV!
      const sofaMat = new THREE.MeshStandardMaterial({ color: 0x3b2620, roughness: 0.65 });
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 1.05), sofaMat);
      sofa.position.set(-3.1, 0.7, -0.5);
      sofa.rotation.y = Math.PI / 2;

      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.62, 2.4),
        new THREE.MeshStandardMaterial({ color: 0x2a3b52, roughness: 0.88 })
      );
      bed.position.set(3.5, 0.59, -2.5);

      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 1.0), woodMat);
      desk.position.set(-0.5, 0.7, -3.2);

      const safe = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.75), metalMat);
      safe.position.set(1.4, 0.76, -3.4);

      const tvBody = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.75, 0.6), metalMat);
      tvBody.position.set(-0.5, 1.5, -3.2);
      const tvScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.82, 0.55),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.65, 1.15, 1.9) })
      );
      tvScreen.position.set(-0.5, 1.52, -2.88);
      g.add(sofa, bed, desk, safe, tvBody, tvScreen);
    }

    this.roomGroup = g;
    this.scene.add(g);
  }

  _disposeInteriorRoom() {
    if (!this.roomGroup) return;
    this.scene.remove(this.roomGroup);
    this.roomGroup.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.roomGroup = null;
  }

  /**
   * Handle indoor room bounds, exit door, and shop/property actions (1, 2, 3).
   */
  update(dt, player, input, hooks) {
    // Accumulate passive rent from purchased properties (like San Telmo apartment!)
    const rentRate = this.venues.reduce((sum, v) => sum + (v.owned && v.rentPerCycle ? v.rentPerCycle : 0), 0);
    if (rentRate > 0) {
      this.rentTimer += dt;
      if (this.rentTimer >= 45) {
        this.rentTimer = 0;
        this.pendingRent = Math.min(25000, this.pendingRent + rentRate);
      }
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0 && !this.activeVenue) {
        this.hud.hideSubtitle();
      }
    }

    if (!this.activeVenue) return;

    // Keep player smoothly bounded inside the 3D room
    const minX = ROOM_OX - ROOM_HALF_W + 0.75;
    const maxX = ROOM_OX + ROOM_HALF_W - 0.75;
    const minZ = ROOM_OZ - ROOM_HALF_D + 0.9;
    const maxZ = ROOM_OZ + ROOM_HALF_D - 0.65;

    player.x = Math.max(minX, Math.min(maxX, player.x));
    player.z = Math.max(minZ, Math.min(maxZ, player.z));
    // Keep player in front of sales counter in shops
    if (this.activeVenue.kind !== 'property' && player.z < ROOM_OZ - 0.75) {
      player.z = ROOM_OZ - 0.75;
    }
    player.mesh.position.set(player.x, player.y, player.z);

    // Check EXIT door (walk onto green pad or press F/E near door)
    const distExit = Math.hypot(player.x - ROOM_OX, player.z - (ROOM_OZ + ROOM_HALF_D - 0.75));
    if (distExit < 1.5 && (input.wasPressed('KeyF') || input.wasPressed('KeyE'))) {
      this.exitVenue(player);
      return;
    }

    // Handle shop/property action keys (1, 2, 3)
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
    } else if (act.type === 'clear_wanted') {
      player.money -= act.cost;
      this.police.clearWanted();
      this.audio.playMissionComplete();
      this.hud.showSubtitle('EL FIERRO:', 'Llamado hecho. La Federal borró tus estrellas de búsqueda.');
    } else if (act.type === 'save_rest') {
      player.health = player.maxHealth;
      this.police.clearWanted();
      if (hooks.onSaveGame) hooks.onSaveGame();
      this.audio.playMissionComplete();
      this.hud.showSubtitle('REFUGIO:', '¡Partida guardada! Salud al 100% y búsqueda en 0 estrellas.');
    } else if (act.type === 'cycle_outfit') {
      const lookName = hooks.onCycleOutfit ? hooks.onCycleOutfit() : 'Nuevo look';
      this.audio.playPickup();
      this.hud.showSubtitle('GUARDARROPA:', `Te cambiaste a: ${lookName}.`);
    } else if (act.type === 'collect_rent') {
      if (this.pendingRent <= 0) {
        this.audio.playBeep(300, 0.12);
        this.hud.showSubtitle('CAJA FUERTE:', 'Todavía no hay renta acumulada. Comprá el Depto en San Telmo ($25.000) para generar ingresos.');
      } else {
        const amt = this.pendingRent;
        player.money += amt;
        this.pendingRent = 0;
        this.audio.playMissionComplete();
        this.hud.showSubtitle('CAJA FUERTE:', `¡Cobraste $${amt.toLocaleString('es-AR')} ARS de renta!`);
      }
    }
  }

  getIndoorPrompt(player) {
    if (!this.activeVenue) return null;
    const distExit = Math.hypot(player.x - ROOM_OX, player.z - (ROOM_OZ + ROOM_HALF_D - 0.75));
    if (distExit < 1.6) {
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
