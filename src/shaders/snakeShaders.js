import * as THREE from 'three';

/**
 * Custom GLSL Shaders for the Snakes: Biomechanics & Sensory Biology module.
 *
 * 1. createIridescentScaleMaterial()  — Procedural hexagonal scale pattern with
 *    Fresnel rim-light iridescence + subtle wet sheen (Stage 1, 9, general body).
 * 2. createInfraredThermalMaterial()  — Animated heat-wave rings + false-color
 *    thermal gradient (deep blue -> purple -> orange -> bright yellow) for Stage 5.
 * 3. createEcdysisPeelMaterial()      — UV-driven animated peel/dissolve separating
 *    a translucent milky old-skin layer from vibrant new scales for Stage 9.
 *
 * All shaders follow the project's vanilla three.js ShaderMaterial convention
 * (varying + gl_FragColor) so they compile identically to ChlorophyllShader.js.
 */

// ---------------------------------------------------------------------------
// Shared thin-film iridescence cosine palette (Inigo Quilez style)
// ---------------------------------------------------------------------------
const IRIDESCENCE_GLSL = `
  vec3 iridescentRamp(float t) {
    // Smooth spectral sweep: cyan -> green -> gold -> magenta -> violet
    return 0.55 + 0.45 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
  }
`;

// ---------------------------------------------------------------------------
// 1. IRIDESCENT SCALE SHADER
// ---------------------------------------------------------------------------
/**
 * Procedural hexagonal reptilian scales + Fresnel rim iridescence + wet sheen.
 * @param {object} params { baseColor, accentColor, iridescence, wetSheen, scaleDensity }
 */
export function createIridescentScaleMaterial(params = {}) {
  const uniforms = {
    uTime: { value: 0.0 },
    uBaseColor: { value: new THREE.Color(params.baseColor || '#4d7c0f') },
    uAccentColor: { value: new THREE.Color(params.accentColor || '#a3e635') },
    uIridescence: { value: params.iridescence !== undefined ? params.iridescence : 0.6 },
    uWetSheen: { value: params.wetSheen !== undefined ? params.wetSheen : 0.5 },
    uScaleDensity: { value: params.scaleDensity || 22.0 },
    uLightDir: { value: new THREE.Vector3(0.4, 0.8, 0.5) }
  };

  const vertexShader = `
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    varying vec3 vWorldPosition;

    void main() {
      vUv = uv;
      vNormal = normalize(normalMatrix * normal);
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPos.xyz;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vViewPosition = -mvPosition.xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const fragmentShader = `
    uniform vec3 uBaseColor;
    uniform vec3 uAccentColor;
    uniform float uTime;
    uniform float uIridescence;
    uniform float uWetSheen;
    uniform float uScaleDensity;
    uniform vec3 uLightDir;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    varying vec3 vWorldPosition;

    ${IRIDESCENCE_GLSL}

    // Distance from point to a regular hexagon centred at origin (edge metric)
    float hexEdge(vec2 p) {
      p = abs(p);
      return max(p.x, dot(p, normalize(vec2(1.0, 1.7320508))));
    }

    // Tile UV space into a hexagonal scale grid; returns local cell coords
    vec2 hexCell(vec2 uv) {
      vec2 s = vec2(1.0, 1.7320508);
      vec2 h = s * 0.5;
      vec2 a = mod(uv, s) - h;
      vec2 b = mod(uv - h, s) - h;
      return (dot(a, a) < dot(b, b)) ? a : b;
    }

    void main() {
      vec3 normal = normalize(vNormal);
      vec3 viewDir = normalize(vViewPosition);

      // --- Hexagonal scale pattern ---
      vec2 gridUv = vUv * uScaleDensity;
      // subtle per-scale shimmer so scales read as wet & alive
      gridUv.x += sin(uTime * 0.4 + vWorldPosition.x * 0.5) * 0.03;
      vec2 cell = hexCell(gridUv);
      float d = hexEdge(cell);
      // Scale plate: bright centre, darker raised rim between plates
      float plate = smoothstep(0.62, 0.20, d);
      float rim = smoothstep(0.30, 0.55, d) - plate;

      // --- Diffuse + ambient from a fixed key light ---
      vec3 lightDir = normalize(uLightDir);
      float diff = max(dot(normal, lightDir), 0.0);
      float ambient = 0.35;
      float lightTerm = ambient + diff * 0.85;

      // Base scale colour, darkened at plate rims for depth
      vec3 col = mix(uBaseColor * 0.55, mix(uBaseColor, uAccentColor, plate), lightTerm);
      col = mix(col, uBaseColor * 0.4, rim * 0.5);

      // --- Fresnel rim-light iridescence (thin-film interference) ---
      float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.5);
      float iridPhase = fresnel * 1.5 + vWorldPosition.y * 0.15 + uTime * 0.25;
      vec3 irid = iridescentRamp(iridPhase);
      col = mix(col, irid, fresnel * uIridescence);

      // --- Wet sheen specular highlight ---
      vec3 halfDir = normalize(lightDir + viewDir);
      float spec = pow(max(dot(normal, halfDir), 0.0), 48.0);
      col += vec3(1.0) * spec * uWetSheen;

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: false,
    side: THREE.FrontSide
  });
}

