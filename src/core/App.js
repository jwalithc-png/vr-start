import * as THREE from 'three';
import { SceneManager } from './SceneManager.js';
import { Lighting } from './Lighting.js';
import { AudioManager } from './AudioManager.js';

// Reproduction Models & Living Environment
import { SpermJourneyModel } from '../models/SpermJourneyModel.js';
import { OocyteModel } from '../models/OocyteModel.js';
import { AcrosomeFusionModel } from '../models/AcrosomeFusionModel.js';
import { FertilizationSyngamyModel } from '../models/FertilizationSyngamyModel.js';
import { BlastocystModel } from '../models/BlastocystModel.js';
import { ImplantationGastrulationModel } from '../models/ImplantationGastrulationModel.js';
import { EmbryoOrganogenesisModel } from '../models/EmbryoOrganogenesisModel.js';
import { FetalDevelopmentModel } from '../models/FetalDevelopmentModel.js';
import { FullTermChildModel } from '../models/FullTermChildModel.js';
import { LivingHumanBodyEnvironment } from '../models/LivingHumanBodyEnvironment.js';

// Photosynthesis Models & Living Environment
import { SunSpaceEarthModel } from '../models/SunSpaceEarthModel.js';
import { TreeCanopyModel } from '../models/TreeCanopyModel.js';
import { PlantGrowthModel } from '../models/PlantGrowthModel.js';
import { LeafModel } from '../models/LeafModel.js';
import { CellChloroplastModel } from '../models/CellChloroplastModel.js';
import { PhotosystemIIModel } from '../models/PhotosystemIIModel.js';
import { ThylakoidETCModel } from '../models/ThylakoidETCModel.js';
import { ATPSynthaseModel } from '../models/ATPSynthaseModel.js';
import { CalvinCycleModel } from '../models/CalvinCycleModel.js';
import { LivingPhotosynthesisEnvironment } from '../models/LivingPhotosynthesisEnvironment.js';

// Solar System Models & Living Deep Space Environment
import { SolarSystemModel } from '../models/SolarSystemModel.js';
import { LivingCosmicEnvironment } from '../models/LivingCosmicEnvironment.js';

// Human Heart Models & Living Cardiovascular Environment
import { VenaCavaModel } from '../models/heart/VenaCavaModel.js';
import { RightAtriumTricuspidModel } from '../models/heart/RightAtriumTricuspidModel.js';
import { RightVentricleModel } from '../models/heart/RightVentricleModel.js';
import { PulmonaryArteryModel } from '../models/heart/PulmonaryArteryModel.js';
import { AlveolarCapillaryGasExchangeModel } from '../models/heart/AlveolarCapillaryGasExchangeModel.js';
import { PulmonaryVeinsLeftAtriumModel } from '../models/heart/PulmonaryVeinsLeftAtriumModel.js';
import { MitralValveModel } from '../models/heart/MitralValveModel.js';
import { LeftVentricleMyocardiumModel } from '../models/heart/LeftVentricleMyocardiumModel.js';
import { AorticArchModel } from '../models/heart/AorticArchModel.js';
import { CompleteBeatingHeartModel } from '../models/heart/CompleteBeatingHeartModel.js';
import { LivingHeartCardiovascularEnvironment } from '../models/LivingHeartCardiovascularEnvironment.js';

// Snakes Models & Living Rainforest Biosphere Environment
import { CamouflageBreathingModel } from '../models/snake/CamouflageBreathingModel.js';
import { SerpentineLocomotionModel } from '../models/snake/SerpentineLocomotionModel.js';
import { FlexibleSkeletonModel } from '../models/snake/FlexibleSkeletonModel.js';
import { ForkedTongueModel } from '../models/snake/ForkedTongueModel.js';
import { InfraredPitsModel } from '../models/snake/InfraredPitsModel.js';
import { VenomFangsModel } from '../models/snake/VenomFangsModel.js';
import { CranialKinesisModel } from '../models/snake/CranialKinesisModel.js';
import { ConstrictionModel } from '../models/snake/ConstrictionModel.js';
import { EcdysisModel } from '../models/snake/EcdysisModel.js';
import { LivingSnakeBiosphereEnvironment } from '../models/LivingSnakeBiosphereEnvironment.js';

// VR, UI & Interaction
import { WebXRManager } from '../vr/WebXRManager.js';
import { VRInfoCard } from '../ui/VRInfoCard.js';
import { VRRemoteBar } from '../vr/VRRemoteBar.js';
import { BillboardLabels } from '../ui/BillboardLabels.js';
import { NavigationController } from '../interaction/NavigationController.js';
import { TourController } from '../interaction/TourController.js';
import { HUD } from '../ui/HUD.js';
import { WelcomeScreen } from '../ui/WelcomeScreen.js';
import { ScientificPanel } from '../ui/ScientificPanel.js';
import { RemoteRelayClient } from '../remote/RemoteRelayClient.js';
import { Gizmo3D } from '../interaction/Gizmo3D.js';

// Data
import { CONCEPTION_STAGES, CONCEPTION_SIMULATION_PARAMETERS } from '../data/conceptionStages.js';
import { PHOTOSYNTHESIS_STAGES, SIMULATION_PARAMETERS } from '../data/photosynthesisStages.js';
import { SOLAR_STAGES, SOLAR_SIMULATION_PARAMETERS } from '../data/solarSystemStages.js';
import { HEART_STAGES, HEART_SIMULATION_PARAMETERS } from '../data/heartStages.js';
import { SNAKE_STAGES, SNAKE_SIMULATION_PARAMETERS } from '../data/snakeStages.js';
import { MODULE_REGISTRY, MODULE_ORDER, registerAIModule } from '../data/moduleRegistry.js';
import { AITrackManager } from './AITrackManager.js';
import { createStageArrivalPulse } from '../vfx/SimulationVFX.js';

const BUILT_AI_MODULES = import.meta.glob('../modules/ai-generated/*.js');

/**
 * Master Application Coordinator for "Science Explorer 3D"
 * Coordinates Solar System, Photosynthesis, and Reproduction modules
 * with real-time living 3D environments, particle streams, GLSL shaders,
 * dynamic target tracking, 3D floating labels, and remote controls.
 */
