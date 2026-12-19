import * as THREE from 'three';

/**
 * Shared procedural snake anatomy parts for the Snakes module models.
 *
 * 1. createSnakeHead()      — stylized wedge head (skull, snout, eyes + brille,
 *                             nostrils, mouth seam, optional hinged lower jaw)
 * 2. createBodyChain()      — InstancedMesh sphere chain for sinusoidal bodies
 * 3. poseBodyChain()        — per-frame traveling-wave pose (Stage 2/3 motion)
 * 4. createCoilPoints()     — spiral coil curve points (Stage 1/8 coiled bodies)
 *
 * Conventions match the heart models: constructor takes { x, y, z }, meshes live
 * under an inspectPivot for spin, update(delta, params) drives animation.
 * Head faces +X (camera views from +Z), body runs along X with snout at +X.
 */

// ---------------------------------------------------------------------------
// 1. Snake head (snout points +X, eyes on top, brille = transparent spectacle)
// ---------------------------------------------------------------------------
export function createSnakeHead(opts = {}) {
  const skinMat = opts.skinMat || new THREE.MeshStandardMaterial({
    color: opts.color || 0x4d7c0f,
    roughness: 0.45,
    metalness: 0.1,
    emissive: opts.emissive || 0x1a2e05,
    emissiveIntensity: 0.3
  });
  const scale = opts.scale || 1;

  const group = new THREE.Group();

  // Skull wedge (stretched sphere) + pointed snout cone
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), skinMat);
  skull.scale.set(1.45, 0.88, 1.0);
  group.add(skull);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.5, 16), skinMat);
  snout.rotation.z = -Math.PI / 2;
  snout.position.set(1.6, -0.05, 0);
  group.add(snout);

  // Eyes (golden reptilian) + transparent brille caps
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.15,
    metalness: 0.3,
    emissive: 0xa16207,
    emissiveIntensity: 0.55
  });
  const brilleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.05,
    metalness: 0.0,
    transparent: true,
    opacity: opts.brilleOpacity !== undefined ? opts.brilleOpacity : 0.28,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const eyes = [];
  const brilles = [];
  for (const side of [1, -1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), eyeMat);
    eye.position.set(0.55, 0.62, side * 0.62);
    group.add(eye);
    eyes.push(eye);

    const brille = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), brilleMat);
    brille.position.copy(eye.position);
    brille.position.y += 0.02;
    group.add(brille);
    brilles.push(brille);
  }

  // Vertical slit pupils
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a });
  for (const eye of eyes) {
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), pupilMat);
    pupil.position.set(0.24, 0, 0);
    eye.add(pupil);
  }

  // Nostrils (two tiny dark pits near the snout tip)
  const nostrilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
  for (const side of [1, -1]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), nostrilMat);
    nostril.position.set(2.05, 0.28, side * 0.22);
    group.add(nostril);
  }

  // Mouth seam (dark thin wedge along the lower front)
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.8 });
  const seam = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.07, 1.5), seamMat);
  seam.position.set(0.55, -0.52, 0);
  group.add(seam);

  // Hinged lower jaw (rotate jawPivot.rotation.z to open; negative = open down)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(-0.35, -0.5, 0);
  const jawMat = skinMat.clone();
  jawMat.color.multiplyScalar(0.85);
  const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.9, 12), jawMat);
  jaw.rotation.z = -Math.PI / 2;
  jaw.position.set(1.1, -0.18, 0);
  jawPivot.add(jaw);
  group.add(jawPivot);

  // Mouth cavity (dark interior revealed when the jaw opens)
  const cavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x4c0519, roughness: 0.6, side: THREE.BackSide })
  );
  cavity.position.set(0.35, -0.35, 0);
  cavity.scale.set(1.5, 0.8, 1.0);
  group.add(cavity);

  group.scale.setScalar(scale);

  return { group, skull, snout, eyes, brilles, jawPivot, cavity, skinMat };
}

// ---------------------------------------------------------------------------
// 2. Instanced body chain (one draw call for the whole sinusoidal body)
// ---------------------------------------------------------------------------
export function createBodyChain(count = 40, mat) {
  const geo = new THREE.SphereGeometry(1, 14, 10);
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Instances move every frame — a stale bounding sphere would cull the body
  mesh.frustumCulled = false;
  return mesh;
}

// ---------------------------------------------------------------------------
// 3. Traveling-wave pose for the body chain
//    Returns head transform info so callers can parent/pose the head mesh.
// ---------------------------------------------------------------------------
export function poseBodyChain(mesh, time, opts = {}) {
  const {
    amp = 0.5,               // lateral wave amplitude
    k = 0.34,                // spatial frequency (radians per segment)
    omega = Math.PI * 2,     // temporal frequency (rad/s)
    dx = 0.42,               // rest spacing between segments
    rHead = 0.5,             // radius at the head end
    rTail = 0.1,             // radius at the tail end
    baseX = 0,
    baseY = 0,
    tailBoost = 0.65,        // tail waves more than the head (0..1)
    thickness = 1.0
  } = opts;

  const n = mesh.count;
  const dummy = new THREE.Object3D();
  let head = { x: baseX, y: baseY, rotZ: 0 };

  for (let i = 0; i < n; i++) {
    const s = i / (n - 1); // 0 = head, 1 = tail
    const r = (rHead + (rTail - rHead) * Math.pow(s, 1.5)) * thickness;
    const a = amp * (1.0 - tailBoost * (1.0 - s)); // head small, tail big
    const phase = omega * time - k * i;
    const y = baseY + Math.sin(phase) * a;
    const x = baseX + i * dx * (1.0 - 0.12 * Math.cos(phase)); // slight stretch/compress
    const dyDi = a * k * Math.cos(phase);

    dummy.position.set(x, y, 0);
    dummy.scale.set(r * 1.2, r, r);
    dummy.rotation.z = Math.atan2(dyDi, dx);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    if (i === 0) head = { x, y, rotZ: dummy.rotation.z };
  }
  mesh.instanceMatrix.needsUpdate = true;
  return head;
}

// ---------------------------------------------------------------------------
// 4. Spiral coil curve points (side-view cinnamon-roll coil in the X-Y plane)
// ---------------------------------------------------------------------------
export function createCoilPoints(opts = {}) {
  const {
    cx = 0, cy = 0,
    turns = 2.6,
    r0 = 3.2, r1 = 1.15,
    segments = 72,
    zJitter = 0.12
  } = opts;
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const ang = t * Math.PI * 2 * turns;
    const r = r0 + (r1 - r0) * t;
    pts.push(new THREE.Vector3(
      cx + Math.cos(ang) * r,
      cy + Math.sin(ang) * r,
      Math.sin(ang * 3) * zJitter
    ));
  }
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
}

// ---------------------------------------------------------------------------
// 5. Per-instance color banding helper (diamond/banded reptile pattern)
// ---------------------------------------------------------------------------
export function applyBandColors(mesh, colors) {
  const c = new THREE.Color();
  for (let i = 0; i < mesh.count; i++) {
    c.set(colors[i % colors.length]);
    mesh.setColorAt(i, c);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}