import { MODULE_REGISTRY, MODULE_ORDER } from '../data/moduleRegistry.js';

const SVG_ICONS = {
  lab: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v5.4a2 2 0 0 1-.45 1.26L4.6 15.8A2.8 2.8 0 0 0 6.76 20.5h10.48a2.8 2.8 0 0 0 2.16-4.7l-4.95-6.14A2 2 0 0 1 14 8.4V3"/><path d="M7.2 14.5h9.6"/></svg>`,
  spark: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.9L19 10l-5.1 2.1L12 17l-1.9-4.9L5 10l5.1-2.1L12 3z"/><path d="M19 3v3"/><path d="M20.5 4.5h-3"/><path d="M5 18v3"/><path d="M6.5 19.5h-3"/></svg>`,
  play: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4" fill="currentColor" opacity="0.22"/><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`,
  solar: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="4.5"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-24 12 12)"/><circle cx="19.2" cy="9" r="1.3" fill="currentColor"/></svg>`,
  photosynthesis: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`,
  reproduction: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M7 4c4 2 6 5 10 8"/><path d="M17 4c-4 2-6 5-10 8"/><path d="M7 12c4 2 6 5 10 8"/><path d="M17 12c-4 2-6 5-10 8"/><line x1="9" y1="6" x2="15" y2="6"/><line x1="9" y1="18" x2="15" y2="18"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M5 12h3l2-3 2 6 2-3h5"/></svg>`,
  snake: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17c0-3 2.5-4.5 5-4.5s4 2 6.5 2 4.5-1.5 4.5-4.5S17.5 5 14 5c-2.5 0-4.2 1.4-4.2 3.4 0 1.8 1.5 3.1 3.4 3.1"/><circle cx="15.5" cy="7.5" r="0.8" fill="currentColor"/><path d="M9.8 8.4 7.5 7.2M9.8 8.4 7.8 9.9"/></svg>`
};

const QUICK_AI_IDEAS = [
  'How neurons fire an action potential across a synapse',
  'DNA double helix replication & RNA transcription',
  'Black hole accretion disk & gravitational lensing',
  'CRISPR-Cas9 molecular gene editing inside a cell'
];

/**
 * Spatial Observatory Landing Overlay for "Science Explorer 3D".
 * Integrates:
 *  - Volumetric radial light shafts + pointer-parallax star constellation canvas
 *  - BorderGlow cursor-angle conic masks + subtle 3D parallax card tilt
 *  - Direct AI Track quick-launch prompt bar + curated built-in science tracks
 */
export class WelcomeScreen {
  constructor(options = {}) {
    this.stageCounts = options.stageCounts || {};
    this.activeModule = options.activeModule || 'solar';
    this.onEnter = options.onEnter || (() => {});
    this.onSelectModule = options.onSelectModule || (() => {});
    this.onStartTour = options.onStartTour || (() => {});
    this.onLaunchAIStudio = options.onLaunchAIStudio || (() => {});

    this.isVisible = false;
    this.isClosing = false;
    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.rafId = null;
    this.particles = [];
    this.pointer = { x: 0.5, y: 0.35, targetX: 0.5, targetY: 0.35 };
    this.reducedMotion = Boolean(
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    this._onResize = () => this.resizeCanvas();
    this._onPointerMove = (e) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      this.pointer.targetX = e.clientX / w;
      this.pointer.targetY = e.clientY / h;
    };
    this._onKeyDown = (e) => {
      if (!this.isVisible || this.isClosing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        this.dismiss(() => this.onEnter(this.activeModule));
      } else if (e.key === 'Enter') {
        const activeEl = document.activeElement;
        if (activeEl && activeEl.closest && activeEl.closest('#vrTeachWelcome input, #vrTeachWelcome button')) {
          return;
        }
        e.preventDefault();
        this.dismiss(() => this.onEnter(this.activeModule));
      }
    };

    this.show();
  }

  /** Build module cards from MODULE_ORDER / MODULE_REGISTRY (excluding dynamic AI tracks). */
  getBuiltInModules() {
    return MODULE_ORDER
      .map((id) => MODULE_REGISTRY[id])
      .filter((mod) => mod && !mod.isAITrack);
  }