export class App {
  constructor(canvas) {
    this.canvas = canvas;
    this.clock = new THREE.Clock();
    this.activeModule = 'solar';
    this.simParams = { ...SOLAR_SIMULATION_PARAMETERS };
    this.modelSpinEnabled = false;
    this.aiTrackRenderLoopPaused = false;

    // 1. Core Scene & Lighting
    this.sceneManager = new SceneManager(this.canvas);
    this.lighting = new Lighting(this.sceneManager.scene);
    this.audioManager = new AudioManager();

    // 2. Active 3D Environments, Stage Models & Arrival VFX
    this.stageModels = [];
    this.arrivalPulses = [];
    this.aiSavedTrackCatalog = [];
    this.humanBodyEnvironment = null;
    this.cosmicEnvironment = null;
    this.photosynthesisEnvironment = null;
    this.solarSystemModel = null;
    this.heartEnvironment = null;
    this.snakeEnvironment = null;

    // 3. 3D Floating Billboard Names & Labels
    this.billboardLabels = new BillboardLabels(this.sceneManager.scene);

    // 4. WebXR Manager
    this.webXRManager = new WebXRManager(
      this.sceneManager.renderer,
      this.sceneManager.scene,
      this.sceneManager.cameraRig,
      (isVR) => this.onVRSessionChange(isVR),
      () => {
        const targetPos = this.navigationController ? this.navigationController.getTargetWorldPosition() : null;
        const isDual = this.sceneManager.toggleDualScreenVR(targetPos);
        if (this.hud?.setDualVRState) {
          this.hud.setDualVRState(isDual);
        } else {
          const btn = document.querySelector('#dualVRText');
          if (btn) btn.textContent = isDual ? 'EXIT VR' : 'DUAL SCREEN VR';
        }
      },
      (input) => this.handleWebXRControllerInput(input)
    );

    // 5. Navigation Controller
    this.navigationController = new NavigationController(
      this.sceneManager.camera,
      this.sceneManager.cameraRig,
      this.canvas,
      () => this.webXRManager.getIsVR(),
      (stageIdx) => this.stageModels[stageIdx]
    );
    this.navigationController.onTransitionCompleteCallback = (stageIndex) => {
      if (this.sceneManager.isDualScreenVR) {
        this.sceneManager.recenterVR(this.navigationController.getTargetWorldPosition());
      }
    };

    // 6. Guided Cinematic Tour Controller
    this.tourController = new TourController(
      this.navigationController,
      this.audioManager,
      (stageIdx) => this.onStageChanged(stageIdx),
      () => this.stageModels,
      (isPlaying) => {
        if (this.hud && this.hud.setTourState) this.hud.setTourState(isPlaying);
        if (!isPlaying && this.modelSpinEnabled) {
          this.navigationController.spinningModelIndex = this.navigationController.currentStageIndex;
        }
        this.vrRemoteBar?.updateButtons?.();
        if (this.remoteRelay) {
          this.remoteRelay.sendMessage({ type: 'tourState', isPlaying: Boolean(isPlaying) });
        }
      }
    );

    // 7. Spatial VR 3D Info Panel
    this.vrInfoCard = new VRInfoCard(this.sceneManager.scene);

    // 7b. AI Track Lifecycle Manager (uses NavigationController spline flight adapter)
    const aiCameraAdapter = {
      flyTo: (stageGroup, focusOffset = [0, 0, 0], duration = 2.6, onComplete = null) => {
        if (!stageGroup) {
          if (onComplete) onComplete();
          return;
        }
        stageGroup.updateMatrixWorld(true);
        const center = new THREE.Vector3();
        stageGroup.getWorldPosition(center);
        const box = new THREE.Box3().setFromObject(stageGroup);
        const sphere = new THREE.Sphere();
        let r = 6;
        if (!box.isEmpty()) {
          box.getBoundingSphere(sphere);
          r = Math.max(3, sphere.radius);
        }
        const dist = THREE.MathUtils.clamp(r * 2.25, 9, 44);
        const lookAt = center.clone().add(new THREE.Vector3(focusOffset[0] || 0, focusOffset[1] || 0, focusOffset[2] || 0));
        const camPos = lookAt.clone().add(new THREE.Vector3(0, dist * 0.24, dist));
        const stageIdx = this.aiTrackManager ? this.aiTrackManager.stages.findIndex((s) => s.group === stageGroup) : -1;
        this.navigationController.flyToCustom(camPos, lookAt, duration, onComplete, stageIdx);
      },
      snapTo: (stageGroup, focusOffset = [0, 0, 0]) => {
        if (!stageGroup) return;
        stageGroup.updateMatrixWorld(true);
        const center = new THREE.Vector3();
        stageGroup.getWorldPosition(center);
        const box = new THREE.Box3().setFromObject(stageGroup);
        const sphere = new THREE.Sphere();
        let r = 6;
        if (!box.isEmpty()) {
          box.getBoundingSphere(sphere);
          r = Math.max(3, sphere.radius);
        }
        const dist = THREE.MathUtils.clamp(r * 2.25, 9, 44);
        const lookAt = center.clone().add(new THREE.Vector3(focusOffset[0] || 0, focusOffset[1] || 0, focusOffset[2] || 0));
        const camPos = lookAt.clone().add(new THREE.Vector3(0, dist * 0.24, dist));
        const stageIdx = this.aiTrackManager ? this.aiTrackManager.stages.findIndex((s) => s.group === stageGroup) : -1;
        this.navigationController.snapToCustom(camPos, lookAt, stageIdx);
      },
      setAutoOrbit: (enabled) => {
        this.navigationController.autoRotate360 = Boolean(enabled);
      },
      getTargetPosition: () => this.navigationController.getTargetWorldPosition()
    };

    this.aiTrackManager = new AITrackManager({
      scene: this.sceneManager.scene,
      audioManager: this.audioManager,
      camera: aiCameraAdapter,
      onStageArrived: (idx) => this.onStageChanged(idx),
      onModeChange: (mode) => {
        if (this.hud && this.hud.setAIPresentationMode) {
          this.hud.setAIPresentationMode(mode === 'presentation');
        }
      },
      onNarrationUpdate: (payload) => {
        if (this.hud && this.hud.updateNarrationBanner) {
          this.hud.updateNarrationBanner(payload);
        }
      }
    });

    // 8. 2D HUD & Scientific Panel
    this.initUI();
    this.refreshAITrackStudioData();

    // 8b. 3D Blender-Style Colorful XYZ Rotation Gizmo
    this.gizmo3D = new Gizmo3D(
      this.sceneManager.scene,
      this.sceneManager.camera,
      this.canvas,
      (isActive) => this.onGizmoStateChange(isActive)
    );
    this.navigationController.isGizmoActiveCallback = () => (
      this.gizmo3D &&
      this.gizmo3D.gizmoRoot &&
      this.gizmo3D.gizmoRoot.visible &&
      (this.gizmo3D.activeHoverAxis !== null || this.gizmo3D.isDragging)
    );
    this.tourController.isGizmoActiveCallback = () => Boolean(
      this.gizmo3D && this.gizmo3D.gizmoRoot && this.gizmo3D.gizmoRoot.visible
    );

    // 9. In-VR Spatial Remote Window Manager with Free-Space Pointer & Object Hold Detection
    this.vrRemoteBar = new VRRemoteBar({
      scene: this.sceneManager.scene,
      camera: this.sceneManager.camera,
      cameraRig: this.sceneManager.cameraRig,
      gizmo3D: this.gizmo3D,
      audioManager: this.audioManager,
      getStageModelsCallback: () => this.stageModels,
      onSelectStage: (idx) => {
        if (this.tourController.isPlaying) {
          this.tourController.startTour(idx);
          this.hud.setTourState(true);
          return;
        }
        this.selectStage(idx);
      },
      onDoubleClickStage: (idx) => {
        if (this.tourController.isPlaying && idx === this.tourController.currentStep) {
          this.tourController.stopTour();
          this.hud.setTourState(false);
          this.selectStage(idx);
          return;
        }
        if (this.tourController.isPlaying) {
          this.tourController.startTour(idx);
          this.hud.setTourState(true);
          return;
        }
        this.selectStage(idx);
      },
      onToggleTour: () => {
        this.audioManager.init();
        this.audioManager.resume();
        this.prepareAITrackForTour();
        if (!this.tourController.isPlaying) {
          const started = this.tourController.startTour(this.navigationController.currentStageIndex);
          this.hud.setTourState(started);
        }
        return this.tourController.isPlaying;
      },
      onStartTour: (fromStage = 0) => {
        this.audioManager.init();
        this.audioManager.resume();
        this.prepareAITrackForTour();
        const isPlaying = this.tourController.startTour(fromStage);
        this.hud.setTourState(isPlaying);
      },
      onStopTour: () => {
        this.tourController.stopTour();
        this.hud.setTourState(false);
      },
      onToggleModelSpin: () => {
        this.toggleCurrentModelSpin();
      },
      onStartModelSpin: () => {
        this.setCurrentModelSpin(true);
      },
      onStopModelSpin: () => {
        this.setCurrentModelSpin(false);
      },
      onTogglePause: () => {
        this.hud.togglePause();
      },
      onRecenterVR: () => {
        this.recenterActiveVR();
      },
      onSwitchModule: (modId) => {
        return this.hud.switchModule(modId);
      },
      getStagesCallback: () => this.navigationController.stages,
      getCurrentStageIndex: () => this.navigationController.currentStageIndex,
      getIsTourPlaying: () => this.tourController.isPlaying,
      getIsModelSpinning: () => Boolean(this.modelSpinEnabled),
      getIsPaused: () => (this.simParams.simSpeed === 0),
      getActiveModule: () => this.activeModule,
      sendRemoteMessage: (msg) => {
        if (this.remoteRelay) {
          this.remoteRelay.sendMessage(msg);
        }
      },
      onMouseStateChanged: (enabled) => {
        if (this.hud && this.hud.setMouseState) {
          this.hud.setMouseState(enabled);
        }
      }
    });

    // 10. Remote Control WebSocket Relay
    this.initRemoteRelay();

    // 11. Global Keyboard Shortcuts
    this.initKeyboardShortcuts();

    // 12. Initialize with default module (Solar System)
    this.switchModule('solar');

    // 13. Show animated VR Teach welcome screen
    this.initWelcomeScreen();

    // Start the master render loop unless the AI Track modal is already open.
    this.startMasterRenderLoop();
  }

