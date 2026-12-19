import * as THREE from 'three';
import { createSnakeHead } from './snakeParts.js';

/**
 * Stage 4: Forked Tongue & Jacobson's Organ
 * Features:
 * - Forked tongue (two tapered tips) flicking in a full cycle:
 *   extend ➔ collect ➔ retract to the roof of the mouth ➔ touch the organ
 * - Glowing pink Jacobson's (vomeronasal) organ on the palate, flaring on contact
 * - Olfactory ducts glowing from the organ toward the nostrils
 * - ~80 airborne scent particles drawn into the extended tongue tips
 *   (stereo left/right sampling of chemical trails)
 */
export class ForkedTongueModel {
  constructor(pos = { x: 15, y: 0, z: 0 }) {
    this.group = new THREE.Group();
    this.group.position.set(pos.x, pos.y, pos.z);

    this.inspectPivot = new THREE.Group();
    this.group.add(this.inspectPivot);

    this.time = 0;
    this.initModel();
  }

  initModel() {
    // 1. Head, jaw slightly agape to reveal the mouth interior
    this.headMat = new THREE.MeshStandardMaterial({
      color: 0x9d174d, roughness: 0.4, metalness: 0.1,
      emissive: 0x4c0519, emissiveIntensity: 0.45
    });
    this.head = createSnakeHead({ scale: 1.25, skinMat: this.headMat, brilleOpacity: 0.25 });
    this.head.group.position.set(-1.2, 0.6, 0);
    this.head.jawPivot.rotation.z = -0.32; // open mouth
    this.inspectPivot.add(this.head.group);

    // 2. Jacobson's organ — glowing vomeronasal sac on the roof of the mouth
    this.organMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6, roughness: 0.2,
      emissive: 0xec4899, emissiveIntensity: 1.4
    });
    this.organ = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), this.organMat);
    this.organ.position.set(0.5, -0.42, 0); // palate, inside the head group space
    this.head.group.add(this.organ);

    // Paired ducts glowing toward the nostrils (olfactory pathways)
    const ductMat = new THREE.MeshStandardMaterial({
      color: 0xfbcfe8, roughness: 0.3,
      emissive: 0xf472b6, emissiveIntensity: 0.8,
      transparent: true, opacity: 0.75
    });
    for (const side of [1, -1]) {
      const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 6), ductMat);
      duct.position.set(1.3, -0.28, side * 0.28);
      duct.rotation.z = Math.PI / 2 - 0.25;
      duct.rotation.y = side * 0.1;
      this.head.group.add(duct);
    }

    // 3. Forked tongue — pivot at the mouth floor; two tapered tips
    this.tonguePivot = new THREE.Group();
    this.tonguePivot.position.set(0.2, -0.62, 0); // mouth floor, head-local space
    this.head.group.add(this.tonguePivot);

    const tongueMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185, roughness: 0.25,
      emissive: 0xf43f5e, emissiveIntensity: 0.5
    });
    this.tongueTips = [];
    for (const side of [1, -1]) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 2.1, 8), tongueMat);
      tip.rotation.z = -Math.PI / 2; // point +X (forward out of the mouth)
      tip.rotation.y = side * 0.10;  // fork spread
      tip.position.set(1.05, 0, side * 0.09);
      this.tonguePivot.add(tip);
      this.tongueTips.push(tip);
    }
    // Tongue base sheath
    const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.5, 8), tongueMat);
    sheath.rotation.z = Math.PI / 2;
    sheath.position.set(0.15, 0, 0);
    this.tonguePivot.add(sheath);

    // 4. Airborne scent particles to be collected by the flick
    const SCENT = 80;
    this.scentMat = new THREE.MeshBasicMaterial({
      color: 0xf9a8d4, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.scentMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 6, 5), this.scentMat, SCENT);
    this.scentMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scentMesh.frustumCulled = false;
    this.scentData = [];
    for (let i = 0; i < SCENT; i++) {
      this.scentData.push(this.spawnScent());
    }
    this.inspectPivot.add(this.scentMesh);

    // Dummy for instanced writes
    this._dummy = new THREE.Object3D();
  }

  spawnScent() {
    return {
      x: THREE.MathUtils.randFloat(1.8, 5.5),
      y: THREE.MathUtils.randFloat(-1.2, 1.8),
      z: THREE.MathUtils.randFloat(-1.2, 1.2),
      drift: THREE.MathUtils.randFloat(-0.25, 0.1),
      scale: THREE.MathUtils.randFloat(0.6, 1.3),
      collected: 0, // 0 = free, >0 = being drawn in
      phase: Math.random() * Math.PI * 2
    };
  }

  update(delta, params = {}) {
    const speed = params.simSpeed !== undefined ? params.simSpeed : 1.0;
    const strike = params.strikeRate !== undefined ? params.strikeRate : 1.0;
    const thermal = params.thermalGlow !== undefined ? params.thermalGlow : 1.0;
    this.time += delta * speed;

    // --- Tongue flick cycle (~0.8 Hz, scaled by strikeRate) ---
    const cycle = (this.time * 0.8 * strike) % 1.0;
    let reach = 0;   // 0 = retracted inside mouth, 1 = fully extended
    let lift = 0;    // tip rise toward the palate on retraction
    let curl = 0;

    if (cycle < 0.25) {
      // EXTEND: tongue shoots forward with a slight upward arc
      const p = cycle / 0.25;
      reach = p * p * (3 - 2 * p); // smoothstep
      curl = -0.25 * Math.sin(p * Math.PI);
    } else if (cycle < 0.45) {
      // COLLECT: hold extended, sampling left & right
      reach = 1.0;
      curl = -0.12 + Math.sin(this.time * 14) * 0.03;
    } else if (cycle < 0.72) {
      // RETRACT: pull back up to the Jacobson's organ on the palate
      const p = (cycle - 0.45) / 0.27;
      reach = 1.0 - p * p * (3 - 2 * p);
      lift = p;
      curl = 0.3 * p;
    } else {
      // REST inside the mouth
      reach = 0;
      lift = 0;
      curl = 0;
    }

    this.tonguePivot.position.set(
      0.2 + reach * 1.5,
      -0.62 + lift * 0.24,
      0
    );
    this.tonguePivot.rotation.z = curl * 0.5;
    this.tonguePivot.scale.set(0.4 + reach * 0.85, 1, 1); // extend: sheath+base stretches forward

    // Organ flare when the tips touch the palate organ
    const touching = cycle > 0.62 && cycle < 0.78;
    this.organ.material.emissiveIntensity = (touching ? 3.2 : 1.0 + thermal * 0.5) *
      (0.85 + 0.15 * Math.sin(this.time * 6));
    const organScale = touching ? 1.25 + Math.sin(this.time * 20) * 0.08 : 1.0;
    this.organ.scale.setScalar(organScale);

    // --- Scent particle collection ---
    // Tongue tip world-ish position within inspectPivot space
    const tipLocal = new THREE.Vector3(
      this.head.group.position.x + this.tonguePivot.position.x + 2.1 * this.tonguePivot.scale.x,
      this.head.group.position.y + this.tonguePivot.position.y,
      0
    );
    const tongueOut = reach > 0.55;

    const dummy = this._dummy;
    for (let i = 0; i < this.scentData.length; i++) {
      const s = this.scentData[i];

      if (s.collected > 0) {
        // Being drawn into the tongue tip — shrink & vanish, then respawn
        s.collected += delta * speed * 4.0;
        s.x += (tipLocal.x - s.x) * delta * speed * 6.0;
        s.y += (tipLocal.y - s.y) * delta * speed * 6.0;
        s.z += (0 - s.z) * delta * speed * 6.0;
        if (s.collected >= 1.0) Object.assign(s, this.spawnScent(), { collected: 0 });
      } else {
        // Free drift downwind toward the mouth
        s.x -= s.drift * delta * speed * 2.2;
        s.y += Math.sin(this.time * 1.4 + s.phase) * 0.006;
        if (s.x < 0.6) Object.assign(s, this.spawnScent());

        // Capture when the tongue is extended and a particle is near the tips
        if (tongueOut) {
          const dx = s.x - tipLocal.x, dy = s.y - tipLocal.y, dz = s.z - tipLocal.z;
          if (dx * dx + dy * dy + dz * dz < 1.6) {
            s.collected = 0.01;
          }
        }
      }

      const shrink = s.collected > 0 ? Math.max(0, 1.0 - s.collected) : 1.0;
      dummy.position.set(s.x, s.y, s.z);
      dummy.scale.setScalar(s.scale * shrink);
      dummy.updateMatrix();
      this.scentMesh.setMatrixAt(i, dummy.matrix);
    }
    this.scentMesh.instanceMatrix.needsUpdate = true;

    // Subtle head bob during the flick
    this.head.group.rotation.z = Math.sin(this.time * 1.6) * 0.03;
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