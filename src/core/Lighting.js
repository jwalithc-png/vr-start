import * as THREE from 'three';

/**
 * Lighting Rig for Multi-Module Scientific Simulation
 * Supports per-module lighting presets:
 * - Solar: Deep space directional sunlight
 * - Photosynthesis: Warm golden sunlight & green ambient
 * - Reproduction: Warm biological bioluminescent glow
 */
export class Lighting {
  constructor(scene) {
    this.scene = scene;

    this.mainLight = null;
    this.ambientLight = null;
    this.stageLights = [];

    this.init();
  }

  init() {
    // 1. Key Directional Light
    this.mainLight = new THREE.DirectionalLight(0xfff1f2, 1.9);
    this.mainLight.position.set(40, 60, 50);
    this.scene.add(this.mainLight);

    // 2. Ambient Fill Light
    this.ambientLight = new THREE.AmbientLight(0xffe4e6, 0.75);
    this.scene.add(this.ambientLight);

    // 3. Three-point Sky/Ground Hemisphere & Cool Back Rim Light
    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.45);
    this.scene.add(this.hemiLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    this.rimLight.position.set(-45, 32, -55);
    this.scene.add(this.rimLight);

    // 4. Dedicated active-stage focus spotlight / point accent
    this.focusLight = new THREE.PointLight(0xffffff, 0, 52, 1.3);
    this.focusLightTargetIntensity = 0;
    this.scene.add(this.focusLight);
  }

