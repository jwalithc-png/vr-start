import * as THREE from 'three';
import { CONCEPTION_STAGES } from '../data/conceptionStages.js';

/**
 * Guided Cinematic Animation Tour Controller
 * Swoops the camera smoothly through all stages in sequence,
 * synchronizing scientific voice narration, acoustics, and stage cues.
 * Features comprehensive multi-angle 360° inspection of each entity:
 * - High-angle polar overhead views (top)
 * - Dramatic low-angle underside views (bottom)
 * - Continuous 360° horizontal panoramic orbit (sides)
 * - Dynamic macro zoom breathing (close-up details to wide vista)
 */
export class TourController {
  constructor(navController, audioManager, onStageChangeCallback, getStageModelsCallback = null, onTourStateChange = null) {
    this.navController = navController;
    this.audioManager = audioManager;
    this.onStageChangeCallback = onStageChangeCallback;
    this.getStageModelsCallback = getStageModelsCallback;
    this.onTourStateChange = onTourStateChange;

    this.stages = CONCEPTION_STAGES;
    this.stageDuration = 13.0; // Seconds per stage inspection
    this.isPlaying = false;
    this.currentStep = 0;
    this.inspectionTime = 0;
    this.inspectionInitialized = false;
    this.initialRotations = new Map();
    this.currentNarrationDuration = 0;
    this.objectRotationEnabled = false;
    this.rotationTime = 0;
    this.isGizmoActiveCallback = null;
  }

  /**
   * Switch active stages array and inspection duration
   */
  setStages(stagesArray, stepDuration = 13.0) {
    this.stopTour();
    this.stages = Array.isArray(stagesArray) ? stagesArray : [];
    this.stageDuration = stepDuration || 13.0;
    this.initialRotations.clear();
    this.currentStep = 0;
  }

  getModel(stageIndex) {
    if (!this.getStageModelsCallback) return null;
    const models = this.getStageModelsCallback();
    return (models && models[stageIndex]) ? models[stageIndex] : null;
  }

  getModelPivot(stageIndex) {
    const model = this.getModel(stageIndex);
    if (!model) return null;
    return model.inspectPivot || model.group || (model.isObject3D ? model : null);
  }

  saveModelRotation(stageIndex) {
    const pivot = this.getModelPivot(stageIndex);
    if (pivot && !this.initialRotations.has(stageIndex)) {
      this.initialRotations.set(stageIndex, {
        pivot,
        x: pivot.rotation.x,
        y: pivot.rotation.y,
        z: pivot.rotation.z
      });
    }
  }

  resetModelRotation(stageIndex) {
    const saved = this.initialRotations.get(stageIndex);
    const pivot = saved?.pivot || this.getModelPivot(stageIndex);
    if (pivot && saved) {
      // Match the established controller behavior: restore inspection pitch/roll
      // without disturbing the model's own animated Y rotation.
      pivot.rotation.x = saved.x;
      pivot.rotation.z = saved.z;
    }
  }

  setObjectRotationEnabled(enabled) {
    const next = Boolean(enabled);
    const wasEnabled = this.objectRotationEnabled;
    this.objectRotationEnabled = next;
    if (wasEnabled && !next && this.isPlaying) {
      this.resetModelRotation(this.currentStep);
      this.rotationTime = 0;
    }
    return this.objectRotationEnabled;
  }

  toggleTour() {
    if (!this.isPlaying) {
      const currentIdx = (this.navController && this.navController.currentStageIndex !== undefined)
        ? this.navController.currentStageIndex
        : 0;
      this.startTour(currentIdx);
    }
    return this.isPlaying;
  }

  startTour(fromStage = 0) {
    if (!this.stages.length) return false;
    const requestedStage = Number.isFinite(Number(fromStage)) ? Math.trunc(Number(fromStage)) : 0;
    const startStage = THREE.MathUtils.clamp(requestedStage, 0, this.stages.length - 1);
    const wasPlaying = this.isPlaying;
    if (wasPlaying) {
      this.resetModelRotation(this.currentStep);
      this.audioManager?.stopNarration?.();
    }

    this.initialRotations.clear();
    this.isPlaying = true;
    this.currentStep = startStage;
    this.inspectionTime = 0;
    this.rotationTime = 0;
    this.inspectionInitialized = false;
    if (this.audioManager) {
      this.audioManager.init?.();
      this.audioManager.resume?.();
      if (!wasPlaying) this.audioManager.playTourSoundtrack();
    }
    this.executeStage(this.currentStep);
    if (this.onTourStateChange) this.onTourStateChange(true);
    return true;
  }

  stopTour() {
    const wasPlaying = this.isPlaying;
    this.isPlaying = false;
    this.resetModelRotation(this.currentStep);
    this.inspectionTime = 0;
    this.rotationTime = 0;
    this.inspectionInitialized = false;
    this.currentNarrationDuration = 0;
    if (this.audioManager) {
      this.audioManager.stopNarration();
      this.audioManager.stopTourSoundtrack();
    }
    if (wasPlaying && this.onTourStateChange) this.onTourStateChange(false);
  }

