const OVERLAY_STYLES = `
#ai-canvas-overlay {
  --ai-bg: #070b13; --ai-panel: rgba(15, 22, 36, .96); --ai-line: rgba(148,163,184,.16);
  --ai-text: #e5edf8; --ai-muted: #8b9ab0; --ai-accent: #a78bfa; --ai-green: #34d399;
  position: fixed; inset: 0; z-index: 2147483000; display: flex; flex-direction: column;
  color: var(--ai-text); background: radial-gradient(ellipse at 75% -20%, rgba(109,75,186,.2), transparent 46%), var(--ai-bg);
  font: 14px/1.45 Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
#ai-canvas-overlay[hidden] { display: none !important; }
#ai-canvas-overlay *, #ai-canvas-overlay *::before, #ai-canvas-overlay *::after { box-sizing: border-box; }
#ai-canvas-overlay button, #ai-canvas-overlay textarea { font: inherit; }
#ai-canvas-overlay button { color: inherit; cursor: pointer; }
#ai-canvas-overlay .ac-topbar { position: relative; min-height: 0; width: 100%; min-width: 0; flex: 0 0 auto; display: flex; flex-wrap: wrap; align-items: center; align-content: flex-start; gap: 6px; padding: 7px 10px; border-bottom: 1px solid var(--ai-line); background: rgba(8,12,21,.9); overflow: visible; }
#ai-canvas-overlay .ac-back, #ai-canvas-overlay .ac-tool, #ai-canvas-overlay .ac-mode button { border: 1px solid var(--ai-line); border-radius: 9px; background: rgba(255,255,255,.035); padding: 6px 8px; font-size: 11px; white-space: nowrap; }
#ai-canvas-overlay .ac-back:hover, #ai-canvas-overlay .ac-tool:hover, #ai-canvas-overlay .ac-mode button:hover { background: rgba(167,139,250,.12); border-color: rgba(167,139,250,.42); }
#ai-canvas-overlay .ac-brand { display: flex; align-items: center; gap: 7px; min-width: 0; margin-right: 0; }
#ai-canvas-overlay .ac-brand-mark { width: 31px; height: 31px; display: grid; place-items: center; border-radius: 10px; color: #e9ddff; background: linear-gradient(135deg,#7c3aed,#2563eb); font-weight: 800; }
#ai-canvas-overlay .ac-brand-title { font-size: 15px; font-weight: 750; letter-spacing: .01em; }
#ai-canvas-overlay .ac-status { display: flex; align-items: center; gap: 6px; border: 1px solid var(--ai-line); border-radius: 999px; padding: 5px 8px; color: var(--ai-muted); font-size: 10px; white-space: nowrap; }
#ai-canvas-overlay .ac-dot { width: 7px; height: 7px; border-radius: 50%; background: #64748b; box-shadow: 0 0 0 3px rgba(100,116,139,.12); }
#ai-canvas-overlay .ac-status.online .ac-dot { background: var(--ai-green); box-shadow: 0 0 10px rgba(52,211,153,.65); }
#ai-canvas-overlay .ac-status.offline .ac-dot { background: #fb7185; }
#ai-canvas-overlay .ac-sync { display: flex; align-items: center; gap: 5px; color: var(--ai-muted); font-size: 10px; white-space: nowrap; }
#ai-canvas-overlay .ac-sync input { accent-color: #a78bfa; }
#ai-canvas-overlay .ac-spacer { display: none; }
#ai-canvas-overlay .ac-mode { display: flex; gap: 3px; padding: 3px; border: 1px solid var(--ai-line); border-radius: 11px; }
#ai-canvas-overlay .ac-mode button { padding: 5px 9px; border: 0; background: transparent; color: var(--ai-muted); font-size: 11px; }
#ai-canvas-overlay .ac-mode button.active { color: white; background: rgba(167,139,250,.22); }
#ai-canvas-overlay .ac-main { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(280px, 350px) minmax(0, 1fr); }
#ai-canvas-overlay .ac-chat-pane { min-height: 0; display: flex; flex-direction: column; border-right: 1px solid var(--ai-line); background: rgba(11,16,27,.82); }
#ai-canvas-overlay .ac-chat-head { padding: 14px 16px 9px; }
#ai-canvas-overlay .ac-heading { font-weight: 700; font-size: 13px; }
#ai-canvas-overlay .ac-subheading { color: var(--ai-muted); font-size: 11px; margin-top: 3px; }
#ai-canvas-overlay .ac-conversation { flex: 1; min-height: 90px; overflow: auto; padding: 5px 14px 15px; }
#ai-canvas-overlay .ac-empty { padding: 18px 10px; color: var(--ai-muted); text-align: center; font-size: 12px; }
#ai-canvas-overlay .ac-message { margin: 10px 0; padding: 10px 11px; border-radius: 11px; overflow-wrap: anywhere; white-space: pre-wrap; font-size: 12px; }
#ai-canvas-overlay .ac-message.user { background: rgba(124,58,237,.14); border: 1px solid rgba(167,139,250,.2); }
#ai-canvas-overlay .ac-message.notice { color: #b8c6d8; background: rgba(148,163,184,.055); border: 1px solid rgba(148,163,184,.1); }
#ai-canvas-overlay .ac-message.error { color: #fecdd3; background: rgba(190,24,93,.11); border: 1px solid rgba(251,113,133,.22); }
#ai-canvas-overlay .ac-message-actions { margin-top: 8px; }
#ai-canvas-overlay .ac-continue { border: 1px solid rgba(167,139,250,.42); border-radius: 8px; padding: 6px 9px; color: #f0eaff; background: rgba(124,58,237,.2); font-size: 11px; font-weight: 650; }
#ai-canvas-overlay .ac-continue:disabled { opacity: .55; cursor: wait; }
#ai-canvas-overlay .ac-stream { margin: 0 12px 10px; border: 1px solid var(--ai-line); border-radius: 10px; background: rgba(2,6,13,.55); }
#ai-canvas-overlay .ac-stream summary { padding: 8px 10px; color: #cbd5e1; font-size: 11px; cursor: pointer; }
#ai-canvas-overlay .ac-stream pre { max-height: 170px; overflow: auto; margin: 0; padding: 0 10px 10px; color: #a5f3fc; font: 10px/1.5 ui-monospace, SFMono-Regular, Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
#ai-canvas-overlay .ac-starters { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 12px 10px; }
#ai-canvas-overlay .ac-chip { border: 1px solid rgba(148,163,184,.18); border-radius: 999px; padding: 5px 8px; background: rgba(255,255,255,.025); color: #b9c5d7; font-size: 10px; }
#ai-canvas-overlay .ac-chip:hover { border-color: rgba(167,139,250,.48); color: white; }
#ai-canvas-overlay .ac-prompt-wrap { margin: 0 12px 11px; padding: 8px; border: 1px solid rgba(148,163,184,.2); border-radius: 13px; background: rgba(255,255,255,.035); }
#ai-canvas-overlay .ac-prompt { display: block; width: 100%; min-height: 86px; max-height: 180px; resize: vertical; border: 0; outline: none; color: var(--ai-text); background: transparent; font-size: 12px; }
#ai-canvas-overlay .ac-prompt::placeholder { color: #64748b; }
#ai-canvas-overlay .ac-prompt-actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 7px; border-top: 1px solid rgba(148,163,184,.1); color: var(--ai-muted); font-size: 10px; }
#ai-canvas-overlay .ac-send { border: 0; border-radius: 8px; padding: 7px 11px; color: white; background: linear-gradient(135deg,#7c3aed,#4f46e5); font-size: 11px; font-weight: 700; }
#ai-canvas-overlay .ac-send:disabled { opacity: .5; cursor: default; }
#ai-canvas-overlay .ac-stop { border: 1px solid rgba(251,113,133,.28); border-radius: 8px; padding: 6px 9px; color: #fda4af; background: rgba(190,24,93,.1); font-size: 10px; }
#ai-canvas-overlay .ac-saved { margin: 0 12px 12px; border: 1px solid var(--ai-line); border-radius: 10px; background: rgba(255,255,255,.02); }
#ai-canvas-overlay .ac-saved summary { padding: 8px 10px; color: #cbd5e1; font-size: 11px; cursor: pointer; }
#ai-canvas-overlay .ac-saved-list { max-height: 160px; overflow: auto; padding: 0 6px 7px; }
#ai-canvas-overlay .ac-track { display: block; width: 100%; margin: 3px 0; padding: 8px; border: 1px solid transparent; border-radius: 8px; background: transparent; text-align: left; }
#ai-canvas-overlay .ac-track:hover { border-color: var(--ai-line); background: rgba(255,255,255,.04); }
#ai-canvas-overlay .ac-track-title { display: block; color: #e2e8f0; font-size: 11px; font-weight: 650; }
#ai-canvas-overlay .ac-track-meta { display: block; margin-top: 3px; color: var(--ai-muted); font-size: 10px; }
#ai-canvas-overlay .ac-canvas-pane { min-width: 0; min-height: 0; display: flex; flex-direction: column; background: #080c14; }
#ai-canvas-overlay .ac-canvas-toolbar { min-height: 42px; flex: 0 0 auto; display: flex; flex-wrap: wrap; align-items: center; gap: 5px; padding: 5px 8px; border-bottom: 1px solid var(--ai-line); color: var(--ai-muted); font-size: 11px; }
#ai-canvas-overlay .ac-canvas-toolbar [data-role="canvas-label"] { flex: 1 1 150px; min-width: 0; }
#ai-canvas-overlay .ac-runtime { display: none; margin-left: auto; color: #fecdd3; }
#ai-canvas-overlay .ac-runtime.visible { display: inline-flex; align-items: center; gap: 8px; }
#ai-canvas-overlay .ac-fix { border: 1px solid rgba(167,139,250,.38); border-radius: 7px; padding: 5px 8px; color: #e9ddff; background: rgba(124,58,237,.16); font-size: 10px; }
#ai-canvas-overlay .ac-frame-shell { flex: 1; min-height: 0; display: flex; justify-content: center; align-items: stretch; padding: 10px; }
#ai-canvas-overlay .ac-frame-wrap { width: 100%; min-width: 0; min-height: 0; overflow: hidden; border: 1px solid rgba(148,163,184,.18); border-radius: 10px; background: #fff; transition: width .2s ease; }
#ai-canvas-overlay .ac-vr-mirror { display: none; }
#ai-canvas-overlay .ac-frame-shell.mobile .ac-frame-wrap { width: min(390px, 100%); border-radius: 22px; border-color: rgba(148,163,184,.34); box-shadow: 0 20px 60px rgba(0,0,0,.5); }
#ai-canvas-overlay iframe { display: block; width: 100%; height: 100%; border: 0; background: white; }
#ai-canvas-overlay .ac-remote-pair-wrap { position: relative; display: inline-flex; }
#ai-canvas-overlay .ac-remote-popover { position: absolute; top: calc(100% + 7px); left: 0; z-index: 20; width: min(330px, calc(100vw - 24px)); padding: 13px; border: 1px solid rgba(56,189,248,.35); border-radius: 13px; color: var(--ai-text); background: rgba(8,14,25,.98); box-shadow: 0 18px 48px rgba(0,0,0,.6); }
#ai-canvas-overlay .ac-remote-popover[hidden] { display: none; }
#ai-canvas-overlay .ac-remote-heading { margin-bottom: 8px; color: #bae6fd; font-size: 12px; font-weight: 700; }
#ai-canvas-overlay .ac-remote-urls { display: grid; gap: 5px; max-height: 80px; overflow: auto; margin-bottom: 8px; color: var(--ai-muted); font: 10px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace; overflow-wrap: anywhere; }
#ai-canvas-overlay .ac-remote-url-choice { padding: 3px 0; border: 0; color: #94a3b8; background: transparent; text-align: left; font: inherit; overflow-wrap: anywhere; }
#ai-canvas-overlay .ac-remote-url-choice:hover { color: #bae6fd; }
#ai-canvas-overlay .ac-remote-url-row { display: flex; gap: 6px; align-items: center; }
#ai-canvas-overlay .ac-remote-url { min-width: 0; flex: 1; padding: 7px; border: 1px solid rgba(56,189,248,.25); border-radius: 7px; color: #bae6fd; background: rgba(15,23,42,.85); font: 10px ui-monospace, SFMono-Regular, Consolas, monospace; }
#ai-canvas-overlay .ac-remote-copy { flex: 0 0 auto; padding: 7px 8px; border: 0; border-radius: 7px; color: #082f49; background: #38bdf8; font-size: 10px; font-weight: 700; }
#ai-canvas-overlay .ac-remote-qr { display: block; width: 150px; height: 150px; margin: 10px auto 0; padding: 7px; border-radius: 9px; background: white; object-fit: contain; }
#ai-canvas-overlay .ac-remote-empty { color: #fcd34d; font-size: 10px; }
#ai-canvas-overlay .ac-quick-action { flex: 0 0 auto; padding: 5px 7px; border: 1px solid var(--ai-line); border-radius: 7px; color: #dbeafe; background: rgba(255,255,255,.04); font-size: 10px; white-space: nowrap; }
#ai-canvas-overlay .ac-quick-action.active, #ai-canvas-overlay .ac-tool.active { border-color: rgba(56,189,248,.5); color: #bae6fd; background: rgba(14,165,233,.14); }
#ai-canvas-overlay .ac-toast { position: absolute; z-index: 2147483646; left: 50%; bottom: 22px; transform: translateX(-50%); max-width: calc(100% - 32px); padding: 7px 12px; border: 1px solid rgba(148,163,184,.25); border-radius: 999px; color: #e2e8f0; background: rgba(15,23,42,.88); box-shadow: 0 7px 24px rgba(0,0,0,.3); font: 12px/1.4 system-ui,sans-serif; pointer-events: none; transition: opacity .2s ease; }
#ai-canvas-overlay.ac-vr-dual .ac-main { grid-template-columns: minmax(0,1fr); }
#ai-canvas-overlay.ac-vr-dual .ac-main { grid-template-rows: minmax(0,1fr); }
#ai-canvas-overlay.ac-vr-dual .ac-chat-pane { display: none; }
#ai-canvas-overlay.ac-vr-dual .ac-canvas-pane { grid-column: 1; }
#ai-canvas-overlay.ac-vr-dual .ac-frame-shell { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 4px; padding: 4px; background: #000; }
#ai-canvas-overlay.ac-vr-dual .ac-frame-wrap { display: block; width: 100%; border: 0; border-radius: 0; box-shadow: none; }
#ai-canvas-overlay.ac-vr-dual .ac-vr-mirror { pointer-events: none; }
#ai-canvas-overlay.ac-vr-dual.ac-vr-flipped .ac-frame-wrap { transform: rotate(180deg); }
#ai-canvas-overlay.ac-vr-chrome-hidden .ac-topbar,
#ai-canvas-overlay.ac-vr-chrome-hidden .ac-chat-pane,
#ai-canvas-overlay.ac-vr-chrome-hidden .ac-canvas-toolbar { display: none !important; }
#ai-canvas-overlay.ac-vr-chrome-hidden .ac-main { grid-template-columns: minmax(0,1fr); }
#ai-canvas-overlay.ac-vr-chrome-hidden .ac-canvas-pane { grid-column: 1; }
#ai-canvas-overlay .ac-code { display: none; flex: 1; min-height: 0; padding: 10px; }
#ai-canvas-overlay .ac-code textarea { display: block; width: 100%; height: 100%; min-height: 180px; resize: none; border: 1px solid var(--ai-line); border-radius: 9px; padding: 13px; outline: none; color: #c7d2fe; background: #05080e; font: 11px/1.55 ui-monospace, SFMono-Regular, Consolas, monospace; tab-size: 2; }
#ai-canvas-overlay .ac-main.mode-canvas { grid-template-columns: minmax(0, 1fr); }
#ai-canvas-overlay .ac-main.mode-canvas .ac-chat-pane { display: none; }
#ai-canvas-overlay .ac-main.mode-code .ac-frame-shell { display: none; }
#ai-canvas-overlay .ac-main.mode-code .ac-code { display: block; }
#ai-canvas-overlay .ac-main.mode-canvas .ac-code { display: none; }
@media (max-width: 1050px) {
  #ai-canvas-overlay .ac-topbar { gap: 6px; padding: 7px 9px; flex-wrap: wrap; }
  #ai-canvas-overlay .ac-brand { min-width: auto; }
  #ai-canvas-overlay .ac-mode { order: 0; }
  #ai-canvas-overlay .ac-spacer { display: none; }
  #ai-canvas-overlay .ac-tool { padding: 6px 8px; }
}
@media (max-width: 700px) {
  #ai-canvas-overlay .ac-main { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(210px, 43vh) minmax(240px, 1fr); }
  #ai-canvas-overlay .ac-chat-pane { border-right: 0; border-bottom: 1px solid var(--ai-line); }
  #ai-canvas-overlay .ac-conversation { min-height: 45px; }
  #ai-canvas-overlay .ac-saved { display: none; }
  #ai-canvas-overlay .ac-status { display: none; }
  #ai-canvas-overlay .ac-topbar > .ac-tool[data-action="copy"], #ai-canvas-overlay .ac-topbar > .ac-tool[data-action="download"] { display: none; }
}
`;

