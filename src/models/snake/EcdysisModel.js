import * as THREE from 'three';
import { createEcdysisPeelMaterial } from '../../shaders/snakeShaders.js';
import { createSnakeHead } from './snakeParts.js';

/**
 * Stage 9: Ecdysis — Translucent Peel & Iridescent Scale Renewal
 * Features:
 * - Snake draped over a mossy branch, mid-shed
 * - Milky translucent old skin peels smoothly BACKWARD from snout to tail —
 *   the peel front (glowing lip) travels along the body as uPeel advances
 * - Fresh vibrant iridescent scales revealed underneath (peel shader blend)
 * - The shed old-skin tube curls off behind the tail and fades away
 * - Iridescent shimmer sparkles at the peel front
 * - Cycle: old skin dulls ➔ peel travels snout→tail ➔ fully shed ➔ reset
 */
export class EcdysisModel {
  constructor(pos = { x: 240, y: 0, z: 0 }) {
    this.group = new THREE.Group();
    this.group.position.set(pos.x, pos.y, pos.z);

    this.inspectPivot = new THREE.Group();
    this.group.add(this.inspectPivot);

    this.time = 0;
    this.initModel();
  }

  initModel() {
    // 1. Mossy branch the snake drapes over (shedding friction surface)
    const barkMat = new THREE.MeshStandardMaterial({
      color: 0x4a3728, roughness: 0.9, metalness:0.05,
      emissive: 0x1c1208, emissiveIntensity: 0.3
    });
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 16, 12), barkMat);
    branch.rotation.z = Math.PI / 2;
    branch.position.set(0, -1.4, 0);
    this.inspectPivot.add(branch);

    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x166534, roughness: 0.85,
      emissive: 0x052e16, emissiveIntensity: 0.4
    });
    for (let i = 0; i < 5; i++) {
      const moss = new THREE.Mesh(new THREE.SphereGeometry(0.4 + Math.random() * 0.3, 10, 8), mossMat);
      moss.scale.y = 0.3;
      moss.position.set(-5.5 + i * 2.6, -0.75, (Math.random() - 0.5) * 0.8);
      this.inspectPivot.add(moss);
    }

    // 2. Body curve — gentle S-drape over the branch (snout at +X end)
    this.bodyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(6.4, 0.4, 0.4),   // snout end (peel starts here)
      new THREE.Vector3(4.2, 0.9, -0.3),
      new THREE.Vector3(1.5, 0.2, 0.5),
      new THREE.Vector3(-1.5, 0.8, -0.4),
      new THREE.Vector3(-4.2, 0.1, 0.3),
      new THREE.Vector3(-6.4, -0.5, 0)    // tail end (peel finishes here)
    ]);

    // 3. Shedding body — peel shader: old milky skin ➔ fresh iridescent scales
    this.peelMat = createEcdysisPeelMaterial({
      oldColor: '#e2e8f0',     // milky translucent old skin
      newColor: '#22c55e',     // fresh vibrant green
      accentColor: '#a3e635',  // iridescent accent at the peel lip
      peelSpeed: 1.0
    });
    this.body = new THREE.Mesh(
      new THREE.TubeGeometry(this.bodyCurve, 110, 0.5, 12, false),
      this.peelMat
    );
    this.inspectPivot.add(this.body);

    // 4. Head at the snout end (fresh scales already iridescent)
    this.head = createSnakeHead({ scale: 0.8, skinMat: new THREE.MeshStandardMaterial({
      color: 0x22c55e, roughness: 0.25, metalness: 0.2,
      emissive: 0x166534, emissiveIntensity: 0.5
    }), brilleOpacity: 0.35 });
    const headPos = this.bodyCurve.getPointAt(0);
    const headTan = this.bodyCurve.getTangentAt(0);
    this.head.group.position.copy(headPos);
    this.head.group.rotation.z = Math.atan2(headTan.y, headTan.x);
    this.inspectPivot.add(this.head.group);

    // 5. Shed old-skin tube — curls off behind the tail as the peel completes;
    //    opacity fades out over the cycle
    this.shedSkinMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9, roughness: 0.35,
      emissive: 0xcbd5e1, emissiveIntensity: 0.3,
      transparent: true, opacity: 0.75,
      side: THREE.DoubleSide, depthWrite: false
    });
    this.shedSkin = new THREE.Mesh(
      new THREE.TubeGeometry(this.bodyCurve, 80, 0.54, 10, false),
      this.shedSkinMat
    );
    this.inspectPivot.add(this.shedSkin);

    // 6. Peel-front lip — glowing ring riding the body at the peel front
    this.lipMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.peelLip = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 8, 24), this.lipMat);
    this.inspectPivot.add(this.peelLip);

    // 7. Iridescent renewal sparkles — small additive sprites swirling at the
    //    peel front as fresh scales glisten
    this.sparkCount = 24;
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0x86efac, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 4), this.sparkMat, this.sparkCount);
    this.sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparks.frustumCulled = false;
    this.inspectPivot.add(this.sparks);
  }

  update(delta, params = {}) {
    const speed = params.simSpeed !== undefined ? params.simSpeed : 1.0;
    this.time += delta * speed;

    // --- Shedding cycle: ~12 s per full peel ---
    const cycle = 12.0 / Math.max(0.5, speed);
    const phase = (this.time % cycle) / cycle; // 0..1

    // Peel progress: 0-15% old skin dulls, 15-85% peel travels snout→tail,
    // 85-100% fully shed (sparkle burst), then reset
    let peel = 0;
    if (phase < 0.15) peel = 0;
    else if (phase < 0.85) peel = (phase - 0.15) / 0.70;
    else peel = 1;

    // Drive the peel shader (front travels along vUv.x = snout→tail)
    if (this.peelMat.uniforms) {
      this.peelMat.uniforms.uTime.value = this.time;
      this.peelMat.uniforms.uPeel.value = peel;
      this.peelMat.uniforms.uPeelSpeed.value = 0.6 + Math.sin(phase * Math.PI) * 0.8;
    }

    // Peel-front lip rides the body at the advancing front position
    const lipT = Math.min(0.999, 0.02 + peel * 0.96);
    const lipPos = this.bodyCurve.getPointAt(lipT);
    const lipTan = this.bodyCurve.getTangentAt(lipT);
    this.peelLip.position.copy(lipPos);
    this.peelLip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), lipTan);
    const lipVisible = phase > 0.13 && phase < 0.9;
    this.peelLip.visible = lipVisible;
    this.lipMat.opacity = lipVisible ? 0.7 + Math.sin(this.time * 7) * 0.25 : 0;

    // Shed old skin: stays attached while peeling, then curls off and fades.
    // Simulate the curl by shrinking the shed tube toward the tail end and
    // dropping its opacity as the peel completes.
    const shedFade = phase < 0.85 ? 1 : Math.max(0, 1 - (phase - 0.85) / 0.15);
    this.shedSkinMat.opacity = 0.75 * shedFade * (phase < 0.15 ? 1.0 : 0.9);
    const curl = phase >= 0.85 ? (phase - 0.85) / 0.15 : 0;
    this.shedSkin.scale.set(1 - curl * 0.5, 1 - curl * 0.5, 1 - curl * 0.3);
    this.shedSkin.position.set(-curl * 2.5, -curl * 1.2, curl * 0.8);
    this.shedSkin.rotation.z = curl * 1.6;
    this.shedSkin.visible = shedFade > 0.01;

    // Renewal sparkles swirl around the peel front
    const dummy = new THREE.Object3D();
    const sparkActive = phase > 0.13 && phase < 0.95;
    for (let i = 0; i < this.sparkCount; i++) {
      if (!sparkActive) {
        dummy.position.set(0, -100, 0); // park off-screen
        dummy.scale.setScalar(0.001);
      } else {
        const ang = this.time * 2.2 + (i / this.sparkCount) * Math.PI * 2;
        const rr = 0.5 + Math.sin(this.time * 3 + i * 1.3) * 0.35;
        const jitterT = lipT + Math.sin(i * 2.7 + this.time) * 0.03;
        const base = this.bodyCurve.getPointAt(Math.min(0.999, Math.max(0.001, jitterT)));
        dummy.position.set(
          base.x + Math.cos(ang) * rr,
          base.y + Math.sin(ang) * rr * 0.8,
          base.z + Math.sin(ang * 0.7) * rr * 0.5
        );
        const tw = 0.6 + Math.sin(this.time * 9 + i * 2.1) * 0.4;
        dummy.scale.setScalar(tw);
      }
      dummy.updateMatrix();
      this.sparks.setMatrixAt(i, dummy.matrix);
    }
    this.sparks.instanceMatrix.needsUpdate = true;
    this.sparkMat.opacity = sparkActive ? 0.7 + Math.sin(this.time * 5) * 0.2 : 0;

    // Fresh-scales shimmer: head bobs gently, iridescent head material pulses
    this.head.group.rotation.z += Math.sin(this.time * 1.2) * 0.001;
    this.head.group.position.y = headPos.y + Math.sin(this.time * 1.5) * 0.04;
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