  initWelcomeScreen() {
    if (this.hud && this.hud.container) {
      this.hud.container.classList.add('hud-hidden');
    }

    this.welcomeScreen = new WelcomeScreen({
      stageCounts: {
        solar: SOLAR_STAGES.length,
        photosynthesis: PHOTOSYNTHESIS_STAGES.length,
        reproduction: CONCEPTION_STAGES.length,
        heart: HEART_STAGES.length,
        snake: SNAKE_STAGES.length
      },
      activeModule: this.activeModule,
      onEnter: () => this.enterFromWelcome(),
      onSelectModule: (moduleId) => this.enterFromWelcome(moduleId),
      onStartTour: () => this.enterFromWelcome(null, true),
      onLaunchAIStudio: (prompt, autoRun) => this.launchAIStudioFromWelcome(prompt, autoRun)
    });
  }

  async launchAIStudioFromWelcome(prompt = '', autoRun = false) {
    this.enterFromWelcome();
    this.hud.openAITrackModal(prompt);
    if (autoRun && String(prompt || '').trim()) this.generateAITrack(prompt);
  }

  showWelcome() {
    if (this.hud && this.hud.container) {
      this.hud.container.classList.add('hud-hidden');
    }
    if (this.welcomeScreen) {
      this.welcomeScreen.activeModule = this.activeModule;
      this.welcomeScreen.show();
    } else {
      this.initWelcomeScreen();
    }
  }

  enterFromWelcome(moduleId = null, startTour = false) {
    this.audioManager.init();
    this.audioManager.resume();

    if (moduleId && moduleId !== this.activeModule && this.hud) {
      this.hud.switchModule(moduleId);
    }

    if (this.hud && this.hud.container) {
      this.hud.container.classList.remove('hud-hidden');
    }

    if (startTour && this.tourController && this.hud) {
      this.tourController.startTour(0);
      this.hud.setTourState(true);
    }
  }

  initUI() {
    this.scientificPanel = new ScientificPanel(document.body);

    this.hud = new HUD({
      onStageSelect: (idx) => {
        if (this.tourController.isPlaying) {
          this.tourController.startTour(idx);
          this.hud.setTourState(true);
        } else {
          this.selectStage(idx);
        }
      },
      onToggleMouse: () => {
        if (this.vrRemoteBar) {
          return this.vrRemoteBar.toggleMouse();
        }
        return true;
      },
      onDetachGizmo: () => {
        if (this.gizmo3D) this.gizmo3D.detach();
      },
      onEnterVR: () => {
        this.audioManager.init();
        this.audioManager.resume();
        if (this.webXRManager.getIsVR()) {
          this.webXRManager.exitVR();
        } else {
          this.webXRManager.enterVR();
        }
      },
      onToggleDualVR: () => {
        this.audioManager.init();
        this.audioManager.resume();
        const targetPos = this.navigationController.getTargetWorldPosition();
        const isDual = this.sceneManager.toggleDualScreenVR(targetPos);
        this.hud?.setDualVRState?.(isDual);
        return isDual;
      },
      onToggleTour: () => {
        this.audioManager.init();
        this.audioManager.resume();
        this.prepareAITrackForTour();
        if (!this.tourController.isPlaying) {
          const isPlaying = this.tourController.startTour(this.navigationController.currentStageIndex);
          this.hud.setTourState(isPlaying);
        }
      },
      onResetCamera: () => {
        if (this.tourController.isPlaying) {
          this.tourController.startTour(0);
          this.hud.setTourState(true);
        } else {
          this.selectStage(0);
        }
      },
      onToggleScience: () => {
        this.scientificPanel.toggle();
      },
      onToggleAudio: () => {
        return this.audioManager.toggleMute();
      },
      onToggleLabels: (visible) => {
        this.billboardLabels.setVisible(visible);
      },
      onCameraSide: (side) => {
        this.navigationController.setCameraSideView(side);
      },
      onParamChange: (key, val) => {
        this.simParams[key] = val;
        if (key === 'autoRotate360') {
          this.navigationController.autoRotate360 = val;
        }
        if (this.remoteRelay) {
          this.remoteRelay.sendMessage({ type: 'params', params: this.simParams });
        }
      },
      onModuleSwitch: (moduleId) => {
        this.switchModule(moduleId);
      },
      onVFXQualityChange: (preset) => {
        this.sceneManager.setVFXQuality(preset);
      },
      onBloomToggle: (enabled) => {
        this.sceneManager.setBloomEnabled(enabled);
      },
      onAITrackSelect: (trackId) => {
        this.launchSavedAITrack(trackId);
      },
      onAITrackTakeControl: () => {
        if (this.aiTrackManager && this.aiTrackManager.isActive) {
          this.aiTrackManager.takeControl();
        }
      },
      onAIGenerate: (prompt) => {
        this.generateAITrack(prompt);
      }
    });

    const openAITrackModal = this.hud.openAITrackModal.bind(this.hud);
    const closeAITrackModal = this.hud.closeAITrackModal.bind(this.hud);
    this.hud.openAITrackModal = (...args) => {
      const result = openAITrackModal(...args);
      this.pauseAITrackRenderLoop();
      return result;
    };
    this.hud.closeAITrackModal = (...args) => {
      const result = closeAITrackModal(...args);
      this.resumeAITrackRenderLoop();
      return result;
    };

  }

  startMasterRenderLoop() {
    if (this.hud?.showAITrackModal) return;
    this.aiTrackRenderLoopPaused = false;
    this.sceneManager.setAnimationLoop((timestamp, frame) => this.renderLoop(timestamp, frame));
  }

  pauseAITrackRenderLoop() {
    if (this.aiTrackRenderLoopPaused) return;
    this.aiTrackRenderLoopPaused = true;
    this.sceneManager.setAnimationLoop(null);
  }

  resumeAITrackRenderLoop() {
    if (!this.aiTrackRenderLoopPaused || this.hud?.showAITrackModal) return;
    this.clock.getDelta();
    this.startMasterRenderLoop();
  }

