import * as THREE from 'three';
import { MODULE_REGISTRY, registerAIModule } from '../data/moduleRegistry.js';

/**
 * AITrackManager — Lifecycle owner for AI-generated tracks.
 *
 * Responsibilities:
 *  - Dynamically import generated modules from src/modules/ai-generated/
 *  - Build the environment + stage groups via the aiTrackConfig contract
 *  - Register the track in moduleRegistry so it behaves like a prebuilt track
 *  - Build UI-compatible stage data (ScientificPanel / VRInfoCard / HUD / VR bar)
 *  - Auto-Presentation mode: stage-by-stage spline flights with voiceover
 *    narration, ending in full Interactive mode (or user Take Control / Esc)
 *  - Clean GPU disposal of every geometry / material / texture on unmount
 *  - Cull inactive stage .update() calls (only active + destination stages tick)
 */
export class AITrackManager {
  constructor(options = {}) {
    this.scene = options.scene;
    this.audioManager = options.audioManager || null;
    this.camera = options.camera || null; // adapter: flyTo / setAutoOrbit / snapTo / getTargetPosition
    this.onStageArrived = options.onStageArrived || (() => {});
    this.onModeChange = options.onModeChange || (() => {});
    this.onNarrationUpdate = options.onNarrationUpdate || (() => {});

    this.isActive = false;
    this.moduleId = null;
    this.modulePath = null;
    this.config = null;
    this.environment = null;   // { group, update(delta, simParams), dispose() }
    this.stages = [];          // raw AI stage objects: { id, title, position, voiceover, group, update, dispose }
    this.compatStages = [];    // UI-compatible stage data for HUD / panels / VR
    this.currentStageIndex = 0;
    this.destinationStageIndex = -1;
    this.mode = 'presentation'; // 'presentation' | 'interactive'

    this.presentationTimer = null;
    this.narrationWatchdog = null;
  }

  // ── Registration helpers ──────────────────────────────────────────────────

  isAITrackModule(moduleId) {
    const entry = MODULE_REGISTRY[moduleId];
    return Boolean(entry && entry.isAITrack);
  }

  // ── Mount / unmount ───────────────────────────────────────────────────────

  /**
   * Dynamically import and mount a saved AI track.
   * @returns {Promise<{ok: boolean, error?: string}>}
   */
  async mount(moduleId) {
    const registryEntry = MODULE_REGISTRY[moduleId];
    this.unmount();

    const modulePath = registryEntry && registryEntry.modulePath;
    const moduleLoader = registryEntry && registryEntry.moduleLoader;
    if (!modulePath && typeof moduleLoader !== 'function') {
      return { ok: false, error: `No module path registered for AI track "${moduleId}"` };
    }

    let config = null;
    try {
      const mod = typeof moduleLoader === 'function'
        ? await moduleLoader()
        : await import(/* @vite-ignore */ `${modulePath}${modulePath.includes('?') ? '' : `?t=${Date.now()}`}`);
      config = mod.aiTrackConfig;
    } catch (e) {
      return { ok: false, error: `Failed to load AI module: ${e.message}` };
    }

    if (!config || typeof config !== 'object' || config.isAITrack !== true || typeof config.createStages !== 'function') {
      return { ok: false, error: 'AI module does not export a valid aiTrackConfig contract' };
    }
    if (typeof config.createEnvironment !== 'function') {
      config.createEnvironment = () => null;
    }

    // 1. Living environment
    this.environment = null;
    try {
      let env = config.createEnvironment(this.scene);
      if (env && env.isObject3D) {
        const rawGroup = env;
        env = { group: rawGroup, update: () => {}, dispose: () => this.disposeObject3D(rawGroup) };
      }
      if (env && env.group) {
        this.scene.add(env.group);
        this.environment = env;
      }
    } catch (e) {
      console.warn('[AITrackManager] createEnvironment failed:', e);
    }

    // 2. Stages
    this.stages = [];
    try {
      const rawStages = config.createStages(this.scene) || [];
      if (!Array.isArray(rawStages) || rawStages.length === 0) {
        return { ok: false, error: 'AI module returned no stages' };
      }
      rawStages.forEach((stage, i) => {
        if (!stage) return;
        if (stage.group && !stage.group.isObject3D && stage.group.group && stage.group.group.isObject3D) {
          stage.group = stage.group.group;
        }
        if (!stage.group || !stage.group.isObject3D) return;
        const pos = Array.isArray(stage.position) ? stage.position : [0, 0, 0];
        stage.group.position.set(pos[0] || 0, pos[1] || 0, pos[2] || 0);
        this.scene.add(stage.group);
        stage.id = stage.id || `ai-stage-${i + 1}`;
        stage.title = stage.title || `Stage ${i + 1}`;
        stage.voiceover = stage.voiceover || stage.narration || '';
        stage.narration = stage.narration || stage.voiceover;
        stage.description = stage.description || stage.voiceover || stage.title;
        stage.update = typeof stage.update === 'function' ? stage.update : () => {};
        stage.dispose = typeof stage.dispose === 'function' ? stage.dispose : () => {};
        this.stages.push(stage);
      });
    } catch (e) {
      return { ok: false, error: `createStages failed: ${e.message}` };
    }

    if (this.stages.length === 0) {
      return { ok: false, error: 'AI module returned no usable stage groups' };
    }

    // 3. UI-compatible stage data (HUD stage strip, ScientificPanel, VRInfoCard,
    //    BillboardLabels, VRRemoteBar) — build FIRST so the registry entry the
    //    HUD renders from carries UI-ready stage records.
    this.config = config;
    this.moduleId = moduleId;
    this.modulePath = modulePath;
    this.compatStages = this.buildCompatStages();
    registerAIModule({
      id: moduleId,
      name: config.name || moduleId,
      icon: config.icon || '✨',
      accent: config.accent || '#a78bfa',
      tagline: config.tagline || 'AI-Generated 3D Scientific Simulation',
      stages: this.compatStages,
      sliders: config.sliders || [],
      modulePath,
      moduleLoader
    });

    // 4. Mode state
    this.isActive = true;
    this.currentStageIndex = 0;
    this.destinationStageIndex = -1;
    this.mode = 'presentation';

    console.log(`✨ AI Track mounted: ${config.name} (${this.stages.length} stages)`);
    return { ok: true };
  }

