import * as THREE from 'three';
import { CONCEPTION_STAGES } from '../data/conceptionStages.js';

const DEFAULT_STAGES = CONCEPTION_STAGES;

/**
 * Universal 3D Environment Navigation Controller
 * Supports simultaneous Mouse, Keyboard, and Touch controls in both Desktop and VR modes.
 * 
 * 🖱️ MOUSE CONTROLS (Desktop & VR):
 * - Left-Click + Drag: 360° Omnidirectional Camera & Environment Orbit (360° Yaw + 180° Pitch)
 * - Right-Click / Middle-Click + Drag: Smooth Screen & Camera Panning in any 3D direction
 * - Scroll Wheel / Touch Pinch: Smooth Dolly Zoom In & Out (radius 4 to 450 units)
 * 
 * ⌨️ KEYBOARD CONTROLS (Desktop & VR):
 * - Arrow Keys (▲, ▼, ◀, ▶): Move camera in that direction (Up, Down, Left, Right)
 * - Z: Zoom In    X: Zoom Out
 * - 1 – 9: Jump & track stage / celestial body
 * - R: Rotate the currently selected 3D model on its axis
 * - C: Turn OFF / Stop the 3D model rotation
 * - F, B, L, T: Instant Camera Sides (Front, Back, Left, Top)
 * - Space: Pause / Resume simulation
 */
export class NavigationController {
  constructor(camera, cameraRig, domElement, isVRCallback, getActiveModelCallback) {
    this.camera = camera;
    this.cameraRig = cameraRig;
    this.domElement = domElement;
    this.isVRCallback = isVRCallback;
    this.getActiveModelCallback = getActiveModelCallback;

    this.stages = DEFAULT_STAGES;
    this.currentStageIndex = 0;
    this.isTransitioning = false;
    this.transitionProgress = 1.0;
    this.transitionDuration = 2.4; // Majestic cinematic glide duration
    this._stageCameraDistance = null;

    // Auto 360 Spin
    this.autoRotate360 = false;

    // Per-model self-rotation: index of the model currently spinning on its own axis (-1 = none)
    this.spinningModelIndex = -1;
    this.modelSpinSpeed = 1.5; // radians per second

    // Flight interpolation endpoints
    this.startPos = new THREE.Vector3();
    this.targetPos = new THREE.Vector3();
    this.startLookAt = new THREE.Vector3();
    this.targetLookAt = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3(0, 0, 0);
    this._lookAtMatrix = new THREE.Matrix4();
    this._lookAtUp = new THREE.Vector3(0, 1, 0);
    this._yawAxis = new THREE.Vector3(0, 1, 0);
    this._worldQuat = new THREE.Quaternion();
    this._xrPanActive = false;
    this._flightCompleteHook = null;

    // Desktop & VR Spherical Orbit state (Full 360° yaw, full 180° pitch)
    this.isDragging = false;
    this.isRightDragging = false;
    this.previousMousePosition = { x: 0, y: 0 };
    this.spherical = new THREE.Spherical(28, Math.PI * 0.38, 0);

    // Master input switch. AI Tracks set this to false so AIMouseController
    // owns the camera; prebuilt tracks never touch it (stays true).
    this.enabled = true;

    // Keyboard state
    this.keysPressed = {};

    this.initEventListeners();
    this.setStage(0, false);
  }

  startRotatingCurrentModel() {
    this.spinningModelIndex = this.currentStageIndex;
    console.log(`🔄 Rotating model ${this.currentStageIndex + 1} on its axis`);
  }

  stopRotatingModel() {
    this.spinningModelIndex = -1;
    console.log('🛑 Stopped 3D model rotation');
  }

  toggleRotatingCurrentModel() {
    if (this.spinningModelIndex === this.currentStageIndex) {
      this.stopRotatingModel();
    } else {
      this.startRotatingCurrentModel();
    }
  }

