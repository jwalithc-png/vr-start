import { CONCEPTION_STAGES, CONCEPTION_SIMULATION_PARAMETERS } from '../data/conceptionStages.js';
import { PHOTOSYNTHESIS_STAGES, SIMULATION_PARAMETERS } from '../data/photosynthesisStages.js';
import { SOLAR_STAGES, SOLAR_SIMULATION_PARAMETERS } from '../data/solarSystemStages.js';
import { HEART_STAGES, HEART_SIMULATION_PARAMETERS } from '../data/heartStages.js';
import { SNAKE_STAGES, SNAKE_SIMULATION_PARAMETERS } from '../data/snakeStages.js';
import { MODULE_REGISTRY, MODULE_ORDER } from '../data/moduleRegistry.js';

/**
 * 2D Glassmorphic Heads-Up Display (HUD) with:
 * 1. Multi-Module Selector (Solar System / Photosynthesis / Reproduction / Human Heart)
 * 2. Live Simulation Controls (Play/Pause, 0.5x, 1x, 2x, 5x speed)
 * 3. 3D Floating Labels Toggle (N)
 * 4. Keyboard Shortcuts & Remote Controls Help Guide Modal (H)
 * 5. Dynamic Stage Tabs with live target tracking
 * 6. 360° Object Rotation & 7 Camera Side Angle Quick-Buttons
 * 7. Cutaway Cross-Section & Auto Turntable Spin Toggles
 * 8. Module-Specific Real-time Telemetry Ticker
 */

const MODULE_STAGES = {
  solar: SOLAR_STAGES,
  photosynthesis: PHOTOSYNTHESIS_STAGES,
  reproduction: CONCEPTION_STAGES,
  heart: HEART_STAGES,
  snake: SNAKE_STAGES
};

const MODULE_PARAMS = {
  solar: SOLAR_SIMULATION_PARAMETERS,
  photosynthesis: SIMULATION_PARAMETERS,
  reproduction: CONCEPTION_SIMULATION_PARAMETERS,
  heart: HEART_SIMULATION_PARAMETERS,
  snake: SNAKE_SIMULATION_PARAMETERS
};

export class HUD {
  constructor(options = {}) {
    this.onStageSelect = options.onStageSelect || null;
    this.onEnterVR = options.onEnterVR || null;
    this.onToggleDualVR = options.onToggleDualVR || null;
    this.onToggleTour = options.onToggleTour || null;
    this.onResetCamera = options.onResetCamera || null;
    this.onToggleScience = options.onToggleScience || null;
    this.onToggleAudio = options.onToggleAudio || null;
    this.onToggleLabels = options.onToggleLabels || null;
    this.onCameraSide = options.onCameraSide || null;
    this.onParamChange = options.onParamChange || null;
    this.onModuleSwitch = options.onModuleSwitch || null;
    this.onToggleMouse = options.onToggleMouse || null;
    this.onDetachGizmo = options.onDetachGizmo || null;
    this.onAITrackSelect = options.onAITrackSelect || null;
    this.onAITrackTakeControl = options.onAITrackTakeControl || null;
    this.onAIGenerate = options.onAIGenerate || null;
    this.onVFXQualityChange = options.onVFXQualityChange || null;
    this.onBloomToggle = options.onBloomToggle || null;

    this.isGizmoActive = false;
    this.isMouseEnabled = true;
    this.activeModule = 'solar';
    this.currentStageIndex = 0;
    this.isTourPlaying = false;
    this.isVRPresenting = false;
    this.isDualVR = false;
    this.isPaused = false;
    this.currentSpeed = 1.0;
    this.vfxQuality = options.vfxQuality || 'ultra';
    this.bloomEnabled = options.bloomEnabled !== false;
    this.showLabels = true;
    this.showHelpModal = false;
    this.showRemoteModal = false;
    this.showAITrackModal = false;
    this.autoRotate360 = false;
    this.crossSectionView = false;
    this.aiPresentationActive = false;
    this.aiGenerating = false;
    this.aiStep = 0;
    this.aiError = '';
    this.aiHealth = {
      ok: null,
      qwen: { ok: null, label: 'Qwen · checking' },
      obsidian: { ok: null, label: 'Obsidian · checking' }
    };
    this.aiNarrationText = '';
    this.aiNarrationStage = 0;
    this.aiNarrationTotal = 0;
    this.aiSavedTracks = [];

    this.container = document.createElement('div');
    this.container.className = 'hud-root';
    document.body.appendChild(this.container);

    this.syncModuleAccentVars();
    this.render();
    this.bindEvents();
  }

  syncModuleAccentVars() {
    const mod = this.getModuleConfig() || MODULE_REGISTRY.solar;
    if (!mod) return;
    const root = document.documentElement;
    root.style.setProperty('--mod-accent', mod.colorTheme || '#38bdf8');
    root.style.setProperty('--mod-grad-start', mod.gradientStart || mod.colorTheme || '#38bdf8');
    root.style.setProperty('--mod-grad-end', mod.gradientEnd || '#a855f7');
  }

  getActiveStages() {
    const entry = MODULE_REGISTRY[this.activeModule];
    if (entry && entry.isAITrack && Array.isArray(entry.stages)) return entry.stages;
    return MODULE_STAGES[this.activeModule] || SOLAR_STAGES;
  }

  getActiveParams() {
    const entry = MODULE_REGISTRY[this.activeModule];
    if (entry && entry.isAITrack) {
      const defaults = { simSpeed: 1 };
      (entry.sliders || []).forEach(s => { defaults[s.key] = s.default; });
      return defaults;
    }
    return MODULE_PARAMS[this.activeModule] || SOLAR_SIMULATION_PARAMETERS;
  }

  getModuleConfig() {
    return MODULE_REGISTRY[this.activeModule];
  }

  /** True when the currently active module is a dynamically registered AI track. */
  isAITrackActive() {
    const entry = MODULE_REGISTRY[this.activeModule];
    return Boolean(entry && entry.isAITrack);
  }

