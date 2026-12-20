import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ============================================================================
 * 1. CONFIGURATION & SPECIES DEFINITIONS
 * ========================================================================== */

const MAX_FISH = 50000;
const BASE_BOUNDS = { x: 46, y: 20, z: 34 };
const BENCHMARK_LEVELS = [
  { label: 'Low', count: 100 },
  { label: 'Medium', count: 500 },
  { label: 'High', count: 1000 },
  { label: 'Extreme', count: 2500 },
  { label: 'Insane', count: 5000 },
  { label: 'Maximum', count: 10000 }
];

const SPECIES_CONFIG = [
  {
    id: 0,
    name: 'Tropical Clownfish',
    weight: 0.22,
    length: 1.05,
    height: 0.48,
    width: 0.26,
    baseSpeed: 4.8,
    maxSpeed: 7.5,
    turnRate: 3.4,
    tailFreq: 10.5,
    tailAmp: 0.16,
    prefDepth: -4.0,
    schoolStrength: 1.0,
    primaryHex: 0xff6a1a,
    secondaryHex: 0xffffff,
    accentHex: 0x16161a,
    emissiveHex: 0x000000,
    bodyProfile: 'reef',
    tailStyle: 'fan',
    dorsalScale: 0.85,
    enabled: true
  },
  {
    id: 1,
    name: 'Blue Tang Reef Fish',
    weight: 0.20,
    length: 1.25,
    height: 0.68,
    width: 0.22,
    baseSpeed: 5.5,
    maxSpeed: 8.6,
    turnRate: 3.1,
    tailFreq: 9.8,
    tailAmp: 0.18,
    prefDepth: -1.5,
    schoolStrength: 1.2,
    primaryHex: 0x146cff,
    secondaryHex: 0xffe135,
    accentHex: 0x091738,
    emissiveHex: 0x000000,
    bodyProfile: 'disc',
    tailStyle: 'crescent',
    dorsalScale: 1.15,
    enabled: true
  },
  {
    id: 2,
    name: 'Apex Reef Shark',
    weight: 0.05,
    length: 3.9,
    height: 0.86,
    width: 0.72,
    baseSpeed: 6.8,
    maxSpeed: 10.8,
    turnRate: 1.5,
    tailFreq: 5.4,
    tailAmp: 0.28,
    prefDepth: 2.5,
    schoolStrength: 0.35,
    primaryHex: 0x5c7288,
    secondaryHex: 0xdce7f0,
    accentHex: 0x2a3744,
    emissiveHex: 0x000000,
    bodyProfile: 'shark',
    tailStyle: 'shark',
    dorsalScale: 1.75,
    enabled: true
  },
  {
    id: 3,
    name: 'Silver Anchovy Schooler',
    weight: 0.33,
    length: 0.68,
    height: 0.20,
    width: 0.13,
    baseSpeed: 6.4,
    maxSpeed: 9.8,
    turnRate: 4.5,
    tailFreq: 14.5,
    tailAmp: 0.12,
    prefDepth: 3.0,
    schoolStrength: 1.85,
    primaryHex: 0xb7d9f7,
    secondaryHex: 0xeaf6ff,
    accentHex: 0x3b6c94,
    emissiveHex: 0x000000,
    bodyProfile: 'slender',
    tailStyle: 'fork',
    dorsalScale: 0.55,
    enabled: true
  },
  {
    id: 4,
    name: 'Emerald Ribbon Eel',
    weight: 0.10,
    length: 2.45,
    height: 0.25,
    width: 0.20,
    baseSpeed: 4.2,
    maxSpeed: 6.8,
    turnRate: 2.4,
    tailFreq: 7.5,
    tailAmp: 0.26,
    prefDepth: -8.5,
    schoolStrength: 0.45,
    primaryHex: 0x16b892,
    secondaryHex: 0x9df7c7,
    accentHex: 0x094741,
    emissiveHex: 0x000000,
    bodyProfile: 'eel',
    tailStyle: 'ribbon',
    dorsalScale: 0.7,
    enabled: true
  },
  {
    id: 5,
    name: 'Abyssal Biolume Dragon',
    weight: 0.10,
    length: 1.65,
    height: 0.52,
    width: 0.34,
    baseSpeed: 4.6,
    maxSpeed: 7.4,
    turnRate: 2.6,
    tailFreq: 8.2,
    tailAmp: 0.22,
    prefDepth: -5.5,
    schoolStrength: 0.75,
    primaryHex: 0x261d59,
    secondaryHex: 0x3af7ff,
    accentHex: 0xd142ff,
    emissiveHex: 0x14507a,
    bodyProfile: 'fantasy',
    tailStyle: 'lyre',
    dorsalScale: 1.55,
    enabled: true
  }
];

/* ============================================================================
 * 2. PROCEDURAL 3D FISH GEOMETRY BUILDER (HIGH-LOD, MEDIUM-LOD, EXTREME)
 * ========================================================================== */

function createNonIndexedPart(geom, r, g, b, finMaskFn) {
  const nonIdx = geom.index ? geom.toNonIndexed() : geom;
  const count = nonIdx.attributes.position.count;
  const pos = nonIdx.attributes.position;

  if (!nonIdx.attributes.normal) {
    nonIdx.computeVertexNormals();
  }
  if (!nonIdx.attributes.uv) {
    nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }

  const colors = new Float32Array(count * 3);
  const finMask = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
    finMask[i] = finMaskFn ? finMaskFn(pos.getX(i), pos.getY(i), pos.getZ(i)) : 0.0;
  }

  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIdx.setAttribute('aFinMask', new THREE.BufferAttribute(finMask, 1));
  return nonIdx;
}

function buildSculptedBody(species, segsZ, segsRing) {
  const L = species.length;
  const H = species.height;
  const W = species.width;
  const c1 = new THREE.Color(species.primaryHex);
  const c2 = new THREE.Color(species.secondaryHex);
  const c3 = new THREE.Color(species.accentHex);

  const positions = [];
  const colors = [];
  const finMasks = [];
  const indices = [];

  for (let iz = 0; iz <= segsZ; iz++) {
    const t = iz / segsZ; // 0 = nose (+Z), 1 = tail peduncle (-Z)
    const z = (0.5 - t) * L * 0.92;

    let rx = 0.0;
    let ry = 0.0;
    let yOffset = 0.0;

    if (species.bodyProfile === 'disc') {
      const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
      rx = W * 0.5 * env * (1 - 0.15 * t);
      ry = H * 0.52 * env * (t < 0.78 ? 1.0 : 0.45);
    } else if (species.bodyProfile === 'shark') {
      const env = Math.sin(Math.pow(t, 0.65) * Math.PI);
      rx = W * 0.52 * env * (1.05 - 0.35 * t);
      ry = H * 0.5 * env;
      yOffset = t < 0.2 ? -0.05 * H * (1 - t * 5) : 0;
    } else if (species.bodyProfile === 'eel') {
      const head = Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5);
      const taper = 1.0 - Math.pow(t, 1.55) * 0.85;
      rx = W * 0.5 * head * taper;
      ry = H * 0.55 * head * taper;
    } else if (species.bodyProfile === 'fantasy') {
      const env = Math.sin(Math.pow(t, 0.68) * Math.PI);
      rx = W * 0.54 * env;
      ry = H * 0.52 * env * (1.0 + 0.18 * Math.sin(t * Math.PI * 2.0));
    } else {
      const env = Math.sin(Math.pow(t, 0.62) * Math.PI);
      rx = W * 0.52 * env;
      ry = H * 0.5 * env;
    }

    if (iz === 0 || iz === segsZ) {
      rx = 0.002;
      ry = 0.002;
    }

    for (let ir = 0; ir <= segsRing; ir++) {
      const theta = (ir / segsRing) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const x = cosT * rx;
      const y = sinT * ry + yOffset;
      positions.push(x, y, z);

      let col = c1;
      if (species.id === 0) {
        const band = (t > 0.22 && t < 0.34) || (t > 0.52 && t < 0.65) || (t > 0.82 && t < 0.9);
        col = band ? c2 : c1;
      } else if (species.id === 1) {
        if (t > 0.78) col = c2;
        else if (sinT > 0.2 && t > 0.18 && t < 0.68) col = c3;
        else col = c1;
      } else if (species.id === 2) {
        col = sinT < -0.1 ? c2 : c1;
      } else if (species.id === 3) {
        col = sinT > 0.38 ? c3 : (sinT > 0 ? c1 : c2);
      } else if (species.id === 4) {
        col = sinT > 0.45 ? c2 : c1;
      } else {
        const stripe = Math.sin(t * 22.0) > 0.45 && Math.abs(cosT) > 0.65;
        col = stripe ? c2 : (sinT < -0.2 ? c3 : c1);
      }

      colors.push(col.r, col.g, col.b);
      finMasks.push(Math.max(0, (t - 0.15) / 0.85));
    }
  }

  const stride = segsRing + 1;
  for (let iz = 0; iz < segsZ; iz++) {
    for (let ir = 0; ir < segsRing; ir++) {
      const a = iz * stride + ir;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.setAttribute('aFinMask', new THREE.Float32BufferAttribute(finMasks, 1));
  geom.setIndex(indices);

  const nonIdx = geom.toNonIndexed();
  nonIdx.computeVertexNormals();
  const vCount = nonIdx.attributes.position.count;
  nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vCount * 2), 2));
  return nonIdx;
}

function buildTailFin(species, detail) {
  const L = species.length;
  const H = species.height;
  const tailStart = -L * 0.42;
  const tailLen = species.tailStyle === 'ribbon' ? L * 0.34 : L * 0.30;
  const tailHeight =
    species.tailStyle === 'crescent'
      ? H * 1.15
      : species.tailStyle === 'lyre'
      ? H * 1.35
      : H * 0.95;

  const shape = new THREE.Shape();
  shape.moveTo(0, H * 0.12);

  if (species.tailStyle === 'fork' || species.tailStyle === 'crescent' || species.tailStyle === 'lyre') {
    shape.lineTo(-tailLen, tailHeight * 0.56);
    shape.quadraticCurveTo(-tailLen * 0.55, 0, -tailLen, -tailHeight * 0.56);
  } else if (species.tailStyle === 'shark') {
    shape.lineTo(-tailLen * 1.15, tailHeight * 0.78);
    shape.lineTo(-tailLen * 0.52, 0);
    shape.lineTo(-tailLen * 0.75, -tailHeight * 0.45);
  } else {
    shape.quadraticCurveTo(-tailLen * 0.95, tailHeight * 0.55, -tailLen, 0);
    shape.quadraticCurveTo(-tailLen * 0.95, -tailHeight * 0.55, 0, -H * 0.12);
  }
  shape.lineTo(0, -H * 0.12);
  shape.closePath();

  const extrudeGeom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.014, species.width * 0.08),
    bevelEnabled: false,
    curveSegments: detail === 'high' ? 5 : 2
  });

  // Rotate -90 deg around Y so shape's -X maps to -Z (pointing backward)
  extrudeGeom.rotateY(-Math.PI * 0.5);
  extrudeGeom.computeBoundingBox();
  const cx = (extrudeGeom.boundingBox.min.x + extrudeGeom.boundingBox.max.x) * 0.5;
  const maxZ = extrudeGeom.boundingBox.max.z;
  extrudeGeom.translate(-cx, 0, tailStart - maxZ + 0.04 * L);

  const finColor = new THREE.Color(species.secondaryHex).lerp(new THREE.Color(species.primaryHex), 0.35);
  return createNonIndexedPart(extrudeGeom, finColor.r, finColor.g, finColor.b, () => 1.15);
}

