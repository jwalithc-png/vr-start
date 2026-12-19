import * as THREE from 'three';
import {
  makePBRMaterial, createGearMesh, createRoundedPart, createLathePart,
  createBoltRing, createHoseOrPipe, createFresnelBioMaterial,
  createEnergyConduitMaterial, disposeObject3D
} from '../../vfx/SimulationVFX.js';

export const aiTrackConfig = {
  id: 'wind-turbine-power-generation',
  name: 'Wind Turbine Power Generation',
  icon: '🌬️',
  tagline: 'From wind to grid — the full energy conversion chain',
  isAITrack: true,

  sliders: [
    { key: 'windspeed', label: 'Wind Speed (m/s)', min: 2, max: 25, default: 12, unit: 'm/s' },
    { key: 'bladepitch', label: 'Blade Pitch Angle (°)', min: -5, max: 30, default: 8, unit: '°' },
    { key: 'generatorload', label: 'Generator Load (%)', min: 10, max: 100, default: 75, unit: '%' },
    { key: 'energyglow', label: 'Energy Glow Intensity', min: 0.2, max: 3, default: 1.5, unit: '' }
  ],

  createEnvironment(scene) {
    const group = new THREE.Group();
    const groundGeo = new THREE.PlaneGeometry(400, 60);
    const groundMat = makePBRMaterial('concrete', { color: 0x0a0e1a });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.5;
    group.add(ground);

    // Grid lines
    const gridMat = createFresnelBioMaterial({ color: 0x00e5ff, rimColor: 0x00ffff, rimPower: 3, rimIntensity: 0.6, pulseSpeed: 1.2, opacity: 0.15 });
    for (let i = -8; i <= 8; i++) {
      const lineGeo = new THREE.PlaneGeometry(400, 0.04);
      const line = new THREE.Mesh(lineGeo, gridMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(0, -0.45, i * 3);
      group.add(line);
    }

    // Energy spine tube connecting stages
    const spinePoints = [
      new THREE.Vector3(-80, 1, 0), new THREE.Vector3(-60, 2, 0),
      new THREE.Vector3(-40, 1.5, 0), new THREE.Vector3(-20, 2.5, 0),
      new THREE.Vector3(0, 1, 0), new THREE.Vector3(20, 2, 0),
      new THREE.Vector3(40, 1.5, 0), new THREE.Vector3(60, 2.5, 0),
      new THREE.Vector3(80, 1, 0)
    ];
    const spineCurve = new THREE.CatmullRomCurve3(spinePoints);
    const spineGeo = new THREE.TubeGeometry(spineCurve, 64, 0.08, 8, false);
    const spineMat = createEnergyConduitMaterial({ baseColor: 0x00e5ff, pulseColor: 0xffd700, pulseCount: 12, speed: 3.0, hdrBoost: 2.6 });
    const spineMesh = new THREE.Mesh(spineGeo, spineMat);
    group.add(spineMesh);

    // Floating particles
    const pCount = 800;
    const pGeo = new THREE.SphereGeometry(0.04, 4, 4);
    const pMat = createFresnelBioMaterial({ color: 0x00e5ff, rimColor: 0x88ffff, rimPower: 2, rimIntensity: 1.0, pulseSpeed: 2.0, opacity: 0.6 });
    const particles = new THREE.InstancedMesh(pGeo, pMat, pCount);
    const _m = new THREE.Matrix4();
    const pData = [];
    for (let i = 0; i < pCount; i++) {
      const x = -100 + Math.random() * 200;
      const y = Math.random() * 8;
      const z = -5 + Math.random() * 10;
      pData.push({ x, y, z, speed: 0.3 + Math.random() * 0.7 });
    }
    group.add(particles);

    let elapsed = 0;
    return {
      group,
      update(delta) {
        elapsed += delta;
        for (let i = 0; i < pCount; i++) {
          const d = pData[i];
          d.y += d.speed * delta * 0.5;
          if (d.y > 8) d.y = 0;
          _m.makeTranslation(d.x, d.y - 0.5, d.z);
          particles.setMatrixAt(i, _m);
        }
        particles.instanceMatrix.needsUpdate = true;
      },
      dispose() { disposeObject3D(group); }
    };
  },

  createStages(scene) {
    const blueprints = [
      { id: 'stage-1-wind-flow-blades', title: 'Wind Flow & Aerodynamic Blades', position: [-80, 0, 0], cameraFocusOffset: [5, 3, 12], equation: 'P = ½ ρ A v³', keyPoints: ['Blade angle of attack optimizes lift-to-drag ratio', 'Power scales with the cube of wind speed', 'Tip-speed ratio determines maximum efficiency'], telemetry: { 'Wind Speed': '12 m/s', 'Rotor RPM': '16.2', 'Lift Force': '45 kN' }, narration: 'When wind flows over the curved blade surface, it creates a pressure difference called lift. This aerodynamic force pushes the blades to spin, converting invisible wind energy into mechanical rotation.', voiceover: 'When wind flows over the curved blade surface, it creates a pressure difference called lift. This aerodynamic force pushes the blades to spin, converting invisible wind energy into mechanical rotation.' },
      { id: 'stage-2-nacelle-gearbox', title: 'Nacelle Gearbox Cutaway', position: [-40, 0, 0], cameraFocusOffset: [3, 2, 10], equation: 'ω_out = ω_in × (N₂/N₁)³', keyPoints: ['Planetary gears achieve high ratios in compact space', 'Gearbox ratio typically exceeds 1:100', 'Lubrication reduces frictional losses at contact points'], telemetry: { 'Input RPM': '16.2', 'Output RPM': '1720', 'Gear Ratio': '1:106' }, narration: 'Inside the nacelle, the low-speed main shaft drives a multi-stage planetary gearbox. These interlocking gold gears multiply the rotational speed by over one hundred times before passing it to the generator.', voiceover: 'Inside the nacelle, the low-speed main shaft drives a multi-stage planetary gearbox. These interlocking gold gears multiply the rotational speed by over one hundred times before passing it to the generator.' },
      { id: 'stage-3-electromagnetic-generator', title: 'Electromagnetic Generator', position: [0, 0, 0], cameraFocusOffset: [2, 1, 9], equation: 'ε = -N dΦ/dt', keyPoints: ['Faster rotation produces higher induced EMF', 'Three-phase output provides balanced power delivery', 'Stator coils are arranged to maximize flux linkage'], telemetry: { 'Rotor RPM': '1720', 'Induced Voltage': '690 V', 'Output Power': '2.5 MW' }, narration: 'The spinning rotor creates a changing magnetic field that cuts through the stationary copper coils. This changing flux induces an alternating voltage, producing electricity through pure electromagnetic induction.', voiceover: 'The spinning rotor creates a changing magnetic field that cuts through the stationary copper coils. This changing flux induces an alternating voltage, producing electricity through pure electromagnetic induction.' },
      { id: 'stage-4-transformer-grid', title: 'Transformer & Powered Town Grid', position: [40, 0, 0], cameraFocusOffset: [4, 2, 11], equation: 'V_out/V_in = N₂/N₁', keyPoints: ['Higher voltage reduces I²R transmission losses', 'Transformer operates on mutual electromagnetic induction', 'Grid frequency must remain stable at 50 or 60 Hz'], telemetry: { 'Input Voltage': '690 V', 'Output Voltage': '132 kV', 'Homes Powered': '2400' }, narration: 'The transformer steps up the generator voltage to hundreds of kilovolts, reducing current and minimizing resistive losses in transmission wires. Golden energy pulses race along the power lines, lighting up homes and streetlamps throughout the miniature town.', voiceover: 'The transformer steps up the generator voltage to hundreds of kilovolts, reducing current and minimizing resistive losses in transmission wires. Golden energy pulses race along the power lines, lighting up homes and streetlamps throughout the miniature town.' },
      { id: 'stage-5-energy-chain-summary', title: 'Complete Energy Conversion Chain', position: [80, 0, 0], cameraFocusOffset: [0, 4, 15], equation: 'η_total = η_aero × η_mech × η_elec', keyPoints: ['Overall efficiency can exceed 59% of available wind power', 'Modern turbines reach individual unit capacities over 15 MW', 'Offshore installations capture stronger, more consistent winds'], telemetry: { 'Total Efficiency': '59.3%', 'Annual Output': '7.8 GWh', 'CO₂ Avoided': '3200 t/yr' }, narration: 'Wind turbines convert kinetic energy from moving air into electrical energy through four precise stages of engineering. Each stage transforms energy form while maintaining remarkable overall efficiency above ninety percent in the drivetrain alone.', voiceover: 'Wind turbines convert kinetic energy from moving air into electrical energy through four precise stages of engineering. Each stage transforms energy form while maintaining remarkable overall efficiency above ninety percent in the drivetrain alone.' }
    ];

    return blueprints.map((b, i) => {
      const built = buildStageMeshes(i);
      return {
        id: b.id, title: b.title, name: b.title, subtitle: b.title,
        description: b.keyPoints[0], narration: b.narration, voiceover: b.voiceover,
        equation: b.equation, keyPoints: b.keyPoints, telemetry: b.telemetry,
        position: b.position, cameraFocusOffset: b.cameraFocusOffset,
        group: built.group, update: built.update, dispose() { disposeObject3D(built.group); }
      };
    });
  }
};

function buildStageMeshes(index) {
  switch (index) {
    case 0: return buildWindTurbine();
    case 1: return buildGearbox();
    case 2: return buildGenerator();
    case 3: return buildTransformerTown();
    default: return buildSummary();
  }
}

function buildWindTurbine() {
  const group = new THREE.Group();
  const whiteMat = makePBRMaterial('brushed-metal', { color: 0xe8e8e8 });
  const darkMat = makePBRMaterial('cast-iron', { color: 0x1a1a2e });

  // Tower
  const tower = createLathePart([[0.3, -4], [0.25, 0], [0.15, 4]], whiteMat);
  tower.userData.aiPartName = 'Tower';
  group.add(tower);

  // Nacelle housing
  const nacelle = createRoundedPart(1.8, 0.6, 0.6, 0.15, darkMat);
  nacelle.position.set(0, 4, 0);
  nacelle.userData.aiPartName = 'Nacelle';
  group.add(nacelle);

  // Hub
  const hub = createLathePart([[0.2, -0.3], [0.35, 0], [0.2, 0.3]], whiteMat);
  hub.position.set(0, 4, 0.8);
  hub.rotation.x = Math.PI / 2;
  group.add(hub);

  // Blades - instanced
  const bladeGeo = new THREE.BoxGeometry(0.15, 3.5, 0.06);
  const bladesMesh = new THREE.InstancedMesh(bladeGeo, whiteMat, 3);
  bladesMesh.userData.aiPartName = 'Blades';
  const _m = new THREE.Matrix4();
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    _m.makeRotationZ(angle);
    _m.setPosition(Math.sin(angle) * 1.75, Math.cos(angle) * 1.75 + 4, 0.8);
    bladesMesh.setMatrixAt(i, _m);
  }
  group.add(bladesMesh);

  // Wind particles (cyan)
  const wpCount = 200;
  const wpGeo = new THREE.SphereGeometry(0.03, 4, 4);
  const wpMat = createFresnelBioMaterial({ color: 0x00e5ff, rimColor: 0x88ffff, rimPower: 2, rimIntensity: 1.2, pulseSpeed: 3, opacity: 0.7 });
  const windParticles = new THREE.InstancedMesh(wpGeo, wpMat, wpCount);
  const wData = [];
  for (let i = 0; i < wpCount; i++) {
    wData.push({ x: -6 + Math.random() * 12, y: 1 + Math.random() * 5, z: -1 + Math.random() * 3, speed: 2 + Math.random() * 4 });
  }
  group.add(windParticles);

  // Base glow ring
  const boltRing = createBoltRing({ count: 12, radius: 0.8, boltRadius: 0.05, material: makePBRMaterial('chrome') });
  boltRing.position.y = -4;
  group.add(boltRing);

  let elapsed = 0;
  const _mat = new THREE.Matrix4();
  return {
    group,
    update(delta, simParams) {
      elapsed += delta;
      const rate = (simParams?.windspeed ?? 12) * 0.3;
      // Rotate blades
      for (let i = 0; i < 3; i++) {
        const a = elapsed * rate + (i * Math.PI * 2) / 3;
        _mat.makeRotationZ(a);
        _mat.setPosition(Math.sin(a) * 1.75, Math.cos(a) * 1.75 + 4, 0.8);
        bladesMesh.setMatrixAt(i, _mat);
      }
      bladesMesh.instanceMatrix.needsUpdate = true;
      // Wind particles flow
      for (let i = 0; i < wpCount; i++) {
        const d = wData[i];
        d.x += d.speed * delta * rate * 0.2;
        if (d.x > 6) { d.x = -6; d.y = 1 + Math.random() * 5; }
        _mat.makeTranslation(d.x, d.y, d.z);
        windParticles.setMatrixAt(i, _mat);
      }
      windParticles.instanceMatrix.needsUpdate = true;
    }
  };
}

