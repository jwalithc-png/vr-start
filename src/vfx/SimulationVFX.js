import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * Reusable procedural VFX, PBR texture synthesis, custom GLSL shaders,
 * GPU particle systems, and GPU disposal helpers for Science Explorer 3D.
 * Built for Three.js r170 WebGL2 with ACES Filmic + UnrealBloom HDR pipelines.
 */

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function hash2D(x, y, seed = 1337) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x, y, period, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period;
  const y1 = (y0 + 1) % period;

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const n00 = hash2D(x0, y0, seed);
  const n10 = hash2D(x1, y0, seed);
  const n01 = hash2D(x0, y1, seed);
  const n11 = hash2D(x1, y1, seed);

  const nx0 = n00 + (n10 - n00) * u;
  const nx1 = n01 + (n11 - n01) * u;
  return nx0 + (nx1 - nx0) * v;
}

function fbmPeriodic2D(u, v, baseFreq = 6, octaves = 4, seed = 17) {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(u * freq, v * freq, freq, seed + i * 31);
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

/**
 * Generates seamless tileable CanvasTexture sets (albedo, roughnessMap, normalMap)
 * using Sobel height-to-normal conversion and proper sRGB / NoColorSpace tags.
 */
export function createProceduralPBRMaps({
  type = 'organic',
  baseColor = '#38bdf8',
  accentColor = '#a855f7',
  size = 256,
  repeat = [1, 1],
  bumpStrength = 2.4,
  seed = 42,
} = {}) {
  const cBase = new THREE.Color(baseColor);
  const cAccent = new THREE.Color(accentColor);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const colorCtx = colorCanvas.getContext('2d');
  const colorImg = colorCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d');
  const roughImg = roughCtx.createImageData(size, size);

  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const p = idx * 4;

      let n = fbmPeriodic2D(u, v, 6, 4, seed);
      let detail = fbmPeriodic2D(u, v, 14, 3, seed + 91);
      let ridge = 1.0 - Math.abs(fbmPeriodic2D(u, v, 8, 3, seed + 53) * 2.0 - 1.0);
      ridge = Math.pow(ridge, 2.2);

      let mixVal = n;
      let height = n * 0.65 + detail * 0.35;
      let rough = 0.55;

      if (type === 'cellular') {
        mixVal = clamp01(ridge * 0.72 + n * 0.28);
        height = ridge * 0.8 + detail * 0.2;
        rough = clamp01(0.28 + (1.0 - ridge) * 0.48);
      } else if (type === 'mineral') {
        const strata = 0.5 + 0.5 * Math.sin(v * Math.PI * 10.0 + n * 4.5);
        mixVal = clamp01(strata * 0.55 + ridge * 0.45);
        height = strata * 0.45 + detail * 0.55;
        rough = clamp01(0.62 + detail * 0.32);
      } else if (type === 'metallic') {
        const brush = fbmPeriodic2D(u * 3.0, v * 0.4, 8, 3, seed + 13);
        mixVal = clamp01(brush * 0.6 + detail * 0.4);
        height = brush * 0.35 + detail * 0.25;
        rough = clamp01(0.18 + brush * 0.28);
      } else if (type === 'circuit') {
        const gx = Math.abs(((u * 12) % 1) - 0.5);
        const gy = Math.abs(((v * 12) % 1) - 0.5);
        const trace = (gx < 0.07 || gy < 0.07) ? 1.0 : 0.0;
        mixVal = clamp01(trace * 0.85 + n * 0.15);
        height = trace * 0.7 + detail * 0.3;
        rough = trace > 0.5 ? 0.22 : 0.68;
      } else {
        // organic
        mixVal = clamp01(n * 0.6 + ridge * 0.4);
        height = n * 0.55 + ridge * 0.25 + detail * 0.2;
        rough = clamp01(0.32 + (1.0 - height) * 0.42);
      }

      heights[idx] = height;

      const r = cBase.r + (cAccent.r - cBase.r) * mixVal;
      const g = cBase.g + (cAccent.g - cBase.g) * mixVal;
      const b = cBase.b + (cAccent.b - cBase.b) * mixVal;

      colorImg.data[p] = Math.round(clamp01(r) * 255);
      colorImg.data[p + 1] = Math.round(clamp01(g) * 255);
      colorImg.data[p + 2] = Math.round(clamp01(b) * 255);
      colorImg.data[p + 3] = 255;

      const rv = Math.round(rough * 255);
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;
    }
  }

  colorCtx.putImageData(colorImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  // Sobel normal map synthesis
  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const normCtx = normCanvas.getContext('2d');
  const normImg = normCtx.createImageData(size, size);

  const sampleH = (sx, sy) => {
    const wx = ((sx % size) + size) % size;
    const wy = ((sy % size) + size) % size;
    return heights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = (tr + 2 * r + br - tl - 2 * l - bl) * bumpStrength;
      const dy = (bl + 2 * b + br - tl - 2 * t - tr) * bumpStrength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const p = (y * size + x) * 4;
      normImg.data[p] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normImg.data[p + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      normImg.data[p + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      normImg.data[p + 3] = 255;
    }
  }
  normCtx.putImageData(normImg, 0, 0);

  const configureTex = (canvas, isSRGB) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    tex.anisotropy = 4;
    tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: configureTex(colorCanvas, true),
    roughnessMap: configureTex(roughCanvas, false),
    normalMap: configureTex(normCanvas, false),
  };
}

