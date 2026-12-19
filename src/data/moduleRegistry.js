export const MODULE_REGISTRY = {
  solar: {
    id: 'solar',
    name: 'Solar System',
    icon: '☀️',
    brandTitle: 'SOLAR SYSTEM 3D: INTERACTIVE SPACE EXPLORATION',
    brandTagline: 'Sun ➔ Mercury ➔ Venus ➔ Earth ➔ Mars ➔ Jupiter ➔ Saturn ➔ Uranus ➔ Neptune ➔ Pluto',
    colorTheme: '#facc15',
    gradientStart: '#facc15',
    gradientEnd: '#f97316',
    sceneBackground: 0x020617,
    sceneFogColor: 0x020617,
    sceneFogDensity: 0.002,
    tourStepDuration: 10.0
  },
  photosynthesis: {
    id: 'photosynthesis',
    name: 'Photosynthesis',
    icon: '🌿',
    brandTitle: 'PHOTOSYNTHESIS 3D: FROM SUNLIGHT TO GLUCOSE',
    brandTagline: 'Solar Photons ➔ Chloroplast ➔ Light Reactions ➔ ATP Synthase ➔ Calvin Cycle ➔ Glucose',
    colorTheme: '#22c55e',
    gradientStart: '#22c55e',
    gradientEnd: '#38bdf8',
    sceneBackground: 0x0a1f0a,
    sceneFogColor: 0x0a1f0a,
    sceneFogDensity: 0.007,
    tourStepDuration: 12.0
  },
  reproduction: {
    id: 'reproduction',
    name: 'Reproduction',
    icon: '👶',
    brandTitle: 'THE MIRACLE OF LIFE 3D: CONCEPTION TO CHILD FORMATION',
    brandTagline: 'Sperm Chemotaxis ➔ Fertilization Spark ➔ Blastocyst ➔ Embryogenesis ➔ Full-Term Infant',
    colorTheme: '#f43f5e',
    gradientStart: '#f43f5e',
    gradientEnd: '#38bdf8',
    sceneBackground: 0x160309,
    sceneFogColor: 0x160309,
    sceneFogDensity: 0.007,
    tourStepDuration: 12.0
  },
  heart: {
    id: 'heart',
    name: 'Human Heart',
    icon: '🫀',
    brandTitle: 'THE HUMAN HEART 3D: CARDIAC ANATOMY & HEMODYNAMICS',
    brandTagline: 'Vena Cava ➔ Right Atrium ➔ Tricuspid Valve ➔ Pulmonary Trunk ➔ Lungs ➔ Left Heart ➔ Aorta ➔ Systemic Circulation',
    colorTheme: '#ef4444',
    gradientStart: '#ef4444',
    gradientEnd: '#3b82f6',
    sceneBackground: 0x120308,
    sceneFogColor: 0x120308,
    sceneFogDensity: 0.006,
    tourStepDuration: 13.0
  },
  snake: {
    id: 'snake',
    name: 'Snakes',
    icon: '🐍',
    brandTitle: 'SNAKES 3D: BIOMECHANICS & SENSORY BIOLOGY',
    brandTagline: 'Camouflage & Breathing ➔ Serpentine Locomotion ➔ Flexible Skeleton ➔ Forked Tongue ➔ Infrared Pits ➔ Venom Fangs ➔ Cranial Kinesis ➔ Constriction ➔ Ecdysis',
    colorTheme: '#22c55e',
    gradientStart: '#22c55e',
    gradientEnd: '#0ea5e9',
    sceneBackground: 0x04140a,
    sceneFogColor: 0x04140a,
    sceneFogDensity: 0.007,
    tourStepDuration: 12.0
  }
};

export const MODULE_ORDER = ['solar', 'photosynthesis', 'reproduction', 'heart', 'snake'];

/**
 * Dynamically register an AI-generated track so it appears alongside the 4
 * prebuilt tracks in the HUD module selector, VR remote bar, and App routing.
 * Called by AITrackManager when a generated module finishes mounting.
 */
export function registerAIModule(aiConfig) {
  const id = aiConfig.id;
  const stageTitles = Array.isArray(aiConfig.stages) ? aiConfig.stages : [];
  MODULE_REGISTRY[id] = {
    id,
    name: aiConfig.name || id,
    icon: aiConfig.icon || '✨',
    brandTitle: `${String(aiConfig.name || id).toUpperCase()} 3D: AI-GENERATED INTERACTIVE EXPERIENCE`,
    brandTagline: aiConfig.tagline
      || (stageTitles.length
        ? stageTitles.map((s, i) => `${i + 1}. ${s.title || s.name || s}`).join(' ➔ ')
        : 'AI Generated Science Track'),
    colorTheme: aiConfig.accent || '#a78bfa',
    gradientStart: aiConfig.accent || '#a78bfa',
    gradientEnd: '#22d3ee',
    sceneBackground: 0x050510,
    sceneFogColor: 0x050510,
    sceneFogDensity: 0.006,
    tourStepDuration: 10.0,
    isAITrack: true,
    modulePath: aiConfig.modulePath || null,
    moduleLoader: aiConfig.moduleLoader || null,
    stages: stageTitles,
    sliders: Array.isArray(aiConfig.sliders) ? aiConfig.sliders : []
  };
  if (!MODULE_ORDER.includes(id)) MODULE_ORDER.push(id);
  return MODULE_REGISTRY[id];
}

/** Remove a dynamic AI track registration (keeps prebuilt entries untouched). */
export function unregisterAIModule(id) {
  delete MODULE_REGISTRY[id];
  const idx = MODULE_ORDER.indexOf(id);
  if (idx !== -1) MODULE_ORDER.splice(idx, 1);
}
