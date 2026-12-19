import { loadEnv } from 'vite';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, unlinkSync } from 'node:fs';
import path from 'node:path';

/**
 * Vite Plugin: AI Track Middleware (Local Qwen)
 *
 * POST /api/ai-track/generate  { prompt }  ->  two-pass Qwen pipeline:
 *   Pass 1: enhance concept into a strict-JSON 3D blueprint.
 *   Pass 2: generate a self-contained Three.js ES module, syntax-validate,
 *           retry once on invalid code, save to src/modules/ai-generated/<slug>.js.
 * GET  /api/ai-track/list                  ->  all saved AI modules.
 */

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,49}$/;
const MODULE_DIR_REL = 'src/modules/ai-generated';
const OBSIDIAN_VAULT_DIR = 'C:\\local-llm\\ai-brain';
const OBSIDIAN_TRACKS_DIR = path.join(OBSIDIAN_VAULT_DIR, 'ai-tracks');
const QWEN_STALL_TIMEOUT_MS = 90_000;
const QWEN_MAX_TIMEOUT_MS = 1_200_000;
const PASS2_MAX_TOKENS = 16_384;
const PASS2_CONTINUATION_MAX_TOKENS = 8_192;
const PASS2_MAX_CONTINUATION_HOPS = 2;
const PASS2_CONTINUATION_TAIL_LINES = 80;

function slugify(input, fallback = 'ai-track') {
  const slug = String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (slug || fallback).slice(0, 50);
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(payload));
}

function readBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch (e) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

