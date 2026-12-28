import * as THREE from 'three';

/**
 * Shared Sculpted Human Anatomy & Organic Facial Texture Library (BAIRES: SIN LEY v3.7).
 * Replaces rigid cylindrical "LEGO-like" primitives with smooth LatheGeometry torsos
 * (male athletic & female tapered silhouettes), jaw-sculpted heads, anatomically tapered
 * calves/forearms, and soft Bézier-painted 256x256 facial textures — cached ONCE for 60 FPS!
 */

function makeSculptedTorsoGeo(isFemale = false) {
  // Lathe profile from bottom of pelvis (y=0) up to base of neck (y=0.68)
  const pts = isFemale
    ? [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.155, 0.04),
        new THREE.Vector2(0.185, 0.13), // sculpted hips
        new THREE.Vector2(0.142, 0.28), // tapered waist
        new THREE.Vector2(0.182, 0.44), // bust / chest
        new THREE.Vector2(0.195, 0.56), // soft shoulders
        new THREE.Vector2(0.135, 0.64), // trapezius slope
        new THREE.Vector2(0.062, 0.68)  // neck base
      ]
    : [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.16, 0.04),
        new THREE.Vector2(0.175, 0.14), // pelvis
        new THREE.Vector2(0.168, 0.27), // athletic waist
        new THREE.Vector2(0.205, 0.46), // broad chest
        new THREE.Vector2(0.228, 0.57), // broad shoulders
        new THREE.Vector2(0.15, 0.65),  // trapezius slope
        new THREE.Vector2(0.072, 0.69)  // neck base
      ];
  const geo = new THREE.LatheGeometry(pts, 18);
  // Natural human chest depth-to-width ellipse ratio (wider across X, flatter in Z)
  geo.scale(1.06, 1.0, 0.66);
  geo.computeVertexNormals();
  return geo;
}

