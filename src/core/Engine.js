import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Optimized Nocturnal Remaster Engine (Locked 60 FPS):
 * - Capped 1.5x pixelRatio + Half-Res UnrealBloomPass (clean selective bloom, zero glare saturation)
 * - Tight 1024px player-following PCFSoftShadowMap Moonlight
 * - Balanced subtle PMREM nocturnal reflections + Moon disc in the porteño night sky
 * - Dynamic Vehicle Headlight SpotLight & Gunfire/Explosion Flash Light
 */
export class Engine {
  constructor(container) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1220);
    this.scene.fog = new THREE.FogExp2(0x0b1322, 0.0044);

    this.camera = new THREE.PerspectiveCamera(
      62,
      window.innerWidth / window.innerHeight,
      0.2,
      440
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    // Capped at 1.5 for rock-solid 60 FPS on HiDPI displays while staying razor sharp
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this._setupEnvironmentMap();
    this._setupLighting();
    this._setupPostProcessing();

    this.camYaw = 0;
    this.camPitch = 0.28;
    this.camPos = new THREE.Vector3(-188, 8, 128);
    this.camLookAt = new THREE.Vector3(-188, 2, 112);
    this.shakeTime = 0;
    this.shakeIntensity = 0;

    this._desiredPos = new THREE.Vector3();
    this._desiredLook = new THREE.Vector3();
    this._rayDir = new THREE.Vector3();

    this._onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
      this.bloomPass.setSize(Math.floor(w * 0.5), Math.floor(h * 0.5));
    };
    window.addEventListener('resize', this._onResize);
  }

  /**
   * Subtle dark-night PMREM environment for crisp automotive metallic/glass reflections
   * without blowing out asphalt or creating oily shine.
   */
  _setupEnvironmentMap() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0b1526);

    const warmMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, 0.65) });
    const coolMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.95, 1.55) });

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const strips = [
      { pos: [0, 3, -14], scale: [18, 2.0, 0.5], mat: warmMat },
      { pos: [14, 4, 0], scale: [0.5, 1.8, 16], mat: coolMat },
      { pos: [-14, 3.5, 2], scale: [0.5, 2.0, 14], mat: warmMat },
      { pos: [0, 14, 0], scale: [12, 0.4, 12], mat: coolMat }
    ];
    for (const s of strips) {
      const m = new THREE.Mesh(boxGeo, s.mat);
      m.position.set(s.pos[0], s.pos[1], s.pos[2]);
      m.scale.set(s.scale[0], s.scale[1], s.scale[2]);
      envScene.add(m);
    }

    const envRT = pmrem.fromScene(envScene, 0.06);
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();
  }

  _setupLighting() {
    const hemi = new THREE.HemisphereLight(0x6c90bc, 0x202530, 0.92);
    this.scene.add(hemi);

    // Optimized 1024px tight-frustum moonlight casting crisp shadows around the player
    this.moonLight = new THREE.DirectionalLight(0xaad0fa, 1.15);
    this.moonLight.position.set(-55, 95, -45);
    this.moonLight.castShadow = true;
    this.moonLight.shadow.mapSize.width = 1024;
    this.moonLight.shadow.mapSize.height = 1024;
    this.moonLight.shadow.camera.near = 15;
    this.moonLight.shadow.camera.far = 210;
    const d = 56;
    this.moonLight.shadow.camera.left = -d;
    this.moonLight.shadow.camera.right = d;
    this.moonLight.shadow.camera.top = d;
    this.moonLight.shadow.camera.bottom = -d;
    this.moonLight.shadow.bias = -0.0006;
    this.moonLight.shadow.normalBias = 0.04;
    this.scene.add(this.moonLight);
    this.scene.add(this.moonLight.target);

    // Warm city skyline rim light
    const cityFill = new THREE.DirectionalLight(0xeba95c, 0.46);
    cityFill.position.set(100, 55, 120);
    this.scene.add(cityFill);

    // Active driven vehicle headlight SpotLight
    this.headlightSpot = new THREE.SpotLight(0xfff0cc, 0, 54, Math.PI * 0.25, 0.55, 1.35);
    this.headlightSpot.position.set(0, 1.2, 0);
    this.scene.add(this.headlightSpot);
    this.scene.add(this.headlightSpot.target);

    // Dynamic gunfire / explosion PointLight
    this.flashLight = new THREE.PointLight(0xffb84d, 0, 22, 1.8);
    this.scene.add(this.flashLight);
    this.flashTimer = 0;

    // Cinematic Buenos Aires night sky dome + glowing full moon
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 16;
    skyCanvas.height = 256;
    const ctx = skyCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#050912');
    grad.addColorStop(0.4, '#0d1729');
    grad.addColorStop(0.66, '#1a2b44');
    grad.addColorStop(0.82, '#2a303f');
    grad.addColorStop(0.94, '#302b30');
    grad.addColorStop(1.0, '#141820');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 256);

    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyGeo = new THREE.SphereGeometry(380, 18, 12);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false
    });
    this.skyGroup = new THREE.Group();
    this.skyGroup.add(new THREE.Mesh(skyGeo, skyMat));

    // Glowing nocturnal full moon over the city
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(11, 14, 14),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.5, 1.7), fog: false })
    );
    moon.position.set(-165, 175, -140);
    this.skyGroup.add(moon);

    this.scene.add(this.skyGroup);
  }

  _setupPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    // Half-resolution selective bloom: 4x faster and clean (zero glare washout)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.floor(window.innerWidth * 0.5)),
        Math.max(1, Math.floor(window.innerHeight * 0.5))
      ),
      0.35, // tasteful strength
      0.36, // tight radius
      0.86  // high threshold: only HDR neons, headlights, sirens & explosions bloom
    );
    this.composer.addPass(this.bloomPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);
  }

  triggerFlashLight(x, y, z, colorHex = 0xffbd55, intensity = 5.5, duration = 0.08) {
    this.flashLight.color.setHex(colorHex);
    this.flashLight.position.set(x, y, z);
    this.flashLight.intensity = intensity;
    this.flashTimer = Math.max(this.flashTimer, duration);
  }

  addScreenShake(intensity = 0.6, duration = 0.4) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  updateDynamicLights(dt, player) {
    const sx = Math.round(player.x * 0.5) * 2;
    const sz = Math.round(player.z * 0.5) * 2;
    this.moonLight.position.set(sx - 55, 95, sz - 45);
    this.moonLight.target.position.set(sx, 0, sz);

    const v = player.inVehicle;
    if (v && !v.exploded) {
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      this.headlightSpot.intensity = 5.2;
      this.headlightSpot.position.set(v.x + fwdX * (v.halfL + 0.2), 1.05, v.z + fwdZ * (v.halfL + 0.2));
      this.headlightSpot.target.position.set(v.x + fwdX * 26, 0.1, v.z + fwdZ * 26);
    } else {
      this.headlightSpot.intensity = 0;
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.flashLight.intensity = 0;
    }
  }

  updateCamera(dt, target, isDriving, input, collisions) {
    const mouseDelta = input.consumeMouseDelta();
    if (Math.abs(mouseDelta.x) > 0.0001 || Math.abs(mouseDelta.y) > 0.0001) {
      this.camYaw -= mouseDelta.x * 0.0028;
      this.camPitch = Math.max(0.08, Math.min(0.85, this.camPitch + mouseDelta.y * 0.0022));
    }

    if (isDriving) {
      const speed = Math.abs(target.speed || 0);
      if (speed > 2.0 && Math.abs(mouseDelta.x) < 0.01) {
        const behindYaw = target.yaw + Math.PI;
        let diff = behindYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * Math.min(1, dt * 3.4);
      }

      const targetFov = 64 + Math.min(16, speed * 0.38);
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
    } else {
      const targetFov = 60;
      if (Math.abs(this.camera.fov - targetFov) > 0.1) {
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
        this.camera.updateProjectionMatrix();
      }
    }

    const dist = isDriving ? 10.2 : 5.6;
    const height = isDriving ? 3.8 : 2.3;
    const pivotY = isDriving ? 1.5 : 1.68;

    const pivotX = target.x;
    const pivotZ = target.z;

    const horizDist = dist * Math.cos(this.camPitch);
    const idealX = pivotX + Math.sin(this.camYaw) * horizDist;
    const idealY = pivotY + height * 0.45 + dist * Math.sin(this.camPitch);
    const idealZ = pivotZ + Math.cos(this.camYaw) * horizDist;

    this._desiredPos.set(idealX, idealY, idealZ);

    if (collisions) {
      this._rayDir.set(idealX - pivotX, idealY - pivotY, idealZ - pivotZ);
      const fullDist = this._rayDir.length();
      if (fullDist > 0.1) {
        this._rayDir.divideScalar(fullDist);
        const hit = collisions.raycastStatic(
          pivotX,
          pivotY,
          pivotZ,
          this._rayDir.x,
          this._rayDir.y,
          this._rayDir.z,
          fullDist
        );
        if (hit) {
          const safeDist = Math.max(1.6, hit.distance - 0.65);
          this._desiredPos.set(
            pivotX + this._rayDir.x * safeDist,
            Math.max(1.1, pivotY + this._rayDir.y * safeDist),
            pivotZ + this._rayDir.z * safeDist
          );
        }
      }
    }

    const smooth = 1 - Math.exp(-(isDriving ? 9.5 : 12.0) * dt);
    this.camPos.lerp(this._desiredPos, smooth);

    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const mag = this.shakeIntensity * Math.max(0, this.shakeTime * 2);
      sx = (Math.random() - 0.5) * mag;
      sy = (Math.random() - 0.5) * mag;
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);

    const lookAhead = isDriving ? 2.4 : 0.7;
    const lookX = pivotX - Math.sin(this.camYaw) * lookAhead;
    const lookZ = pivotZ - Math.cos(this.camYaw) * lookAhead;
    this._desiredLook.set(lookX, pivotY + 0.25, lookZ);
    this.camLookAt.lerp(this._desiredLook, smooth);
    this.camera.lookAt(this.camLookAt);

    if (this.skyGroup) {
      this.skyGroup.position.set(pivotX, 0, pivotZ);
    }
  }

  updateMenuCamera(time) {
    const r = 48;
    this.camera.position.set(
      Math.cos(time * 0.16) * r,
      23 + Math.sin(time * 0.25) * 3.5,
      Math.sin(time * 0.16) * r
    );
    this.camera.lookAt(0, 14, 0);
    this.moonLight.position.set(-55, 95, -45);
    this.moonLight.target.position.set(0, 0, 0);
    if (this.skyGroup) this.skyGroup.position.set(0, 0, 0);
  }

  render() {
    this.composer.render();
  }
}
