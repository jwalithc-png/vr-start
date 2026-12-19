import * as THREE from 'three';
import {
  createProceduralPBRMaps,
  createFresnelBioMaterial,
  createEnergyConduitMaterial,
  createVolumetricShaftMaterial,
  disposeObject3D,
} from '../../vfx/SimulationVFX.js';

const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();

const STAGE_DEFS = [
  {
    id: 'stage-1',
    title: 'Dendritic Signal Reception',
    icon: '🌿',
    position: [-24, 0, 0],
    cameraFocusOffset: [0, 0.3, 0],
    equation: 'EPSP + IPSP = Summed Soma Potential (mV)',
    voiceover:
      'Incoming chemical and electrical signals arrive across branching dendritic spines. Specialized receptor proteins listen for neurotransmitter keys to spark tiny graded currents toward the cell body.',
    keyPoints: [
      'Thousands of dendritic spines integrate excitatory and inhibitory inputs.',
      'Ligand-gated ion channels open briefly when neurotransmitters bind.',
      'Graded potentials decay with distance unless summed near the axon hillock.'
    ],
    telemetry: {
      'Membrane Potential': '-68 mV (Subthreshold)',
      'Receptor Density': '1,200 / um^2',
      'Input Polarity': 'Excitatory (Na+)'
    }
  },
  {
    id: 'stage-2',
    title: 'Resting Membrane Potential (-70 mV)',
    icon: '⚖️',
    position: [-16, 1.2, 0],
    cameraFocusOffset: [0, 0, 0],
    equation: '3 Na+ (out) + ATP -> 2 K+ (in) + ADP + Pi | Vm = -70 mV',
    voiceover:
      'Before firing, the neuron maintains a charged electrochemical battery across its lipid membrane. The sodium-potassium pump burns ATP energy to push three sodium ions out for every two potassium ions brought in.',
    keyPoints: [
      'Intracellular fluid stays negatively charged at roughly -70 millivolts.',
      'High extracellular Na+ and high intracellular K+ create steep gradients.',
      'Phospholipid bilayer acts as an insulating dielectric capacitor.'
    ],
    telemetry: {
      'Resting Voltage': '-70.0 mV',
      'Pump Stoichiometry': '3 Na+ out : 2 K+ in',
      'Extracellular Na+': '145 mM'
    }
  },
  {
    id: 'stage-3',
    title: 'Threshold & Depolarization Spike',
    icon: '⚡',
    position: [-8, -0.6, 0],
    cameraFocusOffset: [0, 0.2, 0],
    equation: 'Vm >= -55 mV -> gNa Open -> Vpeak = +40 mV (All-or-None)',
    voiceover:
      'Once depolarization crosses minus fifty-five millivolts, voltage-gated sodium channels snap open simultaneously. Sodium ions flood inward, rocketing the membrane voltage up to plus forty millivolts in under a millisecond.',
    keyPoints: [
      'Action potentials follow an all-or-none trigger rule above -55 mV.',
      'Positive feedback rapidly opens neighboring voltage-gated Na+ pores.',
      'Inactivation gates lock shut after 1 ms, forcing unidirectional travel.'
    ],
    telemetry: {
      'Threshold Trigger': '-55 mV',
      'Peak Overshoot': '+40 mV',
      'Rise Duration': '0.8 ms'
    }
  },
  {
    id: 'stage-4',
    title: 'Saltatory Myelin Conduction',
    icon: '🚀',
    position: [0, 1.4, 0],
    cameraFocusOffset: [0, 0, 0],
    equation: 'v_saltatory = 80 - 120 m/s (Myelinated Nodes of Ranvier)',
    voiceover:
      'Instead of inching slowly down bare membrane, the electrical impulse leaps at lightning speed between exposed Nodes of Ranvier. Fatty Schwann-cell myelin sheaths insulate the axon core and amplify conduction velocity tenfold.',
    keyPoints: [
      'Schwann cells wrap concentric myelin layers to minimize ion leakage.',
      'Clustered Na+ channels regenerate full +40 mV spikes at each Node of Ranvier.',
      'Myelination speeds transmission up to 120 meters per second.'
    ],
    telemetry: {
      'Conduction Speed': '105 m/s (378 km/h)',
      'Internode Gap': '~1.0 mm',
      'Myelin Attenuation': '-94% capacitance'
    }
  },
  {
    id: 'stage-5',
    title: 'Presynaptic Calcium Influx',
    icon: '🟣',
    position: [8, -0.4, 0],
    cameraFocusOffset: [0, 0, 0],
    equation: 'Axon Spike -> Cav2.1 Open -> [Ca2+]i Spike (10 uM)',
    voiceover:
      'When the action potential reaches the presynaptic terminal bouton, depolarization unlocks voltage-gated calcium channels. Calcium ions rush inward, acting as the biochemical trigger for vesicle fusion.',
    keyPoints: [
      'Calcium is a potent second messenger driving exocytosis within microseconds.',
      'Synaptotagmin sensors detect steep local [Ca2+] spikes inside active zones.',
      'Without extracellular Ca2+, chemical synaptic transmission halts.'
    ],
    telemetry: {
      'Local [Ca2+] Peak': '12 uM',
      'Delay to Release': '0.2 ms',
      'Channel Subtype': 'P/Q-type Cav2.1'
    }
  },
  {
    id: 'stage-6',
    title: 'Exocytosis & Synaptic Cleft',
    icon: '✨',
    position: [16, 1.0, 0],
    cameraFocusOffset: [0, 0, 0],
    equation: 'SNARE Complex + Ca2+ -> Vesicle Fusion -> Diffusive Flux',
    voiceover:
      'SNARE protein complexes zipper neurotransmitter vesicles tightly against the terminal membrane, releasing thousands of chemical messengers across the twenty-nanometer synaptic cleft.',
    keyPoints: [
      'Each vesicle holds roughly 5,000 neurotransmitter molecules (quanta).',
      'Brownian diffusion crosses the 20 nm cleft in under 50 microseconds.',
      'Clearance enzymes and reuptake transporters recycle excess transmitters.'
    ],
    telemetry: {
      'Cleft Width': '20 nm',
      'Vesicle Diameter': '~42 nm',
      'Diffusion Time': '40 us'
    }
  },
  {
    id: 'stage-7',
    title: 'Postsynaptic EPSP Integration',
    icon: '🌊',
    position: [24, 0, 0],
    cameraFocusOffset: [0, 0.2, 0],
    equation: 'Neurotransmitter + Receptor -> Postsynaptic Conductance Wave',
    voiceover:
      'Transmitters lock into postsynaptic receptor turbines, opening downstream ion channels and seeding a radiant excitatory wave. The biological circuit passes the signal onward into memory and cognition.',
    keyPoints: [
      'Postsynaptic density scaffolds anchor hundreds of AMPA/NMDA receptors.',
      'Simultaneous firing strengthens synaptic weight (LTP memory plasticity).',
      'Signal completes electrical -> chemical -> electrical relay loop.'
    ],
    telemetry: {
      'Relay Latency': '0.7 ms',
      'Channel Conductance': '28 pS',
      'Plasticity Gain': 'Active LTP'
    }
  }
];