/**
 * Custom GLSL Fresnel + organic wave shimmer shader material for biological
 * membranes, plasma fields, and translucent energy shells.
 */
export function createFresnelBioMaterial({
  color = 0x0f172a,
  rimColor = 0x38bdf8,
  rimPower = 2.6,
  rimIntensity = 1.85,
  pulseSpeed = 2.0,
  pulseAmount = 0.25,
  opacity = 0.86,
  side = THREE.FrontSide,
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color(color) },
      uRimColor: { value: new THREE.Color(rimColor) },
      uRimPower: { value: rimPower },
      uRimIntensity: { value: rimIntensity },
      uPulseSpeed: { value: pulseSpeed },
      uPulseAmount: { value: pulseAmount },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      void main() {
        vUv = uv;
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uRimColor;
      uniform float uRimPower;
      uniform float uRimIntensity;
      uniform float uPulseSpeed;
      uniform float uPulseAmount;
      uniform float uOpacity;

      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, uRimPower);

        float wave = 0.5 + 0.5 * sin(vLocalPos.x * 2.8 + vLocalPos.y * 2.1 - uTime * uPulseSpeed);
        float pulse = 1.0 + (wave - 0.5) * uPulseAmount;

        vec3 core = uBaseColor * (0.65 + 0.35 * ndotv);
        vec3 rim = uRimColor * fresnel * uRimIntensity * pulse;
        vec3 finalColor = core + rim;

        float alpha = clamp(mix(uOpacity * 0.45, 1.0, fresnel * 0.85 + 0.15) * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(finalColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: opacity < 0.999,
    depthWrite: opacity >= 0.95,
    side,
  });
}

/**
 * Traveling signal/energy pulse ShaderMaterial intended for TubeGeometry / ribbons.
 * Produces HDR (>1.0) traveling crests so UnrealBloomPass lights up active conduits.
 */
export function createEnergyConduitMaterial({
  baseColor = 0x1e293b,
  pulseColor = 0x38bdf8,
  pulseCount = 3.0,
  speed = 0.85,
  sharpness = 8.0,
  hdrBoost = 2.6,
  opacity = 0.92,
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color(baseColor) },
      uPulseColor: { value: new THREE.Color(pulseColor) },
      uPulseCount: { value: pulseCount },
      uSpeed: { value: speed },
      uSharpness: { value: sharpness },
      uHdrBoost: { value: hdrBoost },
      uOpacity: { value: opacity },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalDir = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uPulseColor;
      uniform float uPulseCount;
      uniform float uSpeed;
      uniform float uSharpness;
      uniform float uHdrBoost;
      uniform float uOpacity;
      uniform float uIntensity;

      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;

      void main() {
        float phase = fract(vUv.x * uPulseCount - uTime * uSpeed);
        float crest = pow(max(0.0, sin(phase * 3.14159265)), uSharpness);
        float fresnel = pow(1.0 - clamp(abs(dot(normalize(vNormalDir), normalize(vViewDir))), 0.0, 1.0), 1.8);

        vec3 col = uBaseColor * (0.45 + 0.55 * fresnel) + uPulseColor * (crest * uHdrBoost * uIntensity + fresnel * 0.35);
        gl_FragColor = vec4(col, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: opacity < 0.999,
    depthWrite: true,
  });
}

/**
 * Additive volumetric light-shaft ShaderMaterial for atmospheric backdrops & cones.
 */
