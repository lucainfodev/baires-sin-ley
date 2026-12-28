import { getDistrictName, LANDMARKS } from '../world/CityBuilder.js';
import { SUBWAY_STATIONS } from '../world/SubwaySystem.js';
import { StreetGPS } from '../gameplay/StreetGPS.js';

/**
 * Optimized GTA III Noir Porteño HUD v2.0:
 * - Dirty-checked DOM updates (only writes DOM when values actually change!)
 * - Real Street-Following GPS route on 2D Minimap + Distance in meters
 * - Nitro gauge, [TUNED] badge, Radio Porteña classic banner, Atmosphere tag,
 *   Settings button (⚙️), and optional live FPS counter.
 */
export class HUD {
  constructor(uiRoot, minimapData, onOpenSettings = null) {
    this.uiRoot = uiRoot;
    this.minimapData = minimapData;
    this.onOpenSettings = onOpenSettings;
    this.gps = new StreetGPS();

    this.gameMinutes = 22 * 60 + 45;
    this.radioBannerTimer = 0;
    this.showFps = false;
    this._fpsFrames = 0;
    this._fpsAccum = 0;
    this._lastFps = 60;

    // Dirty-check cache (follows web-hud-controls skill: avoid redundant DOM writes!)
    this._cache = {};

    this._buildDOM();
    this._prerenderMapCanvas();
  }

  _setTextIfChanged(key, el, val) {
    if (this._cache[key] !== val) {
      this._cache[key] = val;
      el.textContent = val;
    }
  }

