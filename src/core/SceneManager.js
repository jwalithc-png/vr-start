import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createGPUAmbientMotes } from '../vfx/SimulationVFX.js';

const CinematicVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignetteAmount: { value: 0.16 },
    uSoftness: { value: 0.65 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignetteAmount;
    uniform float uSoftness;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec2 centered = vUv - 0.5;
      float dist = length(centered) * 1.41421356;
      float vig = 1.0 - smoothstep(1.0 - uSoftness, 1.05, dist) * uVignetteAmount;
      gl_FragColor = vec4(tex.rgb * vig, tex.a);
    }
  `,
};

/**
 * Three.js Scene, Camera, WebGLRenderer, HDR Post-Processing & Render Loop Manager
 * Supports:
 * 1. Standard Mono Desktop Rendering (with PMREM IBL + MSAA HDR UnrealBloom + ACES OutputPass)
 * 2. Native WebXR Hardware Immersive-VR
 * 3. Mobile Cardboard / VR Box Dual-Screen Stereoscopic Split-Screen (SBS) with Gyro Head-Tracking
 */
export class SceneManager {
  constructor(canvas) {
    this.canvas = canvas;

    // 1. Scene - Living Human Body Interior Atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x160309); // Deep warm biological crimson
    this.scene.fog = new THREE.FogExp2(0x160309, 0.007);

    // 2. Main Camera & Stereo Cameras
    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      600
    );
    this.camera.position.set(-120, 8, 24);

    this.cameraRig = new THREE.Group();
    this.cameraRig.add(this.camera);
    this.scene.add(this.cameraRig);

    // Stereo SBS cameras for Cardboard / VR Box
    this.cameraLeft = new THREE.PerspectiveCamera(60, (window.innerWidth * 0.5) / window.innerHeight, 0.1, 600);
    this.cameraRight = new THREE.PerspectiveCamera(60, (window.innerWidth * 0.5) / window.innerHeight, 0.1, 600);
    this.cameraRig.add(this.cameraLeft);
    this.cameraRig.add(this.cameraRight);

    this.isDualScreenVR = false;
    this.ipd = 0.064; // 64mm interpupillary distance
    this.headingOffset = 0; // World heading alignment offset so VR always faces directly at target

    // 3. WebGLRenderer (Physical Lights + ACES Filmic + Adaptive HiDPI)
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
    this.vfxQuality = 'ultra';
    this.bloomEnabled = true;
    const initialDpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(initialDpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // 3b. Studio PMREM IBL Reflections (enriches metallic/organic roughness realism)
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.42;
      roomEnv.dispose();
      pmrem.dispose();
    } catch (e) {
      console.warn('[SceneManager] PMREM environment setup skipped:', e.message);
    }

    // 3c. Ambient GPU Micro-Motes Layer
    this.ambientMotes = createGPUAmbientMotes({
      count: 420,
      spread: [160, 56, 130],
      center: [0, 4, 0],
      size: 22,
      colorA: 0x38bdf8,
      colorB: 0xa855f7,
      opacity: 0.48,
    });
    this.scene.add(this.ambientMotes.mesh);

    // 3d. HDR EffectComposer (MSAA HalfFloat -> RenderPass -> UnrealBloom -> Vignette -> OutputPass)
    this.composer = null;
    this.bloomPass = null;
    this.vignettePass = null;
    this.initPostProcessing();

    // 4. Device Orientation Gyro Sensor for Cardboard VR
    this.deviceOrientation = { alpha: 0, beta: 0, gamma: 0 };
    this.hasOrientation = false;
    this.initOrientationSensor();

    window.addEventListener('resize', () => this.onWindowResize());
  }

  initPostProcessing() {
    try {
      const width = Math.max(1, window.innerWidth);
      const height = Math.max(1, window.innerHeight);
      const maxSamples = this.renderer.capabilities?.maxSamples || 0;
      const samples = Math.min(4, maxSamples);

      const renderTarget = new THREE.WebGLRenderTarget(width, height, {
        type: THREE.HalfFloatType,
        samples,
      });

      this.composer = new EffectComposer(this.renderer, renderTarget);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(width, height);

      this.renderPass = new RenderPass(this.scene, this.camera);
      this.composer.addPass(this.renderPass);

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.38, // subtle selective HDR glow strength
        0.42, // radius
        0.82  // high luminance threshold so only bright/HDR elements bloom
      );
      this.composer.addPass(this.bloomPass);

      this.vignettePass = new ShaderPass(CinematicVignetteShader);
      this.composer.addPass(this.vignettePass);

      this.outputPass = new OutputPass();
      this.composer.addPass(this.outputPass);
    } catch (e) {
      console.warn('[SceneManager] EffectComposer fallback to direct render:', e.message);
      this.composer = null;
    }
  }

  setVFXQuality(preset = 'ultra') {
    this.vfxQuality = preset;
    const rawDpr = window.devicePixelRatio || 1;
    let targetDpr = Math.min(rawDpr, 2);
    let moteRatio = 1.0;

    if (preset === 'high') {
      targetDpr = Math.min(rawDpr, 1.5);
      moteRatio = 0.65;
    } else if (preset === 'perf') {
      targetDpr = 1.0;
      moteRatio = 0.25;
    }

    this.renderer.setPixelRatio(targetDpr);
    if (this.ambientMotes) {
      this.ambientMotes.setPixelRatio(targetDpr);
      this.ambientMotes.setVisibleCount(moteRatio);
    }
    this.onWindowResize();
  }

  setBloomEnabled(enabled) {
    this.bloomEnabled = !!enabled;
    if (this.bloomPass) {
      this.bloomPass.enabled = this.bloomEnabled;
    }
  }

  /**
   * Switch scene background, fog, IBL intensity & bloom profile for module switching
   */
  setEnvironment(config) {
    if (config.sceneBackground !== undefined) {
      this.scene.background = new THREE.Color(config.sceneBackground);
    }
    if (config.sceneFogColor !== undefined) {
      this.scene.fog = new THREE.FogExp2(config.sceneFogColor, config.sceneFogDensity || 0.007);
    }

    // Module-tuned IBL & bloom atmosphere
    const id = config.id;
    if (this.scene) {
      this.scene.environmentIntensity = id === 'solar' ? 0.34 : (id === 'heart' ? 0.56 : 0.45);
    }
    if (this.bloomPass) {
      if (id === 'solar') {
        this.bloomPass.strength = 0.48;
        this.bloomPass.threshold = 0.78;
      } else if (id === 'photosynthesis' || id === 'snake') {
        this.bloomPass.strength = 0.34;
        this.bloomPass.threshold = 0.85;
      } else {
        this.bloomPass.strength = config.bloomStrength ?? 0.38;
        this.bloomPass.threshold = config.bloomThreshold ?? 0.82;
      }
    }
    if (this.ambientMotes) {
      const accentHex = config.accent || '#38bdf8';
      const gradEnd = config.gradient?.[1] || '#a855f7';
      this.ambientMotes.setPalette(accentHex, gradEnd);
    }
  }

  initOrientationSensor() {
    window.addEventListener('deviceorientation', (e) => {
      if (e.alpha !== null && e.beta !== null) {
        this.deviceOrientation.alpha = e.alpha;
        this.deviceOrientation.beta = e.beta;
        this.deviceOrientation.gamma = e.gamma;
        this.hasOrientation = true;
      }
    });
  }

  requestOrientationPermission() {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(resp => {
        if (resp === 'granted') {
          console.log('[VR] Device orientation access granted');
        }
      }).catch(console.warn);
    }
  }

  getDeviceYaw() {
    if (!this.hasOrientation) return 0;
    const alphaRad = THREE.MathUtils.degToRad(this.deviceOrientation.alpha || 0);
    const betaRad = THREE.MathUtils.degToRad(this.deviceOrientation.beta || 0);
    const gammaRad = THREE.MathUtils.degToRad(this.deviceOrientation.gamma || 0);
    const screenOrient = (window.screen && window.screen.orientation) ? (window.screen.orientation.angle || 0) : (window.orientation || 0);
    const screenOrientRad = THREE.MathUtils.degToRad(screenOrient);

    const q = new THREE.Quaternion();
    const zee = new THREE.Vector3(0, 0, 1);
    const euler = new THREE.Euler();
    const q0 = new THREE.Quaternion();
    const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));

    euler.set(betaRad, alphaRad, -gammaRad, 'YXZ');
    q.setFromEuler(euler);
    q.multiply(q1);
    q.multiply(q0.setFromAxisAngle(zee, -screenOrientRad));

    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    return Math.atan2(-fwd.x, -fwd.z);
  }

  recenterVR(targetLookAt) {
    if (!targetLookAt) return;
    const dir = new THREE.Vector3().subVectors(targetLookAt, this.cameraRig.position);
    dir.y = 0;
    if (dir.lengthSq() > 0.001) {
      dir.normalize();
      const targetYaw = Math.atan2(-dir.x, -dir.z);
      const currentYaw = this.getDeviceYaw();
      this.headingOffset = targetYaw - currentYaw;
      console.log('🎯 VR Recentered towards target');
    }
  }

  flipVR180() {
    this.headingOffset = (this.headingOffset + Math.PI) % (Math.PI * 2);
    console.log('🔄 VR 180° Flipped');
  }

  setDualScreenVR(enabled, targetLookAt = null) {
    const next = Boolean(enabled);
    if (this.isDualScreenVR === next) return this.isDualScreenVR;
    this.isDualScreenVR = next;
    if (this.isDualScreenVR) {
      this.requestOrientationPermission();
      setTimeout(() => {
        if (targetLookAt) this.recenterVR(targetLookAt);
      }, 150);
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    this.onWindowResize();
    return this.isDualScreenVR;
  }

  toggleDualScreenVR(targetLookAt) {
    return this.setDualScreenVR(!this.isDualScreenVR, targetLookAt);
  }

  onWindowResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.cameraLeft.aspect = (width * 0.5) / height;
    this.cameraLeft.updateProjectionMatrix();

    this.cameraRight.aspect = (width * 0.5) / height;
    this.cameraRight.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(width, height);
    }
  }

  setAnimationLoop(callback) {
    this.renderer.setAnimationLoop(callback);
  }

  render(delta = 0.016) {
    if (this.ambientMotes) {
      this.ambientMotes.update(delta, 1.0);
    }

    if (this.renderer.xr.isPresenting) {
      // Native WebXR takes care of stereo rendering (bypass desktop composer)
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.isDualScreenVR) {
      // Cardboard Dual-Screen SBS stereoscopic render
      const width = window.innerWidth;
      const height = window.innerHeight;
      const halfWidth = Math.floor(width * 0.5);

      // Keep camera rig pure translation so parent transform never inverts gyro head tracking
      this.cameraRig.quaternion.identity();

      // Apply standard W3C DeviceOrientation with Screen Orientation angle compensation & heading alignment
      if (this.hasOrientation) {
        const alphaRad = THREE.MathUtils.degToRad(this.deviceOrientation.alpha || 0);
        const betaRad = THREE.MathUtils.degToRad(this.deviceOrientation.beta || 0);
        const gammaRad = THREE.MathUtils.degToRad(this.deviceOrientation.gamma || 0);
        const screenOrient = (window.screen && window.screen.orientation) ? (window.screen.orientation.angle || 0) : (window.orientation || 0);
        const screenOrientRad = THREE.MathUtils.degToRad(screenOrient);

        this.setObjectQuaternion(this.camera.quaternion, alphaRad, betaRad, gammaRad, screenOrientRad);
      }

      // Update stereo eye positions & orientations relative to cameraRig
      const eyeOffset = this.ipd * 0.5;
      const leftVec = new THREE.Vector3(-eyeOffset, 0, 0).applyQuaternion(this.camera.quaternion);
      const rightVec = new THREE.Vector3(eyeOffset, 0, 0).applyQuaternion(this.camera.quaternion);

      this.cameraLeft.position.copy(leftVec);
      this.cameraLeft.quaternion.copy(this.camera.quaternion);

      this.cameraRight.position.copy(rightVec);
      this.cameraRight.quaternion.copy(this.camera.quaternion);

      this.renderer.setScissorTest(true);

      // Left Eye Viewport
      this.renderer.setScissor(0, 0, halfWidth, height);
      this.renderer.setViewport(0, 0, halfWidth, height);
      this.renderer.render(this.scene, this.cameraLeft);

      // Right Eye Viewport
      this.renderer.setScissor(halfWidth, 0, halfWidth, height);
      this.renderer.setViewport(halfWidth, 0, halfWidth, height);
      this.renderer.render(this.scene, this.cameraRight);

      this.renderer.setScissorTest(false);
    } else {
      // Standard Mono Screen Render (HDR Post-Processing Composer when active)
      if (this.composer && this.vfxQuality !== 'perf') {
        this.composer.render(delta);
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }
  }

  setObjectQuaternion(quaternion, alpha, beta, gamma, orient) {
    const zee = new THREE.Vector3(0, 0, 1);
    const euler = new THREE.Euler();
    const q0 = new THREE.Quaternion();
    const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // - PI/2 around x-axis

    euler.set(beta, alpha, -gamma, 'YXZ'); // Standard device coordinate frame
    quaternion.setFromEuler(euler);
    quaternion.multiply(q1); // Camera looks out back of device, not top
    quaternion.multiply(q0.setFromAxisAngle(zee, -orient)); // Adjust for device screen rotation (0, 90, 180, 270)

    // Apply calibrated heading offset so looking forward in real world always faces directly at the planet:
    if (this.headingOffset !== 0) {
      const qHeading = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.headingOffset);
      quaternion.premultiply(qHeading);
    }
  }
}
