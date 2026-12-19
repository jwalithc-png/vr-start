import * as THREE from 'three';

/**
 * WebXR Session & VR Controller Manager
 * Handles immersive-vr lifecycle, stereoscopic hardware rendering,
 * controller rays, and session state changes.
 */
export class WebXRManager {
  constructor(renderer, scene, cameraRig, onSessionStateChange, onFallbackVR, onControllerInput = null) {
    this.renderer = renderer;
    this.scene = scene;
    this.cameraRig = cameraRig;
    this.onSessionStateChange = onSessionStateChange;
    this.onFallbackVR = onFallbackVR;
    this.onControllerInput = onControllerInput;

    this.isVR = false;
    this.activeSession = null;
    this.isRequestingSession = false;
    this.controllers = [];
    this.controllerGrips = [];

    this.initXR();
  }

  initXR() {
    if (this.renderer && this.renderer.xr) {
      this.renderer.xr.enabled = true;

      // Listen to session events
      this.renderer.xr.addEventListener('sessionstart', () => {
        this.isVR = true;
        this.activeSession = this.renderer.xr.getSession?.() || this.activeSession;
        if (this.onSessionStateChange) this.onSessionStateChange(true);
      });

      this.renderer.xr.addEventListener('sessionend', () => {
        this.isVR = false;
        this.activeSession = null;
        for (const controller of this.controllers) {
          controller.userData.inputSource = null;
          if (controller.userData.rayLine) {
            controller.userData.rayLine.scale.z = 1;
            controller.userData.rayLine.material?.color?.setHex(0x4ade80);
          }
          if (controller.userData.hitDot) {
            controller.userData.hitDot.visible = false;
          }
        }
        if (this.onSessionStateChange) this.onSessionStateChange(false);
      });

      this.setupControllers();
    }
  }

  setupControllers() {
    if (!this.renderer || !this.renderer.xr) return;

    for (let i = 0; i < 2; i++) {
      const controller = this.renderer.xr.getController(i);
      this.cameraRig.add(controller);
      this.controllers.push(controller);
      controller.userData.controllerIndex = i;
      controller.addEventListener('connected', (event) => {
        controller.userData.inputSource = event.data || null;
      });
      controller.addEventListener('disconnected', () => {
        controller.userData.inputSource = null;
        if (controller.userData.rayLine) {
          controller.userData.rayLine.scale.z = 1;
          controller.userData.rayLine.material?.color?.setHex(0x4ade80);
        }
        if (controller.userData.hitDot) {
          controller.userData.hitDot.visible = false;
        }
      });
      controller.addEventListener('selectstart', () => {
        controller.userData.isSelecting = true;
        controller.userData.rayLine?.material?.color?.setHex(0xfef08a);
      });
      controller.addEventListener('selectend', () => {
        controller.userData.isSelecting = false;
        controller.userData.rayLine?.material?.color?.setHex(0x4ade80);
      });
      controller.addEventListener('select', (event) => {
        if (this.onControllerInput) {
          this.onControllerInput({
            type: 'select',
            controller,
            controllerIndex: i,
            inputSource: event.data || controller.userData.inputSource || null
          });
        }
      });

      // Laser pointer ray geometry (unit length 4m along -Z; scaled dynamically on hit)
      const rayGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, -4)
      ]);
      const rayMat = new THREE.LineBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0.78
      });
      const line = new THREE.Line(rayGeo, rayMat);
      controller.add(line);
      controller.userData.rayLine = line;

      // Hit-point reticle dot at the end of the VR controller laser
      const dotGeo = new THREE.SphereGeometry(0.014, 12, 12);
      const dotMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        depthTest: false,
        transparent: true,
        opacity: 0.96
      });
      const hitDot = new THREE.Mesh(dotGeo, dotMat);
      hitDot.renderOrder = 10005;
      hitDot.visible = false;
      controller.add(hitDot);
      controller.userData.hitDot = hitDot;

      // Controller grip mesh (hand tracker proxy)
      const grip = this.renderer.xr.getControllerGrip(i);
      const gripGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8);
      const gripMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
      const gripMesh = new THREE.Mesh(gripGeo, gripMat);
      gripMesh.rotation.x = Math.PI * 0.5;
      grip.add(gripMesh);
      this.cameraRig.add(grip);
      this.controllerGrips.push(grip);
    }
  }

  async exitVR() {
    const session = this.renderer?.xr?.getSession?.() || this.activeSession;
    if (session && typeof session.end === 'function') {
      try {
        await session.end();
      } catch (err) {
        console.warn('Error ending WebXR session:', err);
      }
    }
  }

  async enterVR() {
    if (this.isVR || this.renderer?.xr?.isPresenting) {
      await this.exitVR();
      return;
    }
    if (this.isRequestingSession) return;

    if (!navigator.xr) {
      if (this.onFallbackVR) {
        this.onFallbackVR();
      }
      return;
    }

    this.isRequestingSession = true;
    let session = null;
    try {
      const supported = await navigator.xr.isSessionSupported('immersive-vr');
      if (!supported) {
        if (this.onFallbackVR) {
          this.onFallbackVR();
        }
        return;
      }

      session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'local', 'bounded-floor', 'hand-tracking']
      });
      this.activeSession = session;

      const refSpaces = ['local-floor', 'local', 'viewer'];
      let attached = false;
      let lastErr = null;
      for (const refSpace of refSpaces) {
        try {
          this.renderer.xr.setReferenceSpaceType(refSpace);
          await this.renderer.xr.setSession(session);
          attached = true;
          break;
        } catch (err) {
          lastErr = err;
        }
      }
      if (!attached) {
        throw lastErr || new Error('No supported WebXR reference space available.');
      }
    } catch (err) {
      if (session && typeof session.end === 'function') {
        await session.end().catch(() => {});
      }
      this.activeSession = null;
      console.warn('Could not start native WebXR session, falling back to Dual-Screen VR:', err);
      if (this.onFallbackVR) {
        this.onFallbackVR();
      }
    } finally {
      this.isRequestingSession = false;
    }
  }

  update(delta, frame = null) {
    if (!this.isVR || !this.onControllerInput) return;
    const session = frame?.session || this.renderer?.xr?.getSession?.();
    const sources = session?.inputSources || [];
    for (const inputSource of sources) {
      const gamepad = inputSource.gamepad;
      if (!gamepad || !['left', 'right'].includes(inputSource.handedness)) continue;

      const axes = gamepad.axes || [];
      let ax = axes[0] || 0;
      let ay = axes[1] || 0;
      if (axes.length >= 4) {
        const stickX = axes[2] || 0;
        const stickY = axes[3] || 0;
        if (Math.abs(stickX) > 0.05 || Math.abs(stickY) > 0.05) {
          ax = stickX;
          ay = stickY;
        }
      }
      this.onControllerInput({
        type: 'axes',
        handedness: inputSource.handedness,
        axes: [ax, ay],
        delta,
        inputSource
      });
    }
  }

  getIsVR() {
    return this.isVR;
  }
}