  async refreshAITrackStudioData() {
    // 1. Check Local Qwen availability
    if (this.hud) {
      try {
        const res = await fetch('/api/ai-track/health');
        const data = await res.json();
        this.hud.setAIHealth(data);
      } catch (e) {
        this.hud.setAIHealth({
          ok: false,
          qwen: { ok: false, label: 'Qwen service unavailable' },
          obsidian: { ok: false, label: 'Obsidian status unavailable' }
        });
      }
    }

    // 2. Load saved AI tracks from dev middleware or static Vite glob fallback
    let tracks = [];
    try {
      const res = await fetch('/api/ai-track/list');
      if (res.ok) {
        const data = await res.json();
        if (data.ok && Array.isArray(data.tracks)) {
          tracks = data.tracks;
        }
      }
    } catch (e) {
      // Static build / preview fallback below
    }

    if (tracks.length === 0) {
      const paths = Object.keys(BUILT_AI_MODULES);
      for (const relPath of paths) {
        try {
          const mod = await BUILT_AI_MODULES[relPath]();
          const cfg = mod && mod.aiTrackConfig;
          if (cfg && cfg.isAITrack) {
            const id = cfg.id || relPath.split('/').pop().replace(/\.js$/, '');
            tracks.push({
              id,
              name: cfg.name || id,
              title: cfg.name || id,
              icon: cfg.icon || '✨',
              tagline: cfg.tagline || '',
              stageCount: Array.isArray(cfg.stages) ? cfg.stages.length : 7,
              modulePath: `/src/modules/ai-generated/${id}.js`,
              loader: BUILT_AI_MODULES[relPath]
            });
          }
        } catch (err) {
          console.warn('[AI Track Catalog] Skip unreadable static track:', relPath, err);
        }
      }
    }

    // Attach static glob loader if not dev-serving dynamically generated code, so preview/prod builds also mount cleanly
    tracks = tracks.map((t) => {
      const matchKey = Object.keys(BUILT_AI_MODULES).find((k) => k.endsWith(`/${t.id}.js`));
      return matchKey && !t.loader ? { ...t, loader: BUILT_AI_MODULES[matchKey] } : t;
    });

    tracks.forEach((track) => {
      const existing = MODULE_REGISTRY[track.id];
      registerAIModule({
        id: track.id,
        name: track.name || track.title || track.id,
        icon: track.icon || '✨',
        tagline: track.tagline || 'AI-generated native 3D track',
        stages: existing && Array.isArray(existing.stages) ? existing.stages : [],
        sliders: existing && Array.isArray(existing.sliders) ? existing.sliders : [],
        modulePath: track.modulePath,
        moduleLoader: import.meta.env.DEV ? null : track.loader
      });
    });

    this.aiSavedTrackCatalog = tracks;
    if (this.hud) {
      this.hud.setAISavedTracks(tracks);
    }
  }

  async launchSavedAITrack(trackId) {
    this.audioManager.init();
    this.audioManager.resume();
    let meta = this.aiSavedTrackCatalog.find((t) => t.id === trackId);
    if (!meta) {
      meta = { id: trackId, name: trackId, modulePath: `/src/modules/ai-generated/${trackId}.js` };
    }

    registerAIModule({
      id: meta.id,
      name: meta.name || meta.title || meta.id,
      icon: meta.icon || '✨',
      tagline: meta.tagline || 'AI-Generated 3D Scientific Simulation',
      stages: [],
      sliders: [],
      modulePath: meta.modulePath,
      moduleLoader: import.meta.env.DEV ? null : meta.loader
    });

    const res = await this.aiTrackManager.mount(meta.id);
    if (!res.ok) {
      if (this.hud) {
        this.hud.openAITrackModal();
        this.hud.setAIError(res.error || 'Could not mount AI Track.');
      }
      return;
    }

    if (this.hud) {
      this.hud.closeAITrackModal();
      this.hud.switchModule(meta.id);
    } else {
      this.switchModule(meta.id);
    }

    this.aiTrackManager.startPresentation();
  }