const STARTER_PROMPTS = [
  ['Black Hole Gravity Lab', 'Build an interactive 3D black hole gravity lab with orbiting test particles, an accretion disk, and controls for mass and spin.'],
  ['DNA Replication Lab', 'Create a polished interactive DNA replication explainer with a 3D double helix, helicase, polymerase, and step controls.'],
  ['Solar Wind Physics', 'Make a live solar wind physics canvas with a 3D Sun, animated charged particles, magnetic field lines, and adjustable solar wind speed.']
];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function formatDate(value) {
  if (!value) return 'Saved AI Track';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Saved AI Track' : date.toLocaleString();
}

function aiCanvasRafBootstrap() {
  (function () {
    var nativeRequest = window.requestAnimationFrame.bind(window);
    var nativeCancel = window.cancelAnimationFrame.bind(window);
    var callbacks = new Map();
    var nextId = 0;
    var paused = false;
    window.__aiCanvasDualMode = false;
    window.__aiCanvasGyroOrigin = null;
    window.__aiCanvasNativeRaf = nativeRequest;
    window.__aiCanvasNativeCancel = nativeCancel;
    function schedule(id) {
      var item = callbacks.get(id);
      if (!item || paused || item.nativeId) return;
      item.nativeId = nativeRequest(function (time) {
        item.nativeId = 0;
        if (!callbacks.has(id) || paused) return;
        callbacks.delete(id);
        item.callback(time);
      });
    }
    window.requestAnimationFrame = function (callback) {
      var id = ++nextId;
      callbacks.set(id, { callback: callback, nativeId: 0 });
      schedule(id);
      return id;
    };
    window.cancelAnimationFrame = function (id) {
      var item = callbacks.get(id);
      if (item && item.nativeId) nativeCancel(item.nativeId);
      callbacks.delete(id);
    };
    window.addEventListener('message', function (event) {
      var message = event.data;
      if (event.source !== window.parent || !message) return;
      if (message.type === 'aiCanvasDualMode') {
        window.__aiCanvasDualMode = Boolean(message.enabled);
        if (!window.__aiCanvasDualMode) window.__aiCanvasGyroOrigin = null;
        return;
      }
      if (message.type === 'recenterVR') {
        window.__aiCanvasGyroOrigin = null;
        return;
      }
      if (message.type !== 'setParam' || message.key !== 'simSpeed') return;
      paused = Number(message.value) === 0;
      if (!paused) callbacks.forEach(function (_item, id) { schedule(id); });
    });
    window.addEventListener('deviceorientation', function (event) {
      if (!window.__aiCanvasDualMode || !event.isTrusted || typeof DeviceOrientationEvent !== 'function') return;
      var current = { alpha: event.alpha, beta: event.beta, gamma: event.gamma };
      if (!window.__aiCanvasGyroOrigin) window.__aiCanvasGyroOrigin = current;
      var origin = window.__aiCanvasGyroOrigin;
      var alpha = current.alpha === null || origin.alpha === null ? current.alpha : ((current.alpha - origin.alpha + 540) % 360) - 180;
      var beta = current.beta === null || origin.beta === null ? current.beta : current.beta - origin.beta;
      var gamma = current.gamma === null || origin.gamma === null ? current.gamma : current.gamma - origin.gamma;
      var adjusted;
      try { adjusted = new DeviceOrientationEvent('deviceorientation', { alpha: alpha, beta: beta, gamma: gamma, absolute: event.absolute }); }
      catch (_error) { return; }
      event.stopImmediatePropagation();
      window.dispatchEvent(adjusted);
    }, true);
  })();
}