  _buildDOM() {
    this.wrapper = document.createElement('div');
    this.wrapper.className = 'hud-wrapper';
    this.wrapper.innerHTML = `
      <div class="hud-damage-flash" id="hud-damage"></div>

      <div class="hud-top-left">
        <div class="hud-top-left-bar">
          <div class="hud-district" id="hud-district">BARRIO BOEDO / EL GALPÓN</div>
          <button class="hud-settings-btn" id="hud-settings-btn" title="Ajustes y Mapa (ESC)">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1-2 2-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21h-3v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1-2-2 .1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3v-3h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1 2-2 .1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3h3v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1 2 2-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21v3h-.2a1.7 1.7 0 0 0-1.5 1z"></path>
            </svg>
            PAUSA (ESC)
          </button>
        </div>
        <div class="hud-atmosphere-tag" id="hud-atmo">NOCHE · LLOVIZNA</div>
        <div class="hud-fps" id="hud-fps">60 FPS</div>
        <div class="hud-mission-box visible" id="hud-mission-box">
          <div class="hud-mission-title" id="hud-mission-title">MISIÓN</div>
          <div class="hud-mission-obj" id="hud-mission-obj">...</div>
          <div class="hud-mission-meta">
            <span class="hud-mission-dist" id="hud-mission-dist"></span>
            <span class="hud-mission-timer" id="hud-mission-timer"></span>
          </div>
        </div>
        <div class="hud-controls-hint">
          <b>WASD</b> Mover · <b>SHIFT</b> Correr/Nitro · <b>CTRL</b> Agacharse · <b>C</b> Esquivar · <b>CLICK DER</b> Apuntar · <b>R</b> Recargar/Radio · <b>F/E</b> Auto/Entrar
        </div>
      </div>

      <div class="hud-radio-banner" id="hud-radio-banner">
        <div class="hud-radio-name" id="hud-radio-name">TANGO NOIR</div>
        <div class="hud-radio-freq" id="hud-radio-freq">98.3 FM</div>
      </div>

      <div class="hud-top-right">
        <div class="hud-row">
          <div class="hud-clock" id="hud-clock">22:45</div>
          <div class="hud-money" id="hud-money">$000000</div>
        </div>
        <div class="hud-bars">
          <div class="hud-bar-row">
            <span class="hud-bar-label">SALUD</span>
            <div class="hud-bar-track"><div class="hud-bar-fill health" id="hud-hp-fill" style="width:100%"></div></div>
            <span class="hud-bar-val" id="hud-hp-val">100</span>
          </div>
          <div class="hud-bar-row">
            <span class="hud-bar-label">CHALECO</span>
            <div class="hud-bar-track"><div class="hud-bar-fill armor" id="hud-armor-fill" style="width:50%"></div></div>
            <span class="hud-bar-val" id="hud-armor-val">50</span>
          </div>
        </div>
        <div class="hud-weapon-box">
          <span class="hud-weapon-name" id="hud-weapon-name">PISTOLA 9MM</span>
          <span class="hud-weapon-ammo">[1 / 2]</span>
        </div>
        <div class="hud-wanted" id="hud-wanted">
          <span class="wanted-star">★</span>
          <span class="wanted-star">★</span>
          <span class="wanted-star">★</span>
          <span class="wanted-star">★</span>
          <span class="wanted-star">★</span>
        </div>
      </div>

      <div class="hud-minimap-wrap">
        <canvas id="minimap-canvas" width="196" height="196"></canvas>
        <div class="minimap-north">N</div>
      </div>

      <div class="hud-vehicle-panel" id="hud-veh-panel">
        <div class="hud-veh-name" id="hud-veh-name">TAXI PORTEÑO</div>
        <div class="hud-veh-speed"><span id="hud-veh-kmh" style="font-size:26px;color:#fff">0</span> <span>KM/H</span></div>
        <div class="hud-veh-bar-label">CARROCERÍA</div>
        <div class="hud-veh-hp-track"><div class="hud-veh-hp-fill" id="hud-veh-hp"></div></div>
        <div class="hud-veh-bar-label">NITRO (SHIFT)</div>
        <div class="hud-veh-hp-track"><div class="hud-veh-nitro-fill" id="hud-veh-nitro"></div></div>
      </div>

      <div class="hud-crosshair" id="hud-crosshair">
        <span class="ch-dot"></span>
        <span class="ch-prong ch-top"></span>
        <span class="ch-prong ch-bottom"></span>
        <span class="ch-prong ch-left"></span>
        <span class="ch-prong ch-right"></span>
        <span class="ch-ring"></span>
        <div class="ch-hitmarker" id="hud-hitmarker"></div>
        <div class="ch-reload-track" id="hud-ch-reload"><div class="ch-reload-fill" id="hud-ch-reload-fill"></div></div>
      </div>
      <div class="hud-arrest-bar" id="hud-arrest-bar">
        <div class="hud-arrest-label">¡ALTO! FPF — ARRESTANDO...</div>
        <div class="hud-arrest-track"><div class="hud-arrest-fill" id="hud-arrest-fill"></div></div>
      </div>
      <div class="hud-interact-prompt" id="hud-interact"></div>
      <div class="hud-subtitle" id="hud-subtitle"></div>

      <div class="hud-banner" id="hud-banner">
        <div class="hud-banner-title" id="hud-banner-title"></div>
        <div class="hud-banner-sub" id="hud-banner-sub"></div>
      </div>
    `;
    this.uiRoot.appendChild(this.wrapper);

    this.elDamage = this.wrapper.querySelector('#hud-damage');
    this.elDistrict = this.wrapper.querySelector('#hud-district');
    this.elAtmo = this.wrapper.querySelector('#hud-atmo');
    this.elFps = this.wrapper.querySelector('#hud-fps');
    this.elMissionTitle = this.wrapper.querySelector('#hud-mission-title');
    this.elMissionObj = this.wrapper.querySelector('#hud-mission-obj');
    this.elMissionDist = this.wrapper.querySelector('#hud-mission-dist');
    this.elMissionTimer = this.wrapper.querySelector('#hud-mission-timer');
    this.elRadioBanner = this.wrapper.querySelector('#hud-radio-banner');
    this.elRadioName = this.wrapper.querySelector('#hud-radio-name');
    this.elRadioFreq = this.wrapper.querySelector('#hud-radio-freq');
    this.elClock = this.wrapper.querySelector('#hud-clock');
    this.elMoney = this.wrapper.querySelector('#hud-money');
    this.elHpFill = this.wrapper.querySelector('#hud-hp-fill');
    this.elHpVal = this.wrapper.querySelector('#hud-hp-val');
    this.elArmorFill = this.wrapper.querySelector('#hud-armor-fill');
    this.elArmorVal = this.wrapper.querySelector('#hud-armor-val');
    this.elWeaponName = this.wrapper.querySelector('#hud-weapon-name');
    this.elWeaponAmmo = this.wrapper.querySelector('.hud-weapon-ammo');
    this.elStars = Array.from(this.wrapper.querySelectorAll('.wanted-star'));
    this.elVehPanel = this.wrapper.querySelector('#hud-veh-panel');
    this.elVehName = this.wrapper.querySelector('#hud-veh-name');
    this.elVehKmh = this.wrapper.querySelector('#hud-veh-kmh');
    this.elVehHp = this.wrapper.querySelector('#hud-veh-hp');
    this.elVehNitro = this.wrapper.querySelector('#hud-veh-nitro');
    this.elCrosshair = this.wrapper.querySelector('#hud-crosshair');
    this.elHitmarker = this.wrapper.querySelector('#hud-hitmarker');
    this.elChReload = this.wrapper.querySelector('#hud-ch-reload');
    this.elChReloadFill = this.wrapper.querySelector('#hud-ch-reload-fill');
    this.elArrestBar = this.wrapper.querySelector('#hud-arrest-bar');
    this.elArrestFill = this.wrapper.querySelector('#hud-arrest-fill');
    this.elInteract = this.wrapper.querySelector('#hud-interact');
    this.elSubtitle = this.wrapper.querySelector('#hud-subtitle');
    this.elBanner = this.wrapper.querySelector('#hud-banner');
    this.elBannerTitle = this.wrapper.querySelector('#hud-banner-title');
    this.elBannerSub = this.wrapper.querySelector('#hud-banner-sub');

    this.wrapper.querySelector('#hud-settings-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.onOpenSettings) this.onOpenSettings();
    });

