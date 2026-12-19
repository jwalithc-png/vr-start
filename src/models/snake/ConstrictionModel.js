import * as THREE from 'three';
import { createIridescentScaleMaterial } from '../../shaders/snakeShaders.js';
import { createSnakeHead, createCoilPoints } from './snakeParts.js';

/**
 * Stage 8: Constriction & Digestive Metabolism — Coiling Muscle Rings &
 * Metabolic Energy Waves
 * Features:
 * - Cinnamon-roll coil wrapped around prey at the center of the spiral
 * - Rhythmic constriction pulses (systole): the whole coil tightens inward,
 *   muscle ring segments compress, prey is squeezed & trembles
 * - Glowing digestive tract inside the body with peristaltic energy beads
 *   traveling down the tract (metabolic digestion waves)
 * - Prey circulation-restriction glow: warm red pulse that dims as blood flow
 *   is cut off with each tightening
 * - Cycle: coil locked ➔ systole squeeze ➔ diastole relax ➔ metabolic bead wave
 */
export class ConstrictionModel {
  constructor(pos = { x: 195, y: 0, z: 0 }) {
    this.group = new THREE.Group();
    this.group.position.set(pos.x, pos.y, pos.z);

    this.inspectPivot = new THREE.Group();
    this.group.add(this.inspectPivot);

    this.time = 0;
    this.initModel();
  }

