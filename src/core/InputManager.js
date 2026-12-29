/**
 * Handles keyboard, mouse aiming/firing, pointer lock, basic Gamepad API, and one-shot edge triggers.
 */
export class InputManager {
  constructor(domElement) {
    this.domElement = domElement;
    this.keys = new Set();
    this.justPressed = new Set();

    this.mouseDown = false;
    this.mouseJustPressed = false;
    this.rightMouseDown = false;
    this._mouseLeftDown = false;
    this._mouseRightDown = false;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.pointerLocked = false;
    this.enabled = false;

    // Configurable camera feel
    this.mouseSensitivity = 1.0;
    this.invertY = false;

    // Optional lifecycle callbacks
    this.onPointerLockLost = null;
    this.onPausePressed = null;

    // Lightweight zero-allocation Gamepad API state
    this.gamepadConnected = false;
    this.gamepadWeaponDelta = 0;
    this._mouseDelta = { x: 0, y: 0 };
    this._gpMove = { x: 0, y: 0 };
    this._gpLook = { x: 0, y: 0 };
    this._gpPrevButtons = new Uint8Array(16);
    this._gpHeldKeys = new Set();
    this._gpFireDown = false;
    this._gpAimDown = false;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this._mouseLeftDown = false;
      this._mouseRightDown = false;
      this.mouseDown = this._gpFireDown;
      this.rightMouseDown = this._gpAimDown;
    });

    this.domElement.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (e.button === 0) {
        this._mouseLeftDown = true;
        this.mouseDown = true;
        this.mouseJustPressed = true;
        // Request pointer lock on canvas click for smooth TPS camera aim
        if (!this.pointerLocked && this.domElement.requestPointerLock) {
          try {
            this.domElement.requestPointerLock();
          } catch (_) {
            // Pointer lock may be unavailable in some embedded frames; fallback still works
          }
        }
      } else if (e.button === 2) {
        this._mouseRightDown = true;
        this.rightMouseDown = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this._mouseLeftDown = false;
        this.mouseDown = this._gpFireDown;
      }
      if (e.button === 2) {
        this._mouseRightDown = false;
        this.rightMouseDown = this._gpAimDown;
      }
    });

    this.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.pointerLocked || this.rightMouseDown) {
        this.mouseDeltaX += e.movementX || 0;
        this.mouseDeltaY += e.movementY || 0;
      }
    });

    document.addEventListener('pointerlockchange', () => {
      const wasLocked = this.pointerLocked;
      this.pointerLocked = document.pointerLockElement === this.domElement;
      if (this.enabled && wasLocked && !this.pointerLocked && typeof this.onPointerLockLost === 'function') {
        this.onPointerLockLost();
      }
    });
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (!flag) {
      this.keys.clear();
      this.justPressed.clear();
      this._gpHeldKeys.clear();
      const prevStart = this._gpPrevButtons[9];
      this._gpPrevButtons.fill(0);
      this._gpPrevButtons[9] = prevStart;
      this.gamepadWeaponDelta = 0;
      this._gpMove.x = 0;
      this._gpMove.y = 0;
      this._gpLook.x = 0;
      this._gpLook.y = 0;
      this._gpFireDown = false;
      this._gpAimDown = false;
      this._mouseLeftDown = false;
      this._mouseRightDown = false;
      this.mouseDown = false;
      this.mouseJustPressed = false;
      this.rightMouseDown = false;
      if (document.pointerLockElement === this.domElement && document.exitPointerLock) {
        try {
          document.exitPointerLock();
        } catch (_) {}
      }
    }
  }

  isDown(code) {
    return this.keys.has(code) || this._gpHeldKeys.has(code);
  }

  wasPressed(code) {
    return this.justPressed.has(code);
  }

  _applyDeadzone(value, deadzone = 0.18) {
    const abs = Math.abs(value);
    if (abs < deadzone) return 0;
    return Math.sign(value) * ((abs - deadzone) / (1 - deadzone));
  }

  /**
   * Polls the first connected standard Gamepad (Xbox/DualShock).
   * Zero-allocation and gracefully ignored when no gamepad is connected.
   * When pauseOnly is true, only polls Start (button 9) so the player can unpause.
   */
  pollGamepad(dt = 0.016, pauseOnly = false) {
    if ((!this.enabled && !pauseOnly) || typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      this._gpMove.x = 0;
      this._gpMove.y = 0;
      this._gpLook.x = 0;
      this._gpLook.y = 0;
      return;
    }

    let gp = null;
    try {
      const pads = navigator.getGamepads();
      if (pads) {
        for (let i = 0; i < pads.length; i++) {
          if (pads[i] && pads[i].connected) {
            gp = pads[i];
            break;
          }
        }
      }
    } catch (_) {
      return;
    }

    if (!gp) {
      if (this.gamepadConnected) {
        this.gamepadConnected = false;
        this.gamepadWeaponDelta = 0;
        this._gpMove.x = 0;
        this._gpMove.y = 0;
        this._gpLook.x = 0;
        this._gpLook.y = 0;
        this._gpHeldKeys.clear();
        this._gpPrevButtons.fill(0);
        this._gpFireDown = false;
        this._gpAimDown = false;
        this.mouseDown = this._mouseLeftDown;
        this.rightMouseDown = this._mouseRightDown;
      }
      return;
    }

    this.gamepadConnected = true;

    const btns = gp.buttons;
    const isBtnDown = (idx) => {
      if (idx >= btns.length) return false;
      const b = btns[idx];
      return !!(b && (b.pressed || b.value > 0.25));
    };

    // Start (9) -> Pause/Unpause callback on rising edge (works even while paused)
    const startDown = isBtnDown(9);
    const prevStart = this._gpPrevButtons[9] === 1;
    this._gpPrevButtons[9] = startDown ? 1 : 0;
    if (startDown && !prevStart && typeof this.onPausePressed === 'function') {
      this.onPausePressed();
    }

    if (pauseOnly || !this.enabled) {
      this._gpMove.x = 0;
      this._gpMove.y = 0;
      this._gpLook.x = 0;
      this._gpLook.y = 0;
      return;
    }

    // Left stick: x = right/steer (-1..1), y = forward/throttle (-1..1)
    const axes = gp.axes;
    const lx = axes.length > 0 ? this._applyDeadzone(axes[0]) : 0;
    const ly = axes.length > 1 ? this._applyDeadzone(axes[1]) : 0;
    this._gpMove.x = lx;
    this._gpMove.y = -ly;

    // Right stick: camera delta accumulated for consumeMouseDelta()
    const rx = axes.length > 2 ? this._applyDeadzone(axes[2]) : 0;
    const ry = axes.length > 3 ? this._applyDeadzone(axes[3]) : 0;
    const lookScale = Math.min(0.05, Math.max(0.001, dt)) * 840;
    this._gpLook.x += rx * lookScale;
    this._gpLook.y += ry * lookScale;

    const syncKeyButton = (idx, code) => {
      const down = isBtnDown(idx);
      const prev = this._gpPrevButtons[idx] === 1;
      if (down) {
        this._gpHeldKeys.add(code);
        if (!prev) this.justPressed.add(code);
      } else {
        this._gpHeldKeys.delete(code);
      }
      this._gpPrevButtons[idx] = down ? 1 : 0;
    };

    // Standard Xbox/DualShock mapping:
    // A=Jump, B=Crouch, X=Reload/Radio, Y=Enter/Exit, L3=Sprint/Nitro, R3=Melee,
    // D-Pad Up=Horn/Siren, D-Pad Down=Dodge Roll
    syncKeyButton(0, 'Space');
    syncKeyButton(1, 'ControlLeft');
    syncKeyButton(2, 'KeyR');
    syncKeyButton(3, 'KeyF');
    syncKeyButton(10, 'ShiftLeft');
    syncKeyButton(11, 'KeyV');
    syncKeyButton(12, 'KeyH');
    syncKeyButton(13, 'KeyC');

    // D-Pad Left (14) / Right (15) -> weapon cycle delta (edge-triggered)
    const dpadLeft = isBtnDown(14);
    if (dpadLeft && this._gpPrevButtons[14] !== 1) this.gamepadWeaponDelta = -1;
    this._gpPrevButtons[14] = dpadLeft ? 1 : 0;

    const dpadRight = isBtnDown(15);
    if (dpadRight && this._gpPrevButtons[15] !== 1) this.gamepadWeaponDelta = 1;
    this._gpPrevButtons[15] = dpadRight ? 1 : 0;

    // LT (6) -> Aim, RT (7) -> Fire
    const aimDown = isBtnDown(6);
    this._gpAimDown = aimDown;
    this.rightMouseDown = this._mouseRightDown || aimDown;
    this._gpPrevButtons[6] = aimDown ? 1 : 0;

    const fireDown = isBtnDown(7);
    const prevFire = this._gpPrevButtons[7] === 1;
    this._gpFireDown = fireDown;
    this.mouseDown = this._mouseLeftDown || fireDown;
    if (fireDown && !prevFire) {
      this.mouseJustPressed = true;
    }
    this._gpPrevButtons[7] = fireDown ? 1 : 0;
  }

  /**
   * Returns reusable { x, y } left-stick vector (x: right/steer -1..1, y: forward/throttle -1..1).
   */
  getGamepadMove() {
    return this._gpMove;
  }

  consumeMouseDelta(isAiming = false) {
    const sens = this.mouseSensitivity;
    let dx = (this.mouseDeltaX + this._gpLook.x) * sens;
    let dy = (this.mouseDeltaY + this._gpLook.y) * sens;

    // Keyboard camera orbit fallback (Q = left, Z = right);
    // disabled while aiming so Q switches ADS shoulder cleanly without yanking camera left.
    if (!isAiming && !this.rightMouseDown) {
      if (this.isDown('KeyQ')) dx -= 18 * sens;
      if (this.isDown('KeyZ')) dx += 18 * sens;
    }

    if (this.invertY) {
      dy = -dy;
    }

    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this._gpLook.x = 0;
    this._gpLook.y = 0;
    this._mouseDelta.x = dx;
    this._mouseDelta.y = dy;
    return this._mouseDelta;
  }

  endFrame() {
    this.justPressed.clear();
    this.mouseJustPressed = false;
    this.gamepadWeaponDelta = 0;
  }
}