async function qwenChat(cfg, messages, { temperature = 0.7, maxTokens = 6144, onChunk = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cfg.apiKey) headers.Authorization = `Bearer ${cfg.apiKey}`;
  const controller = new AbortController();
  let abortReason = '';
  let idleTimer = null;
  const maxTimer = setTimeout(() => {
    abortReason = `Qwen request exceeded the ${Math.round(QWEN_MAX_TIMEOUT_MS / 60_000)}-minute safety limit`;
    controller.abort();
  }, QWEN_MAX_TIMEOUT_MS);
  const resetIdleTimer = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      abortReason = `Qwen stream stalled for ${Math.round(QWEN_STALL_TIMEOUT_MS / 1000)} seconds`;
      controller.abort();
    }, QWEN_STALL_TIMEOUT_MS);
  };
  resetIdleTimer();

  const appendText = (parts, text) => {
    if (typeof text !== 'string' || !text) return;
    parts.push(text);
    if (typeof onChunk === 'function') onChunk(text);
  };

  try {
    let finishReason = null;
    const basePayload = {
      model: cfg.model,
      messages,
      temperature,
      max_tokens: maxTokens,
      presence_penalty: 0.15,
      stream: true,
    };
    // Qwen 3.5 (--jinja) emits long thinking blocks unless enable_thinking=false
    let res = await fetch(cfg.apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...basePayload,
        repeat_penalty: 1.08,
        chat_template_kwargs: { enable_thinking: false },
      }),
      signal: controller.signal
    });
    if (res.status === 400) {
      const errPeek = await res.clone().text().catch(() => '');
      if (/chat_template_kwargs|unknown|extra/i.test(errPeek)) {
        res = await fetch(cfg.apiUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(basePayload),
          signal: controller.signal
        });
      }
    }
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Qwen server returned HTTP ${res.status}: ${text.slice(0, 400)}`);
    }

    const parts = [];
    const contentType = String(res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/event-stream') && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let pending = '';
      let finished = false;
      const processEvent = (rawEvent) => {
        const dataLines = rawEvent.split(/\r?\n/)
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart());
        if (!dataLines.length) return;
        const payloadText = dataLines.join('\n');
        if (payloadText === '[DONE]') {
          finished = true;
          return;
        }
        let payload;
        try { payload = JSON.parse(payloadText); } catch { return; }
        const choice = payload?.choices?.[0] || {};
        if (choice.finish_reason != null) finishReason = String(choice.finish_reason);
        const delta = choice.delta || choice.message || {};
        appendText(parts, typeof delta.content === 'string' ? delta.content : '');
      };

      while (!finished) {
        const { value, done } = await reader.read();
        if (done) break;
        resetIdleTimer();
        pending += decoder.decode(value, { stream: true });
        const events = pending.split(/\r?\n\r?\n/);
        pending = events.pop() || '';
        for (const event of events) {
          processEvent(event);
          if (finished) break;
        }
      }
      pending += decoder.decode();
      if (pending.trim()) processEvent(pending);
    } else {
      const text = await res.text();
      let data;
      try { data = JSON.parse(text); } catch { throw new Error('Qwen server returned non-JSON response'); }
      const msg = data?.choices?.[0]?.message || {};
      const choice = data?.choices?.[0] || {};
      if (choice.finish_reason != null) finishReason = String(choice.finish_reason);
      appendText(parts, typeof msg.content === 'string' ? msg.content : '');
    }

    const content = parts.join('');
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('Qwen server returned an empty completion');
    }
    return { content, finishReason };
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(abortReason || 'Qwen request was aborted');
    throw e;
  } finally {
    clearTimeout(idleTimer);
    clearTimeout(maxTimer);
  }
}

function stripThinkTags(raw) {
  return String(raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<\/think>/gi, '')
    .trim();
}

function extractJsonObject(text) {
  let clean = stripThinkTags(text);
  const fenced = clean.match(/```(?:json)?\s*\n([\s\S]*?)```/i);
  if (fenced && fenced[1]) clean = fenced[1].trim();

  // Scan for balanced top-level {...} candidates so trailing commentary/braces never break JSON.parse
  let lastErr = null;
  for (let i = 0; i < clean.length; i++) {
    if (clean[i] !== '{') continue;
    let depth = 0;
    let inStr = false;
    let escaped = false;
    for (let j = i; j < clean.length; j++) {
      const ch = clean[j];
      if (inStr) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inStr = false;
        }
        continue;
      }
      if (ch === '"') {
        inStr = true;
      } else if (ch === '{') {
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0) {
          const candidate = clean.slice(i, j + 1).replace(/,\s*([}\]])/g, '$1');
          try {
            return JSON.parse(candidate);
          } catch (err) {
            lastErr = err;
            i = j;
            break;
          }
        }
      }
    }
  }
  throw lastErr || new Error('No valid JSON object found in Qwen output');
}

function extractCodeBlock(text) {
  const clean = stripThinkTags(text).replace(/\r\n?/g, '\n');
  const fenced = clean.match(/```(?:javascript|js|es|module)?\s*\n([\s\S]*?)```/i);
  let code = (fenced ? fenced[1] : clean).trim();
  // Strip any leading commentary before the first import or comment
  const importIdx = code.search(/^(?:import\s|\/\*|\/\/)/m);
  if (importIdx > 0) code = code.slice(importIdx).trim();
  // Normalize accidental `const aiTrackConfig =` or `export default {` to `export const aiTrackConfig =`
  // and strip any duplicate `export { aiTrackConfig };` / `export default aiTrackConfig;`
  if (!/\bexport\s+const\s+aiTrackConfig\b/.test(code)) {
    if (/^\s*(?:const|let|var)\s+aiTrackConfig\s*=/m.test(code)) {
      code = code.replace(/^\s*(?:const|let|var)\s+aiTrackConfig\s*=/m, 'export const aiTrackConfig =');
    } else if (/^\s*export\s+default\s*\{/m.test(code)) {
      code = code.replace(/^\s*export\s+default\s*\{/m, 'export const aiTrackConfig = {');
    }
  }
  if (/\bexport\s+const\s+aiTrackConfig\b/.test(code)) {
    code = code.replace(/^\s*export\s+default\s+aiTrackConfig\s*;?\s*$/gm, '');
    code = code.replace(/^\s*export\s*\{\s*aiTrackConfig\s*(?:as\s+default\s*)?\}\s*;?\s*$/gm, '');
  }
  // Upgrade any accidental Date.now() animation calls to performance.now() so shader uTime never freezes in float32
  code = code.replace(/\bDate\.now\s*\(\)/g, 'performance.now()');
  // Flatten accidental `simParams.sliders.KEY.value` or `simParams.sliders['KEY']` -> `simParams.KEY`
  code = code
    .replace(/\bsimParams\??\.sliders\??\.([A-Za-z_$][\w$]*)\??\.value\b/g, 'simParams.$1')
    .replace(/\bsimParams\??\.sliders\??\.([A-Za-z_$][\w$]*)\b/g, 'simParams.$1')
    .replace(/\bsimParams\??\.sliders\??\[(['"][^'"]+['"])\](?:\??\.value)?\b/g, 'simParams[$1]');
  return code;
}

function extractContinuationText(raw) {
  let continuation = String(raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<\/think>/gi, '')
    .replace(/\r\n?/g, '\n');
  continuation = continuation
    .replace(/^\s*```(?:javascript|js|es|module)?[ \t]*\n/i, '')
    .replace(/\n?```[ \t]*$/, '')
    .replace(/^(?:continuation|remaining code)[ \t]*:[ \t]*\n/i, '');
  return continuation;
}

function appendContinuation(code, continuation) {
  const source = String(code || '').replace(/\r\n?/g, '\n');
  let addition = extractContinuationText(continuation);
  if (!addition) return source;

  // If Qwen echoes the unfinished final line before continuing it, remove only
  // that duplicated prefix so the original partial line remains intact.
  if (!source.endsWith('\n')) {
    const lastLine = source.slice(source.lastIndexOf('\n') + 1);
    const firstLineEnd = addition.indexOf('\n');
    const firstLine = firstLineEnd < 0 ? addition : addition.slice(0, firstLineEnd);
    if (lastLine.length >= 12 && firstLine.length > lastLine.length && firstLine.startsWith(lastLine)) {
      addition = addition.slice(lastLine.length);
    }
  }

  return source + addition;
}

function isLengthFinishReason(finishReason) {
  return String(finishReason || '').toLowerCase() === 'length';
}

function isUnexpectedEndError(error) {
  return /unexpected end of input|unexpected end of json input|unexpected end/i.test(String(error || ''));
}

function applyDeterministicAutoGuards(code) {
  const source = String(code || '').replace(/\r\n?/g, '\n');
  const scratchVars = [
    ['_m', 'new THREE.Matrix4()'],
    ['_v', 'new THREE.Vector3()'],
    ['_q', 'new THREE.Quaternion()'],
    ['_c', 'new THREE.Color()'],
    ['_dummy', 'new THREE.Object3D()']
  ];
  const missing = scratchVars.filter(([name]) => {
    const referenced = new RegExp(`\\b${name}\\b`).test(source);
    const topLevelDeclared = new RegExp(`^[ \\t]*(?:export\\s+)?(?:const|let|var)\\s+${name}\\b`, 'm').test(source);
    return referenced && !topLevelDeclared;
  });
  if (!missing.length) return { code: source, added: [] };

  const lines = source.split('\n');
  let insertAt = 0;
  let sawImport = false;
  let insideImport = false;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!insideImport) {
      if (/^import\b/.test(trimmed)) {
        insideImport = true;
        sawImport = true;
      } else if (trimmed === '' && sawImport) {
        insertAt = i + 1;
        continue;
      } else if (trimmed !== '') {
        break;
      } else {
        continue;
      }
    }
    insertAt = i + 1;
    if (/\bfrom\s+['"][^'"]+['"]\s*;?\s*$/.test(trimmed) || /^import\s+['"][^'"]+['"]\s*;?\s*$/.test(trimmed)) {
      insideImport = false;
    }
  }

  const declarations = missing.map(([name, initializer]) => `const ${name} = ${initializer};`);
  lines.splice(insertAt, 0, ...declarations);
  return { code: lines.join('\n'), added: missing.map(([name]) => name) };
}

function findDiagnosticLineNumber(error) {
  const text = String(error || '');
  const generatedLine = text.match(/Offending generated line\s+(\d+)/i);
  if (generatedLine) return Number(generatedLine[1]);
  const tempPathLine = text.match(/\.ai-(?:syntax-check|smoke-mod)-[^:\s]+:(\d+)(?::\d+)?/i);
  if (tempPathLine) return Number(tempPathLine[1]);
  return null;
}

function buildDiagnosticContext(code, error, radius = 20) {
  const lines = String(code || '').split('\n');
  let lineNumber = findDiagnosticLineNumber(error);
  if (!lineNumber) {
    const text = String(error || '');
    const selectors = [
      [/InstancedMesh/i, /new\s+THREE\.InstancedMesh\s*\(/i],
      [/scene\.add/i, /scene\.add\s*\(/i],
      [/aiTrackConfig.*create(?:Stages|Environment)/i, /aiTrackConfig\s*\.\s*create(?:Stages|Environment)\s*\(/i],
      [/Date\.now/i, /Date\.now\s*\(/i],
      [/getMatrixAt/i, /\.getMatrixAt\s*\(/i],
      [/Unknown imports/i, /^import\b/m],
      [/createStages|stage\s+\d+/i, /createStages\s*\(/i]
    ];
    const selector = selectors.find(([messagePattern]) => messagePattern.test(text));
    if (selector) {
      const idx = lines.findIndex((line) => selector[1].test(line));
      if (idx >= 0) lineNumber = idx + 1;
    }
  }

  const center = lineNumber && lineNumber <= lines.length ? lineNumber : lines.length;
  const start = Math.max(1, center - radius);
  const end = Math.min(lines.length, start + radius * 2 - 1);
  return {
    lineNumber: lineNumber && lineNumber <= lines.length ? lineNumber : null,
    excerpt: lines.slice(start - 1, end).map((line, index) => `${start + index}: ${line}`).join('\n')
  };
}

function applyExactSourcePatch(code, patch) {
  if (!patch || typeof patch.find !== 'string' || !patch.find || typeof patch.replace !== 'string') {
    return { ok: false, error: 'Patch JSON must contain non-empty string "find" and string "replace" fields.' };
  }
  const first = code.indexOf(patch.find);
  if (first < 0) return { ok: false, error: 'The exact "find" snippet did not match the generated module.' };
  if (code.indexOf(patch.find, first + patch.find.length) >= 0) {
    return { ok: false, error: 'The exact "find" snippet matched more than once; it must be unique.' };
  }
  const updated = code.slice(0, first) + patch.replace + code.slice(first + patch.find.length);
  if (updated === code) return { ok: false, error: 'The patch made no change.' };
  return { ok: true, code: updated };
}

const VALID_VFX_EXPORTS = new Set([
  'createProceduralPBRMaps',
  'createFresnelBioMaterial',
  'createEnergyConduitMaterial',
  'createVolumetricShaftMaterial',
  'createGPUAmbientMotes',
  'createStageArrivalPulse',
  'disposeObject3D',
  'makePBRMaterial',
  'createOrganicLoft',
  'createRealisticEye',
  'createRoundedPart',
  'createBeveledExtrude',
  'createGearMesh',
  'createLathePart',
  'createBoltRing',
  'createHoseOrPipe',
]);

async function detectLiveQwen(cfg) {
  const configuredBase = String(cfg.apiUrl || '').replace(/\/v1\/chat\/completions\/?$/i, '').replace(/\/+$/, '');
  const bases = [
    'http://127.0.0.1:8081',
    'http://127.0.0.1:8080',
    ...(configuredBase ? [configuredBase] : [])
  ].filter((base, index, all) => all.indexOf(base) === index);

  for (const base of bases) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    try {
      const headers = {};
      if (cfg.apiKey) headers.Authorization = `Bearer ${cfg.apiKey}`;
      const r = await fetch(`${base}/v1/models`, { headers, signal: controller.signal });
      if (!r.ok) continue;
      const data = await r.json().catch(() => null);
      const modelEntries = Array.isArray(data?.data) ? data.data : [];
      const models = modelEntries.map((m) => m.id).filter(Boolean);
      const resolvedModel = models.includes(cfg.model) ? cfg.model : (models[0] || cfg.model);
      const modelInfo = modelEntries.find((m) => m.id === resolvedModel) || modelEntries[0] || {};
      const port = Number(new URL(base).port) || (base.startsWith('https:') ? 443 : 80);
      const contextWindow = Number(
        modelInfo.context_length || modelInfo.max_context_length || modelInfo.max_model_len || modelInfo.meta?.n_ctx
      ) || (port === 8081 ? 131072 : null);
      return {
        ok: true,
        online: true,
        baseUrl: base,
        apiUrl: `${base}/v1/chat/completions`,
        model: resolvedModel,
        models,
        port,
        contextWindow,
        label: port === 8081
          ? `Qwen 4 · 8081 · ${Math.round((contextWindow || 131072) / 1024)}K`
          : `Qwen fallback · ${port} · ${resolvedModel}`
      };
    } catch {
      // Try next candidate
    } finally {
      clearTimeout(timer);
    }
  }
  return {
    ok: false,
    online: false,
    apiUrl: cfg.apiUrl,
    model: cfg.model,
    port: null,
    contextWindow: null,
    models: [],
    label: 'Qwen offline · saved tracks available'
  };
}

function getObsidianHealth() {
  const vaultExists = existsSync(OBSIDIAN_VAULT_DIR);
  const tracksExists = existsSync(OBSIDIAN_TRACKS_DIR);
  let trackCount = 0;
  if (tracksExists) {
    try { trackCount = readdirSync(OBSIDIAN_TRACKS_DIR).filter((name) => name.toLowerCase().endsWith('.md')).length; } catch { /* report unavailable count */ }
  }
  return {
    ok: vaultExists && tracksExists,
    vaultDir: OBSIDIAN_VAULT_DIR,
    tracksDir: OBSIDIAN_TRACKS_DIR,
    trackCount,
    label: vaultExists && tracksExists ? `Obsidian · ${trackCount} notes` : 'Obsidian folder unavailable'
  };
}

function validateGeneratedModule(code, tmpDir, root, expectedStageCount = null) {
  if (!/export\s+const\s+aiTrackConfig/.test(code)) {
    return { ok: false, error: 'Module must export "export const aiTrackConfig = { ... }"' };
  }
  if (/(?:,\s*-?\d+(?:\.\d+)?){24,}/.test(code)) {
    return { ok: false, error: 'Degenerate numeric repetition loop detected; populate buffers using short for-loops instead of inline number lists.' };
  }
  if (!/new\s+THREE\.InstancedMesh\s*\(/.test(code)) {
    return { ok: false, error: 'Use at least one THREE.InstancedMesh with a compact loop for repeated particles or scene details.' };
  }
  const wrapMatch = code.match(/new\s+THREE\.Mesh\s*\(\s*create(?:OrganicLoft|GearMesh|LathePart|RoundedPart|BeveledExtrude|HoseOrPipe|RealisticEye|BoltRing)\s*\([^)]*\)/);
  if (wrapMatch) {
    return { ok: false, error: `Invalid wrapper "${wrapMatch[0]}": create* helpers ALREADY return a Mesh/Group (NOT Geometry). Replace "new THREE.Mesh(createX(...), mat)" with "createX(...)" and add it directly via group.add(part)!` };
  }
  if (/\bscene\.add\s*\(/.test(code)) {
    return { ok: false, error: 'Do not call scene.add() inside createEnvironment or createStages; just return { group } and let the caller add groups to the scene.' };
  }
  if (/\baiTrackConfig\s*\.\s*create(?:Stages|Environment)\s*\(/.test(code)) {
    return { ok: false, error: 'NEVER execute aiTrackConfig.createStages(scene) or createEnvironment(scene) at module top level! Build all meshes inside createStages(scene) { ... } and return the finished array.' };
  }
  if (/\bDate\.now\s*\(/.test(code)) {
    return { ok: false, error: 'Do not use Date.now() for shader uTime (causes GPU float precision freeze); accumulate elapsed += delta inside update(delta, simParams).' };
  }
  if (/\.getMatrixAt\s*\([^,)]+\)/.test(code)) {
    return { ok: false, error: 'THREE.InstancedMesh.getMatrixAt(index, matrix) requires TWO arguments (a Matrix4 target)! Do not call getMatrixAt(i).premultiply(...); use const _m = new THREE.Matrix4(); mesh.getMatrixAt(i, _m);' };
  }
  // Verify any imported symbols from SimulationVFX exist
  const vfxImport = code.match(/import\s*\{([^}]+)\}\s*from\s*['"]\.\.\/\.\.\/vfx\/SimulationVFX\.js['"]/);
  if (vfxImport) {
    const names = vfxImport[1]
      .split(',')
      .map((s) => s.trim().split(/\s+as\s+/)[0].trim())
      .filter(Boolean);
    const bad = names.filter((n) => !VALID_VFX_EXPORTS.has(n));
    if (bad.length > 0) {
      return {
        ok: false,
        error: `Unknown imports from ../../vfx/SimulationVFX.js: ${bad.join(', ')}. Allowed: ${Array.from(VALID_VFX_EXPORTS).join(', ')}`
      };
    }
  }
  return validateModuleSyntax(code, tmpDir, root, expectedStageCount);
}

function checkModuleSyntaxOnly(code, tmpDir) {
  const rand = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const tmpPath = path.join(tmpDir, `.ai-syntax-check-${rand}.mjs`);
  try {
    writeFileSync(tmpPath, code, 'utf8');
    const result = spawnSync(process.execPath, ['--check', tmpPath], { encoding: 'utf8' });
    if (result.status === 0) return { ok: true };
    const stderr = String(result.stderr || result.stdout || '').trim();
    const lines = stderr.split('\n').filter((line) => line.trim());
    return { ok: false, error: lines.slice(-5).join('\n') || 'Unknown syntax error' };
  } finally {
    try { unlinkSync(tmpPath); } catch (e) { /* ignore */ }
  }
}

/** Validate ESM syntax AND run a headless Node dry-run of createEnvironment + createStages + update(). */
function validateModuleSyntax(code, tmpDir, root, expectedStageCount = null) {
  const rand = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const tmpModPath = path.join(tmpDir, `.ai-smoke-mod-${rand}.mjs`);
  const runnerPath = path.join(tmpDir, `.ai-smoke-runner-${rand}.mjs`);
  try {
    const syntaxCheck = checkModuleSyntaxOnly(code, tmpDir);
    if (!syntaxCheck.ok) return syntaxCheck;

    if (root) {
      const vfxUrl = 'file:///' + path.join(root, 'src', 'vfx', 'SimulationVFX.js').replace(/\\/g, '/');
      const modUrl = 'file:///' + tmpModPath.replace(/\\/g, '/');
      const smokeCode = code.replace(/(['"])\.\.\/\.\.\/vfx\/SimulationVFX\.js\1/g, JSON.stringify(vfxUrl));
      writeFileSync(tmpModPath, smokeCode, 'utf8');
      const stageCountCheck = expectedStageCount == null
        ? 'stages.length < 5 || stages.length > 7'
        : `stages.length !== ${Number(expectedStageCount)}`;
      const stageCountDescription = expectedStageCount == null ? '5-7' : `exactly ${Number(expectedStageCount)}`;
      const runnerCode = [
        "const noop = () => {};",
        "const makeGrad = () => ({ addColorStop: noop });",
        "const makeCtx = (w = 256, h = 256) => new Proxy({",
        "  fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, font: '12px sans-serif',",
        "  getImageData: (x, y, cw, ch) => ({ data: new Uint8ClampedArray((cw || w) * (ch || h) * 4), width: cw || w, height: ch || h }),",
        "  createImageData: (cw, ch) => ({ data: new Uint8ClampedArray((cw || w) * (ch || h) * 4), width: cw || w, height: ch || h }),",
        "  createLinearGradient: makeGrad, createRadialGradient: makeGrad, createPattern: () => ({}),",
        "  measureText: (t) => ({ width: String(t || '').length * 8 })",
        "}, { get(target, prop) { return prop in target ? target[prop] : noop; } });",
        "globalThis.document = {",
        "  createElement: (tag) => ({",
        "    tagName: String(tag).toUpperCase(), width: 256, height: 256, style: {},",
        "    getContext: () => makeCtx(256, 256), toDataURL: () => '', addEventListener: noop, removeEventListener: noop",
        "  }),",
        "  createElementNS: () => ({ style: {} })",
        "};",
        "globalThis.window = globalThis.window || { devicePixelRatio: 1, addEventListener: noop, removeEventListener: noop };",
        "import * as THREE from 'three';",
        "const { aiTrackConfig } = await import(" + JSON.stringify(modUrl) + ");",
        "if (!aiTrackConfig || typeof aiTrackConfig.createEnvironment !== 'function' || typeof aiTrackConfig.createStages !== 'function') {",
        "  throw new Error('aiTrackConfig must export createEnvironment(scene) and createStages(scene) functions');",
        "}",
        "if (!Array.isArray(aiTrackConfig.sliders) || aiTrackConfig.sliders.length !== 4) {",
        "  throw new Error('aiTrackConfig must define exactly four interactive sliders');",
        "}",
        "const scene = new THREE.Scene();",
        "const simParams = {};",
        "for (const s of (aiTrackConfig.sliders || [])) { if (s && s.key) simParams[s.key] = Number(s.default ?? 1); }",
        "const env = aiTrackConfig.createEnvironment(scene);",
        "if (!env || !env.group || !env.group.isObject3D) {",
        "  throw new Error('createEnvironment(scene) must return { group: THREE.Group, update(delta, simParams) {} }');",
        "}",
        "env.update?.(0.016, simParams);",
        "const stages = aiTrackConfig.createStages(scene);",
        `if (!Array.isArray(stages) || ${stageCountCheck}) {`,
        `  throw new Error('createStages(scene) must return ${stageCountDescription} stage objects');`,
        "}",
        "let priorX = null;",
        "for (let i = 0; i < stages.length; i++) {",
        "  const st = stages[i];",
        "  if (!st || !st.group || !st.group.isObject3D) throw new Error('Stage ' + (i + 1) + ' missing st.group THREE.Object3D');",
        "  let meshCount = 0;",
        "  st.group.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine) meshCount++; });",
        "  if (meshCount < 1) throw new Error('Stage ' + (i + 1) + ' group is EMPTY (0 meshes)! Build NEW meshes inside buildStageMeshes(i) for EVERY stage; NEVER leave any stage empty and NEVER reuse a single mesh across multiple stages.');",
        "  if (!st.title || !Array.isArray(st.position) || st.position.length !== 3) throw new Error('Stage ' + (i + 1) + ' must include title and position [x,y,z] from blueprint.stages.');",
        "  if (priorX !== null && Math.abs(Math.abs(Number(st.position[0]) - priorX) - 40) > 0.01) throw new Error('Stage centers must be exactly 40 units apart on X.');",
        "  priorX = Number(st.position[0]);",
        "  if (!st.subtitle || !st.description || typeof st.narration !== 'string' || !st.narration.trim() || !st.equation || !Array.isArray(st.keyPoints) || !st.telemetry || typeof st.telemetry !== 'object') throw new Error('Stage ' + (i + 1) + ' is missing prebuilt-compatible subtitle, description, spoken narration, equation, keyPoints, or telemetry metadata.');",
        "  st.update?.(0.016, simParams);",
        "}",
        "env.dispose?.();",
        "stages.forEach((s) => s.dispose?.());"
      ].join('\n');
      writeFileSync(runnerPath, runnerCode, 'utf8');
      const runRes = spawnSync(process.execPath, [runnerPath], { cwd: root, encoding: 'utf8', timeout: 8000 });
      if (runRes.status !== 0) {
        const stderr = String(runRes.stderr || runRes.stdout || '').trim();
        const lines = stderr.split('\n').filter((l) => l.trim());
        const stackMatch = stderr.match(/\.ai-smoke-mod-[^:)\s]+:(\d+)/);
        const modLines = code.split('\n');
        const offending = stackMatch ? `Offending generated line ${stackMatch[1]}: ${(modLines[Number(stackMatch[1]) - 1] || '').trim()}` : '';
        const morphHint = /updateMorphTargets|morphAttributes/.test(stderr)
          ? 'HINT: A Mesh or Group (from createGearMesh / createLathePart / createOrganicLoft / createRoundedPart / createHoseOrPipe) was passed into new THREE.Mesh(...) as geometry! NEVER pass create* outputs to new THREE.Mesh(); call group.add(part) directly.\n'
          : '';
        const msg = lines.slice(0, 14).join('\n') || 'Runtime dry-run failed';
        return { ok: false, error: `Runtime error during module execution:\n${morphHint}${offending ? offending + '\n' : ''}${msg}` };
      }
    }
    return { ok: true };
  } finally {
    try { unlinkSync(tmpModPath); } catch (e) { /* ignore */ }
    try { unlinkSync(runnerPath); } catch (e) { /* ignore */ }
  }
}

function normalizeBlueprint(raw, promptFallbackName, exactStageCount = null) {
  if (!raw || typeof raw !== 'object') throw new Error('Blueprint is not an object');
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : promptFallbackName;
  const id = slugify(typeof raw.id === 'string' && raw.id.trim() ? raw.id : raw.name || name);
  if (!SLUG_RE.test(id)) throw new Error(`Invalid blueprint id slug: "${id}"`);

  let stages = Array.isArray(raw.stages) ? raw.stages : [];
  if (stages.length < 5) throw new Error(`Blueprint has only ${stages.length} stages; need 5-7`);
  if (exactStageCount != null && stages.length < exactStageCount) {
    throw new Error(`Blueprint has only ${stages.length} stages; prompt requires exactly ${exactStageCount}`);
  }
  stages = stages.slice(0, exactStageCount == null ? 7 : exactStageCount).map((s, i, list) => {
    const narration = String(s.narration || s.voiceover || '').slice(0, 900);
    const requestedPosition = Array.isArray(s.position) && s.position.length === 3 ? s.position.map(Number) : [0, 0, 0];
    return {
    id: slugify(s.id || `stage-${i + 1}`, `stage-${i + 1}`),
    title: String(s.title || s.name || `Stage ${i + 1}`).slice(0, 60),
    subtitle: String(s.subtitle || `Stage ${i + 1} of ${list.length}`).slice(0, 100),
    description: String(s.description || narration).slice(0, 900),
    narration,
    voiceover: narration,
    position: [(i - (list.length - 1) / 2) * 40, Number.isFinite(requestedPosition[1]) ? requestedPosition[1] : 0, Number.isFinite(requestedPosition[2]) ? requestedPosition[2] : 0],
    cameraFocusOffset: Array.isArray(s.cameraFocusOffset) && s.cameraFocusOffset.length === 3
      ? s.cameraFocusOffset.map((v) => Number.isFinite(Number(v)) ? Number(v) : 0)
      : [0, 0, 0],
    equation: String(s.equation || '').slice(0, 160),
    keyPoints: Array.isArray(s.keyPoints) ? s.keyPoints.slice(0, 5).map((v) => String(v).slice(0, 240)) : [],
    telemetry: s.telemetry && typeof s.telemetry === 'object' ? s.telemetry : {}
  };
  });

  const sliders = (Array.isArray(raw.sliders) ? raw.sliders : []).slice(0, 4).map((s, i) => ({
    key: slugify(s.key || `param${i + 1}`, `param${i + 1}`).replace(/-/g, '_'),
    label: String(s.label || s.key || `Parameter ${i + 1}`).slice(0, 40),
    min: Number.isFinite(Number(s.min)) ? Number(s.min) : 0,
    max: Number.isFinite(Number(s.max)) ? Number(s.max) : 1,
    default: Number.isFinite(Number(s.default)) ? Number(s.default) : 1
  }));

  return {
    id,
    name,
    stages,
    sliders,
    environment: raw.environment && typeof raw.environment === 'object' ? raw.environment : {}
  };
}

const PASS1_SYSTEM = `You are the concept-enhancer for "Science Explorer 3D", a photorealistic educational WebXR app for kids and students.

You receive a rough user concept and must return ONE strict JSON object — no markdown fences, no commentary — describing a 3D scientific experience blueprint with EXACTLY this shape:
{
  "id": "kebab-case-slug",
  "name": "Display Title",
  "stages": [
    {
      "id": "stage-1",
      "title": "Short Stage Title",
      "subtitle": "Short stage summary",
      "description": "Visual/scientific explanation",
      "narration": "Spoken narration",
      "position": [x, y, z],
      "cameraFocusOffset": [x, y, z],
      "equation": "Short scientific equation or relation",
      "keyPoints": ["fact 1", "fact 2", "fact 3"],
      "telemetry": { "Measure": "Value" }
    }
  ],
  "environment": {
    "description": "living environment visual spec",
    "shaderNotes": "Fresnel rim-glow / animated emissive pulse GLSL notes",
    "particles": { "count": 1500, "color": "#hex", "motion": "float-up" },
    "tubes": "CatmullRomCurve3 + TubeGeometry glowing path connecting stages"
  },
  "sliders": [
    { "key": "camelCaseKey", "label": "Human Label", "min": 0.1, "max": 3.0, "default": 1.0 }
  ]
}

RULES:
- Return 5 to 7 sequential stages telling the concept end-to-end. Each stage center is 40 units apart along X; use centered positions such as [-80,0,0], [-40,0,0], [0,0,0], [40,0,0], [80,0,0] for five stages. Keep each stage's local geometry centered near [0,0,0].
- Give every stage a clear title, concise subtitle and description, a scientifically accurate equation, 3 concise keyPoints, and 2-3 vivid, natural spoken narration sentences. Do not put the stage title inside its narration.
- "cameraFocusOffset" is a small [x,y,z] offset relative to the stage center.
- "environment": a living, breathing scene spec — Fresnel/glow shaders, InstancedMesh particle fields, glowing TubeGeometry spine along the stages.
- "sliders": EXACTLY 4 live simulation parameters (e.g. rate/speed/density/energy) with sensible numeric min/max/default.
- Return the JSON object ONLY.`;

const PASS2_SYSTEM = `You are a senior Three.js (r170) graphics & simulation developer. You convert a JSON blueprint into ONE self-contained ES module file for "Science Explorer 3D".

Return the FULL module code ONLY — no markdown fences, no commentary.

AVAILABLE PROCEDURAL & ANTI-TOY REALISM HELPERS (exact signatures — copy these patterns):
import * as THREE from 'three';
import {
  makePBRMaterial, createOrganicLoft, createRealisticEye,
  createRoundedPart, createBeveledExtrude, createGearMesh,
  createLathePart, createBoltRing, createHoseOrPipe,
  createFresnelBioMaterial, createEnergyConduitMaterial,
  createVolumetricShaftMaterial, disposeObject3D
} from '../../vfx/SimulationVFX.js';

CRITICAL RETURN TYPES & COORDINATES (READ CAREFULLY!):
- makePBRMaterial(preset, overrides) -> returns Material. Presets: 'car-paint', 'brushed-metal', 'machined-steel', 'chrome', 'cast-iron', 'copper', 'brass', 'carbon-fiber', 'rubber-tire', 'glass', 'organic-skin', 'fur-coat', 'reptile-scales', 'wood', 'stone', 'concrete'.
- createFresnelBioMaterial({ color, rimColor, rimPower, rimIntensity, pulseSpeed, opacity }) -> returns ShaderMaterial (has uniforms.uTime.value float and uniforms.uRimIntensity.value float).
- createEnergyConduitMaterial({ baseColor, pulseColor, pulseCount, speed, hdrBoost: 2.4 }) -> returns ShaderMaterial (hdrBoost is a NUMBER like 2.4, NEVER a boolean).
- createOrganicLoft([[x,y,z], [x,y,z], [x,y,z]], (t) => 0.4 + 0.3 * Math.sin(t * Math.PI), material) -> returns THREE.Mesh
- createGearMesh({ teeth: 16, outerRadius: 1.5, innerRadius: 0.4, thickness: 0.25, material }) -> returns THREE.Mesh
- createLathePart([[0.4, -1], [0.9, 0], [0.4, 1]], material) -> returns THREE.Mesh
- createRoundedPart(w, h, d, radius, material) -> returns THREE.Mesh
- createHoseOrPipe([[x,y,z], [x,y,z]], 0.14, material, collarMaterial) -> returns THREE.Group
- createBoltRing({ count: 8, radius: 1.0, boltRadius: 0.06, material }) -> returns THREE.Group
COPY-PASTE PATTERN (these helpers ALREADY return Mesh/Group — NEVER write new THREE.Mesh(create...)):
  const rotor = createGearMesh({ teeth: 12, outerRadius: 1.4, innerRadius: 0.4, thickness: 0.25, material: steelMat });
  rotor.userData.aiPartName = 'Rotor Ring';
  group.add(rotor);
  const crown = createLathePart([[0.3, -1], [0.9, 0], [0.4, 1]], copperMat);
  group.add(crown);
- LOCAL STAGE COORDINATES (CRITICAL!): Build each stage's meshes centered near LOCAL (0, 0, 0) inside its own "const group = new THREE.Group()"! Do NOT add stage.position[0] to child coordinates — AITrackManager automatically places stage.group.position.set(...stage.position)!

HARD RULES:
1. Start with: import * as THREE from 'three'; and import only needed symbols from '../../vfx/SimulationVFX.js'.
2. NO external URLs. Everything procedural (CanvasTexture sRGB, custom shaders with #include <tonemapping_fragment> + #include <colorspace_fragment> at the VERY END inside void main() right after gl_FragColor, InstancedMesh particle fields and short loops instead of repeated mesh blocks, CatmullRomCurve3 + TubeGeometry spline connecting stages in createEnvironment(), makePBRMaterial).
3. In update(delta, simParams), note simParams is a FLAT key->number map matching sliders[i].key (e.g. "const rate = simParams?.speed ?? 1;"). NEVER access "simParams.sliders"! Always declare state variables like "let elapsed = 0;" BEFORE "return { group, update(delta, simParams) { elapsed += delta; } };" — NEVER reference undeclared variables inside update(). Never use THREE.Timer or Date.now(). Also instancedMesh.getMatrixAt(i, _mat) ALWAYS requires 2 arguments.
4. Use HDR emissive highlights (emissiveIntensity >= 1.4 or hdrBoost: 2.6) ONLY on focal reactions/ions so UnrealBloomPass glows selectively without wrapping the whole world in an opaque sphere! (Do NOT put a giant opaque sphere closing in the camera; use open spline tubes, volumetric cones, and particle clouds in createEnvironment()).
5. Every stage must contain the complete prebuilt-compatible metadata: id, title, name, subtitle, description, narration, voiceover, equation, keyPoints, telemetry, position, cameraFocusOffset, and group. Copy the blueprint's 40-unit-spaced position and narration faithfully.
6. NEVER call scene.add()!
   - createEnvironment() MUST return { group, update(delta, simParams) {}, dispose() { disposeObject3D(group); } } (an object with .group, NOT a bare THREE.Group!).
   - createStages(scene) MUST return blueprint.stages.map((b, i) => { const built = buildStageMeshes(i); return { id: b.id, title: b.title, position: b.position, voiceover: b.voiceover, equation: '...', keyPoints: ['...'], telemetry: { Status: 'Active' }, group: built.group, update: built.update, dispose() { disposeObject3D(built.group); } }; }). NEVER leave any stage group empty, NEVER share a single Mesh across multiple stages, NEVER call aiTrackConfig.createStages(scene), and NEVER execute any code below "export const aiTrackConfig = { ... };"!
7. Keep code compact, clean and visually rich (~300-450 lines total, prefer the lower end): use concise reusable builder helpers, build NEW meshes inside buildStageMeshes(i) for every stage i, and use InstancedMesh plus loops instead of repeated individual mesh blocks. Center geometry at local (0,0,0). Zero object allocations inside update().
8. MUST export using this EXACT top-level structure:
   export const aiTrackConfig = {
     id: 'kebab-id',
     name: 'Module Title',
     icon: '✨',
     tagline: 'Short subtitle',
     isAITrack: true,
     sliders: [
       { key: 'speed', label: 'Reaction Rate', min: 0.2, max: 3, default: 1, unit: 'x' }
     ],
     createEnvironment(scene) { /* return { group, update(delta, simParams) {} } */ },
     createStages(scene) { /* return stages array */ }
   };
9. Set mesh.userData.aiPartName = 'Part Name' on every focal interactive mesh. Stage metadata, 40-unit X positions and narrations MUST match the blueprint.
10. Output ONE valid ES module starting with imports and containing export const aiTrackConfig = { ... }; with zero syntax errors.`;

const PASS2_CONTINUATION_SYSTEM = `You are continuing a partially generated JavaScript ES module for Science Explorer 3D. Follow the Three.js module rules and existing source context in the user message. Output ONLY the exact text that must be appended to the partial source. Never repeat any text already shown, never restart from imports, and do not add markdown fences, explanations, or commentary. If the shown source is already syntactically complete, output exactly __AI_TRACK_ALREADY_COMPLETE__ and nothing else. Finish all open expressions and the module cleanly.`;
const PASS2_ALREADY_COMPLETE_MARKER = '__AI_TRACK_ALREADY_COMPLETE__';

async function continuePass2IfNeeded({ code, finishReason, activeCfg, tmpDir, onProgress, onChunk }) {
  let currentCode = code;
  let currentFinishReason = finishReason;
  let syntaxCheck = checkModuleSyntaxOnly(currentCode, tmpDir);
  let needsContinuation = isLengthFinishReason(currentFinishReason) || isUnexpectedEndError(syntaxCheck.error);
  let hops = 0;

  while (needsContinuation && hops < PASS2_MAX_CONTINUATION_HOPS) {
    hops++;
    onProgress({
      step: 2,
      phase: 'continuation',
      title: `Pass 2 · Continuing truncated module (${hops}/${PASS2_MAX_CONTINUATION_HOPS})`
    });
    const sourceTail = currentCode.split('\n').slice(-PASS2_CONTINUATION_TAIL_LINES).join('\n');
    const continuationResult = await qwenChat(activeCfg, [
      { role: 'system', content: PASS2_CONTINUATION_SYSTEM },
      {
        role: 'user',
        content: `The following source is the final ${PASS2_CONTINUATION_TAIL_LINES} lines of the module, cut off exactly after its last character. Continue from that exact character. Output only the missing suffix/lines. If the final line is incomplete, output only its missing suffix before continuing. Do not repeat the excerpt. Finish the existing module with all braces, functions and exports properly closed.\n\n<partial_module_tail>\n${sourceTail}\n</partial_module_tail>`
      }
    ], {
      temperature: 0.18,
      maxTokens: PASS2_CONTINUATION_MAX_TOKENS,
      onChunk: (text) => onChunk({ phase: 'continuation', text })
    });

    const continuation = extractContinuationText(continuationResult.content);
    if (continuation.trim() === PASS2_ALREADY_COMPLETE_MARKER) {
      if (!syntaxCheck.ok) {
        throw new Error(`Qwen marked the module complete, but node --check still fails:\n${syntaxCheck.error}`);
      }
      currentFinishReason = 'stop';
      needsContinuation = false;
      break;
    }
    if (!continuation.trim()) throw new Error('Qwen returned an empty Pass 2 continuation.');

    currentCode = appendContinuation(currentCode, continuation);
    currentFinishReason = continuationResult.finishReason;
    syntaxCheck = checkModuleSyntaxOnly(currentCode, tmpDir);
    needsContinuation = isLengthFinishReason(currentFinishReason) || isUnexpectedEndError(syntaxCheck.error);
  }

  if (needsContinuation) {
    const reason = isLengthFinishReason(currentFinishReason)
      ? 'Qwen finish_reason=length'
      : syntaxCheck.error;
    throw new Error(`Pass 2 remained truncated after ${hops} continuation hops: ${reason}`);
  }
  return { code: currentCode, finishReason: currentFinishReason, syntaxCheck, continuationHops: hops };
}

async function repairPass2WithPatches({ code, initialCheck, blueprint, activeCfg, tmpDir, root, onProgress, onChunk }) {
  let currentCode = applyDeterministicAutoGuards(code).code;
  let check = initialCheck;
  let patchAttempts = 0;
  let continuationHops = 0;
  let fullRepairUsed = false;

  if (!check.ok && isUnexpectedEndError(check.error)) {
    const continued = await continuePass2IfNeeded({
      code: currentCode,
      finishReason: 'stop',
      activeCfg,
      tmpDir,
      onProgress,
      onChunk
    });
    continuationHops += continued.continuationHops;
    currentCode = applyDeterministicAutoGuards(continued.code).code;
    check = validateGeneratedModule(currentCode, tmpDir, root, blueprint.stages.length);
  }

  while (!check.ok && patchAttempts < 4) {
    patchAttempts++;
    const context = buildDiagnosticContext(currentCode, check.error);
    onProgress({ step: 3, phase: 'patch', title: `Fast surgical repair ${patchAttempts}/4 · ${check.error.split('\n')[0]}` });

    let patchFailure = '';
    try {
      const patchResult = await qwenChat(activeCfg, [
        {
          role: 'system',
          content: 'You repair a generated JavaScript ES module with a minimal exact text edit. Return ONLY one JSON object with string fields "find" and "replace". Do not use markdown or add commentary.'
        },
        {
          role: 'user',
          content: `Fix this exact validation error with one tiny, surgical JSON patch. Copy the "find" text exactly from the source excerpt and make it unique in the whole module. Keep unrelated code unchanged.\n\nExact error:\n${check.error}\n\nOffending line: ${context.lineNumber || 'not provided'}\nSource excerpt (line-number prefixes are not part of the source):\n<source_context>\n${context.excerpt}\n</source_context>\n\nReturn exactly this JSON shape: {"find":"<exact broken snippet>","replace":"<fixed snippet>"}`
        }
      ], {
        temperature: 0.1,
        maxTokens: 1024,
        onChunk: (text) => onChunk({ phase: 'patch', text })
      });
      const patch = extractJsonObject(patchResult.content);
      const applied = applyExactSourcePatch(currentCode, patch);
      if (!applied.ok) patchFailure = applied.error;
      else currentCode = applied.code;
    } catch (error) {
      patchFailure = `Could not parse or apply the surgical JSON patch: ${error.message}`;
    }

    if (patchFailure) {
      if (fullRepairUsed) {
        throw new Error(`Surgical patch could not be matched after the one full-repair fallback: ${patchFailure}`);
      }
      fullRepairUsed = true;
      onProgress({ step: 3, phase: 'full-repair-fallback', title: 'Patch did not match · Using the single full-repair fallback' });
      const repairResult = await qwenChat(activeCfg, [
        { role: 'system', content: PASS2_SYSTEM },
        {
          role: 'user',
          content: `The surgical JSON patch could not be matched (${patchFailure}). Correct this module for blueprint "${blueprint.id}". Exact validation error:\n${check.error}\n\nReturn the complete corrected ES module, keeping the existing visual design and concise reusable builder helpers.\n\n--- CURRENT MODULE ---\n${currentCode}\n--- END CURRENT MODULE ---`
        }
      ], {
        temperature: 0.2,
        maxTokens: PASS2_MAX_TOKENS,
        onChunk: (text) => onChunk({ phase: 'repair', text })
      });
      const continued = await continuePass2IfNeeded({
        code: extractCodeBlock(repairResult.content),
        finishReason: repairResult.finishReason,
        activeCfg,
        tmpDir,
        onProgress,
        onChunk
      });
      continuationHops += continued.continuationHops;
      currentCode = applyDeterministicAutoGuards(continued.code).code;
      check = validateGeneratedModule(currentCode, tmpDir, root, blueprint.stages.length);
      if (check.ok) break;
      continue;
    }

    currentCode = applyDeterministicAutoGuards(currentCode).code;
    check = validateGeneratedModule(currentCode, tmpDir, root, blueprint.stages.length);
    if (!check.ok && isUnexpectedEndError(check.error)) {
      const continued = await continuePass2IfNeeded({
        code: currentCode,
        finishReason: 'stop',
        activeCfg,
        tmpDir,
        onProgress,
        onChunk
      });
      continuationHops += continued.continuationHops;
      currentCode = applyDeterministicAutoGuards(continued.code).code;
      check = validateGeneratedModule(currentCode, tmpDir, root, blueprint.stages.length);
    }
  }

  if (!check.ok) {
    throw new Error(`Generated module still invalid after ${patchAttempts} surgical patch attempts${fullRepairUsed ? ' and the one full-repair fallback' : ''}:\n${check.error}`);
  }
  return { code: currentCode, check, patchAttempts, continuationHops, fullRepairUsed };
}

function sendSseHeaders(res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'X-Accel-Buffering': 'no'
  });
  res.flushHeaders?.();
}

function writeSse(res, event, payload) {
  if (!res.destroyed && !res.writableEnded) {
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
  }
}

async function runTrackGeneration({ prompt, cfg, root, aiDir, tmpDir, onProgress = () => {}, onChunk = () => {} }) {
  const generationStartedAt = performance.now();
  const requestedStageMatch = String(prompt || '').match(/\b(\d+)\s*[- ]stage\b/i)
    || String(prompt || '').match(/\bexactly\s+(\d+)\s+stages?\b/i);
  const requestedStageCount = requestedStageMatch && Number(requestedStageMatch[1]) >= 5 && Number(requestedStageMatch[1]) <= 7
    ? Number(requestedStageMatch[1])
    : null;
  const stageRequirement = requestedStageCount == null ? '5-7 stages' : `exactly ${requestedStageCount} stages`;
  const probe = await detectLiveQwen(cfg);
  if (!probe.online) throw new Error('Qwen 4 on port 8081 and the 8080 fallback are unavailable.');
  const activeCfg = { ...cfg, apiUrl: probe.apiUrl, model: probe.model };

  onProgress({ step: 1, phase: 'blueprint', title: `Pass 1 · Designing ${stageRequirement}` });
  let blueprint = null;
  let blueprintError = null;
  for (let attempt = 0; attempt < 2 && !blueprint; attempt++) {
    if (attempt) {
      onProgress({ step: 1, phase: 'blueprint-repair', title: 'Repairing the blueprint structure' });
    }
    try {
      const userContent = attempt === 0
        ? `User concept: ${prompt}\n\nThe blueprint must contain ${stageRequirement}.`
        : `The prior blueprint failed validation: ${blueprintError.message}. Return one corrected strict JSON blueprint with ${stageRequirement} and exactly 40 units between each centered X coordinate for this concept: ${prompt}`;
      const response = await qwenChat(activeCfg, [
        { role: 'system', content: PASS1_SYSTEM },
        { role: 'user', content: userContent }
      ], {
        temperature: attempt ? 0.2 : 0.35,
        maxTokens: 4096,
        onChunk: (text) => onChunk({ phase: 'blueprint', text })
      });
      blueprint = normalizeBlueprint(extractJsonObject(response.content), prompt.slice(0, 60), requestedStageCount);
    } catch (error) {
      blueprintError = error;
    }
  }
  if (!blueprint) throw new Error(`Pass 1 blueprint remained invalid after one repair pass: ${blueprintError?.message || 'Unknown error'}`);

  onProgress({ step: 2, phase: 'module', title: 'Pass 2 · Building the native Three.js track' });
  const moduleMessages = [
    { role: 'system', content: PASS2_SYSTEM },
    {
      role: 'user',
      content: `Blueprint (JSON):\n${JSON.stringify(blueprint)}\n\nGenerate a complete, concise ES module (~300–450 lines total, prefer the lower end) using reusable builder helpers, allow-listed SimulationVFX imports, InstancedMesh for repeated geometry, compact loops, and exactly ${blueprint.stages.length} stages. Avoid repetitive individual mesh blocks. Return the full source now.`
    }
  ];
  const moduleResult = await qwenChat(activeCfg, moduleMessages, {
    temperature: 0.38,
    maxTokens: PASS2_MAX_TOKENS,
    onChunk: (text) => onChunk({ phase: 'module', text })
  });
  let code = extractCodeBlock(moduleResult.content);
  let completedModule = await continuePass2IfNeeded({
    code,
    finishReason: moduleResult.finishReason,
    activeCfg,
    tmpDir,
    onProgress,
    onChunk
  });
  const initialContinuationHops = completedModule.continuationHops;
  code = applyDeterministicAutoGuards(completedModule.code).code;

  onProgress({ step: 3, phase: 'validate', title: 'Checking module syntax and running the 3D smoke test' });
  let check = validateGeneratedModule(code, tmpDir, root, blueprint.stages.length);
  let patchAttempts = 0;
  let repairContinuationHops = 0;
  let fullRepairUsed = false;
  if (!check.ok) {
    const repaired = await repairPass2WithPatches({
      code,
      initialCheck: check,
      blueprint,
      activeCfg,
      tmpDir,
      root,
      onProgress,
      onChunk
    });
    code = repaired.code;
    check = repaired.check;
    patchAttempts = repaired.patchAttempts;
    repairContinuationHops = repaired.continuationHops;
    fullRepairUsed = repaired.fullRepairUsed;
  }

  onProgress({ step: 4, phase: 'save', title: 'Saving the native AI Track and Obsidian note' });
  const finalPath = path.join(aiDir, `${blueprint.id}.js`);
  writeFileSync(finalPath, code, 'utf8');
  mkdirSync(OBSIDIAN_TRACKS_DIR, { recursive: true });
  const notePath = path.join(OBSIDIAN_TRACKS_DIR, `${blueprint.id}.md`);
  const stageList = blueprint.stages.map((stage, index) => (
    `${index + 1}. **${stage.title}** — ${stage.narration || stage.description}`
  )).join('\n');
  const note = [
    `# ${blueprint.name}`,
    '',
    `- AI Track ID: \`${blueprint.id}\``,
    `- Model: \`${activeCfg.model}\``,
    `- Generated: ${new Date().toISOString()}`,
    '',
    '## Prompt',
    prompt,
    '',
    '## Stage sequence',
    stageList,
    ''
  ].join('\n');
  writeFileSync(notePath, note, 'utf8');

  return {
    ok: true,
    id: blueprint.id,
    name: blueprint.name,
    model: activeCfg.model,
    modulePath: `/${MODULE_DIR_REL}/${blueprint.id}.js`,
    obsidianNotePath: notePath,
    stageCount: blueprint.stages.length,
    blueprint,
    generationTimeMs: Math.round(performance.now() - generationStartedAt),
    repair: {
      patchAttempts,
      continuationHops: initialContinuationHops + repairContinuationHops,
      fullRepairUsed
    }
  };
}

export function aiTrackPlugin() {
  return {
    name: 'vite-plugin-ai-track',
    config() {
      return {
        server: {
          watch: {
            ignored: ['**/src/modules/ai-generated/**', '**/.ai-track-tmp/**']
          }
        }
      };
    },
    configureServer(server) {
      const root = server.config.root;
      const env = loadEnv(server.config.mode, root, '');
      const cfg = {
        apiUrl: process.env.QWEN_API_URL || env.QWEN_API_URL || 'http://127.0.0.1:8081/v1/chat/completions',
        apiKey: process.env.QWEN_API_KEY || env.QWEN_API_KEY || '',
        model: process.env.QWEN_MODEL || env.QWEN_MODEL || 'qwen4-35b-a3b-ud-iq2_xs'
      };
      const aiDir = path.join(root, MODULE_DIR_REL);
      mkdirSync(aiDir, { recursive: true });
      const tmpDir = path.join(root, '.ai-track-tmp');
      mkdirSync(tmpDir, { recursive: true });
      server.watcher?.unwatch?.([aiDir, tmpDir]);

      server.middlewares.use('/api/ai-track', async (req, res, next) => {
        const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

        if (req.method === 'OPTIONS') {
          res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type'
          });
          res.end();
          return;
        }

        // ── GET /api/ai-track/health ────────────────────────────────────────
        if (req.method === 'GET' && url.pathname === '/health') {
          const qwen = await detectLiveQwen(cfg);
          const obsidian = getObsidianHealth();
          sendJson(res, 200, {
            ok: qwen.online,
            qwen,
            obsidian,
            label: `${qwen.label} · ${obsidian.label}`
          });
          return;
        }

        // ── GET /api/ai-track/list ──────────────────────────────────────────
        if (req.method === 'GET' && url.pathname === '/list') {
          try {
            const files = existsSync(aiDir)
              ? readdirSync(aiDir).filter((f) => f.endsWith('.js')).sort()
              : [];
            const tracks = files.map((file) => {
              let name = null;
              let icon = '✨';
              let tagline = '';
              let stageCount = 0;
              try {
                const src = readFileSync(path.join(aiDir, file), 'utf8');
                const cfgStart = src.indexOf('export const aiTrackConfig');
                const cfgSlice = cfgStart !== -1 ? src.slice(cfgStart, cfgStart + 600) : src;
                const mName = cfgSlice.match(/name:\s*['"`]([^'"`]+)['"`]/);
                if (mName) name = mName[1];
                const mIcon = cfgSlice.match(/icon:\s*['"`]([^'"`]+)['"`]/);
                if (mIcon) icon = mIcon[1];
                const mTag = cfgSlice.match(/tagline:\s*['"`]([^'"`]+)['"`]/);
                if (mTag) tagline = mTag[1];
                const stageMatches = src.match(/id:\s*['"`]stage-\d+['"`]/g);
                if (stageMatches) stageCount = stageMatches.length;
              } catch (e) { /* ignore */ }
              return {
                id: file.replace(/\.js$/, ''),
                name: name || file.replace(/\.js$/, ''),
                title: name || file.replace(/\.js$/, ''),
                icon,
                tagline,
                stageCount,
                modulePath: `/${MODULE_DIR_REL}/${file}`
              };
            });
            sendJson(res, 200, { ok: true, tracks });
          } catch (e) {
            sendJson(res, 500, { ok: false, error: e.message });
          }
          return;
        }

        // ── POST /api/ai-track/generate-stream ──────────────────────────────
        if (req.method === 'POST' && url.pathname === '/generate-stream') {
          let prompt;
          try {
            const body = await readBody(req);
            prompt = String(body.prompt || '').trim();
            if (!prompt) {
              sendJson(res, 400, { ok: false, error: 'Missing "prompt"' });
              return;
            }
          } catch (e) {
            sendJson(res, 400, { ok: false, error: e.message });
            return;
          }

          sendSseHeaders(res);
          writeSse(res, 'progress', { step: 0, phase: 'connect', title: 'Connecting to local Qwen 4…' });
          try {
            const result = await runTrackGeneration({
              prompt,
              cfg,
              root,
              aiDir,
              tmpDir,
              onProgress: (data) => writeSse(res, 'progress', data),
              onChunk: (data) => writeSse(res, 'chunk', data)
            });
            writeSse(res, 'complete', result);
          } catch (e) {
            writeSse(res, 'error', { ok: false, error: e.message });
          } finally {
            if (!res.writableEnded) res.end();
          }
          return;
        }

        // ── POST /api/ai-track/generate (legacy JSON client) ────────────────
        if (req.method === 'POST' && url.pathname === '/generate') {
          try {
            const body = await readBody(req);
            const prompt = String(body.prompt || '').trim();
            if (!prompt) {
              sendJson(res, 400, { ok: false, error: 'Missing "prompt"' });
              return;
            }
            const result = await runTrackGeneration({ prompt, cfg, root, aiDir, tmpDir });
            sendJson(res, 200, result);
          } catch (e) {
            sendJson(res, 502, { ok: false, error: e.message });
          }
          return;
        }

        next();
      });
    }
  };
}