    this.minimapCanvas = this.wrapper.querySelector('#minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
  }

  _prerenderMapCanvas() {
    const size = 512;
    this.mapCanvas = document.createElement('canvas');
    this.mapCanvas.width = size;
    this.mapCanvas.height = size;
    const ctx = this.mapCanvas.getContext('2d');

    const md = this.minimapData;
    const span = md.worldMax - md.worldMin;
    const toMap = (v) => ((v - md.worldMin) / span) * size;
    const scale = size / span;

    ctx.fillStyle = '#1b2029';
    ctx.fillRect(0, 0, size, size);

    for (const b of md.blocks) {
      let col = '#2a313d';
      if (b.type === 'park') col = '#1f3b26';
      else if (b.type === 'residencial') col = '#253830';
      else if (b.type === 'campo' || b.type === 'estancia') col = '#2b3d22';
      else if (b.type === 'puerto' || b.type === 'puerto_dock') col = '#2c2f36';
      else if (b.type === 'garage') col = '#403824';
      else if (b.type === 'hospital') col = '#2a3d4c';
      else if (b.type === 'comisaria') col = '#1d2d4a';
      else if (b.type === 'callejon') col = '#3d2528';
      ctx.fillStyle = col;
      ctx.fillRect(toMap(b.minX), toMap(b.minZ), b.w * scale, b.d * scale);
    }

    ctx.fillStyle = '#12161e';
    for (const bld of md.buildings) {
      ctx.fillRect(toMap(bld.x), toMap(bld.z), bld.w * scale, bld.d * scale);
    }

    ctx.strokeStyle = 'rgba(242, 193, 78, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toMap(0), 0);
    ctx.lineTo(toMap(0), size);
    ctx.moveTo(0, toMap(0));
    ctx.lineTo(size, toMap(0));
    ctx.stroke();

    ctx.fillStyle = '#e8e4d5';
    ctx.fillRect(toMap(-5), toMap(-5), 10 * scale, 10 * scale);

    ctx.fillStyle = '#0e2842';
    ctx.fillRect(size - 8, 0, 8, size);
  }

  setVisible(visible) {
    this.wrapper.classList.toggle('active', visible);
  }

  setFpsVisible(flag) {
    this.showFps = flag;
    this.elFps.classList.toggle('visible', flag);
  }

  showRadioBanner(station) {
    this.elRadioName.textContent = station.name;
    this.elRadioFreq.textContent = station.freq;
    this.elRadioBanner.classList.add('visible');
    this.radioBannerTimer = 2.8;
  }