function buildGearbox() {
  const group = new THREE.Group();
  const steelMat = makePBRMaterial('machined-steel');
  const goldMat = makePBRMaterial('brass', { color: 0xffd700 });
  const glassMat = makePBRMaterial('glass', { opacity: 0.25, transparent: true });

  // Glass nacelle shell
  const shell = createRoundedPart(3.5, 1.8, 1.4, 0.2, glassMat);
  shell.userData.aiPartName = 'Nacelle Shell';
  group.add(shell);

  // Main shaft (slow)
  const mainShaft = createLathePart([[0.1, -1.5], [0.15, 0], [0.1, 1.5]], steelMat);
  mainShaft.rotation.z = Math.PI / 2;
  mainShaft.position.set(-1.2, 0, 0);
  mainShaft.userData.aiPartName = 'Main Shaft';
  group.add(mainShaft);

  // Gear stages
  const gearMeshes = [];
  const gearConfigs = [
    { teeth: 24, outerRadius: 0.8, innerRadius: 0.15, thickness: 0.15 },
    { teeth: 16, outerRadius: 0.5, innerRadius: 0.1, thickness: 0.12 },
    { teeth: 12, outerRadius: 0.35, innerRadius: 0.08, thickness: 0.1 }
  ];
  for (let i = 0; i < gearConfigs.length; i++) {
    const g = createGearMesh({ ...gearConfigs[i], material: goldMat });
    g.position.set(-0.4 + i * 0.8, 0, 0);
    g.rotation.x = Math.PI / 2;
    g.userData.aiPartName = `Gear Stage ${i + 1}`;
    group.add(g);
    gearMeshes.push(g);
  }

  // Output shaft (fast)
  const outShaft = createLathePart([[0.06, -1], [0.08, 0], [0.06, 1]], steelMat);
  outShaft.rotation.z = Math.PI / 2;
  outShaft.position.set(1.4, 0, 0);
  outShaft.userData.aiPartName = 'Output Shaft';
  group.add(outShaft);

  // Bolt rings on housing
  const bolts = createBoltRing({ count: 8, radius: 0.9, boltRadius: 0.04, material: steelMat });
  bolts.position.set(1.2, 0, 0);
  bolts.rotation.y = Math.PI / 2;
  group.add(bolts);

  let elapsed = 0;
  return {
    group,
    update(delta) {
      elapsed += delta;
      const baseRate = 1.5;
      mainShaft.rotation.x = elapsed * baseRate;
      // Gears spin at increasing ratios
      for (let i = 0; i < gearMeshes.length; i++) {
        const ratio = Math.pow(3, i + 1);
        gearMeshes[i].rotation.y = elapsed * baseRate * ratio;
      }
      outShaft.rotation.x = elapsed * baseRate * 27;
    }
  };
}