// ---------------------------------------------------------------------------
// 2. INFRARED THERMAL VISION SHADER
// ---------------------------------------------------------------------------
/**
 * Animated concentric heat-wave rings over a false-color thermal gradient
 * (deep blue -> purple -> orange -> bright yellow). Used for Stage 5 heat pits
 * and the warm-blooded target silhouette.
 * @param {object} params { heat, ambientTemp, ringSpeed, emissive }
 */
export function createInfraredThermalMaterial(params = {}) {
  const uniforms = {
    uTime: { value: 0.0 },
    uHeat: { value: params.heat !== undefined ? params.heat : 1.0 },
    uAmbientTemp: { value: params.ambientTemp !== undefined ? params.ambientTemp : 0.18 },
    uRingSpeed: { value: params.ringSpeed || 2.4 },
    uEmissive: { value: params.emissive !== undefined ? params.emissive : 1.0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) }
  };

  const vertexShader = `
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorldPosition;

    void main() {
      vUv = uv;
      vNormal = normalize(normalMatrix * normal);
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPos.xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const fragmentShader = `
    uniform float uTime;
    uniform float uHeat;
    uniform float uAmbientTemp;
    uniform float uRingSpeed;
    uniform float uEmissive;
    uniform vec2 uCenter;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorldPosition;

    // False-color thermal ramp: deep blue -> purple -> orange -> bright yellow
    vec3 thermalRamp(float t) {
      t = clamp(t, 0.0, 1.0);
      vec3 c;
      if (t < 0.25) {
        c = mix(vec3(0.02, 0.02, 0.25), vec3(0.25, 0.05, 0.55), t / 0.25);        // deep blue -> purple
      } else if (t < 0.55) {
        c = mix(vec3(0.25, 0.05, 0.55), vec3(0.85, 0.30, 0.05), (t - 0.25) / 0.30); // purple -> orange
      } else {
        c = mix(vec3(0.85, 0.30, 0.05), vec3(1.0, 1.0, 0.35), (t - 0.55) / 0.45);   // orange -> bright yellow
      }
      return c;
    }

    void main() {
      // Radial heat field emanating from the organ centre
      vec2 toCenter = vUv - uCenter;
      float dist = length(toCenter);

      // Animated concentric heat-wave rings radiating outward
      float rings = sin(dist * 34.0 - uTime * uRingSpeed * 6.28318) * 0.5 + 0.5;
      rings = pow(rings, 2.0);

      // Base thermal scalar: ambient body temp + emitted heat, boosted near centre
      float heat = uAmbientTemp + uHeat * (0.55 + rings * 0.45);
      heat += uHeat * 0.35 * (1.0 - smoothstep(0.0, 0.8, dist)); // hot core
      heat = clamp(heat, 0.0, 1.0);

      vec3 col = thermalRamp(heat);

      // Emissive glow so the thermal image reads as a light source
      float glow = uEmissive * (0.35 + heat * 0.65);
      col += col * glow;

      // Slight edge darkening for a sensor-lens feel
      float edge = smoothstep(0.9, 0.55, length(vUv - 0.5) * 1.4);
      col *= 0.6 + 0.4 * edge;

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: false,
    side: THREE.DoubleSide
  });
}