export function createVolumetricShaftMaterial({
  color = 0x38bdf8,
  opacity = 0.22,
  speed = 0.6,
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uSpeed: { value: speed },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalDir = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uSpeed;

      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;

      void main() {
        float verticalFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float edgeFade = pow(clamp(abs(dot(normalize(vNormalDir), normalize(vViewDir))), 0.0, 1.0), 1.6);
        float shimmer = 0.78 + 0.22 * sin(vUv.x * 18.0 + uTime * uSpeed);
        float alpha = verticalFade * edgeFade * shimmer * uOpacity;
        gl_FragColor = vec4(uColor * 1.25, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Single-draw-call GPU ambient micro-motes system (drifts purely in vertex shader).
 */
export function createGPUAmbientMotes({
  count = 420,
  spread = [140, 48, 120],
  center = [0, 4, 0],
  size = 24,
  colorA = 0x38bdf8,
  colorB = 0xa855f7,
  opacity = 0.55,
} = {}) {
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);
  const colorMix = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = center[0] + (Math.random() - 0.5) * spread[0];
    positions[i * 3 + 1] = center[1] + (Math.random() - 0.5) * spread[1];
    positions[i * 3 + 2] = center[2] + (Math.random() - 0.5) * spread[2];
    scales[i] = 0.45 + Math.random() * 1.15;
    phases[i] = Math.random() * Math.PI * 2.0;
    colorMix[i] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aColorMix', new THREE.BufferAttribute(colorMix, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: size },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      attribute float aScale;
      attribute float aPhase;
      attribute float aColorMix;

      uniform float uTime;
      uniform float uSize;
      uniform float uPixelRatio;

      varying float vAlpha;
      varying float vColorMix;

      void main() {
        vec3 pos = position;
        pos.x += sin(uTime * 0.25 + aPhase) * 1.4;
        pos.y += cos(uTime * 0.32 + aPhase * 1.3) * 0.9;
        pos.z += sin(uTime * 0.21 + aPhase * 0.7) * 1.2;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(1.0, -mvPosition.z);
        gl_PointSize = clamp((uSize * aScale * uPixelRatio) / dist, 1.5, 22.0);
        gl_Position = projectionMatrix * mvPosition;

        vAlpha = 0.45 + 0.55 * sin(uTime * 0.9 + aPhase);
        vColorMix = aColorMix;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;

      varying float vAlpha;
      varying float vColorMix;

      void main() {
        vec2 cxy = 2.0 * gl_PointCoord - 1.0;
        float r2 = dot(cxy, cxy);
        if (r2 > 1.0) discard;

        float falloff = pow(1.0 - r2, 2.2);
        vec3 col = mix(uColorA, uColorB, vColorMix) * 1.35;
        gl_FragColor = vec4(col, falloff * vAlpha * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'SimulationVFX_AmbientMotes';
  points.frustumCulled = false;

  return {
    mesh: points,
    update(delta = 0.016, speed = 1.0) {
      material.uniforms.uTime.value += delta * speed;
    },
    setPalette(hexA, hexB) {
      if (hexA !== undefined) material.uniforms.uColorA.value.set(hexA);
      if (hexB !== undefined) material.uniforms.uColorB.value.set(hexB);
    },
    setPixelRatio(pr) {
      material.uniforms.uPixelRatio.value = Math.min(pr || 1, 2);
    },
    setVisibleCount(ratio = 1.0) {
      geometry.setDrawRange(0, Math.max(0, Math.floor(count * clamp01(ratio))));
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * Expanding holographic ring pulse triggered on AI/Stage arrival.
 */
export function createStageArrivalPulse({
  position = new THREE.Vector3(),
  color = 0x38bdf8,
  maxRadius = 11,
  duration = 1.35,
} = {}) {
  const group = new THREE.Group();
  group.position.copy(position);

  const ringGeo = new THREE.TorusGeometry(1.0, 0.045, 12, 64);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);

  const innerGeo = new THREE.RingGeometry(0.65, 1.0, 48);
  innerGeo.rotateX(-Math.PI / 2);
  const innerMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerDisc = new THREE.Mesh(innerGeo, innerMat);

  group.add(ring, innerDisc);

  let elapsed = 0;
  let finished = false;

  return {
    group,
    get isFinished() {
      return finished;
    },
    update(delta) {
      if (finished) return false;
      elapsed += delta;
      const t = clamp01(elapsed / duration);
      // Cubic ease-out expansion
      const ease = 1 - Math.pow(1 - t, 3);
      const scale = 0.6 + ease * maxRadius;
      ring.scale.set(scale, 1, scale);
      innerDisc.scale.set(scale * 0.95, 1, scale * 0.95);
      ringMat.opacity = (1 - t) * 0.85;
      innerMat.opacity = (1 - t) * (1 - t) * 0.32;

      if (t >= 1) {
        finished = true;
        return false;
      }
      return true;
    },
    dispose() {
      if (group.parent) group.parent.remove(group);
      ringGeo.dispose();
      ringMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
    },
  };
}

const TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'bumpMap',
  'displacementMap',
  'envMap',
];

/**
 * Safely disposes all geometries, materials, and texture maps inside an Object3D subtree.
 */
export function disposeObject3D(root) {
  if (!root) return;
  const disposedGeos = new Set();
  const disposedMats = new Set();
  const disposedTexs = new Set();

  root.traverse((obj) => {
    if (obj.geometry && !disposedGeos.has(obj.geometry)) {
      disposedGeos.add(obj.geometry);
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (!mat || disposedMats.has(mat)) return;
        disposedMats.add(mat);
        TEXTURE_SLOTS.forEach((slot) => {
          const tex = mat[slot];
          if (tex && typeof tex.dispose === 'function' && !disposedTexs.has(tex)) {
            disposedTexs.add(tex);
            tex.dispose();
          }
        });
        mat.dispose();
      });
    }
  });
}

// ═════════════════════════════════════════════════════════════════════════════
//  Anti-Toy Realism Geometry & PBR Preset Builders (Integrated from Realism Kit)
// ═════════════════════════════════════════════════════════════════════════════

const _pbrPresetTexCache = new Map();

export function makePBRMaterial(preset = 'brushed-metal', overrides = {}) {
  const colorMap = {
    'car-paint': '#b91c1c',
    'brushed-metal': '#9ca3af',
    'machined-steel': '#cbd5e1',
    'chrome': '#e2e8f0',
    'cast-iron': '#334155',
    'copper': '#c26a3c',
    'brass': '#c89d3c',
    'carbon-fiber': '#1e293b',
    'rubber-tire': '#18181b',
    'glass': '#dbeafe',
    'organic-skin': '#b88b68',
    'fur-coat': '#a67449',
    'reptile-scales': '#3f6212',
    'wood': '#7c4a27',
    'stone': '#64748b',
    'concrete': '#475569',
  };
  const color = overrides.color ?? colorMap[preset] ?? '#94a3b8';
  const repeat = overrides.repeat ?? 2;

  if (preset === 'glass') {
    return new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0,
      roughness: 0.05,
      transmission: 0.92,
      ior: 1.5,
      thickness: 0.4,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      ...overrides,
    });
  }

  const mapType =
    preset === 'organic-skin' || preset === 'fur-coat' || preset === 'wood'
      ? 'organic'
      : preset === 'reptile-scales'
        ? 'cellular'
        : preset === 'stone' || preset === 'concrete' || preset === 'rubber-tire' || preset === 'cast-iron'
          ? 'mineral'
          : preset === 'carbon-fiber'
            ? 'circuit'
            : 'metallic';

  const hexStyle = new THREE.Color(color).getStyle();
  const accentStyle = new THREE.Color(color).clone().offsetHSL(0.02, 0.05, preset === 'chrome' ? 0.14 : -0.14).getStyle();
  const cacheKey = `${preset}|${hexStyle}|${repeat}`;
  let maps = _pbrPresetTexCache.get(cacheKey);
  if (!maps) {
    maps = createProceduralPBRMaps({
      type: mapType,
      baseColor: hexStyle,
      accentColor: accentStyle,
      size: 256,
      repeat: [repeat, repeat],
    });
    _pbrPresetTexCache.set(cacheKey, maps);
  }

  const defaults = {
    'car-paint': { metalness: 0.68, roughness: 0.26, clearcoat: 1.0, clearcoatRoughness: 0.06, normalScale: new THREE.Vector2(0.4, 0.4) },
    'chrome': { metalness: 1.0, roughness: 0.14, clearcoat: 0.5, clearcoatRoughness: 0.05, normalScale: new THREE.Vector2(0.25, 0.25) },
    'brushed-metal': { metalness: 0.92, roughness: 0.34, normalScale: new THREE.Vector2(0.65, 0.65) },
    'machined-steel': { metalness: 0.95, roughness: 0.24, normalScale: new THREE.Vector2(0.55, 0.55) },
    'cast-iron': { metalness: 0.78, roughness: 0.64, normalScale: new THREE.Vector2(0.95, 0.95) },
    'copper': { metalness: 0.94, roughness: 0.28, normalScale: new THREE.Vector2(0.55, 0.55) },
    'brass': { metalness: 0.92, roughness: 0.26, normalScale: new THREE.Vector2(0.55, 0.55) },
    'carbon-fiber': { metalness: 0.3, roughness: 0.38, clearcoat: 0.75, clearcoatRoughness: 0.12, normalScale: new THREE.Vector2(0.7, 0.7) },
    'rubber-tire': { metalness: 0.04, roughness: 0.9, normalScale: new THREE.Vector2(0.9, 0.9) },
    'organic-skin': { metalness: 0.0, roughness: 0.65, sheen: 0.38, sheenRoughness: 0.65, clearcoat: 0.15, clearcoatRoughness: 0.45 },
    'fur-coat': { metalness: 0.0, roughness: 0.88, sheen: 0.92, sheenRoughness: 0.58, sheenColor: new THREE.Color('#f5e6d3') },
    'reptile-scales': { metalness: 0.06, roughness: 0.48, clearcoat: 0.45, clearcoatRoughness: 0.25, iridescence: 0.28 },
    'wood': { metalness: 0.0, roughness: 0.74 },
    'stone': { metalness: 0.0, roughness: 0.9 },
    'concrete': { metalness: 0.0, roughness: 0.92 },
  }[preset] ?? { metalness: 0.2, roughness: 0.55 };

  const mat = new THREE.MeshPhysicalMaterial({
    map: maps.map,
    roughnessMap: maps.roughnessMap,
    normalMap: maps.normalMap,
    envMapIntensity: 1.15,
    ...defaults,
    ...overrides,
  });
  if (!overrides.tint) mat.color.setHex(0xffffff);
  return mat;
}

function _safeMaterial(material, fallbackColor = 0x38bdf8) {
  if (material && material.isMaterial) return material;
  return new THREE.MeshStandardMaterial({ color: fallbackColor, roughness: 0.4, metalness: 0.2 });
}

function _normalizePoints3D(input, fallback) {
  if (Array.isArray(input) && input.length >= 2) {
    return input.map((p) => {
      if (p && p.isVector3) return p.clone();
      if (Array.isArray(p)) return new THREE.Vector3(Number(p[0]) || 0, Number(p[1]) || 0, Number(p[2]) || 0);
      if (p && typeof p === 'object') return new THREE.Vector3(Number(p.x) || 0, Number(p.y) || 0, Number(p.z) || 0);
      return new THREE.Vector3();
    });
  }
  if (input && typeof input.getPoints === 'function') {
    const pts = input.getPoints(10);
    if (Array.isArray(pts) && pts.length >= 2) return pts;
  }
  if (input && input.v1 && input.v2) {
    return [input.v1.clone(), input.v2.clone()];
  }
  return fallback.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
}

export function createOrganicLoft(controlPoints, radiusProfile, material, options = {}) {
  const mat = _safeMaterial(material, typeof controlPoints === 'number' ? controlPoints : 0x38bdf8);
  const vecs = _normalizePoints3D(controlPoints, [[0, -1.4, 0], [0.25, 0, 0.1], [0, 1.4, 0]]);
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal');
  const tubularSegs = options.tubularSegments ?? 40;
  const radialSegs = options.radialSegments ?? 20;
  const noiseAmp = options.noiseAmp ?? 0.04;
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions = [];
  const uvs = [];
  const indices = [];

  const getRadii = (t) => {
    if (typeof radiusProfile === 'function') {
      const r = radiusProfile(t);
      return Array.isArray(r) ? r : [r, r];
    }
    if (Array.isArray(radiusProfile) && radiusProfile.length > 0) {
      const pos = t * (radiusProfile.length - 1);
      const i0 = Math.floor(pos);
      const i1 = Math.min(radiusProfile.length - 1, i0 + 1);
      const frac = pos - i0;
      const r = radiusProfile[i0] + (radiusProfile[i1] - radiusProfile[i0]) * frac;
      return [r, r];
    }
    return [0.4, 0.4];
  };

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const endCap = Math.sin(Math.min(1, t * 14) * Math.PI * 0.5) * Math.sin(Math.min(1, (1 - t) * 14) * Math.PI * 0.5);
    const [rxBase, ryBase] = getRadii(t);
    const rx = rxBase * endCap;
    const ry = ryBase * endCap;

    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const organic = 1 + (fbmPeriodic2D(t * 2, j / radialSegs, 5, 3, 31) - 0.5) * 2 * noiseAmp;
      const dx = Math.cos(theta) * rx * organic;
      const dy = Math.sin(theta) * ry * organic;
      positions.push(center.x + N.x * dx + B.x * dy, center.y + N.y * dx + B.y * dy, center.z + N.z * dx + B.z * dy);
      uvs.push(j / radialSegs, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return new THREE.Mesh(geom, mat);
}

export function createRealisticEye(radius = 0.08, irisHex = '#b45309') {
  const group = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e7e5e4';
  ctx.fillRect(0, 0, 256, 256);

  ctx.save();
  ctx.translate(128, 128);
  const grad = ctx.createRadialGradient(0, 0, 18, 0, 0, 74);
  grad.addColorStop(0, '#111827');
  grad.addColorStop(0.28, irisHex);
  grad.addColorStop(0.85, '#1f2937');
  grad.addColorStop(1, '#e7e5e4');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 20, Math.sin(ang) * 20);
    ctx.lineTo(Math.cos(ang) * 66, Math.sin(ang) * 66);
    ctx.stroke();
  }
  ctx.fillStyle = '#050505';
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const inner = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 24),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 })
  );
  inner.rotation.y = -Math.PI / 2;
  group.add(inner);

  const cornea = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.03, 24, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.03,
      transmission: 0.94,
      ior: 1.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
    })
  );
  group.add(cornea);
  return group;
}