function buildGenerator() {
  const group = new THREE.Group();
  const copperMat = makePBRMaterial('copper');
  const steelMat = makePBRMaterial('machined-steel');
  const magnetMat = makePBRMaterial('cast-iron', { color: 0x2a2a3e });

  // Stator housing
  const statorOuter = createLathePart([[1.2, -0.8], [1.4, 0], [1.2, 0.8]], steelMat);
  statorOuter.userData.aiPartName = 'Stator Housing';
  group.add(statorOuter);

  // Copper coils (instanced toroidal segments)
  const coilGeo = new THREE.TorusGeometry(0.15, 0.06, 8, 12);
  const coilMat = makePBRMaterial('copper', { emissive: 0xffaa00, emissiveIntensity: 1.4 });
  const coils = new THREE.InstancedMesh(coilGeo, coilMat, 12);
  coils.userData.aiPartName = 'Stator Coils';
  const _m = new THREE.Matrix4();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    _m.makeRotationY(a);
    _m.setPosition(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9);
    coils.setMatrixAt(i, _m);
  }
  group.add(coils);

  // Rotor (spinning magnet assembly)
  const rotor = createGearMesh({ teeth: 8, outerRadius: 0.6, innerRadius: 0.15, thickness: 0.4, material: magnetMat });
  rotor.rotation.x = Math.PI / 2;
  rotor.userData.aiPartName = 'Magnetic Rotor';
  group.add(rotor);

  // Power conduits
  const conduitMat = createEnergyConduitMaterial({ baseColor: 0x1a1a3e, pulseColor: 0xffd700, pulseCount: 6, speed: 4.0, hdrBoost: 2.6 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const pipe = createHoseOrPipe(
      [[Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4], [Math.cos(a) * 2.5, -0.5, Math.sin(a) * 2.5]],
      0.06, conduitMat, steelMat
    );
    pipe.userData.aiPartName = `Power Conduit ${i + 1}`;
    group.add(pipe);
  }

  let elapsed = 0;
  return {
    group,
    update(delta, simParams) {
      elapsed += delta;
      const rate = (simParams?.generatorload ?? 75) / 25;
      rotor.rotation.y = elapsed * 12 * rate;
    }
  };
}