  async generateAITrack(prompt) {
    if (!this.hud) return;
    this.audioManager.init();
    this.audioManager.resume();
    this.hud.setAIError('');
    this.hud.setAIStep(0);
    this.hud.setAIStreamStats({ elapsedSeconds: 0, tokensPerSecond: 0 });
    this.hud.setAIGenerating(true, 'Connecting to local Qwen 4…');

    const startedAt = performance.now();
    let streamedTokens = 0;
    let progressTitle = 'Connecting to local Qwen 4…';
    let completed = null;
    let serverError = '';
    const updateTimer = () => {
      const elapsedSeconds = Math.max(0, (performance.now() - startedAt) / 1000);
      const tokensPerSecond = elapsedSeconds > 0 ? streamedTokens / elapsedSeconds : 0;
      this.hud.setAIStreamStats({ elapsedSeconds, tokensPerSecond });
    };
    const timerId = setInterval(updateTimer, 1000);

    try {
      const res = await fetch('/api/ai-track/generate-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });
      if (!res.ok) throw new Error(`Server returned HTTP ${res.status}: ${await res.text()}`);
      if (!res.body) throw new Error('The browser did not provide a readable SSE stream.');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let pending = '';
      const handleEvent = (rawEvent) => {
        const lines = rawEvent.split(/\r?\n/);
        const eventName = lines.find((line) => line.startsWith('event:'))?.slice(6).trim() || 'message';
        const dataText = lines.filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trimStart()).join('\n');
        if (!dataText) return;
        let data;
        try { data = JSON.parse(dataText); } catch { return; }

        if (eventName === 'progress') {
          progressTitle = data.title || progressTitle;
          this.hud.setAIStep(Number(data.step) || 0);
          this.hud.setAIGenerating(true, progressTitle);
        } else if (eventName === 'chunk') {
          streamedTokens += Math.max(1, Math.round(String(data.text || '').length / 4));
          updateTimer();
        } else if (eventName === 'complete') {
          completed = data;
        } else if (eventName === 'error') {
          serverError = data.error || 'AI Track generation failed.';
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        pending += decoder.decode(value || new Uint8Array(), { stream: !done });
        const events = pending.split(/\r?\n\r?\n/);
        pending = events.pop() || '';
        events.forEach(handleEvent);
        if (done) break;
      }
      if (pending.trim()) handleEvent(pending);
      updateTimer();
      if (serverError) throw new Error(serverError);
      if (!completed || !completed.ok || !completed.id) throw new Error('Qwen stream ended before the AI Track was saved.');

      this.hud.setAIStep(5);
      this.hud.setAIGenerating(true, 'Mounting the AI Track in the native 3D scene…');

      await this.refreshAITrackStudioData();
      await this.launchSavedAITrack(completed.id);
      this.hud.setAIGenerating(false);
    } catch (err) {
      this.hud.setAIGenerating(false);
      this.hud.setAIStep(0);
      this.hud.setAIError(
        `${err.message}\n\nYou can launch an existing AI Track from the saved list below.`
      );
    } finally {
      clearInterval(timerId);
      updateTimer();
    }
  }

  onGizmoStateChange(isActive) {
    if (this.hud && this.hud.setGizmoActive) {
      this.hud.setGizmoActive(isActive);
    }
    if (this.remoteRelay) {
      this.remoteRelay.sendMessage({ type: 'gizmoState', active: Boolean(isActive) });
    }
  }

  prepareAITrackForTour() {
    if (this.aiTrackManager?.isActive && this.aiTrackManager.mode === 'presentation') {
      this.aiTrackManager.takeControl();
    }
  }

  recenterActiveVR() {
    const targetPos = this.navigationController.getTargetWorldPosition();
    if (this.webXRManager?.getIsVR()) {
      if (this.tourController?.isPlaying) {
        this.navigationController.alignRigYawToTarget(this.sceneManager.cameraRig.position, targetPos);
      } else {
        this.navigationController.setStage(this.navigationController.currentStageIndex, false);
      }
    }
    this.sceneManager.recenterVR(targetPos);
  }

  setCurrentModelSpin(enabled) {
    const spinOn = Boolean(enabled);
    this.modelSpinEnabled = spinOn;
    // Keep Tour and standalone model spin synchronized to this single independent Spin setting.
    this.tourController?.setObjectRotationEnabled(spinOn);
    if (spinOn) this.navigationController.startRotatingCurrentModel();
    else this.navigationController.stopRotatingModel();
    this.navigationController.autoRotate360 = false;
    this.vrRemoteBar?.updateButtons?.();
    if (this.remoteRelay) {
      this.remoteRelay.sendMessage({ type: 'spinState', spinning: spinOn });
    }
    return spinOn;
  }

  toggleCurrentModelSpin() {
    return this.setCurrentModelSpin(!this.modelSpinEnabled);
  }

  /**
   * Switch between Solar System, Photosynthesis, and Reproduction modules
   */
  switchModule(moduleId) {
    const moduleConfig = MODULE_REGISTRY[moduleId];
    if (!moduleConfig) return;

    // Stop against the current model array before replacing its models/stages.
    this.tourController?.stopTour();
    if (this.hud?.setTourState) this.hud.setTourState(false);

    if (moduleConfig.isAITrack && !(this.aiTrackManager?.isActive && this.aiTrackManager.moduleId === moduleId)) {
      return this.launchSavedAITrack(moduleId);
    }

    this.activeModule = moduleId;

    // 0. Detach active 3D Gizmo & clear stage pulse rings
    if (this.gizmo3D) {
      this.gizmo3D.detach();
    }
    this.arrivalPulses.forEach((p) => p.dispose());
    this.arrivalPulses = [];

    // 0b. Unmount active AI track if switching to another module
    if (this.aiTrackManager && this.aiTrackManager.isActive && this.aiTrackManager.moduleId !== moduleId) {
      this.aiTrackManager.unmount();
      if (this.hud) {
        this.hud.setAIPresentationMode(false);
      }
    }

    // 1. Remove prior stage models while keeping any AI groups just mounted for this selection.
    const activeAIStageGroups = new Set(
      this.aiTrackManager && this.aiTrackManager.isActive
        ? this.aiTrackManager.stages.map((stage) => stage.group)
        : []
    );
    this.stageModels.forEach((model) => {
      if (model && model.group && !activeAIStageGroups.has(model.group)) {
        this.sceneManager.scene.remove(model.group);
      }
    });
    this.stageModels = [];

    // 2. Remove old background environments
    if (this.humanBodyEnvironment) {
      this.sceneManager.scene.remove(this.humanBodyEnvironment.group);
      this.humanBodyEnvironment = null;
    }
    if (this.cosmicEnvironment) {
      this.sceneManager.scene.remove(this.cosmicEnvironment.group);
      this.cosmicEnvironment = null;
    }
    if (this.photosynthesisEnvironment) {
      this.sceneManager.scene.remove(this.photosynthesisEnvironment.group);
      this.photosynthesisEnvironment = null;
    }
    if (this.solarSystemModel) {
      if (this.solarSystemModel.orbitTrails) {
        this.solarSystemModel.orbitTrails.forEach(trail => {
          this.sceneManager.scene.remove(trail);
        });
      }
      this.solarSystemModel.groups.forEach(g => {
        this.sceneManager.scene.remove(g.group);
      });
      this.solarSystemModel = null;
    }
    if (this.heartEnvironment) {
      this.sceneManager.scene.remove(this.heartEnvironment.group);
      this.heartEnvironment = null;
    }
    if (this.snakeEnvironment) {
      this.sceneManager.scene.remove(this.snakeEnvironment.group);
      this.snakeEnvironment = null;
    }

    // 3. Set scene atmosphere environment
    this.sceneManager.setEnvironment(moduleConfig);

    // 4. Create new module's living environment and stage models
    let stages, params;
    if (moduleId === 'solar') {
      stages = SOLAR_STAGES;
      params = { ...SOLAR_SIMULATION_PARAMETERS };
      this.createSolarModule(stages);
    } else if (moduleId === 'photosynthesis') {
      stages = PHOTOSYNTHESIS_STAGES;
      params = { ...SIMULATION_PARAMETERS };
      this.createPhotosynthesisModule(stages);
    } else if (moduleId === 'reproduction') {
      stages = CONCEPTION_STAGES;
      params = { ...CONCEPTION_SIMULATION_PARAMETERS };
      this.createReproductionModule(stages);
    } else if (moduleId === 'heart') {
      stages = HEART_STAGES;
      params = { ...HEART_SIMULATION_PARAMETERS };
      this.createHeartModule(stages);
    } else if (moduleId === 'snake') {
      stages = SNAKE_STAGES;
      params = { ...SNAKE_SIMULATION_PARAMETERS };
      this.createSnakeModule(stages);
    } else if (moduleConfig.isAITrack && this.aiTrackManager && this.aiTrackManager.isActive) {
      stages = this.aiTrackManager.compatStages;
      params = { simSpeed: 1 };
      (moduleConfig.sliders || []).forEach((s) => {
        params[s.key] = s.default;
      });
      this.stageModels = this.aiTrackManager.stages;
    }

    if (!stages) return;
    this.simParams = params;

    // 5. Add new models to scene (AI track stages are already added by AITrackManager.mount)
    if (!moduleConfig.isAITrack) {
      this.stageModels.forEach(model => {
        if (model && model.group) {
          this.sceneManager.scene.add(model.group);
        }
      });
    }

    // 6. Update 3D Floating Billboard Labels
    this.billboardLabels.setStages(stages, (stageIdx) => this.stageModels[stageIdx]);

    // 7. Update lighting
    const stagePositions = stages.map(s => ({
      x: s.lookAt ? s.lookAt.x : (s.cameraPos ? s.cameraPos.x : 0),
      y: s.lookAt ? s.lookAt.y : 0,
      z: s.lookAt ? s.lookAt.z : 0
    }));
    this.lighting.setModule(moduleId, stagePositions);

    // 8. Update navigation & tour (preserve independent Spin state across module switches)
    this.navigationController.setStages(stages, (stageIdx) => this.stageModels[stageIdx]);
    this.tourController.setStages(stages, moduleConfig.tourStepDuration);
    this.tourController.setObjectRotationEnabled(this.modelSpinEnabled);
    if (this.modelSpinEnabled) {
      this.navigationController.spinningModelIndex = 0;
    } else {
      this.navigationController.stopRotatingModel();
    }

    // 9. Update scientific panel
    this.scientificPanel.setStages(stages);

    // 10. Update VR info card with active module stages
    this.vrInfoCard.setStages(stages);
    this.vrInfoCard.updateCard(0);

    // 11. Stop any active tour
    this.tourController.stopTour();
    this.hud.setTourState(false);

    // 12. Rebuild 4 columns in VR Remote Bar for active module
    if (this.vrRemoteBar) {
      this.vrRemoteBar.selectedModule = moduleId;
      this.vrRemoteBar.selectedStageIndex = 0;
      this.vrRemoteBar.build4Columns();
    }

    console.log(`🔬 Switched to module: ${moduleConfig.name}`);
  }

  createSolarModule(stages) {
    // 1. Living Deep Space Milky Way & Starfield Environment
    this.cosmicEnvironment = new LivingCosmicEnvironment(this.sceneManager.scene);

    // 2. 3D Planetary Orbital Simulation Model
    this.solarSystemModel = new SolarSystemModel();
    this.stageModels = this.solarSystemModel.groups;

    // 3. Add planetary orbit trails to scene
    if (this.solarSystemModel.orbitTrails) {
      this.solarSystemModel.orbitTrails.forEach(trail => {
        this.sceneManager.scene.add(trail);
      });
    }
  }

  createPhotosynthesisModule(stages) {
    // 1. Living Biosphere Forest & Molecular Gas Environment
    this.photosynthesisEnvironment = new LivingPhotosynthesisEnvironment(this.sceneManager.scene);

    // 2. 9 Connected Photosynthetic Biological Models
    const modelClasses = [
      SunSpaceEarthModel,
      TreeCanopyModel,
      PlantGrowthModel,
      LeafModel,
      CellChloroplastModel,
      PhotosystemIIModel,
      ThylakoidETCModel,
      ATPSynthaseModel,
      CalvinCycleModel
    ];

    this.stageModels = stages.map((stage, idx) => {
      const ModelClass = modelClasses[idx];
      if (ModelClass) {
        const pos = stage.lookAt || stage.cameraPos;
        return new ModelClass({ x: pos.x, y: 0, z: 0 });
      }
      return null;
    }).filter(Boolean);
  }

  createReproductionModule(stages) {
    // 1. Living Human Body Vascular & Neural Environment
    this.humanBodyEnvironment = new LivingHumanBodyEnvironment(this.sceneManager.scene);

    // 2. 9 Connected Human Conception & Embryogenesis Models
    this.stageModels = [
      new SpermJourneyModel({ x: -120, y: 0, z: 0 }),
      new OocyteModel({ x: -75, y: 0, z: 0 }),
      new AcrosomeFusionModel({ x: -30, y: 0, z: 0 }),
      new FertilizationSyngamyModel({ x: 15, y: 0, z: 0 }),
      new BlastocystModel({ x: 60, y: 0, z: 0 }),
      new ImplantationGastrulationModel({ x: 105, y: 0, z: 0 }),
      new EmbryoOrganogenesisModel({ x: 150, y: 0, z: 0 }),
      new FetalDevelopmentModel({ x: 195, y: 0, z: 0 }),
      new FullTermChildModel({ x: 240, y: 0, z: 0 })
    ];
  }

  createHeartModule(stages) {
    // 1. Living Heart & Cardiovascular Bloodstream Environment
    this.heartEnvironment = new LivingHeartCardiovascularEnvironment(this.sceneManager.scene);

    // 2. 10 Connected Cardiac Stage Models
    this.stageModels = [
      new VenaCavaModel({ x: -135, y: 0, z: 0 }),
      new RightAtriumTricuspidModel({ x: -105, y: 0, z: 0 }),
      new RightVentricleModel({ x: -75, y: 0, z: 0 }),
      new PulmonaryArteryModel({ x: -45, y: 0, z: 0 }),
      new AlveolarCapillaryGasExchangeModel({ x: -15, y: 0, z: 0 }),
      new PulmonaryVeinsLeftAtriumModel({ x: 15, y: 0, z: 0 }),
      new MitralValveModel({ x: 45, y: 0, z: 0 }),
      new LeftVentricleMyocardiumModel({ x: 75, y: 0, z: 0 }),
      new AorticArchModel({ x: 105, y: 0, z: 0 }),
      new CompleteBeatingHeartModel({ x: 140, y: 0, z: 0 })
    ];
  }

  createSnakeModule(stages) {
    // 1. Living Rainforest Canopy Biosphere Environment
    this.snakeEnvironment = new LivingSnakeBiosphereEnvironment(this.sceneManager.scene);

    // 2. 9 Connected Snake Biomechanics & Sensory Biology Models
    this.stageModels = [
      new CamouflageBreathingModel({ x: -120, y: 0, z: 0 }),
      new SerpentineLocomotionModel({ x: -75, y: 0, z: 0 }),
      new FlexibleSkeletonModel({ x: -30, y: 0, z: 0 }),
      new ForkedTongueModel({ x: 15, y: 0, z: 0 }),
      new InfraredPitsModel({ x: 60, y: 0, z: 0 }),
      new VenomFangsModel({ x: 105, y: 0, z: 0 }),
      new CranialKinesisModel({ x: 150, y: 0, z: 0 }),
      new ConstrictionModel({ x: 195, y: 0, z: 0 }),
      new EcdysisModel({ x: 240, y: 0, z: 0 })
    ];
  }

  initRemoteRelay() {
    this.remoteRelay = new RemoteRelayClient({
      onMessage: (msg) => {
        if (msg.role === 'controller') {
          this.remoteRelay.sendMessage({ type: 'tourState', isPlaying: Boolean(this.tourController?.isPlaying) });
          this.remoteRelay.sendMessage({ type: 'spinState', spinning: Boolean(this.modelSpinEnabled) });
          this.remoteRelay.sendMessage({ type: 'vrState', isVR: Boolean(this.webXRManager?.getIsVR()) });
          this.remoteRelay.sendMessage({ type: 'gizmoState', active: Boolean(this.gizmo3D?.gizmoRoot?.visible) });
          this.remoteRelay.sendMessage({ type: 'mouseState', enabled: Boolean(this.vrRemoteBar?.isMouseEnabled ?? true) });
        } else if (msg.type === 'toggleMouse') {
          if (this.vrRemoteBar) {
            this.vrRemoteBar.setMouseEnabled(msg.enabled);
          }
        } else if (msg.type === 'remoteMouseMove') {
          if (this.vrRemoteBar && this.vrRemoteBar.isMouseEnabled) {
            this.vrRemoteBar.onRemoteMouseMove(msg.x, msg.y);
          }
        } else if (msg.type === 'remoteMouseClick') {
          if (this.vrRemoteBar && this.vrRemoteBar.isMouseEnabled) {
            this.vrRemoteBar.onRemoteMouseClick(msg.x, msg.y);
          }
        } else if (msg.type === 'drag') {
          if (this.gizmo3D && this.gizmo3D.gizmoRoot && this.gizmo3D.gizmoRoot.visible && this.gizmo3D.activeHoverAxis) {
            this.gizmo3D.rotateOnAxis(this.gizmo3D.activeHoverAxis, msg.dx, msg.dy);
          } else {
            this.navigationController.applyRemoteInput(msg);
          }
        } else if (msg.type === 'pan' || msg.type === 'wheel' || msg.type === 'cameraSide' || msg.type === 'rotateModel' || msg.type === 'stopRotateModel') {
          if (msg.type === 'rotateModel') this.setCurrentModelSpin(true);
          else if (msg.type === 'stopRotateModel') this.setCurrentModelSpin(false);
          else this.navigationController.applyRemoteInput(msg);
        } else if (msg.type === 'teleport') {
          if (this.tourController.isPlaying) {
            this.tourController.startTour(msg.stageIndex);
            this.hud.setTourState(true);
          } else {
            this.selectStage(msg.stageIndex);
          }
        } else if (msg.type === 'tour') {
          this.audioManager.init();
          this.audioManager.resume();
          this.prepareAITrackForTour();
          if (!this.tourController.isPlaying) {
            const isPlaying = this.tourController.startTour(this.navigationController.currentStageIndex);
            this.hud.setTourState(isPlaying);
          }
        } else if (msg.type === 'reset') {
          if (this.tourController.isPlaying) {
            this.tourController.startTour(0);
            this.hud.setTourState(true);
          } else {
            this.navigationController.setStage(0, true);
            this.onStageChanged(0);
          }
        } else if (msg.type === 'setParam') {
          this.simParams[msg.key] = msg.value;
        } else if (msg.type === 'flipVR') {
          this.sceneManager.flipVR180();
        } else if (msg.type === 'recenterVR') {
          this.recenterActiveVR();
        } else if (msg.type === 'switchModule') {
          this.hud.switchModule(msg.moduleId);
        } else if (msg.type === 'detachGizmo') {
          if (this.gizmo3D) {
            this.gizmo3D.detach();
          }
        } else if (msg.type === 'toggleVRBar') {
          if (this.vrRemoteBar) {
            this.vrRemoteBar.setVisible(!this.vrRemoteBar.panelGroup.visible);
          }
        }
      }
    });
  }

  initKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (this.welcomeScreen && this.welcomeScreen.isVisible) return;
      const inTextInput = Boolean(e.target && e.target.closest && e.target.closest('input, textarea, select'));
      if (inTextInput) {
        if (e.key === 'Escape' && this.hud?.showAITrackModal && !this.hud?.aiGenerating) {
          this.hud.closeAITrackModal();
        }
        return;
      }

      this.audioManager.init();

      const stages = this.navigationController.stages;
      const maxKey = Math.min(stages.length, 9);

      // Number keys 1-9 to jump to stages
      if (e.key >= '1' && e.key <= String(maxKey)) {
        const stageIdx = parseInt(e.key, 10) - 1;
        if (this.tourController.isPlaying) {
          this.tourController.startTour(stageIdx);
          this.hud.setTourState(true);
        } else {
          this.selectStage(stageIdx);
        }
      } else if (e.key === '0' && stages.length >= 10) {
        // Key 0 = stage 10 (Pluto)
        if (this.tourController.isPlaying) {
          this.tourController.startTour(9);
          this.hud.setTourState(true);
        } else {
          this.selectStage(9);
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return; // Ignore repeated keydown events while held
        if (this.vrRemoteBar) {
          const isEnabled = this.vrRemoteBar.toggleMouse();
          if (this.hud && this.hud.setMouseState) {
            this.hud.setMouseState(isEnabled);
          }
        }
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const modules = MODULE_ORDER.filter(id => MODULE_REGISTRY[id]);
        const nextIdx = (modules.indexOf(this.activeModule) + 1) % modules.length;
        this.hud.switchModule(modules[nextIdx]);
      } else if (e.key.toLowerCase() === 'r' && !e.ctrlKey) {
        // R = Start/Rotate the currently selected 3D model on its own axis
        this.setCurrentModelSpin(true);
      } else if (e.key.toLowerCase() === 'c' && !e.ctrlKey) {
        // C = Turn OFF / Stop the 3D model rotation
        this.setCurrentModelSpin(false);
      } else if (e.key === 'Escape' && this.hud?.showAITrackModal && !this.hud?.aiGenerating) {
        this.hud.closeAITrackModal();
      } else if (e.key === 'Escape' && this.aiTrackManager?.isActive && this.aiTrackManager.mode === 'presentation') {
        this.aiTrackManager.takeControl();
      } else if (e.key.toLowerCase() === 'x' || e.key === 'Escape') {
        // X or Escape = Turn OFF 3D XYZ Rotation Axes
        if (this.gizmo3D && this.gizmo3D.gizmoRoot && this.gizmo3D.gizmoRoot.visible) {
          this.gizmo3D.detach();
        }
      } else if (e.key.toLowerCase() === 'a') {
        // A starts the tour; stopping it is explicit in the 3D menu or by double-clicking its current stage.
        if (!this.tourController.isPlaying) {
          this.prepareAITrackForTour();
          const isPlaying = this.tourController.startTour(this.navigationController.currentStageIndex);
          this.hud.setTourState(isPlaying);
        }
      } else if (e.key.toLowerCase() === 'i') {
        // I = Flip VR 180° orientation
        this.sceneManager.flipVR180();
      } else if (e.key.toLowerCase() === 'v') {
        // V = Toggle 4-Column In-VR Remote Controller
        if (this.vrRemoteBar) {
          const vis = !this.vrRemoteBar.panelGroup.visible;
          this.vrRemoteBar.setVisible(vis);
        }
      } else if (e.key.toLowerCase() === 'm') {
        const isMuted = this.audioManager.toggleMute();
        const icon = document.querySelector('#audioIcon');
        if (icon) icon.textContent = isMuted ? '🔇' : '🔊';
      } else if (e.key.toLowerCase() === 'n') {
        this.hud.toggleLabels();
      } else if (e.key.toLowerCase() === 'h') {
        this.hud.toggleHelpModal();
      } else if (e.key.toLowerCase() === 'f') {
        this.navigationController.setCameraSideView('front');
      } else if (e.key.toLowerCase() === 'b') {
        this.navigationController.setCameraSideView('back');
      } else if (e.key.toLowerCase() === 't' && !e.ctrlKey) {
        this.navigationController.setCameraSideView('top');
      } else if (e.key === '[') {
        const speeds = [0.5, 1.0, 2.0, 5.0];
        const curIdx = speeds.indexOf(this.simParams.simSpeed || 1.0);
        const prevSpeed = speeds[Math.max(0, curIdx - 1)];
        this.hud.container.querySelector(`.btn-speed[data-speed="${prevSpeed}"]`)?.click();
      } else if (e.key === ']') {
        const speeds = [0.5, 1.0, 2.0, 5.0];
        const curIdx = speeds.indexOf(this.simParams.simSpeed || 1.0);
        const nextSpeed = speeds[Math.min(speeds.length - 1, (curIdx === -1 ? 1 : curIdx) + 1)];
        this.hud.container.querySelector(`.btn-speed[data-speed="${nextSpeed}"]`)?.click();
      }
    });