function aiCanvasRemoteBridge() {
  (function () {
    var mouseEnabled = false;
    var cursor = null;
    var toast = null;
    var toastTimer = 0;
    var rotating = false;
    var rotateFrame = 0;
    var rotateCanvas = null;
    var rotateX = 0;
    var rotateY = 0;
    var pointerId = 41;
    var nativeRaf = window.__aiCanvasNativeRaf || window.requestAnimationFrame.bind(window);
    var nativeCancel = window.__aiCanvasNativeCancel || window.cancelAnimationFrame.bind(window);

    function sendToParent(type, detail) {
      window.parent.postMessage(Object.assign({ type: type }, detail || {}), '*');
    }
    function relay(message) { sendToParent('ai-canvas-relay', { message: message }); }
    function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
    function canvasElement() { return document.querySelector('canvas') || document.body; }
    function pointFrom(message) {
      return {
        x: clamp(Number(message.x) || 0, 0, 1) * window.innerWidth,
        y: clamp(Number(message.y) || 0, 0, 1) * window.innerHeight
      };
    }
    function ensureCursor() {
      if (cursor || !document.body) return cursor;
      cursor = document.createElement('div');
      cursor.setAttribute('aria-hidden', 'true');
      cursor.style.cssText = 'position:fixed;left:50%;top:50%;z-index:2147483646;width:24px;height:24px;border:3px solid #fff;border-radius:50%;background:rgba(34,211,238,.42);box-shadow:0 0 10px #22d3ee,0 0 24px rgba(34,211,238,.75);transform:translate(-50%,-50%);pointer-events:none;display:none;transition:left 45ms linear,top 45ms linear';
      document.body.appendChild(cursor);
      return cursor;
    }
    function showToast(message) {
      if (!document.body) return;
      if (!toast) {
        toast = document.createElement('div');
        toast.style.cssText = 'position:fixed;z-index:2147483646;left:50%;bottom:18px;transform:translateX(-50%);padding:6px 11px;border:1px solid rgba(148,163,184,.3);border-radius:999px;color:#e2e8f0;background:rgba(15,23,42,.88);font:12px/1.4 system-ui,sans-serif;pointer-events:none;opacity:0;transition:opacity .18s ease';
        document.body.appendChild(toast);
      }
      toast.textContent = message;
      toast.style.opacity = '1';
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(function () { if (toast) toast.style.opacity = '0'; }, 1500);
    }
    function dispatchPointer(target, type, x, y, buttons) {
      if (!target || !target.dispatchEvent) return;
      var init = { bubbles: true, cancelable: true, pointerId: pointerId, pointerType: 'mouse', isPrimary: true, button: 0, buttons: buttons, clientX: x, clientY: y, view: window };
      try { target.dispatchEvent(new PointerEvent(type, init)); }
      catch (_error) { target.dispatchEvent(new MouseEvent(type.replace('pointer', 'mouse'), init)); }
    }
    function dispatchMouse(target, type, x, y, buttons) {
      if (target && target.dispatchEvent) target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: buttons, clientX: x, clientY: y, view: window }));
    }
    function moveCursor(message) {
      var point = pointFrom(message);
      var dot = ensureCursor();
      if (dot) { dot.style.left = point.x + 'px'; dot.style.top = point.y + 'px'; }
      var target = document.elementFromPoint(point.x, point.y) || document.body;
      dispatchPointer(target, 'pointermove', point.x, point.y, 0);
      dispatchMouse(target, 'mousemove', point.x, point.y, 0);
    }
    function clickAt(message) {
      var point = pointFrom(message);
      moveCursor(message);
      var target = document.elementFromPoint(point.x, point.y) || canvasElement();
      if (!target) return;
      if (target.focus) { try { target.focus({ preventScroll: true }); } catch (_error) { target.focus(); } }
      var bounds = target.getBoundingClientRect ? target.getBoundingClientRect() : null;
      if (target instanceof HTMLInputElement && target.type === 'range' && bounds && bounds.width > 0) {
        var min = Number(target.min || 0);
        var max = Number(target.max || 100);
        var value = min + clamp((point.x - bounds.left) / bounds.width, 0, 1) * (max - min);
        var step = Number(target.step);
        if (step > 0) value = min + Math.round((value - min) / step) * step;
        target.value = String(clamp(value, min, max));
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
        dispatchPointer(target, 'pointerdown', point.x, point.y, 1);
        dispatchMouse(target, 'mousedown', point.x, point.y, 1);
        dispatchPointer(target, 'pointerup', point.x, point.y, 0);
        dispatchMouse(target, 'mouseup', point.x, point.y, 0);
        dispatchMouse(target, 'click', point.x, point.y, 0);
        return;
      }
      dispatchPointer(target, 'pointerdown', point.x, point.y, 1);
      dispatchMouse(target, 'mousedown', point.x, point.y, 1);
      dispatchPointer(target, 'pointerup', point.x, point.y, 0);
      dispatchMouse(target, 'mouseup', point.x, point.y, 0);
      if (typeof target.click === 'function') target.click();
      else dispatchMouse(target, 'click', point.x, point.y, 0);
    }
    function simulateDrag(dx, dy) {
      stopRotation();
      var surface = canvasElement();
      if (!surface || !surface.getBoundingClientRect) return;
      var bounds = surface.getBoundingClientRect();
      var startX = bounds.left + bounds.width / 2;
      var startY = bounds.top + bounds.height / 2;
      var deltaX = Number(dx) || 0;
      var deltaY = Number(dy) || 0;
      if (surface.setPointerCapture) {
        try { surface.setPointerCapture = function () {}; } catch (_error) { /* browser may expose a readonly method */ }
      }
      dispatchPointer(surface, 'pointerdown', startX, startY, 1);
      dispatchMouse(surface, 'mousedown', startX, startY, 1);
      var steps = Math.max(6, Math.min(24, Math.ceil(Math.hypot(deltaX, deltaY) / 10)));
      var index = 0;
      function step() {
        index += 1;
        var x = startX + deltaX * index / steps;
        var y = startY + deltaY * index / steps;
        dispatchPointer(document, 'pointermove', x, y, 1);
        dispatchMouse(document, 'mousemove', x, y, 1);
        if (index < steps) nativeRaf(step);
        else {
          dispatchPointer(document, 'pointerup', x, y, 0);
          dispatchMouse(document, 'mouseup', x, y, 0);
        }
      }
      nativeRaf(step);
    }
    function zoom(dy) {
      var surface = canvasElement();
      if (!surface || !surface.getBoundingClientRect) return;
      var bounds = surface.getBoundingClientRect();
      surface.dispatchEvent(new WheelEvent('wheel', {
        bubbles: true, cancelable: true, deltaY: Number(dy) || 0,
        clientX: bounds.left + bounds.width / 2, clientY: bounds.top + bounds.height / 2
      }));
    }
    function stopRotation() {
      rotating = false;
      if (rotateFrame) nativeCancel(rotateFrame);
      rotateFrame = 0;
      if (rotateCanvas) {
        dispatchPointer(document, 'pointerup', rotateX, rotateY, 0);
        dispatchMouse(document, 'mouseup', rotateX, rotateY, 0);
      }
      rotateCanvas = null;
    }
    function startRotation() {
      if (rotating) return;
      var surface = canvasElement();
      if (!surface || !surface.getBoundingClientRect) return;
      var bounds = surface.getBoundingClientRect();
      rotateCanvas = surface;
      rotateX = bounds.left + bounds.width / 2;
      rotateY = bounds.top + bounds.height / 2;
      if (surface.setPointerCapture) {
        try { surface.setPointerCapture = function () {}; } catch (_error) { /* browser may expose a readonly method */ }
      }
      dispatchPointer(surface, 'pointerdown', rotateX, rotateY, 1);
      dispatchMouse(surface, 'mousedown', rotateX, rotateY, 1);
      rotating = true;
      function frame() {
        if (!rotating) return;
        rotateX += 1.6;
        dispatchPointer(document, 'pointermove', rotateX, rotateY, 1);
        dispatchMouse(document, 'mousemove', rotateX, rotateY, 1);
        rotateFrame = nativeRaf(frame);
      }
      rotateFrame = nativeRaf(frame);
    }
    function setMouse(enabled, source) {
      mouseEnabled = Boolean(enabled);
      var dot = ensureCursor();
      if (dot) dot.style.display = mouseEnabled ? 'block' : 'none';
      showToast(mouseEnabled ? 'Mouse Board enabled' : 'Mouse Board disabled');
      if (source !== 'local') relay({ type: 'mouseState', enabled: mouseEnabled });
    }
    function onMessage(event) {
      if (event.source !== window.parent) return;
      var message = event.data;
      if (!message || typeof message.type !== 'string') return;
      if (message.type === 'toggleMouse') setMouse(message.enabled, message.source);
      else if (message.type === 'mouseState') {
        mouseEnabled = Boolean(message.enabled);
        var dot = ensureCursor();
        if (dot) dot.style.display = mouseEnabled ? 'block' : 'none';
      } else if (message.type === 'remoteMouseMove' && mouseEnabled) moveCursor(message);
      else if (message.type === 'remoteMouseClick' && mouseEnabled) clickAt(message);
      else if (message.type === 'drag') simulateDrag(message.dx, message.dy);
      else if (message.type === 'wheel') zoom(message.dy);
      else if (message.type === 'rotateModel') startRotation();
      else if (message.type === 'stopRotateModel') stopRotation();
      else if (message.type === 'setParam' && message.key === 'simSpeed') {
        window.dispatchEvent(new CustomEvent('ai-canvas-sim-speed', { detail: { value: Number(message.value) } }));
      } else if (message.type === 'reset') sendToParent('ai-canvas-reset-frame');
      else if (message.type === 'flipVR') {
        window.dispatchEvent(new CustomEvent('ai-canvas-flip-vr'));
        if (message.source !== 'parent') sendToParent('ai-canvas-vr-command', { command: 'flip' });
      } else if (message.type === 'recenterVR') {
        window.__aiCanvasGyroOrigin = null;
        window.dispatchEvent(new CustomEvent('ai-canvas-recenter-vr'));
        if (message.source !== 'parent') sendToParent('ai-canvas-vr-command', { command: 'recenter' });
      } else if (message.type === 'toggleVRBar') {
        window.dispatchEvent(new CustomEvent('ai-canvas-toggle-vr-chrome'));
        if (message.source !== 'parent') sendToParent('ai-canvas-vr-command', { command: 'toggleChrome' });
      } else if (message.type === 'aiCanvasDualMode') {
        window.dispatchEvent(new CustomEvent('ai-canvas-dual-mode', { detail: { enabled: Boolean(message.enabled) } }));
      }
    }
    window.addEventListener('message', onMessage);
    window.addEventListener('keydown', function (event) {
      if (event.code !== 'Space' || event.repeat) return;
      if (event.target && event.target.closest && event.target.closest('textarea,input,select,[contenteditable="true"]')) return;
      event.preventDefault();
      sendToParent('ai-canvas-toggle-mouse');
    }, true);
    window.addEventListener('beforeunload', stopRotation);
    ensureCursor();
  })();
}