function buildTransformerTown() {
  const group = new THREE.Group();
  const steelMat = makePBRMaterial('machined-steel');
  const concreteMat = makePBRMaterial('concrete', { color: 0x3a3a4e });

  // Transformer body
  const transBody = createRoundedPart(1.2, 1.6, 0.8, 0.1, concreteMat);
  transBody.position.set(-2, 0.8, 0);
  transBody.userData.aiPartName = 'Transformer';
  group.add(transBody);

  // Bushings on transformer
  const bushGeo = new THREE.CylinderGeometry(0.06, 0.04, 0.5, 8);
  const bushMat = makePBRMaterial('glass', { color: 0x88ccff });
  for (let i = 0; i < 3; i++) {
    const bush = new THREE.Mesh(bushGeo, bushMat);
    bush.position.set(-2 + (i - 1) * 0.35, 1.9, 0);
    group.add(bush);
  }

  // Power line with energy conduit
  const conduitMat = createEnergyConduitMaterial({ baseColor: 0x2a2a4e, pulseColor: 0xffd700, pulseCount: 8, speed: 5.0, hdrBoost: 2.6 });
  const pylonPoints = [[-1.4, 1.5, 0], [0, 2.2, 0], [2, 2.0, 0], [4, 1.8, 0]];
  for (let i = 0; i < pylonPoints.length - 1; i++) {
    const pipe = createHoseOrPipe([pylonPoints[i], pylonPoints[i + 1]], 0.04, conduitMat, steelMat);
    group.add(pipe);
  }

  // Miniature town houses (instanced)
  const houseGeo = new THREE.BoxGeometry(0.5, 0.4, 0.5);
  const roofGeo = new THREE.ConeGeometry(0.4, 0.3, 4);
  const houseMat = makePBRMaterial('wood', { color: 0x8b6f47 });
  const roofMat = makePBRMaterial('cast-iron', { color: 0x5a2a1a });

  const houses = new THREE.InstancedMesh(houseGeo, houseMat, 8);
  const roofs = new THREE.InstancedMesh(roofGeo, roofMat, 8);
  houses.userData.aiPartName = 'Town Houses';
  const _m = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) {
    const x = 2 + (i % 4) * 1.0;
    const z = -0.5 + Math.floor(i / 4) * 1.2;
    _m.makeTranslation(x, 0.2, z);
    houses.setMatrixAt(i, _m);
    _m.makeTranslation(x, 0.55, z);
    roofs.setMatrixAt(i, _m);
  }
  group.add(houses);
  group.add(roofs);

  // Streetlamps with glow
  const lampGlowMat = createFresnelBioMaterial({ color: 0xffd700, rimColor: 0xffffaa, rimPower: 2, rimIntensity: 1.8, pulseSpeed: 2, opacity: 0.9 });
  const lampGeo = new THREE.SphereGeometry(0.08, 8, 8);
  const lamps = new THREE.InstancedMesh(lampGeo, lampGlowMat, 6);
  for (let i = 0; i < 6; i++) {
    _m.makeTranslation(1.5 + i * 0.8, 1.2, 0.8);
    lamps.setMatrixAt(i, _m);
  }
  group.add(lamps);

  let elapsed = 0;
  return {
    group,
    update(delta) { elapsed += delta; }
  };
}