  initEventListeners() {
    // Window-level mouse listeners so clicking anywhere on screen rotates the 3D environment smoothly
    window.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      // Don't intercept clicks on interactive buttons, inputs, links, or modals
      if (e.target.closest('button, input, select, a, .hud-controls-panel, .help-card, .scientific-panel')) {
        return;
      }

      if (this.isGizmoActiveCallback && this.isGizmoActiveCallback()) {
        return;
      }

      if (e.button === 0) {
        // Left click: 360° Camera & 3D Environment Orbit Rotation
        this.isDragging = true;
        this.previousMousePosition = { x: e.clientX, y: e.clientY };
      } else if (e.button === 1 || e.button === 2) {
        // Right / Middle click: Pan Screen Up/Down/Left/Right
        this.isRightDragging = true;
        this.previousMousePosition = { x: e.clientX, y: e.clientY };
      }
    });

    window.addEventListener('contextmenu', (e) => {
      if (!e.target.closest('input, textarea')) {
        e.preventDefault();
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      const deltaX = e.clientX - this.previousMousePosition.x;
      const deltaY = e.clientY - this.previousMousePosition.y;
      this.previousMousePosition = { x: e.clientX, y: e.clientY };

      if (this.isDragging) {
        // Full 360° Horizontal Yaw + 180° Vertical Pitch Orbit around environment & target
        this.spherical.theta -= deltaX * 0.0055;
        this.spherical.phi = Math.max(0.02, Math.min(Math.PI - 0.02, this.spherical.phi - deltaY * 0.0055));
        this.updateCameraFromSpherical();
      } else if (this.isRightDragging) {
        // Right drag: Pan screen up, down, left, right
        this.panCamera(-deltaX * 0.08, deltaY * 0.08);
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.isDragging = false;
      if (e.button === 1 || e.button === 2) this.isRightDragging = false;
    });

    // Mouse scroll wheel: Zoom in / out in both desktop and VR
    window.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      if (e.target.closest('.help-body, .panel-body')) return;

      e.preventDefault();
      this.zoomCamera(e.deltaY * 0.04);
    }, { passive: false });

    // Keyboard Listeners
    window.addEventListener('keydown', (e) => {
      if (e.target.closest('input, textarea')) return;
      this.keysPressed[e.code] = true;
    });

    window.addEventListener('keyup', (e) => {
      this.keysPressed[e.code] = false;
    });

    // Touch controls for mobile / tablets / VR
    let touchStartDist = 0;
    window.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      if (e.target.closest('button, input, select, a, .hud-controls-panel, .help-card, .scientific-panel')) {
        return;
      }

      if (this.isGizmoActiveCallback && this.isGizmoActiveCallback()) {
        return;
      }

      if (e.touches.length === 1) {
        this.isDragging = true;
        this.previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else if (e.touches.length === 2) {
        touchStartDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    });

    window.addEventListener('touchmove', (e) => {
      if (!this.enabled) return;
      if (e.target.closest('.help-body, .panel-body')) return;

      if (e.touches.length === 1 && this.isDragging) {
        const deltaX = e.touches[0].clientX - this.previousMousePosition.x;
        const deltaY = e.touches[0].clientY - this.previousMousePosition.y;
        this.previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };

        this.spherical.theta -= deltaX * 0.007;
        this.spherical.phi = Math.max(0.02, Math.min(Math.PI - 0.02, this.spherical.phi - deltaY * 0.007));
        this.updateCameraFromSpherical();
      } else if (e.touches.length === 2) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const diff = touchStartDist - dist;
        this.zoomCamera(diff * 0.08);
        touchStartDist = dist;
      }
    }, { passive: false });

    window.addEventListener('touchend', () => {
      this.isDragging = false;
    });
  }

  zoomCamera(deltaZoom) {
    this.spherical.radius = Math.max(4, Math.min(450, this.spherical.radius + deltaZoom));
    this.updateCameraFromSpherical();
  }

  applyXRStickInput(handedness, axes = [0, 0], delta = 0) {
    if (!this.enabled || this.isTransitioning || !['left', 'right'].includes(handedness)) return;
    const deadzone = 0.16;
    const shapeAxis = (value) => {
      const magnitude = Math.abs(value);
      if (magnitude <= deadzone) return 0;
      return Math.sign(value) * Math.pow((magnitude - deadzone) / (1 - deadzone), 1.35);
    };
    const x = shapeAxis(axes[0] || 0);
    const y = shapeAxis(axes[1] || 0);
    const frameDelta = Math.max(0, Math.min(Number(delta) || 0, 0.1));

    if (handedness === 'left') {
      // Responsive thumbstick orbit (~1.4 rad/s at full tilt via remote-drag path).
      const virtualDragRate = 175;
      this.applyRemoteInput({
        type: 'drag',
        dx: x * virtualDragRate * frameDelta,
        dy: -y * virtualDragRate * frameDelta
      });
      return;
    }

    // Distance-scaled zoom (right stick Y) and horizontal pan (right stick X).
    if (y !== 0) {
      const zoomRate = Math.max(18, this.spherical.radius * 0.9);
      this.applyRemoteInput({ type: 'wheel', dy: (y * zoomRate * frameDelta) / 0.05 });
    }
    if (x !== 0) {
      this._xrPanActive = true;
      const panRate = Math.max(12, this.spherical.radius * 0.65);
      this.applyRemoteInput({ type: 'pan', dx: (-x * panRate * frameDelta) / 0.12, dy: 0 });
    }
  }

  panCamera(deltaX, deltaY) {
    const activeCamera = this.camera;
    activeCamera.getWorldQuaternion(this._worldQuat);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this._worldQuat);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this._worldQuat);

    right.y = 0;
    if (right.lengthSq() > 1e-6) right.normalize();

    this.currentLookAt.addScaledVector(right, deltaX);
    this.currentLookAt.addScaledVector(up, deltaY);
    this.updateCameraFromSpherical();
  }

  setStages(stagesArray, getModelCallback) {
    this.stages = stagesArray;
    if (getModelCallback) this.getActiveModelCallback = getModelCallback;
    this.currentStageIndex = 0;
    this.isTransitioning = false;
    this.transitionProgress = 1.0;
    this.setStage(0, false);
  }

  setCameraSideView(sideName) {
    const stage = this.stages[this.currentStageIndex];
    if (!stage) return;

    const r = stage.vrOffsetDist || 20;
    const targetLook = this.getTargetWorldPosition();

    let offset = new THREE.Vector3(0, 1.5, r);

    switch (sideName.toLowerCase()) {
      case 'front': offset.set(0, 1.5, r); break;
      case 'back': offset.set(0, 1.5, -r); break;
      case 'left': offset.set(-r, 1.5, 0); break;
      case 'right': offset.set(r, 1.5, 0); break;
      case 'top': offset.set(0, r * 1.25, 0.01); break;
      case 'bottom': offset.set(0, -r * 1.25, 0.01); break;
      case 'iso': offset.set(r * 0.7, r * 0.6, r * 0.7); break;
      default: offset.set(0, 2, r);
    }

    const targetPos = targetLook.clone().add(offset);
    this.startPos.copy(this.cameraRig ? this.cameraRig.position : this.camera.position);
    this.targetPos.copy(targetPos);
    this.startLookAt.copy(this.currentLookAt);
    this.targetLookAt.copy(targetLook);
    this.isTransitioning = true;
    this.transitionProgress = 0;
  }

  getStageWorldPosition(stageIdx) {
    if (stageIdx < 0 || stageIdx >= this.stages.length) return new THREE.Vector3();
    const model = this.getActiveModelCallback ? this.getActiveModelCallback(stageIdx) : null;
    if (model) {
      const worldPos = new THREE.Vector3();
      if (model.getWorldPosition) {
        model.getWorldPosition(worldPos);
        return worldPos;
      } else if (model.group && model.group.getWorldPosition) {
        model.group.getWorldPosition(worldPos);
        return worldPos;
      } else if (model.isObject3D) {
        model.getWorldPosition(worldPos);
        return worldPos;
      }
    }
    const stage = this.stages[stageIdx];
    if (stage && stage.lookAt) {
      return new THREE.Vector3(stage.lookAt.x, stage.lookAt.y || 0, stage.lookAt.z || 0);
    }
    return new THREE.Vector3(0, 0, 0);
  }

  getTargetWorldPosition() {
    return this.getStageWorldPosition(this.currentStageIndex);
  }

  /**
   * Align cameraRig so its child camera (-Z forward) looks directly at target.
   * (Object3D.lookAt aims +Z for non-Camera Groups, which would flip child cameras 180 deg.)
   */
  pointRigAt(target) {
    if (!this.cameraRig || !target) return;
    const eye = this.cameraRig.position;
    if (eye.distanceToSquared(target) < 1e-6) return;
    const dirZ = eye.clone().sub(target).normalize();
    if (Math.abs(dirZ.y) > 0.999) {
      this._lookAtUp.set(0, 0, -1);
    } else {
      this._lookAtUp.set(0, 1, 0);
    }
    this._lookAtMatrix.lookAt(eye, target, this._lookAtUp);
    this.cameraRig.quaternion.setFromRotationMatrix(this._lookAtMatrix);
  }

  /**
   * Smooth spline/arc flight to an arbitrary camera position & lookAt target (e.g. for AI Tracks).
   */
  flyToCustom(camPos, lookAtPos, duration = 2.0, onComplete = null, stageIndex = null) {
    if (typeof stageIndex === 'number' && stageIndex >= 0 && stageIndex < this.stages.length) {
      this.currentStageIndex = stageIndex;
    }
    const startCamPos = (this.cameraRig ? this.cameraRig.position : this.camera.position).clone();
    const startLook = this.currentLookAt.clone();
    const endCam = camPos instanceof THREE.Vector3 ? camPos.clone() : new THREE.Vector3(camPos.x || 0, camPos.y || 8, camPos.z || 24);
    const endLook = lookAtPos instanceof THREE.Vector3 ? lookAtPos.clone() : new THREE.Vector3(lookAtPos.x || 0, lookAtPos.y || 0, lookAtPos.z || 0);

    const midCam = startCamPos.clone().lerp(endCam, 0.5).add(new THREE.Vector3(0, Math.min(startCamPos.distanceTo(endCam) * 0.14, 8), 0));
    const midLook = startLook.clone().lerp(endLook, 0.5);

    this.travelCurve = new THREE.CatmullRomCurve3([startCamPos, midCam, endCam]);
    this.travelCurve.curveType = 'catmullrom';
    this.travelCurve.tension = 0.45;

    this.lookAtCurve = new THREE.CatmullRomCurve3([startLook, midLook, endLook]);
    this.lookAtCurve.curveType = 'catmullrom';
    this.lookAtCurve.tension = 0.45;

    this._customEndPos = endCam;
    this._customEndLook = endLook;
    this._flightCompleteHook = onComplete;

    this.transitionDuration = Math.max(0.4, duration);
    this.transitionProgress = 0;
    this.isTransitioning = true;
    this.enabled = true;
  }

  snapToCustom(camPos, lookAtPos, stageIndex = null) {
    if (typeof stageIndex === 'number' && stageIndex >= 0 && stageIndex < this.stages.length) {
      this.currentStageIndex = stageIndex;
    }
    const endCam = camPos instanceof THREE.Vector3 ? camPos.clone() : new THREE.Vector3(camPos.x || 0, camPos.y || 8, camPos.z || 24);
    const endLook = lookAtPos instanceof THREE.Vector3 ? lookAtPos.clone() : new THREE.Vector3(lookAtPos.x || 0, lookAtPos.y || 0, lookAtPos.z || 0);
    this.currentLookAt.copy(endLook);
    this.isTransitioning = false;
    this.transitionProgress = 1.0;
    this.travelCurve = null;
    this.lookAtCurve = null;
    this._customEndPos = null;
    this._customEndLook = null;
    this._flightCompleteHook = null;

    const offset = endCam.clone().sub(endLook);
    this.spherical.setFromVector3(offset);
    if (this.cameraRig) {
      this.cameraRig.position.copy(endCam);
      this.pointRigAt(endLook);
      this.camera.position.set(0, 0, 0);
      this.camera.rotation.set(0, 0, 0);
    } else {
      this.camera.position.copy(endCam);
      this.camera.lookAt(endLook);
    }
  }

  alignRigYawToTarget(eyePos, target) {
    if (!this.cameraRig || !eyePos || !target) return;
    const fwd = new THREE.Vector3().subVectors(target, eyePos);
    fwd.y = 0;
    if (fwd.lengthSq() > 0.001) {
      fwd.normalize();
      const yaw = Math.atan2(-fwd.x, -fwd.z);
      this.cameraRig.quaternion.setFromAxisAngle(this._yawAxis, yaw);
    } else {
      this.cameraRig.quaternion.identity();
    }
  }

  updateCameraFromSpherical() {
    if (this.isTransitioning) return;
    const offset = new THREE.Vector3().setFromSpherical(this.spherical);
    const targetPos = this.currentLookAt.clone().add(offset);

    if (this.cameraRig) {
      this.cameraRig.position.copy(targetPos);
      if (this.isVRCallback && this.isVRCallback()) {
        // Keep horizon flat (yaw-only) so orbiting in VR keeps the target centered in front.
        this.alignRigYawToTarget(targetPos, this.currentLookAt);
      } else {
        this.pointRigAt(this.currentLookAt);
        this.camera.position.set(0, 0, 0);
        this.camera.rotation.set(0, 0, 0);
      }
    } else {
      this.camera.position.copy(targetPos);
      this.camera.lookAt(this.currentLookAt);
    }
  }

  setStage(stageIndex, animated = true, customDuration = null, distanceOverride = null, directPath = false) {
    if (stageIndex < 0 || stageIndex >= this.stages.length) return;
    this.autoRotate360 = false; // Disable camera orbital spinning so camera stops moving once arrived

    const prevStageIndex = this.currentStageIndex;
    this.currentStageIndex = stageIndex;
    const stage = this.stages[stageIndex];
    const targetLook = this.getStageWorldPosition(stageIndex);

    const metadataDistance = stage.vrOffsetDist || (stage.cameraPos
      ? Math.hypot(
        stage.cameraPos.x - (stage.lookAt ? stage.lookAt.x : 0),
        stage.cameraPos.y - (stage.lookAt ? stage.lookAt.y : 0),
        stage.cameraPos.z - (stage.lookAt ? stage.lookAt.z : 0)
      )
      : 25);
    const requestedDistance = Number.isFinite(distanceOverride) ? distanceOverride : metadataDistance;
    const dist = THREE.MathUtils.clamp(requestedDistance, 5, 450);
    this._stageCameraDistance = dist;
    this._customEndPos = null;
    this._customEndLook = null;
    this._flightCompleteHook = null;
    
    // Position directly in front of the target along the +Z axis so default forward gaze (-Z) looks straight at the object!
    this.spherical.set(Math.max(5, dist), Math.PI * 0.5, 0);
    const finalTargetPos = targetLook.clone().add(new THREE.Vector3(0, 0, dist));

    if (animated && prevStageIndex !== stageIndex) {
      const startCamPos = (this.cameraRig ? this.cameraRig.position : this.camera.position).clone();
      const startLook = this.currentLookAt.clone();

      const numSteps = Math.abs(stageIndex - prevStageIndex);
      const stepDir = stageIndex > prevStageIndex ? 1 : -1;

      const pathPoints = [startCamPos];
      const lookPoints = [startLook];

      if (numSteps > 1 && !directPath) {
        // Multi-stage journey (e.g. 1 to 8): Travel through each intermediate object in sequence!
        for (let i = prevStageIndex + stepDir; i !== stageIndex; i += stepDir) {
          const interStage = this.stages[i];
          const interCenter = this.getStageWorldPosition(i);
          const interDist = interStage.vrOffsetDist || (interStage.cameraPos ? Math.hypot(interStage.cameraPos.x - (interStage.lookAt ? interStage.lookAt.x : 0), interStage.cameraPos.z - (interStage.lookAt ? interStage.lookAt.z : 0)) : 22);

          // Flyby camera position: placed in front and slightly elevated so the intermediate object flies right past the user's forward view!
          const flybyPos = interCenter.clone().add(new THREE.Vector3(0, interDist * 0.18, interDist * 0.95));
          pathPoints.push(flybyPos);
          lookPoints.push(interCenter.clone());
        }
      } else {
        // Adjacent step (e.g. 1 to 2): smooth elevated arc
        const midCenter = startLook.clone().lerp(targetLook, 0.5);
        const midDist = startCamPos.distanceTo(finalTargetPos);
        const arcPos = startCamPos.clone().lerp(finalTargetPos, 0.5).add(new THREE.Vector3(0, Math.min(midDist * 0.16, 10), 0));
        pathPoints.push(arcPos);
        lookPoints.push(midCenter);
      }

      pathPoints.push(finalTargetPos);
      lookPoints.push(targetLook.clone());

      this.travelCurve = new THREE.CatmullRomCurve3(pathPoints);
      this.travelCurve.curveType = 'catmullrom';
      this.travelCurve.tension = 0.45;

      this.lookAtCurve = new THREE.CatmullRomCurve3(lookPoints);
      this.lookAtCurve.curveType = 'catmullrom';
      this.lookAtCurve.tension = 0.45;

      this.transitionDuration = customDuration || Math.min(8.0, Math.max(2.4, 1.8 + numSteps * 0.75));
      this.transitionProgress = 0;
      this.isTransitioning = true;
    } else {
      // Immediate placement or same-stage re-centering
      this.currentLookAt.copy(targetLook);
      if (this.cameraRig) {
        this.cameraRig.position.copy(finalTargetPos);
        this.cameraRig.quaternion.identity();
      } else {
        this.camera.position.copy(finalTargetPos);
        this.camera.lookAt(this.currentLookAt);
      }
      this.isTransitioning = false;
      this.transitionProgress = 1.0;
      this.travelCurve = null;
      this.lookAtCurve = null;
    }
  }

  applyRemoteInput(input) {
    if (input.type === 'drag') {
      if (this.isGizmoActiveCallback && this.isGizmoActiveCallback()) {
        return;
      }
      this.spherical.theta -= input.dx * 0.008;
      this.spherical.phi = Math.max(0.02, Math.min(Math.PI - 0.02, this.spherical.phi - input.dy * 0.008));
      this.updateCameraFromSpherical();
    } else if (input.type === 'pan') {
      this.panCamera(input.dx * 0.12, input.dy * 0.12);
    } else if (input.type === 'wheel') {
      this.zoomCamera(input.dy * 0.05);
    } else if (input.type === 'cameraSide') {
      this.setCameraSideView(input.side);
    } else if (input.type === 'teleport') {
      this.setStage(input.stageIndex, true);
    } else if (input.type === 'rotateModel') {
      this.startRotatingCurrentModel();
    } else if (input.type === 'stopRotateModel') {
      this.stopRotatingModel();
    } else if (input.type === 'reset') {
      this.setStage(0, true);
    }
  }

  update(delta) {
    // AI Tracks: AIMouseController owns the camera entirely — stay fully dormant
    // (keyboard pans, auto-turntable, flight interpolation) while disabled.
    if (!this.enabled) return;

    // 1. Auto Turntable 360° continuous rotation
    if (this.autoRotate360 && !this.isDragging && !this.isRightDragging) {
      this.spherical.theta += delta * 0.35;
      this.updateCameraFromSpherical();
    }

    // 2. Keyboard Arrow Keys & WASD Screen Panning (Works in Desktop and VR)
    const activeCamera = this.camera;
    const panSpeed = 45.0 * delta * (this.spherical.radius * 0.04);
    let panned = false;

    if (this.keysPressed['ArrowLeft'] || this.keysPressed['KeyA']) {
      activeCamera.getWorldQuaternion(this._worldQuat);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this._worldQuat);
      right.y = 0;
      if (right.lengthSq() > 1e-6) right.normalize();
      this.currentLookAt.addScaledVector(right, -panSpeed);
      panned = true;
    }
    if (this.keysPressed['ArrowRight'] || this.keysPressed['KeyD']) {
      activeCamera.getWorldQuaternion(this._worldQuat);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this._worldQuat);
      right.y = 0;
      if (right.lengthSq() > 1e-6) right.normalize();
      this.currentLookAt.addScaledVector(right, panSpeed);
      panned = true;
    }
    if (this.keysPressed['ArrowUp'] || this.keysPressed['KeyW']) {
      activeCamera.getWorldQuaternion(this._worldQuat);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this._worldQuat);
      this.currentLookAt.addScaledVector(up, panSpeed);
      panned = true;
    }
    if (this.keysPressed['ArrowDown'] || this.keysPressed['KeyS']) {
      activeCamera.getWorldQuaternion(this._worldQuat);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this._worldQuat);
      this.currentLookAt.addScaledVector(up, -panSpeed);
      panned = true;
    }

    // 3. Keyboard Smooth Zoom (Z zooms in, X zooms out, Q/E, Equal/Minus, PageUp/PageDown)
    const zoomSpeed = 35.0 * delta;
    if (this.keysPressed['KeyZ'] || this.keysPressed['KeyQ'] || this.keysPressed['Equal'] || this.keysPressed['NumpadAdd'] || this.keysPressed['PageUp']) {
      this.zoomCamera(-zoomSpeed);
    }
    if (this.keysPressed['KeyX'] || this.keysPressed['KeyE'] || this.keysPressed['Minus'] || this.keysPressed['NumpadSubtract'] || this.keysPressed['PageDown']) {
      this.zoomCamera(zoomSpeed);
    }

    // 4. Keyboard 360° Orbit Rotation (J/L for yaw, I/K for pitch)
    const orbitSpeed = 1.6 * delta;
    if (this.keysPressed['KeyJ']) {
      this.spherical.theta += orbitSpeed;
      this.updateCameraFromSpherical();
    }
    if (this.keysPressed['KeyL'] && !this.keysPressed['ControlLeft']) {
      this.spherical.theta -= orbitSpeed;
      this.updateCameraFromSpherical();
    }
    if (this.keysPressed['KeyI']) {
      this.spherical.phi = Math.max(0.02, this.spherical.phi - orbitSpeed);
      this.updateCameraFromSpherical();
    }
    if (this.keysPressed['KeyK']) {
      this.spherical.phi = Math.min(Math.PI - 0.02, this.spherical.phi + orbitSpeed);
      this.updateCameraFromSpherical();
    }

    if (this.isTransitioning) {
      this.transitionProgress += delta / this.transitionDuration;

      if (this.transitionProgress >= 1.0) {
        this.transitionProgress = 1.0;
        this.isTransitioning = false;
      }

      // Smooth Quintic Ease-In-Out
      const t = this.transitionProgress;
      const ease = t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

      if (this.travelCurve && this.lookAtCurve) {
        const currentPos = this.travelCurve.getPoint(ease);
        const currentLook = this.lookAtCurve.getPoint(ease);
        this.currentLookAt.copy(currentLook);

        if (this.cameraRig) {
          this.cameraRig.position.copy(currentPos);
          if (this.isVRCallback && this.isVRCallback()) {
            // In VR mode: align camera rig heading along flight direction / lookAt
            // As ease approaches 1.0, currentPos -> finalTargetPos on +Z, so fwd -> (0, 0, -1) -> identity quaternion!
            const fwd = new THREE.Vector3().subVectors(currentLook, currentPos);
            fwd.y = 0;
            if (fwd.lengthSq() > 0.001) {
              fwd.normalize();
              const yaw = Math.atan2(-fwd.x, -fwd.z);
              this.cameraRig.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
            } else {
              this.cameraRig.quaternion.identity();
            }
          } else {
            this.pointRigAt(this.currentLookAt);
            this.camera.position.set(0, 0, 0);
            this.camera.rotation.set(0, 0, 0);
          }
        } else {
          this.camera.position.copy(currentPos);
          this.camera.lookAt(this.currentLookAt);
        }
      } else {
        const dynamicTarget = this.getTargetWorldPosition();
        this.targetLookAt.copy(dynamicTarget);
        this.currentLookAt.lerpVectors(this.startLookAt, this.targetLookAt, ease);

        if (this.cameraRig) {
          this.cameraRig.position.lerpVectors(this.startPos, this.targetPos, ease);
          if (this.isVRCallback && this.isVRCallback()) {
            this.cameraRig.quaternion.identity();
          } else {
            this.pointRigAt(this.currentLookAt);
            this.camera.position.set(0, 0, 0);
            this.camera.rotation.set(0, 0, 0);
          }
        } else {
          this.camera.position.lerpVectors(this.startPos, this.targetPos, ease);
          this.camera.lookAt(this.currentLookAt);
        }
      }

      if (!this.isTransitioning) {
        if (this._customEndPos && this._customEndLook) {
          this.snapToCustom(this._customEndPos, this._customEndLook);
          const hook = this._flightCompleteHook;
          this._flightCompleteHook = null;
          if (hook) hook(this.currentStageIndex);
        } else {
          // Flight completed: arrive precisely in front of target along +Z axis
          const targetLook = this.getTargetWorldPosition();
          this.currentLookAt.copy(targetLook);
          const stage = this.stages[this.currentStageIndex];
          const metadataDistance = stage.vrOffsetDist || (stage.cameraPos
            ? Math.hypot(
              stage.cameraPos.x - (stage.lookAt ? stage.lookAt.x : 0),
              stage.cameraPos.y - (stage.lookAt ? stage.lookAt.y : 0),
              stage.cameraPos.z - (stage.lookAt ? stage.lookAt.z : 0)
            )
            : 25);
          const dist = THREE.MathUtils.clamp(this._stageCameraDistance || metadataDistance, 5, 450);
          const frontPos = targetLook.clone().add(new THREE.Vector3(0, 0, dist));

          if (this.cameraRig) {
            this.cameraRig.position.copy(frontPos);
            this.cameraRig.quaternion.identity();
          } else {
            this.camera.position.copy(frontPos);
            this.camera.lookAt(targetLook);
          }

          this.spherical.set(dist, Math.PI * 0.5, 0);
          this.travelCurve = null;
          this.lookAtCurve = null;

          if (this.onTransitionCompleteCallback) {
            this.onTransitionCompleteCallback(this.currentStageIndex);
          }
        }
      }
    } else {
      // Dynamic live target tracking (unless user manually panned away or is dragging)
      if (!panned && !this.isRightDragging && !this._xrPanActive) {
        const targetPos = this.getTargetWorldPosition();
        this.currentLookAt.lerp(targetPos, Math.min(1.0, delta * 6.0));
      }

      this.updateCameraFromSpherical();
    }
    this._xrPanActive = false;
  }
}