export class AICanvasOverlay {
  constructor(options = {}) {
    this.onOpen = options.onOpen || (() => {});
    this.onClose = options.onClose || (() => {});
    this.sendRemoteMessage = options.sendRemoteMessage || (() => {});
    this.html = '';
    this.slug = '';
    this.title = 'New Canvas';
    this.model = 'Qwen 4';
    this.messages = [];
    this.isGenerating = false;
    this.useObsidianContext = true;
    this.abortController = null;
    this.streamOutput = '';
    this.streamTimer = null;
    this.streamStartedAt = 0;
    this.streamRequestStartChars = 0;
    this.streamState = 'Ready';
    this.persistTimer = null;
    this.runtimeError = '';
    this.mouseEnabled = false;
    this.dualScreenEnabled = false;
    this.vrFlipped = false;
    this.vrChromeHidden = false;
    this.canvasPaused = false;
    this.autoRotate = false;
    this.lanUrls = [];
    this.remoteUrl = '';
    this.toastTimer = null;
    this.resetInProgress = false;
    this.root = document.createElement('section');
    this.root.id = 'ai-canvas-overlay';
    this.root.hidden = true;
    this.root.setAttribute('aria-label', 'AI Track Live Canvas');
    this.root.innerHTML = `
      <header class="ac-topbar">
        <button class="ac-back" type="button" data-action="close">← Back to Tracks</button>
        <div class="ac-brand"><span class="ac-brand-mark">AI</span><span class="ac-brand-title">AI Track</span></div>
        <div class="ac-status" data-role="qwen-status"><span class="ac-dot"></span><span data-role="qwen-label">Checking Qwen 4…</span></div>
        <label class="ac-sync"><input type="checkbox" data-action="obsidian" checked> Obsidian Sync</label>
        <nav class="ac-mode" aria-label="View mode">
          <button type="button" data-mode="split" class="active">Split</button>
          <button type="button" data-mode="canvas">Canvas</button>
          <button type="button" data-mode="code">Code</button>
        </nav>
        <span class="ac-spacer"></span>
        <button class="ac-tool" type="button" data-action="viewport-desktop">Desktop</button>
        <button class="ac-tool" type="button" data-action="viewport-mobile">Mobile</button>
        <button class="ac-tool" type="button" data-action="fullscreen">Fullscreen</button>
        <button class="ac-tool" type="button" data-action="mouse-board" aria-pressed="false">Mouse Board: Off</button>
        <div class="ac-remote-pair-wrap">
          <button class="ac-tool" type="button" data-action="remote-pair" aria-expanded="false">Remote Pair</button>
          <div class="ac-remote-popover" data-role="remote-popover" hidden>
            <div class="ac-remote-heading">Connect a phone or PC Mouse Board</div>
            <div class="ac-remote-urls" data-role="remote-urls">Finding LAN addresses…</div>
            <div class="ac-remote-url-row"><input class="ac-remote-url" data-role="remote-url" readonly aria-label="Remote controller URL"><button class="ac-remote-copy" type="button" data-action="copy-remote">Copy</button></div>
            <img class="ac-remote-qr" data-role="remote-qr" alt="QR code for AI Track remote controller" hidden>
          </div>
        </div>
        <button class="ac-tool" type="button" data-action="dual-vr" aria-pressed="false">VR Dual-Screen</button>
        <button class="ac-tool" type="button" data-action="flip-vr" aria-pressed="false">Flip 180°</button>
        <button class="ac-tool" type="button" data-action="recenter-vr">Recenter</button>
        <button class="ac-tool" type="button" data-action="copy">Copy HTML</button>
        <button class="ac-tool" type="button" data-action="download">Download HTML</button>
        <button class="ac-tool" type="button" data-action="new">+ New Canvas</button>
      </header>
      <main class="ac-main mode-split" data-role="main">
        <aside class="ac-chat-pane">
          <div class="ac-chat-head"><div class="ac-heading" data-role="title">New Canvas</div><div class="ac-subheading">Describe a simulation, explainer, app, animation, or interface.</div></div>
          <div class="ac-conversation" data-role="conversation"><div class="ac-empty">Start with a prompt or choose an idea below. Your canvas will appear here as soon as generation finishes.</div></div>
          <details class="ac-stream" data-role="stream-details"><summary data-role="stream-label">Ready · live code stream</summary><pre data-role="stream"><code></code></pre></details>
          <div class="ac-starters" data-role="starters"></div>
          <div class="ac-prompt-wrap">
            <textarea class="ac-prompt" data-role="prompt" placeholder="What should we build? Add details, controls, visual style, or scientific behavior…"></textarea>
            <div class="ac-prompt-actions"><span>Ctrl + Enter to send</span><span><button class="ac-stop" type="button" data-action="stop" hidden>Stop</button> <button class="ac-send" type="button" data-action="send">Generate ↗</button></span></div>
          </div>
          <details class="ac-saved" data-role="saved-details"><summary>Obsidian Saved Tracks <span data-role="saved-count"></span></summary><div class="ac-saved-list" data-role="saved-list"><div class="ac-empty">Loading saved tracks…</div></div></details>
        </aside>
        <section class="ac-canvas-pane">
          <div class="ac-canvas-toolbar"><span data-role="canvas-label">Live Canvas · ready</span><span class="ac-runtime" data-role="runtime"><span data-role="runtime-message"></span><button class="ac-fix" type="button" data-action="fix">Auto-Fix with Qwen 4</button></span><button class="ac-quick-action" type="button" data-action="play-pause" aria-pressed="false">Pause</button><button class="ac-quick-action" type="button" data-action="rotate-360" aria-pressed="false">Auto-Rotate 360°</button><button class="ac-quick-action" type="button" data-action="reset-view">Reset View</button><button class="ac-tool" data-action="apply" type="button" style="margin-left:auto;display:none">Apply to Canvas</button></div>
          <div class="ac-frame-shell" data-role="frame-shell"><div class="ac-frame-wrap"><iframe id="aiCanvasFrame" title="AI Track Live Canvas" sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups" srcdoc="<!doctype html><html><body style='margin:0;background:#0b1020;color:#cbd5e1;font:14px system-ui;display:grid;place-items:center;height:100vh'><div>AI Track canvas will render here.</div></body></html>"></iframe></div><div class="ac-frame-wrap ac-vr-mirror" data-role="vr-mirror-wrap"><iframe data-role="vr-mirror-frame" title="AI Track Dual-Screen VR View" sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups" srcdoc="<!doctype html><html><body style='margin:0;background:#0b1020;color:#cbd5e1;font:14px system-ui;display:grid;place-items:center;height:100vh'><div>AI Track canvas will render here.</div></body></html>"></iframe></div></div>
          <div class="ac-code" data-role="code-pane"><textarea data-role="code" spellcheck="false" aria-label="Editable HTML code"></textarea></div>
        </section>
      </main>
      <div class="ac-toast" data-role="toast" role="status" aria-live="polite" hidden></div>
    `;
    const style = document.createElement('style');
    style.textContent = OVERLAY_STYLES;
    document.head.append(style);
    document.body.append(this.root);
    this.frame = this.root.querySelector('#aiCanvasFrame');
    this.mirrorFrame = this.root.querySelector('[data-role="vr-mirror-frame"]');
    [this.frame, this.mirrorFrame].forEach((frame) => frame.addEventListener('load', () => this.syncFrameControls(frame)));
    this.bindEvents();
    this.renderStarters();
    this.updateControlButtons();
    window.addEventListener('message', (event) => this.handleFrameMessage(event));
    window.addEventListener('pagehide', () => this.persistSession());
    this.renderHtml('');
    this.restoreSession();
  }

