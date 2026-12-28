import { getDistrictName } from '../world/CityBuilder.js';

/**
 * GTA III-inspired minimal high-contrast HUD in Rioplatense Spanish,
 * including a real-time 2D Canvas Minimap with pre-rendered city blueprint.
 */
export class HUD {
  constructor(uiRoot, minimapData) {
    this.uiRoot = uiRoot;
    this.minimapData = minimapData;

    this.gameMinutes = 22 * 60 + 45; // Noir night Porteño start (22:45)
    this._buildDOM();
    this._prerenderMapCanvas();
  }

  _buildDOM() {
    this.wrapper = document.createElement('div');
    this.wrapper.className = 'hud-wrapper';
    this.wrapper.innerHTML = `
      <div class="hud-damage-flash" id="hud-damage"></div>

      <div class="hud-top-left">
        <div class="hud-district" id="hud-district">BARRIO BOEDO / EL GALPÓN</div>
        <div class="hud-mission-box visible" id="hud-mission-box">
          <div class="hud-mission-title" id="hud-mission-title">MISIÓN</div>
          <div class="hud-mission-obj" id="hud-mission-obj">...</div>
          <div class="hud-mission-timer" id="hud-mission-timer">01:30</div>
        </div>
        <div class="hud-controls-hint">
          <b>WASD</b> Mover/Manejar · <b>SHIFT</b> Correr · <b>ESPACIO</b> Saltar/Freno mano · <b>F/E</b> Auto · <b>CLICK</b> Disparar · <b>1/2</b> Arma
        </div>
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
        <div class="hud-veh-hp-track"><div class="hud-veh-hp-fill" id="hud-veh-hp"></div></div>
      </div>

      <div class="hud-crosshair" id="hud-crosshair"></div>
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
    this.elMissionTitle = this.wrapper.querySelector('#hud-mission-title');
    this.elMissionObj = this.wrapper.querySelector('#hud-mission-obj');
    this.elMissionTimer = this.wrapper.querySelector('#hud-mission-timer');
    this.elClock = this.wrapper.querySelector('#hud-clock');
    this.elMoney = this.wrapper.querySelector('#hud-money');
    this.elHpFill = this.wrapper.querySelector('#hud-hp-fill');
    this.elHpVal = this.wrapper.querySelector('#hud-hp-val');
    this.elArmorFill = this.wrapper.querySelector('#hud-armor-fill');
    this.elArmorVal = this.wrapper.querySelector('#hud-armor-val');
    this.elWeaponName = this.wrapper.querySelector('#hud-weapon-name');
    this.elStars = Array.from(this.wrapper.querySelectorAll('.wanted-star'));
    this.elVehPanel = this.wrapper.querySelector('#hud-veh-panel');
    this.elVehName = this.wrapper.querySelector('#hud-veh-name');
    this.elVehKmh = this.wrapper.querySelector('#hud-veh-kmh');
    this.elVehHp = this.wrapper.querySelector('#hud-veh-hp');
    this.elCrosshair = this.wrapper.querySelector('#hud-crosshair');
    this.elInteract = this.wrapper.querySelector('#hud-interact');
    this.elSubtitle = this.wrapper.querySelector('#hud-subtitle');
    this.elBanner = this.wrapper.querySelector('#hud-banner');
    this.elBannerTitle = this.wrapper.querySelector('#hud-banner-title');
    this.elBannerSub = this.wrapper.querySelector('#hud-banner-sub');

    this.minimapCanvas = this.wrapper.querySelector('#minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
  }

  /**
   * Pre-render the static Buenos Aires street grid once onto an offscreen canvas
   * for ultra-fast 60 FPS minimap blitting.
   */
  _prerenderMapCanvas() {
    const size = 512;
    this.mapCanvas = document.createElement('canvas');
    this.mapCanvas.width = size;
    this.mapCanvas.height = size;
    const ctx = this.mapCanvas.getContext('2d');

    const md = this.minimapData;
    const span = md.worldMax - md.worldMin; // 608
    const toMap = (v) => ((v - md.worldMin) / span) * size;
    const scale = size / span;

    // Background road asphalt
    ctx.fillStyle = '#1b2029';
    ctx.fillRect(0, 0, size, size);

    // City blocks
    for (const b of md.blocks) {
      let col = '#2a313d';
      if (b.type === 'park') col = '#1f3b26';
      else if (b.type === 'puerto' || b.type === 'puerto_dock') col = '#2c2f36';
      else if (b.type === 'garage') col = '#403824';
      else if (b.type === 'callejon') col = '#3d2528';
      ctx.fillStyle = col;
      ctx.fillRect(toMap(b.minX), toMap(b.minZ), b.w * scale, b.d * scale);
    }

    // Building footprints
    ctx.fillStyle = '#12161e';
    for (const bld of md.buildings) {
      ctx.fillRect(toMap(bld.x), toMap(bld.z), bld.w * scale, bld.d * scale);
    }

    // Central Avenues highlight
    ctx.strokeStyle = 'rgba(242, 193, 78, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toMap(0), 0);
    ctx.lineTo(toMap(0), size);
    ctx.moveTo(0, toMap(0));
    ctx.lineTo(size, toMap(0));
    ctx.stroke();

    // Obelisco icon at center
    ctx.fillStyle = '#e8e4d5';
    ctx.fillRect(toMap(-5), toMap(-5), 10 * scale, 10 * scale);

    // Río de la Plata edge strip on right
    ctx.fillStyle = '#0e2842';
    ctx.fillRect(size - 8, 0, 8, size);
  }

  setVisible(visible) {
    this.wrapper.classList.toggle('active', visible);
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
      vehicles,
      npcManager,
      nearbyVehicle
    } = state;

    // Advance in-game clock slowly (1 real sec = 1 game minute)
    this.gameMinutes = (this.gameMinutes + dt * 0.8) % (24 * 60);
    const hh = String(Math.floor(this.gameMinutes / 60)).padStart(2, '0');
    const mm = String(Math.floor(this.gameMinutes % 60)).padStart(2, '0');
    this.elClock.textContent = `${hh}:${mm}`;

    // Money ($000000 ARS)
    this.elMoney.textContent = `$${String(Math.floor(player.money)).padStart(6, '0')}`;

    // Health & Armor
    const hp = Math.ceil(player.health);
    const ar = Math.ceil(player.armor);
    this.elHpFill.style.width = `${(hp / player.maxHealth) * 100}%`;
    this.elHpVal.textContent = String(hp);
    this.elArmorFill.style.width = `${(ar / player.maxArmor) * 100}%`;
    this.elArmorVal.textContent = String(ar);

    // Damage red flash
    this.elDamage.style.opacity = String(player.damageFlash * 0.85);

    // Weapon & crosshair
    this.elWeaponName.textContent = weapon.current.name;
    this.elCrosshair.classList.toggle('visible', !player.inVehicle && player.alive);

    // Wanted Stars
    for (let i = 0; i < 5; i++) {
      const active = i < police.wantedStars;
      this.elStars[i].classList.toggle('active', active);
      this.elStars[i].classList.toggle('flashing', active && police.wantedStars >= 1);
    }

    // District & Mission objective
    this.elDistrict.textContent = getDistrictName(player.x, player.z);
    this.elMissionTitle.textContent = missionManager.activeTitle;
    this.elMissionObj.textContent = missionManager.activeObjectiveText;

    if (missionManager.isTimed && missionManager.state === 'active') {
      const sec = Math.max(0, Math.ceil(missionManager.timer));
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      this.elMissionTimer.textContent = `TIEMPO: ${m}:${s}`;
      this.elMissionTimer.classList.add('visible');
    } else {
      this.elMissionTimer.classList.remove('visible');
    }

    // Vehicle panel or enter prompt
    if (player.inVehicle) {
      const v = player.inVehicle;
      this.elVehPanel.classList.add('visible');
      this.elVehName.textContent = v.spec.name;
      const kmh = Math.round(Math.abs(v.speed) * 3.6);
      this.elVehKmh.textContent = String(kmh);
      const hpPct = Math.max(0, (v.hp / v.maxHp) * 100);
      this.elVehHp.style.width = `${hpPct}%`;
      this.elVehHp.style.background = hpPct > 45 ? '#5cd67d' : hpPct > 22 ? '#f2c14e' : '#e84545';
      this.elInteract.classList.remove('visible');
    } else {
      this.elVehPanel.classList.remove('visible');
      if (nearbyVehicle) {
        this.elInteract.textContent = `[F / E] SUBIR A ${nearbyVehicle.spec.name}`;
        this.elInteract.classList.add('visible');
      } else {
        this.elInteract.classList.remove('visible');
      }
    }

    // Render 2D Minimap
    this._renderMinimap(player, vehicles, npcManager, police, missionManager);
  }

  _renderMinimap(player, vehicles, npcManager, police, missionManager) {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const md = this.minimapData;
    const span = md.worldMax - md.worldMin;
    const viewRange = 220; // meters shown across minimap width
    const pxPerMeter = w / viewRange;

    ctx.fillStyle = '#091522';
    ctx.fillRect(0, 0, w, h);

    const worldToMiniX = (wx) => w * 0.5 + (wx - player.x) * pxPerMeter;
    const worldToMiniY = (wz) => h * 0.5 + (wz - player.z) * pxPerMeter;

    // Draw pre-rendered city map aligned to player position (North-up GTA classic clarity)
    const mapX = worldToMiniX(md.worldMin);
    const mapY = worldToMiniY(md.worldMin);
    const mapW = span * pxPerMeter;
    ctx.drawImage(this.mapCanvas, mapX, mapY, mapW, mapW);

    // Draw River east of city
    const riverX = worldToMiniX(md.worldMax);
    if (riverX < w) {
      ctx.fillStyle = '#0d263e';
      ctx.fillRect(riverX, 0, w - riverX, h);
    }

    // Dotted GPS route line to active mission waypoints
    const waypoints = missionManager.getMinimapWaypoints();
    for (const wp of waypoints) {
      const tx = worldToMiniX(wp.x);
      const ty = worldToMiniY(wp.z);

      ctx.strokeStyle = wp.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.5);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      // Clamp mission marker to edge of radar if off-screen so player always sees direction!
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

    // Nearby vehicles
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
      } else if (v.missionTag) {
        ctx.fillStyle = '#4da6ff';
        ctx.fillRect(vx - 3.5, vy - 3.5, 7, 7);
      } else {
        ctx.fillStyle = v.type === 'taxi' ? '#e5bd2e' : '#8592a6';
        ctx.fillRect(vx - 2, vy - 2, 4, 4);
      }
    }

    // Civilians (subtle dots) & Hostile mission thugs (bright red triangles/dots)
    ctx.fillStyle = 'rgba(210, 220, 230, 0.5)';
    for (let i = 0; i < npcManager.civilians.length; i++) {
      const c = npcManager.civilians[i];
      if (!c.alive) continue;
      const cx = worldToMiniX(c.x);
      const cy = worldToMiniY(c.z);
      if (cx > 2 && cx < w - 2 && cy > 2 && cy < h - 2) {
        ctx.fillRect(cx - 1, cy - 1, 2, 2);
      }
    }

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

    // Player directional triangle at center
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    // yaw=0 points +Z (down on map); yaw=PI/2 points +X (right on map)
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
