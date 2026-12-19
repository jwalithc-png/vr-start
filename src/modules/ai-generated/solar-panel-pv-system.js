import * as THREE from 'three';
import { makePBRMaterial, createRoundedPart, createFresnelBioMaterial, createEnergyConduitMaterial, disposeObject3D } from '../../vfx/SimulationVFX.js';

function buildStageMeshes(i) {
  const group = new THREE.Group();
  let updateFn;

  if (i === 0) {
    // Stage 1: Solar Photon Bombardment
    const panelMat = makePBRMaterial('glass', { color: 0x1a237e, opacity: 0.85, transparent: true });
    const frameMat = makePBRMaterial('brushed-metal');
    const panel = createRoundedPart(4, 0.15, 2.5, 0.05, panelMat);
    panel.userData.aiPartName = 'Monocrystalline Panel';
    panel.rotation.x = -0.6;
    group.add(panel);

    const frame = createRoundedPart(4.3, 0.12, 2.8, 0.03, frameMat);
    frame.position.y = -0.1;
    frame.userData.aiPartName = 'Panel Frame';
    group.add(frame);

    // Sun sphere
    const sunGeo = new THREE.SphereGeometry(1.5, 32, 32);
    const sunMat = makePBRMaterial('chrome', { color: 0xffdd44, emissive: 0xffaa00, emissiveIntensity: 2.6 });
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.set(5, 4, -3);
    sun.userData.aiPartName = 'Sun';
    group.add(sun);

    // Photon particles (InstancedMesh)
    const photonGeo = new THREE.SphereGeometry(0.04, 6, 6);
    const photonMat = makePBRMaterial('chrome', { color: 0xffd700, emissive: 0xffd700, emissiveIntensity: 1.8 });
    const photons = new THREE.InstancedMesh(photonGeo, photonMat, 200);
    photons.userData.aiPartName = 'Photon Stream';
    group.add(photons);

    const _mat4 = new THREE.Matrix4();
    const _pos = new THREE.Vector3();
    const _quat = new THREE.Quaternion();
    const _scale = new THREE.Vector3(1, 1, 1);
    const offsets = Array.from({ length: 200 }, () => ({
      t: Math.random(), speed: 0.5 + Math.random() * 0.5,
      xOff: (Math.random() - 0.5) * 3, yOff: (Math.random() - 0.5) * 2
    }));

    updateFn = (delta, simParams) => {
      const intensity = (simParams?.sunlightintensity ?? 1000) / 1400;
      const tilt = ((simParams?.paneltiltangle ?? 35) * Math.PI) / 180;
      panel.rotation.x = -tilt;
      frame.rotation.x = -tilt;
      sunMat.emissiveIntensity = 1.4 + intensity * 1.2;
      for (let j = 0; j < 200; j++) {
        const o = offsets[j];
        o.t += delta * o.speed * intensity;
        if (o.t > 1) o.t -= 1;
        _pos.set(5 - o.t * 9 + o.xOff * (1 - o.t), 4 - o.t * 3.5 + o.yOff, -3 + o.t * 2);
        _mat4.compose(_pos, _quat, _scale);
        photons.setMatrixAt(j, _mat4);
      }
      photons.instanceMatrix.needsUpdate = true;
    };
  } else if (i === 1) {
    // Stage 2: P-N Junction & Photovoltaic Effect
    const pMat = makePBRMaterial('stone', { color: 0xcc4444 });
    const nMat = makePBRMaterial('stone', { color: 0x4466cc });
    const pLayer = createRoundedPart(3, 0.5, 2, 0.08, pMat);
    pLayer.position.set(-1.2, 0.4, 0);
    pLayer.userData.aiPartName = 'P-Type Silicon (Boron)';
    group.add(pLayer);

    const nLayer = createRoundedPart(3, 0.5, 2, 0.08, nMat);
    nLayer.position.set(1.2, -0.4, 0);
    nLayer.userData.aiPartName = 'N-Type Silicon (Phosphorus)';
    group.add(nLayer);

    // Depletion zone
    const dzMat = createFresnelBioMaterial({ color: 0x88ffaa, rimColor: 0xffffff, rimPower: 2.5, rimIntensity: 1.6, pulseSpeed: 4.0, opacity: 0.7 });
    const dzGeo = new THREE.BoxGeometry(3.5, 0.15, 2);
    const dzMesh = new THREE.Mesh(dzGeo, dzMat);
    dzMesh.userData.aiPartName = 'Depletion Zone';
    group.add(dzMesh);

    // Electron/hole particles
    const eGeo = new THREE.SphereGeometry(0.06, 8, 8);
    const eMat = makePBRMaterial('chrome', { color: 0x4488ff, emissive: 0x2244ff, emissiveIntensity: 1.5 });
    const electrons = new THREE.InstancedMesh(eGeo, eMat, 60);
    electrons.userData.aiPartName = 'Free Electrons';
    group.add(electrons);

    const hGeo = new THREE.SphereGeometry(0.06, 8, 8);
    const hMat = makePBRMaterial('chrome', { color: 0xff4444, emissive: 0xff2222, emissiveIntensity: 1.5 });
    const holes = new THREE.InstancedMesh(hGeo, hMat, 60);
    holes.userData.aiPartName = 'Electron Holes';
    group.add(holes);

    const _m4 = new THREE.Matrix4();
    const _p3 = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(1, 1, 1);
    const eOff = Array.from({ length: 60 }, () => ({ x: Math.random() * 3 - 1.5, y: Math.random(), phase: Math.random() * Math.PI * 2 }));

    updateFn = (delta, simParams) => {
      const flow = simParams?.electronflowspeed ?? 1;
      dzMat.uniforms.uTime.value += delta;
      dzMat.uniforms.uRimIntensity.value = 0.3 + 0.9 * (0.5 + 0.5 * Math.sin(dzMat.uniforms.uTime.value * 4));
      for (let j = 0; j < 60; j++) {
        const o = eOff[j];
        o.y += delta * flow * 1.2;
        if (o.y > 1) o.y -= 1;
        _p3.set(o.x, -0.8 + o.y * 1.6, Math.sin(o.phase + dzMat.uniforms.uTime.value) * 0.5);
        _m4.compose(_p3, _q, _s);
        electrons.setMatrixAt(j, _m4);
        holes.setMatrixAt(j, _m4.clone().setPosition(o.x, 0.8 - o.y * 1.6, Math.cos(o.phase) * 0.5));
      }
      electrons.instanceMatrix.needsUpdate = true;
      holes.instanceMatrix.needsUpdate = true;
    };
  } else if (i === 2) {
    // Stage 3: DC Electron Flow Through Copper Conduits
    const copperMat = makePBRMaterial('copper');
    const busBar = createRoundedPart(4, 0.12, 0.3, 0.02, copperMat);
    busBar.position.set(0, 0.8, 0);
    busBar.userData.aiPartName = 'Silver Bus Bar';
    group.add(busBar);

    const conduitMat = makePBRMaterial('copper', { color: 0xb87333 });
    const curve1 = new THREE.CatmullRomCurve3([new THREE.Vector3(-2, 0.5, 0), new THREE.Vector3(0, -0.5, 1), new THREE.Vector3(2, 0.5, 0)]);
    const tubeGeo = new THREE.TubeGeometry(curve1, 48, 0.12, 12, false);
    const conduit = new THREE.Mesh(tubeGeo, conduitMat);
    conduit.userData.aiPartName = 'Copper Conduit';
    group.add(conduit);

    // Electron flow particles along curve
    const eGeo = new THREE.SphereGeometry(0.05, 6, 6);
    const eMat = makePBRMaterial('chrome', { color: 0x44aaff, emissive: 0x2288ff, emissiveIntensity: 1.6 });
    const flowParticles = new THREE.InstancedMesh(eGeo, eMat, 80);
    flowParticles.userData.aiPartName = 'DC Electron Stream';
    group.add(flowParticles);

    const _m4 = new THREE.Matrix4();
    const _p3 = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(1, 1, 1);
    const tVals = Array.from({ length: 80 }, (_, j) => j / 80);

    updateFn = (delta, simParams) => {
      const speed = (simParams?.electronflowspeed ?? 1) * 0.4;
      for (let j = 0; j < 80; j++) {
        tVals[j] = (tVals[j] + delta * speed) % 1;
        curve1.getPointAt(tVals[j], _p3);
        _m4.compose(_p3, _q, _s);
        flowParticles.setMatrixAt(j, _m4);
      }
      flowParticles.instanceMatrix.needsUpdate = true;
    };
  } else if (i === 3) {
    // Stage 4: DC-to-AC Smart Inverter Conversion
    const chassisMat = makePBRMaterial('brushed-metal');
    const chassis = createRoundedPart(2.5, 1.8, 1.2, 0.15, chassisMat);
    chassis.userData.aiPartName = 'Inverter Chassis';
    group.add(chassis);

    // IGBT switches (instanced)
    const igbtGeo = new THREE.BoxGeometry(0.2, 0.3, 0.1);
    const igbtMat = makePBRMaterial('machined-steel', { color: 0x333344 });
    const igbts = new THREE.InstancedMesh(igbtGeo, igbtMat, 12);
    igbts.userData.aiPartName = 'IGBT Switches';
    group.add(igbts);

    const _m4 = new THREE.Matrix4();
    for (let j = 0; j < 12; j++) {
      _m4.setPosition((j % 3 - 1) * 0.6, Math.floor(j / 3) * 0.5 - 0.5, 0.7);
      igbts.setMatrixAt(j, _m4);
    }
    igbts.instanceMatrix.needsUpdate = true;

    // Waveform display (holographic plane)
    const waveMat = createEnergyConduitMaterial({ baseColor: [0, 0.9, 1], pulseColor: [0.2, 1, 1], pulseCount: 6, speed: 3.0, hdrBoost: 2.4 });
    const waveGeo = new THREE.PlaneGeometry(3, 1.5);
    const waveDisplay = new THREE.Mesh(waveGeo, waveMat);
    waveDisplay.position.set(0, 2.2, 0);
    waveDisplay.userData.aiPartName = 'Waveform Display';
    group.add(waveDisplay);

    // Energy pulses through inverter
    const pulseGeo = new THREE.SphereGeometry(0.06, 6, 6);
    const pulseMat = makePBRMaterial('chrome', { color: 0x00ffcc, emissive: 0x00ffaa, emissiveIntensity: 2.0 });
    const pulses = new THREE.InstancedMesh(pulseGeo, pulseMat, 30);
    pulses.userData.aiPartName = 'Energy Pulses';
    group.add(pulses);

    const _p3 = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(1, 1, 1);
    const pT = Array.from({ length: 30 }, (_, j) => j / 30);

    updateFn = (delta, simParams) => {
      const glow = simParams?.energyglowintensity ?? 1;
      waveMat.uniforms.uTime.value += delta * glow;
      for (let j = 0; j < 30; j++) {
        pT[j] = (pT[j] + delta * glow * 0.6) % 2;
        const x = pT[j] - 1;
        _p3.set(x * 2, Math.sin(pT[j] * Math.PI * 4) * 0.3, 0);
        _m4.compose(_p3, _q, _s);
        pulses.setMatrixAt(j, _m4);
      }
      pulses.instanceMatrix.needsUpdate = true;
    };
  } else {
    // Stage 5: Battery Storage & Smart Home Grid
    const battMat = makePBRMaterial('machined-steel', { color: 0x2a3a2a });
    const batteryPack = createRoundedPart(1.8, 1.2, 0.8, 0.1, battMat);
    batteryPack.position.set(-2.5, -0.5, 0);
    batteryPack.userData.aiPartName = 'Li-ion Battery Pack';
    group.add(batteryPack);

    // 18650 cells (instanced cylinders)
    const cellGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.7, 12);
    const cellMat = makePBRMaterial('brushed-metal', { color: 0x44aa44 });
    const cells = new THREE.InstancedMesh(cellGeo, cellMat, 8);
    cells.userData.aiPartName = '18650 Cells';
    group.add(cells);

    const _m4 = new THREE.Matrix4();
    for (let j = 0; j < 8; j++) {
      _m4.setPosition(-2.5 + ((j % 4) - 1.5) * 0.3, -0.5 + Math.floor(j / 4) * 0.35, 0);
      cells.setMatrixAt(j, _m4);
    }
    cells.instanceMatrix.needsUpdate = true;

    // Smart home (simplified house shape)
    const houseMat = makePBRMaterial('concrete', { color: 0xeeddcc });
    const houseBody = createRoundedPart(2.5, 1.8, 2, 0.1, houseMat);
    houseBody.position.set(2.5, 0, 0);
    houseBody.userData.aiPartName = 'Smart Home';
    group.add(houseBody);

    const roofGeo = new THREE.ConeGeometry(2, 1.2, 4);
    const roofMat = makePBRMaterial('wood', { color: 0x8b4513 });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(2.5, 1.6, 0);
    roof.rotation.y = Math.PI / 4;
    group.add(roof);

    // Power flow particles from battery to house
    const flowGeo = new THREE.SphereGeometry(0.05, 6, 6);
    const flowMat = makePBRMaterial('chrome', { color: 0x00e5ff, emissive: 0x00ccff, emissiveIntensity: 1.8 });
    const flows = new THREE.InstancedMesh(flowGeo, flowMat, 40);
    flows.userData.aiPartName = 'Power Flow';
    group.add(flows);

    const _p3 = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(1, 1, 1);
    const fT = Array.from({ length: 40 }, (_, j) => j / 40);

    updateFn = (delta, simParams) => {
      const glow = simParams?.energyglowintensity ?? 1;
      for (let j = 0; j < 40; j++) {
        fT[j] = (fT[j] + delta * glow * 0.5) % 1;
        _p3.lerpVectors(new THREE.Vector3(-2.5, -0.5, 0), new THREE.Vector3(2.5, 0, 0), fT[j]);
        _p3.y += Math.sin(fT[j] * Math.PI) * 1.5;
        _m4.compose(_p3, _q, _s);
        flows.setMatrixAt(j, _m4);
      }
      flows.instanceMatrix.needsUpdate = true;
    };
  }

  return { group, update: updateFn };
}