function buildDorsalFin(species) {
  const L = species.length;
  const H = species.height;
  const shape = new THREE.Shape();
  const finH = H * 0.48 * species.dorsalScale;
  const finLen = species.bodyProfile === 'eel' ? L * 0.65 : L * 0.36;

  shape.moveTo(finLen * 0.45, 0);
  shape.quadraticCurveTo(0, finH * 1.15, -finLen * 0.55, finH * 0.55);
  shape.lineTo(-finLen * 0.5, 0);
  shape.closePath();

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.012, species.width * 0.07),
    bevelEnabled: false,
    curveSegments: 3
  });
  // Rotate -90 deg around Y so dorsal sweeps backward along -Z
  g.rotateY(-Math.PI * 0.5);
  g.computeBoundingBox();
  const cx = (g.boundingBox.min.x + g.boundingBox.max.x) * 0.5;
  g.translate(-cx, H * 0.34, -L * 0.04);

  const col = new THREE.Color(species.accentHex).lerp(new THREE.Color(species.secondaryHex), 0.45);
  return createNonIndexedPart(g, col.r, col.g, col.b, (_x, _y, z) =>
    THREE.MathUtils.clamp((0.35 * L - z) / L, 0.2, 0.9)
  );
}

function buildPectoralFins(species) {
  const L = species.length;
  const H = species.height;
  const W = species.width;
  const finLen = L * 0.22;
  const finSpan = W * 1.15;

  const makeSideFin = (side) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(side * finSpan * 0.85, finLen * 0.25, side * finSpan, -finLen * 0.65);
    shape.lineTo(0, -finLen * 0.45);
    shape.closePath();

    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 2 });
    g.rotateX(Math.PI * 0.5);
    g.rotateZ(side * -0.22);
    g.translate(side * W * 0.38, -H * 0.12, L * 0.14);

    const col = new THREE.Color(species.secondaryHex).lerp(new THREE.Color(species.primaryHex), 0.5);
    return createNonIndexedPart(g, col.r, col.g, col.b, () => (side > 0 ? 2.0 : -2.0));
  };

  return [makeSideFin(1), makeSideFin(-1)];
}

function buildEyes(species) {
  const L = species.length;
  const H = species.height;
  const W = species.width;
  const eyeRadius = Math.max(0.025, H * 0.11);
  const parts = [];

  [-1, 1].forEach((side) => {
    const g = new THREE.SphereGeometry(eyeRadius, 6, 5);
    g.translate(side * W * 0.33, H * 0.14, L * 0.29);
    parts.push(createNonIndexedPart(g, 0.05, 0.06, 0.09, () => 0.0));
  });
  return parts;
}

function buildSpeciesGeometry(species, tier) {
  if (tier === 'high') {
    const parts = [
      buildSculptedBody(species, 12, 10),
      buildTailFin(species, 'high'),
      buildDorsalFin(species),
      ...buildPectoralFins(species),
      ...buildEyes(species)
    ];
    return mergeGeometries(parts, false);
  }
  if (tier === 'medium') {
    const parts = [
      buildSculptedBody(species, 7, 7),
      buildTailFin(species, 'low'),
      buildDorsalFin(species)
    ];
    return mergeGeometries(parts, false);
  }
  // 'extreme' GPU benchmark silhouette: streamlined 3D body + tail + dorsal
  const parts = [
    buildSculptedBody(species, 5, 5),
    buildTailFin(species, 'low'),
    buildDorsalFin(species)
  ];
  return mergeGeometries(parts, false);
}

/* ============================================================================
 * 3. GPU SWIMMING MATERIAL (CUSTOM VERTEX SHADER INJECTION)
 * ========================================================================== */

