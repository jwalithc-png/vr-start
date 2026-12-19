import * as THREE from 'three';
import { createSnakeHead } from './snakeParts.js';

/**
 * Stage 7: Cranial Kinesis — Elastic Jaw Unhinging & Prey Walking
 * Features:
 * - Loose quadrate pivot: two bone-colored hinge blocks at the back of the skull
 * - Two INDEPENDENT mandibles (left & right), each on its own pivot — they can
 *   open, grip and pull one at a time (no fused chin)
 * - Elastic ligament band joining the two mandible tips — it stretches thin and
 *   bright as the gape widens (150°+ gape)
 * - "Prey walking": a mouse is gripped by one mandible, pulled back, then the
 *   other mandible takes over — alternating like a zipper swallowing a ball
 * - Cycle: rest ➔ gape ➔ alternating mandible walk ➔ swallow ➔ reset
 */
export class CranialKinesisModel {
  constructor(pos = { x: 150, y: 0, z: 0 }) {
    this.group = new THREE.Group();
    this.group.position.set(pos.x, pos.y, pos.z);

    this.inspectPivot = new THREE.Group();
    this.group.add(this.inspectPivot);

    this.time = 0;
    this.initModel();
  }

  initModel() {
    // 1. Head (skull wedge + snout) — default jaw hidden, we build our own pair
    this.headMat = new THREE.MeshStandardMaterial({
      color: 0x57534e, roughness: 0.5, metalness: 0.08,
      emissive: 0x292524, emissiveIntensity: 0.35
    });
    this.head = createSnakeHead({ scale: 1.35, skinMat: this.headMat, brilleOpacity: 0.28 });
    this.head.group.position.set(-1.6, 0.9, 0);
    this.head.jawPivot.visible = false; // replaced by two independent mandibles
    this.inspectPivot.add(this.head.group);

    // 2. Quadrate bones — loose pivot blocks at the jaw hinge (glow when strained)
    this.quadrateMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3d1, roughness: 0.35, metalness: 0.15,
      emissive: 0xa855f7, emissiveIntensity: 0.15
    });
    this.quadratePivots = [];
    for (const side of [1, -1]) {
      const quad = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.3), this.quadrateMat);
      quad.position.set(-2.0, 0.28, side * 0.42);
      quad.rotation.z = 0.35;
      this.inspectPivot.add(quad);
      this.quadratePivots.push(quad);
    }

    // 3. Two independent mandibles — each rotates about its own quadrate pivot.
    //    rotation.z = open downward, rotation.y = swing outward (independent!)
    const mandibleMat = this.headMat.clone();
    mandibleMat.color.multiplyScalar(0.88);
    this.mandibles = [];
    for (const side of [1, -1]) {
      const pivot = new THREE.Group();
      pivot.position.set(-2.0, 0.28, side * 0.42); // quadrate hinge point

      // Jaw half: curved cone pointing forward (+X), hinged at its rear
      const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.6, 10), mandibleMat);
      jaw.rotation.z = -Math.PI / 2;
      jaw.position.set(1.15, -0.28, side * 0.1);
      pivot.add(jaw);

      // Tooth row along the jaw edge
      const toothMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.2 });
      for (let i = 0; i < 5; i++) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), toothMat);
        tooth.rotation.z = Math.PI; // points down
        tooth.position.set(0.15 + i * 0.42, -0.42, side * 0.16);
        pivot.add(tooth);
      }

      this.inspectPivot.add(pivot);
      this.mandibles.push({ pivot, side, grip: 0 });
    }

    // 4. Elastic ligament — thin band joining the two mandible tips; stretches
    //    (scale.y grows, color heats) as the gape widens
    this.ligamentMat = new THREE.MeshStandardMaterial({
      color: 0xfda4af, roughness: 0.4,
      emissive: 0xa855f7, emissiveIntensity: 0.3,
      transparent: true, opacity: 0.9
    });
    this.ligament = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 0.5), this.ligamentMat);
    this.ligament.position.set(-0.4, -0.5, 0);
    this.inspectPivot.add(this.ligament);

    // 5. Prey — a mouse the mandibles walk down the throat
    this.prey = new THREE.Group();
    const furMat = new THREE.MeshStandardMaterial({
      color: 0xa8a29e, roughness: 0.85,
      emissive: 0x44403c, emissiveIntensity: 0.25
    });
    const preyBody = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), furMat);
    preyBody.scale.set(1.35, 1.0, 1.0);
    this.prey.add(preyBody);
    const preyHead = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), furMat);
    preyHead.position.set(0.62, 0.1, 0);
    this.prey.add(preyHead);
    const earMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.6, side: THREE.DoubleSide });
    for (const side of [1, -1]) {
      const ear = new THREE.Mesh(new THREE.CircleGeometry(0.12, 8), earMat);
      ear.position.set(0.66, 0.32, side * 0.16);
      ear.rotation.x = -0.4;
      this.prey.add(ear);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 1.1, 6), furMat);
    tail.rotation.z = Math.PI / 2 + 0.4;
    tail.position.set(-1.0, -0.1, 0);
    this.prey.add(tail);
    this.prey.position.set(2.6, -0.1, 0);
    this.inspectPivot.add(this.prey);

    // 6. Throat guide arrow glow (where the prey is headed)
    this.throatGlow = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.5, 8),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7, transparent: true, opacity: 0.0,
        blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    this.throatGlow.rotation.z = Math.PI / 2; // points -X (into the throat)
    this.throatGlow.position.set(-1.2, -0.1, 0);
    this.inspectPivot.add(this.throatGlow);
  }

  /**
   * Gape cycle phases over one period:
   *   0.00-0.22 rest (prey approaches)
   *   0.22-0.40 gape opens (mandibles swing down + out, ligament stretches)
   *   0.40-0.80 prey walking (alternating mandible grips pull prey backward)
   *   0.80-0.92 swallow (prey slides into throat, mouth closes)
   *   0.92-1.00 reset
   */
  update(delta, params = {}) {
    const speed = params.simSpeed !== undefined ? params.simSpeed : 1.0;
    const strike = params.strikeRate !== undefined ? params.strikeRate : 1.0;
    this.time += delta * speed;

    const period = 8.0 / Math.max(0.2, strike);
    const phase = (this.time % period) / period; // 0..1 through the cycle

    // --- Gape envelope: 0 closed, 1 fully unhinged (150°+ gape) ---
    let gape = 0;
    if (phase < 0.22) gape = 0;
    else if (phase < 0.40) gape = (phase - 0.22) / 0.18; // open
    else if (phase < 0.80) gape = 1; // held wide while walking
    else if (phase < 0.92) gape = 1 - (phase - 0.80) / 0.12; // close
    else gape = 0;

    const maxDown = 1.35; // ~77° downward rotation per mandible
    const maxOut = 0.85; // lateral swing (independent per side)

    // --- Prey walking: alternating grips during the wide-open phase ---
    // walkProgress: 0 = prey at mouth edge, 1 = prey fully in the throat
    let walk = 0;
    let gripL = 0, gripR = 0;
    if (phase >= 0.40 && phase < 0.80) {
      const walkT = (phase - 0.40) / 0.40;
      walk = walkT;
      // Alternating: left grips 0-50%, right grips 50-100% (of the walk window)
      gripL = walkT < 0.5 ? 1 : Math.max(0, 1 - (walkT - 0.5) * 4);
      gripR = walkT >= 0.5 ? 1 : 0;
    } else if (phase >= 0.80 && phase < 0.92) {
      walk = 1;
      gripL = 0.4; gripR = 0.4;
    }

    // Pose mandibles: open downward + outward; gripping side closes slightly
    for (const m of this.mandibles) {
      const isLeft = m.side === 1;
      const grip = isLeft ? gripL : gripR;
      // While walking, the gripping mandible pulls the prey: slight inward roll
      m.pivot.rotation.z = -maxDown * gape * (1 - grip * 0.18);
      m.pivot.rotation.y = m.side * maxOut * gape * (1 + grip * 0.25);
      m.grip = grip;
    }

    // Quadrate bones strain-glow with the gape
    const strain = gape * 0.9 + Math.max(gripL, gripR) * 0.3;
    this.quadrateMat.emissiveIntensity = 0.15 + strain * 1.4;

    // Elastic ligament: stretches vertically as mandibles swing apart,
    // thins (scale.x shrinks) and glows brighter under tension
    const tipSpread = gape * maxOut * 2.2;
    this.ligament.scale.set(Math.max(0.25, 1 - gape * 0.6), 1 + tipSpread * 0.9, 1);
    this.ligament.position.y = -0.5 - tipSpread * 0.35;
    this.ligamentMat.emissiveIntensity = 0.3 + gape * 1.2;
    this.ligamentMat.opacity = 0.9 - gape * 0.25;

    // Prey: approaches from +X, walks backward into the throat, then vanishes
    const preyStartX = 2.6;
    const preyEndX = -1.6; // deep in the throat
    let px = preyStartX;
    if (phase < 0.22) {
      // Prey scuttles closer during rest
      px = preyStartX - (phase / 0.22) * 0.5;
    } else if (phase >= 0.40) {
      // Stepped backward walk: each grip pulls a chunk, releasing pauses
      const stepped = walk; // 0..1 across the walk window
      // Zipper motion: advance in alternating half-steps synced to the grips
      const stepWave = Math.sin(stepped * Math.PI * 6) * 0.08 * (gripL + gripR > 0 ? 1 : 0);
      px = preyStartX - 0.5 + (preyEndX - preyStartX + 0.5) * stepped + stepWave;
    }
    this.prey.position.x = px;
    // Squash slightly when a mandible grips
    const gripSquash = 1 - Math.max(gripL, gripR) * 0.08;
    this.prey.scale.set(gripSquash, 2 - gripSquash, gripSquash);
    // Swallow: prey shrinks into the throat and disappears
    if (phase >= 0.80) {
      const swallow = (phase - 0.80) / 0.12;
      this.prey.scale.multiplyScalar(Math.max(0.001, 1 - swallow));
    } else {
      this.prey.scale.setScalar(1);
    }
    this.prey.visible = phase < 0.95;

    // Throat guide glow pulses while the prey is being walked
    this.throatGlow.material.opacity = (phase >= 0.40 && phase < 0.92)
      ? 0.35 + Math.sin(this.time * 8) * 0.2
      : 0;

    // Subtle head bob while the mandibles work
    this.head.group.rotation.z = Math.sin(this.time * 3) * 0.03 * gape;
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