  /**
   * Switch lighting preset based on active module
   */
  setModule(moduleId, stagePositions) {
    // Remove old stage lights
    this.stageLights.forEach(light => this.scene.remove(light));
    this.stageLights = [];

    if (moduleId === 'solar') {
      this.mainLight.color.set(0xffffff);
      this.mainLight.intensity = 2.0;
      this.mainLight.position.set(0, 100, 50);
      this.ambientLight.color.set(0xd1d5db);
      this.ambientLight.intensity = 0.35;
      this.hemiLight?.color.set(0xfef9c3);
      this.hemiLight?.groundColor.set(0x020617);
      if (this.hemiLight) this.hemiLight.intensity = 0.25;
      this.rimLight?.color.set(0x60a5fa);
      if (this.rimLight) this.rimLight.intensity = 0.85;

      // Sunlight point at each planet position
      if (stagePositions) {
        stagePositions.forEach((pos) => {
          const pLight = new THREE.PointLight(0xfacc15, 1.8, 60, 1.2);
          pLight.position.set(pos.x, pos.y + 5, pos.z + 2);
          this.scene.add(pLight);
          this.stageLights.push(pLight);
        });
      }
    } else if (moduleId === 'photosynthesis') {
      this.mainLight.color.set(0xfff7ed);
      this.mainLight.intensity = 2.2;
      this.mainLight.position.set(40, 60, 50);
      this.ambientLight.color.set(0xd9f99d);
      this.ambientLight.intensity = 0.5;
      this.hemiLight?.color.set(0xfef08a);
      this.hemiLight?.groundColor.set(0x064e3b);
      if (this.hemiLight) this.hemiLight.intensity = 0.55;
      this.rimLight?.color.set(0x34d399);
      if (this.rimLight) this.rimLight.intensity = 1.05;

      const stageColors = [0xfacc15, 0x38bdf8, 0x22c55e, 0x4ade80, 0x15803d, 0xeab308, 0x06b6d4, 0xf97316, 0xa855f7];
      if (stagePositions) {
        stagePositions.forEach((pos, idx) => {
          const color = stageColors[idx] || 0x22c55e;
          const pLight = new THREE.PointLight(color, 2.2, 35, 1.4);
          pLight.position.set(pos.x, pos.y + 4, pos.z + 2);
          this.scene.add(pLight);
          this.stageLights.push(pLight);
        });
      }
    } else if (moduleId === 'reproduction') {
      this.mainLight.color.set(0xfff1f2);
      this.mainLight.intensity = 1.9;
      this.mainLight.position.set(40, 60, 50);
      this.ambientLight.color.set(0xffe4e6);
      this.ambientLight.intensity = 0.75;
      this.hemiLight?.color.set(0xfecdd3);
      this.hemiLight?.groundColor.set(0x2d0a1a);
      if (this.hemiLight) this.hemiLight.intensity = 0.5;
      this.rimLight?.color.set(0xa855f7);
      if (this.rimLight) this.rimLight.intensity = 1.0;

      const stageColors = [0x38bdf8, 0xfb7185, 0xfacc15, 0xa855f7, 0x22c55e, 0xf97316, 0xef4444, 0x38bdf8, 0xec4899];
      if (stagePositions) {
        stagePositions.forEach((pos, idx) => {
          const color = stageColors[idx] || 0xfb7185;
          const pLight = new THREE.PointLight(color, 2.5, 35, 1.4);
          pLight.position.set(pos.x, pos.y + 4, pos.z + 2);
          this.scene.add(pLight);
          this.stageLights.push(pLight);
        });
      }
    } else if (moduleId === 'heart') {
      this.mainLight.color.set(0xfff1f2);
      this.mainLight.intensity = 2.0;
      this.mainLight.position.set(20, 60, 50);
      this.ambientLight.color.set(0xffe4e6);
      this.ambientLight.intensity = 0.70;
      this.hemiLight?.color.set(0xffe4e6);
      this.hemiLight?.groundColor.set(0x2a0812);
      if (this.hemiLight) this.hemiLight.intensity = 0.48;
      this.rimLight?.color.set(0x38bdf8);
      if (this.rimLight) this.rimLight.intensity = 1.15;

      const stageColors = [
        0x3b82f6, 0x60a5fa, 0x0284c7, 0x06b6d4, 0xa855f7,
        0xf43f5e, 0xfb7185, 0xef4444, 0xdc2626, 0xb91c1c
      ];
      if (stagePositions) {
        stagePositions.forEach((pos, idx) => {
          const color = stageColors[idx] || 0xef4444;
          const pLight = new THREE.PointLight(color, 2.6, 38, 1.4);
          pLight.position.set(pos.x, pos.y + 4, pos.z + 2);
          this.scene.add(pLight);
          this.stageLights.push(pLight);
        });
      }
    } else if (moduleId === 'snake') {
      // Rainforest canopy: warm dappled sun + lush green ambience
      this.mainLight.color.set(0xf0fdf4);
      this.mainLight.intensity = 2.1;
      this.mainLight.position.set(30, 65, 50);
      this.ambientLight.color.set(0xbbf7d0);
      this.ambientLight.intensity = 0.6;
      this.hemiLight?.color.set(0xd9f99d);
      this.hemiLight?.groundColor.set(0x052e16);
      if (this.hemiLight) this.hemiLight.intensity = 0.55;
      this.rimLight?.color.set(0x4ade80);
      if (this.rimLight) this.rimLight.intensity = 1.0;

      const stageColors = [
        0x22c55e, 0x0ea5e9, 0xe2e8f0, 0xf472b6, 0xef4444,
        0xfacc15, 0xa855f7, 0xf97316, 0x34d399
      ];
      if (stagePositions) {
        stagePositions.forEach((pos, idx) => {
          const color = stageColors[idx] || 0x22c55e;
          const pLight = new THREE.PointLight(color, 2.3, 36, 1.4);
          pLight.position.set(pos.x, pos.y + 4, pos.z + 2);
          this.scene.add(pLight);
          this.stageLights.push(pLight);
        });
      }
    } else {
      // AI-generated tracks (dynamic module ids): neutral key light plus soft
      // per-stage accent lights. Prebuilt branches above are never affected.
      this.mainLight.color.set(0xffffff);
      this.mainLight.intensity = 1.8;
      this.mainLight.position.set(30, 70, 50);
      this.ambientLight.color.set(0xcdd6e4);
      this.ambientLight.intensity = 0.55;
      this.hemiLight?.color.set(0xc7d2fe);
      this.hemiLight?.groundColor.set(0x030712);
      if (this.hemiLight) this.hemiLight.intensity = 0.52;
      this.rimLight?.color.set(0x38bdf8);
      if (this.rimLight) this.rimLight.intensity = 1.2;

      const aiStageColors = [0xa78bfa, 0x22d3ee, 0xf472b6, 0x34d399, 0xfbbf24, 0x60a5fa, 0xf87171, 0x4ade80];
      if (stagePositions) {
        stagePositions.forEach((pos, idx) => {
          const color = aiStageColors[idx % aiStageColors.length];
          const pLight = new THREE.PointLight(color, 2.2, 45, 1.4);
          pLight.position.set(pos.x, pos.y + 4, pos.z + 3);
          pLight.userData.baseIntensity = 2.2;
          this.scene.add(pLight);
          this.stageLights.push(pLight);
        });
      }
    }

    // Ensure every stage light caches its true base intensity to prevent frame drift
    this.stageLights.forEach((light) => {
      if (light.userData.baseIntensity === undefined) {
        light.userData.baseIntensity = light.intensity;
      }
    });
  }

  /**
   * Smoothly move active-stage rim/accent fill light onto the focused object
   */
  focusStage(position, colorHex = 0x38bdf8) {
    if (!this.focusLight || !position) return;
    this.focusLight.position.set(position.x, position.y + 6.5, position.z + 5.5);
    this.focusLight.color.set(colorHex);
    this.focusLightTargetIntensity = 2.6;
  }

  update(delta = 0.016, simParams = {}) {
    // Dynamic light pulsation anchored to fixed baseIntensity (fixes intensity drift bug)
    const time = performance.now() * 0.001;

    this.stageLights.forEach((light, idx) => {
      const baseIntensity = light.userData.baseIntensity ?? light.intensity;
      light.intensity = baseIntensity + Math.sin(time * 2.0 + idx * 0.7) * 0.22;
    });

    if (this.focusLight) {
      this.focusLight.intensity += (this.focusLightTargetIntensity - this.focusLight.intensity) * Math.min(1, delta * 5.0);
    }
  }
}