  showSubtitle(speaker, text) {
    this.elSubtitle.innerHTML = `<span class="speaker">${speaker}</span>${text}`;
    this.elSubtitle.classList.add('visible');
  }

  hideSubtitle() {
    this.elSubtitle.classList.remove('visible');
  }

  showBanner(title, sub, isFail = false) {
    this.elBannerTitle.textContent = title;
    this.elBannerSub.textContent = sub;
    this.elBanner.classList.toggle('fail', isFail);
    this.elBanner.classList.add('visible');
  }

  hideBanner() {
    this.elBanner.classList.remove('visible');
  }

  update(dt, state) {
    const {
      player,
      weapon,
      police,
      missionManager,
      activities,
      interiors,
      subway,
      streetLife,
      streamingStats,
      vehicles,
      npcManager,
      nearbyVehicle,
      atmosphereLabel,
      muted
    } = state;

    // Optional live FPS + Zone Chunk Streaming telemetry
    this._fpsFrames++;
    this._fpsAccum += dt;
    if (this._fpsAccum >= 0.5) {
      this._lastFps = Math.round(this._fpsFrames / this._fpsAccum);
      this._fpsFrames = 0;
      this._fpsAccum = 0;
      if (this.showFps) {
        const zInfo = streamingStats ? ` · ZONA ${streamingStats.zoneLabel} · CHUNKS ${streamingStats.loaded}/${streamingStats.total}` : '';
        this._setTextIfChanged('fps', this.elFps, `${this._lastFps} FPS${zInfo}`);
      }
    }

    if (this.radioBannerTimer > 0) {
      this.radioBannerTimer -= dt;
      if (this.radioBannerTimer <= 0) {
        this.elRadioBanner.classList.remove('visible');
      }
    }

    // Clock & Money
    this.gameMinutes = (this.gameMinutes + dt * 0.8) % (24 * 60);
    const hh = String(Math.floor(this.gameMinutes / 60)).padStart(2, '0');
    const mm = String(Math.floor(this.gameMinutes % 60)).padStart(2, '0');
    this._setTextIfChanged('clock', this.elClock, `${hh}:${mm}`);
    this._setTextIfChanged('money', this.elMoney, `$${String(Math.floor(player.money)).padStart(6, '0')}`);

    // Health & Armor
    const hp = Math.ceil(player.health);
    const ar = Math.ceil(player.armor);
    if (this._cache.hp !== hp) {
      this._cache.hp = hp;
      this.elHpFill.style.width = `${(hp / player.maxHealth) * 100}%`;
      this.elHpVal.textContent = String(hp);
    }
    if (this._cache.ar !== ar) {
      this._cache.ar = ar;
      this.elArmorFill.style.width = `${(ar / player.maxArmor) * 100}%`;
      this.elArmorVal.textContent = String(ar);
    }

    this.elDamage.style.opacity = String(player.damageFlash * 0.85);
    this._setTextIfChanged('weapon', this.elWeaponName, weapon.current.name);
    const ammoText = weapon.current.isMelee
      ? 'GOLPE [CLICK / V]  [0-5]'
      : weapon.reloading
        ? 'RECARGANDO...'
        : `${weapon.getCurrentAmmo()} / ${weapon.getCurrentMagSize()}  [0-5]`;
    this._setTextIfChanged('wKeys', this.elWeaponAmmo, ammoText);

    const isUnderground = !!(subway && subway.isUnderground);
    const showReticle = !!player.isAiming && !player.inVehicle && !player.vehicleAnim && player.alive && !interiors.isIndoors() && !isUnderground && !police.arrestSequence;
    this.elCrosshair.classList.toggle('visible', showReticle);
    if (showReticle) {
      const wId = weapon.current.id;
      const baseGap = wId === 'shotgun' ? 15 : wId === 'smg' ? 10 : wId === 'fal' ? 7 : 8;
      const moveAdd = player.isMoving ? (player.isSprinting ? 7 : 3.5) : 0;
      const crouchSub = player.isCrouching ? -2.5 : 0;
      const adsMult = player.isAiming ? 0.56 : 1.0;
      const gapPx = Math.max(3, (baseGap + moveAdd + crouchSub + weapon.crosshairBloom * 14) * adsMult);

      this.elCrosshair.style.setProperty('--ch-gap', `${gapPx.toFixed(1)}px`);
      this.elCrosshair.classList.toggle('ads', !!player.isAiming);
      this.elCrosshair.classList.toggle('shotgun', wId === 'shotgun');
      this.elCrosshair.classList.toggle('throwable', wId === 'molotov');
      this.elCrosshair.classList.toggle('target-enemy', weapon.aimTargetType === 'enemy');

      const hitVis = weapon.hitmarkerTimer > 0;
      this.elHitmarker.classList.toggle('visible', hitVis);
      this.elHitmarker.classList.toggle('kill', hitVis && weapon.hitmarkerKill);
      this.elHitmarker.classList.toggle('crit', hitVis && weapon.hitmarkerCrit && !weapon.hitmarkerKill);

      this.elChReload.classList.toggle('visible', weapon.reloading);
      if (weapon.reloading) {
        this.elChReloadFill.style.width = `${Math.round(weapon.getReloadProgress() * 100)}%`;
      }
    }

    // On-foot police arrest progress warning bar + cuffing animation banner
    const bustPct = Math.round((police.bustedProgress || 0) * 100);
    const showArrest = (bustPct > 4 || !!police.arrestSequence) && !interiors.isIndoors();
    this.elArrestBar.classList.toggle('visible', showArrest);
    if (showArrest) {
      this.elArrestFill.style.width = `${police.arrestSequence ? 100 : bustPct}%`;
      const lbl = this.elArrestBar.querySelector('.hud-arrest-label');
      if (lbl) {
        lbl.textContent = police.arrestSequence
          ? '¡ALTO! QUEDÁS DETENIDO — ESPOSANDO...'
          : '¡ALTO! FPF — ARRESTANDO...';
      }
    }

    // Wanted Stars: solid when spotted by Police, rapidly blinking when EVADING!
    const starStateKey = `${police.wantedStars}_${police.isEvading ? 'ev' : 'sp'}`;
    if (this._cache.stars !== starStateKey) {
      this._cache.stars = starStateKey;
      for (let i = 0; i < 5; i++) {
        const active = i < police.wantedStars;
        this.elStars[i].classList.toggle('active', active);
        this.elStars[i].classList.toggle('flashing', active && police.isEvading);
      }
    }

    const districtLabel = isUnderground
      ? `SUBTE LÍNEA B · ${subway.activeStation ? subway.activeStation.name : 'EN TÚNEL'}`
      : interiors.isIndoors()
        ? interiors.activeVenue.name
        : getDistrictName(player.x, player.z);
    this._setTextIfChanged('district', this.elDistrict, districtLabel);
    this._setTextIfChanged('atmo', this.elAtmo, `${atmosphereLabel}${muted ? ' · SILENCIADO' : ''}`);

    // Objective Card: prioritize active Taxi fare if in Taxi Mode, else Mission
    const taxiInfo = activities.getTaxiObjectiveInfo();
    let activeWaypoints = missionManager.getMinimapWaypoints();
    if (taxiInfo) {
      this._setTextIfChanged('mTitle', this.elMissionTitle, taxiInfo.title);
      this._setTextIfChanged('mObj', this.elMissionObj, taxiInfo.objective);
      const sec = Math.max(0, Math.ceil(taxiInfo.timer));
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      this._setTextIfChanged('mTimer', this.elMissionTimer, `TIEMPO: ${m}:${s}`);
      this.elMissionTimer.classList.add('visible');
      const twp = activities.getTaxiWaypoint();
      if (twp) activeWaypoints = [twp];
    } else {
      this._setTextIfChanged('mTitle', this.elMissionTitle, missionManager.activeTitle);
      this._setTextIfChanged('mObj', this.elMissionObj, missionManager.activeObjectiveText);
      if (missionManager.isTimed && missionManager.state === 'active') {
        const sec = Math.max(0, Math.ceil(missionManager.timer));
        const m = String(Math.floor(sec / 60)).padStart(2, '0');
        const s = String(sec % 60).padStart(2, '0');
        this._setTextIfChanged('mTimer', this.elMissionTimer, `TIEMPO: ${m}:${s}`);
        this.elMissionTimer.classList.add('visible');
      } else {
        this.elMissionTimer.classList.remove('visible');
      }
    }

    // Compute real street-following GPS routes for active waypoints
    const routes = [];
    let primaryDist = null;
    for (let i = 0; i < activeWaypoints.length; i++) {
      const wp = activeWaypoints[i];
      const r = this.gps.computeRoute(player.x, player.z, wp.x, wp.z);
      routes.push({ wp, points: r.points.slice() });
      if (primaryDist === null || r.distanceMeters < primaryDist) {
        primaryDist = r.distanceMeters;
      }
    }

    if (primaryDist !== null) {
      this._setTextIfChanged('mDist', this.elMissionDist, `GPS: ${primaryDist} m`);
      this.elMissionDist.classList.add('visible');
    } else {
      this.elMissionDist.classList.remove('visible');
    }

    // Contextual Prompts: Subte Underground > Indoor Shop > Burning Vehicle > Garage > Taxi > Subte Entrance > Door > Vehicle
    const subteUnderPrompt = isUnderground ? subway.getUndergroundPrompt(player) : null;
    const subteSurfacePrompt = !isUnderground && subway ? subway.getSurfacePrompt(player) : null;
    const indoorPrompt = interiors.getIndoorPrompt(player);
    const doorPrompt = interiors.getOutdoorDoorPrompt(player);
    const garagePrompt = activities.getGaragePromptText(player);
    if (subteUnderPrompt) {
      this.elVehPanel.classList.remove('visible');
      this._setTextIfChanged('interact', this.elInteract, subteUnderPrompt);
      this.elInteract.classList.add('visible');
    } else if (indoorPrompt) {
      this.elVehPanel.classList.remove('visible');
      this._setTextIfChanged('interact', this.elInteract, indoorPrompt);
      this.elInteract.classList.add('visible');
    } else if (player.inVehicle) {
      const v = player.inVehicle;
      this.elVehPanel.classList.add('visible');
      const vName = v.tuned ? `${v.spec.name} [TUNED]` : v.spec.name;
      this._setTextIfChanged('vName', this.elVehName, vName);
      this._setTextIfChanged('vKmh', this.elVehKmh, String(Math.round(Math.abs(v.speed) * 3.6)));
      const hpPct = Math.max(0, (v.hp / v.maxHp) * 100);
      this.elVehHp.style.width = `${hpPct}%`;
      this.elVehHp.style.background = v.isOnFire ? '#ff3b3b' : hpPct > 45 ? '#5cd67d' : hpPct > 22 ? '#f2c14e' : '#e84545';
      this.elVehNitro.style.width = `${v.nitro}%`;

      if (v.isOnFire && !v.exploded) {
        this._setTextIfChanged('interact', this.elInteract, '¡VEHÍCULO EN LLAMAS! BAJÁ YA [F / E]');
        this.elInteract.classList.add('visible');
      } else if (garagePrompt) {
        this._setTextIfChanged('interact', this.elInteract, garagePrompt);
        this.elInteract.classList.add('visible');
      } else if (v.type === 'firetruck') {
        this._setTextIfChanged('interact', this.elInteract, '[CLICK IZQ] DISPARAR CAÑÓN DE AGUA (BOMBEROS)');
        this.elInteract.classList.add('visible');
      } else if (v.type === 'taxi' && !activities.taxiActive && missionManager.state !== 'active') {
        this._setTextIfChanged('interact', this.elInteract, '[T] INICIAR MODO TAXISTA');
        this.elInteract.classList.add('visible');
      } else {
        this.elInteract.classList.remove('visible');
      }
    } else {
      this.elVehPanel.classList.remove('visible');
      if (subteSurfacePrompt) {
        this._setTextIfChanged('interact', this.elInteract, subteSurfacePrompt);
        this.elInteract.classList.add('visible');
      } else if (doorPrompt) {
        this._setTextIfChanged('interact', this.elInteract, doorPrompt);
        this.elInteract.classList.add('visible');
      } else if (streetLife && streetLife.getNearbyChoripanStand(player)) {
        const st = streetLife.getNearbyChoripanStand(player);
        this._setTextIfChanged('interact', this.elInteract, `[E] ${st.label.toUpperCase()} — CHORIPÁN ($250 · +40 SALUD)`);
        this.elInteract.classList.add('visible');
      } else if (nearbyVehicle) {
        this._setTextIfChanged('interact', this.elInteract, `[F / E] SUBIR A ${nearbyVehicle.spec.name}`);
        this.elInteract.classList.add('visible');
      } else {
        this.elInteract.classList.remove('visible');
      }
    }

    if (!interiors.isIndoors()) {
      this._renderMinimap(player, vehicles, npcManager, police, routes, interiors.venues, subway);
    }
  }

