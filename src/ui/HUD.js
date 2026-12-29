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
    this.subtitleTimer = 0;
    this._minimapAccum = 0.05;
    this._minimapRange = 220;
    this._cachedRoutes = [];
    this._cachedPrimaryDist = null;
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
        <div class="hud-controls-hint" id="hud-controls-hint">
          <b>WASD</b> Mover · <b>SHIFT</b> Correr · <b>CTRL</b> Agacharse · <b>C</b> Rodar · <b>Click Der</b> Apuntar · <b>V</b> Golpe · <b>F</b> Subir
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
          <div class="hud-bar-row" id="hud-stamina-row" style="opacity:0;max-height:0;margin-top:-5px;overflow:hidden;transition:opacity 0.22s ease,max-height 0.22s ease,margin-top 0.22s ease;">
            <span class="hud-bar-label" style="font-size:10px;letter-spacing:1px;color:#a8c6d8;">ENERGÍA</span>
            <div class="hud-bar-track" style="height:6px;"><div class="hud-bar-fill" id="hud-stamina-fill" style="width:100%;background:linear-gradient(90deg,#f2c14e 0%,#52e5ff 100%);"></div></div>
            <span class="hud-bar-val" id="hud-stamina-val" style="font-size:11px;color:#a8c6d8;">100</span>
          </div>
        </div>
        <div class="hud-weapon-box">
          <div class="hud-weapon-top">
            <span class="hud-weapon-name" id="hud-weapon-name">PISTOLA 9MM</span>
            <span class="hud-weapon-ammo">[1 / 2]</span>
          </div>
          <div class="hud-weapon-strip" id="hud-weapon-strip">
            <span class="w-slot" data-w="fists">0</span>
            <span class="w-slot" data-w="pistol">1</span>
            <span class="w-slot" data-w="smg">2</span>
            <span class="w-slot" data-w="shotgun">3</span>
            <span class="w-slot" data-w="fal">4</span>
            <span class="w-slot" data-w="molotov">5</span>
          </div>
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
        <div class="hud-tacho-wrap">
          <svg class="hud-tacho-svg" viewBox="0 0 200 200" width="184" height="184" aria-hidden="true">
            <defs>
              <radialGradient id="tachoFaceGrad" cx="50%" cy="46%" r="54%">
                <stop offset="0%" stop-color="#18202c"/>
                <stop offset="72%" stop-color="#0a0e15"/>
                <stop offset="100%" stop-color="#05070b"/>
              </radialGradient>
              <linearGradient id="tachoRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#6c7a8e"/>
                <stop offset="50%" stop-color="#222a36"/>
                <stop offset="100%" stop-color="#536073"/>
              </linearGradient>
            </defs>
            <circle cx="100" cy="100" r="95" fill="url(#tachoFaceGrad)" stroke="url(#tachoRimGrad)" stroke-width="5"/>
            <circle cx="100" cy="100" r="88" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
            <!-- Background track arc (-130deg to +130deg) -->
            <path d="M 38.7 151.4 A 80 80 0 1 1 161.3 151.4" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="6" stroke-linecap="round"/>
            <!-- Redline zone arc (5.8 to 7.0 x1000 RPM) -->
            <path d="M 164.6 52.8 A 80 80 0 0 1 161.3 151.4" fill="none" stroke="#ff2e2e" stroke-width="6.5" stroke-linecap="round" opacity="0.92"/>
            <!-- Major tick marks 0..7 -->
            <g class="tacho-ticks" stroke="#d8e4f5" stroke-width="2.2" stroke-linecap="round">
              <line x1="38.7" y1="151.4" x2="47.9" y2="143.7"/>
              <line x1="22.0" y1="117.8" x2="33.7" y2="115.1"/>
              <line x1="27.9" y1="65.3" x2="38.7" y2="70.5"/>
              <line x1="65.3" y1="27.9" x2="70.5" y2="38.7"/>
              <line x1="117.8" y1="22.0" x2="115.1" y2="33.7"/>
              <line x1="162.5" y1="50.0" x2="153.1" y2="57.5"/>
              <line x1="178.0" y1="100.0" x2="166.0" y2="100.0" stroke="#ff4a4a"/>
              <line x1="161.3" y1="151.4" x2="152.1" y2="143.7" stroke="#ff2e2e"/>
            </g>
            <!-- RPM Numbers 0..7 -->
            <g class="tacho-nums" fill="#c8d6ea" font-family="Bebas Neue, Arial, sans-serif" font-size="16" text-anchor="middle">
              <text x="54" y="142">0</text>
              <text x="41" y="114">1</text>
              <text x="46" y="77">2</text>
              <text x="74" y="49">3</text>
              <text x="112" y="45">4</text>
              <text x="145" y="65">5</text>
              <text x="157" y="105" fill="#ff5555">6</text>
              <text x="145" y="141" fill="#ff2e2e">7</text>
            </g>
            <text x="100" y="67" fill="#6f839c" font-family="Barlow Condensed, Arial, sans-serif" font-size="9.5" font-weight="700" letter-spacing="1.2" text-anchor="middle">×1000 RPM</text>
          </svg>
          <div class="hud-shift-led" id="hud-shift-led"></div>
          <div class="hud-tacho-needle" id="hud-tacho-needle"></div>
          <div class="hud-tacho-cap"></div>
          <div class="hud-tacho-lcd">
            <span class="hud-veh-gear" id="hud-veh-gear">N</span>
            <div class="hud-veh-speed"><span id="hud-veh-kmh">0</span><small>KM/H</small></div>
          </div>
        </div>
        <div class="hud-veh-meta">
          <div class="hud-veh-name" id="hud-veh-name">TAXI PORTEÑO</div>
          <div class="hud-veh-bars-row">
            <div class="hud-veh-bar-col">
              <div class="hud-veh-bar-label">CHAPA</div>
              <div class="hud-veh-hp-track"><div class="hud-veh-hp-fill" id="hud-veh-hp"></div></div>
            </div>
            <div class="hud-veh-bar-col">
              <div class="hud-veh-bar-label">NITRO</div>
              <div class="hud-veh-hp-track"><div class="hud-veh-nitro-fill" id="hud-veh-nitro"></div></div>
            </div>
          </div>
        </div>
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
    this.elStaminaRow = this.wrapper.querySelector('#hud-stamina-row');
    this.elStaminaFill = this.wrapper.querySelector('#hud-stamina-fill');
    this.elStaminaVal = this.wrapper.querySelector('#hud-stamina-val');
    this.elWeaponName = this.wrapper.querySelector('#hud-weapon-name');
    this.elWeaponAmmo = this.wrapper.querySelector('.hud-weapon-ammo');
    this.elWeaponSlots = Array.from(this.wrapper.querySelectorAll('#hud-weapon-strip .w-slot'));
    this.elControlsHint = this.wrapper.querySelector('#hud-controls-hint');
    this.elStars = Array.from(this.wrapper.querySelectorAll('.wanted-star'));
    this.elVehPanel = this.wrapper.querySelector('#hud-veh-panel');
    this.elVehName = this.wrapper.querySelector('#hud-veh-name');
    this.elVehGear = this.wrapper.querySelector('#hud-veh-gear');
    this.elVehKmh = this.wrapper.querySelector('#hud-veh-kmh');
    this.elTachoNeedle = this.wrapper.querySelector('#hud-tacho-needle');
    this.elShiftLed = this.wrapper.querySelector('#hud-shift-led');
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

  showSubtitle(speaker, text, duration = 5.5) {
    this.elSubtitle.innerHTML = `<span class="speaker">${speaker}</span>${text}`;
    this.elSubtitle.classList.add('visible');
    this.subtitleTimer = duration;
  }

  hideSubtitle() {
    this.subtitleTimer = 0;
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
      muted,
      customGpsPin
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

    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) {
        this.elSubtitle.classList.remove('visible');
      }
    }

    // Clock synced with Engine.cyclePhase (0.0 = 19:00 Atardecer -> 0.5 = 01:00 Noche -> 0.88 = 05:33 Madrugada)
    if (typeof state.cyclePhase === 'number') {
      this.gameMinutes = (19 * 60 + state.cyclePhase * 12 * 60) % (24 * 60);
    } else {
      this.gameMinutes = (this.gameMinutes + dt * 0.8) % (24 * 60);
    }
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

    // Compact Stamina Bar (dirty-checked, auto-hides when >= 99)
    const stam = Math.round(player.stamina ?? 100);
    const stamMax = player.maxStamina || 100;
    const stamExhausted = !!player.staminaExhausted;
    const stamVisible = stam < 99;
    if (this._cache.stamVis !== stamVisible) {
      this._cache.stamVis = stamVisible;
      this.elStaminaRow.style.opacity = stamVisible ? '1' : '0';
      this.elStaminaRow.style.maxHeight = stamVisible ? '14px' : '0';
      this.elStaminaRow.style.marginTop = stamVisible ? '0' : '-5px';
    }
    if (this._cache.stam !== stam) {
      this._cache.stam = stam;
      this.elStaminaFill.style.width = `${Math.max(0, Math.min(100, (stam / stamMax) * 100))}%`;
      this.elStaminaVal.textContent = String(stam);
    }
    if (this._cache.stamEx !== stamExhausted) {
      this._cache.stamEx = stamExhausted;
      this.elStaminaFill.style.background = stamExhausted
        ? 'linear-gradient(90deg, #b83824 0%, #e06a2b 100%)'
        : 'linear-gradient(90deg, #f2c14e 0%, #52e5ff 100%)';
    }

    this.elDamage.style.opacity = String(player.damageFlash * 0.85);
    this._setTextIfChanged('weapon', this.elWeaponName, weapon.current.name);
    const resAmmo = weapon.getCurrentReserveAmmo ? weapon.getCurrentReserveAmmo() : weapon.getCurrentMagSize();
    const ammoText = weapon.current.isMelee
      ? 'GOLPE [CLICK / V]'
      : weapon.reloading
        ? 'RECARGANDO...'
        : `${weapon.getCurrentAmmo()} / ${Number.isFinite(resAmmo) ? resAmmo : '∞'}`;
    this._setTextIfChanged('wKeys', this.elWeaponAmmo, ammoText);

    // Compact Weapon Strip (0-5) — dirty-checked
    const wStripKey = `${weapon.current.id}_${weapon.shotgunUnlocked ? 1 : 0}`;
    if (this._cache.wStrip !== wStripKey) {
      this._cache.wStrip = wStripKey;
      for (let i = 0; i < this.elWeaponSlots.length; i++) {
        const slot = this.elWeaponSlots[i];
        const wId = slot.dataset.w;
        slot.classList.toggle('active', wId === weapon.current.id);
        slot.classList.toggle('locked', wId === 'shotgun' && !weapon.shotgunUnlocked);
      }
    }

    // Contextual Controls Hint (on-foot vs vehicle) — dirty-checked
    const ctrlMode = player.inVehicle ? 'veh' : 'foot';
    if (this._cache.ctrlMode !== ctrlMode) {
      this._cache.ctrlMode = ctrlMode;
      this.elControlsHint.innerHTML =
        ctrlMode === 'veh'
          ? '<b>WASD</b> Conducir · <b>SPACE</b> Freno mano · <b>SHIFT</b> Nitro · <b>H</b> Bocina/Sirena · <b>T</b> Servicio · <b>R</b> Radio · <b>F</b> Bajar/Saltar'
          : '<b>WASD</b> Mover · <b>SHIFT</b> Correr · <b>CTRL</b> Agacharse · <b>C</b> Rodar · <b>Click Der</b> Apuntar · <b>V</b> Golpe · <b>F</b> Subir';
    }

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

    // Smooth dynamic minimap zoom (220m at rest -> 310m at high speed)
    const speedKmh = player.inVehicle ? Math.abs(player.inVehicle.speed) * 3.6 : 0;
    const targetRange = 220 + Math.min(1, speedKmh / 110) * 90;
    this._minimapRange += (targetRange - this._minimapRange) * Math.min(1, dt * 3.2);

    // Custom GPS Pin when no mission/service is active
    const useCustomPin = !!(customGpsPin && !taxiInfo && missionManager.state !== 'active');
    if (useCustomPin) {
      activeWaypoints = [
        ...activeWaypoints,
        { x: customGpsPin.x, z: customGpsPin.z, color: '#38f0ff', isCustomPin: true }
      ];
    }

    // Compute real street-following GPS routes & redraw 2D Minimap at 20 Hz (cuts HUD CPU by 66%!)
    this._minimapAccum += dt;
    const shouldUpdateMap = this._minimapAccum >= 0.05;
    if (shouldUpdateMap) {
      this._minimapAccum = 0;
      const routes = [];
      let primaryDist = null;
      let customPinDist = null;
      for (let i = 0; i < activeWaypoints.length; i++) {
        const wp = activeWaypoints[i];
        if (wp.isNext) {
          routes.push({ wp, points: [] });
          continue;
        }
        const r = this.gps.computeRoute(player.x, player.z, wp.x, wp.z);
        routes.push({ wp, points: r.points.slice() });
        if (wp.isCustomPin) {
          customPinDist = r.distanceMeters;
        } else if (primaryDist === null || r.distanceMeters < primaryDist) {
          primaryDist = r.distanceMeters;
        }
      }
      this._cachedRoutes = routes;
      this._cachedPrimaryDist = customPinDist !== null ? customPinDist : primaryDist;
    }

    const routes = this._cachedRoutes;
    const primaryDist = this._cachedPrimaryDist;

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

      // 5-Gear + RPM Tachometer (reads Vehicle.gear / Vehicle.rpm when present, with smooth fallback)
      let gearLabel = 'N';
      let rpmNorm = 0.12;
      if (v.gear !== undefined && v.gear !== null) {
        gearLabel = v.gear === -1 || v.gear === 'R' ? 'R' : (v.gear === 0 || v.gear === 'N' ? 'N' : String(v.gear));
      } else if (v.speed < -0.5) {
        gearLabel = 'R';
      } else if (Math.abs(v.speed) >= 0.4) {
        const topSpd = (v.spec.maxSpeed || 24) * (v.tuned ? 1.15 : 1);
        const ratio = Math.min(1, Math.abs(v.speed) / topSpd);
        gearLabel = ratio < 0.18 ? '1' : ratio < 0.36 ? '2' : ratio < 0.56 ? '3' : ratio < 0.78 ? '4' : '5';
      }
      if (typeof v.rpm === 'number' && Number.isFinite(v.rpm)) {
        rpmNorm = Math.max(0.06, Math.min(1, v.rpm));
      } else if (gearLabel === 'N') {
        rpmNorm = 0.12;
      } else if (gearLabel === 'R') {
        rpmNorm = Math.min(0.92, 0.2 + Math.abs(v.speed) / 14);
      } else {
        const gNum = Number(gearLabel) || 1;
        const bands = [0, 0.18, 0.36, 0.56, 0.78, 1.04];
        const topSpd = (v.spec.maxSpeed || 24) * (v.tuned ? 1.15 : 1);
        const ratio = Math.min(1.04, Math.abs(v.speed) / topSpd);
        const lo = bands[gNum - 1];
        const hi = bands[gNum];
        rpmNorm = Math.max(0.22, Math.min(0.98, 0.24 + ((ratio - lo) / Math.max(0.05, hi - lo)) * 0.74));
      }

      this._setTextIfChanged('vGear', this.elVehGear, gearLabel);
      // Sweep analog tachometer needle smoothly from -130deg (0 RPM) to +130deg (7000 RPM redline)
      const needleDeg = Math.round((-130 + rpmNorm * 260) * 2) * 0.5;
      if (this._cache.vNeedleDeg !== needleDeg) {
        this._cache.vNeedleDeg = needleDeg;
        this.elTachoNeedle.style.transform = `rotate(${needleDeg}deg)`;
      }
      const rpmZone = rpmNorm > 0.9 ? 'redline' : rpmNorm > 0.76 ? 'amber' : 'normal';
      if (this._cache.vRpmZone !== rpmZone) {
        this._cache.vRpmZone = rpmZone;
        this.elShiftLed.classList.toggle('amber', rpmZone === 'amber');
        this.elShiftLed.classList.toggle('redline', rpmZone === 'redline');
        this.elVehGear.classList.toggle('redline', rpmZone === 'redline');
      }

      const hpPct = Math.round(Math.max(0, (v.hp / v.maxHp) * 100));
      if (this._cache.vHpPct !== hpPct) {
        this._cache.vHpPct = hpPct;
        this.elVehHp.style.width = `${hpPct}%`;
      }
      const hpCol = v.isOnFire ? '#ff3b3b' : hpPct > 45 ? '#5cd67d' : hpPct > 22 ? '#f2c14e' : '#e84545';
      if (this._cache.vHpCol !== hpCol) {
        this._cache.vHpCol = hpCol;
        this.elVehHp.style.background = hpCol;
      }
      const nitroPct = Math.round(v.nitro);
      if (this._cache.vNitroPct !== nitroPct) {
        this._cache.vNitroPct = nitroPct;
        this.elVehNitro.style.width = `${nitroPct}%`;
      }

      if (v.isOnFire && !v.exploded) {
        this._setTextIfChanged('interact', this.elInteract, '¡VEHÍCULO EN LLAMAS! BAJÁ YA [F / E]');
        this.elInteract.classList.add('visible');
      } else if (garagePrompt) {
        this._setTextIfChanged('interact', this.elInteract, garagePrompt);
        this.elInteract.classList.add('visible');
      } else if (v.type === 'firetruck') {
        const fPrompt = !activities.serviceMode && missionManager.state !== 'active'
          ? '[T] MODO BOMBERO (100) · [CLICK IZQ] CAÑÓN DE AGUA · [H] SIRENA'
          : '[CLICK IZQ] CAÑÓN DE AGUA · [H] SIRENA';
        this._setTextIfChanged('interact', this.elInteract, fPrompt);
        this.elInteract.classList.add('visible');
      } else if (v.type === 'taxi' && !activities.serviceMode && missionManager.state !== 'active') {
        this._setTextIfChanged('interact', this.elInteract, '[T] INICIAR MODO TAXISTA');
        this.elInteract.classList.add('visible');
      } else if (v.isPolice && !activities.serviceMode && missionManager.state !== 'active') {
        this._setTextIfChanged('interact', this.elInteract, '[T] MODO VIGILANTE (FPF) · [H] SIRENA');
        this.elInteract.classList.add('visible');
      } else if (v.type === 'ambulance' && !activities.serviceMode && missionManager.state !== 'active') {
        this._setTextIfChanged('interact', this.elInteract, '[T] MODO PARAMÉDICO (SAME 107) · [H] SIRENA');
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

    if (shouldUpdateMap && !interiors.isIndoors()) {
      this._renderMinimap(player, vehicles, npcManager, police, routes, interiors.venues, subway);
    }
  }

  _renderMinimap(player, vehicles, npcManager, police, routes, venues = [], subway = null) {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const md = this.minimapData;
    const span = md.worldMax - md.worldMin;
    const viewRange = this._minimapRange;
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

    // Real Street-Following GPS Polyline + Waypoints (Next Race Checkpoint Ring + Custom GPS Diamond)
    for (let rIdx = 0; rIdx < routes.length; rIdx++) {
      const { wp, points } = routes[rIdx];
      if (points.length >= 2) {
        ctx.strokeStyle = wp.color;
        ctx.lineWidth = wp.isCustomPin ? 2.6 : 3;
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

      if (wp.isNext) {
        ctx.save();
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = 'rgba(255, 224, 102, 0.22)';
        ctx.strokeStyle = wp.color || '#ffe066';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(clampedX, clampedY, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (wp.isCustomPin) {
        ctx.save();
        ctx.translate(clampedX, clampedY);
        ctx.fillStyle = '#38f0ff';
        ctx.strokeStyle = '#061018';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -6.5);
        ctx.lineTo(6.5, 0);
        ctx.lineTo(0, 6.5);
        ctx.lineTo(-6.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = wp.color;
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(clampedX, clampedY, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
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
