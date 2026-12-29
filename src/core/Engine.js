import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { QUALITY_PRESETS, TIME_MODES, WEATHER_MODES } from '../config/constants.js';

/**
 * BAIRES: SIN LEY v2.0 Engine:
 * - Live Graphic Quality Presets (Baja / Media / Alta) with zero page reload
 * - Continuous Atardecer -> Noche Noir -> Madrugada cycle + Dynamic Weather (Seco/Llovizna/Niebla)
 * - Half-Res selective UnrealBloomPass + Tight player-following shadow frustum
 * - Zero-allocation update loop & refined TPS camera with nitro FOV kick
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
      330
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this._renderFrameCount = 0;
    container.appendChild(this.renderer.domElement);

    // WebGL context loss resilience
    this.contextLost = false;
    this.onContextLost = null;
    this.onContextRestored = null;
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
      if (this.onContextLost) this.onContextLost();
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.applyQuality(this.qualityId);
      if (this.onContextRestored) this.onContextRestored();
    });

    // Atmosphere & Quality state
    this.qualityId = 'medium';
    this.timeMode = 'auto';
    this.weatherMode = 'auto';
    this.cyclePhase = 0.42; // 0 = sunset, 0.5 = deep night, 0.9 = dawn -> wraps smoothly
    this.weatherCycleTimer = 0;
    this.activeWeatherKey = 'rain';
    this.currentRainStrength = 0.8;
    this._lightningCooldown = 14 + Math.random() * 12;
    this._lightningFlash = 0;
    this.onThunder = null;

    // Pre-allocated atmosphere colors (zero per-frame allocations!)
    this._colSunsetSky = new THREE.Color(0x2e2138);
    this._colNightSky = new THREE.Color(0x0a1220);
    this._colDawnSky = new THREE.Color(0x1b2b42);

    this._colSunsetFog = new THREE.Color(0x3a2638);
    this._colNightFog = new THREE.Color(0x0b1322);
    this._colDawnFog = new THREE.Color(0x21354f);

    this._colSunsetKey = new THREE.Color(0xf29f66);
    this._colNightKey = new THREE.Color(0xaad0fa);
    this._colDawnKey = new THREE.Color(0x8ec5e8);

    this._tmpSky = new THREE.Color();
    this._tmpFog = new THREE.Color();
    this._tmpKey = new THREE.Color();
    this.recoilPitchOffset = 0;

    this._setupEnvironmentMap();
    this._setupLighting();
    this._setupPostProcessing();
    this.applyQuality('medium');

    // Camera state
    this.camYaw = 0;
    this.camPitch = 0.28;
    this.camPos = new THREE.Vector3(-188, 8, 128);
    this.camLookAt = new THREE.Vector3(-188, 2, 112);
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.adsBlend = 0;
    this.shoulderSide = 1;
    this.shoulderOffsetCur = 0.24;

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
      this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    };
    window.addEventListener('resize', this._onResize);
  }

  _setupEnvironmentMap() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0b1526);

    // Rich Buenos Aires night urban IBL: sodium streetlamps, cool avenue glow, neon accents & dark zenith
    const warmMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.45, 0.72) });
    const coolMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 1.25, 2.0) });
    const neonMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 0.55, 0.85) });
    const skyGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.48, 0.78) });
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);

    for (const [pos, scale, mat] of [
      [[0, 3.2, -14], [20, 2.2, 0.5], warmMat],
      [[14, 4.0, 0], [0.5, 2.0, 18], coolMat],
      [[-14, 3.5, 2], [0.5, 2.2, 16], warmMat],
      [[0, 3.0, 14], [14, 1.5, 0.5], neonMat],
      [[0, 14, 0], [18, 0.4, 18], skyGlowMat],
      [[9, 9, -9], [4, 0.6, 4], warmMat],
      [[-9, 9, 9], [4, 0.6, 4], coolMat]
    ]) {
      const m = new THREE.Mesh(boxGeo, mat);
      m.position.set(pos[0], pos[1], pos[2]);
      m.scale.set(scale[0], scale[1], scale[2]);
      envScene.add(m);
    }

    const envRT = pmrem.fromScene(envScene, 0.05);
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = 0.64;
    pmrem.dispose();
    warmMat.dispose();
    coolMat.dispose();
    neonMat.dispose();
    skyGlowMat.dispose();
    boxGeo.dispose();
  }

  _setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0x6c90bc, 0x202530, 0.92);
    this.scene.add(this.hemiLight);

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

    this.cityFill = new THREE.DirectionalLight(0xeba95c, 0.46);
    this.cityFill.position.set(100, 55, 120);
    this.scene.add(this.cityFill);

    this.headlightSpot = new THREE.SpotLight(0xfff0cc, 0, 74, Math.PI * 0.28, 0.52, 1.2);
    this.headlightSpot.position.set(0, 1.2, 0);
    this.scene.add(this.headlightSpot);
    this.scene.add(this.headlightSpot.target);

    this.taillightPoint = new THREE.PointLight(0xff2218, 0, 14, 1.75);
    this.scene.add(this.taillightPoint);

    this.flashLight = new THREE.PointLight(0xffb84d, 0, 22, 1.8);
    this.scene.add(this.flashLight);
    this.flashTimer = 0;

    // Fixed reusable PointLight pool (6 slots) — eliminates WebGL shader recompilation freezes
    // when streaming city chunks or transitioning into/out of the Subte!
    this.lightPool = [];
    this._pickedLights = new Array(6).fill(null);
    this._pickedDists = new Float64Array(6);
    for (let i = 0; i < 6; i++) {
      const pl = new THREE.PointLight(0xffffff, 0, 1, 1.6);
      pl.position.set(0, -100, 0);
      this.scene.add(pl);
      this.lightPool.push(pl);
    }

    // Rich 1024x512 Buenos Aires Noir Sky Dome (stars, drifting cloud layers, distant skyline glow & cratered moon!)
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 1024;
    skyCanvas.height = 512;
    const ctx = skyCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#121a2a');
    grad.addColorStop(0.32, '#2a3952');
    grad.addColorStop(0.56, '#5a6882');
    grad.addColorStop(0.76, '#b8a8a8');
    grad.addColorStop(0.88, '#404554');
    grad.addColorStop(1.0, '#1e222a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle upper-hemisphere starfield
    let seed = 200105;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 240; i++) {
      const sx = rnd() * 1024;
      const sy = rnd() * 210;
      const alpha = 0.18 + rnd() * 0.55;
      const r = rnd() > 0.85 ? 1.5 : 0.9;
      ctx.fillStyle = `rgba(225, 238, 255, ${alpha.toFixed(2)})`;
      ctx.fillRect(sx, sy, r, r);
    }

    // Soft stratified Rioplatense night clouds
    for (let i = 0; i < 38; i++) {
      const cx = rnd() * 1024;
      const cy = 115 + rnd() * 195;
      const rx = 55 + rnd() * 130;
      const ry = 10 + rnd() * 22;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
      cg.addColorStop(0, 'rgba(190, 206, 228, 0.16)');
      cg.addColorStop(0.6, 'rgba(130, 148, 175, 0.08)');
      cg.addColorStop(1, 'rgba(80, 95, 120, 0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Distant Buenos Aires horizon skyline silhouette + warm urban horizon haze
    const glowG = ctx.createLinearGradient(0, 345, 0, 405);
    glowG.addColorStop(0, 'rgba(245, 182, 110, 0)');
    glowG.addColorStop(0.6, 'rgba(245, 182, 110, 0.18)');
    glowG.addColorStop(1, 'rgba(40, 44, 54, 0.35)');
    ctx.fillStyle = glowG;
    ctx.fillRect(0, 345, 1024, 65);
    ctx.fillStyle = 'rgba(14, 18, 28, 0.72)';
    for (let bx = 0; bx < 1024; ) {
      const bw = 10 + Math.floor(rnd() * 22);
      const bh = 8 + Math.floor(rnd() * 34);
      ctx.fillRect(bx, 402 - bh, bw - 2, bh + 16);
      bx += bw;
    }

    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    this.skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      color: new THREE.Color(0x3a4d6d),
      side: THREE.BackSide,
      fog: false
    });
    this.skyGroup = new THREE.Group();
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(310, 24, 16), this.skyMat);
    this.skyGroup.add(this.skyDome);

    // Textured cratered full moon + soft atmospheric halo
    const moonC = document.createElement('canvas');
    moonC.width = 128;
    moonC.height = 128;
    const mCtx = moonC.getContext('2d');
    const mg = mCtx.createRadialGradient(54, 52, 8, 64, 64, 64);
    mg.addColorStop(0, '#f5f8ff');
    mg.addColorStop(0.75, '#d6e2f2');
    mg.addColorStop(1, '#9fb2cc');
    mCtx.fillStyle = mg;
    mCtx.fillRect(0, 0, 128, 128);
    mCtx.fillStyle = 'rgba(120, 138, 162, 0.28)';
    for (const [mx, my, mr] of [[42, 46, 15], [76, 38, 11], [68, 76, 18], [34, 82, 9], [90, 66, 10]]) {
      mCtx.beginPath();
      mCtx.arc(mx, my, mr, 0, Math.PI * 2);
      mCtx.fill();
    }
    const moonTex = new THREE.CanvasTexture(moonC);
    moonTex.colorSpace = THREE.SRGBColorSpace;
    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(10.5, 16, 16),
      new THREE.MeshBasicMaterial({ map: moonTex, color: new THREE.Color(1.35, 1.45, 1.65), fog: false })
    );
    this.moonMesh.position.set(-145, 155, -125);
    this.skyGroup.add(this.moonMesh);

    this.scene.add(this.skyGroup);
  }

  _setupPostProcessing() {
    // WebGL2 MSAA 4x RenderTarget so UnrealBloomPass preserves crisp anti-aliased edges!
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: this.renderer.capabilities.isWebGL2 ? 4 : 0
    });
    this.composer = new EffectComposer(this.renderer, rt);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
      0.32,
      0.36,
      0.85
    );
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  applyQuality(presetId) {
    const p = QUALITY_PRESETS[presetId] || QUALITY_PRESETS.medium;
    this.qualityId = p.id;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, p.pixelRatioCap));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.renderer.shadowMap.enabled = p.shadows;
    this.moonLight.castShadow = p.shadows;
    if (this.moonLight.shadow.mapSize.width !== p.shadowSize) {
      this.moonLight.shadow.mapSize.set(p.shadowSize, p.shadowSize);
      if (this.moonLight.shadow.map) {
        this.moonLight.shadow.map.dispose();
        this.moonLight.shadow.map = null;
      }
    }

    this.bloomPass.enabled = p.bloom;
    this.bloomPass.strength = p.bloomStrength;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.composer.setSize(w, h);
    this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    return p;
  }

  setTimeMode(modeId) {
    if (!TIME_MODES[modeId]) return;
    this.timeMode = modeId;
    if (modeId !== 'auto') {
      this.cyclePhase = TIME_MODES[modeId].phase;
    }
  }

  setWeatherMode(modeId) {
    if (!WEATHER_MODES[modeId]) return;
    this.weatherMode = modeId;
    if (modeId !== 'auto') {
      this.activeWeatherKey = modeId;
    }
  }

  getAtmosphereLabel() {
    const tLabel =
      this.cyclePhase < 0.25
        ? 'ATARDECER'
        : this.cyclePhase < 0.72
          ? 'NOCHE'
          : 'MADRUGADA';
    const wLabel = WEATHER_MODES[this.activeWeatherKey]?.label || 'LLOVIZNA';
    return `${tLabel} · ${wLabel}`;
  }

  /**
   * Advances continuous Atardecer -> Noche Noir -> Madrugada cycle & dynamic weather smoothly.
   */
  updateAtmosphere(dt) {
    if (this.timeMode === 'auto') {
      // Full evening-night-dawn loop every ~5.5 minutes (330s)
      this.cyclePhase = (this.cyclePhase + dt / 330) % 1.0;
    }

    if (this.weatherMode === 'auto') {
      this.weatherCycleTimer += dt;
      if (this.weatherCycleTimer > 85) {
        this.weatherCycleTimer = 0;
        const seq = ['clear', 'rain', 'fog'];
        const curIdx = seq.indexOf(this.activeWeatherKey);
        this.activeWeatherKey = seq[(curIdx + 1) % seq.length];
      }
    } else {
      this.activeWeatherKey = this.weatherMode;
    }

    const wCfg = WEATHER_MODES[this.activeWeatherKey] || WEATHER_MODES.rain;
    this.currentRainStrength += (wCfg.rain - this.currentRainStrength) * Math.min(1, dt * 1.4);

    // 3-stop smooth cyclic interpolation: 0.0 Sunset -> 0.5 Night -> 0.85 Dawn -> 1.0 Sunset
    const p = this.cyclePhase;
    if (p < 0.5) {
      const t = p / 0.5;
      this._tmpSky.lerpColors(this._colSunsetSky, this._colNightSky, t);
      this._tmpFog.lerpColors(this._colSunsetFog, this._colNightFog, t);
      this._tmpKey.lerpColors(this._colSunsetKey, this._colNightKey, t);
      this.hemiLight.intensity = 1.08 - t * 0.18;
      this.moonLight.intensity = 1.25 - t * 0.14;
      this.cityFill.intensity = 0.65 - t * 0.22;
    } else if (p < 0.85) {
      const t = (p - 0.5) / 0.35;
      this._tmpSky.lerpColors(this._colNightSky, this._colDawnSky, t);
      this._tmpFog.lerpColors(this._colNightFog, this._colDawnFog, t);
      this._tmpKey.lerpColors(this._colNightKey, this._colDawnKey, t);
      this.hemiLight.intensity = 0.9 + t * 0.22;
      this.moonLight.intensity = 1.11 + t * 0.14;
      this.cityFill.intensity = 0.43 + t * 0.12;
    } else {
      const t = (p - 0.85) / 0.15;
      this._tmpSky.lerpColors(this._colDawnSky, this._colSunsetSky, t);
      this._tmpFog.lerpColors(this._colDawnFog, this._colSunsetFog, t);
      this._tmpKey.lerpColors(this._colDawnKey, this._colSunsetKey, t);
      this.hemiLight.intensity = 1.12 - t * 0.04;
      this.moonLight.intensity = 1.25;
      this.cityFill.intensity = 0.55 + t * 0.1;
    }

    this.scene.background.copy(this._tmpSky);
    this.scene.fog.color.copy(this._tmpFog);

    const targetFogDensity = 0.0042 * wCfg.fogMult;
    this.scene.fog.density += (targetFogDensity - this.scene.fog.density) * Math.min(1, dt * 1.2);

    // Subtle Sudestada distant storm lightning flashes during rainy weather!
    if (this.activeWeatherKey === 'rain' && this.currentRainStrength > 0.5) {
      this._lightningCooldown -= dt;
      if (this._lightningCooldown <= 0) {
        this._lightningFlash = 0.22;
        this._lightningCooldown = 14 + Math.random() * 16;
        this.onThunder?.(0.7 + Math.random() * 0.3);
      }
    }
    if (this._lightningFlash > 0) {
      this._lightningFlash = Math.max(0, this._lightningFlash - dt);
      const pulse = Math.sin((this._lightningFlash / 0.22) * Math.PI * 2.5);
      const boost = Math.max(0, pulse) * 1.4;
      this.moonLight.intensity += boost * 1.8;
      this.hemiLight.intensity += boost * 0.65;
      this.skyMat.color.copy(this._tmpSky).multiplyScalar(2.4 + boost * 2.2);
    } else {
      this.skyMat.color.copy(this._tmpSky).multiplyScalar(2.4);
    }

    if (this.skyDome) {
      this.skyDome.rotation.y += dt * 0.0035;
    }

    // Moon shines brightest during night & fades gently at sunset/dawn
    const nightAmt = 1 - Math.min(1, Math.abs(p - 0.5) * 2.4);
    this.moonMesh.visible = nightAmt > 0.12;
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

  addRecoilKick(pitchRad = 0.032) {
    this.recoilPitchOffset = Math.min(0.22, this.recoilPitchOffset + pitchRad);
  }

  updateDynamicLights(dt, player, activeLightSources = null) {
    const sx = Math.round(player.x * 0.5) * 2;
    const sz = Math.round(player.z * 0.5) * 2;
    this.moonLight.position.set(sx - 55, 95, sz - 45);
    this.moonLight.target.position.set(sx, 0, sz);

    const v = player.inVehicle;
    if (v && !v.exploded) {
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      const brokenFactor = v.frontDamage > 0.62 ? 0.62 : 1.0;
      this.headlightSpot.intensity = (v.isMoto ? 6.5 : 8.8) * brokenFactor;
      this.headlightSpot.position.set(v.x + fwdX * (v.halfL + 0.18), 1.02, v.z + fwdZ * (v.halfL + 0.18));
      this.headlightSpot.target.position.set(v.x + fwdX * 30, 0.05, v.z + fwdZ * 30);

      // Real emitted rear brake/taillight & reverse light glow illuminating asphalt & cars behind!
      this.taillightPoint.position.set(v.x - fwdX * (v.halfL + 0.38), 0.78, v.z - fwdZ * (v.halfL + 0.38));
      if (v.isReversing) {
        this.taillightPoint.color.setHex(0xe8f0ff);
        this.taillightPoint.intensity = 4.2;
      } else if (v.isBraking) {
        this.taillightPoint.color.setHex(0xff2018);
        this.taillightPoint.intensity = 5.6;
      } else {
        this.taillightPoint.color.setHex(0xd91c14);
        this.taillightPoint.intensity = 1.65;
      }
    } else {
      this.headlightSpot.intensity = 0;
      this.taillightPoint.intensity = 0;
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.flashLight.intensity = 0;
    }

    // Bind up to 6 nearest active chunk/subway light descriptors to the fixed PointLight pool (zero allocations)
    const poolCount = this.lightPool.length;
    if (activeLightSources && activeLightSources.length > 0) {
      for (let k = 0; k < poolCount; k++) {
        this._pickedLights[k] = null;
        this._pickedDists[k] = Infinity;
      }
      const px = player.x;
      const pz = player.z;
      for (let i = 0; i < activeLightSources.length; i++) {
        const src = activeLightSources[i];
        const dx = src.x - px;
        const dz = src.z - pz;
        const dSq = dx * dx + dz * dz;
        const maxR = (src.distance || 36) + 52;
        if (dSq > maxR * maxR) continue;
        // Insert into sorted top-6 nearest slots
        let worstIdx = -1;
        let worstDist = dSq;
        for (let k = 0; k < poolCount; k++) {
          if (this._pickedDists[k] > worstDist) {
            worstDist = this._pickedDists[k];
            worstIdx = k;
          }
        }
        if (worstIdx !== -1) {
          this._pickedDists[worstIdx] = dSq;
          this._pickedLights[worstIdx] = src;
        }
      }
      for (let k = 0; k < poolCount; k++) {
        const pl = this.lightPool[k];
        const src = this._pickedLights[k];
        if (src) {
          pl.position.set(src.x, src.y, src.z);
          pl.color.setHex(src.color);
          pl.intensity = src.intensity;
          pl.distance = src.distance || 34;
        } else {
          pl.intensity = 0;
        }
      }
    } else {
      for (let k = 0; k < poolCount; k++) {
        this.lightPool[k].intensity = 0;
      }
    }
  }

  /**
   * Subtle, non-intrusive GTA/TPS aim-assist magnetism when holding ADS near a hostile or FPF target!
   */
  applyAimAssist(dt, player, actors, mouseMoved) {
    if (!player || player.inVehicle || !player.isAiming || !player.alive || !actors || actors.length === 0) return;
    if (mouseMoved) return;

    const camPos = this.camera.position;
    this.camera.getWorldDirection(this._rayDir);

    let bestDot = 0.991;
    let bestActor = null;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a.alive || (!a.isHostile && !a.isPoliceOfficer)) continue;
      const dx = a.x - camPos.x;
      const dy = (a.y + 1.28) - camPos.y;
      const dz = a.z - camPos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 2.2 || dist > 48) continue;
      const dot = (dx * this._rayDir.x + dy * this._rayDir.y + dz * this._rayDir.z) / dist;
      if (dot > bestDot) {
        bestDot = dot;
        bestActor = a;
      }
    }

    if (!bestActor) return;
    const dx = bestActor.x - camPos.x;
    const dy = (bestActor.y + 1.28) - camPos.y;
    const dz = bestActor.z - camPos.z;
    const horiz = Math.hypot(dx, dz) || 1;
    const desiredYaw = Math.atan2(-dx, -dz);
    const desiredPitch = Math.max(-1.05, Math.min(0.92, -Math.atan2(dy, horiz)));

    let dYaw = desiredYaw - this.camYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const pull = Math.min(1, dt * 4.8);
    this.camYaw += dYaw * pull;
    this.camPitch += (desiredPitch - this.camPitch) * pull;
  }

  updateCamera(dt, target, isDriving, input, collisions, isIndoors = false, actors = null) {
    const isAimingOnFoot = !isDriving && !isIndoors && !!target.isAiming;
    const mouseDelta = input.consumeMouseDelta(isAimingOnFoot);
    const mouseMoved = Math.abs(mouseDelta.x) > 0.0001 || Math.abs(mouseDelta.y) > 0.0001;
    if (mouseMoved) {
      const sensX = !isDriving && target.isAiming ? 0.0019 : 0.0028;
      const sensY = !isDriving && target.isAiming ? 0.0017 : 0.0025;
      this.camYaw -= mouseDelta.x * sensX;
      // Full vertical look range: negative pitch = looking way UP (sky / rooftops / Obelisco!), positive = looking DOWN
      const minPitch = isIndoors ? -0.45 : isDriving ? -0.46 : -1.08;
      const maxPitch = isIndoors ? 0.48 : 0.96;
      this.camPitch = Math.max(minPitch, Math.min(maxPitch, this.camPitch + mouseDelta.y * sensY));
    }
    if (!isDriving && !isIndoors && target.isAiming && input.wasPressed('KeyQ')) {
      this.shoulderSide = -this.shoulderSide;
    }
    if (!isDriving && !isIndoors && actors) {
      this.applyAimAssist(dt, target, actors, mouseMoved);
    }
    if (isIndoors && this.camPitch > 0.48) {
      this.camPitch += (0.24 - this.camPitch) * Math.min(1, dt * 8);
    }

    // Smooth elastic gun recoil recovery
    if (this.recoilPitchOffset > 0.0005) {
      this.recoilPitchOffset *= Math.exp(-12 * dt);
    } else {
      this.recoilPitchOffset = 0;
    }

    const effectivePitch = Math.max(-1.18, Math.min(0.98, this.camPitch - this.recoilPitchOffset));

    const isAds = !isDriving && !isIndoors && !!target.isAiming;
    this.adsBlend += ((isAds ? 1 : 0) - this.adsBlend) * Math.min(1, dt * 14);

    if (isDriving) {
      const speed = Math.abs(target.speed || 0);
      if (speed > 2.0 && !mouseMoved) {
        const behindYaw = target.yaw + Math.PI;
        let diff = behindYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * Math.min(1, dt * (target.isMoto ? 4.8 : 3.8));
      }

      const nitroBoostFov = target.isNitroActive ? 9.5 : 0;
      const targetFov = (target.isMoto ? 66 : 64) + Math.min(17, speed * 0.38) + nitroBoostFov;
      const prevFov = this.camera.fov;
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
      if (Math.abs(this.camera.fov - prevFov) > 0.08) {
        this.camera.updateProjectionMatrix();
      }
    } else {
      if (!mouseMoved && target.isMoving && !target.isAiming && !target.aimTimer) {
        let strafeInput = 0;
        if (input.isDown('KeyD') || input.isDown('ArrowRight')) strafeInput += 1;
        if (input.isDown('KeyA') || input.isDown('ArrowLeft')) strafeInput -= 1;
        if (strafeInput !== 0) {
          this.camYaw -= strafeInput * dt * 1.15;
        }
      }
      const targetFov = 60 - this.adsBlend * 18;
      if (Math.abs(this.camera.fov - targetFov) > 0.08) {
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 14);
        this.camera.updateProjectionMatrix();
      }
    }

    const isBus = isDriving && (target.type === 'colectivo' || target.type === 'camion');
    const isMoto = isDriving && !!target.isMoto;
    const footDist = 5.2 - this.adsBlend * 2.15;
    const footHeight = 1.75 - this.adsBlend * 1.28;
    const dist = isIndoors ? 3.2 : isBus ? 14.5 : isMoto ? 5.9 : isDriving ? 10.0 : footDist;
    const height = isIndoors ? 1.05 : isBus ? 5.2 : isMoto ? 2.1 : isDriving ? 3.8 : footHeight;
    const pivotY = isIndoors ? 1.5 : isBus ? 2.1 : isMoto ? 1.28 : isDriving ? 1.5 : target.isCrouching ? 1.18 : 1.62;

    const targetShoulder = isDriving || isIndoors ? 0 : (0.24 + this.adsBlend * 0.44) * this.shoulderSide;
    this.shoulderOffsetCur += (targetShoulder - this.shoulderOffsetCur) * Math.min(1, dt * 14);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);
    const pivotX = target.x + rightX * this.shoulderOffsetCur;
    const pivotZ = target.z + rightZ * this.shoulderOffsetCur;

    // When tilting steeply upward (negative pitch), keep camera cleanly above pavement while rotating view up!
    const orbitPitch = Math.max(-0.36, effectivePitch);
    const horizDist = dist * Math.cos(orbitPitch);
    const idealX = pivotX + Math.sin(this.camYaw) * horizDist;
    const idealY = Math.max(0.68, pivotY + height * 0.35 + dist * Math.sin(orbitPitch));
    const idealZ = pivotZ + Math.cos(this.camYaw) * horizDist;

    this._desiredPos.set(idealX, idealY, idealZ);

    if (isIndoors) {
      this._desiredPos.x = Math.max(894.5, Math.min(905.5, this._desiredPos.x));
      this._desiredPos.y = Math.max(1.2, Math.min(3.55, this._desiredPos.y));
      this._desiredPos.z = Math.max(895.5, Math.min(904.5, this._desiredPos.z));
      this.scene.fog.density = 0.001;
    }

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
          const safeDist = Math.max(1.4, hit.distance - 0.55);
          this._desiredPos.set(
            pivotX + this._rayDir.x * safeDist,
            Math.max(0.68, pivotY + this._rayDir.y * safeDist),
            pivotZ + this._rayDir.z * safeDist
          );
        }
      }
    }

    const smoothPos = 1 - Math.exp(-(isAds ? 22.0 : isDriving ? 10.5 : 15.0) * dt);
    const smoothLook = 1 - Math.exp(-(isAds ? 28.0 : isDriving ? 12.0 : 20.0) * dt);
    this.camPos.lerp(this._desiredPos, smoothPos);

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

    // True full-pitch aim target (long convergence distance during ADS eliminates close-range parallax!)
    const lookDist = isDriving ? 11.0 : 16.0 + this.adsBlend * 32.0;
    const cosP = Math.cos(effectivePitch);
    const sinP = Math.sin(effectivePitch);
    const lookX = pivotX - Math.sin(this.camYaw) * cosP * lookDist;
    const lookY = pivotY + 0.1 - sinP * lookDist;
    const lookZ = pivotZ - Math.cos(this.camYaw) * cosP * lookDist;
    this._desiredLook.set(lookX, lookY, lookZ);
    this.camLookAt.lerp(this._desiredLook, smoothLook);
    this.camera.lookAt(this.camLookAt);

    if (this.skyGroup) {
      this.skyGroup.position.set(pivotX, 0, pivotZ);
    }
  }

  updateSubwayCamera(dt, player, subway, input) {
    this.scene.fog.density = 0.0045;
    this.scene.background.setHex(0x0b0e14);
    this.scene.fog.color.setHex(0x0b0e14);
    const oz = subway.undergroundRoot.position.z;

    if (subway.ridingTrain) {
      const leadX = subway.trainX + subway.trainDir * 4.5;
      const camX = subway.trainX - subway.trainDir * 6.5;
      this._desiredPos.set(camX, 2.35, oz + 3.65);
      this._desiredLook.set(leadX, 1.45, oz - 2.0);
      const sm = 1 - Math.exp(-8 * dt);
      this.camPos.lerp(this._desiredPos, sm);
      this.camLookAt.lerp(this._desiredLook, sm);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLookAt);
      if (this.skyGroup) this.skyGroup.position.set(subway.trainX, 0, oz);
      return;
    }

    const mouseDelta = input.consumeMouseDelta();
    if (Math.abs(mouseDelta.x) > 0.0001 || Math.abs(mouseDelta.y) > 0.0001) {
      this.camYaw -= mouseDelta.x * 0.0028;
      this.camPitch = Math.max(-0.42, Math.min(0.42, this.camPitch + mouseDelta.y * 0.0022));
    }

    const dist = 3.8;
    const pivotY = player.y + 1.38;
    const idealX = player.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist;
    const idealY = Math.max(0.95, Math.min(4.55, pivotY + 0.5 + Math.sin(this.camPitch) * dist));
    const idealZ = Math.max(oz - 4.4, Math.min(oz + 8.45, player.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist));

    this._desiredPos.set(idealX, idealY, idealZ);
    const sm = 1 - Math.exp(-14 * dt);
    this.camPos.lerp(this._desiredPos, sm);
    this.camera.position.copy(this.camPos);

    const lookDist = 10.0;
    const lookX = player.x - Math.sin(this.camYaw) * Math.cos(this.camPitch) * lookDist;
    const lookY = pivotY - Math.sin(this.camPitch) * lookDist;
    const lookZ = player.z - Math.cos(this.camYaw) * Math.cos(this.camPitch) * lookDist;
    this._desiredLook.set(lookX, lookY, lookZ);
    this.camLookAt.lerp(this._desiredLook, sm);
    this.camera.lookAt(this.camLookAt);
    if (this.skyGroup) this.skyGroup.position.set(player.x, 0, player.z);
  }

  updateArrestCamera(dt, player, collisions = null) {
    this.camYaw += dt * 0.55;
    const dist = 4.2;
    const lookX = player.x;
    const lookY = player.y + 0.55;
    const lookZ = player.z;
    const tx = player.x + Math.sin(this.camYaw) * dist;
    const ty = player.y + 1.85;
    const tz = player.z + Math.cos(this.camYaw) * dist;
    this._desiredPos.set(tx, ty, tz);
    if (collisions) {
      this._rayDir.set(tx - lookX, ty - lookY, tz - lookZ);
      const fullDist = this._rayDir.length();
      if (fullDist > 0.1) {
        this._rayDir.divideScalar(fullDist);
        const hit = collisions.raycastStatic(lookX, lookY, lookZ, this._rayDir.x, this._rayDir.y, this._rayDir.z, fullDist);
        if (hit) {
          const safeDist = Math.max(1.2, hit.distance * 0.85);
          this._desiredPos.set(
            lookX + this._rayDir.x * safeDist,
            Math.max(0.68, lookY + this._rayDir.y * safeDist),
            lookZ + this._rayDir.z * safeDist
          );
        }
      }
    }
    this.camPos.lerp(this._desiredPos, Math.min(1, dt * 4.5));
    this.camera.position.copy(this.camPos);
    this._desiredLook.set(lookX, lookY, lookZ);
    this.camLookAt.lerp(this._desiredLook, Math.min(1, dt * 6.0));
    this.camera.lookAt(this.camLookAt);
    if (this.skyGroup) this.skyGroup.position.set(player.x, 0, player.z);
  }

  updateDeathCamera(dt, player, collisions = null) {
    // Classic GTA "BAJADO" slow-motion orbiting pull-back & crane-up camera!
    const progress = 1 - Math.max(0, (player.deathTimer || 0) / (player.deathDur || 2.35));
    this.camYaw += dt * 0.44;
    const dist = 4.4 + progress * 4.8;
    const height = 1.9 + progress * 3.8;
    const lookX = player.x;
    const lookY = player.y + 0.32;
    const lookZ = player.z;
    const tx = player.x + Math.sin(this.camYaw) * dist;
    const ty = player.y + height;
    const tz = player.z + Math.cos(this.camYaw) * dist;
    this._desiredPos.set(tx, ty, tz);
    if (collisions) {
      this._rayDir.set(tx - lookX, ty - lookY, tz - lookZ);
      const fullDist = this._rayDir.length();
      if (fullDist > 0.1) {
        this._rayDir.divideScalar(fullDist);
        const hit = collisions.raycastStatic(lookX, lookY, lookZ, this._rayDir.x, this._rayDir.y, this._rayDir.z, fullDist);
        if (hit) {
          const safeDist = Math.max(1.2, hit.distance * 0.85);
          this._desiredPos.set(
            lookX + this._rayDir.x * safeDist,
            Math.max(0.68, lookY + this._rayDir.y * safeDist),
            lookZ + this._rayDir.z * safeDist
          );
        }
      }
    }
    this.camPos.lerp(this._desiredPos, Math.min(1, dt * 3.8));
    this.camera.position.copy(this.camPos);
    this._desiredLook.set(lookX, lookY, lookZ);
    this.camLookAt.lerp(this._desiredLook, Math.min(1, dt * 6.5));
    this.camera.lookAt(this.camLookAt);
    if (this.skyGroup) this.skyGroup.position.set(player.x, 0, player.z);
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
    if (this.contextLost) return;
    // Update shadow map every 2nd frame (~50% GPU shadow-pass savings with zero visual artifacts!)
    if (this.renderer.shadowMap.enabled && ((this._renderFrameCount++ & 1) === 0)) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.bloomPass.enabled) {
      this.composer.render();
    } else {
      // Direct WebGL render when Bloom is OFF (Baja quality) for maximum FPS!
      this.renderer.render(this.scene, this.camera);
    }
  }
}