    window.addEventListener('pointerdown', () => this.audioManager.init(), { once: true });
  }

  selectStage(stageIndex) {
    this.navigationController.autoRotate360 = false;
    if (this.aiTrackManager && this.aiTrackManager.isActive) {
      this.aiTrackManager.goToStage(stageIndex, true);
      // Sync HUD, ScientificPanel, VRInfoCard, and spotlight immediately on manual stage click
      this.hud.setActiveStage(stageIndex);
      this.scientificPanel.showStage(stageIndex);
      this.vrInfoCard.updateCard(stageIndex);
      return;
    }
    this.navigationController.setStage(stageIndex, true);
    this.onStageChanged(stageIndex);
  }

  onStageChanged(stageIndex) {
    if (this.aiTrackManager?.isActive && this.tourController?.isPlaying) {
      // Keep the active AI stage simulation in step with the guided tour.
      this.aiTrackManager.currentStageIndex = stageIndex;
      this.aiTrackManager.destinationStageIndex = -1;
    }
    if (this.modelSpinEnabled) {
      this.navigationController.spinningModelIndex = stageIndex;
    }
    this.hud.setActiveStage(stageIndex);
    this.scientificPanel.showStage(stageIndex);
    this.vrInfoCard.updateCard(stageIndex);
    if (this.vrRemoteBar) {
      this.vrRemoteBar.updateButtons();
    }

    // Active stage accent spotlight & arrival pulse ring VFX
    const stages = this.navigationController.stages || [];
    const activeStage = stages[stageIndex];
    const modCfg = MODULE_REGISTRY[this.activeModule];
    const accent = (activeStage && activeStage.colorTheme) || (modCfg && modCfg.colorTheme) || '#38bdf8';
    const targetPos = this.navigationController.getTargetWorldPosition();
    if (targetPos) {
      this.lighting.focusStage(targetPos, accent);
      if (this.sceneManager.vfxQuality !== 'perf') {
        const pulse = createStageArrivalPulse({
          position: new THREE.Vector3(targetPos.x, targetPos.y - 1.5, targetPos.z),
          color: accent,
          maxRadius: 9.5,
          duration: 1.25
        });
        this.sceneManager.scene.add(pulse.group);
        this.arrivalPulses.push(pulse);
      }
    }

    // Auto-recenter VR heading towards the active planet
    if (this.sceneManager.isDualScreenVR) {
      setTimeout(() => {
        this.sceneManager.recenterVR(this.navigationController.getTargetWorldPosition());
      }, 200);
    }

    if (this.remoteRelay) {
      const stages = this.navigationController.stages;
      this.remoteRelay.sendMessage({
        type: 'stageChanged',
        stageIndex: stageIndex,
        stage: stages[stageIndex]
      });
    }
  }

  onVRSessionChange(isVR) {
    console.log('[WebXR] Session state changed. In VR:', isVR);
    if (isVR && this.sceneManager.isDualScreenVR) {
      this.sceneManager.setDualScreenVR(false);
      this.hud?.setDualVRState?.(false);
    }
    this.hud?.setVRState?.(isVR);
    this.vrRemoteBar?.setXRPresenting?.(isVR);
    if (isVR && this.welcomeScreen && this.welcomeScreen.isVisible) {
      this.welcomeScreen.hide();
      if (this.hud && this.hud.container) {
        this.hud.container.classList.remove('hud-hidden');
      }
    }
    // Entering/exiting WebXR must not cancel an in-flight tour camera transition.
    // Keep its current camera path and stage timer; only normalize the camera
    // when the tour is idle.
    if (!this.tourController?.isPlaying) {
      this.navigationController.setStage(this.navigationController.currentStageIndex, false);
    }
    if (this.remoteRelay) {
      this.remoteRelay.sendMessage({ type: 'vrState', isVR });
    }
  }

  handleWebXRControllerInput(input) {
    if (!input) return;
    if (input.type === 'select') {
      this.vrRemoteBar?.handleXRControllerSelect(input.controller);
    } else if (input.type === 'axes') {
      this.navigationController?.applyXRStickInput(input.handedness, input.axes, input.delta);
    }
  }

  renderLoop(timestamp, frame) {
    if (this.hud?.showAITrackModal) {
      this.pauseAITrackRenderLoop();
      return;
    }
    const delta = Math.min(this.clock.getDelta(), 0.1);
    this.webXRManager?.update(delta, frame);

    // 1. Update navigation flight & 360° rotation & smooth arrow-key camera panning
    this.navigationController.update(delta);

    // 2. Update guided tour
    const simSpeed = this.simParams.simSpeed !== undefined ? this.simParams.simSpeed : 1.0;
    this.tourController.update(delta * simSpeed);

    // 2b. Update In-VR Spatial Remote Window Manager & Free-Space Mouse Pointer
    if (this.vrRemoteBar) {
      this.vrRemoteBar.update(delta);
      if (this.webXRManager?.getIsVR()) {
        this.vrRemoteBar.updateXRControllers(this.webXRManager.controllers);
      }
    }

    // 2c. Update 3D Blender-Style Colorful XYZ Rotation Gizmo
    if (this.gizmo3D) {
      this.gizmo3D.update(delta);
    }

    // 3. Update lighting
    this.lighting.update(delta, this.simParams);

    // 4. Update module-specific living environments & active stage models
    if (this.aiTrackManager && this.aiTrackManager.isActive) {
      // Inactive-stage culling is handled internally by AITrackManager
      this.aiTrackManager.update(delta * simSpeed, this.simParams);
    } else {
      if (this.activeModule === 'solar' && this.cosmicEnvironment) {
        this.cosmicEnvironment.update(delta, this.simParams);
      } else if (this.activeModule === 'photosynthesis' && this.photosynthesisEnvironment) {
        this.photosynthesisEnvironment.update(delta, this.simParams);
      } else if (this.activeModule === 'reproduction' && this.humanBodyEnvironment) {
        this.humanBodyEnvironment.update(delta, this.simParams);
      } else if (this.activeModule === 'heart' && this.heartEnvironment) {
        this.heartEnvironment.update(delta, this.simParams);
      } else if (this.activeModule === 'snake' && this.snakeEnvironment) {
        this.snakeEnvironment.update(delta, this.simParams);
      }

      // 5. Update all stage models & celestial orbital revolutions
      this.stageModels.forEach(model => {
        if (model && model.update) {
          model.update(delta, this.simParams);
        }
      });
    }

    // 5a. Update transient arrival pulse rings
    if (this.arrivalPulses.length > 0) {
      for (let i = this.arrivalPulses.length - 1; i >= 0; i--) {
        if (!this.arrivalPulses[i].update(delta)) {
          this.arrivalPulses[i].dispose();
          this.arrivalPulses.splice(i, 1);
        }
      }
    }

    // 5b. Spin the selected model on its own Y-axis (runs continuously, paused while using XYZ gizmo or during tour)
    const isGizmoActive = this.gizmo3D && this.gizmo3D.gizmoRoot && this.gizmo3D.gizmoRoot.visible;
    const isTourActive = this.tourController && this.tourController.isPlaying;
    const spinIdx = this.navigationController.spinningModelIndex;
    if (!isGizmoActive && !isTourActive && spinIdx >= 0 && spinIdx < this.stageModels.length) {
      const spinModel = this.stageModels[spinIdx];
      if (spinModel) {
        const grp = spinModel.inspectPivot || spinModel.group || (spinModel.isObject3D ? spinModel : null);
        if (grp) {
          grp.rotation.y += this.navigationController.modelSpinSpeed * delta;
        }
      }
    }

    // In Dual-Screen VR, keep heading locked on active model during continuous 360° orbit
    if (this.sceneManager.isDualScreenVR && this.navigationController.autoRotate360) {
      this.sceneManager.recenterVR(this.navigationController.getTargetWorldPosition());
    }

    // 6. Update 3D Billboard Labels positions to follow moving objects
    if (this.billboardLabels) {
      this.billboardLabels.update(this.sceneManager.camera);
    }

    // 7. Update 3D VR Info Card spatial position in VR/World space
    if (this.vrInfoCard) {
      const targetPos = this.navigationController.getTargetWorldPosition();
      this.vrInfoCard.updatePosition(targetPos, this.sceneManager.camera);
    }

    // 8. Update rhythmic audio (continuous Lub-Dub for heart, physiological for reproduction)
    if (this.activeModule === 'heart') {
      this.audioManager.updateHeartbeat(delta, this.navigationController.currentStageIndex, this.simParams.heartRateBPM, true);
    } else if (this.activeModule === 'reproduction') {
      this.audioManager.updateHeartbeat(delta, this.navigationController.currentStageIndex, this.simParams.heartRateBPM, false);
    }

    // 9. Render WebGL / WebXR (with HDR Bloom Composer on Desktop)
    this.sceneManager.render(delta);
  }
}