  /** Build UI-compatible stage records (ScientificPanel / VRInfoCard / HUD / BillboardLabels / VR bar). */
  buildCompatStages() {
    return this.stages.map((stage, i) => {
      const pos = new THREE.Vector3().fromArray(Array.isArray(stage.position) ? stage.position : [0, 0, 0]);
      stage.group.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(stage.group);
      const sphere = new THREE.Sphere();
      let r = 6;
      if (!box.isEmpty()) {
        box.getBoundingSphere(sphere);
        r = Math.max(2, sphere.radius);
      }
      const dist = THREE.MathUtils.clamp(r * 2.4, 8, 60);
      const off = Array.isArray(stage.cameraFocusOffset) ? stage.cameraFocusOffset : [0, 0, 0];

      // Count named interactive parts for the science panel telemetry
      let partCount = 0;
      stage.group.traverse((obj) => {
        if (obj.isMesh && obj.userData && obj.userData.aiPartName) partCount++;
      });

      return {
        id: i + 1,
        key: stage.id,
        name: stage.title,
        subtitle: stage.subtitle || `Stage ${i + 1} of ${this.stages.length}: AI-Generated Simulation`,
        shortName: `${i + 1}. ${stage.title}`,
        icon: stage.icon || '✨',
        colorTheme: stage.colorTheme || (this.config && this.config.accent) || '#a78bfa',
        cameraPos: { x: pos.x, y: pos.y + r * 0.4, z: pos.z + dist },
        lookAt: { x: pos.x + (off[0] || 0), y: pos.y + (off[1] || 0), z: pos.z + (off[2] || 0) },
        vrOffsetDist: dist,
        description: stage.description || stage.voiceover || stage.title,
        narration: stage.narration || stage.voiceover || '',
        equation: stage.equation || '',
        keyPoints: Array.isArray(stage.keyPoints) ? stage.keyPoints : [],
        telemetry: stage.telemetry && typeof stage.telemetry === 'object'
          ? stage.telemetry
          : {
              'Bounding Radius': `${r.toFixed(1)} units`,
              'Interactive Parts': String(partCount)
            },
        timeline: stage.timeline || '',
        isAITrack: true,
        aiStage: stage,
        radius: r,
        boundingRadius: r
      };
    });
  }

  /** Full GPU cleanup: remove groups from scene, dispose every geometry/material/texture. */
  unmount() {
    this.clearTimers();
    if (this.audioManager) {
      this.audioManager.stopNarration();
      this.audioManager.stopTourSoundtrack();
    }

    if (this.environment) {
      if (typeof this.environment.dispose === 'function') {
        try { this.environment.dispose(); } catch (e) { console.warn('[AITrackManager] env dispose:', e); }
      }
      if (this.environment.group) {
        this.disposeObject3D(this.environment.group);
        this.scene.remove(this.environment.group);
      }
      this.environment = null;
    }

    this.stages.forEach((stage) => {
      if (typeof stage.dispose === 'function') {
        try { stage.dispose(); } catch (e) { console.warn('[AITrackManager] stage dispose:', e); }
      }
      if (stage.group) {
        this.disposeObject3D(stage.group);
        this.scene.remove(stage.group);
      }
    });
    this.stages = [];
    this.compatStages = [];

    this.isActive = false;
    this.moduleId = null;
    this.modulePath = null;
    this.config = null;
    this.currentStageIndex = 0;
    this.destinationStageIndex = -1;
    this.mode = 'presentation';
  }

  disposeObject3D(root) {
    if (!root) return;
    root.traverse((obj) => {
      if (obj.geometry) {
        try { obj.geometry.dispose(); } catch (e) { /* ignore */ }
      }
      const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
      mats.forEach((m) => {
        if (!m) return;
        for (const key of Object.keys(m)) {
          const v = m[key];
          if (v && v.isTexture) {
            try { v.dispose(); } catch (e) { /* ignore */ }
          }
        }
        try { m.dispose(); } catch (e) { /* ignore */ }
      });
    });
  }

