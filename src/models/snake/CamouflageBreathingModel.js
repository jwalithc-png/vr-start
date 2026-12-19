import * as THREE from 'three';
import { createIridescentScaleMaterial } from '../../shaders/snakeShaders.js';
import { createSnakeHead, createCoilPoints } from './snakeParts.js';

/**
 * Stage 1: Rainforest Camouflage & Breathing
 * Features:
 * - Coiled viper resting on a mossy rainforest branch
 * - Hexagonal keeled scales with Fresnel rim iridescence (camouflage shader)
 * - Transparent brille (eye spectacle) caps over the eyes
 * - Costal breathing: ~9 rib rings protrude & retract at ~6 breaths/min
 *   (snakes have no diaphragm — ribs drive ventilation)
 * - Raised ambush neck + head swaying subtly in the canopy light
 */
export class CamouflageBreathingModel {
  constructor(pos = { x: -120, y: 0, z: 0 }) {
    this.group = new THREE.Group();
    this.group.position.set(pos.x, pos.y, pos.z);

    this.inspectPivot = new THREE.Group();
    this.group.add(this.inspectPivot);

    this.time = 0;
    this.breathPhase = 0;
    this.initModel();
  }

  initModel() {
    // 1. Shared iridescent hex-scale camouflage material
    this.scaleMat = createIridescentScaleMaterial({
      baseColor: '#3f6212',
      accentColor: '#a3e635',
      iridescence: 0.55,
      wetSheen: 0.45,
      scaleDensity: 34.0
    });

    // 2. Mossy branch (bark cylinder + moss patches + twigs)
    const barkMat = new THREE.MeshStandardMaterial({
      color: 0x4a3728, roughness: 0.9, metalness: 0.05,
      emissive: 0x1c1208, emissiveIntensity: 0.35
    });
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 17, 14), barkMat);
    branch.rotation.z = Math.PI / 2;
    branch.position.set(0, -1.6, 0);
    this.inspectPivot.add(branch);

    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x166534, roughness: 0.85,
      emissive: 0x052e16, emissiveIntensity: 0.45
    });
    for (let i = 0; i < 6; i++) {
      const moss = new THREE.Mesh(new THREE.SphereGeometry(0.5 + Math.random() * 0.4, 10, 8), mossMat);
      moss.scale.y = 0.35;
      moss.position.set(-6 + i * 2.4 + Math.random(), -0.85 + Math.random() * 0.2, (Math.random() - 0.5) * 1.2);
      this.inspectPivot.add(moss);
    }
    for (let t = 0; t < 2; t++) {
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 3.4, 8), barkMat);
      twig.rotation.z = Math.PI / 2 + (t === 0 ? 0.5 : -0.4);
      twig.position.set(t === 0 ? -5.5 : 5.8, -1.1, t === 0 ? 0.8 : -0.7);
      this.inspectPivot.add(twig);
    }

    // 3. Coiled viper body (spiral coil resting on the branch)
    const coilCurve = createCoilPoints({ cx: 0, cy: 0.9, turns: 2.4, r0: 2.5, r1: 0.85, segments: 80 });
    const coilGeo = new THREE.TubeGeometry(coilCurve, 110, 0.55, 12, false);
    this.coil = new THREE.Mesh(coilGeo, this.scaleMat);
    this.inspectPivot.add(this.coil);

    // Coil tail tip (tapered cap at the inner end)
    const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 10), this.scaleMat);
    const tailEnd = coilCurve.getPointAt(1);
    tailTip.position.copy(tailEnd);
    tailTip.rotation.z = Math.PI * 0.5;
    this.inspectPivot.add(tailTip);

    // 4. Raised ambush neck (S-curve rising from the coil to the head)
    this.neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.1, 1.6, 0.3),
      new THREE.Vector3(2.9, 2.6, 0.6),
      new THREE.Vector3(2.6, 3.8, 0.2),
      new THREE.Vector3(3.3, 4.7, -0.1),
      new THREE.Vector3(3.7, 5.1, 0)
    ]);
    const neckGeo = new THREE.TubeGeometry(this.neckCurve, 40, 0.48, 12, false);
    this.neck = new THREE.Mesh(neckGeo, this.scaleMat);
    this.inspectPivot.add(this.neck);

    // 5. Head (with transparent brille spectacle caps)
    this.head = createSnakeHead({ scale: 0.85, skinMat: this.scaleMat, brilleOpacity: 0.32 });
    this.head.group.position.set(3.7, 5.15, 0);
    this.head.group.rotation.z = -0.25;
    this.inspectPivot.add(this.head.group);

    // 6. Costal ribs — rings hugging the neck & upper coil that protrude on inhale
    this.ribs = [];
    const ribMat = new THREE.MeshStandardMaterial({
      color: 0x84cc16, roughness: 0.5,
      emissive: 0x3f6212, emissiveIntensity: 0.5,
      transparent: true, opacity: 0.85
    });
    const ribCurves = [this.neckCurve];
    for (let i = 0; i < 5; i++) {
      // Rib rings sampled along the outer coil turns
      const t = 0.12 + i * 0.12;
      const p = coilCurve.getPointAt(Math.min(0.99, t));
      const tangent = coilCurve.getTangentAt(Math.min(0.99, t));
      this.ribs.push({ pos: p.clone(), tangent: tangent.clone(), mesh: null });
    }
    const ribGeo = new THREE.TorusGeometry(0.62, 0.07, 8, 24);
    for (const r of this.ribs) {
      const ring = new THREE.Mesh(ribGeo, ribMat);
      ring.position.copy(r.pos);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), r.tangent);
      this.inspectPivot.add(ring);
      r.mesh = ring;
    }
    // Neck ribs (along the raised S-curve)
    for (let i = 0; i < 4; i++) {
      const t = 0.25 + i * 0.2;
      const p = this.neckCurve.getPointAt(t);
      const tangent = this.neckCurve.getTangentAt(t);
      const ring = new THREE.Mesh(ribGeo, ribMat);
      ring.position.copy(p);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
      this.inspectPivot.add(ring);
      this.ribs.push({ pos: p, tangent, mesh: ring });
    }

    // 7. A few camouflage leaf clusters blending the coil into the foliage
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x15803d, roughness: 0.75, side: THREE.DoubleSide,
      emissive: 0x052e16, emissiveIntensity: 0.4
    });
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 4), leafMat);
      const ang = (i / 5) * Math.PI * 2;
      leaf.position.set(Math.cos(ang) * 3.4, 0.2 + Math.sin(i * 1.7) * 0.8, Math.sin(ang) * 2.2 - 1.5);
      leaf.rotation.set(Math.random() * 0.8, ang, Math.PI * 0.5 + Math.random() * 0.5);
      leaf.scale.setScalar(0.7 + Math.random() * 0.5);
      this.inspectPivot.add(leaf);
    }
  }

  update(delta, params = {}) {
    const speed = params.simSpeed !== undefined ? params.simSpeed : 1.0;
    this.time += delta * speed;

    // Costal breathing: ~6 breaths per minute = 0.1 Hz (slightly exaggerated for visibility)
    this.breathPhase = this.time * Math.PI * 2 * 0.1;
    const inhale = (Math.sin(this.breathPhase) + 1.0) * 0.5; // 0..1
    const protrude = 0.06 + inhale * 0.22;

    // Ribs protrude outward on inhale, retract on exhale
    for (const r of this.ribs) {
      const s = 1.0 + protrude;
      r.mesh.scale.set(s, s, 1.0 + protrude * 0.6);
    }

    // Subtle head sway in the canopy breeze + slow coil breath expansion
    this.head.group.rotation.z = -0.25 + Math.sin(this.time * 0.6) * 0.04;
    this.head.group.rotation.y = Math.sin(this.time * 0.4) * 0.06;
    const bodyBreath = 1.0 + inhale * 0.02;
    this.coil.scale.set(bodyBreath, bodyBreath, 1.0);

    // Shader time for iridescent shimmer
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