/**
 * Start Menu ("BAIRES: SIN LEY"), Pause/Settings Menu (Quality, Time, Weather, Audio, FPS),
 * and Endgame Overlays ("BAJADO" / "EN CANA").
 */
export class Menu {
  constructor(uiRoot, callbacks) {
    this.uiRoot = uiRoot;
    this.cb = callbacks;

    this._buildStartMenu();
    this._buildPauseMenu();
    this._buildEndMenu();
  }

  _buildStartMenu() {
    this.startOverlay = document.createElement('div');
    this.startOverlay.className = 'menu-overlay';
    this.startOverlay.innerHTML = `
      <div class="menu-card">
        <div class="menu-kicker">BUENOS AIRES · RÍO DE LA PLATA · 2001 · EDICIÓN 2.0</div>
        <div class="menu-title">BAIRES: <span>SIN LEY</span></div>
        <p class="menu-desc">
          Ciudad viva porteña: Colectivos Línea 60, semáforos, SUBTE, puestos de diarios,
          Chapa y Pintura en Taller El Ruso, Modo Taxista, Nitro, Radio Porteña y 4 misiones pesadas.
        </p>
        <div class="menu-controls">
          <div><b>WASD</b> Caminar / Manejar</div>
          <div><b>SHIFT</b> Correr / Nitro en auto</div>
          <div><b>ESPACIO</b> Saltar / Derrapar</div>
          <div><b>F / E</b> Entrar o salir del auto</div>
          <div><b>R / H</b> Radio Porteña / Bocina</div>
          <div><b>T / G / U</b> Taxi / Taller El Ruso</div>
          <div><b>CLICK / 1-2</b> Disparar / Arma</div>
          <div><b>ESC / M</b> Ajustes y Calidad / Mute</div>
        </div>
        <button class="menu-btn" id="btn-play">JUGAR</button>
      </div>
    `;
    this.uiRoot.appendChild(this.startOverlay);

    this.startOverlay.querySelector('#btn-play').addEventListener('click', () => {
      this.hideAll();
      if (this.cb.onStart) this.cb.onStart();
    });
  }