function createFishMaterial(species, sharedTimeUniform, isLowTier = false) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: species.id === 3 ? 0.22 : isLowTier ? 0.48 : 0.42,
    metalness: species.id === 3 ? 0.55 : 0.12,
    emissive: new THREE.Color(species.emissiveHex),
    emissiveIntensity: species.id === 5 ? 1.35 : 0.0,
    side: THREE.DoubleSide
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedTimeUniform;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute vec4 aFishAnim;
        attribute float aFinMask;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float fPhase = aFishAnim.x;
        float fFreq  = aFishAnim.y;
        float fAmp   = aFishAnim.z;
        float fLen   = max(0.3, aFishAnim.w);

        if (abs(aFinMask) > 1.5) {
          // Independent pectoral fin flutter
          float sideSign = sign(aFinMask);
          float flap = sin(uTime * fFreq * 1.45 + fPhase) * 0.18 * fLen;
          transformed.y += flap * abs(transformed.x) * 2.4;
          transformed.z += flap * sideSign * 0.3;
        } else {
          // Traveling S-wave body & tail propulsion along -Z
          float bodyFactor = clamp(aFinMask, 0.0, 1.35);
          float wave = sin(uTime * fFreq + fPhase - transformed.z * (4.2 / fLen)) * fAmp * fLen * bodyFactor * bodyFactor;
          transformed.x += wave;
        }`
      );
  };

  mat.customProgramCacheKey = () => `fish-swim-${species.id}-${isLowTier ? 'low' : 'hi'}`;
  return mat;
}

/* ============================================================================
 * 4. PROCEDURAL UNDERWATER ENVIRONMENT & OBSTACLES
 * ========================================================================== */

function createCausticsTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#183d54';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 14 + Math.random() * 34;
    const grad = ctx.createRadialGradient(x, y, r * 0.45, x, y, r);
    grad.addColorStop(0, 'rgba(70, 195, 235, 0)');
    grad.addColorStop(0.75, 'rgba(130, 235, 255, 0.22)');
    grad.addColorStop(1, 'rgba(70, 195, 235, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSandTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#9b8d6e';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 7000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 130 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgb(${v}, ${v - 14}, ${v - 42})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

class AquariumEnvironment {
  constructor(scene, sharedTimeUniform) {
    this.scene = scene;
    this.timeUniform = sharedTimeUniform;
    this.obstacles = []; // { x, y, z, radius }
    this.disposables = [];

    this.envGroup = new THREE.Group();
    this.plantGroup = new THREE.Group();
    this.glassGroup = new THREE.Group();
    this.rayGroup = new THREE.Group();
    this.scene.add(this.envGroup, this.plantGroup, this.glassGroup, this.rayGroup);

    this.buildAtmosphere();
    this.buildLights();
    this.buildSeaFloor();
    this.buildRocksAndRuins();
    this.buildCoralsAndKelp();
    this.buildGodRays();
    this.buildParticlesAndBubbles();
    this.buildGlassWalls(BASE_BOUNDS);
  }

  buildAtmosphere() {
    this.scene.background = new THREE.Color(0x03182e);
    this.scene.fog = new THREE.FogExp2(0x041d36, 0.0115);

    const skyGeo = new THREE.SphereGeometry(220, 24, 16);
    const pos = skyGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const topCol = new THREE.Color(0x0f5f8f);
    const midCol = new THREE.Color(0x042340);
    const botCol = new THREE.Color(0x010a15);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const ny = pos.getY(i) / 220;
      if (ny > 0) tmp.copy(midCol).lerp(topCol, Math.pow(ny, 0.75));
      else tmp.copy(midCol).lerp(botCol, Math.pow(-ny, 0.7));
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.envGroup.add(sky);
    this.disposables.push(skyGeo, skyMat);
  }

  buildLights() {
    this.hemiLight = new THREE.HemisphereLight(0x5ec8f2, 0x0b2238, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0x9be8ff, 2.2);
    this.sunLight.position.set(22, 48, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 120;
    this.sunLight.shadow.camera.left = -52;
    this.sunLight.shadow.camera.right = 52;
    this.sunLight.shadow.camera.top = 42;
    this.sunLight.shadow.camera.bottom = -42;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.radius = 3.5;
    this.scene.add(this.sunLight);

    this.reefLight1 = new THREE.PointLight(0x1ee6d6, 35, 52, 1.6);
    this.reefLight1.position.set(-18, -10, 8);
    this.reefLight2 = new THREE.PointLight(0x9b59ff, 30, 50, 1.6);
    this.reefLight2.position.set(20, -11, -10);
    this.scene.add(this.reefLight1, this.reefLight2);
  }

  buildSeaFloor() {
    const floorGeo = new THREE.PlaneGeometry(180, 140, 72, 56);
    floorGeo.rotateX(-Math.PI * 0.5);
    const pos = floorGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dune =
        Math.sin(x * 0.08) * 1.1 +
        Math.cos(z * 0.11) * 0.9 +
        Math.sin((x + z) * 0.18) * 0.45;
      pos.setY(i, -BASE_BOUNDS.y + dune);
    }
    floorGeo.computeVertexNormals();

    this.sandTex = createSandTexture();
    this.causticTex = createCausticsTexture();

    const floorMat = new THREE.MeshStandardMaterial({
      map: this.sandTex,
      emissiveMap: this.causticTex,
      emissive: new THREE.Color(0x2890b8),
      emissiveIntensity: 0.45,
      roughness: 0.92,
      metalness: 0.04
    });

    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.receiveShadow = true;
    this.envGroup.add(this.floorMesh);
    this.disposables.push(floorGeo, floorMat, this.sandTex, this.causticTex);
  }

  buildRocksAndRuins() {
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x354957,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true
    });

    const rockSpots = [
      { x: -20, z: -8, sx: 6.5, sy: 5.5, sz: 5.5 },
      { x: 18, z: 10, sx: 7.2, sy: 6.2, sz: 6.0 },
      { x: 0, z: -15, sx: 8.5, sy: 4.8, sz: 5.2 },
      { x: -28, z: 15, sx: 5.0, sy: 4.2, sz: 4.8 },
      { x: 26, z: -14, sx: 5.5, sy: 5.8, sz: 4.6 },
      { x: -8, z: 18, sx: 4.4, sy: 3.4, sz: 4.2 }
    ];

    rockSpots.forEach((spot, idx) => {
      const geo = new THREE.IcosahedronGeometry(1, 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const n = 1.0 + 0.22 * Math.sin(vx * 4.3 + idx) * Math.cos(vz * 3.7 - idx);
        pos.setXYZ(i, vx * n, vy * n, vz * n);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, rockMat);
      const y = -BASE_BOUNDS.y + spot.sy * 0.45;
      mesh.position.set(spot.x, y, spot.z);
      mesh.scale.set(spot.sx, spot.sy, spot.sz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.envGroup.add(mesh);
      this.disposables.push(geo);

      this.obstacles.push({
        x: spot.x,
        y: y + spot.sy * 0.1,
        z: spot.z,
        radius: Math.max(spot.sx, spot.sy, spot.sz) * 1.15
      });
    });

    // Sunken Stone Archway
    const archMat = new THREE.MeshStandardMaterial({ color: 0x4b5c66, roughness: 0.85 });
    const pillarGeo = new THREE.CylinderGeometry(1.1, 1.35, 11.5, 10);
    const beamGeo = new THREE.BoxGeometry(11.5, 1.8, 2.4);

    const archGroup = new THREE.Group();
    archGroup.position.set(4, -BASE_BOUNDS.y + 5.2, 2);
    archGroup.rotation.y = 0.42;

    const p1 = new THREE.Mesh(pillarGeo, archMat);
    p1.position.set(-4.2, 0, 0);
    const p2 = new THREE.Mesh(pillarGeo, archMat);
    p2.position.set(4.2, 0, 0);
    const top = new THREE.Mesh(beamGeo, archMat);
    top.position.set(0, 6.2, 0);

    [p1, p2, top].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      archGroup.add(m);
    });
    this.envGroup.add(archGroup);
    this.obstacles.push({ x: 4, y: -BASE_BOUNDS.y + 5.5, z: 2, radius: 6.2 });
    this.disposables.push(rockMat, archMat, pillarGeo, beamGeo);
  }

  buildCoralsAndKelp() {
    // Swaying Instanced Kelp Blades (GPU animated)
    const kelpCount = 140;
    const bladeGeo = new THREE.PlaneGeometry(0.65, 10.5, 1, 10);
    bladeGeo.translate(0, 5.25, 0);

    const kelpMat = new THREE.MeshStandardMaterial({
      color: 0x1e8f5a,
      roughness: 0.72,
      side: THREE.DoubleSide
    });

    kelpMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uTime;\nattribute float aKelpPhase;`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float h = clamp(transformed.y / 10.5, 0.0, 1.0);
          transformed.x += sin(uTime * 1.4 + aKelpPhase + transformed.y * 0.45) * 0.85 * h * h;
          transformed.z += cos(uTime * 1.1 + aKelpPhase * 1.3 + transformed.y * 0.35) * 0.55 * h * h;`
        );
    };

    const kelpMesh = new THREE.InstancedMesh(bladeGeo, kelpMat, kelpCount);
    const kelpPhases = new Float32Array(kelpCount);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    for (let i = 0; i < kelpCount; i++) {
      const cluster = i % 10;
      const cx = (Math.sin(cluster * 12.7) * 0.5 + (Math.random() - 0.5) * 0.22) * BASE_BOUNDS.x * 1.6;
      const cz = (Math.cos(cluster * 9.3) * 0.5 + (Math.random() - 0.5) * 0.22) * BASE_BOUNDS.z * 1.6;
      dummy.position.set(cx, -BASE_BOUNDS.y + 0.2, cz);
      dummy.rotation.y = Math.random() * Math.PI * 2;
      const s = 0.65 + Math.random() * 0.95;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      kelpMesh.setMatrixAt(i, dummy.matrix);

      col.setHSL(0.36 + (Math.random() - 0.5) * 0.08, 0.62, 0.28 + Math.random() * 0.14);
      kelpMesh.setColorAt(i, col);
      kelpPhases[i] = Math.random() * Math.PI * 2;
    }
    bladeGeo.setAttribute('aKelpPhase', new THREE.InstancedBufferAttribute(kelpPhases, 1));
    kelpMesh.castShadow = true;
    this.plantGroup.add(kelpMesh);

    // Colorful Coral Formations
    const coralGeo = new THREE.DodecahedronGeometry(0.95, 1);
    const coralMat = new THREE.MeshStandardMaterial({ roughness: 0.65, flatShading: true });
    const coralCount = 55;
    const coralMesh = new THREE.InstancedMesh(coralGeo, coralMat, coralCount);
    const coralPalette = [0xff5e7e, 0xff9f40, 0x9b5de5, 0x00bbf9, 0xf15bb5];

    for (let i = 0; i < coralCount; i++) {
      const rx = (Math.random() - 0.5) * BASE_BOUNDS.x * 1.65;
      const rz = (Math.random() - 0.5) * BASE_BOUNDS.z * 1.65;
      const s = 0.6 + Math.random() * 1.4;
      dummy.position.set(rx, -BASE_BOUNDS.y + s * 0.45, rz);
      dummy.rotation.set(Math.random() * 0.4, Math.random() * Math.PI * 2, Math.random() * 0.4);
      dummy.scale.set(s, s * (0.8 + Math.random() * 0.8), s);
      dummy.updateMatrix();
      coralMesh.setMatrixAt(i, dummy.matrix);
      coralMesh.setColorAt(i, col.setHex(coralPalette[i % coralPalette.length]));
    }
    coralMesh.castShadow = true;
    coralMesh.receiveShadow = true;
    this.plantGroup.add(coralMesh);
    this.disposables.push(bladeGeo, kelpMat, coralGeo, coralMat);
  }

  buildGodRays() {
    const rayGeo = new THREE.ConeGeometry(8.5, 48, 16, 1, true);
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0x7be6ff,
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    for (let i = 0; i < 7; i++) {
      const ray = new THREE.Mesh(rayGeo, rayMat);
      ray.position.set((i - 3) * 12, 6, Math.sin(i * 1.7) * 14);
      ray.rotation.z = -0.22 + (Math.random() - 0.5) * 0.1;
      ray.rotation.x = 0.12;
      ray.userData.baseX = ray.position.x;
      ray.userData.phase = i * 0.9;
      this.rayGroup.add(ray);
    }
    this.disposables.push(rayGeo, rayMat);
  }

  buildParticlesAndBubbles() {
    const pCount = 1200;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * BASE_BOUNDS.x * 2.2;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * BASE_BOUNDS.y * 2.0;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * BASE_BOUNDS.z * 2.2;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x9ce7ff,
      size: 0.24,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.particles = new THREE.Points(pGeo, pMat);
    this.scene.add(this.particles);

    this.bubbleCount = 240;
    const bGeo = new THREE.SphereGeometry(0.18, 8, 6);
    const bMat = new THREE.MeshStandardMaterial({
      color: 0xdff8ff,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.58
    });
    this.bubbleMesh = new THREE.InstancedMesh(bGeo, bMat, this.bubbleCount);
    this.bubbleData = new Float32Array(this.bubbleCount * 4);
    for (let i = 0; i < this.bubbleCount; i++) {
      this.bubbleData[i * 4] = (Math.random() - 0.5) * BASE_BOUNDS.x * 1.7;
      this.bubbleData[i * 4 + 1] = -BASE_BOUNDS.y + Math.random() * BASE_BOUNDS.y * 2;
      this.bubbleData[i * 4 + 2] = (Math.random() - 0.5) * BASE_BOUNDS.z * 1.7;
      this.bubbleData[i * 4 + 3] = 2.0 + Math.random() * 3.5;
    }
    this.scene.add(this.bubbleMesh);
    this.bubbleDummy = new THREE.Object3D();
    this.disposables.push(pGeo, pMat, bGeo, bMat);
  }

  buildGlassWalls(bounds) {
    this.clearGlassWalls();
    const w = bounds.x * 2 + 2;
    const h = bounds.y * 2 + 2;
    const d = bounds.z * 2 + 2;

    const boxGeo = new THREE.BoxGeometry(w, h, d);
    const edgeGeo = new THREE.EdgesGeometry(boxGeo);
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x38d9f5, transparent: true, opacity: 0.28 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x8be9ff,
      transparent: true,
      opacity: 0.045,
      roughness: 0.08,
      metalness: 0.1,
      side: THREE.BackSide,
      depthWrite: false
    });

    const boxMesh = new THREE.Mesh(boxGeo, glassMat);
    const wireframe = new THREE.LineSegments(edgeGeo, edgeMat);
    this.glassGroup.add(boxMesh, wireframe);
  }

  clearGlassWalls() {
    while (this.glassGroup.children.length > 0) {
      const child = this.glassGroup.children[0];
      child.geometry?.dispose();
      child.material?.dispose();
      this.glassGroup.remove(child);
    }
  }

  update(dt, elapsed, bounds) {
    if (this.causticTex) {
      this.causticTex.offset.x = elapsed * 0.025;
      this.causticTex.offset.y = elapsed * 0.018;
    }

    for (let i = 0; i < this.rayGroup.children.length; i++) {
      const ray = this.rayGroup.children[i];
      ray.position.x = ray.userData.baseX + Math.sin(elapsed * 0.35 + ray.userData.phase) * 2.2;
    }

    if (this.particles.visible) {
      this.particles.rotation.y = elapsed * 0.012;
      this.particles.position.y = Math.sin(elapsed * 0.25) * 0.8;
    }

    if (this.bubbleMesh.visible) {
      const topY = bounds.y + 1;
      const botY = -bounds.y;
      for (let i = 0; i < this.bubbleCount; i++) {
        const idx = i * 4;
        this.bubbleData[idx + 1] += this.bubbleData[idx + 3] * dt;
        if (this.bubbleData[idx + 1] > topY) {
          this.bubbleData[idx + 1] = botY;
          this.bubbleData[idx] = (Math.random() - 0.5) * bounds.x * 1.7;
          this.bubbleData[idx + 2] = (Math.random() - 0.5) * bounds.z * 1.7;
        }
        const wobbleX = Math.sin(elapsed * 3.0 + i) * 0.22;
        const wobbleZ = Math.cos(elapsed * 2.6 + i) * 0.22;
        this.bubbleDummy.position.set(
          this.bubbleData[idx] + wobbleX,
          this.bubbleData[idx + 1],
          this.bubbleData[idx + 2] + wobbleZ
        );
        const sc = 0.55 + (i % 4) * 0.32;
        this.bubbleDummy.scale.setScalar(sc);
        this.bubbleDummy.updateMatrix();
        this.bubbleMesh.setMatrixAt(i, this.bubbleDummy.matrix);
      }
      this.bubbleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  setLightingQuality(quality) {
    if (quality === 'low') {
      this.rayGroup.visible = false;
      this.reefLight1.visible = false;
      this.reefLight2.visible = false;
      this.hemiLight.intensity = 1.25;
      this.sunLight.intensity = 1.6;
    } else if (quality === 'medium') {
      this.rayGroup.visible = true;
      this.reefLight1.visible = false;
      this.reefLight2.visible = false;
      this.hemiLight.intensity = 1.05;
      this.sunLight.intensity = 2.1;
    } else {
      this.rayGroup.visible = true;
      this.reefLight1.visible = true;
      this.reefLight2.visible = true;
      this.hemiLight.intensity = 1.05;
      this.sunLight.intensity = 2.3;
    }
  }

  dispose() {
    this.clearGlassWalls();
    this.disposables.forEach((d) => d.dispose?.());
  }
}

/* ============================================================================
 * 5. HIGH-PERFORMANCE FISH SIMULATION & INSTANCED RENDERER
 * ========================================================================== */

class FishSimulation {
  constructor(scene, environment, sharedTimeUniform) {
    this.scene = scene;
    this.env = environment;
    this.timeUniform = sharedTimeUniform;

    this.mode = 'realistic'; // 'realistic' | 'extreme'
    this.fishCount = 500;
    this.paused = false;
    this.swimSpeedMult = 1.0;
    this.flockingEnabled = true;
    this.separationWeight = 1.6;
    this.alignmentWeight = 1.2;
    this.cohesionWeight = 1.0;
    this.obstacleWeight = 2.2;
    this.lodEnabled = true;
    this.boundsScale = 1.0;
    this.bounds = { ...BASE_BOUNDS };

    // Structure-of-Arrays (Zero-GC TypedArrays)
    this.px = new Float32Array(MAX_FISH);
    this.py = new Float32Array(MAX_FISH);
    this.pz = new Float32Array(MAX_FISH);
    this.vx = new Float32Array(MAX_FISH);
    this.vy = new Float32Array(MAX_FISH);
    this.vz = new Float32Array(MAX_FISH);
    this.speciesId = new Uint8Array(MAX_FISH);
    this.scaleArr = new Float32Array(MAX_FISH);
    this.phaseArr = new Float32Array(MAX_FISH);
    this.colorR = new Float32Array(MAX_FISH);
    this.colorG = new Float32Array(MAX_FISH);
    this.colorB = new Float32Array(MAX_FISH);
    this.neighborCounts = new Uint16Array(MAX_FISH);
    this.lastLodTier = new Uint8Array(MAX_FISH); // 0 = High, 1 = Low, 2 = Extreme

    // Spatial Hash Grid (24 x 12 x 24 = 6912 cells)
    this.gridX = 24;
    this.gridY = 12;
    this.gridZ = 24;
    this.cellHead = new Int32Array(this.gridX * this.gridY * this.gridZ);
    this.nextFish = new Int32Array(MAX_FISH);

    // Frustum culling & timing telemetry
    this.visibleFishCount = 0;
    this.simTimeMs = 0;
    this.frustum = new THREE.Frustum();
    this.projScreenMatrix = new THREE.Matrix4();

    this.speciesMeshes = [];
    this.fishGroup = new THREE.Group();
    this.scene.add(this.fishGroup);

    this.initMeshes();
    this.initFishPopulation();
  }

  initMeshes() {
    this.disposeMeshes();
    const dummyCol = new THREE.Color(1, 1, 1);

    this.speciesMeshes = SPECIES_CONFIG.map((sp) => {
      const highGeo = buildSpeciesGeometry(sp, 'high');
      const medGeo = buildSpeciesGeometry(sp, 'medium');
      const extGeo = buildSpeciesGeometry(sp, 'extreme');

      const makeInstanced = (geo, mat, capacity) => {
        const animBuf = new Float32Array(capacity * 4);
        const animAttr = new THREE.InstancedBufferAttribute(animBuf, 4);
        animAttr.setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute('aFishAnim', animAttr);

        const mesh = new THREE.InstancedMesh(geo, mat, capacity);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        // Initialize instanceColor across full capacity before setting count = 0
        mesh.setColorAt(0, dummyCol);
        if (mesh.instanceColor) {
          mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
          mesh.instanceColor.needsUpdate = true;
        }
        mesh.count = 0;

        this.fishGroup.add(mesh);
        return { mesh, geo, mat, animAttr, animBuf, capacity };
      };

      const highMat = createFishMaterial(sp, this.timeUniform, false);
      const lowMat = createFishMaterial(sp, this.timeUniform, true);

      return {
        species: sp,
        high: makeInstanced(highGeo, highMat, 12000),
        low: makeInstanced(medGeo, lowMat, 20000),
        extreme: makeInstanced(extGeo, lowMat, MAX_FISH)
      };
    });
  }

  disposeMeshes() {
    this.speciesMeshes.forEach((entry) => {
      [entry.high, entry.low, entry.extreme].forEach((tier) => {
        this.fishGroup.remove(tier.mesh);
        tier.geo.dispose();
        tier.mat.dispose();
        tier.mesh.dispose();
      });
    });
    this.speciesMeshes = [];
  }

  pickWeightedSpecies() {
    const enabled = SPECIES_CONFIG.filter((s) => s.enabled);
    if (enabled.length === 0) return SPECIES_CONFIG[0];
    let totalW = 0;
    for (let i = 0; i < enabled.length; i++) totalW += enabled[i].weight;
    let r = Math.random() * totalW;
    for (let i = 0; i < enabled.length; i++) {
      r -= enabled[i].weight;
      if (r <= 0) return enabled[i];
    }
    return enabled[enabled.length - 1];
  }

  initFishPopulation() {
    const bx = this.bounds.x * 0.88;
    const by = this.bounds.y * 0.82;
    const bz = this.bounds.z * 0.88;

    for (let i = 0; i < MAX_FISH; i++) {
      const sp = this.pickWeightedSpecies();
      this.speciesId[i] = sp.id;
      this.px[i] = (Math.random() - 0.5) * 2 * bx;
      this.py[i] = sp.prefDepth * 0.5 + (Math.random() - 0.5) * by * 1.4;
      this.pz[i] = (Math.random() - 0.5) * 2 * bz;

      const yaw = Math.random() * Math.PI * 2;
      const pitch = (Math.random() - 0.5) * 0.35;
      const spd = sp.baseSpeed * (0.8 + Math.random() * 0.4);
      this.vx[i] = Math.cos(yaw) * Math.cos(pitch) * spd;
      this.vy[i] = Math.sin(pitch) * spd;
      this.vz[i] = Math.sin(yaw) * Math.cos(pitch) * spd;

      this.scaleArr[i] = 0.82 + Math.random() * 0.38;
      this.phaseArr[i] = Math.random() * Math.PI * 2;

      const tint = 0.88 + Math.random() * 0.22;
      this.colorR[i] = tint;
      this.colorG[i] = tint;
      this.colorB[i] = tint;
    }
  }

  refreshActiveSpecies() {
    const enabled = SPECIES_CONFIG.filter((s) => s.enabled);
    if (enabled.length === 0) return;
    for (let i = 0; i < MAX_FISH; i++) {
      if (!SPECIES_CONFIG[this.speciesId[i]].enabled) {
        this.speciesId[i] = this.pickWeightedSpecies().id;
      }
    }
  }

  randomizeColors() {
    const c = new THREE.Color();
    for (let i = 0; i < MAX_FISH; i++) {
      c.setHSL(Math.random(), 0.55 + Math.random() * 0.4, 0.55 + Math.random() * 0.35);
      this.colorR[i] = c.r;
      this.colorG[i] = c.g;
      this.colorB[i] = c.b;
    }
  }

  setBoundsScale(scale) {
    this.boundsScale = scale;
    this.bounds.x = BASE_BOUNDS.x * scale;
    this.bounds.y = BASE_BOUNDS.y * scale;
    this.bounds.z = BASE_BOUNDS.z * scale;
  }

  setFishCount(count) {
    this.fishCount = Math.max(1, Math.min(MAX_FISH, Math.floor(count)));
  }

  setMode(mode) {
    this.mode = mode;
  }

  setShadows(enabled) {
    this.speciesMeshes.forEach((entry) => {
      entry.high.mesh.castShadow = enabled;
      entry.low.mesh.castShadow = enabled;
      entry.extreme.mesh.castShadow = false;
    });
  }

  writeMatrix(array, offset, x, y, z, vx, vy, vz, scale) {
    const speedSq = vx * vx + vy * vy + vz * vz;
    let fx = 0, fy = 0, fz = 1;
    if (speedSq > 0.0001) {
      const inv = 1.0 / Math.sqrt(speedSq);
      fx = vx * inv;
      fy = vy * inv;
      fz = vz * inv;
    }

    let rx = fz;
    const ry = 0;
    let rz = -fx;
    const rLenSq = rx * rx + rz * rz;
    if (rLenSq > 0.00001) {
      const invR = 1.0 / Math.sqrt(rLenSq);
      rx *= invR;
      rz *= invR;
    } else {
      rx = 1;
      rz = 0;
    }

    const ux = fy * rz;
    const uy = fz * rx - fx * rz;
    const uz = -fy * rx;

    array[offset] = rx * scale;
    array[offset + 1] = ry * scale;
    array[offset + 2] = rz * scale;
    array[offset + 3] = 0;

    array[offset + 4] = ux * scale;
    array[offset + 5] = uy * scale;
    array[offset + 6] = uz * scale;
    array[offset + 7] = 0;

    array[offset + 8] = fx * scale;
    array[offset + 9] = fy * scale;
    array[offset + 10] = fz * scale;
    array[offset + 11] = 0;

    array[offset + 12] = x;
    array[offset + 13] = y;
    array[offset + 14] = z;
    array[offset + 15] = 1;
  }

  update(dt, elapsed, camera) {
    const t0 = performance.now();

    const N = this.fishCount;
    const bx = this.bounds.x;
    const by = this.bounds.y;
    const bz = this.bounds.z;
    const isExtreme = this.mode === 'extreme';

    if (!this.paused) {
      const gxMax = this.gridX;
      const gyMax = this.gridY;
      const gzMax = this.gridZ;
      const invCellX = gxMax / (bx * 2);
      const invCellY = gyMax / (by * 2);
      const invCellZ = gzMax / (bz * 2);

      if (this.flockingEnabled) {
        this.cellHead.fill(-1);
        for (let i = 0; i < N; i++) {
          let cx = Math.floor((this.px[i] + bx) * invCellX);
          let cy = Math.floor((this.py[i] + by) * invCellY);
          let cz = Math.floor((this.pz[i] + bz) * invCellZ);
          if (cx < 0) cx = 0; else if (cx >= gxMax) cx = gxMax - 1;
          if (cy < 0) cy = 0; else if (cy >= gyMax) cy = gyMax - 1;
          if (cz < 0) cz = 0; else if (cz >= gzMax) cz = gzMax - 1;

          const cellIdx = (cy * gzMax + cz) * gxMax + cx;
          this.nextFish[i] = this.cellHead[cellIdx];
          this.cellHead[cellIdx] = i;
        }
      }

      const sepW = this.separationWeight;
      const aliW = this.alignmentWeight;
      const cohW = this.cohesionWeight;
      const obsW = this.obstacleWeight;
      const speedMult = this.swimSpeedMult;
      const obstacles = this.env.obstacles;
      const obsCount = obstacles.length;
      const camX = camera.position.x;
      const camY = camera.position.y;
      const camZ = camera.position.z;

      const maxNeighborsToCheck = isExtreme ? 5 : 16;
      const searchRange = isExtreme ? 0 : 1;

      for (let i = 0; i < N; i++) {
        const sp = SPECIES_CONFIG[this.speciesId[i]];
        let x = this.px[i];
        let y = this.py[i];
        let z = this.pz[i];
        let vx = this.vx[i];
        let vy = this.vy[i];
        let vz = this.vz[i];

        let ax = 0;
        let ay = 0;
        let az = 0;
        let neighbors = 0;

        if (this.flockingEnabled) {
          let sepX = 0, sepY = 0, sepZ = 0;
          let aliX = 0, aliY = 0, aliZ = 0;
          let cohX = 0, cohY = 0, cohZ = 0;

          let cx = Math.floor((x + bx) * invCellX);
          let cy = Math.floor((y + by) * invCellY);
          let cz = Math.floor((z + bz) * invCellZ);
          if (cx < 0) cx = 0; else if (cx >= gxMax) cx = gxMax - 1;
          if (cy < 0) cy = 0; else if (cy >= gyMax) cy = gyMax - 1;
          if (cz < 0) cz = 0; else if (cz >= gzMax) cz = gzMax - 1;

          const perceptDist = sp.length * 4.2 + 2.2;
          const perceptSq = perceptDist * perceptDist;
          const sepDist = sp.length * 1.45 + 0.55;
          const sepSq = sepDist * sepDist;

          let checked = 0;
          for (let dy = -searchRange; dy <= searchRange && checked < maxNeighborsToCheck; dy++) {
            const ny = cy + dy;
            if (ny < 0 || ny >= gyMax) continue;
            for (let dz = -searchRange; dz <= searchRange && checked < maxNeighborsToCheck; dz++) {
              const nz = cz + dz;
              if (nz < 0 || nz >= gzMax) continue;
              for (let dx = -searchRange; dx <= searchRange && checked < maxNeighborsToCheck; dx++) {
                const nx = cx + dx;
                if (nx < 0 || nx >= gxMax) continue;

                let j = this.cellHead[(ny * gzMax + nz) * gxMax + nx];
                while (j !== -1 && checked < maxNeighborsToCheck) {
                  if (j !== i) {
                    const rx = x - this.px[j];
                    const ry = y - this.py[j];
                    const rz = z - this.pz[j];
                    const dSq = rx * rx + ry * ry + rz * rz;
                    if (dSq > 0.0001 && dSq < perceptSq) {
                      checked++;
                      if (dSq < sepSq) {
                        const invD = 1.0 / dSq;
                        sepX += rx * invD;
                        sepY += ry * invD;
                        sepZ += rz * invD;
                      }
                      if (this.speciesId[j] === sp.id) {
                        aliX += this.vx[j];
                        aliY += this.vy[j];
                        aliZ += this.vz[j];
                        cohX += this.px[j];
                        cohY += this.py[j];
                        cohZ += this.pz[j];
                        neighbors++;
                      }
                    }
                  }
                  j = this.nextFish[j];
                }
              }
            }
          }

          ax += sepX * sepW * 2.2;
          ay += sepY * sepW * 2.2;
          az += sepZ * sepW * 2.2;

          if (neighbors > 0) {
            const invN = 1.0 / neighbors;
            const sStr = sp.schoolStrength;
            ax += (aliX * invN - vx) * aliW * 0.45 * sStr;
            ay += (aliY * invN - vy) * aliW * 0.45 * sStr;
            az += (aliZ * invN - vz) * aliW * 0.45 * sStr;

            ax += (cohX * invN - x) * cohW * 0.38 * sStr;
            ay += (cohY * invN - y) * cohW * 0.38 * sStr;
            az += (cohZ * invN - z) * cohW * 0.38 * sStr;
          }
        }
        this.neighborCounts[i] = neighbors;

        // Smooth boundary avoidance
        const margin = 5.5;
        const turnForce = 7.5;
        if (x > bx - margin) ax -= ((x - (bx - margin)) / margin) * turnForce;
        else if (x < -bx + margin) ax += ((-bx + margin - x) / margin) * turnForce;

        if (y > by - margin * 0.7) ay -= ((y - (by - margin * 0.7)) / margin) * turnForce;
        else if (y < -by + margin * 0.85) ay += ((-by + margin * 0.85 - y) / margin) * turnForce;

        if (z > bz - margin) az -= ((z - (bz - margin)) / margin) * turnForce;
        else if (z < -bz + margin) az += ((-bz + margin - z) / margin) * turnForce;

        // Obstacle avoidance
        if (!isExtreme && obsW > 0.05) {
          for (let o = 0; o < obsCount; o++) {
            const obs = obstacles[o];
            const ox = x - obs.x;
            const oy = y - obs.y;
            const oz = z - obs.z;
            const avoidR = obs.radius + sp.length + 1.8;
            const dSq = ox * ox + oy * oy + oz * oz;
            if (dSq < avoidR * avoidR && dSq > 0.001) {
              const d = Math.sqrt(dSq);
              const push = (((avoidR - d) / avoidR) * obsW * 12.0) / d;
              ax += ox * push;
              ay += oy * push;
              az += oz * push;
            }
          }
        }

        // Depth preference, organic wander, and subtle camera reaction
        const wander = elapsed * 0.75 + this.phaseArr[i] * 3.0;
        ax += Math.cos(wander) * 0.9;
        ay += (sp.prefDepth - y) * 0.14 + Math.sin(wander * 0.7) * 0.35;
        az += Math.sin(wander * 1.15) * 0.9;

        if (!isExtreme && (i & 31) === 0) {
          const dcx = x - camX;
          const dcy = y - camY;
          const dcz = z - camZ;
          const cdSq = dcx * dcx + dcy * dcy + dcz * dcz;
          if (cdSq < 64 && cdSq > 0.1) {
            const sign = i & 64 ? 0.55 : -0.35;
            const invCd = 1.0 / Math.sqrt(cdSq);
            ax += dcx * invCd * sign * 2.5;
            ay += dcy * invCd * sign * 2.5;
            az += dcz * invCd * sign * 2.5;
          }
        }

        const turnLerp = Math.min(1, sp.turnRate * dt);
        vx += ax * dt * turnLerp * 1.8;
        vy += ay * dt * turnLerp * 1.8;
        vz += az * dt * turnLerp * 1.8;

        const spdSq = vx * vx + vy * vy + vz * vz;
        const spd = Math.sqrt(spdSq) || 0.001;
        const targetMin = sp.baseSpeed * 0.7 * speedMult;
        const targetMax = sp.maxSpeed * speedMult;
        let clampedSpd = spd;
        if (spd < targetMin) clampedSpd = THREE.MathUtils.lerp(spd, targetMin, 0.2);
        else if (spd > targetMax) clampedSpd = THREE.MathUtils.lerp(spd, targetMax, 0.25);

        const invSpd = clampedSpd / spd;
        vx *= invSpd;
        vy *= invSpd * 0.96;
        vz *= invSpd;

        x += vx * dt;
        y += vy * dt;
        z += vz * dt;

        if (x > bx) { x = bx; vx = -Math.abs(vx); }
        else if (x < -bx) { x = -bx; vx = Math.abs(vx); }
        if (y > by) { y = by; vy = -Math.abs(vy); }
        else if (y < -by + 1.2) { y = -by + 1.2; vy = Math.abs(vy); }
        if (z > bz) { z = bz; vz = -Math.abs(vz); }
        else if (z < -bz) { z = -bz; vz = Math.abs(vz); }

        this.px[i] = x;
        this.py[i] = y;
        this.pz[i] = z;
        this.vx[i] = vx;
        this.vy[i] = vy;
        this.vz[i] = vz;
      }
    }

    // Frustum culling & GPU instance upload
    this.projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);
    const planes = this.frustum.planes;
    const camX = camera.position.x;
    const camY = camera.position.y;
    const camZ = camera.position.z;
    const lodDistSq = 34 * 34;

    for (let s = 0; s < this.speciesMeshes.length; s++) {
      this.speciesMeshes[s].high.mesh.count = 0;
      this.speciesMeshes[s].low.mesh.count = 0;
      this.speciesMeshes[s].extreme.mesh.count = 0;
    }

    let visibleCount = 0;

    for (let i = 0; i < N; i++) {
      const spIdx = this.speciesId[i];
      const sp = SPECIES_CONFIG[spIdx];
      if (!sp.enabled) continue;

      const x = this.px[i];
      const y = this.py[i];
      const z = this.pz[i];

      let inView = true;
      const rad = sp.length * 0.8;
      for (let p = 0; p < 6; p++) {
        const pl = planes[p];
        if (pl.normal.x * x + pl.normal.y * y + pl.normal.z * z + pl.constant < -rad) {
          inView = false;
          break;
        }
      }
      if (!inView) continue;

      visibleCount++;
      const entry = this.speciesMeshes[spIdx];

      let tier;
      if (isExtreme) {
        tier = entry.extreme;
        this.lastLodTier[i] = 2;
      } else if (this.lodEnabled) {
        const dx = x - camX;
        const dy = y - camY;
        const dz = z - camZ;
        const useLow = dx * dx + dy * dy + dz * dz > lodDistSq;
        tier = useLow ? entry.low : entry.high;
        this.lastLodTier[i] = useLow ? 1 : 0;
      } else {
        tier = entry.high;
        this.lastLodTier[i] = 0;
      }

      // Overflow fallback if user disables all other species and fills a single Realistic tier
      if (tier.mesh.count >= tier.capacity) {
        if (tier === entry.high && entry.low.mesh.count < entry.low.capacity) {
          tier = entry.low;
        } else if (entry.extreme.mesh.count < entry.extreme.capacity) {
          tier = entry.extreme;
        } else {
          continue;
        }
      }

      const idx = tier.mesh.count++;
      this.writeMatrix(
        tier.mesh.instanceMatrix.array,
        idx * 16,
        x, y, z,
        this.vx[i], this.vy[i], this.vz[i],
        this.scaleArr[i]
      );

      const spd = Math.sqrt(this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i] + this.vz[i] * this.vz[i]);
      const aOff = idx * 4;
      tier.animBuf[aOff] = this.phaseArr[i];
      tier.animBuf[aOff + 1] = sp.tailFreq * (0.75 + spd * 0.08);
      tier.animBuf[aOff + 2] = this.lastLodTier[i] === 1 ? sp.tailAmp * 0.65 : sp.tailAmp;
      tier.animBuf[aOff + 3] = sp.length;

      if (tier.mesh.instanceColor) {
        const cArr = tier.mesh.instanceColor.array;
        const cOff = idx * 3;
        cArr[cOff] = this.colorR[i];
        cArr[cOff + 1] = this.colorG[i];
        cArr[cOff + 2] = this.colorB[i];
      }
    }

    this.visibleFishCount = visibleCount;

    for (let s = 0; s < this.speciesMeshes.length; s++) {
      const entry = this.speciesMeshes[s];
      [entry.high, entry.low, entry.extreme].forEach((tier) => {
        if (tier.mesh.count > 0) {
          tier.mesh.instanceMatrix.needsUpdate = true;
          tier.animAttr.needsUpdate = true;
          if (tier.mesh.instanceColor) tier.mesh.instanceColor.needsUpdate = true;
        }
      });
    }

    this.simTimeMs = performance.now() - t0;
  }

  pickFishByRay(ray) {
    let bestIdx = -1;
    let bestDistSq = 4.0;
    const pt = new THREE.Vector3();

    for (let i = 0; i < this.fishCount; i++) {
      const sp = SPECIES_CONFIG[this.speciesId[i]];
      if (!sp.enabled) continue;
      pt.set(this.px[i], this.py[i], this.pz[i]);
      const dSq = ray.distanceSqToPoint(pt);
      const hitRadius = Math.max(0.8, sp.length * 0.85);
      if (dSq < hitRadius * hitRadius && dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  dispose() {
    this.disposeMeshes();
  }
}

/* ============================================================================
 * 6. AUTOMATED BENCHMARK CONTROLLER
 * ========================================================================== */

class BenchmarkRunner {
  constructor(app) {
    this.app = app;
    this.running = false;
    this.phase = 'idle'; // 'warmup' | 'sample'
    this.levelIdx = 0;
    this.phaseTimer = 0;
    this.warmupSec = 2;
    this.sampleSec = 4;
    this.minFpsThreshold = 25;
    this.samples = [];
    this.results = [];
  }

  start(warmupSec, sampleSec, minFps) {
    this.warmupSec = Math.max(1, warmupSec);
    this.sampleSec = Math.max(2, sampleSec);
    this.minFpsThreshold = Math.max(5, minFps);
    this.results = [];
    this.samples = [];
    this.levelIdx = 0;
    this.phase = 'warmup';
    this.phaseTimer = 0;
    this.running = true;

    this.app.applyFishCount(BENCHMARK_LEVELS[0].count);
    this.app.renderBenchmarkTable(this.results);
    document.getElementById('bm-summary').classList.add('hidden');
    document.getElementById('btn-start-bm').disabled = true;
    document.getElementById('btn-stop-bm').disabled = false;
    document.getElementById('btn-export-csv').disabled = true;
  }

  stop(reason = 'Stopped by user.') {
    this.running = false;
    this.phase = 'idle';
    document.getElementById('btn-start-bm').disabled = false;
    document.getElementById('btn-stop-bm').disabled = true;
    document.getElementById('bm-status').textContent = reason;
    document.getElementById('bm-progress-bar').style.width = '100%';
    if (this.results.length > 0) {
      document.getElementById('btn-export-csv').disabled = false;
      this.showSummary();
    }
  }

  update(dt, currentFps, frameTimeMs) {
    if (!this.running) return;
    this.phaseTimer += dt;
    const lvl = BENCHMARK_LEVELS[this.levelIdx];
    const totalSteps = BENCHMARK_LEVELS.length;

    if (this.phase === 'warmup') {
      const pct = ((this.levelIdx + (this.phaseTimer / this.warmupSec) * 0.4) / totalSteps) * 100;
      document.getElementById('bm-progress-bar').style.width = `${Math.min(100, pct)}%`;
      document.getElementById('bm-status').textContent =
        `Warming up ${lvl.label} (${lvl.count.toLocaleString()} fish)... ${(this.warmupSec - this.phaseTimer).toFixed(1)}s`;

      if (this.phaseTimer >= this.warmupSec) {
        this.phase = 'sample';
        this.phaseTimer = 0;
        this.samples = [];
      }
    } else if (this.phase === 'sample') {
      this.samples.push({ fps: currentFps, ft: frameTimeMs });
      const pct = ((this.levelIdx + 0.4 + (this.phaseTimer / this.sampleSec) * 0.6) / totalSteps) * 100;
      document.getElementById('bm-progress-bar').style.width = `${Math.min(100, pct)}%`;
      document.getElementById('bm-status').textContent =
        `Measuring ${lvl.label} (${lvl.count.toLocaleString()} fish)... ${(this.sampleSec - this.phaseTimer).toFixed(1)}s`;

      if (this.phaseTimer >= this.sampleSec) {
        this.finalizeLevel(lvl);
      }
    }
  }

  finalizeLevel(lvl) {
    let sumFps = 0;
    let minFps = Infinity;
    let sumFt = 0;
    for (let i = 0; i < this.samples.length; i++) {
      const s = this.samples[i];
      sumFps += s.fps;
      sumFt += s.ft;
      if (s.fps < minFps) minFps = s.fps;
    }
    const avgFps = sumFps / Math.max(1, this.samples.length);
    const avgFt = sumFt / Math.max(1, this.samples.length);

    this.results.push({
      level: lvl.label,
      fishCount: lvl.count,
      avgFps: Number(avgFps.toFixed(1)),
      minFps: Math.round(minFps === Infinity ? 0 : minFps),
      avgFrameMs: Number(avgFt.toFixed(2))
    });
    this.app.renderBenchmarkTable(this.results);

    if (avgFps < this.minFpsThreshold) {
      this.stop(`Completed: FPS dropped below ${this.minFpsThreshold} at ${lvl.count.toLocaleString()} fish.`);
      return;
    }

    this.levelIdx++;
    if (this.levelIdx >= BENCHMARK_LEVELS.length) {
      this.stop('Benchmark complete across all stress levels!');
      return;
    }

    this.phase = 'warmup';
    this.phaseTimer = 0;
    this.app.applyFishCount(BENCHMARK_LEVELS[this.levelIdx].count);
  }

  showSummary() {
    let maxStable = 0;
    for (const r of this.results) {
      if (r.avgFps >= this.minFpsThreshold) maxStable = r.fishCount;
    }
    const first = this.results[0];
    const last = this.results[this.results.length - 1];
    const el = document.getElementById('bm-summary');
    el.innerHTML = `
      <strong>Benchmark Report</strong><br/>
      Max Stable Fish (&ge;${this.minFpsThreshold} FPS): <strong>${maxStable.toLocaleString()}</strong><br/>
      Scaling: ${first.fishCount} fish (${first.avgFps} FPS) &rarr; ${last.fishCount.toLocaleString()} fish (${last.avgFps} FPS)
    `;
    el.classList.remove('hidden');
  }

  exportCsv() {
    if (this.results.length === 0) return;
    const header = 'Level,FishCount,AvgFPS,MinFPS,AvgFrameTimeMs,RenderMode\n';
    const rows = this.results
      .map((r) => `${r.level},${r.fishCount},${r.avgFps},${r.minFps},${r.avgFrameMs},${this.app.sim.mode}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aquarium-benchmark-${this.app.sim.mode}-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

