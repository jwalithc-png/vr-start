/**
 * Snakes: Biomechanics & Sensory Biology — 9 Cinematic Interactive Stages
 *
 * Stage 1:  Rainforest Camouflage & Breathing (Coiled Viper on a Mossy Branch)
 * Stage 2:  Serpentine Locomotion (Full-Body Sinusoidal Traveling Wave)
 * Stage 3:  Flexible Skeleton & 300+ Ribs (Vertebral Cutaway + Contraction Waves)
 * Stage 4:  Forked Tongue & Jacobson's Organ (Chemical Smell-Tasting)
 * Stage 5:  Infrared Heat-Sensing Pits (Pit Viper Thermal Imaging)
 * Stage 6:  Venom Glands & Hinged Fangs (Striking Strike Mechanics)
 * Stage 7:  Cranial Kinesis (Elastic Jaw Unhinging & Prey Walking)
 * Stage 8:  Constriction & Digestive Metabolism (Coiling Muscle Rings)
 * Stage 9:  Ecdysis (Skin Shedding & Iridescent Renewal)
 *
 * Stage X positions run along the world X-axis from -120 to +240 (spacing 45),
 * matching the living rainforest biosphere tunnel span (-140 to +260).
 */

export const SNAKE_STAGES = [
  {
    id: 1,
    key: 'camouflage_breathing',
    name: 'Rainforest Camouflage & Breathing',
    subtitle: 'Stage 1: Cryptic Coloration, Brille & Costal Breathing',
    shortName: '1. Camouflage',
    icon: '🦎',
    timeline: 'Ambush Posture — Slow Costal Breathing (~6 breaths/min)',
    cameraPos: { x: -120, y: 5, z: 20 },
    lookAt: { x: -120, y: 0, z: 0 },
    vrOffsetDist: 15,
    colorTheme: '#22c55e',
    equation: 'Fresnel Rim Iridescence + Hex-Scale Camouflage | Breathing: Rib Protraction ~6/min',
    description:
      'A coiled viper rests on a mossy rainforest branch. Its hexagonal scales blend with dappled foliage, while a transparent brille (eye spectacle) protects its eyes during shedding. Snakes have no diaphragm — they breathe by protruding ribs along the ribcage, producing a rhythmic visible expansion.',
    narration:
      'Meet the rainforest viper! Its hexagonal scales hide it in the leaves. A clear eye-brille guards its eyes. Watch the ribs move — snakes breathe by pushing their ribs, since they have no diaphragm.',
    keyPoints: [
      'Hexagonal Scales: Interlocking keratin plates break up the outline for camouflage',
      'Brille (Eye Spectacle): Transparent fused scale protecting the eye during ecdysis',
      'Costal Breathing: Rib protrtraction & retraction drives air into the lungs',
      'No Diaphragm: Snakes ventilate by moving ribs, not a muscular diaphragm sheet'
    ],
    telemetry: {
      breathRate: '6 /min',
      scaleType: 'Hexagonal Keeled',
      brilleState: 'Translucent',
      camoIndex: '94% foliage match'
    }
  },
  {
    id: 2,
    key: 'serpentine_locomotion',
    name: 'Serpentine Locomotion',
    subtitle: 'Stage 2: Sinusoidal Waves & Lateral Undulation',
    shortName: '2. Slither',
    icon: '🌊',
    timeline: 'Traveling Sine Wave — Body Undulation ~1-2 Hz',
    cameraPos: { x: -75, y: 5, z: 20 },
    lookAt: { x: -75, y: 0, z: 0 },
    vrOffsetDist: 16,
    colorTheme: '#0ea5e9',
    equation: 'y(x,t) = A · sin(kx − ωt) | Lateral Undulation thrust from terrain anchor points',
    description:
      'A snake slithers by sending a traveling sine wave down its body. Muscles on one side contract, then the other, bending the spine into a series of S-curves. Each curve pushes against terrain pegs and surface friction, converting lateral motion into forward glide.',
    narration:
      'See how the snake slithers? A wave travels down its body. It pushes against the ground and rocks, and the S-curves glide it forward — just like a swimmer pushing through water.',
    keyPoints: [
      'Lateral Undulation: Traveling sine waves bend the spine into S-curves',
      'Muscle Segmentation: Left-right alternation of myotome contractions',
      'Terrain Anchoring: Body curves push off rocks & surface friction for thrust',
      'Wave Speed Control: Tail beat frequency sets crawling velocity'
    ],
    telemetry: {
      waveSpeed: '1.0 Hz',
      bodyCurves: '3-4 S-bends',
      thrustEfficiency: 'High',
      musclePairs: '200+ myotomes'
    }
  },
  {
    id: 3,
    key: 'flexible_skeleton',
    name: 'Flexible Skeleton & 300+ Ribs',
    subtitle: 'Stage 3: Articulated Vertebrae, Floating Ribs & Myology',
    shortName: '3. Skeleton',
    icon: '🦴',
    timeline: 'Cross-Section Cutaway — Contraction Wave ~2 Hz',
    cameraPos: { x: -30, y: 5, z: 20 },
    lookAt: { x: -30, y: 0, z: 0 },
    vrOffsetDist: 16,
    colorTheme: '#e2e8f0',
    equation: '240-400 Vertebrae | 300+ Ribs (Most Floating) | Ball-and-Socket Joint Mobility',
    description:
      'A cutaway view reveals a snake\'s extraordinary skeleton: 240 to 400 vertebrae, each with widely spaced ball-and-socket joints, and 300 or more ribs — most of them "floating" and not attached to the spine\'s front. Glowing muscular contraction waves ripple down the spine as the myology fires.',
    narration:
      'Inside the snake is a super-flexible skeleton! Over 300 ribs and hundreds of loose vertebrae. Watch the glowing muscle waves ripple down the spine as it gets ready to move.',
    keyPoints: [
      '300+ Ribs: Most ribs are floating, attached only to the vertebrae',
      'Ball-and-Socket Vertebrae: Extremely wide joint mobility allows tight turns',
      'Contraction Waves: Sequential myotome firing ripples down the body',
      'No Sternum: Open ventral body lets ribs spread when swallowing prey'
    ],
    telemetry: {
      vertebraeCount: '300+',
      ribCount: '300+',
      floatingRibs: 'Yes (most)',
      jointMobility: 'Ball-and-Socket'
    }
  },
  {
    id: 4,
    key: 'forked_tongue',
    name: 'Forked Tongue & Jacobson\'s Organ',
    subtitle: 'Stage 4: Chemical Smell-Tasting & Vomeronasal Sensing',
    shortName: '4. Tongue',
    icon: '👅',
    timeline: 'Tongue Flick Cycle — Jacobson\'s Organ Analysis',
    cameraPos: { x: 15, y: 5, z: 20 },
    lookAt: { x: 15, y: 0, z: 0 },
    vrOffsetDist: 13,
    colorTheme: '#f472b6',
    equation: 'Tongue Flick ➔ Scent Particles ➔ Jacobson\'s (Vomeronasal) Organ ➔ Brain',
    description:
      'A snake\'s forked tongue flicks out to gather airborne scent particles, then retracts into the mouth to touch the glowing vomeronasal organ (Jacobson\'s organ) on the roof of the mouth. The two tips sample left and right simultaneously, letting the snake "smell" in stereo and track prey or mates.',
    narration:
      'The snake flicks its forked tongue like tiny fingertips. It grabs scent particles, then touches the glowing Jacobson\'s organ inside its mouth — so it can smell in stereo and find prey!',
    keyPoints: [
      'Forked Tongue: Two tips sample left & right scent simultaneously (stereo smell)',
      'Jacobson\'s Organ: Vomeronasal organ detects chemicals on the tongue tips',
      'Flick Cycle: Tongue extends, collects particles, retracts to the organ',
      'No Taste Needed: Chemical analysis happens in the vomeronasal organ'
    ],
    telemetry: {
      flickRate: '1.0 /s',
      tongueTips: '2 (Forked)',
      organState: 'Glowing (Active)',
      scentRange: 'Stereo detection'
    }
  },
  {
    id: 5,
    key: 'infrared_pits',
    name: 'Infrared Heat-Sensing Pits',
    subtitle: 'Stage 5: Loreal Pits & Thermal Radiation Imaging',
    shortName: '5. Heat Pits',
    icon: '🔥',
    timeline: 'Thermal Imaging — Warm-Blooded Target Detection',
    cameraPos: { x: 60, y: 5, z: 20 },
    lookAt: { x: 60, y: 0, z: 0 },
    vrOffsetDist: 14,
    colorTheme: '#ef4444',
    equation: 'Loreal Pit ➔ IR Radiation (3-5 µm) ➔ Thermal Nerve Mapping ➔ Target Lock',
    description:
      'Pit vipers have heat-sensing loreal pits between each eye and nostril. The pit membrane absorbs infrared radiation from warm-blooded prey, and a dense array of thermal nerve endings maps the heat source, letting the snake strike accurately in total darkness using false-color thermal vision.',
    narration:
      'Pit vipers can see heat! The glowing pits between their eyes and nose sense infrared warmth from prey. In this thermal view, a warm mouse glows bright while the cool forest stays blue.',
    keyPoints: [
      'Loreal Pits: IR-sensitive organs between eye and nostril',
      'Thermal Nerves: Dense trigeminal nerve endings detect 3-5 µm radiation',
      'Darkness Strike: Snakes hunt warm prey in complete darkness',
      'False-Color Vision: Heat maps as blue (cool) to yellow (hot) images'
    ],
    telemetry: {
      pitTempSensitivity: '0.003 °C',
      irRange: '3-5 µm',
      targetDelta: '+18 °C',
      detectionRange: '60 cm'
    }
  },
  {
    id: 6,
    key: 'venom_fangs',
    name: 'Venom Glands & Hinged Fangs',
    subtitle: 'Stage 6: Maxillary Swing, Gland Compression & Venom Fire',
    shortName: '6. Fangs',
    icon: '🐍',
    timeline: 'Strike Mechanics — Fang Swing & Venom Injection',
    cameraPos: { x: 105, y: 5, z: 20 },
    lookAt: { x: 105, y: 0, z: 0 },
    vrOffsetDist: 13,
    colorTheme: '#facc15',
    equation: 'Maxilla Rotate 90° ➔ Fang Swing ➔ Gland Compress ➔ Venom Through Canal',
    description:
      'The snake\'s skull is built for striking. The maxilla bone rotates, swinging long hollow fangs from a folded resting angle down into a 90-degree strike position. Venom glands behind the jaw compress, forcing venom through the fang canal and out the needle-sharp tip.',
    narration:
      'Watch the fangs! The jaw bone swings the hollow fangs down like switchblades. The venom gland squeezes, and glowing venom shoots through the fang canal into its prey.',
    keyPoints: [
      'Hinged Fangs: Maxilla rotation swings fangs into strike position',
      'Hollow Fangs: Needle-like fangs with an internal venom canal',
      'Venom Glands: Compress to force venom through the fang tube',
      'Strike Speed: Folds snap down in milliseconds for rapid injection'
    ],
    telemetry: {
      fangAngle: '90° Strike',
      fangLength: 'Hollow Canal',
      glandPressure: 'Compressed',
      strikeTime: '~50 ms'
    }
  },
  {
    id: 7,
    key: 'cranial_kinesis',
    name: 'Cranial Kinesis',
    subtitle: 'Stage 7: Elastic Jaw Unhinging & Prey Walking',
    shortName: '7. Jaw Kinesis',
    icon: '🌀',
    timeline: 'Independent Mandible Walk — Elastic Ligament Stretch',
    cameraPos: { x: 150, y: 5, z: 20 },
    lookAt: { x: 150, y: 0, z: 0 },
    vrOffsetDist: 15,
    colorTheme: '#a855f7',
    equation: 'Quadrate Bone Pivot + Elastic Ligament ➔ Left/Right Mandible Independent Walk',
    description:
      'A snake\'s jaw is loosely hinged. Stretchable elastic ligaments connect the left and right lower mandibles, and the quadrate bones pivot widely, letting each mandible move independently. This "cranial kinesis" lets the snake unhinge its jaw and walk its two jaw halves over huge prey like a zipper.',
    narration:
      'A snake\'s jaw is stretchy! Elastic bands and loose hinge bones let the two jaw halves move apart and walk over big prey, one side at a time — like a zipper swallowing a whole ball.',
    keyPoints: [
      'Cranial Kinesis: Skull bones move independently of each other',
      'Elastic Ligaments: Stretchy bands join the two lower mandibles',
      'Quadrate Pivot: Loose jaw hinge lets the mouth gape enormously',
      'Prey Walking: Mandibles alternate gripping to walk prey down the throat'
    ],
    telemetry: {
      gapeAngle: '150°+ Gape',
      ligamentState: 'Elastic Stretch',
      mandibleMode: 'Independent',
      preyCapacity: 'Whole-prey swallow'
    }
  },
  {
    id: 8,
    key: 'constriction_digestion',
    name: 'Constriction & Digestive Metabolism',
    subtitle: 'Stage 8: Coiling Muscle Rings & Metabolic Energy Waves',
    shortName: '8. Constrict',
    icon: '🔗',
    timeline: 'Rhythmic Constriction + Metabolic Digestion Pulse',
    cameraPos: { x: 195, y: 5, z: 20 },
    lookAt: { x: 195, y: 0, z: 0 },
    vrOffsetDist: 16,
    colorTheme: '#f97316',
    equation: 'Coil Tightening (Systole) ➔ Prey Restriction ➔ Glowing Digestive Metabolism',
    description:
      'A constrictor snake coils its muscular body rings rhythmically around prey, tightening with each pulse to restrict blood flow and immobilize the target. Inside, a glowing digestive tract pulses with metabolic energy waves as enzymes break down the meal over days.',
    narration:
      'The constrictor wraps its body around prey and squeezes — each pulse makes the coils tighter! Inside, a glowing belly pulses with energy waves as it slowly digests the meal.',
    keyPoints: [
      'Constriction Rings: Body coils tighten rhythmically around prey',
      'Circulatory Collapse: Pressure stops prey blood flow, immobilizing it',
      'Digestive Tract: Glowing internal tube pulses with metabolic waves',
      'Slow Metabolism: Enzymes dissolve the meal over several days'
    ],
    telemetry: {
      coilTension: 'Rhythmic Pulse',
      constrictionForce: 'Tightening',
      metabolicRate: 'Glowing Wave',
      digestionTime: 'Days'
    }
  },
  {
    id: 9,
    key: 'ecdysis',
    name: 'Ecdysis (Skin Shedding)',
    subtitle: 'Stage 9: Translucent Peel & Iridescent Scale Renewal',
    shortName: '9. Shed',
    icon: '✨',
    timeline: 'Shedding Cycle — Snout-to-Tail Peel & Renewal',
    cameraPos: { x: 240, y: 5, z: 20 },
    lookAt: { x: 240, y: 0, z: 0 },
    vrOffsetDist: 16,
    colorTheme: '#34d399',
    equation: 'Milky Old Skin Peel (Snout ➔ Tail) ➔ Fresh Iridescent Scales Revealed',
    description:
      'Snakes shed their skin (ecdysis) in one complete piece. A translucent milky outer layer loosens, then peels smoothly backward from snout to tail, revealing fresh, vibrant iridescent scales underneath. This renewal happens as the snake grows and replaces worn, dull skin.',
    narration:
      'Time to shed! A milky old skin peels backward from the nose to the tail, revealing shiny new iridescent scales. Snakes shed in one big piece as they grow.',
    keyPoints: [
      'Ecdysis: Complete single-piece skin shedding',
      'Snout-to-Tail Peel: Old skin reverses off, starting at the nose',
      'Milky Old Layer: Translucent dull skin separates from new scales',
      'Iridescent Renewal: Fresh scales glisten with vivid new color'
    ],
    telemetry: {
      peelDirection: 'Snout ➔ Tail',
      oldSkinState: 'Translucent Milky',
      newScales: 'Iridescent',
      shedCycle: 'Growth-Driven'
    }
  }
];

export const SNAKE_SIMULATION_PARAMETERS = {
  slitherSpeed: 1.0,   // Locomotion Wave Speed (0.2 - 3.0)
  strikeRate: 1.0,     // Fang & Tongue Activity (0.2 - 3.0)
  thermalGlow: 1.0,    // Infrared & Scent Intensity (0.0 - 2.0)
  simSpeed: 1.0        // Master Time Multiplier (0.5 - 5.0)
};