  _buildPauseMenu() {
    this.pauseOverlay = document.createElement('div');
    this.pauseOverlay.className = 'menu-overlay hidden';
    this.pauseOverlay.innerHTML = `
      <div class="menu-card settings-card">
        <div class="menu-kicker">PAUSA · RENDIMIENTO Y AMBIENTACIÓN</div>
        <div class="menu-title" style="font-size:34px">AJUSTES <span>GRÁFICOS</span></div>

        <div class="settings-group">
          <label>CALIDAD GRÁFICA (FPS)</label>
          <div class="settings-pills" data-group="quality">
            <button class="pill-btn" data-val="low">BAJA</button>
            <button class="pill-btn active" data-val="medium">MEDIA</button>
            <button class="pill-btn" data-val="high">ALTA</button>
          </div>
        </div>

        <div class="settings-group">
          <label>HORARIO PORTEÑO</label>
          <div class="settings-pills" data-group="time">
            <button class="pill-btn active" data-val="auto">AUTO</button>
            <button class="pill-btn" data-val="sunset">ATARDECER</button>
            <button class="pill-btn" data-val="night">NOCHE</button>
            <button class="pill-btn" data-val="dawn">MADRUGADA</button>
          </div>
        </div>

        <div class="settings-group">
          <label>CLIMA</label>
          <div class="settings-pills" data-group="weather">
            <button class="pill-btn active" data-val="auto">AUTO</button>
            <button class="pill-btn" data-val="clear">SECO</button>
            <button class="pill-btn" data-val="rain">LLOVIZNA</button>
            <button class="pill-btn" data-val="fog">NIEBLA</button>
          </div>
        </div>

        <div class="settings-toggles">
          <button class="pill-btn" id="btn-toggle-fps">CONTADOR FPS: OFF</button>
          <button class="pill-btn" id="btn-toggle-mute">AUDIO: ACTIVO (M)</button>
        </div>

        <button class="menu-btn" id="btn-resume">REANUDAR</button>
      </div>
    `;
    this.uiRoot.appendChild(this.pauseOverlay);

    // Wire pill option groups
    this.pauseOverlay.querySelectorAll('.settings-pills').forEach((container) => {
      const group = container.dataset.group;
      container.querySelectorAll('.pill-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          container.querySelectorAll('.pill-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          const val = btn.dataset.val;
          if (group === 'quality' && this.cb.onQualityChange) this.cb.onQualityChange(val);
          if (group === 'time' && this.cb.onTimeChange) this.cb.onTimeChange(val);
          if (group === 'weather' && this.cb.onWeatherChange) this.cb.onWeatherChange(val);
        });
      });
    });

    this.btnFps = this.pauseOverlay.querySelector('#btn-toggle-fps');
    this.btnMute = this.pauseOverlay.querySelector('#btn-toggle-mute');

    this.btnFps.addEventListener('click', () => {
      if (this.cb.onToggleFps) {
        const visible = this.cb.onToggleFps();
        this.btnFps.textContent = `CONTADOR FPS: ${visible ? 'ON' : 'OFF'}`;
        this.btnFps.classList.toggle('active', visible);
      }
    });

    this.btnMute.addEventListener('click', () => {
      if (this.cb.onToggleMute) {
        const muted = this.cb.onToggleMute();
        this.syncMuteLabel(muted);
      }
    });

    this.pauseOverlay.querySelector('#btn-resume').addEventListener('click', () => {
      if (this.cb.onResume) this.cb.onResume();
    });
  }

  syncMuteLabel(muted) {
    this.btnMute.textContent = muted ? 'AUDIO: SILENCIADO (M)' : 'AUDIO: ACTIVO (M)';
    this.btnMute.classList.toggle('active', muted);
  }

  showPause(muted) {
    this.syncMuteLabel(muted);
    this.startOverlay.classList.add('hidden');
    this.endOverlay.classList.add('hidden');
    this.pauseOverlay.classList.remove('hidden');
  }

  _buildEndMenu() {
    this.endOverlay = document.createElement('div');
    this.endOverlay.className = 'menu-overlay hidden';
    this.endOverlay.innerHTML = `
      <div class="menu-card endgame" id="end-card">
        <div class="menu-kicker" id="end-kicker">FIN DEL RECORRIDO</div>
        <div class="menu-title" id="end-title">BAJADO</div>
        <p class="menu-desc" id="end-desc">
          Te dejaron tirado en el asfalto porteño. Volvé al taller y arreglá cuentas.
        </p>
        <div class="menu-stats">
          <div id="end-money">PLATA: $0</div>
          <div id="end-missions">MISIONES: 0/4</div>
        </div>
        <button class="menu-btn" id="btn-retry">REINTENTAR</button>
      </div>
    `;
    this.uiRoot.appendChild(this.endOverlay);

    this.endCard = this.endOverlay.querySelector('#end-card');
    this.endTitle = this.endOverlay.querySelector('#end-title');
    this.endDesc = this.endOverlay.querySelector('#end-desc');
    this.endMoney = this.endOverlay.querySelector('#end-money');
    this.endMissions = this.endOverlay.querySelector('#end-missions');

    this.endOverlay.querySelector('#btn-retry').addEventListener('click', () => {
      this.hideAll();
      if (this.cb.onRestart) this.cb.onRestart();
    });
  }

  showEnd(type, money, missionsCompleted) {
    const isBusted = type === 'busted';
    this.endCard.classList.toggle('busted', isBusted);
    this.endTitle.textContent = isBusted ? 'EN CANA' : 'BAJADO';
    this.endDesc.textContent = isBusted
      ? 'La Federal te encerró y te mandó directo a la comisaría. Volvé a intentarlo.'
      : 'Te dejaron tirado en el asfalto porteño. Volvé al taller y arreglá cuentas.';
    this.endMoney.textContent = `PLATA: $${Math.floor(money).toLocaleString('es-AR')} ARS`;
    this.endMissions.textContent = `MISIONES: ${missionsCompleted}/4`;

    this.startOverlay.classList.add('hidden');
    this.pauseOverlay.classList.add('hidden');
    this.endOverlay.classList.remove('hidden');
  }

  hideAll() {
    this.startOverlay.classList.add('hidden');
    this.pauseOverlay.classList.add('hidden');
    this.endOverlay.classList.add('hidden');
  }
}