  isOpen() {
    return !this.root.hidden;
  }

  open(initialPrompt = '', autoRun = false) {
    this.root.hidden = false;
    this.onOpen();
    this.syncRemoteTrackState();
    this.persistSession();
    this.refreshStatus();
    this.refreshTracks();
    const prompt = typeof initialPrompt === 'string' ? initialPrompt.trim() : '';
    if (prompt) this.root.querySelector('[data-role="prompt"]').value = prompt;
    this.persistSession();
    requestAnimationFrame(() => {
      if (autoRun && prompt) this.submitPrompt(prompt);
      else this.root.querySelector('[data-role="prompt"]').focus();
    });
  }

  close() {
    this.stopGeneration();
    if (this.root.hidden) return;
    if (this.mouseEnabled) {
      this.mouseEnabled = false;
      this.updateControlButtons();
      this.sendRemoteRelayMessage({ type: 'mouseState', enabled: false });
    }
    this.root.hidden = true;
    clearTimeout(this.persistTimer);
    this.persistTimer = null;
    try { sessionStorage.removeItem('science-explorer-ai-canvas-session'); } catch { /* storage can be unavailable */ }
    this.onClose();
  }

  schedulePersistSession() {
    if (!this.isOpen() || this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.persistSession();
    }, 400);
  }

  persistSession() {
    if (!this.root || !this.isOpen()) return;
    try {
      const elapsedMs = this.streamStartedAt ? Math.max(0, Date.now() - this.streamStartedAt) : 0;
      const session = {
        open: true,
        html: this.html,
        slug: this.slug,
        title: this.title,
        prompt: this.root.querySelector('[data-role="prompt"]')?.value || '',
        userMessages: this.messages.filter((item) => item?.role === 'user').slice(-20).map((item) => ({
          content: String(item.content || '').slice(0, 20_000),
          createdAt: item.createdAt || ''
        })),
        streamOutput: this.streamOutput,
        streamRequestStartChars: this.streamRequestStartChars,
        mouseEnabled: this.mouseEnabled,
        dualScreenEnabled: this.dualScreenEnabled,
        vrFlipped: this.vrFlipped,
        vrChromeHidden: this.vrChromeHidden,
        canvasPaused: this.canvasPaused,
        autoRotate: this.autoRotate,
        streamState: this.streamState,
        elapsedMs,
        wasGenerating: this.isGenerating,
        useObsidianContext: this.useObsidianContext
      };
      sessionStorage.setItem('science-explorer-ai-canvas-session', JSON.stringify(session));
    } catch {
      // Storage may be blocked or full; generation remains in memory for this page.
    }
  }

  restoreSession() {
    let saved;
    try {
      saved = JSON.parse(sessionStorage.getItem('science-explorer-ai-canvas-session') || 'null');
    } catch {
      return;
    }
    if (!saved?.open) return;

    this.html = typeof saved.html === 'string' ? saved.html : '';
    this.slug = typeof saved.slug === 'string' ? saved.slug : '';
    this.title = typeof saved.title === 'string' ? saved.title : 'New Canvas';
    this.messages = Array.isArray(saved.userMessages)
      ? saved.userMessages.filter((item) => typeof item?.content === 'string').map((item) => ({
        role: 'user', content: item.content, createdAt: item.createdAt
      }))
      : [];
    if (this.html) this.messages.push({ role: 'assistant', content: this.html });
    this.streamOutput = typeof saved.streamOutput === 'string' ? saved.streamOutput : '';
    this.streamRequestStartChars = Number.isFinite(saved.streamRequestStartChars)
      ? Math.max(0, Math.min(this.streamOutput.length, saved.streamRequestStartChars))
      : 0;
    this.mouseEnabled = saved.mouseEnabled === true;
    this.dualScreenEnabled = saved.dualScreenEnabled === true;
    this.vrFlipped = saved.vrFlipped === true;
    this.vrChromeHidden = saved.vrChromeHidden === true;
    this.canvasPaused = saved.canvasPaused === true;
    this.autoRotate = saved.autoRotate === true;
    this.streamState = saved.wasGenerating ? 'Interrupted' : (saved.streamState || 'Ready');
    this.streamStartedAt = saved.elapsedMs ? Date.now() - Number(saved.elapsedMs) : 0;
    this.isGenerating = false;
    this.useObsidianContext = saved.useObsidianContext !== false;
    this.root.hidden = false;
    this.root.querySelector('[data-role="title"]').textContent = this.title;
    this.root.querySelector('[data-role="prompt"]').value = typeof saved.prompt === 'string' ? saved.prompt : '';
    this.root.querySelector('[data-action="obsidian"]').checked = this.useObsidianContext;
    this.updateControlButtons();
    this.root.querySelector('[data-role="code"]').value = this.html;
    this.root.querySelector('[data-role="stream"] code').textContent = this.streamOutput;
    this.root.querySelector('[data-role="stream-details"]').open = Boolean(this.streamOutput);
    this.root.querySelector('[data-role="conversation"]').replaceChildren();
    for (const item of this.messages.filter((entry) => entry.role === 'user')) this.addPrompt(item.content);
    if (this.html) this.renderHtml(this.html);
    else if (this.streamOutput) this.renderHtml('');
    if (saved.wasGenerating) {
      this.addNotice('Generation was interrupted by a page reload.', 'error', { canContinue: true });
    } else {
      this.updateStreamLabel();
    }
    this.onOpen();
    this.syncRemoteTrackState();
    this.refreshStatus();
    this.refreshTracks();
  }

  newCanvas() {
    this.stopGeneration();
    this.html = '';
    this.slug = '';
    this.title = 'New Canvas';
    this.messages = [];
    this.syncRemoteTrackState();
    this.runtimeError = '';
    this.streamOutput = '';
    this.streamRequestStartChars = 0;
    this.streamStartedAt = 0;
    this.streamState = 'Ready';
    clearInterval(this.streamTimer);
    this.streamTimer = null;
    this.root.querySelector('[data-role="stream-label"]').textContent = 'Ready · live code stream';
    this.root.querySelector('[data-role="title"]').textContent = this.title;
    this.root.querySelector('[data-role="conversation"]').innerHTML = '<div class="ac-empty">Start with a prompt or choose an idea below. Your canvas will appear here as soon as generation finishes.</div>';
    this.root.querySelector('[data-role="code"]').value = '';
    this.root.querySelector('[data-role="runtime"]').classList.remove('visible');
    this.root.querySelector('[data-role="canvas-label"]').textContent = 'Live Canvas · ready';
    this.renderHtml('');
    this.persistSession();
    this.root.querySelector('[data-role="prompt"]').focus();
  }

  bindEvents() {
    this.root.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-action]');
      if (!button) return;
      const action = button.dataset.action;
      if (action === 'close') this.close();
      else if (action === 'send') this.submitPrompt();
      else if (action === 'stop') this.stopGeneration();
      else if (action === 'new') this.newCanvas();
      else if (action === 'copy') this.copyHtml();
      else if (action === 'download') this.downloadHtml();
      else if (action === 'apply') this.applyCode();
      else if (action === 'fullscreen') this.toggleFullscreen();
      else if (action === 'viewport-desktop') this.setViewport('desktop');
      else if (action === 'viewport-mobile') this.setViewport('mobile');
      else if (action === 'mouse-board') this.toggleMouseBoard();
      else if (action === 'remote-pair') this.toggleRemotePair();
      else if (action === 'copy-remote') this.copyRemoteUrl();
      else if (action === 'dual-vr') this.setDualScreenEnabled(!this.dualScreenEnabled);
      else if (action === 'flip-vr') this.handleRemoteMessage({ type: 'flipVR' });
      else if (action === 'recenter-vr') this.handleRemoteMessage({ type: 'recenterVR' });
      else if (action === 'play-pause') this.toggleCanvasPause();
      else if (action === 'rotate-360') this.toggleCanvasRotation();
      else if (action === 'reset-view') this.handleRemoteMessage({ type: 'reset' });
      else if (action === 'fix') this.fixRuntimeError();
    });
    this.root.addEventListener('click', (event) => {
      if (!event.target.closest('.ac-remote-pair-wrap')) this.setRemotePairOpen(false);
    });
    window.addEventListener('keydown', (event) => {
      if (!this.isOpen()) return;
      if (event.key === 'Escape' && !this.root.querySelector('[data-role="remote-popover"]').hidden) {
        this.setRemotePairOpen(false);
      }
      if (event.code !== 'Space') return;
      if (event.target?.closest?.('textarea, input, [contenteditable="true"]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) this.toggleMouseBoard();
    }, true);
    this.root.querySelector('[data-action="obsidian"]').addEventListener('change', (event) => {
      this.useObsidianContext = event.target.checked;
    });
    this.root.querySelectorAll('[data-mode]').forEach((button) => button.addEventListener('click', () => this.setMode(button.dataset.mode)));
    this.root.querySelector('[data-role="prompt"]').addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        this.submitPrompt();
      }
    });
    this.root.querySelector('[data-role="code"]').addEventListener('input', () => {
      this.root.querySelector('[data-action="apply"]').style.display = 'inline-flex';
    });
    this.root.querySelector('[data-role="prompt"]').addEventListener('input', () => this.schedulePersistSession());
  }

  renderStarters() {
    const host = this.root.querySelector('[data-role="starters"]');
    for (const [label, prompt] of STARTER_PROMPTS) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'ac-chip';
      chip.textContent = label;
      chip.addEventListener('click', () => {
        const field = this.root.querySelector('[data-role="prompt"]');
        field.value = prompt;
        field.focus();
      });
      host.append(chip);
    }
  }

  setMode(mode) {
    const main = this.root.querySelector('[data-role="main"]');
    main.classList.remove('mode-split', 'mode-canvas', 'mode-code');
    main.classList.add(`mode-${mode}`);
    this.root.querySelectorAll('[data-mode]').forEach((button) => button.classList.toggle('active', button.dataset.mode === mode));
    this.root.querySelector('[data-action="apply"]').style.display = mode === 'code' ? 'inline-flex' : 'none';
  }

  setViewport(mode) {
    this.root.querySelector('[data-role="frame-shell"]').classList.toggle('mobile', mode === 'mobile');
  }

  syncRemoteTrackState() {
    this.sendRemoteRelayMessage({
      type: 'stageChanged',
      stageIndex: 0,
      stage: { name: `AI Track: ${this.title}` }
    });
    this.sendRemoteRelayMessage({ type: 'mouseState', enabled: this.mouseEnabled });
    this.postToFrames({ type: 'mouseState', enabled: this.mouseEnabled });
  }

  sendRemoteRelayMessage(message) {
    try { this.sendRemoteMessage(message); } catch { /* remote relay may not be connected yet */ }
  }

  postToFrames(message, includeMirror = true) {
    const frames = includeMirror ? [this.frame, this.mirrorFrame] : [this.frame];
    for (const frame of frames) {
      try { frame?.contentWindow?.postMessage(message, '*'); } catch { /* iframe can be navigating */ }
    }
  }

  syncFrameControls(frame) {
    if (!frame?.contentWindow) return;
    const send = (message) => frame.contentWindow.postMessage(message, '*');
    send({ type: 'mouseState', enabled: this.mouseEnabled });
    send({ type: 'setParam', key: 'simSpeed', value: this.canvasPaused ? 0 : 1 });
    send({ type: 'aiCanvasDualMode', enabled: this.dualScreenEnabled });
    if (this.autoRotate) send({ type: 'rotateModel' });
    if (this.vrFlipped) send({ type: 'flipVR', source: 'parent' });
  }

  updateControlButtons() {
    if (!this.root) return;
    const updateButton = (selector, text, active) => {
      const button = this.root.querySelector(selector);
      if (!button) return;
      if (text) button.textContent = text;
      button.classList.toggle('active', Boolean(active));
      button.setAttribute('aria-pressed', String(Boolean(active)));
    };
    updateButton('[data-action="mouse-board"]', `Mouse Board: ${this.mouseEnabled ? 'On' : 'Off'}`, this.mouseEnabled);
    updateButton('[data-action="dual-vr"]', `VR Dual-Screen: ${this.dualScreenEnabled ? 'On' : 'Off'}`, this.dualScreenEnabled);
    updateButton('[data-action="flip-vr"]', 'Flip 180°', this.vrFlipped);
    updateButton('[data-action="play-pause"]', this.canvasPaused ? 'Play' : 'Pause', this.canvasPaused);
    updateButton('[data-action="rotate-360"]', `Auto-Rotate 360°: ${this.autoRotate ? 'On' : 'Off'}`, this.autoRotate);
    this.root.classList.toggle('ac-vr-dual', this.dualScreenEnabled);
    this.root.classList.toggle('ac-vr-flipped', this.vrFlipped);
    this.root.classList.toggle('ac-vr-chrome-hidden', this.vrChromeHidden);
  }

  toggleRemotePair() {
    const popover = this.root.querySelector('[data-role="remote-popover"]');
    this.setRemotePairOpen(popover.hidden);
  }

  setRemotePairOpen(open) {
    const popover = this.root.querySelector('[data-role="remote-popover"]');
    const button = this.root.querySelector('[data-action="remote-pair"]');
    popover.hidden = !open;
    button.setAttribute('aria-expanded', String(Boolean(open)));
    if (open) this.renderRemotePair();
  }

  renderRemotePair() {
    if (!this.root) return;
    const urlInput = this.root.querySelector('[data-role="remote-url"]');
    const urlList = this.root.querySelector('[data-role="remote-urls"]');
    const qr = this.root.querySelector('[data-role="remote-qr"]');
    const fallbackUrl = `https://${window.location.hostname}:3050/controller.html`;
    this.remoteUrl = this.lanUrls[0] || fallbackUrl;
    urlInput.value = this.remoteUrl;
    urlList.replaceChildren();
    if (this.lanUrls.length) {
      for (const url of this.lanUrls) {
        const line = document.createElement('button');
        line.type = 'button';
        line.className = 'ac-remote-url-choice';
        line.textContent = url;
        line.addEventListener('click', () => this.selectRemoteUrl(url));
        urlList.append(line);
      }
    } else {
      const empty = document.createElement('div');
      empty.className = 'ac-remote-empty';
      empty.textContent = 'No LAN IPv4 address was found. Check Wi-Fi and reopen this panel.';
      urlList.append(empty);
    }
    this.updateRemoteQr();
  }

  selectRemoteUrl(url) {
    this.remoteUrl = url;
    this.root.querySelector('[data-role="remote-url"]').value = url;
    this.updateRemoteQr();
  }

  updateRemoteQr() {
    const qr = this.root.querySelector('[data-role="remote-qr"]');
    qr.onerror = () => { qr.hidden = true; };
    qr.hidden = false;
    qr.src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&format=svg&margin=1&data=${encodeURIComponent(this.remoteUrl)}`;
  }

  async copyRemoteUrl() {
    try {
      await navigator.clipboard.writeText(this.remoteUrl);
      this.showToast('Controller URL copied.');
    } catch {
      const input = this.root.querySelector('[data-role="remote-url"]');
      input.focus();
      input.select();
      this.showToast('Select the URL and copy it.');
    }
  }

  showToast(message) {
    const toast = this.root.querySelector('[data-role="toast"]');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { toast.hidden = true; }, 1700);
  }

  toggleMouseBoard() {
    this.mouseEnabled = !this.mouseEnabled;
    this.updateControlButtons();
    this.postToFrames({ type: 'toggleMouse', enabled: this.mouseEnabled, source: 'local' });
    this.sendRemoteRelayMessage({ type: 'mouseState', enabled: this.mouseEnabled });
    this.showToast(this.mouseEnabled ? 'Mouse Board enabled.' : 'Mouse Board disabled.');
    this.persistSession();
  }

  setDualScreenEnabled(enabled) {
    this.dualScreenEnabled = Boolean(enabled);
    if (this.dualScreenEnabled) {
      this.root.querySelector('[data-role="frame-shell"]').classList.remove('mobile');
      this.setMode('canvas');
      if (this.mirrorFrame) this.mirrorFrame.srcdoc = this.frame.srcdoc;
    }
    this.updateControlButtons();
    this.postToFrames({ type: 'aiCanvasDualMode', enabled: this.dualScreenEnabled });
    this.persistSession();
  }

  toggleCanvasPause() {
    this.canvasPaused = !this.canvasPaused;
    this.updateControlButtons();
    this.postToFrames({ type: 'setParam', key: 'simSpeed', value: this.canvasPaused ? 0 : 1 });
    this.persistSession();
  }

  toggleCanvasRotation() {
    this.autoRotate = !this.autoRotate;
    this.updateControlButtons();
    this.postToFrames({ type: this.autoRotate ? 'rotateModel' : 'stopRotateModel' });
    this.persistSession();
  }

  setVRFlipped(enabled) {
    this.vrFlipped = Boolean(enabled);
    this.updateControlButtons();
    this.persistSession();
  }

  setVRChromeHidden(hidden) {
    this.vrChromeHidden = Boolean(hidden);
    this.updateControlButtons();
    this.persistSession();
  }

  handleRemoteMessage(message) {
    if (!this.isOpen() || !message || typeof message.type !== 'string') return;
    const msg = message;
    if (msg.type === 'toggleMouse') {
      this.mouseEnabled = Boolean(msg.enabled);
      this.updateControlButtons();
      this.postToFrames({ ...msg, source: 'remote' });
      this.showToast(this.mouseEnabled ? 'Mouse Board enabled.' : 'Mouse Board disabled.');
      this.persistSession();
      return;
    }
    if (msg.type === 'mouseState') {
      this.mouseEnabled = Boolean(msg.enabled);
      this.updateControlButtons();
      this.postToFrames(msg);
      return;
    }
    if (msg.type === 'remoteMouseMove') {
      if (this.mouseEnabled) this.postToFrames(msg, this.dualScreenEnabled);
      return;
    }
    if (msg.type === 'remoteMouseClick') {
      if (this.mouseEnabled) this.postToFrames(msg, this.dualScreenEnabled);
      return;
    }
    if (msg.type === 'setParam' && msg.key === 'simSpeed') {
      this.canvasPaused = Number(msg.value) === 0;
      this.updateControlButtons();
      this.postToFrames(msg);
      return;
    }
    if (msg.type === 'rotateModel' || msg.type === 'stopRotateModel') {
      this.autoRotate = msg.type === 'rotateModel';
      this.updateControlButtons();
      this.postToFrames(msg);
      return;
    }
    if (msg.type === 'flipVR') {
      this.setVRFlipped(!this.vrFlipped);
      this.postToFrames({ ...msg, source: 'parent' });
      return;
    }
    if (msg.type === 'recenterVR') {
      this.setVRFlipped(false);
      this.postToFrames({ ...msg, source: 'parent' });
      this.showToast('VR view recentered.');
      return;
    }
    if (msg.type === 'toggleVRBar') {
      this.setVRChromeHidden(!this.vrChromeHidden);
      this.postToFrames({ ...msg, source: 'parent' });
      return;
    }
    if (msg.type === 'reset') {
      this.autoRotate = false;
      this.updateControlButtons();
      this.postToFrames(msg);
      return;
    }
    if (msg.type === 'drag' || msg.type === 'wheel') {
      this.postToFrames(msg);
      return;
    }
    this.postToFrames(msg);
  }

  async toggleFullscreen() {
    try {
      if (document.fullscreenElement === this.root) await document.exitFullscreen();
      else await this.root.requestFullscreen();
    } catch {
      this.addNotice('Fullscreen mode is unavailable in this browser window.');
    }
  }

  async refreshStatus() {
    const status = this.root.querySelector('[data-role="qwen-status"]');
    const label = this.root.querySelector('[data-role="qwen-label"]');
    try {
      const response = await fetch('/api/ai-canvas/status', { cache: 'no-store' });
      const data = await response.json();
      const qwen = data.qwen || {};
      status.classList.toggle('online', qwen.online === true);
      status.classList.toggle('offline', qwen.online !== true);
      label.textContent = qwen.online ? `Qwen 4 (:${qwen.port} • 128K)` : 'Qwen 4 offline';
      this.model = qwen.model || 'Qwen 4';
      this.lanUrls = Array.isArray(data.lanUrls)
        ? data.lanUrls.filter((url) => typeof url === 'string' && /^https:\/\//i.test(url))
        : [];
      this.renderRemotePair();
      const sync = this.root.querySelector('[data-action="obsidian"]');
      sync.title = data.obsidian?.connected ? `Connected · ${data.obsidian.trackCount} saved tracks` : 'Obsidian vault not found';
    } catch {
      status.classList.add('offline');
      label.textContent = 'Canvas server offline';
      this.renderRemotePair();
    }
  }

  async refreshTracks() {
    const list = this.root.querySelector('[data-role="saved-list"]');
    const count = this.root.querySelector('[data-role="saved-count"]');
    try {
      const response = await fetch('/api/ai-canvas/history', { cache: 'no-store' });
      const data = await response.json();
      const tracks = Array.isArray(data.tracks) ? data.tracks : [];
      count.textContent = `(${tracks.length})`;
      list.replaceChildren();
      if (!tracks.length) {
        const empty = document.createElement('div');
        empty.className = 'ac-empty';
        empty.textContent = data.obsidian?.connected ? 'No saved AI Tracks yet.' : 'Obsidian vault is not connected.';
        list.append(empty);
        return;
      }
      for (const track of tracks) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ac-track';
        const title = document.createElement('span');
        title.className = 'ac-track-title';
        title.textContent = track.title || track.slug;
        const meta = document.createElement('span');
        meta.className = 'ac-track-meta';
        meta.textContent = `${formatDate(track.updatedAt)} · ${track.model || 'Qwen 4'}${track.promptPreview ? ` · ${track.promptPreview}` : ''}`;
        button.append(title, meta);
        button.addEventListener('click', () => this.loadTrack(track.slug));
        list.append(button);
      }
    } catch {
      count.textContent = '';
      list.innerHTML = '<div class="ac-empty">Could not load saved tracks.</div>';
    }
  }

  async loadTrack(slug) {
    try {
      const response = await fetch(`/api/ai-canvas/load?slug=${encodeURIComponent(slug)}`);
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || 'Could not load this saved AI Track.');
      this.slug = data.slug;
      this.title = data.title || 'Saved AI Track';
      this.html = data.html || '';
      this.messages = Array.isArray(data.prompts)
        ? data.prompts.map((item) => ({ role: 'user', content: item.content, createdAt: item.createdAt }))
        : [];
      this.messages.push({ role: 'assistant', content: this.html });
      this.streamOutput = '';
      this.streamRequestStartChars = 0;
      this.streamStartedAt = 0;
      this.streamState = 'Ready';
      this.root.querySelector('[data-role="stream-label"]').textContent = 'Ready · live code stream';
      this.root.querySelector('[data-role="title"]').textContent = this.title;
      this.root.querySelector('[data-role="conversation"]').replaceChildren();
      this.addNotice(`Loaded “${this.title}” from Obsidian.`);
      this.root.querySelector('[data-role="code"]').value = this.html;
      this.renderHtml(this.html);
      this.root.querySelector('[data-role="canvas-label"]').textContent = `Live Canvas · ${this.title}`;
      this.syncRemoteTrackState();
      this.persistSession();
    } catch (error) {
      this.addNotice(error.message || String(error), 'error');
    }
  }

  addNotice(text, kind = 'notice', { canContinue = false } = {}) {
    const conversation = this.root.querySelector('[data-role="conversation"]');
    conversation.querySelector('.ac-empty')?.remove();
    const message = document.createElement('div');
    message.className = `ac-message ${kind}`;
    const copy = document.createElement('div');
    copy.textContent = text;
    message.append(copy);
    if (canContinue && this.streamOutput.trim()) {
      const actions = document.createElement('div');
      actions.className = 'ac-message-actions';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ac-continue';
      button.textContent = 'Continue from where it stopped';
      button.disabled = this.isGenerating;
      button.addEventListener('click', () => this.continueFromPartial());
      actions.append(button);
      message.append(actions);
    }
    conversation.append(message);
    conversation.scrollTop = conversation.scrollHeight;
    this.schedulePersistSession();
  }

  addPrompt(text) {
    const conversation = this.root.querySelector('[data-role="conversation"]');
    conversation.querySelector('.ac-empty')?.remove();
    const message = document.createElement('div');
    message.className = 'ac-message user';
    message.textContent = text;
    conversation.append(message);
    conversation.scrollTop = conversation.scrollHeight;
  }

  async submitPrompt(value = null, { continueFromHtml = '' } = {}) {
    if (this.isGenerating) return;
    const field = this.root.querySelector('[data-role="prompt"]');
    const prompt = String(value ?? field.value).trim();
    if (!prompt) {
      field.focus();
      return;
    }
    field.value = '';
    this.addPrompt(prompt);
    this.messages.push({ role: 'user', content: prompt, createdAt: new Date().toISOString() });
    this.isGenerating = true;
    this.streamOutput = continueFromHtml || '';
    this.streamRequestStartChars = this.streamOutput.length;
    this.streamState = 'Streaming';
    this.streamStartedAt = Date.now();
    this.root.querySelector('[data-role="stream"] code').textContent = this.streamOutput;
    this.root.querySelector('[data-role="stream-details"]').open = true;
    this.updateStreamLabel();
    clearInterval(this.streamTimer);
    this.streamTimer = setInterval(() => this.updateStreamLabel(), 1000);
    this.root.querySelector('[data-action="send"]').disabled = true;
    this.root.querySelector('[data-action="stop"]').hidden = false;
    this.root.querySelector('[data-role="canvas-label"]').textContent = 'Live Canvas · generating…';
    this.abortController = new AbortController();
    this.persistSession();
    try {
      const response = await fetch('/api/ai-canvas/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({
          prompt,
          currentHtml: this.html,
          ...(continueFromHtml ? { continueFromHtml } : {}),
          history: this.messages.slice(0, -1),
          slug: this.slug,
          useObsidianContext: this.useObsidianContext
        }),
        signal: this.abortController.signal
      });
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        throw new Error(detail.error || `Canvas server returned HTTP ${response.status}.`);
      }
      if (!response.body) throw new Error('This browser cannot read the generation stream.');
      await this.readEvents(response.body);
    } catch (error) {
      this.streamState = error.name === 'AbortError' ? 'Stopped' : 'Interrupted';
      if (error.name !== 'AbortError') this.addNotice(error.message || String(error), 'error', { canContinue: true });
      else this.addNotice('Generation stopped.', 'error', { canContinue: true });
    } finally {
      this.isGenerating = false;
      this.abortController = null;
      clearInterval(this.streamTimer);
      this.streamTimer = null;
      this.updateStreamLabel();
      this.root.querySelectorAll('.ac-continue:disabled').forEach((button) => { button.disabled = false; });
      this.root.querySelector('[data-action="send"]').disabled = false;
      this.root.querySelector('[data-action="stop"]').hidden = true;
      this.persistSession();
    }
  }

  updateStreamLabel() {
    const label = this.root.querySelector('[data-role="stream-label"]');
    if (!label || !this.streamStartedAt) return;
    const elapsed = Math.max(0, Math.floor((Date.now() - this.streamStartedAt) / 1000));
    const elapsedLabel = elapsed >= 60
      ? `${Math.floor(elapsed / 60)}m ${String(elapsed % 60).padStart(2, '0')}s`
      : `${elapsed}s`;
    const chars = Math.max(0, this.streamOutput.length - this.streamRequestStartChars);
    const charsPerSecond = elapsed ? Math.round(chars / elapsed) : 0;
    const estimatedTokensPerSecond = elapsed ? Math.round((chars / 3.5) / elapsed) : 0;
    label.textContent = `${this.streamState} • ${elapsedLabel} • ~${estimatedTokensPerSecond} tok/s • ${charsPerSecond} chars/s`;
  }

  getContinuationBuffer() {
    const response = this.streamOutput.slice(this.streamRequestStartChars);
    if (/^\s*(?:```(?:html)?\s*)?(?:<!doctype\s+html|<html\b)/i.test(response)) return response;
    return this.streamOutput;
  }

  continueFromPartial() {
    if (this.isGenerating || !this.streamOutput.trim()) return;
    const partial = this.getContinuationBuffer();
    const prompt = 'Continue exactly from the end of the partial HTML and complete it as a valid, runnable document.';
    this.root.querySelector('[data-role="prompt"]').value = prompt;
    this.submitPrompt(prompt, { continueFromHtml: partial });
  }

  async readEvents(stream) {
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const dispatch = (block) => {
      if (!block.trim()) return;
      let eventName = 'message';
      const dataLines = [];
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith('event:')) eventName = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
      }
      if (!dataLines.length) return;
      try { this.handleServerEvent(eventName, JSON.parse(dataLines.join('\n'))); } catch { /* ignore malformed SSE frames */ }
    };
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() || '';
      blocks.forEach(dispatch);
    }
    buffer += decoder.decode();
    if (buffer.trim()) dispatch(buffer);
  }

  handleServerEvent(type, data) {
    if (type === 'status' || type === 'thinking') {
      if (data.port) {
        const pill = this.root.querySelector('[data-role="qwen-status"]');
        pill.classList.add('online');
        pill.classList.remove('offline');
        this.root.querySelector('[data-role="qwen-label"]').textContent = `Qwen 4 (:${data.port} • 128K)`;
      }
      this.root.querySelector('[data-role="canvas-label"]').textContent = `Live Canvas · ${data.message || 'working…'}`;
      return;
    }
    if (type === 'token') {
      this.streamOutput += data.text || '';
      const code = this.root.querySelector('[data-role="stream"] code');
      code.textContent = this.streamOutput;
      const pre = this.root.querySelector('[data-role="stream"]');
      pre.scrollTop = pre.scrollHeight;
      this.updateStreamLabel();
      this.schedulePersistSession();
      return;
    }
    if (type === 'repairing') {
      this.addNotice(data.message || 'Repairing inline JavaScript…');
      this.root.querySelector('[data-role="canvas-label"]').textContent = 'Live Canvas · repairing syntax…';
      return;
    }
    if (type === 'error') {
      this.streamState = data.aborted ? 'Stopped' : 'Interrupted';
      this.updateStreamLabel();
      this.addNotice(data.message || 'Generation failed.', 'error', { canContinue: true });
      this.root.querySelector('[data-role="canvas-label"]').textContent = 'Live Canvas · generation error';
      return;
    }
    if (type === 'done' && data.ok) {
      this.streamState = 'Complete';
      this.updateStreamLabel();
      this.html = data.html || '';
      this.slug = data.slug || this.slug;
      this.title = data.title || 'AI Track Canvas';
      this.model = data.model || this.model;
      this.messages.push({ role: 'assistant', content: this.html });
      this.root.querySelector('[data-role="title"]').textContent = this.title;
      this.root.querySelector('[data-role="code"]').value = this.html;
      this.root.querySelector('[data-action="apply"]').style.display = 'none';
      this.root.querySelector('[data-role="canvas-label"]').textContent = `Live Canvas · ${this.title}`;
      this.renderHtml(this.html);
      this.syncRemoteTrackState();
      this.addNotice(`Canvas ready · syntax passed · saved to Obsidian${data.obsidianPath ? '.' : ' is unavailable.'}`);
      this.refreshTracks();
      this.persistSession();
    }
  }

  runtimeBridge(html) {
    const bootstrap = `<script>(${aiCanvasRafBootstrap.toString()})();</script>`;
    const runtime = '<script>(function(){function report(kind,reason){try{var message=reason&&reason.message?reason.message:String(reason||kind);window.parent.postMessage({type:"ai-canvas-runtime-error",kind:kind,message:message,stack:reason&&reason.stack?String(reason.stack):""},"*")}catch(_){}}window.addEventListener("error",function(e){report("error",e.error||e.message)});window.addEventListener("unhandledrejection",function(e){report("unhandledrejection",e.reason)});})();</script>';
    const bridge = `<script>(${aiCanvasRemoteBridge.toString()})();</script>`;
    let output = String(html || '');
    if (!/<html\b/i.test(output)) output = `<!doctype html><html><head>${bootstrap}${runtime}</head><body>${output}</body></html>`;
    else if (/<head\b[^>]*>/i.test(output)) {
      let injected = false;
      output = output.replace(/<head\b[^>]*>/i, (head) => { injected = true; return `${head}${bootstrap}${runtime}`; });
      if (!injected) output = output.replace(/<html\b[^>]*>/i, (open) => `${open}<head>${bootstrap}${runtime}</head>`);
    } else {
      output = output.replace(/<html\b[^>]*>/i, (open) => `${open}<head>${bootstrap}${runtime}</head>`);
    }
    if (/<\/body\s*>/i.test(output)) return output.replace(/<\/body\s*>/i, `${bridge}</body>`);
    if (/<\/html\s*>/i.test(output)) return output.replace(/<\/html\s*>/i, `<body>${bridge}</body></html>`);
    return `${output}${bridge}`;
  }

  renderHtml(html) {
    this.runtimeError = '';
    this.root.querySelector('[data-role="runtime"]').classList.remove('visible');
    const source = html || '<!doctype html><html><head></head><body style="margin:0;background:#0b1020;color:#cbd5e1;font:14px system-ui;display:grid;place-items:center;height:100vh"><div>AI Track canvas will render here.</div></body></html>';
    const bridged = this.runtimeBridge(source);
    this.frame.srcdoc = bridged;
    this.mirrorFrame.srcdoc = bridged;
  }

  handleFrameMessage(event) {
    if (!this.isOpen() || ![this.frame.contentWindow, this.mirrorFrame.contentWindow].includes(event.source)) return;
    const data = event.data;
    if (!data || typeof data.type !== 'string') return;
    if (data.type === 'ai-canvas-runtime-error' && event.source === this.frame.contentWindow) {
      this.runtimeError = String(data.message || 'Unknown canvas runtime error');
      this.root.querySelector('[data-role="runtime-message"]').textContent = `${data.kind || 'error'}: ${this.runtimeError}`;
      this.root.querySelector('[data-role="runtime"]').classList.add('visible');
    } else if (data.type === 'ai-canvas-relay' && data.message) {
      this.sendRemoteRelayMessage(data.message);
    } else if (data.type === 'ai-canvas-toggle-mouse') {
      this.toggleMouseBoard();
    } else if (data.type === 'ai-canvas-reset-frame') {
      if (this.resetInProgress) return;
      this.resetInProgress = true;
      this.autoRotate = false;
      this.updateControlButtons();
      this.renderHtml(this.html);
      setTimeout(() => { this.resetInProgress = false; }, 500);
    } else if (data.type === 'ai-canvas-vr-command') {
      if (data.command === 'flip') this.setVRFlipped(!this.vrFlipped);
      else if (data.command === 'recenter') {
        this.setVRFlipped(false);
        this.showToast('VR view recentered.');
      } else if (data.command === 'toggleChrome') this.setVRChromeHidden(!this.vrChromeHidden);
    }
  }

  fixRuntimeError() {
    if (!this.runtimeError) return;
    const prompt = `Fix this browser runtime error in the current canvas. Keep its current features and styling. Runtime error: ${this.runtimeError}\nReturn the full corrected HTML.`;
    this.root.querySelector('[data-role="prompt"]').value = prompt;
    this.submitPrompt(prompt);
  }

  stopGeneration() {
    if (this.abortController) this.abortController.abort();
  }

  applyCode() {
    const code = this.root.querySelector('[data-role="code"]').value;
    this.html = code;
    this.root.querySelector('[data-action="apply"]').style.display = 'none';
    this.renderHtml(code);
    this.root.querySelector('[data-role="canvas-label"]').textContent = 'Live Canvas · manual code applied';
    this.setMode('split');
  }

  async copyHtml() {
    if (!this.html) return this.addNotice('Generate or load a canvas before copying HTML.');
    try {
      await navigator.clipboard.writeText(this.html);
      this.addNotice('HTML copied to the clipboard.');
    } catch {
      this.addNotice('Clipboard access is unavailable in this browser. Select and copy from Code view.', 'error');
    }
  }

  downloadHtml() {
    if (!this.html) return this.addNotice('Generate or load a canvas before downloading HTML.');
    const blob = new Blob([this.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${this.slug || 'ai-track-canvas'}.html`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