export const aiTrackConfig = {
  id: 'solar-panel-pv-system',
  name: 'Solar Panel Electricity Generation — Photovoltaic System',
  icon: '☀️',
  tagline: 'From photons to power — trace the full PV energy chain',
  isAITrack: true,
  sliders: [
    { key: 'sunlightintensity', label: 'Sunlight Intensity (W/m²)', min: 200, max: 1400, default: 1000, unit: '' },
    { key: 'paneltiltangle', label: 'Panel Tilt Angle (degrees)', min: 0, max: 90, default: 35, unit: '°' },
    { key: 'electronflowspeed', label: 'Electron Flow Speed Multiplier', min: 0.1, max: 3, default: 1, unit: 'x' },
    { key: 'energyglowintensity', label: 'Energy Glow Intensity', min: 0.2, max: 2.5, default: 1, unit: '' }
  ],

  createEnvironment(scene) {
    const group = new THREE.Group();

    // Reflective obsidian floor with circuit etchings
    const floorGeo = new THREE.PlaneGeometry(300, 60);
    const floorMat = makePBRMaterial('stone', { color: 0x111122, metalness: 0.9, roughness: 0.1 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3;
    group.add(floor);

    // Gradient sky dome
    const skyGeo = new THREE.SphereGeometry(150, 32, 32);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vPos; uniform float uTime;
        void main(){
          float t = clamp(vPos.y/150.0, 0.0, 1.0);
          vec3 col = mix(vec3(0.02,0.01,0.08), vec3(0.0,0.0,0.02), t);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    group.add(sky);

    // Connecting spline tube through all stages
    const stagePositions = [new THREE.Vector3(-80, 0, 0), new THREE.Vector3(-40, 0, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(40, 0, 0), new THREE.Vector3(80, 0, 0)];
    const curve = new THREE.CatmullRomCurve3(stagePositions);
    const tubeMat = createEnergyConduitMaterial({ baseColor: [0, 0.9, 1], pulseColor: [0.2, 1, 1], pulseCount: 8, speed: 2.0, hdrBoost: 2.4 });
    const tubeGeo = new THREE.TubeGeometry(curve, 128, 0.15, 8, false);
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    group.add(tube);

    // Inner white core glow
    const innerMat = makePBRMaterial('chrome', { color: 0xffffff, emissive: 0x88ffff, emissiveIntensity: 1.4 });
    const innerTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 128, 0.05, 6, false), innerMat);
    group.add(innerTube);

    // Volumetric sun god-ray cone at far end
    const rayGeo = new THREE.ConeGeometry(8, 40, 16, 1, true);
    const rayMat = makePBRMaterial('glass', { color: 0xffdd44, emissive: 0xffaa22, emissiveIntensity: 1.5, opacity: 0.15, transparent: true });
    const godRay = new THREE.Mesh(rayGeo, rayMat);
    godRay.position.set(-90, 8, -10);
    godRay.rotation.z = Math.PI / 6;
    group.add(godRay);

    // Floating particles (ambient dust)
    const dustGeo = new THREE.SphereGeometry(0.03, 4, 4);
    const dustMat = makePBRMaterial('chrome', { color: 0x88ccff, emissive: 0x44aaff, emissiveIntensity: 1.2 });
    const dust = new THREE.InstancedMesh(dustGeo, dustMat, 500);
    group.add(dust);

    const _m4 = new THREE.Matrix4();
    const _p3 = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(1, 1, 1);
    const dustData = Array.from({ length: 500 }, () => ({
      x: (Math.random() - 0.5) * 200, y: Math.random() * 8 - 2, z: (Math.random() - 0.5) * 30, speed: 0.1 + Math.random() * 0.3
    }));

    let elapsed = 0;
    return {
      group,
      update(delta, simParams) {
        elapsed += delta;
        skyMat.uniforms.uTime.value = elapsed;
        tubeMat.uniforms.uTime.value = elapsed;
        for (let j = 0; j < 500; j++) {
          const d = dustData[j];
          d.y += delta * d.speed;
          if (d.y > 6) d.y = -2;
          _p3.set(d.x, d.y, d.z);
          _m4.compose(_p3, _q, _s);
          dust.setMatrixAt(j, _m4);
        }
        dust.instanceMatrix.needsUpdate = true;
      },
      dispose() { disposeObject3D(group); }
    };
  },

  createStages(scene) {
    const blueprint = [
      { id: 'stage-1', title: 'Solar Photon Bombardment', subtitle: 'Sunlight strikes a tilted monocrystalline silicon panel', position: [-80, 0, 0], cameraFocusOffset: [5, 3, 12], equation: 'P = η × I × A', keyPoints: ['Photons carry quantized energy proportional to frequency (E = hf)', 'Monocrystalline silicon has ~22% efficiency converting light to electricity', 'Panel tilt angle optimizes the cosine of incidence for maximum irradiance'], telemetry: { 'Irradiance': '1000 W/m²', 'Photon Flux': '2.7 × 10²¹ photons/m²/s' }, narration: 'Billions of tiny packets of light called photons race across 93 million miles from the Sun to reach your rooftop in just eight minutes. When sunlight strikes this tilted monocrystalline silicon panel, each photon carries enough energy to knock an electron loose from its atom. The angle of the panel matters enormously — tilt it correctly and you capture far more of that precious solar energy.', voiceover: 'Billions of tiny packets of light called photons race across 93 million miles from the Sun to reach your rooftop in just eight minutes. When sunlight strikes this tilted monocrystalline silicon panel, each photon carries enough energy to knock an electron loose from its atom. The angle of the panel matters enormously — tilt it correctly and you capture far more of that precious solar energy.', description: 'A photorealistic monocrystalline solar panel sits at an adjustable tilt angle on a rooftop.' },
      { id: 'stage-2', title: 'P-N Junction & Photovoltaic Effect', subtitle: 'Exploded silicon layers reveal the built-in electric field', position: [-40, 0, 0], cameraFocusOffset: [3, 2, 10], equation: 'V_oc = (kT/q) × ln(I_ph/I_0 + 1)', keyPoints: ['P-type silicon is doped with boron creating electron holes', 'N-type silicon is doped with phosphorus providing free electrons', 'The depletion zone creates a built-in potential of ~0.6V per cell'], telemetry: { 'Open-Circuit Voltage': '0.62 V/cell', 'Built-in Field': '1.8 × 10⁵ V/m' }, narration: 'Inside this panel lies a remarkable sandwich of silicon — one layer doped with boron to create positive holes, another doped with phosphorus to create extra electrons.', voiceover: 'Inside this panel lies a remarkable sandwich of silicon — one layer doped with boron to create positive holes, another doped with phosphorus to create extra electrons. Where these two layers meet, an invisible electric field forms at the P-N junction, like a one-way valve for electricity.', description: 'The panel separates into an exploded view showing P-type and N-type silicon layers.' },
      { id: 'stage-3', title: 'DC Electron Flow Through Copper Conduits', subtitle: 'Direct current races through photorealistic copper wiring', position: [0, 0, 0], cameraFocusOffset: [2, 1, 9], equation: 'I = nAvq', keyPoints: ['DC current flows in one direction — electrons drift at ~0.5 mm/s despite near-light-speed signal propagation', 'Copper conductors minimize resistive losses (ρ = 1.68 × 10⁻⁸ Ω·m)', 'Power increases linearly with irradiance: doubling sunlight doubles current'], telemetry: { 'Drift Velocity': '0.5 mm/s', 'Conductor Resistivity': '1.68 × 10⁻⁸ Ω·m' }, narration: 'The freed electrons now surge in one direction only — that is what makes this direct current, or DC.', voiceover: 'The freed electrons now surge in one direction only — that is what makes this direct current, or DC. They race along silver bus bars on the panel face and pour into heavy-gauge copper conduits.', description: 'Freed electrons flow through copper conductors with animated particle trails.' },
      { id: 'stage-4', title: 'DC-to-AC Smart Inverter Conversion', subtitle: 'A sine wave morphs from DC to clean AC power in real time', position: [40, 0, 0], cameraFocusOffset: [2, 1.5, 8], equation: 'V_out(t) = V_peak × sin(2πft)', keyPoints: ['Pulse-width modulation synthesizes a sine wave from DC pulses', 'Modern inverters achieve 96-98% conversion efficiency', 'Output must match grid frequency (50 Hz or 60 Hz) and voltage phase'], telemetry: { 'Conversion Efficiency': '97.2%', 'Switching Frequency': '16 kHz', 'Output Waveform': 'Pure Sine' }, narration: 'Your home appliances run on alternating current, but solar panels only produce direct current — so a smart inverter performs an elegant mathematical transformation.', voiceover: 'Your home appliances run on alternating current, but solar panels only produce direct current — so a smart inverter performs an elegant mathematical transformation. Using thousands of rapid-fire switches called IGBTs, it chops the DC signal into pulses and filters them into a smooth sine wave.', description: 'A photorealistic smart inverter box with IGBT switches and holographic waveform display.' },
      { id: 'stage-5', title: 'Battery Storage & Smart Home Grid', subtitle: 'Lithium cells store energy powering a living smart home', position: [80, 0, 0], cameraFocusOffset: [4, 2, 11], equation: 'E_stored = ∫ P(t) dt', keyPoints: ['Li-ion batteries store energy at ~95% round-trip efficiency', 'Smart grids balance supply and demand every second', 'Net metering allows excess solar energy to be sold back to the utility'], telemetry: { 'Battery Capacity': '10.4 kWh', 'Round-Trip Efficiency': '95%', 'Home Consumption': '3.2 kW' }, narration: 'Surplus solar energy does not go to waste — it charges a lithium-ion battery bank that stores power for nighttime use.', voiceover: 'Surplus solar energy does not go to waste — it charges a lithium-ion battery bank that stores power for nighttime use. From the battery and grid connection, electricity flows through smart wiring to every room of this home.', description: 'A glowing lithium-ion battery pack charges from AC line powering a miniature smart home.' }
    ];

    return blueprint.map((b, i) => {
      const built = buildStageMeshes(i);
      return {
        id: b.id, title: b.title, name: b.title, subtitle: b.subtitle,
        description: b.description, narration: b.narration, voiceover: b.voiceover,
        equation: b.equation, keyPoints: b.keyPoints, telemetry: b.telemetry,
        position: b.position, cameraFocusOffset: b.cameraFocusOffset,
        group: built.group, update: built.update,
        dispose() { disposeObject3D(built.group); }
      };
    });
  }
};