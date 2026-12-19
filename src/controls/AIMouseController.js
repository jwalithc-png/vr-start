import * as THREE from 'three';

/**
 * AIMouseController — Dedicated mouse camera controller for AI-generated tracks.
 *
 * Active ONLY when the mounted module has `isAITrack === true`.
 * Prebuilt tracks keep using NavigationController untouched.
 *
 * Features:
 *  - Left-drag: 360° orbit around the active stage (full yaw, clamped pitch)
 *  - Right / middle-drag: screen-space pan
 *  - Scroll wheel: dolly zoom with safe bounds derived from the stage bounding box
 *  - Hover raycast on meshes tagged `userData.aiPartName`:
 *      emissive glow highlight + floating DOM tooltip + click -> onPartClick(mesh)
 *  - Double-click: recompute safe orbit/zoom bounds from the stage group's Box3
 *  - `flyTo()` CatmullRomCurve3 spline flights for auto-presentation & stage jumps
 *  - Gentle auto-orbit during presentation mode
 */
export class AIMouseController {
  constructor(camera, cameraRig, domElement, options = {}) {
    this.camera = camera;
    this.cameraRig = cameraRig || null;
    this.domElement = domElement;
    this.isVRCallback = options.isVRCallback || (() => false);
    this.onPartClick = options.onPartClick || (() => {});
    this.isGizmoActive = options.isGizmoActive || (() => false);

    this.enabled = false;

    // Orbit state (spherical around currentLookAt)
    this.spherical = new THREE.Spherical(20, Math.PI * 0.42, 0);
    this.currentLookAt = new THREE.Vector3();
    this.isDragging = false;
    this.isRightDragging = false;
    this.isPanning = false;
    this.dragMoved = false;
    this.previousMousePosition = { x: 0, y: 0 };

    // Safe orbit/zoom bounds derived from the active stage bounding box
    this.minRadius = 4;
    this.maxRadius = 80;
    this.boundingRadius = 10;

    // Gentle presentation orbit
    this.autoOrbit = false;
    this.autoOrbitSpeed = 0.25; // radians / second

    // Spline flight
    this.isFlying = false;
    this.flightCurve = null;
    this.flightLookCurve = null;
    this.flightProgress = 0;
    this.flightDuration = 2.5;
    this.onFlightComplete = null;

    // Raycasting / hover
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.hoveredMesh = null;
    this.hoveredOriginalEmissive = null;
    this.highlightTargets = [];
    this.currentStageGroup = null;
    this.focusOffset = new THREE.Vector3();
    this._lastRaycastTime = 0;
    this._pointerPixel = { x: 0, y: 0 };

    this._initTooltip();
    this._initEventListeners();
  }