  render() {
    this.syncModuleAccentVars();
    const mod = this.getModuleConfig() || MODULE_REGISTRY.solar;
    const stages = this.getActiveStages();

    this.container.innerHTML = `
      <!-- Module Selector Tabs -->
      <div class="hud-module-selector">
        ${MODULE_ORDER.map(id => {
          const m = MODULE_REGISTRY[id];
          if (!m || m.isAITrack) return '';
          return `
            <button class="module-tab ${id === this.activeModule ? 'active' : ''}" data-module="${id}" style="--mod-color: ${m.colorTheme}">
              <span class="module-tab-icon">${m.icon}</span>
              <span class="module-tab-name">${m.name}</span>
            </button>
          `;
        }).join('')}
        <!-- ✨ AI Track generator entry point -->
        <button class="module-tab module-tab-ai ${this.isAITrackActive() ? 'active' : ''}" id="btnAITrackTab" title="Create or launch an AI Track in the native 3D scene" style="--mod-color: #a78bfa;">
          <span class="module-tab-icon">✨</span>
          <span class="module-tab-name">AI Track</span>
        </button>
      </div>

      <!-- Top Header & Status Bar -->
      <div class="hud-top-bar">
        <div class="hud-brand">
          <div class="brand-logo">${mod.icon}🔬</div>
          <div class="brand-text">
            <h1 class="brand-title" style="background: linear-gradient(135deg, ${mod.gradientStart}, ${mod.gradientEnd}); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">${mod.brandTitle}</h1>
            <div class="brand-tagline">${mod.brandTagline}</div>
          </div>
        </div>

        <!-- Live Simulation Speed & Controls -->
        <div class="hud-sim-speed-bar">
          <button class="btn-sim-control ${this.isPaused ? 'active' : ''}" id="btnSimPause" title="Pause / Resume Live Simulation (P or Click)">
            <span id="txtSimPause">${this.isPaused ? '▶' : '⏸'}</span>
          </button>
          <button class="btn-speed ${this.currentSpeed === 0.5 ? 'active' : ''}" data-speed="0.5">0.5x</button>
          <button class="btn-speed ${this.currentSpeed === 1.0 ? 'active' : ''}" data-speed="1.0">1x</button>
          <button class="btn-speed ${this.currentSpeed === 2.0 ? 'active' : ''}" data-speed="2.0">2x</button>
          <button class="btn-speed ${this.currentSpeed === 5.0 ? 'active' : ''}" data-speed="5.0">5x</button>
        </div>

        <div class="hud-top-actions">
          <button class="btn-secondary btn-take-control" id="btnTakeControl" style="display: ${this.aiPresentationActive ? 'inline-flex' : 'none'}; background: rgba(167, 139, 250, 0.25); border-color: #a78bfa; color: #ddd6fe; font-weight: 700;" title="Stop auto-presentation and take full interactive control (Esc)">
            <span class="btn-icon">🎮</span>
            <span class="btn-label">TAKE CONTROL</span>
          </button>
          <button class="btn-secondary btn-detach-gizmo" id="btnDetachGizmo" style="display: ${this.isGizmoActive ? 'inline-flex' : 'none'}; background: rgba(239, 68, 68, 0.25); border-color: #ef4444; color: #fca5a5;" title="Turn OFF 3D XYZ Rotation Axes (X)">
            <span class="btn-icon">🛑</span>
            <span class="btn-label">OFF XYZ (X)</span>
          </button>
          <button class="btn-secondary ${this.isMouseEnabled ? 'mouse-active' : 'mouse-inactive'}" id="btnToggleMouse" title="Toggle Mouse Pointer ${this.isMouseEnabled ? 'OFF' : 'ON'} (Space)">
            <span class="btn-icon" id="mouseIcon">${this.isMouseEnabled ? '🖱️' : '🚫'}</span>
            <span class="btn-label" id="mouseBtnText">MOUSE: ${this.isMouseEnabled ? 'ON' : 'OFF'}</span>
          </button>
          <button class="btn-primary btn-vr ${this.isVRPresenting ? 'active' : ''}" id="btnEnterVR" title="${this.isVRPresenting ? 'Exit WebXR Immersive VR' : 'Enter WebXR Immersive VR (Meta Quest / Mobile)'}">
            <span class="btn-icon">🥽</span>
            <span class="btn-label" id="enterVRText">${this.isVRPresenting ? 'EXIT VR' : 'ENTER VR'}</span>
          </button>
          <button class="btn-secondary ${this.isDualVR ? 'active' : ''}" id="btnDualVR" title="Cardboard / VR Box Dual Screen SBS VR with Gyro">
            <span class="btn-icon">👓</span>
            <span class="btn-label" id="dualVRText">${this.isDualVR ? 'EXIT VR' : 'DUAL SCREEN VR'}</span>
          </button>
          <button class="btn-secondary" id="btnShowRemoteModal" title="Open Mobile VR Remote Controller Link & QR Code" style="border-color: #38bdf8; color: #38bdf8;">
            <span class="btn-icon">📱</span>
            <span class="btn-label">REMOTE</span>
          </button>
          <button class="btn-secondary" id="btnToggleTour" title="Start Guided Tour (A)">
            <span class="btn-icon">🎬</span>
            <span class="btn-label" id="tourBtnText">TOUR (A)</span>
          </button>
          <button class="btn-secondary btn-drawer-toggle" id="btnTopAngleToggle" title="Toggle 360° Camera Angles">
            <span>🎥 360°</span>
          </button>
          <button class="btn-secondary btn-drawer-toggle" id="btnTopControlsToggle" title="Toggle Live Simulation Sliders">
            <span>⚙️ SLIDERS</span>
          </button>
          <div class="hud-vfx-group" title="Visual Effects Quality & HDR Bloom">
            <button class="vfx-pill ${this.vfxQuality === 'ultra' ? 'active' : ''}" data-vfx="ultra" title="2x HiDPI + MSAA + HDR Bloom">ULTRA</button>
            <button class="vfx-pill ${this.vfxQuality === 'high' ? 'active' : ''}" data-vfx="high" title="Balanced HiDPI + HDR Bloom">HIGH</button>
            <button class="vfx-pill ${this.vfxQuality === 'perf' ? 'active' : ''}" data-vfx="perf" title="Direct Render (Max FPS)">PERF</button>
            <button class="vfx-pill ${this.bloomEnabled ? 'active' : ''}" id="btnToggleBloom" title="Toggle HDR UnrealBloom Glow">✨ BLOOM</button>
          </div>
          <button class="btn-icon-only ${this.showLabels ? 'active' : ''}" id="btnToggleLabels" title="Toggle 3D Names & Labels (N)">
            <span>🏷️</span>
          </button>
          <button class="btn-icon-only" id="btnToggleHelp" title="Keyboard Shortcuts & Remote Guide (H)">
            <span>⌨️</span>
          </button>
          <button class="btn-icon-only" id="btnToggleAudio" title="Toggle Audio & Narration (M)">
            <span id="audioIcon">🔊</span>
          </button>
          <button class="btn-icon-only" id="btnToggleScience" title="Toggle Scientific Guide">
            <span>📖</span>
          </button>
          <button class="btn-icon-only" id="btnResetCam" title="Reset View to Overview (R)">
            <span>🔄</span>
          </button>
        </div>
      </div>

      <!-- 360° Object Rotation & Camera Angles Toolbar (Top Left) -->
      <div class="hud-camera-angles-bar" id="hudCameraAnglesBar">
        <div class="angle-bar-title" id="btnCollapseAngles" title="Tap to expand / collapse">
          <span>🔄 360° VIEW & SIDES</span>
          <span class="collapse-icon">▲</span>
        </div>
        <div class="angle-bar-content" id="angleBarContent">
          <div class="angle-btns-grid">
            <button class="btn-angle" data-side="front" title="Front View (F)">Front</button>
            <button class="btn-angle" data-side="back" title="Back View (B)">Back</button>
            <button class="btn-angle" data-side="left" title="Left View (L)">Left</button>
            <button class="btn-angle" data-side="right" title="Right View">Right</button>
            <button class="btn-angle" data-side="top" title="Top-Down View (T)">Top</button>
            <button class="btn-angle" data-side="bottom" title="Bottom View">Bottom</button>
            <button class="btn-angle" data-side="iso" title="Isometric Angle">3D Iso</button>
          </div>
          <div class="angle-toggles">
            <button class="btn-toggle-util" id="btnAutoSpin">
              <span>💫 Auto Spin</span>
            </button>
            <button class="btn-toggle-util" id="btnCutaway">
              <span>🔪 Cross-Section</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Live Telemetry Ticker -->
      <div class="hud-telemetry-ticker" id="telemetryTicker">
        ${this.renderTelemetryTicker()}
      </div>

      <!-- AI Track Live Presentation Caption & Progress Bar -->
      <div class="hud-narration-banner ${this.aiPresentationActive ? 'visible' : ''}" id="aiNarrationBanner">
        <div class="narration-meta">
          <span class="narration-badge">🎙️ AI PRESENTATION · <span id="aiBannerStageCounter">${this.aiNarrationStage}/${this.aiNarrationTotal || stages.length}</span></span>
          <button class="btn-secondary" id="btnBannerTakeControl" style="padding: 3px 9px; font-size: 11px;">🎮 Take Control (Esc)</button>
        </div>
        <div class="narration-text" id="aiBannerNarrationText">${this.aiNarrationText || 'Preparing guided 3D presentation…'}</div>
        <div class="narration-progress-track">
          <div class="narration-progress-fill" id="aiNarrationProgressFill" style="width: ${this.aiNarrationTotal ? Math.round((this.aiNarrationStage / this.aiNarrationTotal) * 100) : 0}%"></div>
        </div>
      </div>

      <!-- Stage Switcher Navigation Strip -->
      <div class="hud-stage-strip">
        ${stages.map((s, idx) => `
          <button class="stage-tab-btn ${idx === this.currentStageIndex ? 'active' : ''}" data-stage="${idx}" title="${s.name}">
            <span class="stage-btn-num">${idx + 1}</span>
            <span class="stage-btn-icon">${s.icon}</span>
            <span class="stage-btn-name">${s.shortName}</span>
          </button>
        `).join('')}
      </div>

      <!-- Simulation Parameters Drawer -->
      <div class="hud-controls-panel" id="hudControlsPanel">
        <div class="controls-title" id="btnCollapseControls" title="Tap to expand / collapse">
          <span>⚙️ SIMULATION CONTROLS</span>
          <span class="collapse-icon">▲</span>
        </div>
        <div class="controls-content" id="controlsContent">
          ${this.renderParamSliders()}
        </div>
      </div>

      <!-- Keyboard Shortcuts & Remote Guide Modal -->
      <div class="hud-help-modal ${this.showHelpModal ? 'open' : ''}" id="helpModal">
        <div class="help-card">
          <div class="help-header">
            <div class="help-title">⌨️ Keyboard Shortcuts & Remote Controls Guide</div>
            <button class="help-close-btn" id="btnCloseHelp">✕</button>
          </div>
          <div class="help-body">
            <table class="shortcuts-table">
              <thead>
                <tr>
                  <th>Input Action</th>
                  <th>Function & Description</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><span class="kbd-chip">Left-Click Drag</span></td>
                  <td><strong>360° Omnidirectional Orbit</strong> around target / environment</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">Right / Mid Drag</span></td>
                  <td><strong>Pan Screen & Camera</strong> in any 3D direction</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">Scroll Wheel</span></td>
                  <td><strong>Smooth Dolly Zoom</strong> in / out</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">Arrow Keys</span></td>
                  <td><strong>Move Screen / Camera</strong> in arrow direction</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">Z / X</span></td>
                  <td><strong>Zoom In (Z) / Zoom Out (X)</strong></td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">1 – 9 / 0</span></td>
                  <td><strong>Jump & Track</strong> any model / stage / planet</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">R</span></td>
                  <td><strong>Rotate 3D Model</strong> on its own axis</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">C</span></td>
                  <td><strong>Turn OFF / Stop</strong> 3D model rotation</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">A</span></td>
                  <td><strong>Toggle Full Visual Tour & Stranger Things Music</strong></td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">V</span></td>
                  <td><strong>Toggle 4-Column In-VR Remote Controller & Head Gaze Pointer</strong></td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">Tab</span></td>
                  <td><strong>Cycle Modules</strong> (Solar ➔ Plant ➔ Conception)</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">[ / ]</span></td>
                  <td><strong>Adjust Speed</strong> (0.5x, 1x, 2x, 5x)</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">F, B, L, T</span></td>
                  <td><strong>Instant Camera Sides</strong> (Front, Back, Left, Top)</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">Space</span></td>
                  <td><strong>Toggle Mouse Pointer ON / OFF</strong> in VR, Desktop & Mobile</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">N</span></td>
                  <td><strong>Toggle 3D Floating Names & Labels</strong></td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">M</span></td>
                  <td><strong>Toggle Audio & Narration</strong></td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">R</span></td>
                  <td><strong>Reset Camera View</strong> to central system overview</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">🥽 ENTER VR</span></td>
                  <td>Launch <strong>WebXR 6-DOF Stereoscopic VR</strong> (Meta Quest / Mobile)</td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">👓 DUAL SCREEN VR</span></td>
                  <td>Cardboard / VR Box <strong>Split-Screen SBS VR with Gyro</strong></td>
                </tr>
                <tr>
                  <td><span class="kbd-chip">📱 Mobile Remote</span></td>
                  <td>Open <strong><code style="color:#38bdf8;">/controller.html</code></strong> on mobile to control 3D view wirelessly!</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Mobile Remote Controller Modal -->
      <div class="hud-help-modal ${this.showRemoteModal ? 'open' : ''}" id="remoteModal">
        <div class="help-card" style="max-width: 520px;">
          <div class="help-header">
            <div class="help-title">📱 Mobile VR Remote Mouse Controller</div>
            <button class="help-close-btn" id="btnCloseRemote">✕</button>
          </div>
          <div class="help-body" style="text-align: center; display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 18px 20px;">
            <p style="font-size: 13px; color: #94a3b8; margin: 0; line-height: 1.5;">
              Scan the QR code with your phone camera or open the link below in your phone's browser:
            </p>
            
            <div style="background: #ffffff; padding: 10px; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.5); display: inline-block;">
              <img src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`https://${window.location.hostname}:3050/controller.html`)}" alt="Remote QR Code" width="180" height="180" style="display: block; border-radius: 6px;" onerror="this.style.display='none'" />
            </div>

            <div style="width: 100%; display: flex; gap: 8px; justify-content: center; align-items: center;">
              <input type="text" readonly id="txtRemoteUrl" value="https://${window.location.hostname}:3050/controller.html" style="background: rgba(15, 23, 42, 0.85); border: 1px solid #38bdf8; color: #38bdf8; font-family: 'JetBrains Mono', monospace; font-size: 13px; padding: 8px 12px; border-radius: 8px; width: 75%; text-align: center;" />
              <button class="btn-secondary" id="btnCopyRemoteUrl" style="padding: 8px 14px; border-radius: 8px; font-weight: bold; background: #38bdf8; color: #020617; border: none; cursor: pointer;">📋 Copy</button>
            </div>

            <div style="background: rgba(234, 179, 8, 0.12); border: 1px solid rgba(234, 179, 8, 0.4); border-radius: 10px; padding: 12px 14px; font-size: 12px; color: #fde047; text-align: left; line-height: 1.5; width: 100%;">
              <strong>⚠️ Mobile Chrome / Safari SSL Notice:</strong><br>
              Because mobile VR &amp; gyroscope strictly require HTTPS, your phone browser will show a warning (<em>"Your connection is not private"</em>).<br>
              Simply tap <strong>Advanced</strong> (or <em>Details</em>) ➔ <strong>Proceed to ${window.location.hostname} (unsafe)</strong> to load the controller.
            </div>

            <a href="https://${window.location.hostname}:3050/controller.html" target="_blank" style="color: #38bdf8; font-size: 13px; text-decoration: underline; font-weight: 600;">
              Open Controller in new tab (Desktop test) ↗
            </a>
          </div>
        </div>
      </div>

      <!-- ✨ AI Track Prompt Modal -->
      <div class="hud-help-modal ${this.showAITrackModal ? 'open' : ''}" id="aiTrackModal">
        <div class="help-card ai-studio-card">
          <div class="help-header">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <div class="help-title">✨ AI Track</div>
              <span class="ai-health-pill ${this.aiHealth.qwen?.ok === true ? 'online' : (this.aiHealth.qwen?.ok === false ? 'offline' : '')}" id="aiQwenPill">${this.aiHealth.qwen?.label || 'Qwen · checking'}</span>
              <span class="ai-health-pill ${this.aiHealth.obsidian?.ok === true ? 'online' : (this.aiHealth.obsidian?.ok === false ? 'offline' : '')}" id="aiObsidianPill">${this.aiHealth.obsidian?.label || 'Obsidian · checking'}</span>
            </div>
            <button class="help-close-btn" id="btnCloseAIModal">✕</button>
          </div>
          <div class="help-body" style="display: flex; flex-direction: column; gap: 12px; padding: 18px 20px; text-align: left;">
            <p style="font-size: 13px; color: #94a3b8; margin: 0; line-height: 1.5;">
              Describe a scientific idea to generate a native Three.js AI Track. It runs in the same scene, laptop mouse controller, WebXR, and Dual-Screen VR engine as the prebuilt tracks.
            </p>

            <div class="ai-prompt-chips">
              <button class="ai-chip" type="button" data-prompt="Explain how neurons fire action potentials across a synapse">⚡ Neural Synapse</button>
              <button class="ai-chip" type="button" data-prompt="Simulate CRISPR-Cas9 gene editing locating and cleaving target DNA">🧬 CRISPR-Cas9</button>
              <button class="ai-chip" type="button" data-prompt="Visualize nuclear fusion inside a tokamak magnetic confinement reactor">⚛️ Tokamak Fusion</button>
              <button class="ai-chip" type="button" data-prompt="Show how ATP synthase rotary turbine builds ATP in mitochondria">🔋 ATP Synthase</button>
            </div>

            <textarea id="aiPromptInput" rows="3" placeholder="e.g. Explain how neurons fire action potentials across a synapse…" style="width: 100%; box-sizing: border-box; background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(167, 139, 250, 0.45); border-radius: 10px; color: #e2e8f0; font: 500 14px/1.5 var(--font-sans); padding: 12px 14px; resize: vertical; outline: none;"></textarea>

            <div id="aiProgressBlock" style="display: ${this.aiGenerating ? 'block' : 'none'}; background: rgba(167, 139, 250, 0.08); border: 1px solid rgba(167, 139, 250, 0.35); border-radius: 12px; padding: 12px 14px;">
              <div style="font-size: 12px; font-weight: 700; color: #ddd6fe; margin-bottom: 10px;" id="aiProgressTitle">🚀 Generating 3D simulation pipeline…</div>
              <div class="ai-stepper" id="aiProgressSteps">
                <div class="ai-step ${this.aiStep === 1 ? 'active' : (this.aiStep > 1 ? 'done' : '')}" data-step="1">1. Blueprint</div>
                <div class="ai-step ${this.aiStep === 2 ? 'active' : (this.aiStep > 2 ? 'done' : '')}" data-step="2">2. 3D Shaders</div>
                <div class="ai-step ${this.aiStep === 3 ? 'active' : (this.aiStep > 3 ? 'done' : '')}" data-step="3">3. GPU Mount</div>
              </div>
              <div class="ai-stream-stats" id="aiStreamStats">Elapsed 00:00 · ~0 tok/s</div>
            </div>

            <div id="aiErrorBlock" style="display: ${this.aiError ? 'block' : 'none'}; background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.5); border-radius: 10px; padding: 10px 14px; font-size: 12px; color: #fca5a5; white-space: pre-wrap;">${this.aiError || ''}</div>

            <button class="btn-primary" id="btnAIGenerate" ${this.aiGenerating ? 'disabled' : ''} style="width: 100%; justify-content: center; padding: 12px; border-radius: 10px; font-weight: 700; background: linear-gradient(135deg, #a78bfa, #22d3ee); color: #05070e; border: none; cursor: pointer;">
              ${this.aiGenerating ? '⏳ Generating AI Track…' : '🚀 Generate AI Track'}
            </button>

            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
                <span style="font-size: 12px; font-weight: 700; color: #a78bfa; letter-spacing: 0.04em; text-transform: uppercase;">📦 Saved AI Tracks</span>
                <span style="font-size: 11px; color: #64748b;" id="aiSavedCount">${this.aiSavedTracks.length} tracks</span>
              </div>
              <div class="ai-saved-list" id="aiSavedTracksList" style="max-height: 200px; overflow-y: auto;"></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  renderTelemetryTicker() {
    const stages = this.getActiveStages();
    const stage = stages[this.currentStageIndex] || stages[0];
    if (this.isAITrackActive()) {
      const tel = (stage && stage.telemetry && typeof stage.telemetry === 'object') ? Object.entries(stage.telemetry) : [];
      const first = tel[0] || ['Stage', stage ? stage.shortName : 'AI Track'];
      const second = tel[1] || ['Scale', `${this.currentStageIndex + 1} / ${stages.length}`];
      const third = tel[2] || ['Shader', 'HDR Bloom + IBL'];
      return `
        <div class="ticker-item">
          <span class="ticker-dot dot-purple"></span>
          <span class="ticker-label">AI Stage:</span>
          <span class="ticker-val" id="valTicker1">${stage ? (stage.shortName || stage.name) : 'Active'}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-cyan"></span>
          <span class="ticker-label">${first[0].replace(/([A-Z])/g, ' $1')}:</span>
          <span class="ticker-val" id="valTicker2">${first[1]}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-green"></span>
          <span class="ticker-label">${second[0].replace(/([A-Z])/g, ' $1')}:</span>
          <span class="ticker-val" id="valTicker3">${second[1]}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-red"></span>
          <span class="ticker-label">${third[0].replace(/([A-Z])/g, ' $1')}:</span>
          <span class="ticker-val" id="valTicker4">${third[1]}</span>
        </div>
      `;
    } else if (this.activeModule === 'heart') {
      return `
        <div class="ticker-item">
          <span class="ticker-dot dot-red"></span>
          <span class="ticker-label">Cardiac Cycle:</span>
          <span class="ticker-val" id="valTicker1">${stage.shortName}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-purple"></span>
          <span class="ticker-label">Heart Rate:</span>
          <span class="ticker-val" id="valTicker2">75 BPM 🫀</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-cyan"></span>
          <span class="ticker-label">Pressure:</span>
          <span class="ticker-val" id="valTicker3">${stage.telemetry ? (stage.telemetry.atrialPressure || stage.telemetry.rvPressure || stage.telemetry.aorticPressure || '120/80 mmHg') : '120/80 mmHg'}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-green"></span>
          <span class="ticker-label">Cardiac Output:</span>
          <span class="ticker-val" id="valTicker4">5.25 L/min</span>
        </div>
      `;
    } else if (this.activeModule === 'reproduction') {
      return `
        <div class="ticker-item">
          <span class="ticker-dot dot-cyan"></span>
          <span class="ticker-label">Timeline:</span>
          <span class="ticker-val" id="valTicker1">${stage.timeline || 'N/A'}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-red"></span>
          <span class="ticker-label">Heartbeat:</span>
          <span class="ticker-val" id="valTicker2">140 BPM ❤️</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-purple"></span>
          <span class="ticker-label">Chromosomes:</span>
          <span class="ticker-val" id="valTicker3">46 (2n)</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-green"></span>
          <span class="ticker-label">Cell Count:</span>
          <span class="ticker-val" id="valTicker4">250 Million</span>
        </div>
      `;
    } else if (this.activeModule === 'photosynthesis') {
      return `
        <div class="ticker-item">
          <span class="ticker-dot dot-green"></span>
          <span class="ticker-label">Bio-Scale:</span>
          <span class="ticker-val" id="valTicker1">${stage.shortName}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-cyan"></span>
          <span class="ticker-label">PAR Flux:</span>
          <span class="ticker-val" id="valTicker2">${stage.telemetry ? Object.values(stage.telemetry)[0] : '1450 µmol/m²s'}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-purple"></span>
          <span class="ticker-label">CO₂:</span>
          <span class="ticker-val" id="valTicker3">420 ppm</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-red"></span>
          <span class="ticker-label">ATP Rate:</span>
          <span class="ticker-val" id="valTicker4">36.5 µmol/h</span>
        </div>
      `;
    } else if (this.activeModule === 'snake') {
      const tel = stage.telemetry || {};
      const telKeys = Object.values(tel);
      return `
        <div class="ticker-item">
          <span class="ticker-dot dot-green"></span>
          <span class="ticker-label">Stage:</span>
          <span class="ticker-val" id="valTicker1">${stage.shortName || 'Snake'}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-cyan"></span>
          <span class="ticker-label">Timeline:</span>
          <span class="ticker-val" id="valTicker2">${stage.timeline || 'N/A'}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-red"></span>
          <span class="ticker-label">Bio-Signal:</span>
          <span class="ticker-val" id="valTicker3">${telKeys[0] || 'N/A'}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-purple"></span>
          <span class="ticker-label">Equation:</span>
          <span class="ticker-val" id="valTicker4">${stage.equation ? stage.equation.split('|')[0].split('➔')[0].trim() : 'N/A'}</span>
        </div>
      `;
    } else {
      // Solar
      return `
        <div class="ticker-item">
          <span class="ticker-dot" style="background:#facc15;box-shadow:0 0 6px #facc15;"></span>
          <span class="ticker-label">Tracking:</span>
          <span class="ticker-val" id="valTicker1">${stage.shortName}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-cyan"></span>
          <span class="ticker-label">Distance:</span>
          <span class="ticker-val" id="valTicker2">${stage.telemetry ? (stage.telemetry.distanceFromSun || stage.telemetry.diameter || '0 km') : '0 km'}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-red"></span>
          <span class="ticker-label">Temp:</span>
          <span class="ticker-val" id="valTicker3">${stage.telemetry ? (stage.telemetry.surfaceTemp || stage.telemetry.temperature || stage.telemetry.cloudTopTemp || 'N/A') : 'N/A'}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-dot dot-purple"></span>
          <span class="ticker-label">Moons:</span>
          <span class="ticker-val" id="valTicker4">${stage.telemetry ? (stage.telemetry.moons || stage.telemetry.moonsCount || '0') : '0'}</span>
        </div>
      `;
    }
  }

  renderParamSliders() {
    // ✨ AI Track: render the module's own dynamic simulation sliders
    if (this.isAITrackActive()) {
      const entry = this.getModuleConfig();
      const sliders = (entry && Array.isArray(entry.sliders)) ? entry.sliders : [];
      if (sliders.length === 0) {
        return `
        <div class="param-slider-group">
          <div class="param-header">
            <span>⚙️ Simulation Speed</span>
            <span id="txtParam1">1.0x</span>
          </div>
          <input type="range" id="sliderParam1" min="0.2" max="5" step="0.1" value="1.0" data-key="simSpeed" data-unit="">
        </div>`;
      }
      return sliders.slice(0, 4).map((s, i) => {
        const min = Number(s.min) || 0;
        const max = Number(s.max) || 10;
        const def = Number(s.default);
        const safeDef = Number.isFinite(def) ? Math.min(max, Math.max(min, def)) : (min + max) / 2;
        const range = max - min;
        const step = range <= 4 ? 0.05 : (range <= 40 ? 0.5 : Math.max(0.5, range / 40));
        return `
        <div class="param-slider-group">
          <div class="param-header">
            <span>⚙️ ${s.label || s.key || 'Parameter'}</span>
            <span id="txtParam${i + 1}">${this.formatAIParamValue(safeDef, s.unit)}</span>
          </div>
          <input type="range" id="sliderParam${i + 1}" min="${min}" max="${max}" step="${step}" value="${safeDef}" data-key="${s.key || 'param' + (i + 1)}" data-unit="${s.unit || ''}">
        </div>`;
      }).join('');
    } else if (this.activeModule === 'heart') {
      return `
        <div class="param-slider-group">
          <div class="param-header">
            <span>🫀 Heart Rate</span>
            <span id="txtParam1">75 BPM</span>
          </div>
          <input type="range" id="sliderParam1" min="40" max="180" step="5" value="75" data-key="heartRateBPM">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>🩸 Systolic Blood Pressure</span>
            <span id="txtParam2">120 mmHg</span>
          </div>
          <input type="range" id="sliderParam2" min="80" max="180" step="5" value="120" data-key="bloodPressureSys">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>🌊 Stroke Volume</span>
            <span id="txtParam3">70 mL</span>
          </div>
          <input type="range" id="sliderParam3" min="40" max="120" step="5" value="70" data-key="strokeVolumeML">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>⏱️ Simulation Speed</span>
            <span id="txtParam4">1.0x</span>
          </div>
          <input type="range" id="sliderParam4" min="0.2" max="5" step="0.1" value="1.0" data-key="simSpeed">
        </div>
      `;
    } else if (this.activeModule === 'reproduction') {
      return `
        <div class="param-slider-group">
          <div class="param-header">
            <span>❤️ Embryo / Fetal Heart Rate</span>
            <span id="txtParam1">140 BPM</span>
          </div>
          <input type="range" id="sliderParam1" min="100" max="180" step="5" value="140" data-key="heartRateBPM">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>🏊 Sperm Motility Speed</span>
            <span id="txtParam2">1.0x</span>
          </div>
          <input type="range" id="sliderParam2" min="0.2" max="2.5" step="0.1" value="1.0" data-key="spermMotilitySpeed">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>💫 Calcium Wave Glow</span>
            <span id="txtParam3">1.0x</span>
          </div>
          <input type="range" id="sliderParam3" min="0.2" max="2.0" step="0.1" value="1.0" data-key="calciumWaveIntensity">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>⏱️ Simulation Speed</span>
            <span id="txtParam4">1.0x</span>
          </div>
          <input type="range" id="sliderParam4" min="0.2" max="5" step="0.1" value="1.0" data-key="simSpeed">
        </div>
      `;
    } else if (this.activeModule === 'photosynthesis') {
      return `
        <div class="param-slider-group">
          <div class="param-header">
            <span>☀️ Sunlight Photon Flux</span>
            <span id="txtParam1">1.0x</span>
          </div>
          <input type="range" id="sliderParam1" min="0" max="2.5" step="0.1" value="1.0" data-key="lightIntensity">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>🌫️ Atmospheric CO₂</span>
            <span id="txtParam2">1.0x</span>
          </div>
          <input type="range" id="sliderParam2" min="0.2" max="2.5" step="0.1" value="1.0" data-key="co2Level">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>💧 Xylem Water Delivery</span>
            <span id="txtParam3">1.0x</span>
          </div>
          <input type="range" id="sliderParam3" min="0.2" max="2.5" step="0.1" value="1.0" data-key="waterSupply">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>⏱️ Bio-Kinetics Speed</span>
            <span id="txtParam4">1.0x</span>
          </div>
          <input type="range" id="sliderParam4" min="0.1" max="5" step="0.1" value="1.0" data-key="simSpeed">
        </div>
      `;
    } else if (this.activeModule === 'snake') {
      return `
        <div class="param-slider-group">
          <div class="param-header">
            <span>🌊 Slither Wave Speed</span>
            <span id="txtParam1">1.0x</span>
          </div>
          <input type="range" id="sliderParam1" min="0.2" max="3" step="0.1" value="1.0" data-key="slitherSpeed">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>🐍 Strike & Muscle Rate</span>
            <span id="txtParam2">1.0x</span>
          </div>
          <input type="range" id="sliderParam2" min="0.2" max="3" step="0.1" value="1.0" data-key="strikeRate">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>🔥 Thermal & Scent Glow</span>
            <span id="txtParam3">1.0x</span>
          </div>
          <input type="range" id="sliderParam3" min="0" max="2" step="0.1" value="1.0" data-key="thermalGlow">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>⏱️ Master Time Multiplier</span>
            <span id="txtParam4">1.0x</span>
          </div>
          <input type="range" id="sliderParam4" min="0.5" max="5" step="0.1" value="1.0" data-key="simSpeed">
        </div>
      `;
    } else {
      // Solar
      return `
        <div class="param-slider-group">
          <div class="param-header">
            <span>⏱️ Orbital Clock Speed</span>
            <span id="txtParam1">1.0x</span>
          </div>
          <input type="range" id="sliderParam1" min="0.1" max="10" step="0.1" value="1.0" data-key="orbitSpeedMult">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>🔄 Planetary Axial Spin</span>
            <span id="txtParam2">1.0x</span>
          </div>
          <input type="range" id="sliderParam2" min="0.1" max="5" step="0.1" value="1.0" data-key="rotationSpeedMult">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>☀️ Solar Wind Intensity</span>
            <span id="txtParam3">1.0x</span>
          </div>
          <input type="range" id="sliderParam3" min="0.2" max="3" step="0.1" value="1.0" data-key="solarWindMult">
        </div>
        <div class="param-slider-group">
          <div class="param-header">
            <span>⏱️ Master Time Multiplier</span>
            <span id="txtParam4">1.0x</span>
          </div>
          <input type="range" id="sliderParam4" min="0.1" max="10" step="0.1" value="1.0" data-key="simSpeed">
        </div>
      `;
    }
  }

  bindEvents() {
    // Module selector tabs (exclude dedicated AI Studio button which has no data-module)
    const moduleTabs = this.container.querySelectorAll('.module-tab');
    moduleTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        if (tab.id === 'btnAITrackTab') {
          this.openAITrackModal();
          return;
        }
        const moduleId = tab.getAttribute('data-module');
        if (!moduleId || moduleId === this.activeModule) return;
        this.switchModule(moduleId);
      });
    });

    // AI Studio modal events
    const aiModal = this.container.querySelector('#aiTrackModal');
    const btnCloseAI = this.container.querySelector('#btnCloseAIModal');
    if (btnCloseAI) {
      btnCloseAI.addEventListener('click', () => this.closeAITrackModal());
    }
    if (aiModal) {
      aiModal.addEventListener('click', (e) => {
        if (e.target === aiModal && !this.aiGenerating) {
          this.closeAITrackModal();
        }
      });
    }

    const aiChips = this.container.querySelectorAll('.ai-chip');
    const aiPromptInput = this.container.querySelector('#aiPromptInput');
    aiChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const prompt = chip.getAttribute('data-prompt') || '';
        if (aiPromptInput) {
          aiPromptInput.value = prompt;
          aiPromptInput.focus();
        }
      });
    });

    const btnAIGen = this.container.querySelector('#btnAIGenerate');
    if (btnAIGen) {
      btnAIGen.addEventListener('click', () => {
        const prompt = aiPromptInput ? aiPromptInput.value.trim() : '';
        if (!prompt) {
          this.setAIError('Please describe a scientific concept first.');
          return;
        }
        this.setAIError('');
        if (this.onAIGenerate) {
          this.onAIGenerate(prompt);
        }
      });
    }

    // Take Control buttons (top bar + presentation banner)
    const handleTakeControl = () => {
      if (this.onAITrackTakeControl) this.onAITrackTakeControl();
    };
    const btnTakeCtrl = this.container.querySelector('#btnTakeControl');
    if (btnTakeCtrl) btnTakeCtrl.addEventListener('click', handleTakeControl);
    const btnBannerTakeCtrl = this.container.querySelector('#btnBannerTakeControl');
    if (btnBannerTakeCtrl) btnBannerTakeCtrl.addEventListener('click', handleTakeControl);

    // VFX Quality pills & Bloom toggle
    const vfxPills = this.container.querySelectorAll('.vfx-pill[data-vfx]');
    vfxPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const q = pill.getAttribute('data-vfx');
        if (!q) return;
        this.setVFXQuality(q);
        if (this.onVFXQualityChange) this.onVFXQualityChange(q);
      });
    });

    const btnBloom = this.container.querySelector('#btnToggleBloom');
    if (btnBloom) {
      btnBloom.addEventListener('click', () => {
        this.bloomEnabled = !this.bloomEnabled;
        btnBloom.classList.toggle('active', this.bloomEnabled);
        if (this.onBloomToggle) this.onBloomToggle(this.bloomEnabled);
      });
    }

    this.renderAISavedTracksList();

    // Play / Pause live simulation
    const btnPause = this.container.querySelector('#btnSimPause');
    if (btnPause) {
      btnPause.addEventListener('click', () => {
        this.togglePause();
      });
    }

    // Speed multiplier buttons
    const speedBtns = this.container.querySelectorAll('.btn-speed');
    speedBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const speed = parseFloat(btn.getAttribute('data-speed'));
        this.currentSpeed = speed;
        this.isPaused = false;
        speedBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const btnPause = this.container.querySelector('#btnSimPause');
        if (btnPause) btnPause.classList.remove('active');
        const txt = this.container.querySelector('#txtSimPause');
        if (txt) txt.textContent = '⏸';

        if (this.onParamChange) {
          this.onParamChange('simSpeed', speed);
        }
      });
    });

    // Labels toggle
    const btnLabels = this.container.querySelector('#btnToggleLabels');
    if (btnLabels) {
      btnLabels.addEventListener('click', () => {
        this.toggleLabels();
      });
    }

    // Help Modal toggle
    const btnHelp = this.container.querySelector('#btnToggleHelp');
    const modal = this.container.querySelector('#helpModal');
    const btnCloseHelp = this.container.querySelector('#btnCloseHelp');

    if (btnHelp && modal) {
      btnHelp.addEventListener('click', () => {
        this.showHelpModal = !this.showHelpModal;
        modal.classList.toggle('open', this.showHelpModal);
      });
    }

    if (btnCloseHelp && modal) {
      btnCloseHelp.addEventListener('click', () => {
        this.showHelpModal = false;
        modal.classList.remove('open');
      });
    }

    // Remote Modal toggle & Copy
    const btnShowRemote = this.container.querySelector('#btnShowRemoteModal');
    const remoteModal = this.container.querySelector('#remoteModal');
    const btnCloseRemote = this.container.querySelector('#btnCloseRemote');
    const btnCopyRemoteUrl = this.container.querySelector('#btnCopyRemoteUrl');

    if (btnShowRemote && remoteModal) {
      btnShowRemote.addEventListener('click', () => {
        this.showRemoteModal = !this.showRemoteModal;
        remoteModal.classList.toggle('open', this.showRemoteModal);
      });
    }

    if (btnCloseRemote && remoteModal) {
      btnCloseRemote.addEventListener('click', () => {
        this.showRemoteModal = false;
        remoteModal.classList.remove('open');
      });
    }

    if (btnCopyRemoteUrl) {
      btnCopyRemoteUrl.addEventListener('click', () => {
        const txt = this.container.querySelector('#txtRemoteUrl');
        if (txt) {
          navigator.clipboard?.writeText(txt.value).catch(() => {});
          btnCopyRemoteUrl.textContent = '✅ Copied!';
          setTimeout(() => {
            btnCopyRemoteUrl.textContent = '📋 Copy';
          }, 2000);
        }
      });
    }

    // Stage navigation buttons
    const stageBtns = this.container.querySelectorAll('.stage-tab-btn');
    stageBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const stageIdx = parseInt(btn.getAttribute('data-stage'), 10);
        this.setActiveStage(stageIdx);
        if (this.onStageSelect) this.onStageSelect(stageIdx);
      });
    });

    // 360° Camera side preset buttons
    const angleBtns = this.container.querySelectorAll('.btn-angle');
    angleBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const side = btn.getAttribute('data-side');
        if (this.onCameraSide) this.onCameraSide(side);
      });
    });

    // Auto Spin Toggle
    const btnAutoSpin = this.container.querySelector('#btnAutoSpin');
    if (btnAutoSpin) {
      btnAutoSpin.addEventListener('click', () => {
        this.autoRotate360 = !this.autoRotate360;
        btnAutoSpin.classList.toggle('active', this.autoRotate360);
        if (this.onParamChange) this.onParamChange('autoRotate360', this.autoRotate360);
      });
    }

    // Cutaway Toggle
    const btnCutaway = this.container.querySelector('#btnCutaway');
    if (btnCutaway) {
      btnCutaway.addEventListener('click', () => {
        this.crossSectionView = !this.crossSectionView;
        btnCutaway.classList.toggle('active', this.crossSectionView);
        if (this.onParamChange) this.onParamChange('crossSectionView', this.crossSectionView);
      });
    }

    // Detach 3D Gizmo Button (X)
    const btnDetachGizmo = this.container.querySelector('#btnDetachGizmo');
    if (btnDetachGizmo) {
      btnDetachGizmo.addEventListener('click', () => {
        if (this.onDetachGizmo) this.onDetachGizmo();
      });
    }

    // Mouse Pointer Toggle (Space)
    const btnMouse = this.container.querySelector('#btnToggleMouse');
    if (btnMouse) {
      btnMouse.addEventListener('click', () => {
        if (this.onToggleMouse) {
          const enabled = this.onToggleMouse();
          this.setMouseState(enabled);
        }
      });
    }

    // Collapsible Camera Angles Panel & Top Toggle
    const btnCollapseAngles = this.container.querySelector('#btnCollapseAngles');
    const anglesBar = this.container.querySelector('#hudCameraAnglesBar');
    const toggleAngle = () => {
      if (!anglesBar) return;
      anglesBar.classList.toggle('collapsed');
      const arrow = btnCollapseAngles ? btnCollapseAngles.querySelector('.collapse-icon') : null;
      if (arrow) arrow.textContent = anglesBar.classList.contains('collapsed') ? '▼' : '▲';
    };
    if (btnCollapseAngles) btnCollapseAngles.addEventListener('click', toggleAngle);
    const btnTopAngleToggle = this.container.querySelector('#btnTopAngleToggle');
    if (btnTopAngleToggle) btnTopAngleToggle.addEventListener('click', toggleAngle);

    // Collapsible Simulation Controls Panel & Top Toggle
    const btnCollapseControls = this.container.querySelector('#btnCollapseControls');
    const controlsPanel = this.container.querySelector('#hudControlsPanel');
    const toggleControls = () => {
      if (!controlsPanel) return;
      controlsPanel.classList.toggle('collapsed');
      const arrow = btnCollapseControls ? btnCollapseControls.querySelector('.collapse-icon') : null;
      if (arrow) arrow.textContent = controlsPanel.classList.contains('collapsed') ? '▼' : '▲';
    };
    if (btnCollapseControls) btnCollapseControls.addEventListener('click', toggleControls);
    const btnTopControlsToggle = this.container.querySelector('#btnTopControlsToggle');
    if (btnTopControlsToggle) btnTopControlsToggle.addEventListener('click', toggleControls);

    // Enter VR button
    const btnVR = this.container.querySelector('#btnEnterVR');
    if (btnVR) {
      btnVR.addEventListener('click', () => {
        if (this.onEnterVR) this.onEnterVR();
      });
    }

    // Dual Screen VR button
    const btnDualVR = this.container.querySelector('#btnDualVR');
    if (btnDualVR) {
      btnDualVR.addEventListener('click', () => {
        if (this.onToggleDualVR) {
          const isDual = this.onToggleDualVR();
          this.setDualVRState(isDual);
        }
      });
    }

    // Tour toggle
    const btnTour = this.container.querySelector('#btnToggleTour');
    if (btnTour) {
      btnTour.addEventListener('click', () => {
        if (this.onToggleTour) this.onToggleTour();
      });
    }

    // Reset camera
    const btnReset = this.container.querySelector('#btnResetCam');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        if (this.onResetCamera) this.onResetCamera();
      });
    }

    // Audio toggle
    const btnAudio = this.container.querySelector('#btnToggleAudio');
    if (btnAudio) {
      btnAudio.addEventListener('click', () => {
        if (this.onToggleAudio) {
          const isMuted = this.onToggleAudio();
          this.container.querySelector('#audioIcon').textContent = isMuted ? '🔇' : '🔊';
        }
      });
    }

    // Science panel toggle
    const btnSci = this.container.querySelector('#btnToggleScience');
    if (btnSci) {
      btnSci.addEventListener('click', () => {
        if (this.onToggleScience) this.onToggleScience();
      });
    }

    // Parameter sliders
    this.bindParamSliders();
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    const btnPause = this.container.querySelector('#btnSimPause');
    if (btnPause) btnPause.classList.toggle('active', this.isPaused);
    const txt = this.container.querySelector('#txtSimPause');
    if (txt) txt.textContent = this.isPaused ? '▶' : '⏸';
    if (this.onParamChange) {
      this.onParamChange('simSpeed', this.isPaused ? 0.0 : this.currentSpeed);
    }
  }

  toggleLabels() {
    this.showLabels = !this.showLabels;
    const btnLabels = this.container.querySelector('#btnToggleLabels');
    if (btnLabels) btnLabels.classList.toggle('active', this.showLabels);
    if (this.onToggleLabels) {
      this.onToggleLabels(this.showLabels);
    }
  }

  toggleHelpModal() {
    this.showHelpModal = !this.showHelpModal;
    const modal = this.container.querySelector('#helpModal');
    if (modal) modal.classList.toggle('open', this.showHelpModal);
  }

  setMouseState(enabled) {
    this.isMouseEnabled = Boolean(enabled);
    const btn = this.container.querySelector('#btnToggleMouse');
    const txt = this.container.querySelector('#mouseBtnText');
    const icon = this.container.querySelector('#mouseIcon');
    if (!btn || !txt) return;

    if (this.isMouseEnabled) {
      btn.classList.add('mouse-active');
      btn.classList.remove('mouse-inactive');
      txt.textContent = 'MOUSE: ON';
      if (icon) icon.textContent = '🖱️';
      btn.title = 'Toggle Mouse Pointer OFF (Space)';
    } else {
      btn.classList.remove('mouse-active');
      btn.classList.add('mouse-inactive');
      txt.textContent = 'MOUSE: OFF';
      if (icon) icon.textContent = '🚫';
      btn.title = 'Toggle Mouse Pointer ON (Space)';
    }
  }

  setGizmoActive(isActive) {
    this.isGizmoActive = Boolean(isActive);
    const btn = this.container.querySelector('#btnDetachGizmo');
    if (btn) {
      btn.style.display = this.isGizmoActive ? 'inline-flex' : 'none';
    }
  }

  bindParamSliders() {
    for (let i = 1; i <= 4; i++) {
      const slider = this.container.querySelector(`#sliderParam${i}`);
      const txt = this.container.querySelector(`#txtParam${i}`);
      if (slider && txt) {
        slider.addEventListener('input', (e) => {
          const val = parseFloat(e.target.value);
          const key = slider.getAttribute('data-key');
          const unit = slider.getAttribute('data-unit');
          if (this.isAITrackActive() || unit !== null) {
            txt.textContent = this.formatAIParamValue(val, unit || '');
          } else if (key === 'heartRateBPM') {
            txt.textContent = `${Math.round(val)} BPM`;
          } else {
            txt.textContent = `${val.toFixed(1)}x`;
          }
          if (this.onParamChange) this.onParamChange(key, val);
        });
      }
    }
  }

  formatAIParamValue(val, unit = '') {
    const num = Number(val);
    if (!Number.isFinite(num)) return String(val ?? '');
    const rounded = Math.abs(num) >= 10 || Number.isInteger(num)
      ? Math.round(num * 10) / 10
      : Number(num.toFixed(2));
    return unit ? `${rounded}${unit === 'x' || unit === '%' ? '' : ' '}${unit}` : `${rounded}x`;
  }

  setVFXQuality(preset = 'ultra') {
    this.vfxQuality = preset;
    this.container.querySelectorAll('.vfx-pill[data-vfx]').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-vfx') === preset);
    });
  }

  openAITrackModal(prefillPrompt = null) {
    this.showAITrackModal = true;
    const modal = this.container.querySelector('#aiTrackModal');
    if (modal) modal.classList.add('open');
    const input = this.container.querySelector('#aiPromptInput');
    if (input) {
      if (typeof prefillPrompt === 'string' && prefillPrompt.trim()) {
        input.value = prefillPrompt.trim();
      }
      setTimeout(() => input.focus(), 60);
    }
    this.renderAISavedTracksList();
  }

  closeAITrackModal() {
    this.showAITrackModal = false;
    const modal = this.container.querySelector('#aiTrackModal');
    if (modal) modal.classList.remove('open');
  }

  setAIHealth(data = {}) {
    const qwen = data.qwen || { ok: data.ok ?? null, label: data.label || 'Qwen status unavailable' };
    const obsidian = data.obsidian || { ok: null, label: 'Obsidian status unavailable' };
    this.aiHealth = { ok: Boolean(data.ok), qwen, obsidian };
    const qwenPill = this.container.querySelector('#aiQwenPill');
    const obsidianPill = this.container.querySelector('#aiObsidianPill');
    [[qwenPill, qwen], [obsidianPill, obsidian]].forEach(([pill, status]) => {
      if (!pill) return;
      pill.textContent = status.label || 'Status unavailable';
      pill.classList.toggle('online', status.ok === true || status.online === true);
      pill.classList.toggle('offline', status.ok === false || status.online === false);
    });
  }

  setAIGenerating(isGenerating, title = '🚀 Generating 3D simulation pipeline…') {
    this.aiGenerating = Boolean(isGenerating);
    const block = this.container.querySelector('#aiProgressBlock');
    const titleEl = this.container.querySelector('#aiProgressTitle');
    const btn = this.container.querySelector('#btnAIGenerate');
    if (block) block.style.display = this.aiGenerating ? 'block' : 'none';
    if (titleEl) titleEl.textContent = title;
    if (btn) {
      btn.disabled = this.aiGenerating;
      btn.textContent = this.aiGenerating ? '⏳ Generating AI Track…' : '🚀 Generate AI Track';
    }
  }

  setAIStreamStats({ elapsedSeconds = 0, tokensPerSecond = 0 } = {}) {
    const stats = this.container.querySelector('#aiStreamStats');
    if (!stats) return;
    const totalSeconds = Math.max(0, Math.floor(Number(elapsedSeconds) || 0));
    const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
    const secs = String(totalSeconds % 60).padStart(2, '0');
    const rate = Math.max(0, Math.round(Number(tokensPerSecond) || 0));
    stats.textContent = `Elapsed ${mins}:${secs} · ~${rate} tok/s`;
  }

  setAIStep(step) {
    this.aiStep = Number(step) || 0;
    this.container.querySelectorAll('#aiProgressSteps .ai-step').forEach((el) => {
      const s = Number(el.getAttribute('data-step'));
      el.classList.toggle('active', s === this.aiStep);
      el.classList.toggle('done', s < this.aiStep);
    });
  }

  setAIError(msg = '') {
    this.aiError = msg || '';
    const el = this.container.querySelector('#aiErrorBlock');
    if (el) {
      el.textContent = this.aiError;
      el.style.display = this.aiError ? 'block' : 'none';
    }
  }

  setAISavedTracks(tracks = []) {
    this.aiSavedTracks = Array.isArray(tracks) ? tracks : [];
    const countEl = this.container.querySelector('#aiSavedCount');
    if (countEl) countEl.textContent = `${this.aiSavedTracks.length} track${this.aiSavedTracks.length === 1 ? '' : 's'}`;
    this.renderAISavedTracksList();
  }

  renderAISavedTracksList() {
    const listEl = this.container.querySelector('#aiSavedTracksList');
    if (!listEl) return;
    if (!this.aiSavedTracks.length) {
      listEl.innerHTML = `<div style="font-size:12px;color:#64748b;padding:10px;text-align:center;border:1px dashed rgba(148,163,184,0.2);border-radius:10px;">No saved AI tracks yet — enter a prompt above or launch one!</div>`;
      return;
    }

    listEl.innerHTML = this.aiSavedTracks.map((t) => `
      <button type="button" class="ai-saved-item" data-track-id="${t.id}">
        <div class="ai-saved-header">
          <span class="ai-saved-title">${t.icon || '✨'} ${t.title || t.id}</span>
          <span class="ai-saved-meta">${t.stageCount ? `${t.stageCount} stages` : 'AI 3D'} · Launch ↗</span>
        </div>
        ${t.tagline ? `<div style="font-size:11px;color:#94a3b8;line-height:1.35;">${t.tagline}</div>` : ''}
      </button>
    `).join('');

    listEl.querySelectorAll('.ai-saved-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const trackId = btn.getAttribute('data-track-id');
        if (trackId && this.onAITrackSelect) {
          this.closeAITrackModal();
          this.onAITrackSelect(trackId);
        }
      });
    });
  }

  setAIPresentationMode(isActive) {
    this.aiPresentationActive = Boolean(isActive);
    const btn = this.container.querySelector('#btnTakeControl');
    if (btn) btn.style.display = this.aiPresentationActive ? 'inline-flex' : 'none';
    const banner = this.container.querySelector('#aiNarrationBanner');
    if (banner) banner.classList.toggle('visible', this.aiPresentationActive);
  }

  updateNarrationBanner({ stageIndex = 0, totalStages = 1, text = '', active = true } = {}) {
    this.aiNarrationStage = stageIndex + 1;
    this.aiNarrationTotal = totalStages;
    this.aiNarrationText = text || '';
    const counter = this.container.querySelector('#aiBannerStageCounter');
    if (counter) counter.textContent = `${this.aiNarrationStage}/${Math.max(1, totalStages)}`;
    const textEl = this.container.querySelector('#aiBannerNarrationText');
    if (textEl) textEl.textContent = this.aiNarrationText || 'Exploring stage…';
    const fill = this.container.querySelector('#aiNarrationProgressFill');
    if (fill) {
      const pct = Math.min(100, Math.round((this.aiNarrationStage / Math.max(1, totalStages)) * 100));
      fill.style.width = `${pct}%`;
    }
    this.setAIPresentationMode(active);
  }

  switchModule(moduleId) {
    this.activeModule = moduleId;
    this.currentStageIndex = 0;
    this.render();
    this.bindEvents();
    if (this.onModuleSwitch) return this.onModuleSwitch(moduleId);
  }

  setActiveStage(stageIndex) {
    this.currentStageIndex = stageIndex;
    const stageBtns = this.container.querySelectorAll('.stage-tab-btn');
    stageBtns.forEach((btn, idx) => {
      btn.classList.toggle('active', idx === stageIndex);
    });

    const ticker = this.container.querySelector('#telemetryTicker');
    if (ticker) {
      ticker.innerHTML = this.renderTelemetryTicker();
    }
  }

  setVRState(isVR) {
    this.isVRPresenting = Boolean(isVR);
    const btn = this.container.querySelector('#btnEnterVR');
    const txt = this.container.querySelector('#enterVRText');
    if (btn) {
      btn.classList.toggle('active', this.isVRPresenting);
      btn.title = this.isVRPresenting ? 'Exit WebXR Immersive VR' : 'Enter WebXR Immersive VR (Meta Quest / Mobile)';
    }
    if (txt) {
      txt.textContent = this.isVRPresenting ? 'EXIT VR' : 'ENTER VR';
    }
  }

  setDualVRState(isDual) {
    this.isDualVR = Boolean(isDual);
    const btn = this.container.querySelector('#btnDualVR');
    const txt = this.container.querySelector('#dualVRText');
    if (btn) btn.classList.toggle('active', this.isDualVR);
    if (txt) txt.textContent = this.isDualVR ? 'EXIT VR' : 'DUAL SCREEN VR';
  }

  setTourState(isPlaying) {
    this.isTourPlaying = isPlaying;
    const label = this.container.querySelector('#tourBtnText');
    if (label) {
      label.textContent = isPlaying ? 'ON · 3D MENU OFF' : 'TOUR (A)';
    }
  }
}
