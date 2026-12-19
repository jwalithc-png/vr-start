import * as THREE from 'three';
import { createIridescentScaleMaterial } from '../../shaders/snakeShaders.js';
import { createSnakeHead, createBodyChain, poseBodyChain } from './snakeParts.js';

/**
 * Stage 2: Serpentine Locomotion
 * Features:
 * - Full-body sinusoidal traveling wave (y = A·sin(kx − ωt)) across 44 instanced segments
 * - Left-right myotome alternation reads as alternating S-curves (3-4 body bends)
 * - Terrain anchor rocks & pegs the body curves push off for thrust
 * - Ground friction dust motes drifting under the glide
 * - Head leads the wave, bobbing with the traveling crest
 */
export class SerpentineLocomotionModel {
  constructor(pos = { x: -75, y: 0, z: 0 }) {
    this.group = new THREE.Group();
    this.group.position.set(pos.x, pos.y, pos.z);

    this.inspectPivot = new THREE.Group();
    this.group.add(this.inspectPivot);

    this.time = 0;
    this.initModel();
  }

  initModel() {
    // 1. Mossy rock terrain slab the snake glides across
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x334155, roughness: 0.85, metalness:0.1,
      emissive: 0x0f172a, emissiveIntensity: 0.4
    });
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10.5, 0.8, 24), rockMat);
    slab.position.set(0, -1.4, 0);
    this.inspectPivot.add(slab);

    // Moss tufts on the slab
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x166534, roughness: 0.9,
      emissive: 0x052e16, emissiveIntensity: 0.45
    });
    for (let i = 0; i < 10; i++) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.4 + Math.random() * 0.5, 8, 6), mossMat);
      tuft.scale.y = 0.3;
      const ang = Math.random() * Math.PI * 2;
      const r = 2.5 + Math.random() * 6;
      tuft.position.set(Math.cos(ang) * r, -0.95, Math.sin(ang) * r);
      this.inspectPivot.add(tuft);
    }

    // 2. Terrain anchor rocks & pegs (thrust points for the body curves)
    const anchorMat = new THREE.MeshStandardMaterial({
      color: 0x475569, roughness: 0.8,
      emissive: 0x1e293b, emissiveIntensity: 0.4
    });
    this.anchors = [];
    const anchorPositions = [
      { x: -4.5, z: 1.6 }, { x: -1.0, z: -1.8 }, { x: 2.5, z: 1.4 }, { x: 5.8, z: -1.2 }
    ];
    for (const a of anchorPositions) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + Math.random() * 0.3, 0), anchorMat);
      rock.position.set(a.x, -0.7, a.z);
      rock.rotation.set(Math.random(), Math.random(), Math.random());
      this.inspectPivot.add(rock);
      this.anchors.push({ mesh: rock, phase: Math.random() * Math.PI * 2 });
    }

    // 3. Sinusoidal body — 44 instanced segments (one draw call)
    this.scaleMat = createIridescentScaleMaterial({
      baseColor: '#15803d',
      accentColor: '#86efac',
      iridescence: 0.5,
      wetSheen: 0.5,
      scaleDensity: 40.0
    });
    this.bodyMesh = createBodyChain(44, this.scaleMat);
    this.bodyMesh.position.set(-4.6, 0.1, 0);
    this.inspectPivot.add(this.bodyMesh);

    // Banded dorsal pattern (diamond-ish bands along the chain)
    const bandColors = [];
    for (let i = 0; i < 44; i++) {
      bandColors.push(i % 6 < 3 ? 0xffffff : 0xbfff00);
    }
    this.bodyMesh.material = this.scaleMat;

    // 4. Head leading the wave
    this.head = createSnakeHead({ scale: 0.5, skinMat: this.scaleMat });
    this.inspectPivot.add(this.head.group);

    // 5. Ground friction dust motes under the glide path
    const dustCount = 90;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    this.dustData = [];
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = THREE.MathUtils.randFloat(-7, 7);
      dustPos[i * 3 + 1] = THREE.MathUtils.randFloat(-1.0, 0.4);
      dustPos[i * 3 + 2] = THREE.MathUtils.randFloat(-2.5, 2.5);
      this.dustData.push({
        speed: THREE.MathUtils.randFloat(0.4, 1.6),
        phase: Math.random() * Math.PI * 2
      });
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xa7f3d0, size: 0.12, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.dust = new THREE.Points(dustGeo, dustMat);
    this.inspectPivot.add(this.dust);
  }

  update(delta, params = {}) {
    const speed = params.simSpeed !== undefined ? params.simSpeed : 1.0;
    const slither = params.slitherSpeed !== undefined ? params.slitherSpeed : 1.0;
    this.time += delta * speed;

    // Traveling sine wave: y(x,t) = A·sin(kx − ωt), ω set by slither speed (~1 Hz)
    const head = poseBodyChain(this.bodyMesh, this.time, {
      amp: 0.62,
      k: 0.34,
      omega: Math.PI * 2 * 0.9 * slither,
      dx: 0.4,
      rHead: 0.5,
      rTail: 0.08,
      tailBoost: 0.7,
      baseY: 0
    });

    // Head rides the wave crest
    this.head.group.position.set(
      this.bodyMesh.position.x + head.x - 0.35,
      this.bodyMesh.position.y + head.y + 0.15,
      0
    );
    this.head.group.rotation.z = head.rotZ * 0.6 - 0.1;
    this.head.group.rotation.y = Math.sin(this.time * Math.PI * 2 * 0.9 * slither) * 0.12;

    // Anchor rocks flash a contact glow when a wave crest passes over them
    const wavePos = (this.time * Math.PI * 2 * 0.9 * slither) / 0.34; // crest index
    for (const a of this.anchors) {
      const rockX = a.mesh.position.x + 4.6; // world-ish x within model
      const crestDist = Math.abs((rockX % 8) - (wavePos % 8));
      const contact = Math.max(0, 1.0 - crestDist * 0.5);
      a.mesh.scale.setScalar(1.0 + contact * 0.12);
    }

    // Dust drift under the glide
    const pos = this.dust.geometry.attributes.position;
    for (let i = 0; i < this.dustData.length; i++) {
      const d = this.dustData[i];
      let x = pos.getX(i) + d.speed * delta * speed * slither;
      if (x > 7.2) x = -7.2;
      pos.setX(i, x);
      pos.setY(i, pos.getY(i) + Math.sin(this.time * 2.0 + d.phase) * 0.004);
    }
    pos.needsUpdate = true;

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