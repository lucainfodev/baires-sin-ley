/**
 * Handles keyboard, mouse aiming/firing, pointer lock, and one-shot edge triggers.
 */
export class InputManager {
  constructor(domElement) {
    this.domElement = domElement;
    this.keys = new Set();
    this.justPressed = new Set();

    this.mouseDown = false;
    this.mouseJustPressed = false;
    this.rightMouseDown = false;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.pointerLocked = false;
    this.enabled = false;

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
      this.mouseDown = false;
      this.rightMouseDown = false;
    });

    this.domElement.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (e.button === 0) {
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
        this.rightMouseDown = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) this.rightMouseDown = false;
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
      this.pointerLocked = document.pointerLockElement === this.domElement;
    });
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (!flag) {
      this.keys.clear();
      this.justPressed.clear();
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
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.justPressed.has(code);
  }

  consumeMouseDelta() {
    let dx = this.mouseDeltaX;
    let dy = this.mouseDeltaY;

    // Keyboard camera orbit fallback (Q/E) so trackpad users can orbit easily too
    if (this.isDown('KeyQ')) dx -= 18;
    if (this.isDown('KeyR')) {
      // Reserve R for optional camera reset or reload
    }

    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    return { x: dx, y: dy };
  }

  endFrame() {
    this.justPressed.clear();
    this.mouseJustPressed = false;
  }
}
