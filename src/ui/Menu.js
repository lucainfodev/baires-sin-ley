/**
 * Start Screen ("BAIRES: SIN LEY" -> JUGAR) and Endgame Overlays ("BAJADO" / "EN CANA")
 * with instant restart.
 */
export class Menu {
  constructor(uiRoot, onStart, onRestart) {
    this.uiRoot = uiRoot;
    this.onStart = onStart;
    this.onRestart = onRestart;

    this._buildStartMenu();
    this._buildEndMenu();
  }

  _buildStartMenu() {
    this.startOverlay = document.createElement('div');
    this.startOverlay.className = 'menu-overlay';
    this.startOverlay.innerHTML = `
      <div class="menu-card">
        <div class="menu-kicker">BUENOS AIRES · RÍO DE LA PLATA · 2001</div>
        <div class="menu-title">BAIRES: <span>SIN LEY</span></div>
        <p class="menu-desc">
          Noche cerrada en la ciudad. El Ruso te espera en el taller con cuatro laburos pesados:
          entregas al Puerto, autos calientes frente al Obelisco, ajustes en el Sur y fuga por la Dársena.
        </p>
        <div class="menu-controls">
          <div><b>WASD</b> Caminar / Manejar</div>
          <div><b>MOUSE / Q</b> Girar cámara</div>
          <div><b>SHIFT</b> Correr</div>
          <div><b>ESPACIO</b> Saltar / Derrapar</div>
          <div><b>F / E</b> Entrar o salir del auto</div>
          <div><b>CLICK IZQ</b> Disparar</div>
          <div><b>1 / 2</b> Pistola 9mm / Subfusil</div>
          <div><b>MINIMAPA</b> Seguí el marcador</div>
        </div>
        <button class="menu-btn" id="btn-play">JUGAR</button>
      </div>
    `;
    this.uiRoot.appendChild(this.startOverlay);

    this.startOverlay.querySelector('#btn-play').addEventListener('click', () => {
      this.hideAll();
      if (this.onStart) this.onStart();
    });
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
      if (this.onRestart) this.onRestart();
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
    this.endOverlay.classList.remove('hidden');
  }

  hideAll() {
    this.startOverlay.classList.add('hidden');
    this.endOverlay.classList.add('hidden');
  }
}
