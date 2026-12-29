import { MISSIONS_DATA } from '../gameplay/MissionsData.js';
import { LANDMARKS, STUNT_RAMPS } from '../world/CityBuilder.js';
import { SUBWAY_STATIONS } from '../world/SubwaySystem.js';

const SETTINGS_KEY = 'baires_sin_ley_settings_v1';

/**
 * AAA Game Menu System for BAIRES: SIN LEY:
 * - Full-screen asymmetric left-rail Title Screen over live 3D Buenos Aires
 *   (Continue / New Game / Tactical City Map / Live Graphics & Atmosphere / Controls)
 * - Full-screen Tabbed Pause Menu (Live Map / Settings / Progress / Controls)
 * - Widescreen Cinematic Letterbox BAJADO / EN CANA End Screen
 * - Full keyboard navigation (ArrowUp/ArrowDown/Enter) + mouse support
 */
export class Menu {
  constructor(uiRoot, minimapData, callbacks) {
    this.uiRoot = uiRoot;
    this.minimapData = minimapData;
    this.cb = callbacks;

    this.activeTitlePanel = null; // null | 'map' | 'settings' | 'controls'
    this.activePauseTab = 'map';  // 'map' | 'settings' | 'progress' | 'controls'
    this.focusedNavIndex = 0;

    // Custom Tactical Map GPS Pin (B1)
    this.customGpsPin = null;
    this.onCustomGpsChange = callbacks?.onCustomGpsChange || null;
    this._lastPauseSnapshot = null;

    // Synced settings state persisted across sessions in localStorage
    this.settings = {
      quality: 'medium',
      time: 'auto',
      weather: 'auto',
      fps: false,
      muted: false,
      sfxVol: 85,
      radioVol: 75,
      sensitivity: 100,
      invertY: false
    };
    this._confirmNewGameArmed = false;
    this._loadPersistedSettings();

    this._buildBaseMapCanvas();
    this._buildTitleScreen();
    this._buildPauseScreen();
    this._buildEndScreen();
    this._bindKeyboardNav();
  }