/* ============================================================================
 * 7. MAIN APPLICATION CONTROLLER, CAMERA & TELEMETRY HUD
 * ========================================================================== */

class AquariumApp {
  constructor() {
    this.canvas = document.getElementById('aquarium-canvas');
    this.sharedTime = { value: 0 };
    this.elapsed = 0;
    this.lastFrameTs = performance.now();
    this.tabHidden = false;

    this.cameraPresets = [
      { name: 'Overview', pos: new THREE.Vector3(0, 6, 58), target: new THREE.Vector3(0, -3, 0) },
      { name: 'Close-Up', pos: new THREE.Vector3(10, -2, 14), target: new THREE.Vector3(0, -3, 0) },
      { name: 'School Track', pos: new THREE.Vector3(-24, 5, 22), target: new THREE.Vector3(0, 0, 0) },
      { name: 'Cinematic', pos: new THREE.Vector3(-34, -12, 26), target: new THREE.Vector3(6, 2, -6) },
      { name: 'Wide Bench', pos: new THREE.Vector3(0, 22, 82), target: new THREE.Vector3(0, -4, 0) }
    ];
    this.camTransition = null;
    this.spectatorMode = false;
    this.spectatorYaw = 0;
    this.spectatorPitch = 0;
    this.spectatorDrag = false;
    this.keysDown = new Set();

    this.selectedFishIdx = -1;
    this.followSelected = false;

    this.fpsFrames = 0;
    this.fpsAccumTime = 0;
    this.currentFps = 60;
    this.avgFps = 60;
    this.minFps = 999;
    this.maxFps = 0;
    this.fpsHistory = new Array(60).fill(60);
    this.postFxEnabled = false;
    this.resScale = 1.0;
    this.isFullscreenMobile = false;
    this.panelWasCollapsedBeforeFs = false;
    this.hudWasCompactBeforeFs = false;

    this.init();
  }