  _renderMinimap(player, vehicles, npcManager, police, routes, venues = [], subway = null) {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const md = this.minimapData;
    const span = md.worldMax - md.worldMin;
    const viewRange = 220;
    const pxPerMeter = w / viewRange;

    ctx.fillStyle = '#091522';
    ctx.fillRect(0, 0, w, h);

    const mapCenterX = subway && subway.isUnderground ? player.x : player.x;
    const mapCenterZ = subway && subway.isUnderground ? 18 : player.z;
    const worldToMiniX = (wx) => w * 0.5 + (wx - mapCenterX) * pxPerMeter;
    const worldToMiniY = (wz) => h * 0.5 + (wz - mapCenterZ) * pxPerMeter;

    const mapX = worldToMiniX(md.worldMin);
    const mapY = worldToMiniY(md.worldMin);
    const mapW = span * pxPerMeter;
    ctx.drawImage(this.mapCanvas, mapX, mapY, mapW, mapW);

    const riverX = worldToMiniX(md.worldMax);
    if (riverX < w) {
      ctx.fillStyle = '#0d263e';
      ctx.fillRect(riverX, 0, w - riverX, h);
    }

    // Subte Línea B underground rail line, 4 red 'B' stations & live moving Subte train!
    if (subway) {
      const subY = worldToMiniY(18);
      const sx0 = worldToMiniX(SUBWAY_STATIONS[0].x);
      const sx1 = worldToMiniX(SUBWAY_STATIONS[SUBWAY_STATIONS.length - 1].x);
      ctx.strokeStyle = 'rgba(210, 38, 46, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sx0, subY);
      ctx.lineTo(sx1, subY);
      ctx.stroke();

      ctx.font = 'bold 9px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < SUBWAY_STATIONS.length; i++) {
        const st = SUBWAY_STATIONS[i];
        const bx = worldToMiniX(st.surfaceX);
        const by = worldToMiniY(st.surfaceZ);
        if (bx < 4 || bx > w - 4 || by < 4 || by > h - 4) continue;
        ctx.fillStyle = '#b01c24';
        ctx.fillRect(bx - 5.5, by - 5.5, 11, 11);
        ctx.fillStyle = '#ffffff';
        ctx.fillText('B', bx, by + 0.5);
      }

      // Live Subte train blip gliding along Línea B!
      const tx = worldToMiniX(subway.trainX);
      if (tx >= 2 && tx <= w - 2 && subY >= 2 && subY <= h - 2) {
        ctx.fillStyle = '#ffdf4d';
        ctx.fillRect(tx - 6, subY - 2.5, 12, 5);
      }
    }