  _loadPersistedSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (['low', 'medium', 'high'].includes(d.quality)) this.settings.quality = d.quality;
      if (['auto', 'sunset', 'night', 'dawn'].includes(d.time)) this.settings.time = d.time;
      if (['auto', 'clear', 'rain', 'fog'].includes(d.weather)) this.settings.weather = d.weather;
      if (typeof d.fps === 'boolean') this.settings.fps = d.fps;
      if (typeof d.muted === 'boolean') this.settings.muted = d.muted;
      if (typeof d.sfxVol === 'number') this.settings.sfxVol = Math.max(0, Math.min(100, Math.round(d.sfxVol)));
      if (typeof d.radioVol === 'number') this.settings.radioVol = Math.max(0, Math.min(100, Math.round(d.radioVol)));
      if (typeof d.sensitivity === 'number') this.settings.sensitivity = Math.max(30, Math.min(200, Math.round(d.sensitivity)));
      if (typeof d.invertY === 'boolean') this.settings.invertY = d.invertY;
    } catch (_) {}
  }

  _savePersistedSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch (_) {}
  }

  getSettings() {
    return this.settings;
  }

  _buildBaseMapCanvas() {
    const size = 512;
    this.baseMapCanvas = document.createElement('canvas');
    this.baseMapCanvas.width = size;
    this.baseMapCanvas.height = size;
    const ctx = this.baseMapCanvas.getContext('2d');
    const md = this.minimapData;
    const span = md.worldMax - md.worldMin;
    const toMap = (v) => ((v - md.worldMin) / span) * size;
    const scale = size / span;

    // Dark blueprint asphalt ground
    ctx.fillStyle = '#121822';
    ctx.fillRect(0, 0, size, size);

    // City blocks
    for (const b of md.blocks) {
      let col = '#1d2532';
      if (b.type === 'park') col = '#1b3524';
      else if (b.type === 'residencial') col = '#1c3028';
      else if (b.type === 'campo' || b.type === 'estancia') col = '#21341d';
      else if (b.type === 'puerto' || b.type === 'puerto_dock') col = '#232832';
      else if (b.type === 'garage') col = '#352e1e';
      else if (b.type === 'hospital') col = '#203846';
      else if (b.type === 'comisaria') col = '#1a2845';
      else if (b.type === 'callejon') col = '#321e22';
      ctx.fillStyle = col;
      ctx.fillRect(toMap(b.minX), toMap(b.minZ), b.w * scale, b.d * scale);
    }

    // Building footprints
    ctx.fillStyle = '#0d121a';
    for (const bld of md.buildings) {
      ctx.fillRect(toMap(bld.x), toMap(bld.z), bld.w * scale, bld.d * scale);
    }

    // Central avenues (Av. 9 de Julio & Corrientes)
    ctx.strokeStyle = 'rgba(232, 184, 75, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(toMap(0), 0);
    ctx.lineTo(toMap(0), size);
    ctx.moveTo(0, toMap(0));
    ctx.lineTo(size, toMap(0));
    ctx.stroke();

    // Río de la Plata strip on East
    ctx.fillStyle = '#0c233a';
    ctx.fillRect(size - 16, 0, 16, size);

    // Obelisco icon
    ctx.fillStyle = '#f2efe6';
    ctx.fillRect(toMap(-5), toMap(-5), 10 * scale, 10 * scale);
  }

  _renderTacticalMap(canvas, snapshot = null) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const md = this.minimapData;
    const span = md.worldMax - md.worldMin;
    const toPx = (v) => ((v - md.worldMin) / span) * size;

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(this.baseMapCanvas, 0, 0, size, size);

    // Landmark labels
    const labels = [
      { x: 0, z: -18, text: 'OBELISCO' },
      { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z - 22, text: 'TALLER EL RUSO' },
      { x: LANDMARKS.PLAZA.x, z: LANDMARKS.PLAZA.z, text: 'PLAZA PORTEÑA' },
      { x: LANDMARKS.CALLEJON_SUR.x, z: LANDMARKS.CALLEJON_SUR.z + 24, text: 'SAN TELMO' },
      { x: LANDMARKS.PUERTO_DARSENA.x - 18, z: LANDMARKS.PUERTO_DARSENA.z - 22, text: 'DÁRSENA SUR' },
      { x: LANDMARKS.RESIDENCIAL_BELGRANO.x, z: LANDMARKS.RESIDENCIAL_BELGRANO.z, text: 'BELGRANO RESIDENCIAL' },
      { x: LANDMARKS.CAMPO_ESTANCIA.x + 12, z: LANDMARKS.CAMPO_ESTANCIA.z - 16, text: 'ESTANCIA LA PAMPA' },
      { x: LANDMARKS.HOSPITAL.x, z: LANDMARKS.HOSPITAL.z, text: 'HOSPITAL SAME' },
      { x: LANDMARKS.COMISARIA.x, z: LANDMARKS.COMISARIA.z, text: 'COMISARÍA 1ª' }
    ];
    ctx.font = '700 11px "Barlow Condensed", Arial, sans-serif';
    ctx.textAlign = 'center';
    for (const lb of labels) {
      const lx = toPx(lb.x);
      const ly = toPx(lb.z);
      ctx.fillStyle = 'rgba(7, 10, 16, 0.8)';
      const tw = ctx.measureText(lb.text).width + 10;
      ctx.fillRect(lx - tw * 0.5, ly - 8, tw, 15);
      ctx.fillStyle = '#dce5f2';
      ctx.fillText(lb.text, lx, ly + 3);
    }

    // Subte Línea B rail line + 4 red 'B' stations (matches HUD.js coordinates)
    const subY = toPx(18);
    const sx0 = toPx(SUBWAY_STATIONS[0].x);
    const sx1 = toPx(SUBWAY_STATIONS[SUBWAY_STATIONS.length - 1].x);
    ctx.strokeStyle = 'rgba(210, 38, 46, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx0, subY);
    ctx.lineTo(sx1, subY);
    ctx.stroke();

    ctx.font = '700 9px "Barlow Condensed", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const st of SUBWAY_STATIONS) {
      const bx = toPx(st.surfaceX);
      const by = toPx(st.surfaceZ);
      ctx.fillStyle = '#b01c24';
      ctx.fillRect(bx - 6, by - 6, 12, 12);
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx - 6, by - 6, 12, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('B', bx, by + 0.5);
    }

    // Stunt Ramps (4 gold/orange chevrons, green if completed!)
    const completedStunts = snapshot?.completedStunts;
    const isStuntDone = (id) => {
      if (!completedStunts) return false;
      if (completedStunts instanceof Set) return completedStunts.has(id);
      if (Array.isArray(completedStunts)) return completedStunts.includes(id);
      return false;
    };
    for (const ramp of STUNT_RAMPS) {
      const rx = toPx(ramp.x);
      const ry = toPx(ramp.z);
      const done = isStuntDone(ramp.id);
      ctx.save();
      ctx.translate(rx, ry);
      ctx.fillStyle = done ? '#4ed178' : '#ff9f2e';
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(5.5, 4);
      ctx.lineTo(0, 1.5);
      ctx.lineTo(-5.5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Hospital SAME (+) and Comisaría 1ª (P) icons
    const civicIcons = [
      { x: LANDMARKS.HOSPITAL.x, z: LANDMARKS.HOSPITAL.z, label: '+', color: '#ff4a4a' },
      { x: LANDMARKS.COMISARIA.x, z: LANDMARKS.COMISARIA.z, label: 'P', color: '#4da6ff' }
    ];
    ctx.font = '700 10px "Barlow Condensed", Arial, sans-serif';
    for (const ci of civicIcons) {
      const ix = toPx(ci.x);
      const iy = toPx(ci.z);
      ctx.fillStyle = '#090d14';
      ctx.fillRect(ix - 7, iy - 7, 14, 14);
      ctx.strokeStyle = ci.color;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(ix - 7, iy - 7, 14, 14);
      ctx.fillStyle = ci.color;
      ctx.fillText(ci.label, ix, iy + 0.5);
    }

    // Venues (shops & properties)
    const venues = snapshot?.venues || this.cb.getVenues?.() || [];
    ctx.font = '700 10px "Barlow Condensed", Arial, sans-serif';
    ctx.textBaseline = 'middle';
    for (const vn of venues) {
      const vx = toPx(vn.doorX);
      const vy = toPx(vn.doorZ);
      ctx.fillStyle = '#090d14';
      ctx.fillRect(vx - 7, vy - 7, 14, 14);
      ctx.strokeStyle = vn.owned ? vn.mapColor : '#5cd67d';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(vx - 7, vy - 7, 14, 14);
      ctx.fillStyle = vn.owned ? vn.mapColor : '#5cd67d';
      ctx.fillText(vn.mapIcon, vx, vy + 0.5);
    }

    // Custom GPS Pin (bright cyan diamond)
    const pin = this.customGpsPin || snapshot?.customGpsPin || null;
    if (pin && typeof pin.x === 'number' && typeof pin.z === 'number') {
      const gx = toPx(pin.x);
      const gy = toPx(pin.z);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.strokeStyle = 'rgba(56, 240, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#38f0ff';
      ctx.strokeStyle = '#06080d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Active Mission / Taxi Waypoints & Player position if live snapshot provided
    if (snapshot) {
      if (snapshot.waypoints) {
        for (const wp of snapshot.waypoints) {
          const wx = toPx(wp.x);
          const wy = toPx(wp.z);
          ctx.beginPath();
          ctx.arc(wx, wy, 7, 0, Math.PI * 2);
          ctx.fillStyle = wp.color;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#06080d';
          ctx.stroke();
        }
      }

      if (snapshot.player && !snapshot.indoors) {
        const px = toPx(snapshot.player.x);
        const py = toPx(snapshot.player.z);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-snapshot.player.yaw + Math.PI);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(6, 7);
        ctx.lineTo(0, 4);
        ctx.lineTo(-6, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  _controlsMarkup() {
    return `
      <div class="ctrl-columns">
        <div class="ctrl-col">
          <h4>A PIE Y COMBATE</h4>
          <div class="ctrl-row"><kbd>W A S D</kbd><span>Caminar / Moverse</span></div>
          <div class="ctrl-row"><kbd>SHIFT</kbd><span>Correr</span></div>
          <div class="ctrl-row"><kbd>ESPACIO</kbd><span>Saltar</span></div>
          <div class="ctrl-row"><kbd>C</kbd><span>Esquive / Rolido rápido</span></div>
          <div class="ctrl-row"><kbd>CTRL</kbd><span>Agacharse / Cobertura tras autos</span></div>
          <div class="ctrl-row"><kbd>CLICK DER</kbd><span>Apuntar sobre el hombro (ADS)</span></div>
          <div class="ctrl-row"><kbd>Q (EN ADS)</kbd><span>Cambiar hombro de cámara</span></div>
          <div class="ctrl-row"><kbd>CLICK IZQ</kbd><span>Disparar / Golpear</span></div>
          <div class="ctrl-row"><kbd>V</kbd><span>Golpe rápido (combo 3 golpes)</span></div>
          <div class="ctrl-row"><kbd>R</kbd><span>Recargar arma</span></div>
          <div class="ctrl-row"><kbd>0 - 5</kbd><span>Puños · 9mm · FMK-3 · Escopeta · FAL · Molotov</span></div>
          <div class="ctrl-row"><kbd>MOUSE · Q / Z</kbd><span>Girar cámara</span></div>
        </div>
        <div class="ctrl-col">
          <h4>CONDUCCIÓN Y RADIO</h4>
          <div class="ctrl-row"><kbd>F / E</kbd><span>Subir, bajar o robar vehículo</span></div>
          <div class="ctrl-row"><kbd>F / E (VELOC.)</kbd><span>Bail-Out: saltar del vehículo en marcha</span></div>
          <div class="ctrl-row"><kbd>AUTO 1–5</kbd><span>5 Cambios automáticos + tacómetro RPM</span></div>
          <div class="ctrl-row"><kbd>CLICK IZQ</kbd><span>Drive-By (auto/moto) · Cañón de agua (Autobomba)</span></div>
          <div class="ctrl-row"><kbd>SHIFT</kbd><span>Activar Nitro / Turbo</span></div>
          <div class="ctrl-row"><kbd>ESPACIO</kbd><span>Freno de mano / Derrape</span></div>
          <div class="ctrl-row"><kbd>R</kbd><span>Cambiar Radio Porteña</span></div>
          <div class="ctrl-row"><kbd>H</kbd><span>Bocina · Sirena (FPF / SAME / Bomberos)</span></div>
          <div class="ctrl-row"><kbd>T</kbd><span>Modo Taxista · Vigilante · SAME · Bombero</span></div>
          <div class="ctrl-row"><kbd>G / U</kbd><span>Taller El Ruso (Pintura / Tuning)</span></div>
        </div>
        <div class="ctrl-col">
          <h4>LOCALES, SUBTE Y GAMEPAD</h4>
          <div class="ctrl-row"><kbd>F / E</kbd><span>Entrar / Comprar propiedad / Choripán / Subte</span></div>
          <div class="ctrl-row"><kbd>1 / 2 / 3</kbd><span>Comprar o guardar adentro</span></div>
          <div class="ctrl-row"><kbd>G</kbd><span>Asaltar caja registradora (comercios)</span></div>
          <div class="ctrl-row"><kbd>GAMEPAD</kbd><span>Sticks mover/cámara · RT/LT acelerar/apuntar · Y auto</span></div>
          <div class="ctrl-row"><kbd>ESC · Q / E</kbd><span>Pausa, Mapa (Clic GPS) y cambiar pestañas</span></div>
          <div class="ctrl-row"><kbd>M</kbd><span>Silenciar / Activar audio</span></div>
        </div>
      </div>
    `;
  }

  _settingsMarkup(scope) {
    return `
      <div class="cfg-list" data-scope="${scope}">
        <div class="cfg-row">
          <div class="cfg-info">
            <div class="cfg-label">Calidad gráfica</div>
            <div class="cfg-hint">Ajusta resolución, sombras, bloom y densidad de lluvia</div>
          </div>
          <div class="cfg-options" data-setting="quality">
            <button class="cfg-opt" data-val="low">Baja</button>
            <button class="cfg-opt active" data-val="medium">Media</button>
            <button class="cfg-opt" data-val="high">Alta</button>
          </div>
        </div>

        <div class="cfg-row">
          <div class="cfg-info">
            <div class="cfg-label">Horario de Buenos Aires</div>
            <div class="cfg-hint">Ciclo continuo Atardecer → Noche → Madrugada o fijo</div>
          </div>
          <div class="cfg-options" data-setting="time">
            <button class="cfg-opt active" data-val="auto">Auto</button>
            <button class="cfg-opt" data-val="sunset">Atardecer</button>
            <button class="cfg-opt" data-val="night">Noche</button>
            <button class="cfg-opt" data-val="dawn">Madrugada</button>
          </div>
        </div>

        <div class="cfg-row">
          <div class="cfg-info">
            <div class="cfg-label">Clima porteño</div>
            <div class="cfg-hint">Cambia visibilidad, niebla y sudestada en vivo</div>
          </div>
          <div class="cfg-options" data-setting="weather">
            <button class="cfg-opt active" data-val="auto">Auto</button>
            <button class="cfg-opt" data-val="clear">Seco</button>
            <button class="cfg-opt" data-val="rain">Llovizna</button>
            <button class="cfg-opt" data-val="fog">Niebla</button>
          </div>
        </div>

        <div class="cfg-row">
          <div class="cfg-info">
            <div class="cfg-label">Telemetría de rendimiento</div>
            <div class="cfg-hint">Muestra FPS y zonas cargadas en el HUD</div>
          </div>
          <div class="cfg-options" data-setting="fps">
            <button class="cfg-opt active" data-val="off">Oculto</button>
            <button class="cfg-opt" data-val="on">Visible</button>
          </div>
        </div>

        <div class="cfg-row">
          <div class="cfg-info">
            <div class="cfg-label">Audio general</div>
            <div class="cfg-hint">Motores, radio porteña y efectos (atajo tecla M)</div>
          </div>
          <div class="cfg-options" data-setting="muted">
            <button class="cfg-opt active" data-val="false">Activo</button>
            <button class="cfg-opt" data-val="true">Silenciado</button>
          </div>
        </div>

        <div class="cfg-row">
          <div class="cfg-info">
            <div class="cfg-label">Volumen SFX y ambiente</div>
            <div class="cfg-hint">Motores, disparos, lluvia y sirenas</div>
          </div>
          <div class="cfg-slider-wrap">
            <input type="range" class="cfg-slider" data-slider="sfxVol" min="0" max="100" step="5" value="${this.settings.sfxVol}" />
            <span class="cfg-slider-val" data-slider-val="sfxVol">${this.settings.sfxVol}%</span>
          </div>
        </div>

        <div class="cfg-row">
          <div class="cfg-info">
            <div class="cfg-label">Volumen Radio Porteña</div>
            <div class="cfg-hint">Tango Noir · Rock Nacional · Ritmo 2001</div>
          </div>
          <div class="cfg-slider-wrap">
            <input type="range" class="cfg-slider" data-slider="radioVol" min="0" max="100" step="5" value="${this.settings.radioVol}" />
            <span class="cfg-slider-val" data-slider-val="radioVol">${this.settings.radioVol}%</span>
          </div>
        </div>

        <div class="cfg-row">
          <div class="cfg-info">
            <div class="cfg-label">Sensibilidad de cámara</div>
            <div class="cfg-hint">Mouse y stick derecho de Gamepad</div>
          </div>
          <div class="cfg-slider-wrap">
            <input type="range" class="cfg-slider" data-slider="sensitivity" min="30" max="200" step="5" value="${this.settings.sensitivity}" />
            <span class="cfg-slider-val" data-slider-val="sensitivity">${this.settings.sensitivity}%</span>
          </div>
        </div>

        <div class="cfg-row">
          <div class="cfg-info">
            <div class="cfg-label">Invertir eje Y</div>
            <div class="cfg-hint">Invierte el movimiento vertical de la cámara</div>
          </div>
          <div class="cfg-options" data-setting="invertY">
            <button class="cfg-opt active" data-val="false">Normal</button>
            <button class="cfg-opt" data-val="true">Invertido</button>
          </div>
        </div>
      </div>
    `;
  }

  _bindSettingsContainer(rootEl) {
    rootEl.querySelectorAll('.cfg-options').forEach((groupEl) => {
      const key = groupEl.dataset.setting;
      groupEl.querySelectorAll('.cfg-opt').forEach((btn) => {
        btn.addEventListener('mouseenter', () => {
          if (this.cb.onUiHover) this.cb.onUiHover();
        });
        btn.addEventListener('click', () => {
          if (this.cb.onUiClick) this.cb.onUiClick();
          const val = btn.dataset.val;
          this._applySettingFromUI(key, val);
        });
      });
    });
    rootEl.querySelectorAll('.cfg-slider').forEach((sliderEl) => {
      const key = sliderEl.dataset.slider;
      sliderEl.addEventListener('input', () => {
        this._applySettingFromUI(key, Number(sliderEl.value));
      });
    });
  }

  _applySettingFromUI(key, val) {
    if (key === 'quality') {
      this.settings.quality = val;
      if (this.cb.onQualityChange) this.cb.onQualityChange(val);
    } else if (key === 'time') {
      this.settings.time = val;
      if (this.cb.onTimeChange) this.cb.onTimeChange(val);
    } else if (key === 'weather') {
      this.settings.weather = val;
      if (this.cb.onWeatherChange) this.cb.onWeatherChange(val);
    } else if (key === 'fps') {
      const flag = val === 'on';
      if (this.settings.fps !== flag) {
        this.settings.fps = flag;
        if (this.cb.onSetFps) this.cb.onSetFps(flag);
      }
    } else if (key === 'muted') {
      const wantMuted = val === 'true';
      if (this.settings.muted !== wantMuted) {
        this.settings.muted = wantMuted;
        if (this.cb.onSetMuted) this.cb.onSetMuted(wantMuted);
      }
    } else if (key === 'sfxVol') {
      this.settings.sfxVol = val;
      if (this.cb.onSfxVolumeChange) this.cb.onSfxVolumeChange(val / 100);
    } else if (key === 'radioVol') {
      this.settings.radioVol = val;
      if (this.cb.onRadioVolumeChange) this.cb.onRadioVolumeChange(val / 100);
    } else if (key === 'sensitivity') {
      this.settings.sensitivity = val;
      if (this.cb.onSensitivityChange) this.cb.onSensitivityChange(val / 100);
    } else if (key === 'invertY') {
      const inv = val === 'true';
      this.settings.invertY = inv;
      if (this.cb.onInvertYChange) this.cb.onInvertYChange(inv);
    }
    this._savePersistedSettings();
    this._syncAllSettingsUI();
  }

  _syncAllSettingsUI() {
    const map = {
      quality: this.settings.quality,
      time: this.settings.time,
      weather: this.settings.weather,
      fps: this.settings.fps ? 'on' : 'off',
      muted: this.settings.muted ? 'true' : 'false',
      invertY: this.settings.invertY ? 'true' : 'false'
    };
    this.uiRoot.querySelectorAll('.cfg-options').forEach((groupEl) => {
      const target = map[groupEl.dataset.setting];
      if (target === undefined) return;
      groupEl.querySelectorAll('.cfg-opt').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.val === target);
      });
    });
    const sliderMap = {
      sfxVol: this.settings.sfxVol,
      radioVol: this.settings.radioVol,
      sensitivity: this.settings.sensitivity
    };
    this.uiRoot.querySelectorAll('.cfg-slider').forEach((el) => {
      const v = sliderMap[el.dataset.slider];
      if (v !== undefined) el.value = String(v);
    });
    this.uiRoot.querySelectorAll('.cfg-slider-val').forEach((el) => {
      const v = sliderMap[el.dataset.sliderVal];
      if (v !== undefined) el.textContent = `${v}%`;
    });
  }

  syncMuteLabel(muted) {
    this.settings.muted = muted;
    this._savePersistedSettings();
    this._syncAllSettingsUI();
  }

  // ==================== 1. FULL-SCREEN ASYMMETRIC TITLE SCREEN ====================
  _buildTitleScreen() {
    this.titleScreen = document.createElement('div');
    this.titleScreen.className = 'screen-title';
    this.titleScreen.innerHTML = `
      <div class="title-artwork" aria-hidden="true"></div>
      <div class="title-vignette"></div>
      <div class="title-rain" aria-hidden="true"></div>

      <div class="title-layout">
        <aside class="title-rail">
          <div class="brand-lockup">
            <h1 class="brand-wordmark">
              <span class="brand-top">BAIRES</span>
              <span class="brand-sub">SIN LEY</span>
            </h1>
            <div class="brand-rule"></div>
            <p class="brand-meta">Buenos Aires · Río de la Plata · 2001</p>
          </div>

          <nav class="title-nav" id="title-nav" aria-label="Menú principal">
            <button class="nav-item primary hidden" id="nav-continue" data-action="continue">
              <span class="nav-label">CONTINUAR PARTIDA</span>
              <span class="nav-meta" id="nav-continue-meta"></span>
            </button>
            <button class="nav-item primary" id="nav-newgame" data-action="newgame">
              <span class="nav-label" id="nav-newgame-label">JUGAR</span>
              <span class="nav-meta">Taller El Ruso · Boedo</span>
            </button>
            <button class="nav-item" data-action="panel-map">
              <span class="nav-label">MAPA DE BAIRES</span>
              <span class="nav-meta">752m · Ciudad, Belgrano y Campo</span>
            </button>
            <button class="nav-item" data-action="panel-settings">
              <span class="nav-label">AJUSTES Y GRÁFICOS</span>
              <span class="nav-meta">Calidad · Clima · Horario</span>
            </button>
            <button class="nav-item" data-action="panel-controls">
              <span class="nav-label">CONTROLES</span>
              <span class="nav-meta">Teclado y mouse</span>
            </button>
          </nav>

          <div class="title-footer">
            <span class="footer-coords">34°36'13"S  58°22'54"W</span>
            <span class="footer-hint">↑↓ NAVEGAR · ENTER CONFIRMAR</span>
          </div>
        </aside>

        <section class="title-drawer hidden" id="title-drawer">
          <div class="drawer-head">
            <h2 class="drawer-title" id="drawer-title">AJUSTES</h2>
            <button class="drawer-close" id="drawer-close" aria-label="Cerrar panel">CERRAR (ESC)</button>
          </div>
          <div class="drawer-body" id="drawer-body"></div>
        </section>
      </div>
    `;
    this.uiRoot.appendChild(this.titleScreen);

    this.elNavContinue = this.titleScreen.querySelector('#nav-continue');
    this.elNavContinueMeta = this.titleScreen.querySelector('#nav-continue-meta');
    this.elNavNewLabel = this.titleScreen.querySelector('#nav-newgame-label');
    this.elDrawer = this.titleScreen.querySelector('#title-drawer');
    this.elDrawerTitle = this.titleScreen.querySelector('#drawer-title');
    this.elDrawerBody = this.titleScreen.querySelector('#drawer-body');
    this.titleNavButtons = Array.from(this.titleScreen.querySelectorAll('.nav-item'));

    this.titleScreen.querySelector('#drawer-close').addEventListener('click', () => this._closeTitleDrawer());

    this.titleNavButtons.forEach((btn, idx) => {
      btn.addEventListener('mouseenter', () => {
        this._setFocusedNav(idx);
        if (this.cb.onUiHover) this.cb.onUiHover();
      });
      btn.addEventListener('click', () => {
        if (this.cb.onUiClick) this.cb.onUiClick();
        const action = btn.dataset.action;
        if (action === 'continue') {
          this._confirmNewGameArmed = false;
          this.hideAll();
          if (this.cb.onContinue) this.cb.onContinue();
        } else if (action === 'newgame') {
          const hasSave = !!(this.cb.getSavedSummary && this.cb.getSavedSummary());
          if (hasSave && !this._confirmNewGameArmed) {
            this._confirmNewGameArmed = true;
            this.elNavNewLabel.textContent = '¿SEGURO? CLICK PARA REINICIAR';
            return;
          }
          this._confirmNewGameArmed = false;
          this.hideAll();
          if (this.cb.onNewGame) this.cb.onNewGame();
        } else if (action === 'panel-map') {
          this._toggleTitleDrawer('map');
        } else if (action === 'panel-settings') {
          this._toggleTitleDrawer('settings');
        } else if (action === 'panel-controls') {
          this._toggleTitleDrawer('controls');
        }
      });
    });

    this.refreshSaveSummary();
  }

  refreshSaveSummary() {
    this._confirmNewGameArmed = false;
    const save = this.cb.getSavedSummary ? this.cb.getSavedSummary() : null;
    if (save) {
      this.elNavContinue.classList.remove('hidden');
      this.elNavContinueMeta.textContent = `$${save.money.toLocaleString('es-AR')} ARS · ${save.missionsCompleted}/${MISSIONS_DATA.length} misiones`;
      this.elNavNewLabel.textContent = 'NUEVA PARTIDA';
      this._setFocusedNav(0);
    } else {
      this.elNavContinue.classList.add('hidden');
      this.elNavNewLabel.textContent = 'JUGAR';
      this._setFocusedNav(1);
    }
  }

  _setFocusedNav(idx) {
    this.focusedNavIndex = idx;
    this.titleNavButtons.forEach((b, i) => b.classList.toggle('focused', i === idx));
  }

  _toggleTitleDrawer(panelId) {
    if (this.activeTitlePanel === panelId) {
      this._closeTitleDrawer();
      return;
    }
    this.activeTitlePanel = panelId;
    this.elDrawer.classList.remove('hidden');

    if (panelId === 'map') {
      this.elDrawerTitle.textContent = 'MAPA TÁCTICO DE BUENOS AIRES';
      this.elDrawerBody.innerHTML = `
        <div class="tactical-map-wrap">
          <canvas id="title-map-canvas" width="400" height="400"></canvas>
          <div class="map-legend">
            <div><span class="leg-box" style="border-color:#45e88c;color:#45e88c">$</span> Kiosco 24hs Lo de Pepe</div>
            <div><span class="leg-box" style="border-color:#ff5252;color:#ff5252">A</span> Armería Clandestina El Fierro</div>
            <div><span class="leg-box" style="border-color:#ffba42;color:#ffba42">P</span> Pizzería Bar El Imperio</div>
            <div><span class="leg-box" style="border-color:#4da6ff;color:#4da6ff">H</span> Refugio Taller El Ruso</div>
            <div><span class="leg-box" style="border-color:#5cd67d;color:#5cd67d">H</span> Depto San Telmo ($25.000)</div>
            <div><span class="leg-box" style="border-color:#f0a642;color:#f0a642">H</span> Bar El Farolito ($65.000)</div>
            <div><span class="leg-box" style="border-color:#66d9a8;color:#66d9a8">H</span> Quinta Los Robles ($180.000)</div>
            <div><span class="leg-box" style="border-color:#ff4a4a;color:#ff4a4a">+</span> Hospital SAME (+)</div>
            <div><span class="leg-box" style="border-color:#4da6ff;color:#4da6ff">P</span> Comisaría 1ª (P)</div>
            <div><span class="leg-box" style="border-color:#d2262e;background:#b01c24;color:#fff">B</span> Subte B (Línea subterránea)</div>
            <div><span class="leg-box" style="border-color:#ff9f2e;color:#ff9f2e">▲</span> Saltos Únicos (4 rampas)</div>
            <div><span class="leg-box" style="border-color:#38f0ff;color:#38f0ff">◆</span> Clic: GPS (En pausa: Izq fija / Der quita)</div>
          </div>
        </div>
      `;
      this._renderTacticalMap(this.elDrawerBody.querySelector('#title-map-canvas'));
    } else if (panelId === 'settings') {
      this.elDrawerTitle.textContent = 'AJUSTES GRÁFICOS Y AMBIENTACIÓN';
      this.elDrawerBody.innerHTML = this._settingsMarkup('title');
      this._bindSettingsContainer(this.elDrawerBody);
      this._syncAllSettingsUI();
    } else if (panelId === 'controls') {
      this.elDrawerTitle.textContent = 'CONTROLES';
      this.elDrawerBody.innerHTML = this._controlsMarkup();
    }
  }

  _closeTitleDrawer() {
    this.activeTitlePanel = null;
    this.elDrawer.classList.add('hidden');
  }

  // ==================== 2. FULL-SCREEN TABBED PAUSE MENU (GTA IV / MAX PAYNE) ====================
  _buildPauseScreen() {
    this.pauseScreen = document.createElement('div');
    this.pauseScreen.className = 'screen-pause hidden';
    this.pauseScreen.innerHTML = `
      <div class="pause-shell">
        <header class="pause-header">
          <div class="pause-brand">BAIRES: <span>SIN LEY</span></div>
          <div class="pause-tabs" id="pause-tabs">
            <button class="pause-tab active" data-tab="map">MAPA</button>
            <button class="pause-tab" data-tab="settings">GRÁFICOS Y CLIMA</button>
            <button class="pause-tab" data-tab="progress">PROGRESO</button>
            <button class="pause-tab" data-tab="controls">CONTROLES</button>
          </div>
        </header>

        <main class="pause-content">
          <div class="pause-pane active" data-pane="map">
            <div class="pause-map-grid">
              <div class="pause-map-canvas-box">
                <canvas id="pause-map-canvas" width="420" height="420"></canvas>
              </div>
              <div class="pause-map-side">
                <h3>CIUDAD AUTÓNOMA · 2001</h3>
                <p class="pause-subcopy">Hacé clic izquierdo en el mapa para fijar un destino GPS (clic derecho para borrar).</p>
                <div class="map-legend vertical">
                  <div><span class="leg-box" style="border-color:#45e88c;color:#45e88c">$</span> Kiosco 24hs Lo de Pepe (Comida y Chaleco)</div>
                  <div><span class="leg-box" style="border-color:#ff5252;color:#ff5252">A</span> Armería El Fierro (Escopeta 12/70 y Soborno)</div>
                  <div><span class="leg-box" style="border-color:#ffba42;color:#ffba42">P</span> Pizzería El Imperio Porteño (Salud 100%)</div>
                  <div><span class="leg-box" style="border-color:#4da6ff;color:#4da6ff">H</span> Refugio Taller El Ruso (Guardar y Ropa)</div>
                  <div><span class="leg-box" style="border-color:#5cd67d;color:#5cd67d">H</span> Depto San Telmo ($25.000 · Renta)</div>
                  <div><span class="leg-box" style="border-color:#f0a642;color:#f0a642">H</span> Bar El Farolito ($65.000 · Renta)</div>
                  <div><span class="leg-box" style="border-color:#66d9a8;color:#66d9a8">H</span> Quinta Los Robles ($180.000 · Renta)</div>
                  <div><span class="leg-box" style="border-color:#ff4a4a;color:#ff4a4a">+</span> Hospital SAME (+)</div>
                  <div><span class="leg-box" style="border-color:#4da6ff;color:#4da6ff">P</span> Comisaría 1ª (P)</div>
                  <div><span class="leg-box" style="border-color:#d2262e;background:#b01c24;color:#fff">B</span> Subte B (4 estaciones)</div>
                  <div><span class="leg-box" style="border-color:#ff9f2e;color:#ff9f2e">▲</span> Saltos Únicos (Verde = completado)</div>
                  <div><span class="leg-box" style="border-color:#38f0ff;color:#38f0ff">◆</span> Clic: GPS (Izq: marcar · Der: quitar)</div>
                </div>
              </div>
            </div>
          </div>

          <div class="pause-pane" data-pane="settings">
            ${this._settingsMarkup('pause')}
          </div>

          <div class="pause-pane" data-pane="progress" id="pause-progress-pane"></div>

          <div class="pause-pane" data-pane="controls">
            ${this._controlsMarkup()}
          </div>
        </main>

        <footer class="pause-footer">
          <div class="pause-footer-left">
            <button class="action-btn ghost" id="pause-to-title">MENÚ PRINCIPAL</button>
            <button class="action-btn danger hidden" id="pause-abort-mission">ABANDONAR MISIÓN</button>
          </div>
          <button class="action-btn solid" id="pause-resume">REANUDAR (ESC)</button>
        </footer>
      </div>
    `;
    this.uiRoot.appendChild(this.pauseScreen);

    this._bindSettingsContainer(this.pauseScreen);
    this.elPauseMapCanvas = this.pauseScreen.querySelector('#pause-map-canvas');
    this.elProgressPane = this.pauseScreen.querySelector('#pause-progress-pane');
    this.elAbortMissionBtn = this.pauseScreen.querySelector('#pause-abort-mission');

    // Interactive Pause Tactical Map: left-click sets custom GPS pin, right-click clears it
    this.elPauseMapCanvas.addEventListener('click', (e) => {
      const rect = this.elPauseMapCanvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const nz = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const md = this.minimapData;
      const span = md.worldMax - md.worldMin;
      this.customGpsPin = {
        x: Math.round(md.worldMin + nx * span),
        z: Math.round(md.worldMin + nz * span)
      };
      if (this.cb.onUiClick) this.cb.onUiClick();
      this._renderTacticalMap(this.elPauseMapCanvas, this._lastPauseSnapshot);
      this.onCustomGpsChange?.(this.customGpsPin);
    });

    this.elPauseMapCanvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!this.customGpsPin) return;
      this.customGpsPin = null;
      if (this.cb.onUiClick) this.cb.onUiClick();
      this._renderTacticalMap(this.elPauseMapCanvas, this._lastPauseSnapshot);
      this.onCustomGpsChange?.(null);
    });

    this.elAbortMissionBtn.addEventListener('click', () => {
      if (this.cb.onUiClick) this.cb.onUiClick();
      if (this.cb.onAbortMission) this.cb.onAbortMission();
    });

    this.pauseScreen.querySelectorAll('.pause-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('mouseenter', () => {
        if (this.cb.onUiHover) this.cb.onUiHover();
      });
      tabBtn.addEventListener('click', () => {
        if (this.cb.onUiClick) this.cb.onUiClick();
        this._switchPauseTab(tabBtn.dataset.tab);
      });
    });

    this.pauseScreen.querySelector('#pause-resume').addEventListener('click', () => {
      if (this.cb.onResume) this.cb.onResume();
    });

    this.pauseScreen.querySelector('#pause-to-title').addEventListener('click', () => {
      if (this.cb.onReturnToTitle) this.cb.onReturnToTitle();
    });
  }

  _switchPauseTab(tabId) {
    this.activePauseTab = tabId;
    this.pauseScreen.querySelectorAll('.pause-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    this.pauseScreen.querySelectorAll('.pause-pane').forEach((p) => {
      p.classList.toggle('active', p.dataset.pane === tabId);
    });
  }

  showPause(muted, snapshot) {
    this.settings.muted = muted;
    this._lastPauseSnapshot = snapshot || null;
    if (snapshot && snapshot.customGpsPin !== undefined) {
      this.customGpsPin = snapshot.customGpsPin;
    }
    this._syncAllSettingsUI();
    this._renderTacticalMap(this.elPauseMapCanvas, snapshot);
    this._renderProgressPane(snapshot);
    this.elAbortMissionBtn.classList.toggle('hidden', !snapshot?.missionActive);

    this.titleScreen.classList.add('hidden');
    this.endScreen.classList.add('hidden');
    this.pauseScreen.classList.remove('hidden');
  }

  _renderProgressPane(snap) {
    if (!snap) return;
    const completed = snap.missionsCompleted || 0;
    const missionRows = MISSIONS_DATA.map((m, idx) => {
      const done = idx < completed;
      const active = idx === completed;
      const status = done ? 'COMPLETADA' : active ? 'EN CURSO' : 'PENDIENTE';
      const cls = done ? 'done' : active ? 'active' : '';
      const replayBtn = done
        ? `<button class="prog-replay-btn" data-replay-id="${m.id}">REJUGAR</button>`
        : `<span class="prog-m-status">${status}</span>`;
      return `
        <div class="prog-mission ${cls}">
          <span class="prog-m-name">${m.id}. ${m.title}</span>
          <span class="prog-m-reward">$${m.reward.toLocaleString('es-AR')}</span>
          ${replayBtn}
        </div>
      `;
    }).join('');

    const propsOwned = (snap.venues || []).filter((v) => v.kind === 'property' && v.owned).length;
    const propsTotal = (snap.venues || []).filter((v) => v.kind === 'property').length;
    const totalServices = Math.max(snap.taxiFares || 0, snap.serviceCompleted || 0);
    const stuntsDone = Array.isArray(snap.completedStunts)
      ? snap.completedStunts.length
      : snap.completedStunts instanceof Set
        ? snap.completedStunts.size
        : Number(snap.stuntsCompleted || 0);

    this.elProgressPane.innerHTML = `
      <div class="prog-grid">
        <div class="prog-col">
          <h3>HISTORIAL DE CAMPAÑA (${completed}/${MISSIONS_DATA.length})</h3>
          <div class="prog-mission-list">${missionRows}</div>
        </div>
        <div class="prog-col">
          <h3>ESTADO DEL PERSONAJE</h3>
          <div class="prog-kv"><span>Efectivo</span><strong>$${Math.floor(snap.money).toLocaleString('es-AR')} ARS</strong></div>
          <div class="prog-kv"><span>Propiedades propias</span><strong>${propsOwned} / ${propsTotal}</strong></div>
          <div class="prog-kv"><span>Renta sin cobrar</span><strong>$${Math.floor(snap.pendingRent || 0).toLocaleString('es-AR')} ARS</strong></div>
          <div class="prog-kv"><span>Escopeta 12/70</span><strong>${snap.shotgunUnlocked ? 'DESBLOQUEADA' : 'BLOQUEADA ($4.500)'}</strong></div>
          <div class="prog-kv"><span>Servicios (Taxi/FPF/SAME)</span><strong>${totalServices}</strong></div>
          <div class="prog-kv"><span>Saltos Únicos</span><strong>${stuntsDone} / ${STUNT_RAMPS.length}</strong></div>
        </div>
      </div>
    `;

    this.elProgressPane.querySelectorAll('.prog-replay-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.cb.onUiClick) this.cb.onUiClick();
        const id = Number(btn.dataset.replayId);
        if (this.cb.onReplayMission && id) this.cb.onReplayMission(id);
      });
    });
  }

  // ==================== 3. WIDESCREEN CINEMA BAJADO / EN CANA SCREEN ====================
  _buildEndScreen() {
    this.endScreen = document.createElement('div');
    this.endScreen.className = 'screen-end hidden';
    this.endScreen.innerHTML = `
      <div class="end-band" id="end-band">
        <div class="end-inner">
          <h2 class="end-headline" id="end-title">BAJADO</h2>
          <p class="end-line" id="end-desc">Te dejaron tirado en el asfalto porteño.</p>
          <div class="end-metrics">
            <span id="end-money">$0 ARS</span>
            <span class="end-sep">·</span>
            <span id="end-missions">0/4 MISIONES</span>
          </div>
          <div class="end-actions">
            <button class="action-btn solid" id="btn-retry">REINTENTAR</button>
            <button class="action-btn ghost" id="btn-end-title">MENÚ PRINCIPAL</button>
          </div>
        </div>
      </div>
    `;
    this.uiRoot.appendChild(this.endScreen);

    this.elEndBand = this.endScreen.querySelector('#end-band');
    this.elEndTitle = this.endScreen.querySelector('#end-title');
    this.elEndDesc = this.endScreen.querySelector('#end-desc');
    this.elEndMoney = this.endScreen.querySelector('#end-money');
    this.elEndMissions = this.endScreen.querySelector('#end-missions');

    this.endScreen.querySelector('#btn-retry').addEventListener('click', () => {
      this.hideAll();
      if (this.cb.onRestart) this.cb.onRestart();
    });

    this.endScreen.querySelector('#btn-end-title').addEventListener('click', () => {
      if (this.cb.onReturnToTitle) this.cb.onReturnToTitle();
    });
  }

  showEnd(type, money, missionsCompleted) {
    const isBusted = type === 'busted';
    this.elEndBand.classList.toggle('busted', isBusted);
    this.elEndTitle.textContent = isBusted ? 'EN CANA' : 'BAJADO';
    this.elEndDesc.textContent = isBusted
      ? 'La Federal te encerró y te llevó directo a la comisaría.'
      : 'Te dejaron tirado en el asfalto porteño.';
    this.elEndMoney.textContent = `$${Math.floor(money).toLocaleString('es-AR')} ARS`;
    this.elEndMissions.textContent = `${missionsCompleted}/${MISSIONS_DATA.length} MISIONES`;

    this.titleScreen.classList.add('hidden');
    this.pauseScreen.classList.add('hidden');
    this.endScreen.classList.remove('hidden');
  }

  showTitle() {
    this.refreshSaveSummary();
    this._closeTitleDrawer();
    this.pauseScreen.classList.add('hidden');
    this.endScreen.classList.add('hidden');
    this.titleScreen.classList.remove('hidden');
  }

  hideAll() {
    this.titleScreen.classList.add('hidden');
    this.pauseScreen.classList.add('hidden');
    this.endScreen.classList.add('hidden');
  }

  // Keyboard navigation on Title Screen, Pause Menu (Q/E or ArrowLeft/ArrowRight), and End Screen (Enter)
  _bindKeyboardNav() {
    const pauseOrder = ['map', 'settings', 'progress', 'controls'];
    window.addEventListener('keydown', (e) => {
      // End screen: Enter retries
      if (!this.endScreen.classList.contains('hidden')) {
        if (e.code === 'Enter') {
          e.preventDefault();
          const retryBtn = this.endScreen.querySelector('#btn-retry');
          if (retryBtn) retryBtn.click();
        }
        return;
      }

      // Pause screen: Q/E or ArrowLeft/ArrowRight switches tabs
      if (!this.pauseScreen.classList.contains('hidden')) {
        if (e.code === 'KeyQ' || e.code === 'ArrowLeft') {
          e.preventDefault();
          const idx = pauseOrder.indexOf(this.activePauseTab);
          const next = pauseOrder[(idx - 1 + pauseOrder.length) % pauseOrder.length];
          if (this.cb.onUiHover) this.cb.onUiHover();
          this._switchPauseTab(next);
        } else if (e.code === 'KeyE' || e.code === 'ArrowRight') {
          e.preventDefault();
          const idx = pauseOrder.indexOf(this.activePauseTab);
          const next = pauseOrder[(idx + 1) % pauseOrder.length];
          if (this.cb.onUiHover) this.cb.onUiHover();
          this._switchPauseTab(next);
        }
        return;
      }

      if (this.titleScreen.classList.contains('hidden')) return;

      if (e.code === 'Escape' && this.activeTitlePanel) {
        this._closeTitleDrawer();
        return;
      }

      const visibleIndices = this.titleNavButtons
        .map((b, i) => (!b.classList.contains('hidden') ? i : -1))
        .filter((i) => i !== -1);
      if (!visibleIndices.length) return;

      const pos = Math.max(0, visibleIndices.indexOf(this.focusedNavIndex));
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this._setFocusedNav(visibleIndices[(pos + 1) % visibleIndices.length]);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this._setFocusedNav(visibleIndices[(pos - 1 + visibleIndices.length) % visibleIndices.length]);
      } else if (e.code === 'Enter') {
        e.preventDefault();
        const target = this.titleNavButtons[this.focusedNavIndex];
        if (target && !target.classList.contains('hidden')) target.click();
      }
    });
  }
}
