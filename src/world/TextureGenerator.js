import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';

/**
 * Clean, Optimized Procedural PBR Texture Factory for BAIRES: SIN LEY.
 * - Clean matte-satin Porteño asphalt (zero oily/glossy blob stains)
 * - Crisp baldosas porteñas sidewalks
 * - Rich emissive night facades with Sobel normal maps
 * - Stylized PS2-noir protagonist face texture
 * - Cached 2001 Argentine license plates
 */
export class TextureGenerator {
  constructor(maxAnisotropy = 8) {
    this.cache = new Map();
    this.maxAnisotropy = Math.max(4, Math.min(16, maxAnisotropy || 8));
    let s = 20011220;
    const prng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    this.noise2D = createNoise2D(prng);
  }

  _makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  _wrapTexture(canvas, repeatX = 1, repeatY = 1, srgb = true) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  }

  _fbmTileable(u, v, freq = 6, octaves = 2, seedOffset = 0) {
    let val = 0;
    let amp = 0.5;
    let totalAmp = 0;
    for (let o = 0; o < octaves; o++) {
      const f = freq * (1 << o);
      const nx = Math.cos(u * Math.PI * 2) * f * 0.35 + seedOffset + o * 17.3;
      const ny = Math.sin(u * Math.PI * 2) * f * 0.35 + Math.cos(v * Math.PI * 2) * f * 0.35;
      const nz = Math.sin(v * Math.PI * 2) * f * 0.35 + seedOffset * 0.7;
      const n = this.noise2D(nx + nz * 0.5, ny - nz * 0.5);
      val += (n * 0.5 + 0.5) * amp;
      totalAmp += amp;
      amp *= 0.5;
    }
    return val / totalAmp;
  }

  _heightToNormalTexture(heightCanvas, strength = 1.6, repeatX = 1, repeatY = 1) {
    const w = heightCanvas.width;
    const h = heightCanvas.height;
    const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
    const outCanvas = this._makeCanvas(w, h);
    const outCtx = outCanvas.getContext('2d');
    const dstImg = outCtx.createImageData(w, h);
    const dst = dstImg.data;

    const sample = (x, y) => {
      const wx = (x + w) % w;
      const wy = (y + h) % h;
      return src[(wy * w + wx) * 4] / 255;
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = sample(x - 1, y - 1);
        const t = sample(x, y - 1);
        const tr = sample(x + 1, y - 1);
        const l = sample(x - 1, y);
        const r = sample(x + 1, y);
        const bl = sample(x - 1, y + 1);
        const b = sample(x, y + 1);
        const br = sample(x + 1, y + 1);

        const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
        const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
        const dZ = 1.0;
        const invLen = 1 / Math.sqrt(dX * dX + dY * dY + dZ * dZ);

        const idx = (y * w + x) * 4;
        dst[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }

    outCtx.putImageData(dstImg, 0, 0);
    return this._wrapTexture(outCanvas, repeatX, repeatY, false);
  }

  /**
   * Clean, crisp Buenos Aires urban asphalt (fine stone aggregate, natural wear,
   * painted curbs & lane stripes — NO blotchy shiny oil/puddle stains!).
   */
  getRoadPBR(isAvenue = false) {
    const key = isAvenue ? 'pbr_road_avenue' : 'pbr_road_street';
    if (this.cache.has(key)) return this.cache.get(key);

    const w = 512;
    const h = 512;
    const diffC = this._makeCanvas(w, h);
    const heightC = this._makeCanvas(w, h);
    const dCtx = diffC.getContext('2d');
    const hCtx = heightC.getContext('2d');

    const dImg = dCtx.createImageData(w, h);
    const hImg = hCtx.createImageData(w, h);

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = (y * w + x) * 4;

        // Subtle fine mineral asphalt aggregate (uniform, clean, realistic)
        const macro = this._fbmTileable(u, v, 4, 2, isAvenue ? 3 : 9);
        const micro = (((x * 374761393 + y * 668265263) ^ (x * 1274126177)) >>> 24) / 255;

        const base = 36 + macro * 10 + (micro - 0.5) * 14;
        dImg.data[idx] = base;
        dImg.data[idx + 1] = base + 2;
        dImg.data[idx + 2] = base + 5;
        dImg.data[idx + 3] = 255;

        const hv = Math.round(115 + micro * 75 + macro * 25);
        hImg.data[idx] = hv;
        hImg.data[idx + 1] = hv;
        hImg.data[idx + 2] = hv;
        hImg.data[idx + 3] = 255;
      }
    }

    dCtx.putImageData(dImg, 0, 0);
    hCtx.putImageData(hImg, 0, 0);

    // Very subtle soft longitudinal tire tracks
    dCtx.fillStyle = 'rgba(12, 14, 18, 0.14)';
    if (isAvenue) {
      dCtx.fillRect(w * 0.17, 0, 28, h);
      dCtx.fillRect(w * 0.34, 0, 28, h);
      dCtx.fillRect(w * 0.61, 0, 28, h);
      dCtx.fillRect(w * 0.78, 0, 28, h);
    } else {
      dCtx.fillRect(w * 0.22, 0, 32, h);
      dCtx.fillRect(w * 0.72, 0, 32, h);
    }

    // Concrete gutters & classic painted yellow/gray Porteño curb dashes
    dCtx.fillStyle = '#313740';
    dCtx.fillRect(0, 0, 18, h);
    dCtx.fillRect(w - 18, 0, 18, h);
    dCtx.fillStyle = '#bfa038';
    for (let y = 0; y < h; y += 64) {
      dCtx.fillRect(0, y, 6, 32);
      dCtx.fillRect(w - 6, y, 6, 32);
    }

    // Crisp lane markings
    if (isAvenue) {
      dCtx.fillStyle = '#cfa838';
      dCtx.fillRect(w / 2 - 9, 0, 5, h);
      dCtx.fillRect(w / 2 + 4, 0, 5, h);
      dCtx.fillStyle = 'rgba(220, 225, 232, 0.72)';
      for (let y = 16; y < h; y += 84) {
        dCtx.fillRect(w * 0.25 - 3, y, 5, 42);
        dCtx.fillRect(w * 0.75 - 2, y, 5, 42);
      }
    } else {
      dCtx.fillStyle = '#c49d34';
      for (let y = 18; y < h; y += 88) {
        dCtx.fillRect(w / 2 - 4, y, 8, 46);
      }
    }

    const pbr = {
      map: this._wrapTexture(diffC, 1, 1, true),
      normalMap: this._heightToNormalTexture(heightC, 0.9, 1, 1)
    };
    this.cache.set(key, pbr);
    return pbr;
  }

  /**
   * Clean Intersection Asphalt + Sendas Peatonales (crosswalks).
   */
  getIntersectionPBR() {
    const key = 'pbr_intersection';
    if (this.cache.has(key)) return this.cache.get(key);

    const s = 512;
    const diffC = this._makeCanvas(s, s);
    const heightC = this._makeCanvas(s, s);
    const dCtx = diffC.getContext('2d');
    const hCtx = heightC.getContext('2d');
    const dImg = dCtx.createImageData(s, s);
    const hImg = hCtx.createImageData(s, s);

    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const idx = (y * s + x) * 4;
        const micro = (((x * 374761393 + y * 668265263) ^ (x * 1274126177)) >>> 24) / 255;
        const base = 35 + (micro - 0.5) * 12;
        dImg.data[idx] = base;
        dImg.data[idx + 1] = base + 2;
        dImg.data[idx + 2] = base + 5;
        dImg.data[idx + 3] = 255;

        const hv = Math.round(120 + micro * 65);
        hImg.data[idx] = hv;
        hImg.data[idx + 1] = hv;
        hImg.data[idx + 2] = hv;
        hImg.data[idx + 3] = 255;
      }
    }

    dCtx.putImageData(dImg, 0, 0);
    hCtx.putImageData(hImg, 0, 0);

    // Clean worn white pedestrian crosswalk stripes
    dCtx.fillStyle = 'rgba(218, 224, 232, 0.78)';
    const stripes = 7;
    const margin = 84;
    const span = s - margin * 2;
    const step = span / stripes;
    for (let i = 0; i < stripes; i++) {
      const pos = margin + i * step + 7;
      dCtx.fillRect(pos, 18, step * 0.54, 48);
      dCtx.fillRect(pos, s - 66, step * 0.54, 48);
      dCtx.fillRect(18, pos, 48, step * 0.54);
      dCtx.fillRect(s - 66, pos, 48, step * 0.54);
    }

    const pbr = {
      map: this._wrapTexture(diffC, 1, 1, true),
      normalMap: this._heightToNormalTexture(heightC, 0.85, 1, 1)
    };
    this.cache.set(key, pbr);
    return pbr;
  }

  /**
   * Classic matte Buenos Aires Baldosas Porteñas Sidewalk PBR.
   */
  getSidewalkPBR() {
    const key = 'pbr_sidewalk';
    if (this.cache.has(key)) return this.cache.get(key);

    const s = 512;
    const diffC = this._makeCanvas(s, s);
    const heightC = this._makeCanvas(s, s);
    const dCtx = diffC.getContext('2d');
    const hCtx = heightC.getContext('2d');

    dCtx.fillStyle = '#4c525b';
    dCtx.fillRect(0, 0, s, s);
    hCtx.fillStyle = '#505050';
    hCtx.fillRect(0, 0, s, s);

    const tile = 64;
    for (let y = 0; y < s; y += tile) {
      for (let x = 0; x < s; x += tile) {
        const n = this.noise2D(x * 0.025, y * 0.025);
        const shade = Math.round(80 + n * 12);
        dCtx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
        dCtx.fillRect(x + 2, y + 2, tile - 4, tile - 4);

        dCtx.strokeStyle = 'rgba(20, 24, 28, 0.42)';
        dCtx.lineWidth = 2;
        dCtx.strokeRect(x + 12, y + 12, tile - 24, tile - 24);

        hCtx.fillStyle = '#c4c4c4';
        hCtx.fillRect(x + 3, y + 3, tile - 6, tile - 6);
        hCtx.strokeStyle = '#686868';
        hCtx.lineWidth = 3;
        hCtx.strokeRect(x + 12, y + 12, tile - 24, tile - 24);
      }
    }

    const pbr = {
      map: this._wrapTexture(diffC, 6, 6, true),
      normalMap: this._heightToNormalTexture(heightC, 1.8, 6, 6)
    };
    this.cache.set(key, pbr);
    return pbr;
  }

  /**
   * High-detail Building Facades with crisp Normal Maps & balanced Emissive Night Windows.
   */
  getBuildingPBR(variant = 'office', seed = 1) {
    const key = `pbr_facade_${variant}_${seed}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const w = 512;
    const h = 512;
    const diffC = this._makeCanvas(w, h);
    const emiC = this._makeCanvas(w, h);
    const heightC = this._makeCanvas(w, h);

    const dCtx = diffC.getContext('2d');
    const eCtx = emiC.getContext('2d');
    const hCtx = heightC.getContext('2d');

    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);
    hCtx.fillStyle = '#a8a8a8';
    hCtx.fillRect(0, 0, w, h);

    const rand = (n) => {
      const x = Math.sin(seed * 999 + n * 127.1) * 43758.5453;
      return x - Math.floor(x);
    };

    if (variant === 'office') {
      const palettes = ['#2c3542', '#373f4a', '#302f3a', '#40434a', '#263442'];
      dCtx.fillStyle = palettes[seed % palettes.length];
      dCtx.fillRect(0, 0, w, h);

      for (let y = 0; y < h; y += 42) {
        dCtx.fillStyle = 'rgba(0,0,0,0.26)';
        dCtx.fillRect(0, y, w, 6);
        hCtx.fillStyle = '#e8e8e8';
        hCtx.fillRect(0, y, w, 6);
      }

      const cols = 6;
      const rows = 10;
      const padX = 20;
      const winW = (w - padX * 2) / cols - 12;
      const winH = 24;

      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const wx = padX + col * (winW + 12) + 6;
          const wy = 14 + r * 42;
          const litRoll = rand(r * 13 + col * 7);

          hCtx.fillStyle = '#383838';
          hCtx.fillRect(wx, wy, winW, winH);

          if (litRoll > 0.62) {
            const warm = litRoll > 0.78;
            dCtx.fillStyle = warm ? '#f2cf84' : '#8ec0de';
            dCtx.fillRect(wx, wy, winW, winH);

            eCtx.fillStyle = warm ? '#d4a650' : '#5ea0c9';
            eCtx.fillRect(wx + 2, wy + 2, winW - 4, winH - 4);
            eCtx.fillStyle = 'rgba(0,0,0,0.26)';
            eCtx.fillRect(wx, wy + winH * 0.45, winW, 3);
          } else {
            dCtx.fillStyle = litRoll > 0.44 ? '#283645' : '#111720';
            dCtx.fillRect(wx, wy, winW, winH);
          }

          dCtx.strokeStyle = '#0e1218';
          dCtx.lineWidth = 3;
          dCtx.strokeRect(wx, wy, winW, winH);
        }
      }

      dCtx.fillStyle = '#191e25';
      dCtx.fillRect(0, h - 76, w, 76);
      dCtx.fillStyle = '#e0b760';
      dCtx.fillRect(28, h - 56, 170, 44);
      dCtx.fillRect(314, h - 56, 170, 44);
      eCtx.fillStyle = '#c49642';
      eCtx.fillRect(32, h - 52, 162, 36);
      eCtx.fillRect(318, h - 52, 162, 36);
    } else if (variant === 'barrio' || variant === 'kiosco') {
      const palettes = ['#695e54', '#736052', '#556068', '#756a5d', '#5f5454'];
      dCtx.fillStyle = palettes[seed % palettes.length];
      dCtx.fillRect(0, 0, w, h);

      for (let i = 0; i < 45; i++) {
        dCtx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,245,230,0.04)';
        dCtx.fillRect(rand(i) * w, rand(i + 77) * (h - 120), 48, 36);
      }
      dCtx.fillStyle = 'rgba(0,0,0,0.26)';
      dCtx.fillRect(0, 0, w, 18);
      dCtx.fillRect(0, h - 126, w, 14);
      hCtx.fillStyle = '#eeeeee';
      hCtx.fillRect(0, h - 126, w, 14);

      const cols = 4;
      const rows = 4;
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const wx = 32 + col * 118;
          const wy = 34 + r * 86;
          const lit = rand(r * 19 + col * 11) > 0.56;

          hCtx.fillStyle = '#303030';
          hCtx.fillRect(wx, wy, 64, 58);

          if (lit) {
            dCtx.fillStyle = '#ecc26c';
            dCtx.fillRect(wx, wy, 64, 58);
            eCtx.fillStyle = '#cc9b46';
            eCtx.fillRect(wx + 4, wy + 4, 56, 48);
          } else {
            dCtx.fillStyle = '#151b23';
            dCtx.fillRect(wx, wy, 64, 58);
          }

          dCtx.fillStyle = '#273630';
          dCtx.fillRect(wx - 10, wy, 10, 58);
          dCtx.fillRect(wx + 64, wy, 10, 58);
          hCtx.fillStyle = '#d4d4d4';
          hCtx.fillRect(wx - 10, wy, 10, 58);
          hCtx.fillRect(wx + 64, wy, 10, 58);

          dCtx.strokeStyle = '#0f1215';
          dCtx.lineWidth = 3;
          dCtx.strokeRect(wx - 8, wy + 34, 80, 24);
          for (let rx = wx; rx < wx + 68; rx += 10) {
            dCtx.beginPath();
            dCtx.moveTo(rx, wy + 34);
            dCtx.lineTo(rx, wy + 58);
            dCtx.stroke();
          }
        }
      }

      dCtx.fillStyle = '#242932';
      dCtx.fillRect(0, h - 112, w, 112);

      // Corrugated metal roller shutter (persiana metálica)
      dCtx.fillStyle = '#5c6672';
      dCtx.fillRect(24, h - 94, 200, 94);
      for (let sy = h - 90; sy < h; sy += 8) {
        dCtx.fillStyle = '#343c46';
        dCtx.fillRect(24, sy, 200, 3);
        hCtx.fillStyle = '#555555';
        hCtx.fillRect(24, sy, 200, 3);
        hCtx.fillStyle = '#dcdcdc';
        hCtx.fillRect(24, sy + 3, 200, 4);
      }

      if (variant === 'kiosco') {
        dCtx.fillStyle = '#f5d47a';
        dCtx.fillRect(256, h - 84, 224, 62);
        eCtx.fillStyle = '#dfb152';
        eCtx.fillRect(260, h - 80, 216, 54);

        const awningCol = seed % 2 === 0 ? '#b32424' : '#1e5896';
        for (let ax = 248; ax < 488; ax += 24) {
          dCtx.fillStyle = ((ax / 24) | 0) % 2 === 0 ? awningCol : '#e0dbd0';
          dCtx.fillRect(ax, h - 108, 24, 28);
        }
      } else {
        dCtx.fillStyle = '#4c5560';
        dCtx.fillRect(268, h - 94, 216, 94);
        for (let sy = h - 90; sy < h; sy += 8) {
          dCtx.fillStyle = '#2a3038';
          dCtx.fillRect(268, sy, 216, 3);
          hCtx.fillStyle = '#555555';
          hCtx.fillRect(268, sy, 216, 3);
          hCtx.fillStyle = '#dcdcdc';
          hCtx.fillRect(268, sy + 3, 216, 4);
        }
      }
    } else {
      dCtx.fillStyle = '#543b34';
      dCtx.fillRect(0, 0, w, h);

      for (let y = 0; y < h; y += 16) {
        dCtx.fillStyle = 'rgba(20, 12, 10, 0.36)';
        dCtx.fillRect(0, y, w, 2);
        hCtx.fillStyle = '#585858';
        hCtx.fillRect(0, y, w, 2);
        const offset = (y / 16) % 2 === 0 ? 0 : 18;
        for (let x = offset; x < w; x += 36) {
          dCtx.fillRect(x, y, 2, 16);
          hCtx.fillRect(x, y, 2, 16);
        }
      }

      for (let i = 0; i < 4; i++) {
        const wx = 34 + i * 116;
        const lit = rand(i + 3) > 0.4;
        dCtx.fillStyle = lit ? '#dcb462' : '#181f26';
        dCtx.fillRect(wx, 68, 86, 62);
        if (lit) {
          eCtx.fillStyle = '#b88e3d';
          eCtx.fillRect(wx + 4, 72, 78, 54);
        }
        hCtx.fillStyle = '#383838';
        hCtx.fillRect(wx, 68, 86, 62);
      }

      dCtx.fillStyle = '#505b68';
      dCtx.fillRect(88, h - 196, 336, 196);
      for (let y = h - 190; y < h; y += 10) {
        dCtx.fillStyle = '#2a313a';
        dCtx.fillRect(88, y, 336, 3);
        hCtx.fillStyle = '#444444';
        hCtx.fillRect(88, y, 336, 3);
        hCtx.fillStyle = '#e0e0e0';
        hCtx.fillRect(88, y + 3, 336, 5);
      }
    }

    const pbr = {
      map: this._wrapTexture(diffC, 1, 1, true),
      emissiveMap: this._wrapTexture(emiC, 1, 1, true),
      normalMap: this._heightToNormalTexture(heightC, 1.8, 1, 1)
    };
    this.cache.set(key, pbr);
    return pbr;
  }

  getContainerPBR(colorHex = '#8c2a24') {
    const key = `pbr_container_${colorHex}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const w = 256;
    const h = 128;
    const diffC = this._makeCanvas(w, h);
    const heightC = this._makeCanvas(w, h);
    const dCtx = diffC.getContext('2d');
    const hCtx = heightC.getContext('2d');

    dCtx.fillStyle = colorHex;
    dCtx.fillRect(0, 0, w, h);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, w, h);

    for (let x = 8; x < 248; x += 12) {
      dCtx.fillStyle = 'rgba(0,0,0,0.28)';
      dCtx.fillRect(x, 8, 5, 112);
      dCtx.fillStyle = 'rgba(255,255,255,0.12)';
      dCtx.fillRect(x + 5, 8, 3, 112);
      hCtx.fillStyle = '#303030';
      hCtx.fillRect(x, 8, 5, 112);
      hCtx.fillStyle = '#eaeaea';
      hCtx.fillRect(x + 5, 8, 5, 112);
    }

    dCtx.fillStyle = 'rgba(235,240,245,0.8)';
    dCtx.font = 'bold 18px monospace';
    dCtx.fillText('BAP-01', 20, 36);

    const pbr = {
      map: this._wrapTexture(diffC, 1, 1, true),
      normalMap: this._heightToNormalTexture(heightC, 2.2, 1, 1)
    };
    this.cache.set(key, pbr);
    return pbr;
  }

  getSignTexture(text, bgColor = '#120a18', textColor = '#ff5468', borderColor = '#ff5468') {
    const key = `sign_${text}_${bgColor}_${textColor}_${borderColor}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const c = this._makeCanvas(512, 128);
    const ctx = c.getContext('2d');

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 512, 128);

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.shadowColor = textColor;
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 48px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 66);

    ctx.fillStyle = textColor;
    ctx.globalAlpha = 0.6;
    ctx.fillText(text, 256, 66);

    const tex = this._wrapTexture(c, 1, 1, true);
    this.cache.set(key, tex);
    return tex;
  }

  getObeliskPBR() {
    const key = 'pbr_obelisk_v3';
    if (this.cache.has(key)) return this.cache.get(key);

    const w = 256;
    const h = 512;
    const diffC = this._makeCanvas(w, h);
    const heightC = this._makeCanvas(w, h);
    const dCtx = diffC.getContext('2d');
    const hCtx = heightC.getContext('2d');

    // Authentic bright ivory-white Córdoba stone panels of the Obelisco de Buenos Aires
    dCtx.fillStyle = '#eceae2';
    dCtx.fillRect(0, 0, w, h);
    hCtx.fillStyle = '#dcdcdc';
    hCtx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 16) {
      const shade = 230 + ((y * 7) % 12);
      dCtx.fillStyle = `rgb(${shade}, ${shade - 2}, ${shade - 6})`;
      dCtx.fillRect(0, y, w, 15);
      dCtx.fillStyle = 'rgba(70, 74, 82, 0.22)';
      dCtx.fillRect(0, y + 15, w, 1);
      hCtx.fillStyle = '#707070';
      hCtx.fillRect(0, y + 15, w, 1);
    }

    for (let y = 0; y < h; y += 32) {
      const xOff = (y / 32) % 2 === 0 ? 84 : 170;
      dCtx.fillStyle = 'rgba(70, 74, 82, 0.16)';
      dCtx.fillRect(xOff, y, 1, 16);
      hCtx.fillStyle = '#808080';
      hCtx.fillRect(xOff, y, 1, 16);
    }

    const pbr = {
      map: this._wrapTexture(diffC, 1, 4, true),
      normalMap: this._heightToNormalTexture(heightC, 1.0, 1, 4)
    };
    this.cache.set(key, pbr);
    return pbr;
  }

  getGrassTexture() {
    const key = 'park_grass';
    if (this.cache.has(key)) return this.cache.get(key);

    const c = this._makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(256, 256);
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const n = this._fbmTileable(x / 256, y / 256, 7, 2, 44);
        const idx = (y * 256 + x) * 4;
        const g = Math.round(34 + n * 30);
        img.data[idx] = Math.round(g * 0.62);
        img.data[idx + 1] = g;
        img.data[idx + 2] = Math.round(g * 0.65);
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = this._wrapTexture(c, 4, 4, true);
    this.cache.set(key, tex);
    return tex;
  }

  getWaterPBR() {
    const key = 'pbr_water';
    if (this.cache.has(key)) return this.cache.get(key);

    const s = 256;
    const diffC = this._makeCanvas(s, s);
    const heightC = this._makeCanvas(s, s);
    const dCtx = diffC.getContext('2d');
    const hCtx = heightC.getContext('2d');
    const dImg = dCtx.createImageData(s, s);
    const hImg = hCtx.createImageData(s, s);

    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const n = this._fbmTileable(x / s, y / s, 6, 2, 73);
        const idx = (y * s + x) * 4;
        dImg.data[idx] = Math.round(14 + n * 16);
        dImg.data[idx + 1] = Math.round(28 + n * 22);
        dImg.data[idx + 2] = Math.round(42 + n * 30);
        dImg.data[idx + 3] = 255;

        const hv = Math.round(n * 255);
        hImg.data[idx] = hv;
        hImg.data[idx + 1] = hv;
        hImg.data[idx + 2] = hv;
        hImg.data[idx + 3] = 255;
      }
    }
    dCtx.putImageData(dImg, 0, 0);
    hCtx.putImageData(hImg, 0, 0);

    const pbr = {
      map: this._wrapTexture(diffC, 10, 20, true),
      normalMap: this._heightToNormalTexture(heightC, 1.8, 10, 20)
    };
    this.cache.set(key, pbr);
    return pbr;
  }

  getGlowSpriteTexture() {
    const key = 'glow_sprite';
    if (this.cache.has(key)) return this.cache.get(key);

    const s = 128;
    const c = this._makeCanvas(s, s);
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.25, 'rgba(255, 236, 195, 0.48)');
    grad.addColorStop(0.6, 'rgba(255, 196, 125, 0.14)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  dispose() {
    for (const val of this.cache.values()) {
      if (!val) continue;
      if (typeof val.dispose === 'function') {
        val.dispose();
      } else {
        if (val.map) val.map.dispose();
        if (val.normalMap) val.normalMap.dispose();
        if (val.emissiveMap) val.emissiveMap.dispose();
      }
    }
    this.cache.clear();
  }
}