  executeStage(stageIndex) {
    if (stageIndex < 0 || stageIndex >= this.stages.length) {
      this.stopTour();
      return;
    }

    // Cleanly restore previous model rotation
    this.resetModelRotation(this.currentStep);

    this.currentStep = stageIndex;
    this.inspectionTime = 0;
    this.rotationTime = 0;
    this.inspectionInitialized = false;
    this.currentNarrationDuration = 0;
    const stage = this.stages[stageIndex];

    // Fly directly to the selected stage, then orbit it while the narration plays.
    const cameraDistance = this.getStageCameraDistance(stageIndex);
    const currentCameraPosition = this.navController.cameraRig?.position || this.navController.camera?.position;
    const targetLookAt = this.navController.getStageWorldPosition(stageIndex);
    const targetCameraPosition = targetLookAt.clone().add(new THREE.Vector3(0, cameraDistance * 0.22, cameraDistance));
    const cameraTravel = currentCameraPosition ? currentCameraPosition.distanceTo(targetCameraPosition) : cameraDistance;
    const transitionSeconds = THREE.MathUtils.clamp(2.4 + cameraTravel / 32, 2.4, 7.0);
    this.navController.setStage(stageIndex, true, transitionSeconds, cameraDistance, true);
    this.navController.autoRotate360 = false;

    // Save baseline rotation for this new model
    this.saveModelRotation(stageIndex);

    if (this.onStageChangeCallback) {
      this.onStageChangeCallback(stageIndex);
    }

    // Speak each stage's narration while its model animation is running.
    const narration = [stage.narration, stage.voiceover, stage.description]
      .find((text) => typeof text === 'string' && text.trim()) || '';
    if (this.audioManager && narration) {
      const started = this.audioManager.speakNarration(narration);
      if (started) {
        const wordCount = narration.trim().split(/\s+/).length;
        // Keep the next stage from cutting off longer scientific voiceovers.
        this.currentNarrationDuration = Math.ceil((wordCount * 60) / 115) + 3;
      }
    }
  }

  getStageCameraDistance(stageIndex) {
    const stage = this.stages[stageIndex] || {};
    const model = this.getModel(stageIndex);
    let radius = 0;
    const root = model?.group || model?.inspectPivot || (model?.isObject3D ? model : null);
    if (root) {
      root.updateWorldMatrix?.(true, true);
      const bounds = new THREE.Box3().setFromObject(root);
      if (!bounds.isEmpty()) {
        const sphere = bounds.getBoundingSphere(new THREE.Sphere());
        radius = sphere.radius;
      }
    }

    const camera = this.navController?.camera;
    const verticalFov = THREE.MathUtils.degToRad(camera?.fov || 60);
    const aspect = Math.max(0.5, camera?.aspect || 1);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * aspect);
    const effectiveFov = Math.min(verticalFov, horizontalFov);
    const fitDistance = radius > 0
      ? (radius / Math.max(0.2, Math.sin(effectiveFov / 2))) * 1.14
      : 0;

    const target = stage.lookAt || { x: 0, y: 0, z: 0 };
    const cameraPos = stage.cameraPos;
    const metadataDistance = Number(stage.vrOffsetDist) || (cameraPos
      ? Math.hypot(cameraPos.x - target.x, cameraPos.y - target.y, cameraPos.z - target.z)
      : 0);
    if (!fitDistance) return THREE.MathUtils.clamp(metadataDistance || 25, 5, 450);

    const preferred = metadataDistance || fitDistance;
    return THREE.MathUtils.clamp(Math.max(fitDistance, Math.min(preferred, fitDistance * 1.55)), 5, 450);
  }

  update(delta) {
    if (!this.isPlaying) return;

    // 1. While flying smoothly between models, wait until arrival
    if (this.navController.isTransitioning) {
      this.inspectionInitialized = false;
      return;
    }

    // Keep the camera steady while inspecting a stage. It still flies smoothly
    // to the next stage when the narration/inspection interval completes.
    if (!this.inspectionInitialized) {
      this.inspectionInitialized = true;
      this.inspectionTime = 0;
      this.navController.autoRotate360 = false;
      this.saveModelRotation(this.currentStep);
    }

    this.inspectionTime += delta;

    // Rotate the inspected model only when Spin is independently enabled (and XYZ gizmo is inactive).
    const isGizmoActive = Boolean(this.isGizmoActiveCallback && this.isGizmoActiveCallback());
    const pivot = this.getModelPivot(this.currentStep);
    if (pivot && this.objectRotationEnabled && !isGizmoActive) {
      this.rotationTime += delta;
      const baseline = this.initialRotations.get(this.currentStep) || { x: 0, z: 0 };
      // (a) 360° Horizontal Spin (Yaw): continuously presents front, right, back, and left sides
      pivot.rotation.y += delta * 0.50;

      // (b) Continuous Smooth Vertical Pitch Tilt: smoothly tilts top polar view & bottom underside toward the camera
      // Tilts smoothly between +25° (exposing underside/bottom) and -25° (exposing top pole/roof)
      const pitchCycle = Math.sin(this.rotationTime * 0.55);
      pivot.rotation.x = baseline.x + pitchCycle * 0.44;

      // (c) Subtle Organic Roll: reveals side/diagonal profiles
      const rollCycle = Math.cos(this.rotationTime * 0.38);
      pivot.rotation.z = baseline.z + rollCycle * 0.16;
    }

    // 4. Once full inspection cycle is complete, smoothly advance to next model
    const targetDuration = Math.max(12.0, this.stageDuration || 12.0, this.currentNarrationDuration);
    if (this.inspectionTime >= targetDuration) {
      this.resetModelRotation(this.currentStep);
      this.inspectionTime = 0;
      this.rotationTime = 0;
      this.inspectionInitialized = false;
      this.currentStep = (this.currentStep + 1) % this.stages.length;
      this.executeStage(this.currentStep);
    }
  }
}