  /** Mount and display the welcome overlay. */
  show() {
    if (this.root) return;
    this.isClosing = false;
    this.isVisible = true;

    const modules = this.getBuiltInModules();
    const totalStages = modules.reduce((sum, mod) => sum + (this.stageCounts[mod.id] || 0), 0);

    const section = document.createElement('section');
    section.id = 'vrTeachWelcome';
    section.className = 'welcome-overlay';
    section.setAttribute('role', 'dialog');
    section.setAttribute('aria-modal', 'true');
    section.setAttribute('aria-labelledby', 'welcomeHeroTitle');

    section.innerHTML = `
      <canvas class="welcome-bg-canvas" aria-hidden="true"></canvas>
      <div class="welcome-aurora welcome-aurora-1" aria-hidden="true"></div>
      <div class="welcome-aurora welcome-aurora-2" aria-hidden="true"></div>
      <div class="welcome-aurora welcome-aurora-3" aria-hidden="true"></div>
      <div class="welcome-grid-bg" aria-hidden="true"></div>

      <div class="welcome-inner">
        <header class="welcome-hero">
          <div class="welcome-emblem" aria-hidden="true">
            <div class="welcome-orbit-ring ring-1"><span class="welcome-orbit-node"></span></div>
            <div class="welcome-orbit-ring ring-2"><span class="welcome-orbit-node"></span></div>
            <div class="welcome-orbit-ring ring-3"></div>
            <div class="welcome-emblem-core">
              <svg viewBox="0 0 64 64" width="44" height="44" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="sciExpCoreGrad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#38bdf8"/>
                    <stop offset="52%" stop-color="#818cf8"/>
                    <stop offset="100%" stop-color="#f43f5e"/>
                  </linearGradient>
                </defs>
                <ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(-32 32 32)" stroke="url(#sciExpCoreGrad)" stroke-width="2.2" opacity="0.9"/>
                <ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(32 32 32)" stroke="url(#sciExpCoreGrad)" stroke-width="2.2" opacity="0.72"/>
                <circle cx="32" cy="32" r="7" fill="url(#sciExpCoreGrad)"/>
                <circle cx="32" cy="32" r="3" fill="#f8fafc"/>
              </svg>
            </div>
          </div>

          <div class="welcome-status-pill">
            <span class="welcome-badge-dot" aria-hidden="true"></span>
            <span>SPATIAL 3D LABORATORY · ${modules.length} MODULES · ${totalStages} REAL-TIME STAGES</span>
          </div>

          <h1 class="welcome-title" id="welcomeHeroTitle">
            Science Explorer 3D
          </h1>

          <p class="welcome-subtitle">
            Photorealistic GLSL shaders, physically-based reflections, HDR bloom VFX, and dynamic AI-synthesized 3D simulations — running live on your GPU.
          </p>

          <div class="welcome-actions">
            <button type="button" class="welcome-cta-primary" id="welcomeBtnEnter">
              <span class="welcome-cta-sheen" aria-hidden="true"></span>
              <span class="welcome-cta-icon" aria-hidden="true">${SVG_ICONS.lab}</span>
              <span>Launch Observatory</span>
              <span class="welcome-cta-arrow" aria-hidden="true">${SVG_ICONS.arrow}</span>
            </button>
            <button type="button" class="welcome-cta-secondary" id="welcomeBtnTour">
              <span class="welcome-cta-icon" aria-hidden="true">${SVG_ICONS.play}</span>
              <span>Guided Tour</span>
            </button>
            <button type="button" class="welcome-cta-ai" id="welcomeBtnAIStudio">
              <span class="welcome-cta-icon" aria-hidden="true">${SVG_ICONS.spark}</span>
              <span>AI Track</span>
            </button>
          </div>

          <!-- Inline AI Track Quick-Launch Prompt Bar -->
          <form class="welcome-ai-dock" id="welcomeAIDockForm" autocomplete="off">
            <div class="welcome-ai-dock-row">
              <span class="welcome-ai-dock-icon" aria-hidden="true">${SVG_ICONS.spark}</span>
              <input
                type="text"
                id="welcomeAIPromptInput"
                class="welcome-ai-dock-input"
                placeholder="Describe any scientific phenomenon to synthesize in 3D…"
                aria-label="Describe any scientific phenomenon to synthesize in 3D"
              />
              <button type="submit" class="welcome-ai-dock-submit">
                <span>Create AI Track</span>
                ${SVG_ICONS.arrow}
              </button>
            </div>
            <div class="welcome-ai-chips" aria-label="Sample AI simulation ideas">
              ${QUICK_AI_IDEAS.map((idea) => `
                <button type="button" class="welcome-ai-chip" data-idea="${idea.replace(/"/g, '&quot;')}">${idea}</button>
              `).join('')}
            </div>
          </form>
        </header>

        <section class="welcome-tracks-section" aria-label="Interactive 3D simulation modules">
          <div class="welcome-tracks-grid">
            ${modules.map((mod, idx) => this.renderTrackCard(mod, idx)).join('')}
          </div>
        </section>

        <footer class="welcome-footer">
          <span class="welcome-chip">HDR UnrealBloom + ACES Filmic</span>
          <span class="welcome-chip">Procedural GLSL Shaders</span>
          <span class="welcome-chip">PMREM Environment Lighting</span>
          <span class="welcome-chip">Qwen AI 3D Synthesis</span>
          <span class="welcome-hint">Press <kbd>Enter</kbd> to enter</span>
        </footer>
      </div>
    `;

    document.body.appendChild(section);
    this.root = section;
    this.canvas = section.querySelector('.welcome-bg-canvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;

    this.bindEvents();
    this.initParticles();

    requestAnimationFrame(() => {
      if (this.root) this.root.classList.add('is-ready');
      const enterBtn = this.root && this.root.querySelector('#welcomeBtnEnter');
      if (enterBtn) enterBtn.focus({ preventScroll: true });
    });
  }

  renderTrackCard(mod, idx) {
    const count = this.stageCounts[mod.id];
    const countLabel = Number.isFinite(count) && count > 0 ? `${count} STAGES` : 'INTERACTIVE';
    const isDefault = mod.id === this.activeModule;
    const svg = SVG_ICONS[mod.id] || SVG_ICONS.lab;
    return `
      <button
        type="button"
        class="welcome-track-card ${isDefault ? 'is-featured' : ''}"
        data-module="${mod.id}"
        style="--card-accent: ${mod.colorTheme}; --card-grad-start: ${mod.gradientStart}; --card-grad-end: ${mod.gradientEnd}; --stagger-i: ${idx};"
      >
        <div class="welcome-card-surface">
          <span class="welcome-card-edge" aria-hidden="true"></span>
          <span class="welcome-card-glow" aria-hidden="true"></span>
          <div class="welcome-card-top">
            <span class="welcome-card-icon" aria-hidden="true">${svg}</span>
            <span class="welcome-card-count">${countLabel}</span>
          </div>
          <div class="welcome-card-title">${mod.name}</div>
          <div class="welcome-card-desc">${mod.brandTagline}</div>
          <div class="welcome-card-footer">
            <span>Open Module</span>
            <span class="welcome-card-arrow" aria-hidden="true">${SVG_ICONS.arrow}</span>
          </div>
        </div>
      </button>
    `;
  }

  bindEvents() {
    if (!this.root) return;

    const btnEnter = this.root.querySelector('#welcomeBtnEnter');
    if (btnEnter) {
      btnEnter.addEventListener('click', () => {
        this.dismiss(() => this.onEnter(this.activeModule));
      });
    }

    const btnTour = this.root.querySelector('#welcomeBtnTour');
    if (btnTour) {
      btnTour.addEventListener('click', () => {
        this.dismiss(() => this.onStartTour());
      });
    }

    const btnAI = this.root.querySelector('#welcomeBtnAIStudio');
    if (btnAI) {
      btnAI.addEventListener('click', () => {
        this.dismiss(() => this.onLaunchAIStudio(''));
      });
    }

    const aiForm = this.root.querySelector('#welcomeAIDockForm');
    const aiInput = this.root.querySelector('#welcomeAIPromptInput');
    if (aiForm && aiInput) {
      aiForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const prompt = aiInput.value.trim();
        this.dismiss(() => this.onLaunchAIStudio(prompt, Boolean(prompt)));
      });
    }

    this.root.querySelectorAll('.welcome-ai-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const idea = chip.getAttribute('data-idea') || '';
        if (aiInput) {
          aiInput.value = idea;
          aiInput.focus();
        }
      });
    });

    // BorderGlow cursor angle + edge proximity + subtle 3D parallax tilt on child surface
    const cards = this.root.querySelectorAll('.welcome-track-card');
    cards.forEach((card) => {
      const surface = card.querySelector('.welcome-card-surface');
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const w = Math.max(1, rect.width);
        const h = Math.max(1, rect.height);
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const mx = (x / w) * 100;
        const my = (y / h) * 100;

        // Cursor angle + edge proximity math (from BorderGlow)
        const cx = w * 0.5;
        const cy = h * 0.5;
        const dx = x - cx;
        const dy = y - cy;
        let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        if (deg < 0) deg += 360;
        const kx = dx !== 0 ? cx / Math.abs(dx) : Infinity;
        const ky = dy !== 0 ? cy / Math.abs(dy) : Infinity;
        const edge = Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);

        card.style.setProperty('--mx', `${mx.toFixed(1)}%`);
        card.style.setProperty('--my', `${my.toFixed(1)}%`);
        card.style.setProperty('--cursor-angle', `${deg.toFixed(1)}deg`);
        card.style.setProperty('--edge-proximity', `${(edge * 100).toFixed(1)}`);

        if (surface && !this.reducedMotion) {
          const rx = ((0.5 - y / h) * 6).toFixed(2);
          const ry = ((x / w - 0.5) * 7).toFixed(2);
          surface.style.setProperty('--rx', `${rx}deg`);
          surface.style.setProperty('--ry', `${ry}deg`);
        }
      });

      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--edge-proximity', '0');
        if (surface) {
          surface.style.setProperty('--rx', '0deg');
          surface.style.setProperty('--ry', '0deg');
        }
      });

      card.addEventListener('click', () => {
        const moduleId = card.getAttribute('data-module');
        this.dismiss(() => this.onSelectModule(moduleId));
      });
    });

    window.addEventListener('resize', this._onResize);
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('keydown', this._onKeyDown);
  }

  initParticles() {
    if (!this.canvas || !this.ctx) return;
    this.resizeCanvas();

    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;
    const count = Math.min(84, Math.max(36, Math.floor((width * height) / 20000)));
    const palette = ['#38bdf8', '#818cf8', '#22c55e', '#facc15', '#f43f5e'];

    this.particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.34,
      vy: (Math.random() - 0.5) * 0.34,
      radius: 1.1 + Math.random() * 2.0,
      depth: 0.35 + Math.random() * 0.95,
      alpha: 0.32 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      color: palette[i % palette.length]
    }));

    this.drawCanvasFrame(0);
    if (!this.reducedMotion) {
      const tick = (now) => {
        if (!this.isVisible || this.isClosing) return;
        this.drawCanvasFrame(now * 0.001);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
  }

  resizeCanvas() {
    if (!this.canvas || !this.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  drawCanvasFrame(timeSec) {
    if (!this.ctx) return;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    const ctx = this.ctx;

    this.pointer.x += (this.pointer.targetX - this.pointer.x) * 0.06;
    this.pointer.y += (this.pointer.targetY - this.pointer.y) * 0.06;
    const pxOffset = (this.pointer.x - 0.5) * 32;
    const pyOffset = (this.pointer.y - 0.5) * 22;

    ctx.clearRect(0, 0, w, h);

    // 1. Volumetric light shafts fanning from top-center observatory dome (inspired by LightRays)
    const originX = w * 0.5 - pxOffset * 0.45;
    const originY = -h * 0.14;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rayAngles = [-0.46, -0.24, -0.06, 0.14, 0.34, 0.52];
    rayAngles.forEach((baseAngle, idx) => {
      const sway = this.reducedMotion ? 0 : Math.sin(timeSec * 0.42 + idx * 1.1) * 0.04;
      const angle = Math.PI * 0.5 + baseAngle + sway;
      const reach = Math.max(w, h) * 1.05;
      const spread = 0.08 + (idx % 2) * 0.035;
      const grad = ctx.createRadialGradient(originX, originY, 10, originX, originY, reach);
      const hue = idx % 2 === 0 ? '56, 189, 248' : '129, 140, 248';
      const peakAlpha = this.reducedMotion ? 0.045 : 0.04 + 0.02 * Math.sin(timeSec * 0.9 + idx);
      grad.addColorStop(0, `rgba(${hue}, ${(peakAlpha * 1.6).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(${hue}, ${(peakAlpha * 0.65).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(originX + Math.cos(angle - spread) * reach, originY + Math.sin(angle - spread) * reach);
      ctx.lineTo(originX + Math.cos(angle + spread) * reach, originY + Math.sin(angle + spread) * reach);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();

    // 2. Concentric orbital guide arcs centered behind the hero emblem
    const cx = w * 0.5 - pxOffset * 0.3;
    const cy = h * 0.2 - pyOffset * 0.3;
    const maxArc = Math.min(w, h) * 0.48;
    ctx.save();
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (maxArc * i) / 3, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.075 - i * 0.016})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();

    // 3. Update & connect parallax constellation particles
    for (const p of this.particles) {
      if (!this.reducedMotion) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -20) p.x = w + 20;
        if (p.x > w + 20) p.x = -20;
        if (p.y < -20) p.y = h + 20;
        if (p.y > h + 20) p.y = -20;
      }
      p.renderX = p.x - pxOffset * p.depth;
      p.renderY = p.y - pyOffset * p.depth;
    }

    const linkDist = 135;
    const linkDistSq = linkDist * linkDist;
    ctx.lineWidth = 0.85;
    for (let i = 0; i < this.particles.length; i++) {
      const a = this.particles[i];
      for (let j = i + 1; j < this.particles.length; j++) {
        const b = this.particles[j];
        const dx = a.renderX - b.renderX;
        const dy = a.renderY - b.renderY;
        const distSq = dx * dx + dy * dy;
        if (distSq < linkDistSq) {
          const strength = (1 - Math.sqrt(distSq) / linkDist) * 0.16;
          ctx.strokeStyle = `rgba(148, 163, 184, ${strength.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.renderX, a.renderY);
          ctx.lineTo(b.renderX, b.renderY);
          ctx.stroke();
        }
      }
    }

    for (const p of this.particles) {
      const pulse = this.reducedMotion ? 1 : 0.78 + 0.22 * Math.sin(timeSec * 1.8 + p.phase);
      ctx.globalAlpha = p.alpha * pulse;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.renderX, p.renderY, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Smoothly animate out and clean up all animation/event listeners. */
  dismiss(onDone) {
    if (!this.isVisible || this.isClosing) return;
    this.isClosing = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (typeof onDone === 'function') {
      onDone();
    }

    if (!this.root) {
      this.destroy();
      return;
    }

    this.root.classList.add('is-leaving');
    const cleanup = (e) => {
      if (e && e.target !== this.root) return;
      this.destroy();
    };
    this.root.addEventListener('transitionend', cleanup);
    setTimeout(() => this.destroy(), this.reducedMotion ? 20 : 540);
  }

  /** Immediate hide (e.g., if a WebXR session starts externally). */
  hide() {
    if (!this.isVisible) return;
    this.dismiss();
  }

  destroy() {
    this.isVisible = false;
    this.isClosing = false;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('keydown', this._onKeyDown);

    if (this.root && this.root.parentNode) {
      this.root.parentNode.removeChild(this.root);
    }
    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
  }
}