  initModel() {
    // 1. Prey at the coil center — a plump rodent the constrictor has wrapped
    this.prey = new THREE.Group();
    this.preyFurMat = new THREE.MeshStandardMaterial({
      color: 0xb45309, roughness: 0.85,
      emissive: 0x7f1d1d, emissiveIntensity: 0.4 // warmth of a live target
    });
    const preyBody = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), this.preyFurMat);
    preyBody.scale.set(1.3, 1.0, 1.0);
    this.prey.add(preyBody);
    const preyHead = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), this.preyFurMat);
    preyHead.position.set(0.95, 0.18, 0);
    this.prey.add(preyHead);
    for (const side of [1, -1]) {
      const ear = new THREE.Mesh(new THREE.CircleGeometry(0.16, 8),
        new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.5, side: THREE.DoubleSide }));
      ear.position.set(1.0, 0.5, side * 0.22);
      ear.rotation.x = -0.5;
      this.prey.add(ear);
    }
    this.prey.position.set(0, 0.9, 0);
    this.inspectPivot.add(this.prey);

    // 2. Coil curve (side-view cinnamon roll centered on the prey) + body tube
    this.coilCurve = createCoilPoints({ cx: 0, cy: 0.9, turns: 2.8, r0: 2.6, r1: 1.5, segments: 90 });
    this.scaleMat = createIridescentScaleMaterial({
      baseColor: '#c2410c',
      accentColor: '#fdba74',
      iridescence: 0.4,
      wetSheen: 0.5,
      scaleDensity: 26.0
    });
    this.coilGeo = new THREE.TubeGeometry(this.coilCurve, 120, 0.42, 10, false);
    this.coil = new THREE.Mesh(this.coilGeo, this.scaleMat);
    this.inspectPivot.add(this.coil);

    // 3. Muscle ring segments — torus rings hugging the coil that compress with
    //    each systole (visualize the constrictor's muscular rings)
    this.ringMat = new THREE.MeshStandardMaterial({
      color: 0x9a3412, roughness: 0.55,
      emissive: 0x7c2d12, emissiveIntensity: 0.4,
      transparent: true, opacity: 0.9
    });
    this.rings = [];
    const ringGeo = new THREE.TorusGeometry(0.55, 0.1, 8, 20);
    for (let i = 0; i < 14; i++) {
      const t = 0.06 + (i / 14) * 0.88;
      const p = this.coilCurve.getPointAt(t);
      const tan = this.coilCurve.getTangentAt(t);
      const ring = new THREE.Mesh(ringGeo, this.ringMat);
      ring.position.copy(p);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      this.inspectPivot.add(ring);
      this.rings.push(ring);
    }

    // 4. Digestive tract — glowing inner tube (peristalsis path) inside the body
    this.tractMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24, transparent: true, opacity: 0.0,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.tract = new THREE.Mesh(new THREE.TubeGeometry(this.coilCurve, 100, 0.16, 8, false), this.tractMat);
    this.inspectPivot.add(this.tract);

    // 5. Metabolic energy beads — instanced glowing spheres traveling down the
    //    digestive tract (enzyme waves dissolving the meal over days)
    this.beadCount = 10;
    this.beadMat = new THREE.MeshBasicMaterial({
      color: 0xfde047, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 8, 6), this.beadMat, this.beadCount);
    this.beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.beads.frustumCulled = false;
    this.inspectPivot.add(this.beads);

    // 6. Head resting on top of the coil (alert, watching the prey)
    this.head = createSnakeHead({ scale: 1.0, skinMat: this.scaleMat, brilleOpacity: 0.3 });
    const headPos = this.coilCurve.getPointAt(0.0);
    this.head.group.position.set(headPos.x, headPos.y + 0.4, headPos.z);
    this.head.group.rotation.z = -0.5;
    this.inspectPivot.add(this.head.group);

    // 7. Squeeze pressure waves — expanding rings at the coil center showing
    //    the pressure transmitted into the prey with each systole
    this.pressureRings = [];
    const pressMat = new THREE.MeshBasicMaterial({
      color: 0xf97316, transparent: true, opacity: 0.0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    for (let i = 0; i < 3; i++) {
      const pr = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.03, 6, 32), pressMat.clone());
      pr.position.set(0, 0.9, 0);
      pr.rotation.x = Math.PI / 2; // flat ring in the X-Z plane around the prey
      this.inspectPivot.add(pr);
      this.pressureRings.push(pr);
    }
  }

  update(delta, params = {}) {
    const speed = params.simSpeed !== undefined ? params.simSpeed : 1.0;
    const strike = params.strikeRate !== undefined ? params.strikeRate : 1.0;
    this.time += delta * speed;

    // --- Constriction cycle: ~0.5 Hz rhythmic systole/diastole ---
    const pulseFreq = 0.5 * Math.max(0.2, strike);
    const pulse = (Math.sin(this.time * Math.PI * 2 * pulseFreq) + 1) * 0.5; // 0..1
    const systole = pulse; // 1 = fully tightened

    // Coil tightens inward: scale the coil toward its center (prey) slightly,
    // and thicken the tube as the muscles compress
    const tighten = 1 - systole * 0.045;
    this.coil.scale.set(tighten, tighten, 1 + systole * 0.05);

    // Muscle rings compress around the coil with each pulse
    const ringS = 1 - systole * 0.18;
    for (const ring of this.rings) {
      ring.scale.set(ringS, ringS, 1 + systole * 0.25);
    }
    this.ringMat.emissiveIntensity = 0.4 + systole * 0.8;

    // Prey: squeezed & trembling under each systole; blood-flow glow dims as
    // circulation is cut off (warm red ➔ dark)
    const tremble = systole * 0.05;
    this.prey.position.x = Math.sin(this.time * 47) * tremble;
    this.prey.position.y = 0.9 + Math.sin(this.time * 39) * tremble * 0.6;
    const preySqueeze = 1 - systole * 0.06;
    this.prey.scale.set(preySqueeze, 2 - preySqueeze, preySqueeze);
    this.preyFurMat.emissiveIntensity = 0.4 + systole * 0.5;
    this.preyFurMat.color.setHSL(0.05, 0.75 - systole * 0.3, 0.35 + systole * 0.12);

    // Pressure waves expanding into the prey at systole onset
    for (let i = 0; i < this.pressureRings.length; i++) {
      const pr = this.pressureRings[i];
      const waveT = ((this.time * pulseFreq + i / this.pressureRings.length) % 1);
      const s = 0.4 + waveT * 1.6;
      pr.scale.set(s, s, s);
      pr.material.opacity = Math.max(0, (1 - waveT)) * systole * 0.5;
    }

    // Digestive tract glows brighter during digestion activity
    this.tractMat.opacity = 0.25 + systole * 0.2;

    // Metabolic energy beads: travel down the tract in a peristaltic wave
    const dummy = new THREE.Object3D();
    const beadSpeed = 0.12 * Math.max(0.2, strike);
    for (let i = 0; i < this.beadCount; i++) {
      const t = ((this.time * beadSpeed + i / this.beadCount) % 1);
      const p = this.coilCurve.getPointAt(Math.min(0.999, t));
      dummy.position.copy(p);
      const beadPulse = 0.8 + Math.sin(this.time * 6 + i) * 0.3;
      dummy.scale.setScalar(beadPulse * (0.8 + systole * 0.4));
      dummy.updateMatrix();
      this.beads.setMatrixAt(i, dummy.matrix);
    }
    this.beads.instanceMatrix.needsUpdate = true;

    // Head sway (alert watching) + shader shimmer
    this.head.group.rotation.y = Math.sin(this.time * 0.8) * 0.12;
    if (this.scaleMat.uniforms) {
      this.scaleMat.uniforms.uTime.value = this.time;
    }
  }

  dispose() {
    this.group.traverse((obj) => {
      if (obj.isMesh || obj.isPoints || obj.isLine) {
        if (obj.geometry) obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => { if (m) m.dispose(); });
      }
    });
    this.group.clear();
  }
}