function buildSummary() {
  const group = new THREE.Group();
  const steelMat = makePBRMaterial('machined-steel');

  // Miniature representations of all stages as icons on pedestals
  const pedestalGeo = createRoundedPart(0.8, 0.3, 0.8, 0.1, steelMat);
  const colors = [0x00e5ff, 0xffd700, 0xff6600, 0x44ff44];
  const icons = [];

  for (let i = 0; i < 4; i++) {
    const ped = pedestalGeo.clone();
    ped.position.set(-3 + i * 2, -1.5, 0);
    group.add(ped);

    const iconMat = createFresnelBioMaterial({ color: colors[i], rimColor: 0xffffff, rimPower: 2, rimIntensity: 1.4, pulseSpeed: 1.5 + i * 0.3, opacity: 0.8 });
    const iconGeo = new THREE.IcosahedronGeometry(0.3, 1);
    const icon = new THREE.Mesh(iconGeo, iconMat);
    icon.position.set(-3 + i * 2, -0.5, 0);
    icon.userData.aiPartName = `Stage ${i + 1} Icon`;
    group.add(icon);
    icons.push(icon);
  }

  // Central summary sphere
  const sumMat = createEnergyConduitMaterial({ baseColor: 0x1a1a3e, pulseColor: 0xffffff, pulseCount: 16, speed: 2.5, hdrBoost: 2.4 });
  const sumSphere = new THREE.Mesh(new THREE.SphereGeometry(0.8, 32, 32), sumMat);
  sumSphere.position.set(0, 1.5, 0);
  sumSphere.userData.aiPartName = 'Energy Summary';
  group.add(sumSphere);

  // Connecting arcs between icons to sphere
  const arcMat = createFresnelBioMaterial({ color: 0x88ffff, rimColor: 0xffffff, rimPower: 3, rimIntensity: 1.0, pulseSpeed: 2, opacity: 0.5 });
  for (let i = 0; i < 4; i++) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3 + i * 2, -0.5, 0),
      new THREE.Vector3(-1.5 + i * 1.5, 0.8, 0.5),
      new THREE.Vector3(0, 1.5, 0)
    ]);
    const arcGeo = new THREE.TubeGeometry(curve, 16, 0.02, 6, false);
    const arc = new THREE.Mesh(arcGeo, arcMat);
    group.add(arc);
  }

  let elapsed = 0;
  return {
    group,
    update(delta) {
      elapsed += delta;
      sumSphere.rotation.y = elapsed * 0.5;
      for (let i = 0; i < icons.length; i++) {
        icons[i].rotation.y = elapsed * (1 + i * 0.3);
        icons[i].position.y = -0.5 + Math.sin(elapsed * 2 + i) * 0.1;
      }
    }
  };
}