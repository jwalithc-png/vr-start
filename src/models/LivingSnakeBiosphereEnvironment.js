import * as THREE from 'three';

/**
 * Living Snake Biosphere — Rainforest Canopy Tunnel Environment
 *
 * Features:
 * 1. Organic mossy canopy tunnel spanning X: -140 to +260 (BackSide interior view)
 * 2. Volumetric-style sunbeam cones (AdditiveBlending, depthWrite:false) swaying through the canopy
 * 3. Curved mossy vines wrapping the tunnel (CatmullRomCurve3 + TubeGeometry)
 * 4. 1,500 GPU-instanced floating spores & fireflies (InstancedMesh, additive glow)
 * 5. Instanced canopy frond/leaf clusters for dense rainforest silhouette
 * 6. Atmospheric depth haze particles + mossy forest floor
 * 7. .update(delta, simParams) — wind sway, spore drift, firefly pulse
 * 8. .dispose() — full GPU geometry/material/texture teardown
 *
 * Scene fog/background are applied by SceneManager.setEnvironment() from the
 * module registry (sceneFogColor / sceneFogDensity), so this environment only
 * adds local atmospheric haze — it never overrides scene.fog.
 */
export class LivingSnakeBiosphereEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'LivingSnakeBiosphereEnvironment';
    this.scene.add(this.group);

    this.time = 0;

    this.initCanopyTunnel();
    this.initSunbeams();
    this.initVines();
    this.initSporesAndFireflies();
    this.initCanopyFronds();
    this.initAtmosphericHaze();
    this.initForestFloor();
  }

  // ---------------------------------------------------------------------
  // 1. Organic mossy canopy tunnel (interior BackSide tube)
  // ---------------------------------------------------------------------
  initCanopyTunnel() {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-140, 0, 0),
      new THREE.Vector3(-90, 4, 6),
      new THREE.Vector3(-40, -2, -5),
      new THREE.Vector3(10, 5, 7),
      new THREE.Vector3(70, -1, -4),
      new THREE.Vector3(130, 4, 5),
      new THREE.Vector3(200, 0, 0),
      new THREE.Vector3(260, 2, 0)
    ]);

    const tubeGeo = new THREE.TubeGeometry(curve, 160, 30, 28, false);

    // Sculpt organic bark / mossy ridge displacement
    const posAttr = tubeGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      const bump =
        Math.sin(x * 0.18 + y * 0.22) * Math.cos(z * 0.20) * 1.8 +
        Math.sin(y * 0.5 + z * 0.4) * 0.7;
      posAttr.setXYZ(i, x, y + bump * 0.35, z + bump * 0.35);
    }
    tubeGeo.computeVertexNormals();

    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x14351a,        // Deep rainforest moss green
      roughness: 0.85,
      metalness: 0.05,
      side: THREE.BackSide,   // Interior view (inside the canopy tunnel)
      emissive: 0x08210d,
      emissiveIntensity: 0.45
    });

    this.canopyMesh = new THREE.Mesh(tubeGeo, tubeMat);
    this.group.add(this.canopyMesh);
  }

  // ---------------------------------------------------------------------
  // 2. Volumetric sunbeam cones (additive, no depth write)
  // ---------------------------------------------------------------------
  initSunbeams() {
    this.sunbeams = [];
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xd9f99d,
      transparent: true,
      opacity: 0.10,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const beamXs = [-110, -60, -10, 40, 90, 140, 190, 235];
    beamXs.forEach((x, idx) => {
      const h = 46;
      const geo = new THREE.ConeGeometry(6.5 + (idx % 3) * 1.5, h, 20, 1, true);
      const beam = new THREE.Mesh(geo, beamMat.clone());
      beam.position.set(x, 20, (idx % 2 === 0 ? 4 : -4));
      beam.rotation.x = Math.PI; // apex up, widening downward
      beam.userData.phase = Math.random() * Math.PI * 2;
      beam.userData.baseOpacity = 0.07 + Math.random() * 0.06;
      this.sunbeams.push(beam);
      this.group.add(beam);
    });
  }

  // ---------------------------------------------------------------------
  // 3. Curved mossy vines (CatmullRomCurve3 + TubeGeometry)
  // ---------------------------------------------------------------------
  initVines() {
    this.vines = [];
    const vineMat = new THREE.MeshStandardMaterial({
      color: 0x3f6212,
      roughness: 0.75,
      metalness: 0.08,
      emissive: 0x1a2e05,
      emissiveIntensity: 0.3
    });

    for (let v = 0; v < 14; v++) {
      const startX = THREE.MathUtils.randFloat(-135, 250);
      const startAngle = Math.random() * Math.PI * 2;
      const radius = 24 + Math.random() * 5;
      const pts = [];
      const turns = 1.5 + Math.random() * 2.0;
      const segs = 22;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const ang = startAngle + t * Math.PI * 2 * turns;
        const x = startX + t * 34;
        const r = radius * (1.0 - t * 0.15);
        pts.push(new THREE.Vector3(
          x,
          Math.sin(ang) * r * 0.6 + Math.cos(t * Math.PI) * 4,
          Math.cos(ang) * r
        ));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 60, 0.28 + Math.random() * 0.3, 7, false);
      const vine = new THREE.Mesh(geo, vineMat);
      vine.userData.phase = Math.random() * Math.PI * 2;
      this.vines.push(vine);
      this.group.add(vine);
    }
  }

  // ---------------------------------------------------------------------
  // 4. 1,500 GPU-instanced floating spores & fireflies
  // ---------------------------------------------------------------------
  initSporesAndFireflies() {
    const count = 1500;
    const geo = new THREE.IcosahedronGeometry(0.16, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.sporeMesh = new THREE.InstancedMesh(geo, mat, count);
    this.sporeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sporeData = [];

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const x = THREE.MathUtils.randFloat(-140, 260);
      const angle = Math.random() * Math.PI * 2;
      const radius = THREE.MathUtils.randFloat(2.0, 26.0);
      const y = Math.sin(angle) * radius;
      const z = Math.cos(angle) * radius;

      // ~30% warm fireflies, ~70% cool green spores
      const isFirefly = Math.random() < 0.30;
      const scale = isFirefly
        ? THREE.MathUtils.randFloat(0.5, 1.1)
        : THREE.MathUtils.randFloat(0.3, 0.7);

      this.sporeData.push({
        x, y, z,
        baseY: y,
        baseZ: z,
        scale,
        isFirefly,
        bobSpeed: THREE.MathUtils.randFloat(0.4, 1.4),
        bobAmp: THREE.MathUtils.randFloat(0.6, 2.4),
        driftSpeed: THREE.MathUtils.randFloat(1.5, 6.0),
        phase: Math.random() * Math.PI * 2,
        pulse: Math.random() * Math.PI * 2
      });

      dummy.position.set(x, y, z);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      this.sporeMesh.setMatrixAt(i, dummy.matrix);

      if (isFirefly) {
        color.setHSL(0.13 + Math.random() * 0.05, 0.95, 0.6); // warm gold-green
      } else {
        color.setHSL(0.30 + Math.random() * 0.08, 0.7, 0.55); // cool spore green
      }
      this.sporeMesh.setColorAt(i, color);
    }

    if (this.sporeMesh.instanceColor) this.sporeMesh.instanceColor.needsUpdate = true;
    this.sporeMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.sporeMesh);
  }

  // ---------------------------------------------------------------------
  // 5. Instanced canopy frond / leaf clusters (dense rainforest silhouette)
  // ---------------------------------------------------------------------
  initCanopyFronds() {
    const count = 320;
    // Simple diamond-shaped frond
    const geo = new THREE.ConeGeometry(1.0, 3.2, 4, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.8,
      metalness: 0.05,
      side: THREE.DoubleSide,
      emissive: 0x052e16,
      emissiveIntensity: 0.35
    });

    this.frondMesh = new THREE.InstancedMesh(geo, mat, count);
    this.frondData = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const x = THREE.MathUtils.randFloat(-140, 260);
      const angle = Math.random() * Math.PI * 2;
      // Hang near the upper-inner canopy wall
      const radius = THREE.MathUtils.randFloat(18, 28);
      const y = Math.abs(Math.sin(angle)) * radius;
      const z = Math.cos(angle) * radius;

      const scale = THREE.MathUtils.randFloat(0.8, 1.8);
      this.frondData.push({
        x, y, z, scale,
        rotZ: Math.random() * Math.PI * 2,
        swayPhase: Math.random() * Math.PI * 2
      });

      dummy.position.set(x, y, z);
      dummy.rotation.set(Math.random() * 0.6, Math.random() * Math.PI * 2, this.frondData[i].rotZ);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      this.frondMesh.setMatrixAt(i, dummy.matrix);
    }
    this.frondMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.frondMesh);
  }

  // ---------------------------------------------------------------------
  // 6. Atmospheric depth haze (additive points, never touches scene.fog)
  // ---------------------------------------------------------------------
  initAtmosphericHaze() {
    const count = 900;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      positions[idx] = THREE.MathUtils.randFloat(-140, 260);
      const angle = Math.random() * Math.PI * 2;
      const r = THREE.MathUtils.randFloat(1.0, 24.0);
      positions[idx + 1] = Math.sin(angle) * r;
      positions[idx + 2] = Math.cos(angle) * r;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      size: 1.6,
      color: 0x86efac,
      transparent: true,
      opacity: 0.10,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.haze = new THREE.Points(geo, mat);
    this.group.add(this.haze);
  }

  // ---------------------------------------------------------------------
  // 7. Mossy forest floor
  // ---------------------------------------------------------------------
  initForestFloor() {
    const geo = new THREE.PlaneGeometry(460, 70, 40, 6);
    const posAttr = geo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      posAttr.setZ(i, Math.sin(x * 0.2) * Math.cos(y * 0.3) * 1.4);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x1a3a1c,
      roughness: 0.95,
      metalness: 0.0,
      emissive: 0x061f0a,
      emissiveIntensity: 0.4
    });
    this.floor = new THREE.Mesh(geo, mat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.set(60, -20, 0);
    this.group.add(this.floor);
  }

  // ---------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------
  update(delta, params = {}) {
    const speedMult = params.simSpeed !== undefined ? params.simSpeed : 1.0;
    const thermalGlow = params.thermalGlow !== undefined ? params.thermalGlow : 1.0;
    this.time += delta * speedMult;

    // 1. Sunbeam sway + breathing glow
    this.sunbeams.forEach((beam, idx) => {
      const p = this.time * 0.35 + beam.userData.phase;
      beam.rotation.z = Math.sin(p) * 0.06;
      beam.rotation.x = Math.PI + Math.sin(p * 0.7) * 0.03;
      beam.material.opacity =
        beam.userData.baseOpacity * (0.7 + 0.3 * Math.sin(this.time * 1.2 + idx)) *
        (0.6 + 0.4 * thermalGlow);
    });

    // 2. Vine sway
    this.vines.forEach((vine) => {
      vine.rotation.z = Math.sin(this.time * 0.5 + vine.userData.phase) * 0.03;
      vine.rotation.x = Math.cos(this.time * 0.4 + vine.userData.phase) * 0.02;
    });

    // 3. Spores & fireflies: drift along X, bob vertically, pulse firefly glow
    if (this.sporeMesh) {
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      for (let i = 0; i < this.sporeData.length; i++) {
        const d = this.sporeData[i];
        d.x += d.driftSpeed * delta * speedMult;
        if (d.x > 262) d.x = -140;

        const bob = Math.sin(this.time * d.bobSpeed + d.phase) * d.bobAmp;
        const y = d.baseY + bob;
        const z = d.baseZ + Math.cos(this.time * d.bobSpeed * 0.7 + d.phase) * d.bobAmp * 0.4;

        dummy.position.set(d.x, y, z);

        // Fireflies pulse brighter; spores steady
        let pulseScale = d.scale;
        if (d.isFirefly) {
          const pulse = 0.6 + 0.4 * Math.sin(this.time * 3.0 + d.pulse);
          pulseScale = d.scale * (0.8 + pulse * 0.5 * (0.5 + 0.5 * thermalGlow));
        }
        dummy.scale.set(pulseScale, pulseScale, pulseScale);
        dummy.updateMatrix();
        this.sporeMesh.setMatrixAt(i, dummy.matrix);
      }
      this.sporeMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Canopy frond sway
    if (this.frondMesh) {
      const dummy = new THREE.Object3D();
      for (let i = 0; i < this.frondData.length; i++) {
        const f = this.frondData[i];
        dummy.position.set(f.x, f.y, f.z);
        dummy.rotation.set(
          Math.sin(this.time * 0.6 + f.swayPhase) * 0.12,
          f.rotZ,
          f.rotZ + Math.cos(this.time * 0.5 + f.swayPhase) * 0.10
        );
        dummy.scale.set(f.scale, f.scale, f.scale);
        dummy.updateMatrix();
        this.frondMesh.setMatrixAt(i, dummy.matrix);
      }
      this.frondMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Haze slow drift
    if (this.haze) {
      const pos = this.haze.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i) + 3.0 * delta * speedMult;
        if (x > 260) x = -140;
        pos.setX(i, x);
      }
      pos.needsUpdate = true;
      this.haze.material.opacity = 0.08 + 0.04 * Math.sin(this.time * 0.6);
    }
  }

  // ---------------------------------------------------------------------
  // Dispose
  // ---------------------------------------------------------------------
  dispose() {
    this.group.traverse((obj) => {
      if (obj.isMesh || obj.isPoints || obj.isLine) {
        if (obj.geometry) obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          if (m.map) m.map.dispose();
          if (m.normalMap) m.normalMap.dispose();
          if (m.emissiveMap) m.emissiveMap.dispose();
          m.dispose();
        });
      }
    });
    this.group.clear();
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}