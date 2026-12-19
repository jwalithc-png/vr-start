import * as THREE from 'three';

/**
 * Stage 3: Flexible Skeleton & 300+ Ribs
 * Features:
 * - Vertebral cutaway: 30 ball-and-socket vertebrae along a gently S-curved spine
 *   (240-400 vertebrae in life; 30 shown at inspectable scale)
 * - 60 rib arcs — the posterior 10 pairs are shortened FLOATING ribs that never
 *   reach a sternum (snakes have no sternum — open ventral body)
 * - Glowing myotome contraction wave rippling down the spine (~2 Hz)
 * - Translucent ghost-skin shell revealing the full skeleton inside
 */
export class FlexibleSkeletonModel {
  constructor(pos = { x: -30, y: 0, z: 0 }) {
    this.group = new THREE.Group();
    this.group.position.set(pos.x, pos.y, pos.z);

    this.inspectPivot = new THREE.Group();
    this.group.add(this.inspectPivot);

    this.time = 0;
    this.initModel();
  }

  initModel() {
    const VERTEBRAE = 30;
    this.vertebrae = VERTEBRAE;

    // 1. Spine curve — gentle S-bend lying in the X-Y plane (side view readable)
    const spinePts = [];
    for (let i = 0; i <= VERTEBRAE - 1; i++) {
      const t = i / (VERTEBRAE - 1);
      const x = -7.5 + t * 15;
      const y = Math.sin(t * Math.PI * 2.2) * 0.9 + 0.4;
      spinePts.push(new THREE.Vector3(x, y, 0));
    }
    this.spineCurve = new THREE.CatmullRomCurve3(spinePts);

    // 2. Vertebral bodies (instanced cylinders aligned to the spine tangent)
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0, roughness: 0.45, metalness: 0.1,
      emissive: 0x334155, emissiveIntensity: 0.25
    });
    this.vertMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.26, 0.26, 0.42, 10), boneMat, VERTEBRAE);
    this.vertMesh.frustumCulled = false;

    // Neural spines (dorsal processes) — instanced boxes riding the spine normal
    this.spineProcessMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.55, 0.12), boneMat, VERTEBRAE);
    this.spineProcessMesh.frustumCulled = false;

    // 3. Contraction-wave glow discs (additive, per-instance color = myotome fire)
    this.glowMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.5, 10, 8),
      new THREE.MeshBasicMaterial({
        color: 0x000000, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false
      }),
      VERTEBRAE
    );
    this.glowMesh.frustumCulled = false;

    // 4. Ribs — 30 pairs of half-torus arcs; posterior pairs are floating (short)
    const RIB_PAIRS = VERTEBRAE;
    this.ribMesh = new THREE.InstancedMesh(
      new THREE.TorusGeometry(0.95, 0.055, 6, 16, Math.PI * 0.92),
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9, roughness: 0.5,
        emissive: 0x475569, emissiveIntensity: 0.2
      }),
      RIB_PAIRS * 2
    );
    this.ribMesh.frustumCulled = false;
    this.ribMeta = [];

    const dummy = new THREE.Object3D();
    const basis = new THREE.Matrix4();
    const xA = new THREE.Vector3(), yA = new THREE.Vector3(), zA = new THREE.Vector3();

    for (let i = 0; i < VERTEBRAE; i++) {
      const t = i / (VERTEBRAE - 1);
      const p = this.spineCurve.getPointAt(t);
      const tangent = this.spineCurve.getTangentAt(t).normalize();

      // Dorsal normal (in-plane 90° rotation of the tangent)
      const dorsal = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();

      // Vertebra body
      dummy.position.copy(p);
      dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
      dummy.scale.setScalar(1.0 - t * 0.35); // taper toward the tail
      dummy.updateMatrix();
      this.vertMesh.setMatrixAt(i, dummy.matrix);

      // Neural spine (dorsal process)
      dummy.position.copy(p).addScaledVector(dorsal, 0.5);
      dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dorsal);
      dummy.scale.setScalar(1.0 - t * 0.3);
      dummy.updateMatrix();
      this.spineProcessMesh.setMatrixAt(i, dummy.matrix);

      // Glow disc (hidden until the wave passes — additive black = invisible)
      dummy.position.copy(p);
      dummy.quaternion.identity();
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      this.glowMesh.setMatrixAt(i, dummy.matrix);

      // Rib pairs — arc plane spans tangent (local X) and ventral-outward (local Y)
      for (const side of [1, -1]) {
        const ventral = new THREE.Vector3(0, -1, side * 0.55).normalize();
        // Orthogonalize ventral against tangent
        ventral.addScaledVector(tangent, -ventral.dot(tangent)).normalize();
        zA.crossVectors(tangent, ventral).normalize();
        basis.makeBasis(xA.copy(tangent), yA.copy(ventral), zA);
        dummy.quaternion.setFromRotationMatrix(basis);

        const isFloating = i >= RIB_PAIRS - 10; // posterior floating ribs
        const ribScale = (1.0 - t * 0.3) * (isFloating ? 0.6 : 1.0);
        dummy.position.copy(p);
        dummy.scale.set(ribScale, ribScale, ribScale);
        dummy.updateMatrix();
        this.ribMesh.setMatrixAt(i * 2 + (side === 1 ? 0 : 1), dummy.matrix);
        this.ribMeta.push({ vertIdx: i, floating: isFloating });
      }
    }

    this.vertMesh.instanceMatrix.needsUpdate = true;
    this.spineProcessMesh.instanceMatrix.needsUpdate = true;
    this.glowMesh.instanceMatrix.needsUpdate = true;
    this.ribMesh.instanceMatrix.needsUpdate = true;

    this.inspectPivot.add(this.vertMesh, this.spineProcessMesh, this.ribMesh, this.glowMesh);

    // 5. Translucent ghost-skin shell (the cutaway context)
    const skinGeo = new THREE.TubeGeometry(this.spineCurve, 60, 1.35, 14, false);
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0x86efac, roughness: 0.2, metalness: 0.0,
      transparent: true, opacity: 0.07,
      side: THREE.DoubleSide, depthWrite: false,
      emissive: 0x166534, emissiveIntensity: 0.5
    });
    this.ghostSkin = new THREE.Mesh(skinGeo, skinMat);
    this.inspectPivot.add(this.ghostSkin);

    // 6. Head vertebrae cluster at the snout end (slightly larger)
    const headBone = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), boneMat);
    headBone.position.copy(this.spineCurve.getPointAt(0));
    headBone.scale.set(1.5, 1.0, 1.1);
    this.inspectPivot.add(headBone);

    // Tail tip vertebrae
    const tailBone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 8), boneMat);
    const tailEnd = this.spineCurve.getPointAt(1);
    tailBone.position.copy(tailEnd);
    tailBone.rotation.z = -Math.PI / 2 - 0.2;
    this.inspectPivot.add(tailBone);

    // Pre-init glow colors to black (invisible until wave passes)
    const c = new THREE.Color(0x000000);
    for (let i = 0; i < VERTEBRAE; i++) this.glowMesh.setColorAt(i, c);
    if (this.glowMesh.instanceColor) this.glowMesh.instanceColor.needsUpdate = true;
  }

  update(delta, params = {}) {
    const speed = params.simSpeed !== undefined ? params.simSpeed : 1.0;
    this.time += delta * speed;

    // Contraction wave: ~2 Hz ripple traveling down the spine
    const waveHead = ((this.time * 6.0) % (this.vertebrae + 10)) - 5;
    const c = new THREE.Color();

    for (let i = 0; i < this.vertebrae; i++) {
      const d = i - waveHead;
      const glow = Math.exp(-(d * d) / 6.0); // Gaussian crest
      const pulse = 0.25 + glow * 0.75;

      // Cyan-white myotome fire through additive glow discs
      c.setRGB(glow * 0.35, glow * 0.95, glow * 1.0);
      this.glowMesh.setColorAt(i, c);

      // Vertebrae brighten subtly as the wave fires
      c.setRGB(0.88 + glow * 0.12, 0.9 + glow * 0.1, 0.94);
      this.vertMesh.setColorAt(i, c);
    }
    if (this.glowMesh.instanceColor) this.glowMesh.instanceColor.needsUpdate = true;
    if (this.vertMesh.instanceColor) this.vertMesh.instanceColor.needsUpdate = true;

    // Ghost skin shimmer
    this.ghostSkin.material.opacity = 0.05 + 0.04 * Math.sin(this.time * 2.0);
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