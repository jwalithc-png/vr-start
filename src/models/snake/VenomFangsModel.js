import * as THREE from 'three';
import { createSnakeHead } from './snakeParts.js';

/**
 * Stage 6: Venom Glands & Hinged Fangs
 * Features:
 * - Hinged fangs: maxilla rotation swings two long fangs ~90° from a folded
 *   resting angle into a forward strike position
 * - Strike cycle: rest ➔ anticipation (jaw opens, glands swell) ➔ snap ➔
 *   venom injection ➔ recovery
 * - Venom glands compressing behind the jaw, forcing venom through the
 *   glowing internal fang canals (instanced venom beads gland ➔ fang tip)
 * - Injection window glows the fang canals and drips at the needle tips
 */
export class VenomFangsModel {
  constructor(pos = { x: 105, y: 0, z: 0 }) {
    this.group = new THREE.Group();
    this.group.position.set(pos.x, pos.y, pos.z);

    this.inspectPivot = new THREE.Group();
    this.group.add(this.inspectPivot);

    this.time = 0;
    this.initModel();
  }

  initModel() {
    // 1. Head (olive-brown viper) with hinged lower jaw
    this.headMat = new THREE.MeshStandardMaterial({
      color: 0x3f6212, roughness: 0.45, metalness: 0.1,
      emissive: 0x1a2e05, emissiveIntensity: 0.4
    });
    this.head = createSnakeHead({ scale: 1.3, skinMat: this.headMat, brilleOpacity: 0.25 });
    this.head.group.position.set(-1.0, 0.8, 0);
    this.inspectPivot.add(this.head.group);

    // 2. Hinged fangs on maxilla pivots (front of the upper jaw)
    this.fangPivots = [];
    this.fangCanals = [];
    const fangMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3, roughness: 0.15, metalness: 0.25,
      emissive: 0xfacc15, emissiveIntensity: 0.25
    });
    const canalMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635, transparent: true, opacity: 0.0,
      blending: THREE.AdditiveBlending, depthWrite: false
    });

    for (const side of [1, -1]) {
      const pivot = new THREE.Group();
      pivot.position.set(1.55, -0.42, side * 0.34);

      // Fang: long curved needle — cone pointing +X at rotation.z = -PI/2
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1.2, 10), fangMat);
      fang.rotation.z = -Math.PI / 2;
      fang.position.set(0.6, -0.05, 0);
      pivot.add(fang);

      // Internal venom canal glow (rides inside the fang)
      const canal = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 1.1, 6), canalMat.clone());
      canal.rotation.z = Math.PI / 2;
      canal.position.set(0.6, -0.05, 0);
      pivot.add(canal);

      pivot.rotation.z = Math.PI * 1.15; // folded back into the mouth (rest)
      this.head.group.add(pivot);
      this.fangPivots.push(pivot);
      this.fangCanals.push(canal);
    }

    // Fang tip glow points (drip sites during injection)
    this.tipGlows = [];
    for (const side of [1, -1]) {
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 8, 6),
        new THREE.MeshBasicMaterial({
          color: 0xd9f99d, transparent: true, opacity: 0.0,
          blending: THREE.AdditiveBlending, depthWrite: false
        })
      );
      this.head.group.add(glow);
      this.tipGlows.push(glow);
    }

    // 3. Venom glands — paired sacs behind the jaw that compress to inject
    this.glandMat = new THREE.MeshStandardMaterial({
      color: 0xca8a04, roughness: 0.35, metalness: 0.15,
      emissive: 0x854d0e, emissiveIntensity: 0.55,
      transparent: true, opacity: 0.92
    });
    this.glands = [];
    for (const side of [1, -1]) {
      const gland = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), this.glandMat);
      gland.position.set(-0.9, -0.85, side * 0.55);
      gland.scale.set(0.8, 1.15, 0.8);
      this.head.group.add(gland);
      this.glands.push(gland);

      // Duct from gland toward the fang base
      const duct = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 1.5, 6),
        new THREE.MeshStandardMaterial({
          color: 0xa16207, roughness: 0.4,
          emissive: 0x854d0e, emissiveIntensity: 0.4
        })
      );
      duct.position.set(0.35, -0.62, side * 0.42);
      duct.rotation.z = Math.PI / 2 - 0.25;
      this.head.group.add(duct);
    }

    // 4. Venom beads — instanced droplets traveling gland ➔ canal ➔ tip
    const BEADS = 14;
    this.beads = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.06, 8, 6),
      new THREE.MeshBasicMaterial({
        color: 0xd9f99d, transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false
      }),
      BEADS
    );
    this.beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.beads.frustumCulled = false;
    this.beadData = [];
    for (let i = 0; i < BEADS; i++) {
      this.beadData.push({ side: i % 2, offset: (i / BEADS), speed: 1.0 });
    }
    this.head.group.add(this.beads);

    this._dummy = new THREE.Object3D();
  }

  update(delta, params = {}) {
    const speed = params.simSpeed !== undefined ? params.simSpeed : 1.0;
    const strike = params.strikeRate !== undefined ? params.strikeRate : 1.0;
    const thermal = params.thermalGlow !== undefined ? params.thermalGlow : 1.0;
    this.time += delta * speed;

    // --- Strike cycle (~0.38 Hz base, scaled by strikeRate) ---
    const cycle = (this.time * 0.38 * strike) % 1.0;

    // Phase windows: rest <0.5 | anticipate 0.5-0.62 | strike 0.62-0.72 |
    //               inject 0.72-0.88 | recover 0.88-1
    const smooth = (a, b, t) => {
      const p = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
      return p * p * (3 - 2 * p);
    };

    const anticipation = smooth(0.50, 0.62, cycle) * (1 - smooth(0.62, 0.68, cycle));
    const strikeAmt = smooth(0.62, 0.70, cycle) * (1 - smooth(0.88, 1.0, cycle));
    const injecting = cycle > 0.72 && cycle < 0.88;
    const recovery = smooth(0.88, 1.0, cycle);

    // Jaw: opens in anticipation, snaps wide on strike, closes on recovery
    this.head.jawPivot.rotation.z = -0.05 - anticipation * 0.22 - strikeAmt * 0.30;

    // Fangs: folded (rotation.z ≈ π*1.15) ➔ strike (≈ -0.55), ~90-100° swing
    const FOLD = Math.PI * 1.15;
    const STRIKE = -0.55;
    for (const pivot of this.fangPivots) {
      pivot.rotation.z = FOLD + (STRIKE - FOLD) * strikeAmt;
    }

    // Glands: swell in anticipation, compress hard during injection
    const glandSwell = 1.0 + anticipation * 0.18;
    const glandCompress = injecting ? 1.0 - 0.25 * Math.sin(this.time * 26) : 1.0;
    for (const gland of this.glands) {
      gland.scale.set(0.8 * glandSwell * (2 - glandCompress), 1.15 * glandSwell * glandCompress, 0.8 * glandSwell);
    }

    // Fang canals glow during injection
    const canalOpacity = injecting ? 0.5 + 0.5 * Math.sin(this.time * 30) : 0.0;
    for (const canal of this.fangCanals) {
      canal.material.opacity = canalOpacity * (0.6 + 0.4 * thermal);
    }

    // Tip drips flare at the end of injection
    for (const glow of this.tipGlows) {
      glow.material.opacity = injecting ? 0.6 + 0.4 * Math.sin(this.time * 18) : Math.max(0, glow.material.opacity - delta * 2);
    }

    // --- Venom beads: gland ➔ along fang ➔ tip during the injection window ---
    const dummy = this._dummy;
    for (let i = 0; i < this.beadData.length; i++) {
      const b = this.beadData[i];
      // Staggered travel progress within the inject window
      const win = THREE.MathUtils.clamp(((cycle - 0.70) / 0.18 - b.offset * 0.5) * 1.6, 0, 1);
      const visible = injecting && win > 0 && win < 1;

      if (visible) {
        const gland = this.glands[b.side === 0 ? 0 : 1];
        const pivot = this.fangPivots[b.side];
        // Bead path: gland center ➔ fang base ➔ fang tip (2 segments)
        const glandPos = gland.position;
        const pivotPos = pivot.position;
        // Fang tip in head-local space: pivot + rotated local fang tip offset
        const tipLocal = new THREE.Vector3(1.2, -0.05, 0).applyEuler(pivot.rotation).add(pivotPos);

        let p;
        if (win < 0.4) {
          // gland ➔ fang base
          p = win / 0.4;
          dummy.position.lerpVectors(glandPos, pivotPos, p);
        } else {
          // fang base ➔ tip (along the canal)
          p = (win - 0.4) / 0.6;
          dummy.position.lerpVectors(pivotPos, tipLocal, p);
        }
        dummy.scale.setScalar(0.7 + 0.5 * Math.sin(win * Math.PI));
      } else {
        dummy.scale.setScalar(0); // hidden
      }
      dummy.updateMatrix();
      this.beads.setMatrixAt(i, dummy.matrix);
    }
    this.beads.instanceMatrix.needsUpdate = true;

    // Head recoil shake during the snap
    this.head.group.rotation.z = strikeAmt * (cycle > 0.62 && cycle < 0.75 ? Math.sin(this.time * 40) * 0.03 : 0);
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