  async init() {
    this.setLoading(15, 'Creating WebGLRenderer...');
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
    } catch (err) {
      this.showWebGLError(err?.message || 'WebGL initialization failed.');
      return;
    }

    if (!this.renderer.getContext()) {
      this.showWebGLError('Could not obtain WebGL context from browser.');
      return;
    }

    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.3, 450);
    this.camera.position.copy(this.cameraPresets[0].pos);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxDistance = 135;
    this.controls.minDistance = 4;
    this.controls.target.copy(this.cameraPresets[0].target);

    this.setLoading(40, 'Generating reef terrain, kelp & volumetric light...');
    this.env = new AquariumEnvironment(this.scene, this.sharedTime);

    this.setLoading(70, 'Sculpting 3D fish species & GPU instancing buffers...');
    this.sim = new FishSimulation(this.scene, this.env, this.sharedTime);

    this.setLoading(90, 'Configuring post-processing & telemetry...');
    this.setupPostProcessing();
    this.benchmark = new BenchmarkRunner(this);
    this.raycaster = new THREE.Raycaster();
    this.pointerDownPos = new THREE.Vector2();

    this.bindUI();
    this.bindInputEvents();

    this.setLoading(100, 'Ready.');
    setTimeout(() => {
      const scr = document.getElementById('loading-screen');
      scr.classList.add('fade-out');
      setTimeout(() => scr.classList.add('hidden'), 500);
    }, 250);

    this.lastFrameTs = performance.now();
    this.animate();
  }

  setLoading(pct, text) {
    document.getElementById('loading-bar').style.width = `${pct}%`;
    document.getElementById('loading-status').textContent = text;
  }

  showWebGLError(msg) {
    document.getElementById('loading-screen').classList.add('hidden');
    document.getElementById('webgl-error').classList.remove('hidden');
    document.getElementById('webgl-error-msg').textContent = msg;
  }

  setupPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.42,
      0.55,
      0.72
    );
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
  }

  applyFishCount(count) {
    this.sim.setFishCount(count);
    document.getElementById('input-custom-fish').value = this.sim.fishCount;
    document.querySelectorAll('.stress-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.count) === this.sim.fishCount);
    });
  }

  setRenderMode(mode) {
    this.sim.setMode(mode);
    const isExt = mode === 'extreme';
    document.getElementById('btn-mode-realistic').classList.toggle('active', !isExt);
    document.getElementById('btn-mode-extreme').classList.toggle('active', isExt);
    const badge = document.getElementById('hud-mode-badge');
    badge.textContent = isExt ? 'EXTREME GPU' : 'REALISTIC';
    badge.classList.toggle('extreme', isExt);

    document.getElementById('mode-desc').textContent = isExt
      ? 'Streamlined GPU-instanced silhouettes with fast single-cell neighbor pass, built for 5,000–50,000 fish.'
      : 'High-detail multi-fin geometry, dynamic LOD, obstacle avoidance & full 3D Boids flocking.';

    if (isExt && this.sim.fishCount < 5000) {
      this.applyFishCount(5000);
    }
  }

  renderBenchmarkTable(results) {
    const tbody = document.getElementById('bm-results-body');
    if (!results || results.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">Running benchmark...</td></tr>';
      return;
    }
    tbody.innerHTML = results
      .map((r) => {
        const cls = r.avgFps >= 60 ? 'fps-good' : r.avgFps >= 30 ? 'fps-warn' : 'fps-bad';
        return `
          <tr>
            <td>${r.level}</td>
            <td>${r.fishCount.toLocaleString()}</td>
            <td class="${cls}">${r.avgFps.toFixed(1)}</td>
            <td>${r.minFps}</td>
            <td>${r.avgFrameMs.toFixed(1)}ms</td>
          </tr>
        `;
      })
      .join('');
  }

  goToPreset(idx) {
    const p = this.cameraPresets[idx];
    if (!p) return;
    this.exitSpectatorMode();
    this.followSelected = false;
    document.getElementById('btn-follow-fish').textContent = 'Follow Fish';

    this.camTransition = {
      startPos: this.camera.position.clone(),
      startTarget: this.controls.target.clone(),
      endPos: p.pos.clone(),
      endTarget: p.target.clone(),
      t: 0
    };
    document.querySelectorAll('.cam-preset-btn').forEach((b, i) => b.classList.toggle('active', i === idx));
  }

  enterSpectatorMode() {
    this.spectatorMode = true;
    this.followSelected = false;
    this.controls.enabled = false;
    const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.spectatorYaw = euler.y;
    this.spectatorPitch = euler.x;
    document.getElementById('btn-spectator').classList.add('active');
    document.getElementById('spectator-hint').classList.remove('hidden');
  }

  exitSpectatorMode() {
    if (!this.spectatorMode) return;
    this.spectatorMode = false;
    this.controls.enabled = true;
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.controls.target.copy(this.camera.position).addScaledVector(forward, 15);
    document.getElementById('btn-spectator').classList.remove('active');
    document.getElementById('spectator-hint').classList.add('hidden');
  }

  setFullscreenMobile(active) {
    if (this.isFullscreenMobile === active) return;
    this.isFullscreenMobile = active;

    const btn = document.getElementById('btn-fullscreen');
    const panel = document.getElementById('control-panel');
    const hud = document.getElementById('perf-hud');
    const label = btn.querySelector('.fs-label');

    if (active) {
      this.panelWasCollapsedBeforeFs = panel.classList.contains('collapsed');
      this.hudWasCompactBeforeFs = hud.classList.contains('hud-compact');
      panel.classList.add('collapsed');
      hud.classList.add('hud-compact');
      document.body.classList.add('fullscreen-mobile');
      btn.classList.add('active');
      if (label) label.textContent = 'Exit Fullscreen';

      const docEl = document.documentElement;
      const reqFs = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
      if (reqFs && !document.fullscreenElement && !document.webkitFullscreenElement) {
        try {
          Promise.resolve(reqFs.call(docEl)).catch(() => {});
        } catch {
          // Ignore on browsers (e.g. iOS Safari) that disallow programmatic fullscreen
        }
      }
    } else {
      document.body.classList.remove('fullscreen-mobile');
      if (!this.panelWasCollapsedBeforeFs) {
        panel.classList.remove('collapsed');
      }
      if (!this.hudWasCompactBeforeFs) {
        hud.classList.remove('hud-compact');
      }
      btn.classList.remove('active');
      if (label) label.textContent = 'Fullscreen';

      const exitFs = document.exitFullscreen || document.webkitExitFullscreen;
      if (exitFs && (document.fullscreenElement || document.webkitFullscreenElement)) {
        try {
          Promise.resolve(exitFs.call(document)).catch(() => {});
        } catch {
          // Ignore
        }
      }
    }

    setTimeout(() => this.handleResize(), 50);
  }

  bindUI() {
    document.getElementById('btn-fullscreen').addEventListener('click', () => {
      this.setFullscreenMobile(!this.isFullscreenMobile);
    });

    const onNativeFullscreenChange = () => {
      const inNativeFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      if (!inNativeFs && this.isFullscreenMobile) {
        this.setFullscreenMobile(false);
      }
      this.handleResize();
    };
    document.addEventListener('fullscreenchange', onNativeFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onNativeFullscreenChange);

    document.getElementById('btn-toggle-panel').addEventListener('click', () => {
      document.getElementById('control-panel').classList.toggle('collapsed');
    });

    document.getElementById('btn-toggle-hud').addEventListener('click', () => {
      document.getElementById('perf-hud').classList.toggle('hud-compact');
    });

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
      });
    });

    document.getElementById('btn-mode-realistic').addEventListener('click', () => this.setRenderMode('realistic'));
    document.getElementById('btn-mode-extreme').addEventListener('click', () => this.setRenderMode('extreme'));

    document.querySelectorAll('.stress-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = Number(btn.dataset.count);
        if (c >= 10000 && this.sim.mode === 'realistic') {
          this.setRenderMode('extreme');
        }
        this.applyFishCount(c);
      });
    });

    document.getElementById('btn-dec-fish').addEventListener('click', () => this.applyFishCount(this.sim.fishCount - 100));
    document.getElementById('btn-inc-fish').addEventListener('click', () => this.applyFishCount(this.sim.fishCount + 100));
    document.getElementById('btn-apply-fish').addEventListener('click', () => {
      const val = Number(document.getElementById('input-custom-fish').value) || 100;
      this.applyFishCount(val);
    });

    const pauseBtn = document.getElementById('btn-pause');
    pauseBtn.addEventListener('click', () => {
      this.sim.paused = !this.sim.paused;
      pauseBtn.textContent = this.sim.paused ? 'Resume' : 'Pause';
    });
    document.getElementById('btn-reset-sim').addEventListener('click', () => {
      this.sim.initFishPopulation();
      this.minFps = 999;
      this.maxFps = 0;
    });
    document.getElementById('btn-randomize-colors').addEventListener('click', () => this.sim.randomizeColors());

    const speedSlider = document.getElementById('slider-swim-speed');
    speedSlider.addEventListener('input', () => {
      this.sim.swimSpeedMult = Number(speedSlider.value);
      document.getElementById('val-swim-speed').textContent = `${this.sim.swimSpeedMult.toFixed(1)}x`;
    });

    const spContainer = document.getElementById('species-toggles');
    SPECIES_CONFIG.forEach((sp) => {
      const row = document.createElement('label');
      row.className = 'toggle-item';
      const hex = `#${sp.primaryHex.toString(16).padStart(6, '0')}`;
      row.innerHTML = `
        <span class="species-name-wrap">
          <span class="species-swatch" style="background:${hex}"></span>
          <span>${sp.name}</span>
        </span>
        <input type="checkbox" checked />
      `;
      const chk = row.querySelector('input');
      chk.addEventListener('change', () => {
        const enabledCount = SPECIES_CONFIG.filter((s) => s.enabled).length;
        if (!chk.checked && enabledCount <= 1) {
          chk.checked = true;
          return;
        }
        sp.enabled = chk.checked;
        this.sim.refreshActiveSpecies();
      });
      spContainer.appendChild(row);
    });

    document.getElementById('chk-shadows').addEventListener('change', (e) => {
      this.renderer.shadowMap.enabled = e.target.checked;
      this.env.sunLight.castShadow = e.target.checked;
      this.sim.setShadows(e.target.checked);
    });
    document.getElementById('chk-particles').addEventListener('change', (e) => {
      this.env.particles.visible = e.target.checked;
    });
    document.getElementById('chk-bubbles').addEventListener('change', (e) => {
      this.env.bubbleMesh.visible = e.target.checked;
    });
    document.getElementById('chk-plants').addEventListener('change', (e) => {
      this.env.plantGroup.visible = e.target.checked;
    });
    document.getElementById('chk-glass').addEventListener('change', (e) => {
      this.env.glassGroup.visible = e.target.checked;
    });
    document.getElementById('chk-postfx').addEventListener('change', (e) => {
      this.postFxEnabled = e.target.checked;
    });
    document.getElementById('chk-lod').addEventListener('change', (e) => {
      this.sim.lodEnabled = e.target.checked;
    });
    document.getElementById('select-lighting').addEventListener('change', (e) => {
      this.env.setLightingQuality(e.target.value);
    });
    const resSlider = document.getElementById('slider-res');
    resSlider.addEventListener('input', () => {
      this.resScale = Number(resSlider.value);
      document.getElementById('val-res').textContent = `${this.resScale.toFixed(2)}x`;
      this.handleResize();
    });

    document.getElementById('chk-flocking').addEventListener('change', (e) => {
      this.sim.flockingEnabled = e.target.checked;
    });
    const bindSimSlider = (id, valId, suffix, setter) => {
      const el = document.getElementById(id);
      el.addEventListener('input', () => {
        const v = Number(el.value);
        document.getElementById(valId).textContent = `${v.toFixed(id === 'slider-bounds' ? 2 : 1)}${suffix}`;
        setter(v);
      });
    };
    bindSimSlider('slider-sep', 'val-sep', '', (v) => (this.sim.separationWeight = v));
    bindSimSlider('slider-align', 'val-align', '', (v) => (this.sim.alignmentWeight = v));
    bindSimSlider('slider-coh', 'val-coh', '', (v) => (this.sim.cohesionWeight = v));
    bindSimSlider('slider-avoid', 'val-avoid', '', (v) => (this.sim.obstacleWeight = v));
    bindSimSlider('slider-bounds', 'val-bounds', 'x', (v) => {
      this.sim.setBoundsScale(v);
      this.env.buildGlassWalls(this.sim.bounds);
    });

    document.querySelectorAll('.cam-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.goToPreset(Number(btn.dataset.preset)));
    });
    document.getElementById('btn-spectator').addEventListener('click', () => {
      if (this.spectatorMode) this.exitSpectatorMode();
      else this.enterSpectatorMode();
    });
    document.getElementById('btn-reset-cam').addEventListener('click', () => this.goToPreset(0));

    document.getElementById('btn-clear-fish').addEventListener('click', () => {
      this.selectedFishIdx = -1;
      this.followSelected = false;
      document.getElementById('fish-inspector').classList.add('hidden');
    });
    document.getElementById('btn-follow-fish').addEventListener('click', () => {
      if (this.selectedFishIdx < 0) return;
      this.followSelected = !this.followSelected;
      if (this.followSelected) this.exitSpectatorMode();
      document.getElementById('btn-follow-fish').textContent = this.followSelected ? 'Stop Following' : 'Follow Fish';
    });

    document.getElementById('btn-start-bm').addEventListener('click', () => {
      const warmup = Number(document.getElementById('input-bm-warmup').value) || 2;
      const sample = Number(document.getElementById('input-bm-duration').value) || 4;
      const minFps = Number(document.getElementById('input-bm-minfps').value) || 25;
      this.benchmark.start(warmup, sample, minFps);
    });
    document.getElementById('btn-stop-bm').addEventListener('click', () => this.benchmark.stop('Benchmark cancelled.'));
    document.getElementById('btn-export-csv').addEventListener('click', () => this.benchmark.exportCsv());
  }

  bindInputEvents() {
    window.addEventListener('resize', () => this.handleResize());

    document.addEventListener('visibilitychange', () => {
      this.tabHidden = document.hidden;
      if (!document.hidden) this.lastFrameTs = performance.now();
    });

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      this.keysDown.add(e.code);
      if (e.key >= '1' && e.key <= '5') this.goToPreset(Number(e.key) - 1);
      if (e.code === 'KeyR') this.goToPreset(0);
      if (e.code === 'Escape') this.exitSpectatorMode();
      if (e.code === 'Space' && !this.spectatorMode) {
        e.preventDefault();
        document.getElementById('btn-pause').click();
      }
    });
    window.addEventListener('keyup', (e) => this.keysDown.delete(e.code));

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos.set(e.clientX, e.clientY);
      if (this.spectatorMode) this.spectatorDrag = true;
    });
    window.addEventListener('pointerup', (e) => {
      this.spectatorDrag = false;
      const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (moved < 5 && e.target === this.canvas) {
        this.handleFishClick(e.clientX, e.clientY);
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (this.spectatorMode && this.spectatorDrag) {
        this.spectatorYaw -= e.movementX * 0.0032;
        this.spectatorPitch = THREE.MathUtils.clamp(this.spectatorPitch - e.movementY * 0.0032, -1.45, 1.45);
      }
    });
  }

  handleFishClick(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const idx = this.sim.pickFishByRay(this.raycaster.ray);
    if (idx >= 0) {
      this.selectedFishIdx = idx;
      document.getElementById('fish-inspector').classList.remove('hidden');
    }
  }

  handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio * this.resScale, 2.5));
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  updateCamera(dt) {
    if (this.camTransition) {
      this.camTransition.t += dt * 1.4;
      const k = Math.min(1, this.camTransition.t);
      const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      this.camera.position.lerpVectors(this.camTransition.startPos, this.camTransition.endPos, ease);
      this.controls.target.lerpVectors(this.camTransition.startTarget, this.camTransition.endTarget, ease);
      if (k >= 1) this.camTransition = null;
    }

    if (this.spectatorMode) {
      this.camera.quaternion.setFromEuler(new THREE.Euler(this.spectatorPitch, this.spectatorYaw, 0, 'YXZ'));
      const moveSpeed = 20 * dt;
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);

      if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) this.camera.position.addScaledVector(forward, moveSpeed);
      if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) this.camera.position.addScaledVector(forward, -moveSpeed);
      if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) this.camera.position.addScaledVector(right, moveSpeed);
      if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) this.camera.position.addScaledVector(right, -moveSpeed);
      if (this.keysDown.has('Space')) this.camera.position.y += moveSpeed;
      if (this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight')) this.camera.position.y -= moveSpeed;
    } else if (this.followSelected && this.selectedFishIdx >= 0 && this.selectedFishIdx < this.sim.fishCount) {
      const i = this.selectedFishIdx;
      const fx = this.sim.px[i];
      const fy = this.sim.py[i];
      const fz = this.sim.pz[i];
      const vx = this.sim.vx[i];
      const vz = this.sim.vz[i];
      const len = Math.hypot(vx, vz) || 1;
      const desiredCam = new THREE.Vector3(fx - (vx / len) * 5.2, fy + 1.8, fz - (vz / len) * 5.2);
      this.camera.position.lerp(desiredCam, Math.min(1, dt * 4.5));
      this.controls.target.lerp(new THREE.Vector3(fx, fy, fz), Math.min(1, dt * 6.5));
      this.controls.update();
    } else {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      if (pads[0]) {
        const gp = pads[0];
        if (Math.abs(gp.axes[0]) > 0.15) this.controls.target.x += gp.axes[0] * 18 * dt;
        if (Math.abs(gp.axes[1]) > 0.15) this.controls.target.z += gp.axes[1] * 18 * dt;
      }
      this.controls.update();
    }
  }

  updateHudAndInspector(dt, frameTimeMs) {
    this.fpsFrames++;
    this.fpsAccumTime += dt;

    if (this.fpsAccumTime >= 0.25) {
      this.currentFps = this.fpsFrames / this.fpsAccumTime;
      this.avgFps = this.avgFps * 0.75 + this.currentFps * 0.25;
      if (this.elapsed > 1.0) {
        if (this.currentFps < this.minFps) this.minFps = this.currentFps;
        if (this.currentFps > this.maxFps) this.maxFps = this.currentFps;
      }
      this.fpsFrames = 0;
      this.fpsAccumTime = 0;

      const fpsEl = document.getElementById('hud-fps');
      const roundedFps = Math.round(this.currentFps);
      fpsEl.textContent = roundedFps;
      fpsEl.className = 'fps-value ' + (roundedFps >= 60 ? 'fps-good' : roundedFps >= 30 ? 'fps-warn' : 'fps-bad');

      document.getElementById('hud-avg-fps').textContent = this.avgFps.toFixed(1);
      document.getElementById('hud-min-fps').textContent = this.minFps > 500 ? roundedFps : Math.round(this.minFps);
      document.getElementById('hud-max-fps').textContent = Math.max(roundedFps, Math.round(this.maxFps));
      document.getElementById('hud-frametime').textContent = `${frameTimeMs.toFixed(1)} ms`;
      document.getElementById('hud-simtime').textContent = `${this.sim.simTimeMs.toFixed(2)} ms`;
      document.getElementById('hud-total-fish').textContent = this.sim.fishCount.toLocaleString();
      document.getElementById('hud-visible-fish').textContent = this.sim.visibleFishCount.toLocaleString();

      const info = this.renderer.info;
      document.getElementById('hud-drawcalls').textContent = info.render.calls;
      document.getElementById('hud-triangles').textContent = info.render.triangles.toLocaleString();
      document.getElementById('hud-renderer-info').textContent =
        `WebGL2 • Geom: ${info.memory.geometries} • Tex: ${info.memory.textures} • Shaders: ${info.programs?.length ?? 0}`;

      this.fpsHistory.push(this.currentFps);
      if (this.fpsHistory.length > 60) this.fpsHistory.shift();
      this.drawFpsGraph();
    }

    if (this.selectedFishIdx >= 0 && this.selectedFishIdx < this.sim.fishCount) {
      const i = this.selectedFishIdx;
      const sp = SPECIES_CONFIG[this.sim.speciesId[i]];
      const spd = Math.hypot(this.sim.vx[i], this.sim.vy[i], this.sim.vz[i]);
      const depth = this.sim.bounds.y - this.sim.py[i];
      const lodLabels = ['High', 'Low', 'Extreme GPU'];
      document.getElementById('insp-species').textContent = `${sp.name} #${i + 1}`;
      document.getElementById('insp-speed').textContent = `${spd.toFixed(1)} m/s`;
      document.getElementById('insp-depth').textContent = `${depth.toFixed(1)} m`;
      document.getElementById('insp-neighbors').textContent = this.sim.neighborCounts[i];
      document.getElementById('insp-lod').textContent = lodLabels[this.sim.lastLodTier[i]] || 'High';
    }
  }

  drawFpsGraph() {
    const c = document.getElementById('fps-graph');
    const ctx = c.getContext('2d');
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    const y30 = h - (30 / 120) * h;
    const y60 = h - (60 / 120) * h;
    ctx.beginPath();
    ctx.moveTo(0, y30); ctx.lineTo(w, y30);
    ctx.moveTo(0, y60); ctx.lineTo(w, y60);
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < this.fpsHistory.length; i++) {
      const x = (i / (this.fpsHistory.length - 1)) * w;
      const y = h - Math.min(1, this.fpsHistory[i] / 120) * (h - 4) - 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const latest = this.fpsHistory[this.fpsHistory.length - 1];
    ctx.strokeStyle = latest >= 60 ? '#22e58a' : latest >= 30 ? '#f7c948' : '#ff4d5e';
    ctx.lineWidth = 1.75;
    ctx.stroke();
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    if (this.tabHidden) return;

    const now = performance.now();
    const rawDt = (now - this.lastFrameTs) * 0.001;
    this.lastFrameTs = now;
    const dt = Math.min(rawDt, 0.05);
    const frameTimeMs = rawDt * 1000;

    if (!this.sim.paused) {
      this.elapsed += dt;
      this.sharedTime.value = this.elapsed;
    }

    this.updateCamera(dt);
    this.env.update(dt, this.elapsed, this.sim.bounds);
    this.sim.update(dt, this.elapsed, this.camera);

    if (this.postFxEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.updateHudAndInspector(dt, frameTimeMs);
    this.benchmark.update(dt, this.currentFps, frameTimeMs);
  }

  dispose() {
    this.sim?.dispose();
    this.env?.dispose();
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const app = new AquariumApp();
  window.addEventListener('beforeunload', () => app.dispose());
});