  // ── Auto-Presentation & navigation ────────────────────────────────────────

  /** Begin auto-presentation from stage 1 (index 0). */
  startPresentation() {
    if (!this.isActive) return;
    this.clearTimers();
    if (this.audioManager) this.audioManager.playTourSoundtrack();
    this.mode = 'presentation';
    this.currentStageIndex = 0;
    this.destinationStageIndex = -1;
    this.onModeChange(this.mode);
    this._goToStage(0, false);
  }

  /**
   * Travel to a stage. Manual navigation during auto-presentation hands
   * control back to the user (interactive mode).
   */
  goToStage(stageIndex, animated = true) {
    if (!this.isActive) return;
    if (stageIndex < 0 || stageIndex >= this.stages.length) return;
    if (this.mode === 'presentation') this.takeControl();
    this._goToStage(stageIndex, animated);
  }

  _goToStage(stageIndex, animated) {
    const stage = this.stages[stageIndex];
    if (!stage || !stage.group) {
      this.arriveAtStage(stageIndex);
      return;
    }
    this.destinationStageIndex = animated ? stageIndex : -1;
    const focus = stage.cameraFocusOffset || [0, 0, 0];
    if (animated && this.camera) {
      this.camera.flyTo(stage.group, focus, 2.8, () => this.arriveAtStage(stageIndex));
    } else if (this.camera) {
      this.camera.snapTo(stage.group, focus);
      this.arriveAtStage(stageIndex);
    } else {
      this.arriveAtStage(stageIndex);
    }
  }

  arriveAtStage(stageIndex) {
    if (!this.isActive) return;
    this.currentStageIndex = stageIndex;
    this.destinationStageIndex = -1;
    if (this.camera) this.camera.setAutoOrbit(this.mode === 'presentation');
    this.onStageArrived(stageIndex);
    const stage = this.stages[stageIndex];
    if (this.mode === 'presentation') {
      this.onNarrationUpdate({
        stageIndex,
        totalStages: this.stages.length,
        text: (stage && (stage.voiceover || stage.title)) || '',
        active: true
      });
      this._playStageNarration(stageIndex);
    } else {
      this.onNarrationUpdate({
        stageIndex,
        totalStages: this.stages.length,
        text: '',
        active: false
      });
    }
  }

  _playStageNarration(stageIndex) {
    this.clearTimers();
    const stage = this.stages[stageIndex];
    const text = stage ? stage.voiceover : '';

    const advance = () => {
      // Guard: only advance if we are still presenting this exact stage
      if (!this.isActive || this.mode !== 'presentation' || this.currentStageIndex !== stageIndex) return;
      const next = stageIndex + 1;
      if (next < this.stages.length) {
        this._goToStage(next, true);
      } else {
        // Final stage finished narration -> unlock full interactive mode
        this.takeControl();
      }
    };

    if (!text || !this.audioManager || this.audioManager.isMuted) {
      // No narration available: keep a steady presentation pace
      this.presentationTimer = setTimeout(advance, 9000);
      return;
    }

    const spoke = this.audioManager.speakNarration(text, advance);
    if (spoke) {
      // Watchdog in case speechSynthesis stalls without firing onend
      this.narrationWatchdog = setTimeout(advance, Math.min(90000, 8000 + text.length * 90));
    } else {
      this.presentationTimer = setTimeout(advance, 9000);
    }
  }

  /** Unlock full interactive mode (Take Control button / Esc / final stage done). */
  takeControl() {
    if (!this.isActive || this.mode === 'interactive') return;
    this.clearTimers();
    if (this.audioManager) {
      this.audioManager.stopNarration();
      this.audioManager.stopTourSoundtrack();
    }
    this.mode = 'interactive';
    if (this.camera) this.camera.setAutoOrbit(false);
    this.onNarrationUpdate({
      stageIndex: this.currentStageIndex,
      totalStages: this.stages.length,
      text: '',
      active: false
    });
    this.onModeChange(this.mode);
  }

  clearTimers() {
    if (this.presentationTimer) { clearTimeout(this.presentationTimer); this.presentationTimer = null; }
    if (this.narrationWatchdog) { clearTimeout(this.narrationWatchdog); this.narrationWatchdog = null; }
  }

  // ── Per-frame update (with inactive-stage culling) ────────────────────────

  /** Stage indices whose .update() must run this frame. */
  getActiveUpdateIndices() {
    const set = new Set();
    set.add(this.currentStageIndex);
    if (this.destinationStageIndex >= 0) set.add(this.destinationStageIndex);
    return set;
  }

  update(delta, simParams = {}) {
    if (!this.isActive) return;
    if (this.environment && typeof this.environment.update === 'function') {
      try { this.environment.update(delta, simParams); } catch (e) { /* ignore env errors */ }
    }
    const active = this.getActiveUpdateIndices();
    this.stages.forEach((stage, idx) => {
      if (!active.has(idx)) return; // cull inactive stages
      if (typeof stage.update === 'function') {
        try { stage.update(delta, simParams); } catch (e) { /* ignore stage errors */ }
      }
    });
  }
}