export function createRoundedPart(w, h, d, radius, material) {
  const mat = _safeMaterial(material, 0x64748b);
  const geom = new RoundedBoxGeometry(w, h, d, 4, Math.min(radius, Math.min(w, h, d) * 0.4));
  return new THREE.Mesh(geom, mat);
}

export function createBeveledExtrude(shape, depth, bevelSize, material) {
  const mat = _safeMaterial(material, 0x94a3b8);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geom.center();
  return new THREE.Mesh(geom, mat);
}

export function createGearMesh({ teeth = 18, outerRadius = 1.0, innerRadius = 0.28, thickness = 0.22, material }) {
  const rootR = outerRadius * 0.86;
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.32;
    const a3 = a0 + step * 0.62;
    const a4 = a0 + step * 0.72;
    if (i === 0) shape.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    else shape.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    shape.lineTo(Math.cos(a3) * outerRadius, Math.sin(a3) * outerRadius);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  return createBeveledExtrude(shape, thickness, Math.min(0.025, thickness * 0.14), material);
}

export function createLathePart(profilePoints, material, segments = 48) {
  const mat = _safeMaterial(material, 0x94a3b8);
  const pts = Array.isArray(profilePoints) && profilePoints.length >= 2
    ? profilePoints.map((p) => (p && p.isVector2 ? p : new THREE.Vector2(Number(p?.[0] ?? p?.x) || 0.3, Number(p?.[1] ?? p?.y) || 0)))
    : [new THREE.Vector2(0.3, -1), new THREE.Vector2(0.8, 0), new THREE.Vector2(0.3, 1)];
  return new THREE.Mesh(new THREE.LatheGeometry(pts, segments), mat);
}