    // Real Street-Following GPS Polyline!
    for (let rIdx = 0; rIdx < routes.length; rIdx++) {
      const { wp, points } = routes[rIdx];
      if (points.length >= 2) {
        ctx.strokeStyle = wp.color;
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(worldToMiniX(points[0].x), worldToMiniY(points[0].z));
        for (let i = 1; i < points.length; i++) {
          ctx.lineTo(worldToMiniX(points[i].x), worldToMiniY(points[i].z));
        }
        ctx.stroke();
      }

      const tx = worldToMiniX(wp.x);
      const ty = worldToMiniY(wp.z);
      const clampedX = Math.max(8, Math.min(w - 8, tx));
      const clampedY = Math.max(8, Math.min(h - 8, ty));
      ctx.fillStyle = wp.color;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Vehicles on radar
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.exploded || v === player.inVehicle) continue;
      const vx = worldToMiniX(v.x);
      const vy = worldToMiniY(v.z);
      if (vx < 2 || vx > w - 2 || vy < 2 || vy > h - 2) continue;

      if (v.isPolice && police.wantedStars > 0) {
        const blink = Math.floor(performance.now() / 160) % 2 === 0;
        ctx.fillStyle = blink ? '#ff3b3b' : '#3b9eff';
        ctx.fillRect(vx - 3, vy - 3, 6, 6);
      } else if (v.type === 'ambulance') {
        ctx.fillStyle = '#26e88a';
        ctx.fillRect(vx - 3, vy - 3, 6, 6);
      } else if (v.type === 'firetruck') {
        ctx.fillStyle = '#ff442b';
        ctx.fillRect(vx - 3.5, vy - 3.5, 7, 7);
      } else if (v.type === 'colectivo') {
        ctx.fillStyle = '#ff6b4a';
        ctx.fillRect(vx - 3, vy - 3, 6, 6);
      } else if (v.missionTag) {
        ctx.fillStyle = '#4da6ff';
        ctx.fillRect(vx - 3.5, vy - 3.5, 7, 7);
      } else {
        ctx.fillStyle = v.type === 'taxi' ? '#e5bd2e' : '#8592a6';
        ctx.fillRect(vx - 2, vy - 2, 4, 4);
      }
    }

    // Shops & Properties icons on Minimap ($, A, P, H)
    ctx.font = 'bold 10px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < venues.length; i++) {
      const vn = venues[i];
      const vx = worldToMiniX(vn.doorX);
      const vy = worldToMiniY(vn.doorZ);
      if (vx < 6 || vx > w - 6 || vy < 6 || vy > h - 6) continue;
      ctx.fillStyle = '#090d14';
      ctx.fillRect(vx - 6, vy - 6, 12, 12);
      ctx.strokeStyle = vn.owned ? vn.mapColor : '#5cd67d';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(vx - 6, vy - 6, 12, 12);
      ctx.fillStyle = vn.owned ? vn.mapColor : '#5cd67d';
      ctx.fillText(vn.mapIcon, vx, vy + 0.5);
    }

    // Hospital SAME (+) and Comisaría 1ª (P) icons on Minimap!
    const civicIcons = [
      { x: LANDMARKS.HOSPITAL.x, z: LANDMARKS.HOSPITAL.z, label: '+', color: '#ff4a4a' },
      { x: LANDMARKS.COMISARIA.x, z: LANDMARKS.COMISARIA.z, label: 'P', color: '#4da6ff' }
    ];
    for (const ci of civicIcons) {
      const ix = worldToMiniX(ci.x);
      const iy = worldToMiniY(ci.z);
      if (ix < 6 || ix > w - 6 || iy < 6 || iy > h - 6) continue;
      ctx.fillStyle = '#090d14';
      ctx.fillRect(ix - 6.5, iy - 6.5, 13, 13);
      ctx.strokeStyle = ci.color;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(ix - 6.5, iy - 6.5, 13, 13);
      ctx.fillStyle = ci.color;
      ctx.fillText(ci.label, ix, iy + 0.5);
    }

    // On-foot FPF Officers on Minimap (flashing red/blue dots)
    const copBlink = Math.floor(performance.now() / 160) % 2 === 0;
    for (let i = 0; i < police.officers.length; i++) {
      const cop = police.officers[i];
      if (!cop.alive) continue;
      const cx = worldToMiniX(cop.x);
      const cy = worldToMiniY(cop.z);
      if (cx < 4 || cx > w - 4 || cy < 4 || cy > h - 4) continue;
      ctx.fillStyle = copBlink ? '#3b9eff' : '#ff3b3b';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hostiles
    for (let i = 0; i < npcManager.hostiles.length; i++) {
      const e = npcManager.hostiles[i];
      if (!e.alive) continue;
      const ex = Math.max(6, Math.min(w - 6, worldToMiniX(e.x)));
      const ey = Math.max(6, Math.min(h - 6, worldToMiniY(e.z)));
      ctx.fillStyle = '#ff3030';
      ctx.beginPath();
      ctx.arc(ex, ey, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player arrow
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(-player.yaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