  // ── Public API ────────────────────────────────────────────────────────────

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.clearHover();
      this.autoOrbit = false;
      this.isFlying = false;
    }
  }

  /**
   * Point the controller at a stage group. Computes a safe orbit distance and
   * zoom bounds from its world-space bounding box.
   * @param {THREE.Object3D} group  stage root group (already positioned in scene)
   * @param {THREE.Vector3|Array} focusOffset  lookAt offset relative to group origin
   */
  setStageTarget(group, focusOffset) {
    this.currentStageGroup = group || null;
    if (focusOffset) {
      if (Array.isArray(focusOffset)) this.focusOffset.set(focusOffset[0], focusOffset[1], focusOffset[2]);
      else this.focusOffset.copy(focusOffset);
    } else {
      this.focusOffset.set(0, 0, 0);
    }
    this.computeSafeBounds();
    this.autoOrbit = false;
  }

  /** Recompute orbit distance + zoom limits from the stage group's Box3. */
  computeSafeBounds() {
    const group = this.currentStageGroup;
    if (!group) return;
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    if (box.isEmpty()) {
      this.boundingRadius = 10;
      this.minRadius = 4;
      this.maxRadius = 80;
      return;
    }
    const sphere = new THREE.Sphere();
    box.getBoundingSphere(sphere);
    const r = Math.max(1, sphere.radius);
    this.boundingRadius = r;
    this.minRadius = Math.max(1.5, r * 0.55);
    this.maxRadius = Math.max(this.minRadius + 6, r * 6.5);
    // Keep the current radius inside the new bounds without snapping the camera.
    this.spherical.radius = THREE.MathUtils.clamp(this.spherical.radius, this.minRadius, this.maxRadius);
  }

  /** World-space lookAt target of the active stage (group origin + focus offset). */
  getTargetWorldPosition() {
    const pos = new THREE.Vector3();
    if (this.currentStageGroup) {
      this.currentStageGroup.getWorldPosition(pos);
    }
    return pos.add(this.focusOffset);
  }

  /** Snap camera in front of the stage target at a safe distance (no animation). */
  snapToStage(animatedRadius) {
    const target = this.getTargetWorldPosition();
    this.currentLookAt.copy(target);
    if (animatedRadius) {
      this.spherical.radius = THREE.MathUtils.clamp(this.boundingRadius * 2.4, this.minRadius, this.maxRadius);
    }
    this.spherical.phi = THREE.MathUtils.clamp(this.spherical.phi, 0.05, Math.PI - 0.05);
    this._applySpherical();
  }

  /**
   * Fly the camera along a CatmullRom spline to a new stage target.
   * @param {THREE.Object3D|null} nextGroup  destination stage group (null = stay)
   * @param {Array|null} focusOffset
   * @param {number} duration  seconds
   */
  flyTo(nextGroup, focusOffset, duration = 2.6, onComplete = null) {
    if (nextGroup) {
      this.currentStageGroup = nextGroup;
      if (focusOffset) {
        if (Array.isArray(focusOffset)) this.focusOffset.set(focusOffset[0], focusOffset[1], focusOffset[2]);
        else this.focusOffset.copy(focusOffset);
      }
      this.computeSafeBounds();
    }
    const endLook = this.getTargetWorldPosition();
    const dist = THREE.MathUtils.clamp(this.boundingRadius * 2.4, this.minRadius, this.maxRadius);
    const endPos = endLook.clone().add(new THREE.Vector3(0, dist * 0.25, dist));
    this.flyToPose(endPos, endLook, duration, onComplete);
  }

  /** Fly to an explicit camera pose along a CatmullRom spline (cinematic arc). */
  flyToPose(endPos, endLook, duration = 2.6, onComplete = null) {
    const startPos = (this.cameraRig ? this.cameraRig.position : this.camera.position).clone();
    const startLook = this.currentLookAt.clone();

    // Elevated arc through the midpoint for a cinematic glide
    const mid = startLook.clone().lerp(endLook, 0.5);
    const arcLift = Math.min(startPos.distanceTo(endPos) * 0.16, 12) + 2;
    const midPos = startPos.clone().lerp(endPos, 0.5).add(new THREE.Vector3(0, arcLift, 0));

    this.flightCurve = new THREE.CatmullRomCurve3([startPos, midPos, endPos]);
    this.flightCurve.curveType = 'catmullrom';
    this.flightCurve.tension = 0.45;
    this.flightLookCurve = new THREE.CatmullRomCurve3([startLook, mid, endLook.clone()]);
    this.flightLookCurve.curveType = 'catmullrom';
    this.flightLookCurve.tension = 0.45;

    this.flightDuration = Math.max(0.4, duration);
    this.flightProgress = 0;
    this.isFlying = true;
    this.autoOrbit = false;
    this.onFlightComplete = onComplete || null;
  }

  /** Instant camera side-view preset (front/back/left/right/top/bottom/iso). */
  setSideView(sideName) {
    if (!this.enabled || !this.currentStageGroup) return;
    const target = this.getTargetWorldPosition();
    const r = Math.max(6, this.boundingRadius * 2.4);
    let offset = new THREE.Vector3(0, r * 0.2, r);
    switch (String(sideName || '').toLowerCase()) {
      case 'front': offset.set(0, r * 0.2, r); break;
      case 'back': offset.set(0, r * 0.2, -r); break;
      case 'left': offset.set(-r, r * 0.2, 0); break;
      case 'right': offset.set(r, r * 0.2, 0); break;
      case 'top': offset.set(0, r * 1.25, 0.01); break;
      case 'bottom': offset.set(0, -r * 1.25, 0.01); break;
      case 'iso': offset.set(r * 0.7, r * 0.6, r * 0.7); break;
      default: offset.set(0, r * 0.2, r);
    }
    this.flyToPose(target.clone().add(offset), target, 1.6);
  }

  /** Smoothly zoom within the safe bounds (used by wheel + remote input). */
  zoomBy(delta) {
    this.spherical.radius = THREE.MathUtils.clamp(
      this.spherical.radius + delta * this.boundingRadius * 0.12,
      this.minRadius,
      this.maxRadius
    );
    this._applySpherical();
  }

  panBy(deltaX, deltaY) {
    const cam = this._activeCamera();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    right.y = 0;
    if (right.lengthSq() > 0.0001) right.normalize();
    const scale = this.spherical.radius * 0.0016;
    this.currentLookAt.addScaledVector(right, deltaX * scale * 60);
    this.currentLookAt.addScaledVector(up, deltaY * scale * 60);
    this._applySpherical();
  }

  /** Remote-control (mobile relay) drag/pan/wheel adapter. */
  applyRemoteInput(input) {
    if (!this.enabled) return;
    if (input.type === 'drag') {
      this.spherical.theta -= input.dx * 0.008;
      this.spherical.phi = THREE.MathUtils.clamp(this.spherical.phi - input.dy * 0.008, 0.02, Math.PI - 0.02);
      this._applySpherical();
    } else if (input.type === 'pan') {
      this.panBy(input.dx * 0.5, input.dy * 0.5);
    } else if (input.type === 'wheel') {
      this.zoomBy(input.dy * 0.4);
    }
  }

  /** Collect every mesh inside a group that carries userData.aiPartName. */
  collectHighlightTargets(group) {
    this.highlightTargets = [];
    if (!group) return;
    group.traverse((obj) => {
      if (obj.isMesh && obj.userData && obj.userData.aiPartName) {
        this.highlightTargets.push(obj);
      }
    });
  }

  // ── Internals ─────────────────────────────────────────────────────────────

  _activeCamera() {
    return this.camera;
  }

  _applySpherical() {
    if (this.isFlying) return;
    const offset = new THREE.Vector3().setFromSpherical(this.spherical);
    const targetPos = this.currentLookAt.clone().add(offset);
    if (this.cameraRig) {
      this.cameraRig.position.copy(targetPos);
      if (this.isVRCallback() && this.isVRCallback()) {
        this.cameraRig.quaternion.identity();
      } else {
        this.cameraRig.lookAt(this.currentLookAt);
        this.camera.position.set(0, 0, 0);
        this.camera.rotation.set(0, 0, 0);
      }
    } else {
      this.camera.position.copy(targetPos);
      this.camera.lookAt(this.currentLookAt);
    }
  }

  _initTooltip() {
    if (document.getElementById('ai-part-tooltip')) return;
    const style = document.createElement('style');
    style.textContent = `
      #ai-part-tooltip {
        position: fixed;
        pointer-events: none;
        z-index: 99999;
        display: none;
        padding: 6px 12px;
        border-radius: 10px;
        background: rgba(8, 15, 32, 0.82);
        border: 1px solid rgba(103, 232, 249, 0.55);
        box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45), 0 0 12px rgba(103, 232, 249, 0.25);
        color: #e6f7ff;
        font: 600 13px/1.3 'Segoe UI', system-ui, sans-serif;
        letter-spacing: 0.02em;
        backdrop-filter: blur(8px);
        white-space: nowrap;
        transform: translate(-50%, calc(-100% - 14px));
      }
      #ai-part-tooltip::after {
        content: '';
        position: absolute;
        left: 50%;
        bottom: -5px;
        transform: translateX(-50%);
        border-left: 5px solid transparent;
        border-right: 5px solid transparent;
        border-top: 5px solid rgba(103, 232, 249, 0.55);
      }
    `;
    document.head.appendChild(style);
    const tip = document.createElement('div');
    tip.id = 'ai-part-tooltip';
    document.body.appendChild(tip);
    this.tooltip = tip;
  }

  _initEventListeners() {
    this._onMouseDown = (e) => {
      if (!this.enabled) return;
      if (e.target.closest('button, input, select, a, textarea, .hud-controls-panel, .help-card, .scientific-panel, .ai-modal')) return;
      if (this.isGizmoActive()) return;
      this.dragMoved = false;
      this.previousMousePosition = { x: e.clientX, y: e.clientY };
      if (e.button === 0) this.isDragging = true;
      else if (e.button === 1 || e.button === 2) this.isRightDragging = true;
    };

    this._onMouseMove = (e) => {
      if (!this.enabled) return;
      this._pointerPixel = { x: e.clientX, y: e.clientY };
      const deltaX = e.clientX - this.previousMousePosition.x;
      const deltaY = e.clientY - this.previousMousePosition.y;
      this.previousMousePosition = { x: e.clientX, y: e.clientY };
      if (Math.abs(deltaX) + Math.abs(deltaY) > 2) this.dragMoved = true;

      if (this.isDragging) {
        this.autoOrbit = false;
        this.spherical.theta -= deltaX * 0.0055;
        this.spherical.phi = THREE.MathUtils.clamp(this.spherical.phi - deltaY * 0.0055, 0.02, Math.PI - 0.02);
        this._applySpherical();
      } else if (this.isRightDragging) {
        this.panBy(-deltaX, deltaY);
      } else if (!this.isPanning) {
        // Throttled hover raycast (~30Hz)
        const now = performance.now();
        if (now - this._lastRaycastTime > 33) {
          this._lastRaycastTime = now;
          this._updateHover(e.clientX, e.clientY);
        }
      }
    };

    this._onMouseUp = (e) => {
      if (e.button === 0) {
        if (this.isDragging && !this.dragMoved && this.enabled && !this.isGizmoActive()) {
          this._handleClick(e.clientX, e.clientY);
        }
        this.isDragging = false;
      }
      if (e.button === 1 || e.button === 2) this.isRightDragging = false;
    };

    this._onWheel = (e) => {
      if (!this.enabled) return;
      if (e.target.closest('.help-body, .panel-body, .ai-modal')) return;
      e.preventDefault();
      this.zoomBy(e.deltaY * 0.05);
    };

    this._onDblClick = (e) => {
      if (!this.enabled) return;
      if (e.target.closest('button, input, select, a, .ai-modal')) return;
      // Recompute safe orbit/zoom bounds from the current stage group
      this.computeSafeBounds();
      this.spherical.radius = THREE.MathUtils.clamp(this.boundingRadius * 2.4, this.minRadius, this.maxRadius);
      this._applySpherical();
    };

    this._onPointerLeave = () => this.clearHover();

    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('wheel', this._onWheel, { passive: false });
    window.addEventListener('dblclick', this._onDblClick);
    this.domElement.addEventListener('pointerleave', this._onPointerLeave);
  }

  _updateHover(clientX, clientY) {
    if (!this.enabled || this.isFlying || this.isDragging || this.isRightDragging) return;
    if (!this.camera || !this.currentStageGroup) return;

    this.pointer.x = (clientX / window.innerWidth) * 2 - 1;
    this.pointer.y = -(clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this._activeCamera());

    const hits = this.raycaster.intersectObjects(this.highlightTargets, false);
    const mesh = hits.length > 0 ? hits[0].object : null;

    if (mesh === this.hoveredMesh) {
      if (mesh && this.tooltip) {
        this.tooltip.style.left = `${clientX}px`;
        this.tooltip.style.top = `${clientY}px`;
      }
      return;
    }

    this.clearHover();
    if (mesh) {
      this.hoveredMesh = mesh;
      this._saveEmissive(mesh);
      this._setEmissive(mesh, 0.55, 0x67e8f9);
      if (this.tooltip) {
        this.tooltip.textContent = mesh.userData.aiPartName;
        this.tooltip.style.display = 'block';
        this.tooltip.style.left = `${clientX}px`;
        this.tooltip.style.top = `${clientY}px`;
      }
      document.body.style.cursor = 'pointer';
    }
  }

  _saveEmissive(mesh) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    this.hoveredOriginalEmissive = mats.map((m) => (m && m.emissive !== undefined
      ? { material: m, color: m.emissive.getHex(), intensity: m.emissiveIntensity }
      : null)).filter(Boolean);
  }

  _setEmissive(mesh, intensity, colorHex) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      if (m && m.emissive !== undefined) {
        m.emissive.setHex(colorHex);
        m.emissiveIntensity = intensity;
      }
    });
  }

  clearHover() {
    if (this.hoveredOriginalEmissive) {
      this.hoveredOriginalEmissive.forEach(({ material, color, intensity }) => {
        if (material && material.emissive !== undefined) {
          material.emissive.setHex(color);
          material.emissiveIntensity = intensity;
        }
      });
      this.hoveredOriginalEmissive = null;
    }
    this.hoveredMesh = null;
    if (this.tooltip) this.tooltip.style.display = 'none';
    document.body.style.cursor = 'default';
  }

  _handleClick(clientX, clientY) {
    if (!this.currentStageGroup || this.highlightTargets.length === 0) return;
    this.pointer.x = (clientX / window.innerWidth) * 2 - 1;
    this.pointer.y = -(clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this._activeCamera());
    const hits = this.raycaster.intersectObjects(this.highlightTargets, false);
    if (hits.length === 0) return;
    const mesh = hits[0].object;
    if (mesh.userData && mesh.userData.aiPartName) {
      this.onPartClick(mesh);
    }
  }

  // ── Frame update ──────────────────────────────────────────────────────────

  update(delta) {
    if (!this.enabled) return;

    // Spline flight
    if (this.isFlying) {
      this.flightProgress += delta / this.flightDuration;
      const t = THREE.MathUtils.clamp(this.flightProgress, 0, 1);
      const ease = t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
      const pos = this.flightCurve.getPoint(ease);
      const look = this.flightLookCurve.getPoint(ease);
      this.currentLookAt.copy(look);
      if (this.cameraRig) {
        this.cameraRig.position.copy(pos);
        if (this.isVRCallback() && this.isVRCallback()) {
          const fwd = new THREE.Vector3().subVectors(look, pos);
          fwd.y = 0;
          if (fwd.lengthSq() > 0.001) {
            fwd.normalize();
            this.cameraRig.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-fwd.x, -fwd.z));
          } else {
            this.cameraRig.quaternion.identity();
          }
        } else {
          this.cameraRig.lookAt(this.currentLookAt);
          this.camera.position.set(0, 0, 0);
          this.camera.rotation.set(0, 0, 0);
        }
      } else {
        this.camera.position.copy(pos);
        this.camera.lookAt(this.currentLookAt);
      }

      if (this.flightProgress >= 1.0) {
        this.isFlying = false;
        this.flightCurve = null;
        this.flightLookCurve = null;
        // Re-seed spherical from arrival pose so orbit continues seamlessly
        const offset = new THREE.Vector3().subVectors(
          this.cameraRig ? this.cameraRig.position : this.camera.position,
          this.currentLookAt
        );
        this.spherical.setFromVector3(offset);
        const cb = this.onFlightComplete;
        this.onFlightComplete = null;
        if (cb) cb();
      }
      return;
    }

    // Gentle presentation orbit
    if (this.autoOrbit && !this.isDragging && !this.isRightDragging) {
      this.spherical.theta += delta * this.autoOrbitSpeed;
      this._applySpherical();
    }
  }

  dispose() {
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('dblclick', this._onDblClick);
    if (this.domElement) this.domElement.removeEventListener('pointerleave', this._onPointerLeave);
    this.clearHover();
    if (this.tooltip && this.tooltip.parentNode) this.tooltip.parentNode.removeChild(this.tooltip);
    this.enabled = false;
  }
}