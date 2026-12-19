import * as THREE from 'three';
import { createInfraredThermalMaterial } from '../../shaders/snakeShaders.js';
import { createSnakeHead } from './snakeParts.js';

/**
 * Stage 5: Infrared Heat-Sensing Pits
 * Features:
 * - Pit viper head with two glowing loreal pits between each eye and nostril
 *   (animated heat-wave rings via the false-color thermal shader)
 * - Warm-blooded prey: a mouse silhouette blazing bright yellow-orange in
 *   thermal view while the cool forest stays deep blue
 * - Dashed detection beams from each pit locking onto the target
 * - Pulsing "target lock" ring + IR radiation halo around the prey
 */
export class InfraredPitsModel {
  constructor(pos = { x: 60, y: 0, z: 0 }) {
    this.group = new THREE.Group();
    this.group.position.set(pos.x, pos.y, pos.z);

    this.inspectPivot = new THREE.Group();
    this.group.add(this.inspectPivot);

    this.time = 0;
    this.initModel();
  }

  initModel() {
    // 1. Snake head (dark, cool in thermal view)
    this.headMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937, roughness: 0.5, metalness: 0.1,
      emissive: 0x0b1220, emissiveIntensity: 0.5
    });
    this.head = createSnakeHead({ scale: 1.15, skinMat: this.headMat, brilleOpacity: 0.2 });
    this.head.group.position.set(-2.2, 0.4, 0);
    this.inspectPivot.add(this.head.group);

    // 2. Loreal pits — concave IR membranes facing forward, flanking the snout
    this.pitMat = createInfraredThermalMaterial({
      heat: 0.85, ambientTemp: 0.15, ringSpeed: 3.2, emissive: 1.1
    });
    this.pits = [];
    for (const side of [1, -1]) {
      const pit = new THREE.Mesh(new THREE.CircleGeometry(0.17, 18), this.pitMat);
      pit.position.set(1.28, 0.18, side * 0.42);
      pit.rotation.y = Math.PI / 2 - side * 0.5; // face forward-outward
      this.head.group.add(pit);
      this.pits.push(pit);

      // Pit rim (dark socket ring)
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.19, 0.045, 8, 18),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 })
      );
      rim.position.copy(pit.position);
      rim.rotation.copy(pit.rotation);
      this.head.group.add(rim);
    }

    // 3. Warm-blooded prey — mouse in blazing false-color thermal
    this.preyMat = createInfraredThermalMaterial({
      heat: 1.0, ambientTemp: 0.35, ringSpeed: 2.0, emissive: 1.3
    });
    this.prey = new THREE.Group();
    this.prey.position.set(4.6, -1.1, 0);
    this.inspectPivot.add(this.prey);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 14), this.preyMat);
    body.scale.set(1.7, 1.0, 1.0);
    this.prey.add(body);

    const preyHead = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), this.preyMat);
    preyHead.position.set(1.05, 0.18, 0);
    this.prey.add(preyHead);

    for (const side of [1, -1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), this.preyMat);
      ear.position.set(0.95, 0.5, side * 0.2);
      this.prey.add(ear);
    }

    // Curled tail
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.0, 0.1, 0),
      new THREE.Vector3(-1.7, 0.5, 0.3),
      new THREE.Vector3(-2.2, 0.2, -0.2),
      new THREE.Vector3(-1.9, -0.3, 0.1)
    ]);
    const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 20, 0.07, 6, false), this.preyMat);
    this.prey.add(tail);

    // IR radiation halo (additive glow around the warm body)
    this.halo = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 18, 14),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    this.halo.position.copy(this.prey.position);
    this.halo.scale.set(1.5, 1.0, 1.0);
    this.inspectPivot.add(this.halo);

    // 4. Cool forest backdrop — deep-blue thermal leaves & rocks
    this.coolMat = createInfraredThermalMaterial({
      heat: 0.05, ambientTemp: 0.03, ringSpeed: 0.35, emissive: 0.25
    });
    const coolShapes = [
      { x: 1.5, y: 2.6, z: -4.5, s: 1.6 }, { x: -5.5, y: 1.8, z: -5.0, s: 2.0 },
      { x: 7.5, y: 2.2, z: -5.5, s: 1.8 }, { x: 2.0, y: -2.6, z: -4.0, s: 1.3 },
      { x: -3.0, y: -2.4, z: -4.8, s: 1.5 }, { x: 9.0, y: -1.0, z: -5.2, s: 1.7 }
    ];
    for (const c of coolShapes) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.6, 5), this.coolMat);
      leaf.position.set(c.x, c.y, c.z);
      leaf.scale.setScalar(c.s);
      leaf.rotation.set(Math.random() * 0.6, Math.random() * Math.PI, Math.PI * 0.4 + Math.random() * 0.4);
      this.inspectPivot.add(leaf);
    }

    // 5. Detection beams — dashed lines from each pit to the prey core
    this.beams = [];
    const beamMat = new THREE.LineDashedMaterial({
      color: 0xfef08a, dashSize: 0.25, gapSize: 0.18,
      transparent: true, opacity: 0.9
    });
    for (const side of [1, -1]) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 1)
      ]);
      const line = new THREE.Line(geo, beamMat.clone());
      line.computeLineDistances();
      this.inspectPivot.add(line);
      this.beams.push({ line, side });
    }

    // 6. Target-lock ring around the prey
    this.lockRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.05, 8, 40),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a, transparent: true, opacity: 0.8,
        blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    this.lockRing.position.copy(this.prey.position);
    this.lockRing.rotation.x = Math.PI / 2.4;
    this.inspectPivot.add(this.lockRing);
  }

  update(delta, params = {}) {
    const speed = params.simSpeed !== undefined ? params.simSpeed : 1.0;
    const thermal = params.thermalGlow !== undefined ? params.thermalGlow : 1.0;
    this.time += delta * speed;

    // Pit sensor heat waves intensify with thermal gain
    this.pitMat.uniforms.uTime.value = this.time;
    this.pitMat.uniforms.uHeat.value = 0.5 + thermal * 0.45;

    // Prey thermal signature — brighter with gain
    this.preyMat.uniforms.uTime.value = this.time * 1.2;
    this.preyMat.uniforms.uHeat.value = Math.min(1.0, 0.7 + thermal * 0.3);

    // Cool backdrop stays cold, slow rings
    this.coolMat.uniforms.uTime.value = this.time * 0.4;

    // Detection beam pulse: pit ➔ prey lock flicker
    const lockPulse = 0.55 + 0.45 * Math.sin(this.time * 4.0);
    const pitWorld = new THREE.Vector3();
    const preyWorld = new THREE.Vector3(this.prey.position.x, this.prey.position.y, this.prey.position.z);

    for (const b of this.beams) {
      b.line.material.opacity = 0.25 + lockPulse * 0.6 * thermal;
      // Pit position in inspectPivot space (head group offset + pit local)
      const pit = this.pits[b.side === 1 ? 0 : 1];
      pit.getWorldPosition(pitWorld);
      this.inspectPivot.worldToLocal(pitWorld);
      const pos = b.line.geometry.attributes.position;
      pos.setXYZ(0, pitWorld.x, pitWorld.y, pitWorld.z);
      pos.setXYZ(1, preyWorld.x, preyWorld.y, preyWorld.z);
      pos.needsUpdate = true;
      b.line.computeLineDistances();
    }

    // Target-lock ring spin + pulse
    this.lockRing.rotation.z += delta * speed * 1.5;
    const ringScale = 1.0 + Math.sin(this.time * 3.0) * 0.08;
    this.lockRing.scale.set(ringScale, ringScale, 1.0);
    this.lockRing.material.opacity = 0.4 + 0.4 * lockPulse * thermal;

    // Halo breathes with the prey's warmth
    this.halo.material.opacity = 0.10 + 0.10 * thermal * (0.7 + 0.3 * Math.sin(this.time * 2.4));
    this.halo.scale.set(1.5 + Math.sin(this.time * 2.4) * 0.08, 1.0, 1.0);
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