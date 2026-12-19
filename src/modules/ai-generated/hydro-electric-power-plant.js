import * as THREE from 'three';
import {
  makePBRMaterial, createRoundedPart, createGearMesh,
  createLathePart, createBoltRing, createHoseOrPipe,
  createFresnelBioMaterial, createEnergyConduitMaterial,
  disposeObject3D
} from '../../vfx/SimulationVFX.js';

export const aiTrackConfig = {
  id: 'hydro-electric-power-plant',
  name: 'Hydroelectric Power Plant: From Dam to City Lights',
  icon: '⚡',
  tagline: 'From reservoir to city lights — the journey of hydroelectric power',
  isAITrack: true,

  sliders: [
    { key: 'waterflow', label: 'Water Flow Rate', min: 0.1, max: 3, default: 1 },
    { key: 'gateopening', label: 'Wicket Gate Opening', min: 0, max: 1, default: 0.75 },
    { key: 'turbinespeed', label: 'Turbine Speed', min: 0.2, max: 2.5, default: 1 },
    { key: 'energyglow', label: 'Energy Glow Intensity', min: 0.1, max: 3, default: 1.5 }
  ],

  createEnvironment(scene) {
    const group = new THREE.Group();
    const concreteMat = makePBRMaterial('concrete');
    const steelMat = makePBRMaterial('machined-steel');
    const waterMat = new THREE.MeshStandardMaterial({ color: '#0a3d5c', emissive: '#00e5ff', emissiveIntensity: 0.4, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.7 });

    // Ground plane
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 80), concreteMat);
    ground.rotation.x = -Math.PI / 2; ground.position.y = -2;
    group.add(ground);

    // Sky gradient sphere (open top)
    const skyGeo = new THREE.SphereGeometry(180, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec3 vPos; void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `uniform float uTime; varying vec3 vPos;
        void main(){
          float t=(normalize(vPos).y+1.0)*0.5;
          vec3 low=vec3(0.02,0.18,0.25); vec3 high=vec3(0.6,0.35,0.15);
          gl_FragColor=vec4(mix(low,high,t),1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    group.add(new THREE.Mesh(skyGeo, skyMat));

    // Connecting spline tube (cyan-aqua path)
    const pts = [];
    for (let x = -130; x <= 130; x += 26) pts.push(new THREE.Vector3(x, -0.5 + Math.sin(x * 0.04) * 1.5, 0));
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeMat = createEnergyConduitMaterial({ baseColor: '#002a3a', pulseColor: '#00e5ff', pulseCount: 8, speed: 1.2, hdrBoost: 2.4 });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.3, 8, false), tubeMat);
    group.add(tube);

    // Instanced water droplet particles (float-up)
    const dropGeo = new THREE.SphereGeometry(0.06, 4, 4);
    const dropMat = createFresnelBioMaterial({ color: '#00e5ff', rimColor: '#80ffff', rimPower: 3, rimIntensity: 2.0, pulseSpeed: 1.5, opacity: 0.6 });
    const count = 1500;
    const drops = new THREE.InstancedMesh(dropGeo, dropMat, count);
    const _m = new THREE.Matrix4();
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const px = (Math.random() - 0.5) * 300, py = Math.random() * 12, pz = (Math.random() - 0.5) * 40;
      phases[i] = Math.random() * Math.PI * 2;
      _m.makeTranslation(px, py, pz); drops.setMatrixAt(i, _m);
    }
    drops.instanceMatrix.needsUpdate = true;
    group.add(drops);

    // Ambient light motes (small instanced spheres)
    const moteGeo = new THREE.SphereGeometry(0.03, 4, 4);
    const moteMat = new THREE.MeshBasicMaterial({ color: '#ffeedd', transparent: true, opacity: 0.35 });
    const motes = new THREE.InstancedMesh(moteGeo, moteMat, 200);
    for (let i = 0; i < 200; i++) {
      _m.makeTranslation((Math.random() - 0.5) * 320, Math.random() * 18 + 2, (Math.random() - 0.5) * 60);
      motes.setMatrixAt(i, _m);
    }
    motes.instanceMatrix.needsUpdate = true;
    group.add(motes);

    let elapsed = 0;
    return {
      group,
      update(delta) {
        elapsed += delta;
        skyMat.uniforms.uTime.value = elapsed;
        tubeMat.uniforms.uTime.value = elapsed;
        dropMat.uniforms.uTime.value = elapsed;
        // Animate droplets floating up
        for (let i = 0; i < count; i++) {
          drops.getMatrixAt(i, _m);
          const p = new THREE.Vector3().setFromMatrixPosition(_m);
          p.y += delta * (0.4 + Math.sin(phases[i]) * 0.2);
          if (p.y > 14) p.y = -1;
          _m.makeTranslation(p.x, p.y, p.z);
          drops.setMatrixAt(i, _m);
        }
        drops.instanceMatrix.needsUpdate = true;
      },
      dispose() { disposeObject3D(group); }
    };
  },

  createStages(scene) {
    const blueprint = [
      { id: 'stage-1', title: 'Reservoir & Concrete Arch Dam', subtitle: 'Storing the power of falling water', description: 'A massive curved concrete arch dam holds back an emerald-blue reservoir.', narration: 'Behind this towering concrete arch, millions of gallons of water are held under enormous pressure. The curved shape of the dam transfers that immense force into the canyon walls, making it one of the strongest structures humans can build. Every drop stored here represents gravitational potential energy waiting to be converted into electricity.', voiceover: 'Behind this towering concrete arch, millions of gallons of water are held under enormous pressure. The curved shape of the dam transfers that immense force into the canyon walls, making it one of the strongest structures humans can build. Every drop stored here represents gravitational potential energy waiting to be converted into electricity.', position: [-120, 0, 0], cameraFocusOffset: [5, 3, 12], equation: 'PE = mgh', keyPoints: ['Arch dams transfer water pressure into canyon walls via compression', 'Reservoir height determines available gravitational potential energy', 'Water level gauge monitors stored volume for power generation planning'], telemetry: { 'Head Height': '120 m', 'Reservoir Volume': '4.2 × 10⁹ m³' } },
      { id: 'stage-2', title: 'Intake Gate & Trash Rack', subtitle: 'Controlling and filtering the water flow', description: 'Steel trash-rack bars catch debris while a motorized sluice gate regulates flow.', narration: 'Before water can enter the powerhouse, it must pass through coarse and fine trash racks that remove logs, fish, and floating debris. The motorized sluice gate above precisely meters how much water flows downstream. This controlled release protects both the environment and the delicate turbine blades inside.', voiceover: 'Before water can enter the powerhouse, it must pass through coarse and fine trash racks that remove logs, fish, and floating debris. The motorized sluice gate above precisely meters how much water flows downstream. This controlled release protects both the environment and the delicate turbine blades inside.', position: [-80, 0, 0], cameraFocusOffset: [3, 2, 10], equation: 'Q = C_d · A · √(2gh)', keyPoints: ['Trash racks remove debris with bar spacing from 50 mm to 200 mm', 'Sluice gate opening controls volumetric flow rate Q', 'Fish-friendly screens reduce ecological impact of water intake'], telemetry: { 'Flow Rate': '340 m³/s', 'Gate Opening': '78%' } },
      { id: 'stage-3', title: 'High-Pressure Penstock Tunnel', subtitle: 'Accelerating water down the steel conduit', description: 'A cutaway downward-sloping steel penstock accelerates glowing aqua water packets.', narration: 'The penstock is a massive steel pipe that channels water downhill with brutal efficiency. As elevation drops, hydrostatic pressure transforms into incredible velocity—reaching speeds over 30 meters per second by the time water reaches the turbine. These thick-walled steel conduits must withstand pressures exceeding 15 atmospheres.', voiceover: 'The penstock is a massive steel pipe that channels water downhill with brutal efficiency. As elevation drops, hydrostatic pressure transforms into incredible velocity—reaching speeds over 30 meters per second by the time water reaches the turbine. These thick-walled steel conduits must withstand pressures exceeding 15 atmospheres.', position: [-40, 0, 0], cameraFocusOffset: [4, -2, 11], equation: 'v = √(2gH)', keyPoints: ["Penstock converts elevation head into kinetic energy via Bernoulli's principle", 'Steel wall thickness scales with internal pressure rating', 'Velocity reaches 30+ m/s at turbine inlet for typical heads'], telemetry: { 'Penstock Diameter': '6.5 m', 'Exit Velocity': '28.4 m/s' } },
      { id: 'stage-4', title: 'Spiral Scroll Case & Wicket Gates', subtitle: 'Distributing water with perfect symmetry', description: 'A cutaway snail-shaped scroll case distributes water evenly around the turbine.', narration: 'The spiral scroll case wraps around the turbine like a giant nautilus shell, feeding water uniformly through dozens of inlet ports. Behind each port, adjustable wicket gates pivot to control flow volume and impart a precise rotational swirl. This elegant geometry ensures perfectly balanced hydraulic forces on the runner blades.', voiceover: 'The spiral scroll case wraps around the turbine like a giant nautilus shell, feeding water uniformly through dozens of inlet ports. Behind each port, adjustable wicket gates pivot to control flow volume and impart a precise rotational swirl. This elegant geometry ensures perfectly balanced hydraulic forces on the runner blades.', position: [0, 0, 0], cameraFocusOffset: [2, 3, 10], equation: 'Γ = r × v (circulation)', keyPoints: ['Scroll case ensures uniform circumferential water distribution', 'Wicket gates control flow rate and impart angular momentum', 'Spiral geometry minimizes turbulence losses in the volute'], telemetry: { 'Gate Angle': '25°', 'Circulation': '142 m²/s' } },
      { id: 'stage-5', title: 'Francis Turbine Runner', subtitle: 'Converting water energy into rotation', description: 'A spinning 3D curved-blade reaction turbine runner driven by swirling water jets.', narration: "Deep inside this scroll case spins one of engineering's most beautiful machines—the Francis turbine runner. Its thirteen curved stainless-steel blades capture both the velocity and pressure of the swirling water, converting it into pure rotational torque. At full load, this single runner can generate over 100 megawatts of mechanical power.", voiceover: "Deep inside this scroll case spins one of engineering's most beautiful machines—the Francis turbine runner. Its thirteen curved stainless-steel blades capture both the velocity and pressure of the swirling water, converting it into pure rotational torque. At full load, this single runner can generate over 100 megawatts of mechanical power.", position: [40, 0, 0], cameraFocusOffset: [3, 2, 9], equation: 'P = ρQgHη', keyPoints: ['Francis turbines are reaction machines operating fully submerged in water', 'Curved blade geometry extracts both kinetic and pressure energy simultaneously', 'Peak hydraulic efficiency exceeds 94% at optimal specific speed'], telemetry: { 'Shaft Torque': '8.2 × 10⁶ N·m', 'Efficiency': '93.7%' } },
      { id: 'stage-6', title: 'Draft Tube & Electromagnetic Generator', subtitle: 'Recovering energy and inducing current', description: 'A flared draft tube recovers kinetic energy; above, the shaft drives a copper-wound rotor.', narration: "Below the runner, the draft tube acts as a diffuser—slowing the exiting water and recovering up to 30% of remaining kinetic energy. Meanwhile, above the turbine, the rotating shaft spins a massive electromagnetic rotor within stationary stator coils. This is where mechanical rotation becomes alternating current through Faraday's law of electromagnetic induction.", voiceover: "Below the runner, the draft tube acts as a diffuser—slowing the exiting water and recovering up to 30% of remaining kinetic energy. Meanwhile, above the turbine, the rotating shaft spins a massive electromagnetic rotor within stationary stator coils. This is where mechanical rotation becomes alternating current through Faraday's law of electromagnetic induction.", position: [80, 0, 0], cameraFocusOffset: [4, 3, 11], equation: 'ε = -N(dΦ/dt)', keyPoints: ['Draft tube diffuser recovers kinetic energy via pressure recovery', 'Electromagnetic induction converts rotation to three-phase AC voltage', "Faraday's law governs the induced EMF in stator windings"], telemetry: { 'Rotor Speed': '180 RPM', 'Output Power': '112 MW' } },
      { id: 'stage-7', title: 'Step-Up Transformer & Transmission Grid', subtitle: 'Lighting the world with hydroelectric power', description: 'A three-phase transformer steps voltage up to 345 kV; pylons carry energy to a city.', narration: 'Before this power can travel hundreds of kilometers, transformers step the generator voltage up to 345 kilovolts—dramatically reducing current and minimizing resistive losses in transmission lines. From these pylons, golden energy pulses cascade across the landscape into cities below. Every window that glows with light traces its origin back to falling water.', voiceover: 'Before this power can travel hundreds of kilometers, transformers step the generator voltage up to 345 kilovolts—dramatically reducing current and minimizing resistive losses in transmission lines. From these pylons, golden energy pulses cascade across the landscape into cities below. Every window that glows with light traces its origin back to falling water.', position: [120, 0, 0], cameraFocusOffset: [5, 4, 12], equation: 'P_loss = I²R', keyPoints: ['Step-up transformers reduce transmission current to minimize I²R losses', '345 kV transmission enables efficient long-distance power delivery', 'Grid frequency of 60 Hz synchronizes all connected generators'], telemetry: { 'Transmission Voltage': '345 kV', 'City Load Served': '89 MW' } }
    ];

    const concreteMat = makePBRMaterial('concrete');
    const steelMat = makePBRMaterial('machined-steel');
    const chromeMat = makePBRMaterial('chrome');
    const copperMat = makePBRMaterial('copper');
    const brassMat = makePBRMaterial('brass');
    const glassMat = makePBRMaterial('glass', { opacity: 0.3, transparent: true });

    function buildStageMeshes(i) {
      const group = new THREE.Group();
      let updateFn;

      if (i === 0) {
        // Dam body — curved arch using lathe + rounded parts
        const damBody = createRoundedPart(8, 10, 2, 0.5, concreteMat);
        damBody.userData.aiPartName = 'Concrete Arch Dam';
        group.add(damBody);
        // Reservoir water surface
        const waterSurf = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), createFresnelBioMaterial({ color: '#0a5c7a', rimColor: '#00e5ff', rimPower: 2.0, rimIntensity: 1.6, pulseSpeed: 0.8, opacity: 0.65 }));
        waterSurf.rotation.x = -Math.PI / 2; waterSurf.position.set(0, 3, -4);
        waterSurf.userData.aiPartName = 'Reservoir Water';
        group.add(waterSurf);
        // Buttress ribs
        const ribGeo = new THREE.BoxGeometry(0.4, 8, 2.5);
        for (let r = 0; r < 5; r++) {
          const rib = new THREE.Mesh(ribGeo, concreteMat);
          rib.position.set(-3 + r * 1.5, -1, 0); group.add(rib);
        }
        // Water level gauge (glowing cylinder)
        const gaugeMat = createFresnelBioMaterial({ color: '#00ff88', rimColor: '#aaffdd', rimPower: 3, rimIntensity: 2.5, pulseSpeed: 1.2, opacity: 0.8 });
        const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 8), gaugeMat);
        gauge.position.set(4.5, 1, 1); gauge.userData.aiPartName = 'Water Level Gauge';
        group.add(gauge);
        const _m = new THREE.Matrix4();
        updateFn = (delta, sp) => {
          waterSurf.material.uniforms.uTime.value += delta;
          gaugeMat.uniforms.uTime.value += delta;
          const flow = sp?.waterflow ?? 1;
          gauge.scale.y = 0.5 + flow * 0.3;
        };
      } else if (i === 1) {
        // Trash rack bars (instanced)
        const barGeo = new THREE.BoxGeometry(0.08, 4, 0.08);
        const bars = new THREE.InstancedMesh(barGeo, steelMat, 20);
        for (let b = 0; b < 20; b++) {
          _mat4.makeTranslation(-1.5 + b * 0.16, 0, 0);
          bars.setMatrixAt(b, _mat4);
        }
        bars.instanceMatrix.needsUpdate = true;
        bars.userData.aiPartName = 'Trash Rack Bars';
        group.add(bars);
        // Sluice gate (rounded part)
        const gate = createRoundedPart(3.5, 0.3, 2.5, 0.1, chromeMat);
        gate.position.y = 2; gate.userData.aiPartName = 'Sluice Gate';
        group.add(gate);
        // Intake channel
        const chMat = createFresnelBioMaterial({ color: '#003344', rimColor: '#00e5ff', rimPower: 2.5, rimIntensity: 1.8, pulseSpeed: 1.0, opacity: 0.6 });
        const channel = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 3), chMat);
        channel.position.y = -1; group.add(channel);
        updateFn = (delta, sp) => {
          chMat.uniforms.uTime.value += delta;
          const go = sp?.gateopening ?? 0.75;
          gate.position.y = 2 - (1 - go) * 3;
        };
      } else if (i === 2) {
        // Penstock pipe — sloped tube
        const penPts = [new THREE.Vector3(-4, 3, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(4, -3, 0)];
        const penCurve = new THREE.CatmullRomCurve3(penPts);
        const penGeo = new THREE.TubeGeometry(penCurve, 24, 1.2, 16, false);
        const penstock = new THREE.Mesh(penGeo, steelMat);
        penstock.userData.aiPartName = 'Steel Penstock';
        group.add(penstock);
        // Pressure rings (instanced torus)
        const ringGeo = new THREE.TorusGeometry(1.4, 0.06, 8, 24);
        const ringMat = createEnergyConduitMaterial({ baseColor: '#001a2e', pulseColor: '#00ccff', pulseCount: 5, speed: 2.0, hdrBoost: 2.6 });
        const rings = new THREE.InstancedMesh(ringGeo, ringMat, 8);
        for (let r = 0; r < 8; r++) {
          const t = r / 7;
          const p = penCurve.getPointAt(t);
          _mat4.makeTranslation(p.x, p.y, p.z);
          rings.setMatrixAt(r, _mat4);
        }
        rings.instanceMatrix.needsUpdate = true;
        rings.userData.aiPartName = 'Pressure Rings';
        group.add(rings);
        // Water flow particles inside penstock
        const wpGeo = new THREE.SphereGeometry(0.12, 6, 6);
        const wpMat = createFresnelBioMaterial({ color: '#00e5ff', rimColor: '#88ffff', rimPower: 3, rimIntensity: 2.4, pulseSpeed: 2.0, opacity: 0.7 });
        const wParts = new THREE.InstancedMesh(wpGeo, wpMat, 40);
        group.add(wParts);
        let elapsed = 0;
        updateFn = (delta, sp) => {
          elapsed += delta;
          ringMat.uniforms.uTime.value = elapsed;
          wpMat.uniforms.uTime.value = elapsed;
          const flow = sp?.waterflow ?? 1;
          for (let p = 0; p < 40; p++) {
            const t = ((p / 40) + elapsed * flow * 0.3) % 1;
            const pos = penCurve.getPointAt(t);
            _mat4.makeTranslation(pos.x, pos.y, pos.z);
            wParts.setMatrixAt(p, _mat4);
          }
          wParts.instanceMatrix.needsUpdate = true;
        };
      } else if (i === 3) {
        // Scroll case — toroidal volute approximation
        const scrollGeo = new THREE.TorusGeometry(2.5, 0.8, 16, 48);
        const scrollMat = steelMat.clone(); scrollMat.transparent = true; scrollMat.opacity = 0.7;
        const scrollCase = new THREE.Mesh(scrollGeo, scrollMat);
        scrollCase.rotation.x = Math.PI / 2;
        scrollCase.userData.aiPartName = 'Spiral Scroll Case';
        group.add(scrollCase);
        // Wicket gates (instanced vanes)
        const vaneGeo = new THREE.BoxGeometry(0.1, 1.5, 0.6);
        const wickets = new THREE.InstancedMesh(vaneGeo, chromeMat, 24);
        for (let w = 0; w < 24; w++) {
          const a = (w / 24) * Math.PI * 2;
          _mat4.makeRotationY(a);
          _mat4.setPosition(Math.cos(a) * 1.8, 0, Math.sin(a) * 1.8);
          wickets.setMatrixAt(w, _mat4);
        }
        wickets.instanceMatrix.needsUpdate = true;
        wickets.userData.aiPartName = 'Wicket Gates';
        group.add(wickets);
        // Swirl particles
        const swGeo = new THREE.SphereGeometry(0.08, 4, 4);
        const swMat = createFresnelBioMaterial({ color: '#00ccff', rimColor: '#66ffff', rimPower: 3, rimIntensity: 2.0, pulseSpeed: 1.5, opacity: 0.6 });
        const swirls = new THREE.InstancedMesh(swGeo, swMat, 60);
        group.add(swirls);
        let elapsed = 0;
        updateFn = (delta, sp) => {
          elapsed += delta;
          swMat.uniforms.uTime.value = elapsed;
          const go = sp?.gateopening ?? 0.75;
          for (let s = 0; s < 60; s++) {
            const a = (s / 60) * Math.PI * 2 + elapsed * 1.5;
            const r = 1.5 + go * 0.8;
            _mat4.makeTranslation(Math.cos(a) * r, Math.sin(elapsed * 2 + s) * 0.3, Math.sin(a) * r);
            swirls.setMatrixAt(s, _mat4);
          }
          swirls.instanceMatrix.needsUpdate = true;
        };
      } else if (i === 4) {
        // Francis runner — gear mesh as blade approximation + hub
        const runnerMat = makePBRMaterial('machined-steel', { color: '#b8c4cc' });
        const runner = createGearMesh({ teeth: 13, outerRadius: 2.0, innerRadius: 0.5, thickness: 0.6, material: runnerMat });
        runner.rotation.x = Math.PI / 2;
        runner.userData.aiPartName = 'Francis Turbine Runner';
        group.add(runner);
        // Central shaft
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 6, 12), chromeMat);
        shaft.userData.aiPartName = 'Turbine Shaft';
        group.add(shaft);
        // Bolt ring on hub
        const boltRing = createBoltRing({ count: 8, radius: 0.7, boltRadius: 0.05, material: brassMat });
        boltRing.rotation.x = Math.PI / 2; boltRing.position.y = 0.3;
        group.add(boltRing);
        updateFn = (delta, sp) => {
          const ts = sp?.turbinespeed ?? 1;
          runner.rotation.z += delta * ts * 4;
          shaft.rotation.y += delta * ts * 4;
        };
      } else if (i === 5) {
        // Draft tube — lathe flared cone
        const draftMat = makePBRMaterial('concrete', { color: '#6a7a8a' });
        const draftTube = createLathePart([[0.3, -2], [1.8, 0], [2.5, 1]], draftMat);
        draftTube.userData.aiPartName = 'Draft Tube';
        group.add(draftTube);
        // Rotor (copper wound)
        const rotorGeo = new THREE.CylinderGeometry(1.5, 1.5, 1.2, 32);
        const rotor = new THREE.Mesh(rotorGeo, copperMat);
        rotor.position.y = 3; rotor.userData.aiPartName = 'Generator Rotor';
        group.add(rotor);
        // Stator coils (instanced torus)
        const coilGeo = new THREE.TorusGeometry(1.8, 0.12, 8, 24);
        const coilMat = createEnergyConduitMaterial({ baseColor: '#1a0033', pulseColor: '#aa44ff', pulseCount: 6, speed: 1.5, hdrBoost: 2.6 });
        const coils = new THREE.InstancedMesh(coilGeo, coilMat, 6);
        for (let c = 0; c < 6; c++) {
          _mat4.makeRotationX(Math.PI / 2);
          _mat4.setPosition(0, 2.5 + c * 0.3, 0);
          coils.setMatrixAt(c, _mat4);
        }
        coils.instanceMatrix.needsUpdate = true;
        coils.userData.aiPartName = 'Stator Coils';
        group.add(coils);
        // Shaft connecting down
        const gShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 4, 8), chromeMat);
        gShaft.position.y = 1; group.add(gShaft);
        let elapsed = 0;
        updateFn = (delta, sp) => {
          elapsed += delta;
          coilMat.uniforms.uTime.value = elapsed;
          const ts = sp?.turbinespeed ?? 1;
          rotor.rotation.y += delta * ts * 5;
          gShaft.rotation.y += delta * ts * 5;
        };
      } else {
        // Transformer box
        const txBox = createRoundedPart(3, 4, 2.5, 0.3, concreteMat);
        txBox.userData.aiPartName = 'Step-Up Transformer';
        group.add(txBox);
        // Cooling fins (instanced)
        const finGeo = new THREE.BoxGeometry(0.08, 3, 1.8);
        const fins = new THREE.InstancedMesh(finGeo, steelMat, 12);
        for (let f = 0; f < 12; f++) {
          _mat4.makeTranslation(-1.5 + f * 0.27, 0, 1.5);
          fins.setMatrixAt(f, _mat4);
        }
        fins.instanceMatrix.needsUpdate = true;
        group.add(fins);
        // Ceramic bushings (instanced cylinders)
        const bushGeo = new THREE.CylinderGeometry(0.12, 0.18, 1.5, 8);
        const bushMat = makePBRMaterial('stone', { color: '#e8ddd0' });
        const bushings = new THREE.InstancedMesh(bushGeo, bushMat, 3);
        for (let b = 0; b < 3; b++) {
          _mat4.makeTranslation(-1 + b * 1, 2.5, 0);
          bushings.setMatrixAt(b, _mat4);
        }
        bushings.instanceMatrix.needsUpdate = true;
        group.add(bushings);
        // Pylon (simple lattice approximation)
        const pylonMat = steelMat;
        for (let p = 0; p < 2; p++) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 8, 6), pylonMat);
          leg.position.set(5 + p * 3, 4, 0); group.add(leg);
        }
        // City buildings (instanced boxes)
        const bldGeo = new THREE.BoxGeometry(0.6, 1, 0.6);
        const bldMat = makePBRMaterial('glass', { color: '#334455', emissive: '#ffcc44', emissiveIntensity: 0.8 });
        const buildings = new THREE.InstancedMesh(bldGeo, bldMat, 15);
        for (let b = 0; b < 15; b++) {
          const h = 0.5 + Math.random() * 2;
          _mat4.makeScale(1, h, 1);
          _mat4.setPosition(8 + (b % 5) * 1.2, -1 + h * 0.5, (Math.floor(b / 5) - 1) * 1.5);
          buildings.setMatrixAt(b, _mat4);
        }
        buildings.instanceMatrix.needsUpdate = true;
        buildings.userData.aiPartName = 'City Skyline';
        group.add(buildings);
        // Energy pulse rings along transmission line
        const epGeo = new THREE.TorusGeometry(0.3, 0.04, 6, 16);
        const epMat = createEnergyConduitMaterial({ baseColor: '#2a1800', pulseColor: '#ffaa00', pulseCount: 4, speed: 2.5, hdrBoost: 2.6 });
        const pulses = new THREE.InstancedMesh(epGeo, epMat, 5);
        group.add(pulses);
        let elapsed = 0;
        updateFn = (delta, sp) => {
          elapsed += delta;
          epMat.uniforms.uTime.value = elapsed;
          const glow = sp?.energyglow ?? 1.5;
          for (let p = 0; p < 5; p++) {
            const x = 2 + ((p / 5) * 8 + elapsed * 3) % 10;
            _mat4.makeRotationY(Math.PI / 2);
            _mat4.setPosition(x, 6, 0);
            pulses.setMatrixAt(p, _mat4);
          }
          pulses.instanceMatrix.needsUpdate = true;
        };
      }

      return { group, update: updateFn };
    }

    const _mat4 = new THREE.Matrix4(); // shared scratch matrix for build phase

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