function makeCoatSkirtGeo(isFemale = false) {
  const pts = [
    new THREE.Vector2(isFemale ? 0.24 : 0.23, 0.0),
    new THREE.Vector2(isFemale ? 0.215 : 0.21, 0.18),
    new THREE.Vector2(isFemale ? 0.16 : 0.18, 0.38)
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(1.08, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

function makeSculptedHeadGeo() {
  // Start from high-res sphere, align UV u=0.5 forward (+Z) BEFORE sculpting chin/brow along +Z!
  const geo = new THREE.SphereGeometry(0.145, 20, 16);
  geo.rotateY(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Slight vertical oval elongation & cranium width
    x *= 0.86;
    y *= 1.1;
    z *= 0.96;

    // Taper lower half smoothly into realistic human jawline & chin!
    if (y < 0) {
      const t = Math.min(1, -y / 0.155);
      x *= 1.0 - t * 0.34;
      if (z > 0) {
        // Project chin subtly forward along +Z
        z += t * 0.018 * (1 - Math.abs(x) / 0.13);
      } else {
        // Tuck back of jaw cleanly toward neck
        z *= 1.0 - t * 0.26;
      }
    } else if (z > 0.04) {
      // Subtle brow & cheekbone fullness
      const brow = Math.exp(-Math.pow((y - 0.03) / 0.045, 2));
      z += brow * 0.008;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeTaperedLimbGeo(rTop, rMid, rBot, len) {
  // Smooth rounded anatomical ball joint above y=len + tapered limb down to y=0 -> pivoted at y=0..-len!
  const pts = [
    new THREE.Vector2(0.004, -rBot * 0.25),
    new THREE.Vector2(rBot * 0.8, 0),
    new THREE.Vector2(rBot, len * 0.08),
    new THREE.Vector2(rMid, len * 0.52),
    new THREE.Vector2(rTop, len * 0.92),
    new THREE.Vector2(rTop * 0.82, len + rTop * 0.22),
    new THREE.Vector2(rTop * 0.42, len + rTop * 0.42),
    new THREE.Vector2(0.004, len + rTop * 0.48)
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  // Pivot cleanly at top joint (y = 0 -> y = -len)
  geo.translate(0, -len, 0);
  geo.computeVertexNormals();
  return geo;
}

function makeTacticalVestGeo() {
  const pts = [
    new THREE.Vector2(0.184, 0.16),
    new THREE.Vector2(0.218, 0.34),
    new THREE.Vector2(0.224, 0.52),
    new THREE.Vector2(0.175, 0.59)
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(1.08, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

function makeSculptedShoeGeo() {
  const geo = new THREE.CapsuleGeometry(0.052, 0.13, 6, 10);
  geo.rotateX(Math.PI / 2);
  geo.scale(1.06, 0.8, 1.0);
  return geo;
}

/**
 * Generates a soft, organic 256x256 facial texture using smooth Bézier curves & radial shading
 * (zero boxy rectangles!). Variants: 'male_young', 'male_stubble', 'female', 'male_mustache'.
 */
export function createOrganicFaceMaterial(skinHex = '#d5a784', variant = 'male_young') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Base warm skin gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, skinHex);
  grad.addColorStop(0.7, skinHex);
  grad.addColorStop(1, '#a97b5b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Note: Three.js SphereGeometry UV has seam at -X; when rotated -PI/2 around Y, face center is at u=0.5 (x=128)
  const cx = 128;

  // Soft cheek & eye-socket ambient shading
  const shadeSpot = (x, y, rx, ry, col) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  shadeSpot(cx - 28, 138, 22, 14, variant === 'female' ? 'rgba(195, 95, 88, 0.18)' : 'rgba(115, 68, 44, 0.16)');
  shadeSpot(cx + 28, 138, 22, 14, variant === 'female' ? 'rgba(195, 95, 88, 0.18)' : 'rgba(115, 68, 44, 0.16)');
  shadeSpot(cx - 21, 114, 16, 11, 'rgba(72, 44, 28, 0.22)');
  shadeSpot(cx + 21, 114, 16, 11, 'rgba(72, 44, 28, 0.22)');

  // Optional Porteño stubble or classic mustache
  if (variant === 'male_stubble') {
    shadeSpot(cx, 184, 48, 36, 'rgba(28, 20, 15, 0.28)');
    for (let i = 0; i < 160; i++) {
      const sx = cx - 34 + ((i * 31) % 68);
      const sy = 158 + ((i * 23) % 44);
      ctx.fillStyle = 'rgba(22, 16, 12, 0.26)';
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }
  }

  // Soft curved eyebrows (Bézier arcs!)
  ctx.strokeStyle = variant === 'female' ? '#2c1e16' : '#1b1410';
  ctx.lineWidth = variant === 'female' ? 3.2 : 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 34, 102);
  ctx.quadraticCurveTo(cx - 22, 95, cx - 10, 101);
  ctx.moveTo(cx + 10, 101);
  ctx.quadraticCurveTo(cx + 22, 95, cx + 34, 102);
  ctx.stroke();

  // Almond-shaped organic eyes with iris, pupil, eyelid line & catchlight!
  for (const side of [-1, 1]) {
    const ex = cx + side * 21;
    const ey = 114;
    ctx.fillStyle = '#f3f1ec';
    ctx.beginPath();
    ctx.moveTo(ex - 11, ey);
    ctx.quadraticCurveTo(ex, ey - 7, ex + 11, ey);
    ctx.quadraticCurveTo(ex, ey + 5.5, ex - 11, ey);
    ctx.closePath();
    ctx.fill();

    // Iris + pupil + tiny white specular glint
    ctx.fillStyle = variant === 'female' ? '#3d2b1f' : '#2a2018';
    ctx.beginPath();
    ctx.arc(ex, ey, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0c0d10';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 1.5, ey - 1.4, 1.1, 0, Math.PI * 2);
    ctx.fill();

    // Soft upper eyelid crease
    ctx.strokeStyle = 'rgba(32, 20, 14, 0.72)';
    ctx.lineWidth = variant === 'female' ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.moveTo(ex - 11, ey);
    ctx.quadraticCurveTo(ex, ey - 7.5, ex + 11, ey);
    ctx.stroke();
  }

  // Soft nose bridge & nostrils
  shadeSpot(cx, 134, 7, 16, 'rgba(102, 62, 40, 0.22)');
  ctx.fillStyle = 'rgba(65, 38, 24, 0.44)';
  ctx.beginPath();
  ctx.ellipse(cx - 5, 146, 3.2, 2, 0.2, 0, Math.PI * 2);
  ctx.ellipse(cx + 5, 146, 3.2, 2, -0.2, 0, Math.PI * 2);
  ctx.fill();

  if (variant === 'male_mustache') {
    ctx.fillStyle = '#241c16';
    ctx.beginPath();
    ctx.moveTo(cx - 17, 160);
    ctx.quadraticCurveTo(cx, 151, cx + 17, 160);
    ctx.quadraticCurveTo(cx, 162, cx - 17, 160);
    ctx.fill();
  }

  // Natural curved mouth / lips
  ctx.strokeStyle = variant === 'female' ? '#9e4749' : '#7b4c3d';
  ctx.lineWidth = variant === 'female' ? 4.2 : 3.2;
  ctx.beginPath();
  ctx.moveTo(cx - 14, 169);
  ctx.quadraticCurveTo(cx, 173, cx + 14, 169);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(72, 36, 26, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 13, 169);
  ctx.quadraticCurveTo(cx, 170.5, cx + 13, 169);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.68 });
}

function makeHeroHeadGeo() {
  // High-resolution hero protagonist head with sculpted eye-socket hollows, brow ridge, cheekbones, jaw & chin!
  const geo = new THREE.SphereGeometry(0.15, 28, 22);
  geo.rotateY(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    x *= 0.87;
    y *= 1.11;
    z *= 0.97;

    if (y < 0) {
      // Defined strong masculine jawline & sculpted chin
      const t = Math.min(1, -y / 0.165);
      x *= 1.0 - t * 0.29;
      if (z > 0) {
        const chinPeak = Math.exp(-Math.pow(x / 0.055, 2));
        z += t * (0.014 + chinPeak * 0.014);
        // Subtle lower-lip / chin cleft indent
        const lipIndent = Math.exp(-Math.pow((y + 0.068) / 0.022, 2)) * chinPeak;
        z -= lipIndent * 0.008;
      } else {
        z *= 1.0 - t * 0.28;
      }
    }

    if (z > 0.05) {
      // Sculpted brow ridge just above eye sockets
      const brow = Math.exp(-Math.pow((y - 0.042) / 0.024, 2)) * Math.exp(-Math.pow(x / 0.088, 2));
      z += brow * 0.014;

      // Subtle eye-socket recession so eyes sit naturally inside the skull!
      const eyeL = Math.exp(-Math.pow((x + 0.044) / 0.026, 2) - Math.pow((y - 0.015) / 0.018, 2));
      const eyeR = Math.exp(-Math.pow((x - 0.044) / 0.026, 2) - Math.pow((y - 0.015) / 0.018, 2));
      z -= (eyeL + eyeR) * 0.011;

      // Defined zygomatic cheekbones
      const cheekL = Math.exp(-Math.pow((x + 0.068) / 0.032, 2) - Math.pow((y + 0.015) / 0.026, 2));
      const cheekR = Math.exp(-Math.pow((x - 0.068) / 0.032, 2) - Math.pow((y + 0.015) / 0.026, 2));
      z += (cheekL + cheekR) * 0.01;
      x += (cheekR - cheekL) * 0.007;

      // Integrated sculpted nasal bridge right on the face mesh!
      const noseBridge = Math.exp(-Math.pow(x / 0.018, 2)) * Math.exp(-Math.pow((y + 0.012) / 0.034, 2));
      z += noseBridge * 0.024;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Dedicated 512x512 Hero Portrait Face Material for the BAIRES: SIN LEY Protagonist:
 * High-res skin subsurface warmth, layered brow strokes, detailed hazel-brown irises with
 * limbal ring + lash lines, sculpted lip shading, gritty Porteño 3-day stubble & subtle cheek scar!
 */
export function createProtagonistFaceMaterial() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Rich skin base gradient (warm forehead/nose -> slightly cooler jaw)
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#d8aa86');
  bg.addColorStop(0.55, '#d19f7b');
  bg.addColorStop(0.82, '#be8d6a');
  bg.addColorStop(1, '#9b6e50');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const radShade = (x, y, rx, ry, col) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Forehead, nose-bridge & cheekbone warm highlights + temple/hollow shadows
  radShade(cx, 170, 75, 42, 'rgba(255, 224, 194, 0.22)');
  radShade(cx - 58, 268, 38, 22, 'rgba(255, 214, 182, 0.2)');
  radShade(cx + 58, 268, 38, 22, 'rgba(255, 214, 182, 0.2)');
  radShade(cx - 72, 298, 42, 34, 'rgba(98, 56, 36, 0.22)');
  radShade(cx + 72, 298, 42, 34, 'rgba(98, 56, 36, 0.22)');
  radShade(cx - 42, 226, 32, 22, 'rgba(62, 36, 24, 0.34)');
  radShade(cx + 42, 226, 32, 22, 'rgba(62, 36, 24, 0.34)');

  // Gritty Porteño 3-day stubble beard & mustache shadow wrapping jawline + fine individual beard hairs!
  radShade(cx, 362, 92, 68, 'rgba(26, 18, 14, 0.34)');
  radShade(cx, 314, 46, 14, 'rgba(26, 18, 14, 0.24)');
  for (let i = 0; i < 650; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    const rad = Math.sqrt((i % 197) / 197);
    const bx = cx + Math.cos(ang) * rad * 84;
    const by = 352 + Math.sin(ang) * rad * 54;
    if (by < 306 && Math.abs(bx - cx) < 42) continue; // Keep upper cheeks clean
    if (Math.abs(bx - cx) < 28 && by > 328 && by < 346) continue; // Keep lips clean
    ctx.fillStyle = i % 3 === 0 ? 'rgba(18, 14, 11, 0.34)' : 'rgba(34, 24, 18, 0.22)';
    ctx.fillRect(bx, by, 1.8, 2.4);
  }

  // Intense sculpted dark eyebrows with layered hair strokes!
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#191310';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(cx + side * 16, 204);
    ctx.quadraticCurveTo(cx + side * 44, 192, cx + side * 68, 203);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(16, 11, 8, 0.72)';
    ctx.lineWidth = 2.0;
    for (let s = 0; s < 12; s++) {
      const t = s / 11;
      const sx = cx + side * (16 + t * 50);
      const sy = 202 - Math.sin(t * Math.PI) * 7;
      ctx.beginPath();
      ctx.moveTo(sx, sy + 4);
      ctx.lineTo(sx + side * 5, sy - 4);
      ctx.stroke();
    }
  }

  // High-detail Hero Eyes: shaded sclera, limbal ring, hazel-brown iris, pupil & dual catchlights!
  for (const side of [-1, 1]) {
    const ex = cx + side * 42;
    const ey = 228;

    // Soft under-eye crease & upper socket shadow
    ctx.strokeStyle = 'rgba(84, 48, 32, 0.38)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ex - 20, ey + 13);
    ctx.quadraticCurveTo(ex, ey + 17, ex + 20, ey + 11);
    ctx.stroke();

    // Almond eye sclera with realistic upper lid cast shadow
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ex - 21, ey + 1);
    ctx.quadraticCurveTo(ex, ey - 13, ex + 21, ey + 1);
    ctx.quadraticCurveTo(ex, ey + 10, ex - 21, ey + 1);
    ctx.closePath();
    const scGrad = ctx.createLinearGradient(ex, ey - 12, ex, ey + 10);
    scGrad.addColorStop(0, '#c8c3ba');
    scGrad.addColorStop(0.35, '#ebe7e0');
    scGrad.addColorStop(1, '#ddd6cc');
    ctx.fillStyle = scGrad;
    ctx.fill();
    ctx.clip();

    // Hazel-brown iris + dark limbal ring + pupil + catchlights
    ctx.fillStyle = '#1b140f';
    ctx.beginPath();
    ctx.arc(ex, ey, 9.6, 0, Math.PI * 2);
    ctx.fill();
    const irisGrad = ctx.createRadialGradient(ex, ey, 2, ex, ey, 8.6);
    irisGrad.addColorStop(0, '#4f3723');
    irisGrad.addColorStop(0.65, '#3b2718');
    irisGrad.addColorStop(1, '#1d140e');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ex, ey, 8.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#07080a';
    ctx.beginPath();
    ctx.arc(ex, ey, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(ex + 3.0, ey - 2.6, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 210, 0.45)';
    ctx.beginPath();
    ctx.arc(ex - 2.6, ey + 2.4, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sharp upper lash line & outer corner crease
    ctx.strokeStyle = '#17110d';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(ex - 22, ey + 1);
    ctx.quadraticCurveTo(ex, ey - 13.5, ex + 22, ey + 1);
    ctx.stroke();

    // Upper eyelid fold
    ctx.strokeStyle = 'rgba(65, 36, 24, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ex - 18, ey - 9);
    ctx.quadraticCurveTo(ex, ey - 19, ex + 18, ey - 8);
    ctx.stroke();
  }

  // Sculpted nose bridge highlight, wing shadows & realistic nostrils
  radShade(cx, 260, 10, 32, 'rgba(255, 224, 198, 0.28)');
  radShade(cx - 14, 274, 10, 24, 'rgba(92, 54, 34, 0.25)');
  radShade(cx + 14, 274, 10, 24, 'rgba(92, 54, 34, 0.25)');
  radShade(cx, 294, 22, 10, 'rgba(72, 42, 26, 0.28)');
  ctx.fillStyle = 'rgba(42, 24, 16, 0.62)';
  ctx.beginPath();
  ctx.ellipse(cx - 10, 291, 6.2, 3.6, 0.22, 0, Math.PI * 2);
  ctx.ellipse(cx + 10, 291, 6.2, 3.6, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Philtrum + expressive resolute mouth (upper lip shadow, lip crease, warm lower lip highlight)
  radShade(cx, 314, 8, 12, 'rgba(85, 50, 34, 0.22)');
  ctx.fillStyle = '#8b5446';
  ctx.beginPath();
  ctx.moveTo(cx - 28, 336);
  ctx.quadraticCurveTo(cx - 9, 328, cx, 332);
  ctx.quadraticCurveTo(cx + 9, 328, cx + 28, 336);
  ctx.quadraticCurveTo(cx, 340, cx - 28, 336);
  ctx.fill();

  ctx.fillStyle = '#a86f5d';
  ctx.beginPath();
  ctx.moveTo(cx - 24, 337);
  ctx.quadraticCurveTo(cx, 350, cx + 24, 337);
  ctx.quadraticCurveTo(cx, 340, cx - 24, 337);
  ctx.fill();

  ctx.strokeStyle = 'rgba(48, 22, 16, 0.72)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 29, 336);
  ctx.quadraticCurveTo(cx, 339.5, cx + 29, 336);
  ctx.stroke();

  // Subtle weathered noir scar on left cheekbone (iconic GTA protagonist character!)
  ctx.strokeStyle = 'rgba(150, 86, 72, 0.45)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 56, 256);
  ctx.lineTo(cx - 42, 278);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.04 });
}

// Singleton shared geometry & material library (zero redundant allocations!)
export const HUMAN_GEO = {
  maleTorso: makeSculptedTorsoGeo(false),
  femaleTorso: makeSculptedTorsoGeo(true),
  tacticalVest: makeTacticalVestGeo(),
  maleCoatSkirt: makeCoatSkirtGeo(false),
  femaleCoatSkirt: makeCoatSkirtGeo(true),
  head: makeSculptedHeadGeo(),
  heroHead: makeHeroHeadGeo(),
  neck: new THREE.CylinderGeometry(0.056, 0.068, 0.13, 12),
  nose: (() => {
    const g = new THREE.ConeGeometry(0.02, 0.048, 8);
    g.rotateX(Math.PI / 2);
    return g;
  })(),
  ear: (() => {
    const g = new THREE.SphereGeometry(0.028, 8, 8);
    g.scale(0.5, 1.15, 0.8);
    return g;
  })(),
  // Anatomically tapered 2-segment arms & legs with smooth shoulder/elbow/knee rounding!
  upperArm: makeTaperedLimbGeo(0.068, 0.06, 0.052, 0.29),
  forearm: makeTaperedLimbGeo(0.054, 0.048, 0.038, 0.27),
  hand: (() => {
    const g = new THREE.SphereGeometry(0.045, 10, 8);
    g.scale(0.85, 1.18, 0.72);
    return g;
  })(),
  thigh: makeTaperedLimbGeo(0.088, 0.076, 0.064, 0.43),
  calf: makeTaperedLimbGeo(0.066, 0.062, 0.044, 0.42),
  shoe: makeSculptedShoeGeo(),
  sole: new THREE.BoxGeometry(0.118, 0.026, 0.23),
  // Sculpted hairstyles
  hairShort: (() => {
    const g = new THREE.SphereGeometry(0.146, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    g.scale(0.92, 1.08, 1.02);
    return g;
  })(),
  hairQuiff: (() => {
    const g = new THREE.CapsuleGeometry(0.045, 0.1, 6, 10);
    g.rotateZ(Math.PI / 2);
    return g;
  })(),
  hairLongBack: (() => {
    const g = new THREE.CapsuleGeometry(0.11, 0.22, 8, 12);
    g.scale(1.06, 1.0, 0.52);
    return g;
  })(),
  hairSideLock: new THREE.CapsuleGeometry(0.036, 0.15, 6, 8),
  collar: new THREE.TorusGeometry(0.095, 0.026, 8, 14),
  scarf: (() => {
    const g = new THREE.TorusGeometry(0.11, 0.038, 8, 14);
    g.rotateX(Math.PI / 2);
    return g;
  })(),
  belt: (() => {
    const g = new THREE.CylinderGeometry(0.185, 0.185, 0.05, 16);
    g.scale(1.06, 1, 0.68);
    return g;
  })(),
  shadow: (() => {
    const g = new THREE.CircleGeometry(0.46, 14);
    g.rotateX(-Math.PI / 2);
    return g;
  })()
};
HUMAN_GEO.collar.rotateX(Math.PI / 2);

export const HUMAN_FACES = {
  hero: createProtagonistFaceMaterial(),
  maleYoung: [
    createOrganicFaceMaterial('#d7aa86', 'male_young'),
    createOrganicFaceMaterial('#c6926e', 'male_young'),
    createOrganicFaceMaterial('#e2bb9c', 'male_young')
  ],
  maleStubble: [
    createOrganicFaceMaterial('#d5a682', 'male_stubble'),
    createOrganicFaceMaterial('#c48f6b', 'male_stubble')
  ],
  maleMustache: [
    createOrganicFaceMaterial('#d2a17c', 'male_mustache'),
    createOrganicFaceMaterial('#c5916d', 'male_mustache')
  ],
  female: [
    createOrganicFaceMaterial('#dfb494', 'female'),
    createOrganicFaceMaterial('#cf9d7a', 'female'),
    createOrganicFaceMaterial('#e6c2a5', 'female')
  ]
};