export function createBoltRing({ count = 8, ringRadius = 0.8, boltRadius = 0.045, boltHeight = 0.05, material }) {
  const geom = new THREE.CylinderGeometry(boltRadius, boltRadius, boltHeight, 6);
  const inst = new THREE.InstancedMesh(geom, material, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * ringRadius, 0, Math.sin(a) * ringRadius);
    dummy.rotation.set(0, a, 0);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

export function createHoseOrPipe(points, radius = 0.06, material, collarMaterial = null) {
  const group = new THREE.Group();
  const mat = _safeMaterial(material, 0x64748b);
  const vecs = _normalizePoints3D(points, [[-1, 0, 0], [0, 0.4, 0], [1, 0, 0]]);
  const curve = new THREE.CatmullRomCurve3(vecs);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, Number(radius) || 0.08, 16, false), mat);
  group.add(tube);

  if (collarMaterial && collarMaterial.isMaterial) {
    const r = Number(radius) || 0.08;
    const collarGeom = new THREE.CylinderGeometry(r * 1.32, r * 1.32, r * 1.1, 18);
    [0, 1].forEach((t) => {
      const pos = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const c = new THREE.Mesh(collarGeom, collarMaterial);
      c.position.copy(pos);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan.normalize());
      group.add(c);
    });
  }
  return group;
}