function createLabelSprite(text, colorHex = '#38bdf8') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(5, 8, 22, 0.78)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(12, 16, canvas.width - 24, canvas.height - 32, 22);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 34px "Space Grotesk", "Segoe UI", sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.8, 1.2, 1);
  return sprite;
}

export const aiTrackConfig = {
  id: 'neural-action-potential',
  name: 'Neural Action Potential & Synapse',
  icon: '⚡',
  tagline: 'Biophysical Impulse Propagation, Ion Channels & Synaptic Transmission',
  accent: '#22d3ee',
  isAITrack: true,
  stages: STAGE_DEFS,
  sliders: [
    { key: 'impulseFreq', label: 'Firing Frequency', min: 0.4, max: 3.5, default: 1.2, unit: 'x' },
    { key: 'ionFlux', label: 'Ion Channel Flux', min: 0.3, max: 2.5, default: 1.1, unit: 'x' },
    { key: 'neuroRelease', label: 'Vesicle Release', min: 0.2, max: 3.0, default: 1.2, unit: 'x' },
    { key: 'membraneGlow', label: 'Bioluminescence', min: 0.4, max: 2.5, default: 1.3, unit: 'x' },
  ],

  createEnvironment() {
    const group = new THREE.Group();
    group.name = 'NeuralSynapticEnvironment';

    // 1. Primary neural conduit spine connecting all 7 stages along smooth 3D spline
    const curvePoints = STAGE_DEFS.map((s) => new THREE.Vector3(s.position[0], s.position[1], s.position[2]));
    const spline = new THREE.CatmullRomCurve3(curvePoints);
    const tubeGeo = new THREE.TubeGeometry(spline, 140, 0.42, 16, false);
    const conduitMat = createEnergyConduitMaterial({
      baseColor: 0x172554,
      pulseColor: 0x22d3ee,
      pulseCount: 4.0,
      speed: 0.72,
      sharpness: 10.0,
      hdrBoost: 2.8,
      opacity: 0.9,
    });
    const conduitMesh = new THREE.Mesh(tubeGeo, conduitMat);
    conduitMesh.userData.aiPartName = 'Neural Signal Conduit';
    group.add(conduitMesh);

    // 2. Outer translucent myelin aura ribbon
    const auraGeo = new THREE.TubeGeometry(spline, 96, 0.92, 14, false);
    const auraMat = createFresnelBioMaterial({
      color: 0x090d24,
      rimColor: 0xa78bfa,
      rimPower: 2.8,
      rimIntensity: 1.35,
      pulseSpeed: 1.4,
      opacity: 0.28,
    });
    const auraMesh = new THREE.Mesh(auraGeo, auraMat);
    group.add(auraMesh);

    // 3. Soft volumetric shafts anchoring stage focal depth
    const shaftGeo = new THREE.CylinderGeometry(1.6, 4.4, 24, 24, 1, true);
    const shaftMat = createVolumetricShaftMaterial({ color: 0x22d3ee, opacity: 0.14, speed: 0.5 });
    [-16, 0, 16].forEach((xPos) => {
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.set(xPos, 2.5, -5.5);
      shaft.rotation.z = 0.12;
      group.add(shaft);
    });

    // 4. Instanced electrolyte ion field (720 Na+/K+/Ca2+ ions swirling around the circuit)
    const ionCount = 720;
    const ionGeo = new THREE.IcosahedronGeometry(0.11, 1);
    const ionMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.1,
    });
    const ionMesh = new THREE.InstancedMesh(ionGeo, ionMat, ionCount);
    ionMesh.userData.aiPartName = 'Extracellular Electrolyte Ions';

    const ionData = [];
    const cCyan = new THREE.Color(0x22d3ee);
    const cGold = new THREE.Color(0xfacc15);
    const cViolet = new THREE.Color(0xc084fc);

    for (let i = 0; i < ionCount; i++) {
      const u = Math.random();
      spline.getPointAt(u, _vecA);
      const angle = Math.random() * Math.PI * 2;
      const radius = 2.2 + Math.random() * 8.5;
      const scale = 0.55 + Math.random() * 1.1;
      ionData.push({
        u,
        angle,
        radius,
        speed: (0.015 + Math.random() * 0.03) * (Math.random() > 0.5 ? 1 : -1),
        spin: (Math.random() - 0.5) * 2.2,
        scale,
      });
      ionMesh.setColorAt(i, i % 3 === 0 ? cCyan : (i % 3 === 1 ? cGold : cViolet));
    }
    if (ionMesh.instanceColor) ionMesh.instanceColor.needsUpdate = true;
    group.add(ionMesh);

    let elapsed = 0;
    return {
      group,
      update(delta, simParams = {}) {
        const freq = simParams.impulseFreq ?? 1.2;
        const flux = simParams.ionFlux ?? 1.1;
        const glow = simParams.membraneGlow ?? 1.3;
        elapsed += delta;

        conduitMat.uniforms.uTime.value = elapsed * freq;
        conduitMat.uniforms.uIntensity.value = glow;
        auraMat.uniforms.uTime.value = elapsed;
        shaftMat.uniforms.uTime.value = elapsed;
        ionMat.emissiveIntensity = 1.1 * glow;

        for (let i = 0; i < ionCount; i++) {
          const d = ionData[i];
          d.angle += delta * flux * 0.65 * (d.speed > 0 ? 1 : -1);
          const uNow = (d.u + elapsed * 0.022 * freq * (i % 2 === 0 ? 1 : -0.4) + 10) % 1;
          spline.getPointAt(uNow, _vecA);
          _dummy.position.set(
            _vecA.x + Math.sin(d.angle * 0.7) * 0.6,
            _vecA.y + Math.sin(d.angle) * d.radius * 0.65,
            _vecA.z + Math.cos(d.angle) * d.radius
          );
          _dummy.rotation.set(elapsed * d.spin, elapsed * 0.5, 0);
          _dummy.scale.setScalar(d.scale);
          _dummy.updateMatrix();
          ionMesh.setMatrixAt(i, _dummy.matrix);
        }
        ionMesh.instanceMatrix.needsUpdate = true;
      },
      dispose() {
        disposeObject3D(group);
      },
    };
  },

  createStages() {
    const bioMaps = createProceduralPBRMaps({
      type: 'cellular',
      baseColor: '#1e1b4b',
      accentColor: '#38bdf8',
      size: 256,
      repeat: [2, 2],
    });
    const myelinMaps = createProceduralPBRMaps({
      type: 'organic',
      baseColor: '#312e81',
      accentColor: '#a78bfa',
      size: 256,
      repeat: [2, 2],
    });
    const goldMaps = createProceduralPBRMaps({
      type: 'metallic',
      baseColor: '#78350f',
      accentColor: '#facc15',
      size: 256,
    });

    const stages = [];

    // ── STAGE 1: Dendritic Signal Reception ──
    {
      const def = STAGE_DEFS[0];
      const group = new THREE.Group();
      const somaMat = new THREE.MeshPhysicalMaterial({
        ...bioMaps,
        roughness: 0.45,
        metalness: 0.08,
        clearcoat: 0.7,
        clearcoatRoughness: 0.2,
      });
      const soma = new THREE.Mesh(new THREE.SphereGeometry(2.1, 36, 28), somaMat);
      soma.userData.aiPartName = 'Dendritic Cell Soma';
      group.add(soma);

      const shellMat = createFresnelBioMaterial({
        color: 0x0f172a,
        rimColor: 0x38bdf8,
        rimPower: 2.3,
        rimIntensity: 2.1,
        opacity: 0.58,
      });
      const shell = new THREE.Mesh(new THREE.SphereGeometry(2.45, 32, 24), shellMat);
      group.add(shell);

      const receptorMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.85,
        roughness: 0.25,
      });
      const branches = [];
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const pts = [
          new THREE.Vector3(Math.cos(ang) * 1.4, Math.sin(ang) * 1.4, 0),
          new THREE.Vector3(Math.cos(ang) * 2.8, Math.sin(ang) * 2.6, (i % 2 === 0 ? 1 : -1) * 1.2),
          new THREE.Vector3(Math.cos(ang) * 4.3, Math.sin(ang) * 3.8, (i % 2 === 0 ? -0.6 : 0.8)),
        ];
        const brCurve = new THREE.CatmullRomCurve3(pts);
        const brMesh = new THREE.Mesh(new THREE.TubeGeometry(brCurve, 24, 0.22 - i * 0.01, 10, false), somaMat);
        brMesh.userData.aiPartName = `Dendrite Branch ${i + 1}`;
        group.add(brMesh);

        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), receptorMat);
        tip.position.copy(pts[2]);
        tip.userData.aiPartName = 'Glutamate AMPA Receptor Spine';
        group.add(tip);
        branches.push({ tip, base: pts[2].clone(), phase: i * 1.05 });
      }

      const label = createLabelSprite('1. Dendritic Spines', '#38bdf8');
      label.position.set(0, 4.9, 0);
      group.add(label);

      let t = 0;
      stages.push({
        ...def,
        group,
        update(delta, simParams = {}) {
          t += delta * (simParams.impulseFreq ?? 1.2);
          const glow = simParams.membraneGlow ?? 1.3;
          shellMat.uniforms.uTime.value = t;
          shellMat.uniforms.uRimIntensity.value = 1.7 * glow;
          group.rotation.y = Math.sin(t * 0.35) * 0.25;
          branches.forEach((b) => {
            const pulse = 1.0 + 0.32 * Math.max(0, Math.sin(t * 2.8 + b.phase));
            b.tip.scale.setScalar(pulse);
          });
        },
        dispose: () => disposeObject3D(group),
      });
    }

    // ── STAGE 2: Resting Membrane Potential ──
    {
      const def = STAGE_DEFS[1];
      const group = new THREE.Group();
      const bilayerMat = createFresnelBioMaterial({
        color: 0x172554,
        rimColor: 0x60a5fa,
        rimPower: 2.2,
        rimIntensity: 1.5,
        opacity: 0.72,
        side: THREE.DoubleSide,
      });
      const bilayer = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.55, 20, 48), bilayerMat);
      bilayer.rotation.x = Math.PI * 0.35;
      bilayer.userData.aiPartName = 'Phospholipid Membrane Bilayer';
      group.add(bilayer);

      const pumpMat = new THREE.MeshPhysicalMaterial({
        ...goldMaps,
        metalness: 0.45,
        roughness: 0.3,
        clearcoat: 0.8,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
      });
      const pumpCore = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 3.0, 20, 1, true), pumpMat);
      pumpCore.userData.aiPartName = 'Na+/K+ ATPase Transporter Pump';
      group.add(pumpCore);

      const naIonMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 2.0 });
      const kIonMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 1.9 });
      const naOrbiters = [];
      const kOrbiters = [];
      const ionSphGeo = new THREE.SphereGeometry(0.24, 16, 16);

      for (let i = 0; i < 9; i++) {
        const m = new THREE.Mesh(ionSphGeo, naIonMat);
        m.userData.aiPartName = 'Extracellular Na+ Ion';
        group.add(m);
        naOrbiters.push({ mesh: m, phase: (i / 9) * Math.PI * 2 });
      }
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(ionSphGeo, kIonMat);
        m.userData.aiPartName = 'Intracellular K+ Ion';
        group.add(m);
        kOrbiters.push({ mesh: m, phase: (i / 6) * Math.PI * 2 });
      }

      const label = createLabelSprite('2. Resting (-70 mV)', '#60a5fa');
      label.position.set(0, 4.7, 0);
      group.add(label);

      let t = 0;
      stages.push({
        ...def,
        group,
        update(delta, simParams = {}) {
          const flux = simParams.ionFlux ?? 1.1;
          t += delta * flux;
          bilayerMat.uniforms.uTime.value = t;
          pumpCore.rotation.y += delta * 0.8 * flux;
          pumpCore.scale.y = 1.0 + Math.sin(t * 3.0) * 0.08;

          naOrbiters.forEach((o, i) => {
            const a = o.phase + t * 1.15;
            o.mesh.position.set(Math.cos(a) * 3.9, 1.5 + Math.sin(t * 2 + i) * 0.65, Math.sin(a) * 3.9);
          });
          kOrbiters.forEach((o, i) => {
            const a = o.phase - t * 0.95;
            o.mesh.position.set(Math.cos(a) * 1.9, -1.35 + Math.cos(t * 2 + i) * 0.45, Math.sin(a) * 1.9);
          });
        },
        dispose: () => disposeObject3D(group),
      });
    }

    // ── STAGE 3: Voltage-Gated Depolarization Spike ──
    {
      const def = STAGE_DEFS[2];
      const group = new THREE.Group();
      const subunitMat = new THREE.MeshPhysicalMaterial({
        ...bioMaps,
        roughness: 0.35,
        clearcoat: 0.8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.5,
      });

      const subunits = [];
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2;
        const barrel = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 2.4, 8, 16), subunitMat);
        barrel.position.set(Math.cos(angle) * 1.35, 0, Math.sin(angle) * 1.35);
        barrel.userData.aiPartName = `Voltage-Gated Nav1.${i + 1} Domain`;
        group.add(barrel);
        subunits.push({ mesh: barrel, angle });
      }

      const boltMat = createEnergyConduitMaterial({
        baseColor: 0x082f49,
        pulseColor: 0x38bdf8,
        pulseCount: 5.0,
        speed: 1.6,
        hdrBoost: 3.4,
      });
      const jetCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -3.5, 0),
        new THREE.Vector3(0.35, -1.2, 0.25),
        new THREE.Vector3(-0.25, 1.3, -0.2),
        new THREE.Vector3(0, 3.6, 0),
      ]);
      const ionJet = new THREE.Mesh(new THREE.TubeGeometry(jetCurve, 40, 0.32, 12, false), boltMat);
      ionJet.userData.aiPartName = 'Rapid Na+ Depolarizing Current';
      group.add(ionJet);

      const label = createLabelSprite('3. Action Spike (+40 mV)', '#22d3ee');
      label.position.set(0, 4.9, 0);
      group.add(label);

      let t = 0;
      stages.push({
        ...def,
        group,
        update(delta, simParams = {}) {
          const freq = simParams.impulseFreq ?? 1.2;
          const flux = simParams.ionFlux ?? 1.1;
          t += delta * freq;
          boltMat.uniforms.uTime.value = t * flux;
          boltMat.uniforms.uIntensity.value = simParams.membraneGlow ?? 1.3;
          const gateOpen = 0.5 + 0.5 * Math.sin(t * 2.4);
          subunits.forEach((s) => {
            const r = 1.15 + gateOpen * 0.55;
            s.mesh.position.set(Math.cos(s.angle) * r, 0, Math.sin(s.angle) * r);
            s.mesh.rotation.z = -Math.cos(s.angle) * gateOpen * 0.28;
            s.mesh.rotation.x = Math.sin(s.angle) * gateOpen * 0.28;
          });
        },
        dispose: () => disposeObject3D(group),
      });
    }

    // ── STAGE 4: Saltatory Conduction & Myelin Sheath ──
    {
      const def = STAGE_DEFS[3];
      const group = new THREE.Group();

      const axonCurve = new THREE.LineCurve3(new THREE.Vector3(-4.6, 0, 0), new THREE.Vector3(4.6, 0, 0));
      const axonMat = createEnergyConduitMaterial({
        baseColor: 0x1e1b4b,
        pulseColor: 0x22d3ee,
        pulseCount: 3.0,
        speed: 1.5,
        hdrBoost: 3.2,
      });
      const axon = new THREE.Mesh(new THREE.TubeGeometry(axonCurve, 48, 0.45, 16, false), axonMat);
      axon.userData.aiPartName = 'Axon Cylinder Core';
      group.add(axon);

      const myelinMat = new THREE.MeshPhysicalMaterial({
        ...myelinMaps,
        roughness: 0.3,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
        transparent: true,
        opacity: 0.88,
      });

      const nodeGlowMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xfacc15,
        emissiveIntensity: 2.2,
      });

      const sheathPositions = [-2.7, 0, 2.7];
      const nodes = [];
      sheathPositions.forEach((sx, idx) => {
        const sheath = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 1.15, 12, 24), myelinMat);
        sheath.rotation.z = Math.PI / 2;
        sheath.position.set(sx, 0, 0);
        sheath.userData.aiPartName = `Schwann Myelin Sheath ${idx + 1}`;
        group.add(sheath);
      });

      [-1.35, 1.35].forEach((nx, idx) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.14, 14, 32), nodeGlowMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(nx, 0, 0);
        ring.userData.aiPartName = `Node of Ranvier ${idx + 1}`;
        group.add(ring);
        nodes.push(ring);
      });

      const label = createLabelSprite('4. Saltatory Myelin Leap', '#a78bfa');
      label.position.set(0, 4.4, 0);
      group.add(label);

      let t = 0;
      stages.push({
        ...def,
        group,
        update(delta, simParams = {}) {
          const freq = simParams.impulseFreq ?? 1.2;
          t += delta * freq;
          axonMat.uniforms.uTime.value = t * 1.4;
          axonMat.uniforms.uIntensity.value = simParams.membraneGlow ?? 1.3;
          nodes.forEach((n, idx) => {
            const leap = 1.0 + 0.45 * Math.pow(Math.max(0, Math.sin(t * 4.0 - idx * 1.4)), 4.0);
            n.scale.setScalar(leap);
          });
        },
        dispose: () => disposeObject3D(group),
      });
    }

    // ── STAGE 5: Presynaptic Calcium Influx ──
    {
      const def = STAGE_DEFS[4];
      const group = new THREE.Group();
      const boutonMat = createFresnelBioMaterial({
        color: 0x1e1b4b,
        rimColor: 0xc084fc,
        rimPower: 2.1,
        rimIntensity: 2.2,
        opacity: 0.72,
      });
      const bouton = new THREE.Mesh(new THREE.SphereGeometry(2.85, 36, 28), boutonMat);
      bouton.scale.set(1.25, 1.0, 1.0);
      bouton.userData.aiPartName = 'Presynaptic Axon Bouton';
      group.add(bouton);

      const caMat = new THREE.MeshStandardMaterial({
        color: 0xe879f9,
        emissive: 0xd946ef,
        emissiveIntensity: 2.4,
      });
      const caGeo = new THREE.OctahedronGeometry(0.24, 1);
      const caIons = [];
      for (let i = 0; i < 16; i++) {
        const m = new THREE.Mesh(caGeo, caMat);
        m.userData.aiPartName = 'Voltage-Gated Ca2+ Ion';
        group.add(m);
        caIons.push({ mesh: m, angle: (i / 16) * Math.PI * 2, yOff: ((i % 4) - 1.5) * 0.9 });
      }

      const label = createLabelSprite('5. Calcium (Ca2+) Influx', '#e879f9');
      label.position.set(0, 4.7, 0);
      group.add(label);

      let t = 0;
      stages.push({
        ...def,
        group,
        update(delta, simParams = {}) {
          const flux = simParams.ionFlux ?? 1.1;
          t += delta * flux;
          boutonMat.uniforms.uTime.value = t;
          boutonMat.uniforms.uRimIntensity.value = 1.9 * (simParams.membraneGlow ?? 1.3);
          caIons.forEach((c, idx) => {
            const p = (t * 0.75 + idx * 0.14) % 1;
            const r = 4.2 * (1 - p) + 0.5;
            c.mesh.position.set(Math.cos(c.angle + t) * r, c.yOff * (1 - p * 0.6), Math.sin(c.angle + t) * r);
            c.mesh.rotation.set(t * 2, t * 1.4, 0);
          });
        },
        dispose: () => disposeObject3D(group),
      });
    }

    // ── STAGE 6: Exocytosis & Synaptic Cleft ──
    {
      const def = STAGE_DEFS[5];
      const group = new THREE.Group();

      const vesicleCount = 26;
      const vesGeo = new THREE.SphereGeometry(0.36, 16, 16);
      const vesMat = new THREE.MeshPhysicalMaterial({
        color: 0xa78bfa,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.95,
        roughness: 0.2,
        clearcoat: 0.85,
      });
      const vesInst = new THREE.InstancedMesh(vesGeo, vesMat, vesicleCount);
      vesInst.userData.aiPartName = 'Neurotransmitter Vesicles';
      group.add(vesInst);

      const ntCount = 96;
      const ntGeo = new THREE.SphereGeometry(0.12, 10, 10);
      const ntMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x22d3ee,
        emissiveIntensity: 2.6,
      });
      const ntInst = new THREE.InstancedMesh(ntGeo, ntMat, ntCount);
      ntInst.userData.aiPartName = 'Released Neurotransmitter Quanta';
      group.add(ntInst);

      const vesSeeds = Array.from({ length: vesicleCount }, (_, i) => ({
        phase: (i / vesicleCount) * Math.PI * 2,
        y: ((i % 5) - 2) * 0.72,
        z: (((i * 7) % 5) - 2) * 0.65,
      }));
      const ntSeeds = Array.from({ length: ntCount }, (_, i) => ({
        offset: Math.random(),
        y: (Math.random() - 0.5) * 3.6,
        z: (Math.random() - 0.5) * 3.6,
        speed: 0.45 + (i % 7) * 0.11,
      }));

      const label = createLabelSprite('6. Synaptic Exocytosis', '#22d3ee');
      label.position.set(0, 4.7, 0);
      group.add(label);

      let t = 0;
      stages.push({
        ...def,
        group,
        update(delta, simParams = {}) {
          const rel = simParams.neuroRelease ?? 1.2;
          t += delta * rel;
          ntMat.emissiveIntensity = 2.0 * (simParams.membraneGlow ?? 1.3);

          vesSeeds.forEach((v, i) => {
            const slide = -2.4 + ((t * 0.35 + v.phase / (Math.PI * 2)) % 1) * 2.1;
            _dummy.position.set(slide, v.y + Math.sin(t * 2 + i) * 0.15, v.z);
            _dummy.scale.setScalar(1.0);
            _dummy.updateMatrix();
            vesInst.setMatrixAt(i, _dummy.matrix);
          });
          vesInst.instanceMatrix.needsUpdate = true;

          ntSeeds.forEach((n, i) => {
            const p = (t * n.speed + n.offset) % 1;
            _dummy.position.set(-0.2 + p * 4.2, n.y * (0.65 + 0.35 * p), n.z * (0.65 + 0.35 * p));
            _dummy.scale.setScalar(Math.sin(p * Math.PI) * 1.25);
            _dummy.updateMatrix();
            ntInst.setMatrixAt(i, _dummy.matrix);
          });
          ntInst.instanceMatrix.needsUpdate = true;
        },
        dispose: () => disposeObject3D(group),
      });
    }

    // ── STAGE 7: Postsynaptic EPSP Integration ──
    {
      const def = STAGE_DEFS[6];
      const group = new THREE.Group();

      const receiverMat = createFresnelBioMaterial({
        color: 0x0f172a,
        rimColor: 0x34d399,
        rimPower: 2.0,
        rimIntensity: 2.2,
        pulseSpeed: 2.8,
        opacity: 0.78,
      });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.7, 36, 28, 0, Math.PI * 2, 0, Math.PI * 0.65), receiverMat);
      dome.rotation.z = -Math.PI / 2;
      dome.userData.aiPartName = 'Postsynaptic Dendritic Density';
      group.add(dome);

      const waveMat = createFresnelBioMaterial({
        color: 0x022c22,
        rimColor: 0x22d3ee,
        rimPower: 1.8,
        rimIntensity: 2.8,
        opacity: 0.45,
        side: THREE.DoubleSide,
      });
      const epspRings = [];
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15 + i * 0.75, 0.1, 14, 48), waveMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(i * 0.9 - 1.2, 0, 0);
        ring.userData.aiPartName = 'Postsynaptic EPSP Wavefront';
        group.add(ring);
        epspRings.push(ring);
      }

      const label = createLabelSprite('7. Postsynaptic EPSP', '#34d399');
      label.position.set(0, 4.7, 0);
      group.add(label);

      let t = 0;
      stages.push({
        ...def,
        group,
        update(delta, simParams = {}) {
          const freq = simParams.impulseFreq ?? 1.2;
          t += delta * freq;
          receiverMat.uniforms.uTime.value = t;
          waveMat.uniforms.uTime.value = t * 1.4;
          waveMat.uniforms.uRimIntensity.value = 2.2 * (simParams.membraneGlow ?? 1.3);
          epspRings.forEach((r, idx) => {
            const wave = 1.0 + 0.25 * Math.sin(t * 3.5 - idx * 0.9);
            r.scale.setScalar(wave);
          });
        },
        dispose: () => disposeObject3D(group),
      });
    }

    return stages;
  },
};