// ---------------------------------------------------------------------------
// 3. ECDYSIS (SHEDDING) PEEL SHADER
// ---------------------------------------------------------------------------
/**
 * UV-driven animated peel/dissolve. A translucent milky old-skin layer peels
 * backward along the body (snout -> tail) revealing vibrant iridescent new
 * scales, with a glowing curling peel front.
 * @param {object} params { oldColor, newColor, peelSpeed }
 */
export function createEcdysisPeelMaterial(params = {}) {
  const uniforms = {
    uTime: { value: 0.0 },
    uPeel: { value: params.peel !== undefined ? params.peel : 0.0 },
    uOldColor: { value: new THREE.Color(params.oldColor || '#e2e8f0') },
    uNewColor: { value: new THREE.Color(params.newColor || '#22c55e') },
    uAccentColor: { value: new THREE.Color(params.accentColor || '#a3e635') },
    uPeelSpeed: { value: params.peelSpeed || 1.0 }
  };

  const vertexShader = `
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    varying vec3 vWorldPosition;

    void main() {
      vUv = uv;
      vNormal = normalize(normalMatrix * normal);
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPos.xyz;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vViewPosition = -mvPosition.xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const fragmentShader = `
    uniform float uTime;
    uniform float uPeel;
    uniform vec3 uOldColor;
    uniform vec3 uNewColor;
    uniform vec3 uAccentColor;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    varying vec3 vWorldPosition;

    ${IRIDESCENCE_GLSL}

    // Cheap value noise for an organic, irregular peel edge
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      vec3 normal = normalize(vNormal);
      vec3 viewDir = normalize(vViewPosition);

      // Peel front travels along the body length (U axis = snout -> tail)
      float wobble = noise(vUv * 8.0 + vec2(0.0, uTime * 0.6)) * 0.10
                   + sin(vUv.y * 22.0 + uTime * 2.0) * 0.02;
      float front = uPeel * 1.15 - 0.08 + wobble;

      // 1.0 = fully shed (new scales), 0.0 = still covered (old skin)
      float peeled = smoothstep(front - 0.06, front + 0.06, vUv.x);

      // --- New vibrant iridescent scales (revealed) ---
      vec3 newScales = mix(uNewColor, uAccentColor, 0.4);
      float iridPhase = vUv.x * 3.0 + vUv.y * 1.5 + uTime * 0.3;
      newScales = mix(newScales, iridescentRamp(iridPhase), 0.25);
      float diff = max(dot(normal, normalize(vec3(0.4, 0.8, 0.5))), 0.0);
      vec3 newCol = newScales * (0.4 + diff * 0.8);

      // --- Old translucent milky skin (still attached) ---
      float oldDiff = max(dot(normal, normalize(vec3(0.4, 0.8, 0.5))), 0.0);
      vec3 oldCol = uOldColor * (0.5 + oldDiff * 0.6);
      // milky skin gets a soft subsurface-ish sheen
      float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.0);
      oldCol += vec3(1.0) * fresnel * 0.15;

      // --- Composite: old skin fades out as the peel passes ---
      vec3 col = mix(oldCol, newCol, peeled);

      // --- Glowing curling peel front (the shedding lip) ---
      float edgeBand = 1.0 - smoothstep(0.0, 0.10, abs(vUv.x - front));
      vec3 edgeGlow = mix(uAccentColor, vec3(1.0), 0.4);
      col += edgeGlow * edgeBand * (0.6 + 0.4 * sin(uTime * 6.0)) * uPeelSpeed;

      // Old skin becomes translucent near the peel (alpha < 1 where shedding)
      float alpha = mix(0.92, 1.0, peeled);
      alpha = mix(alpha, 0.35, edgeBand * uPeel); // thin translucent lip

      gl_FragColor = vec4(col, alpha);
    }
  `;

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    side: THREE.DoubleSide
  });
}