import { CONCEPTION_STAGES } from '../data/conceptionStages.js';

/**
 * Scientific Breakdown Panel (Modal / Sidebar)
 * Deep scientific insights, key processes, and real-time telemetry.
 * Supports dynamic stage switching for multi-module architecture.
 */
export class ScientificPanel {
  constructor(container) {
    this.container = container;
    this.isOpen = false;
    this.currentStageIndex = 0;
    this.stages = CONCEPTION_STAGES;

    this.element = document.createElement('div');
    this.element.className = 'scientific-panel';
    this.container.appendChild(this.element);

    this.render();
  }

  /**
   * Switch the active stages array (for module switching)
   */
  setStages(stagesArray) {
    this.stages = stagesArray;
    this.currentStageIndex = 0;
    this.render();
  }

  toggle() {
    this.isOpen = !this.isOpen;
    this.element.classList.toggle('open', this.isOpen);
  }

  showStage(stageIndex) {
    this.currentStageIndex = stageIndex;
    this.render();
  }

  render() {
    const stage = (this.stages && (this.stages[this.currentStageIndex] || this.stages[0])) || null;
    if (!stage) return;

    // Determine section titles based on content
    const hasTimeline = !!stage.timeline;
    const timelineDisplay = hasTimeline 
      ? `&nbsp;•&nbsp; <span style="color:var(--mod-accent, #f43f5e);font-weight:700;">${stage.timeline}</span>` 
      : '';
    const equationHtml = stage.equation
      ? `
        <div class="equation-card">
          <div class="equation-label">Key Scientific Process</div>
          <div class="equation-math">${stage.equation}</div>
        </div>`
      : '';
    const keyPoints = Array.isArray(stage.keyPoints) ? stage.keyPoints : [];
    const telemetryEntries = stage.telemetry && typeof stage.telemetry === 'object' ? Object.entries(stage.telemetry) : [];

    this.element.innerHTML = `
      <div class="panel-header">
        <div class="panel-title-group">
          <span class="panel-icon">${stage.icon || '🔬'}</span>
          <div>
            <h2 class="panel-title">${stage.name || 'Stage'}</h2>
            <div class="panel-subtitle">${stage.subtitle || ''}${timelineDisplay}</div>
          </div>
        </div>
        <button class="panel-close-btn" id="closeSciPanel">✕</button>
      </div>

      <div class="panel-body">
        ${equationHtml}

        <div class="section-title">Scientific Description</div>
        <p class="panel-description">${stage.description || ''}</p>

        ${keyPoints.length > 0 ? `
        <div class="section-title">Key Scientific Facts</div>
        <ul class="keypoints-list">
          ${keyPoints.map(pt => `<li>${pt}</li>`).join('')}
        </ul>` : ''}

        ${telemetryEntries.length > 0 ? `
        <div class="section-title">Real-Time Telemetry</div>
        <div class="telemetry-grid">
          ${telemetryEntries.map(([k, v]) => `
            <div class="telemetry-card">
              <div class="telemetry-label">${k.replace(/([A-Z])/g, ' $1')}</div>
              <div class="telemetry-value">${v}</div>
            </div>
          `).join('')}
        </div>` : ''}
      </div>
    `;

    const closeBtn = this.element.querySelector('#closeSciPanel');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.toggle());
    }
  }
}
