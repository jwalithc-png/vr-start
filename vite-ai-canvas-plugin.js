import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VAULT_DIR = 'C:\\local-llm\\ai-brain';
const TRACKS_DIR = path.join(VAULT_DIR, 'ai-tracks');
const HANDOFF_PATH = path.join(VAULT_DIR, 'sessions', 'active-handoff.md');
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,59}$/;
const INPUT_LIMIT = 6 * 1024 * 1024;
// 117 KB of UTF-8 leaves room for the 10,240-token completion allowance and
// chat-template overhead even for text that tokenizes close to one token/byte.
const CONTEXT_BYTE_LIMIT = 117_000;
const STREAM_STALL_TIMEOUT_MS = 90_000;
const STREAM_MAX_TIMEOUT_MS = 1_200_000;
const QWEN_PORTS = [8081, 8080];
const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const THREE_DIR = path.join(ROOT_DIR, 'node_modules', 'three');
const REALISM_KIT_PATH = path.resolve(ROOT_DIR, '..', 'ai-track-studio', 'public', 'vendor', 'realism-kit.js');
const GSAP_DIR = 'C:\\local-llm\\motion-refs\\gsap\\esm';

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.glsl': 'text/plain; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm'
};

function json(res, status, value) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(value));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > INPUT_LIMIT) {
        reject(new Error('Request body exceeds the 6 MB limit.'));
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('Request body must be valid JSON.'));
      }
    });
    req.on('error', reject);
  });
}

function slugify(value) {
  const slug = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return SLUG_RE.test(slug) ? slug : 'ai-canvas';
}

function safeSlug(value) {
  const slug = String(value || '');
  return SLUG_RE.test(slug) ? slug : '';
}

function uniqueSlug(title) {
  const base = slugify(title);
  let candidate = base;
  let suffix = 2;
  while (existsSync(path.join(TRACKS_DIR, `${candidate}.md`))) {
    const tail = `-${suffix++}`;
    candidate = `${base.slice(0, 60 - tail.length)}${tail}`;
  }
  return candidate;
}

function getLanControllerUrls() {
  const addresses = Object.values(os.networkInterfaces())
    .flatMap((entries) => entries || [])
    .filter((entry) => entry && !entry.internal && (entry.family === 'IPv4' || entry.family === 4))
    .map((entry) => entry.address);
  return [...new Set(addresses)].sort().map((address) => `https://${address}:3050/controller.html`);
}

function ensureTracksDir() {
  if (!existsSync(VAULT_DIR) || !statSync(VAULT_DIR).isDirectory()) return false;
  if (!existsSync(TRACKS_DIR)) mkdirSync(TRACKS_DIR, { recursive: false });
  return statSync(TRACKS_DIR).isDirectory();
}

function parseTrackMarkdown(markdown) {
  const readFrontmatter = (key) => {
    const match = markdown.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
    if (!match) return '';
    const raw = match[1].trim();
    try {
      return JSON.parse(raw);
    } catch {
      return raw.replace(/^['"]|['"]$/g, '');
    }
  };

  const promptData = markdown.match(/<!-- ai-canvas-prompts:([A-Za-z0-9+/=]+) -->/);
  let prompts = [];
  if (promptData) {
    try {
      const decoded = Buffer.from(promptData[1], 'base64').toString('utf8');
      const parsed = JSON.parse(decoded);
      if (Array.isArray(parsed)) prompts = parsed;
    } catch {
      prompts = [];
    }
  }

  const htmlMatch = markdown.match(/```+html\s*\r?\n([\s\S]*?)\r?\n```+/i);
  return {
    title: String(readFrontmatter('title') || 'Untitled AI Track'),
    model: String(readFrontmatter('model') || ''),
    updatedAt: String(readFrontmatter('updatedAt') || ''),
    prompts,
    html: htmlMatch ? htmlMatch[1] : ''
  };
}

function markdownFenceFor(value) {
  const runs = String(value).match(/`+/g) || [];
  const longest = runs.reduce((max, run) => Math.max(max, run.length), 0);
  return '`'.repeat(Math.max(3, longest + 1));
}

function saveTrack({ slug, title, model, html, prompts }) {
  if (!ensureTracksDir()) return '';
  const updatedAt = new Date().toISOString();
  const escapedTitle = JSON.stringify(title);
  const escapedModel = JSON.stringify(model);
  const safePrompts = prompts.slice(-100).map((item) => ({
    role: 'user',
    content: String(item?.content || item?.prompt || '').slice(0, 100_000),
    createdAt: String(item?.createdAt || updatedAt)
  }));
  const promptComment = Buffer.from(JSON.stringify(safePrompts), 'utf8').toString('base64');
  const history = safePrompts.length
    ? safePrompts.map((item, index) => {
      const body = item.content.split(/\r?\n/).map((line) => `  ${line}`).join('\n');
      return `${index + 1}. **${item.createdAt}**\n\n${body}`;
    }).join('\n\n')
    : '_No prompts recorded._';
  const fence = markdownFenceFor(html);
  const note = [
    '---',
    `title: ${escapedTitle}`,
    `slug: ${slug}`,
    `model: ${escapedModel}`,
    `updatedAt: ${updatedAt}`,
    `promptCount: ${safePrompts.length}`,
    '---',
    '',
    '## Prompt / edit history',
    '',
    history,
    '',
    `<!-- ai-canvas-prompts:${promptComment} -->`,
    '',
    '## Latest runnable HTML',
    '',
    `${fence}html`,
    html,
    fence,
    ''
  ].join('\n');
  const target = path.join(TRACKS_DIR, `${slug}.md`);
  writeFileSync(target, note, 'utf8');
  return target;
}

function readPromptContext(filePath, maxChars) {
  if (!existsSync(filePath)) return '';
  try {
    return readFileSync(filePath, 'utf8').slice(0, maxChars);
  } catch {
    return '';
  }
}

function readObsidianContext() {
  if (!existsSync(VAULT_DIR)) return '';
  const rules = readPromptContext(path.join(TRACKS_DIR, 'SYSTEM_RULES.md'), 22_000);
  const handoff = readPromptContext(HANDOFF_PATH, 18_000);
  return [
    rules ? `Obsidian AI Track rules (SYSTEM_RULES.md):\n${rules}` : '',
    handoff ? `Obsidian active handoff (active-handoff.md):\n${handoff}` : ''
  ].filter(Boolean).join('\n\n');
}

async function probeQwen() {
  for (const port of QWEN_PORTS) {
    const baseUrl = `http://127.0.0.1:${port}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    try {
      const response = await fetch(`${baseUrl}/v1/models`, { signal: controller.signal });
      if (!response.ok) continue;
      const data = await response.json().catch(() => ({}));
      const models = Array.isArray(data?.data) ? data.data.map((entry) => entry?.id).filter(Boolean) : [];
      return {
        online: true,
        url: `${baseUrl}/v1/chat/completions`,
        baseUrl,
        model: models[0] || 'Qwen 4',
        models,
        port
      };
    } catch {
      // Probe the fallback port if the primary endpoint is offline.
    } finally {
      clearTimeout(timer);
    }
  }
  return {
    online: false,
    url: 'http://127.0.0.1:8081/v1/chat/completions',
    baseUrl: '',
    model: 'Qwen 4',
    models: [],
    port: 8081
  };
}

function getObsidianStatus() {
  const connected = existsSync(VAULT_DIR) && statSync(VAULT_DIR).isDirectory();
  let tracksDir = TRACKS_DIR;
  let trackCount = 0;
  if (connected) {
    try {
      ensureTracksDir();
      trackCount = readdirSync(TRACKS_DIR, { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md') && entry.name !== 'SYSTEM_RULES.md')
        .length;
    } catch {
      tracksDir = '';
    }
  } else {
    tracksDir = '';
  }
  return { connected: connected && Boolean(tracksDir), vaultDir: VAULT_DIR, tracksDir, trackCount };
}

function sendEvent(res, event, payload) {
  if (res.destroyed || res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
}

const SYSTEM_PROMPT = `You are AI Track, a concise live-canvas coding assistant. Return one complete, self-contained runnable HTML5 document only, from <!DOCTYPE html> through </html>; no Markdown fences or explanations. Aim for roughly 3,000–5,500 output tokens when the task needs it; keep simple tasks shorter. Make a visually striking, responsive, polished experience with smooth controls and accessible labels. Keep code compact: use small reusable helpers, concise CSS, loops and THREE.InstancedMesh for repeated objects. Avoid repetitive mesh blocks, long comments, CDNs, and broken dependencies. Three.js import map: {"imports":{"three":"/vendor/three/build/three.module.js","three/addons/":"/vendor/three/examples/jsm/"}}. Include "realism-kit":"/vendor/realism-kit.js" only when available. GSAP, if present, is served at /vendor/gsap/. For edits, return the complete updated document. Keep inline JavaScript syntactically valid.`;

function utf8Length(text) {
  return Buffer.byteLength(text, 'utf8');
}

function truncateUtf8(text, maxBytes) {
  let output = '';
  let used = 0;
  for (const char of String(text)) {
    const bytes = utf8Length(char);
    if (used + bytes > maxBytes) break;
    output += char;
    used += bytes;
  }
  return output;
}

function messageBytes(messages) {
  return messages.reduce((sum, item) => sum + utf8Length(item.content) + 32, 0);
}

function makeMessages({ prompt, currentHtml, history, context, realismAvailable, continuation = false }) {
  const system = `${SYSTEM_PROMPT}${realismAvailable ? '\nThe optional realism-kit vendor is available at /vendor/realism-kit.js.' : '\nThe realism-kit vendor is unavailable; do not import it.'}${existsSync(GSAP_DIR) ? '\nGSAP modules are available under /vendor/gsap/.' : '\nGSAP is unavailable; use native browser animation APIs.'}${continuation ? '\nContinuation mode: continue immediately after the exact final character of the supplied partial HTML. Return only the missing suffix, without repeating the prefix; finish all tags so appending the suffix yields one complete valid HTML document.' : ''}`;
  const messages = [{ role: 'system', content: system }];
  if (context) messages.push({ role: 'system', content: `Optional Obsidian context:\n${context}` });

  let prior = Array.isArray(history) ? history : [];
  prior = prior.filter((item) => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string');
  // The supplied document is authoritative; avoid duplicating the last answer.
  if (currentHtml && prior.at(-1)?.role === 'assistant') prior = prior.slice(0, -1);
  messages.push(...prior.slice(-20).map((item) => ({ role: item.role, content: item.content })));
  if (currentHtml) {
    messages.push({
      role: 'assistant',
      content: continuation
        ? `Partial HTML prefix. Continue at its exact final character and do not repeat it:\n${currentHtml}`
        : `Current live canvas HTML (authoritative):\n${currentHtml}`
    });
  }
  messages.push({
    role: 'user',
    content: continuation
      ? `Continue this partial HTML exactly from its final character and complete the same runnable document. Return only the missing suffix. User request: ${prompt}`
      : prompt
  });

  const historyStart = context ? 2 : 1;
  while (
    messageBytes(messages) > CONTEXT_BYTE_LIMIT &&
    historyStart < messages.length - (currentHtml ? 2 : 1)
  ) {
    messages.splice(historyStart, 1);
  }
  if (messageBytes(messages) > CONTEXT_BYTE_LIMIT && context) {
    const contextMessage = messages[1];
    const otherBytes = messageBytes(messages) - (utf8Length(contextMessage.content) + 32);
    const available = Math.max(0, CONTEXT_BYTE_LIMIT - otherBytes - 32);
    const prefix = 'Optional Obsidian context:\n';
    contextMessage.content = `${prefix}${truncateUtf8(context, Math.max(0, available - utf8Length(prefix)))}`;
  }
  if (messageBytes(messages) > CONTEXT_BYTE_LIMIT) {
    throw new Error('This canvas and prompt exceed the safe 128K context budget. Start a new canvas or shorten the current document before editing.');
  }
  return messages;
}

function parseSseDataBlock(block) {
  const data = block.split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trimStart())
    .join('\n');
  return data;
}

async function streamCompletion({ qwen, messages, signal, onToken, maxTokens = 8192, deadlineAt = Date.now() + STREAM_MAX_TIMEOUT_MS }) {
  const controller = new AbortController();
  const forwardAbort = () => {
    if (!controller.signal.aborted) controller.abort(signal?.reason);
  };
  signal?.addEventListener('abort', forwardAbort, { once: true });
  if (signal?.aborted) forwardAbort();
  let stallTimer;
  const resetStallTimer = () => {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(() => controller.abort(new Error('Qwen stream stalled for 90 seconds without receiving data.')), STREAM_STALL_TIMEOUT_MS);
  };
  resetStallTimer();
  const ceilingTimer = setTimeout(() => controller.abort(new Error('Qwen stream reached the 20-minute safety limit.')), Math.max(1, deadlineAt - Date.now()));
  const headers = { 'Content-Type': 'application/json', Accept: 'text/event-stream' };
  const base = {
    model: qwen.model,
    messages,
    stream: true,
    temperature: 0.35,
    max_tokens: maxTokens,
    presence_penalty: 0.12,
    repeat_penalty: 1.07,
    chat_template_kwargs: { enable_thinking: false }
  };

  try {
    let response = await fetch(qwen.url, {
      method: 'POST', headers, body: JSON.stringify(base), signal: controller.signal
    });
    if (response.status === 400) {
      const details = await response.clone().text().catch(() => '');
      response = await fetch(qwen.url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: qwen.model,
          messages,
          stream: true,
          temperature: 0.35,
          max_tokens: maxTokens,
          presence_penalty: 0.12
        }),
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`Qwen returned HTTP ${response.status}: ${(await response.text()).slice(0, 500)}${details ? ` (initial request: ${details.slice(0, 180)})` : ''}`);
    } else if (!response.ok) {
      throw new Error(`Qwen returned HTTP ${response.status}: ${(await response.text()).slice(0, 500)}`);
    }
    if (!response.body) throw new Error('Qwen response did not include a streaming body.');

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = '';
    let output = '';
    let finished = false;
    while (!finished) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value?.byteLength) resetStallTimer();
      pending += decoder.decode(value, { stream: true });
      const blocks = pending.split(/\r?\n\r?\n/);
      pending = blocks.pop() || '';
      for (const block of blocks) {
        const data = parseSseDataBlock(block);
        if (!data || data === '[DONE]') {
          if (data === '[DONE]') finished = true;
          continue;
        }
        let payload;
        try { payload = JSON.parse(data); } catch { continue; }
        const delta = payload?.choices?.[0]?.delta?.content;
        const token = typeof delta === 'string' ? delta : '';
        if (token) {
          output += token;
          onToken(token);
        }
      }
    }
    if (!output.trim()) throw new Error('Qwen returned an empty completion.');
    return output;
  } catch (error) {
    if (signal?.aborted) throw signal.reason instanceof Error ? signal.reason : new Error('Generation was stopped.');
    if (controller.signal.aborted) throw controller.signal.reason instanceof Error ? controller.signal.reason : new Error('Qwen stream was interrupted.');
    throw error;
  } finally {
    clearTimeout(stallTimer);
    clearTimeout(ceilingTimer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

function stripThinkBlocks(value) {
  return String(value || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function extractHtml(raw) {
  let clean = stripThinkBlocks(raw).replace(/^```(?:html)?\s*/i, '').replace(/\s*```\s*$/i, '');
  const doctypeIndex = clean.search(/<!doctype\s+html\b/i);
  const htmlIndex = clean.search(/<html\b/i);
  const start = doctypeIndex >= 0 ? doctypeIndex : htmlIndex;
  const end = clean.toLowerCase().lastIndexOf('</html>');
  if (start < 0 || end < start) {
    const fenced = clean.match(/```html\s*\r?\n([\s\S]*?)\r?\n```/i);
    if (fenced) {
      clean = fenced[1].trim();
      const nestedEnd = clean.toLowerCase().lastIndexOf('</html>');
      const nestedStart = clean.search(/<!doctype\s+html\b|<html\b/i);
      if (nestedStart >= 0 && nestedEnd >= nestedStart) return normalizeDocument(clean.slice(nestedStart, nestedEnd + 7));
    }
    throw new Error('Qwen did not return a complete HTML document. Ask it to generate a full HTML5 document.');
  }
  return normalizeDocument(clean.slice(start, end + 7));
}

function mergeContinuedHtml(prefix, rawSuffix) {
  const completion = stripThinkBlocks(rawSuffix).replace(/^```(?:html)?\s*/i, '').replace(/\s*```\s*$/i, '');
  if (/<(?:!doctype\s+html|html\b)/i.test(completion) && /<\/html\s*>/i.test(completion)) {
    return extractHtml(completion);
  }
  return extractHtml(`${prefix}${completion}`);
}

function normalizeDocument(html) {
  let result = html.trim();
  if (!/^<!doctype\s+html/i.test(result)) result = `<!DOCTYPE html>\n${result}`;
  return result;
}

function ensureImportMap(html, includeRealism) {
  const imports = {
    three: '/vendor/three/build/three.module.js',
    'three/addons/': '/vendor/three/examples/jsm/'
  };
  if (includeRealism) imports['realism-kit'] = '/vendor/realism-kit.js';

  const existing = html.match(/<script\b[^>]*type\s*=\s*(["'])importmap\1[^>]*>([\s\S]*?)<\/script\s*>/i);
  if (existing) {
    let parsed = {};
    try { parsed = JSON.parse(existing[2]); } catch { parsed = {}; }
    const merged = { ...(parsed.imports || {}), ...imports };
    const replacement = `<script type="importmap">\n${JSON.stringify({ ...parsed, imports: merged }, null, 2)}\n</script>`;
    return html.replace(existing[0], replacement);
  }

  const script = `<script type="importmap">\n${JSON.stringify({ imports }, null, 2)}\n</script>`;
  if (/<head\b[^>]*>/i.test(html)) return html.replace(/<head\b[^>]*>/i, (head) => `${head}\n${script}`);
  return html.replace(/<html\b[^>]*>/i, (tag) => `${tag}\n<head>\n${script}\n</head>`);
}

function validateHtml(html) {
  for (const tag of ['script', 'style']) {
    const opens = (html.match(new RegExp(`<${tag}\\b`, 'gi')) || []).length;
    const closes = (html.match(new RegExp(`</${tag}\\s*>`, 'gi')) || []).length;
    if (opens !== closes) return { ok: false, error: `Unbalanced <${tag}> tags: found ${opens} opening and ${closes} closing tags.` };
  }

  const tempFiles = [];
  try {
    let inlineIndex = 0;
    const scripts = html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi);
    for (const match of scripts) {
      const attrs = match[1] || '';
      if (/\bsrc\s*=/.test(attrs) || /\btype\s*=\s*(["'])?(?:importmap|application\/json)\1/i.test(attrs)) continue;
      const source = match[2].trim();
      if (!source) continue;
      const tempPath = path.join(os.tmpdir(), `ai-canvas-inline-${process.pid}-${Date.now()}-${inlineIndex++}.mjs`);
      tempFiles.push(tempPath);
      writeFileSync(tempPath, source, 'utf8');
      const checked = spawnSync(process.execPath, ['--check', tempPath], { encoding: 'utf8', timeout: 12_000 });
      if (checked.error) return { ok: false, error: `Could not check an inline script: ${checked.error.message}` };
      if (checked.status !== 0) {
        const detail = String(checked.stderr || checked.stdout || 'Unknown JavaScript syntax error').trim();
        return { ok: false, error: detail.slice(-1800) };
      }
    }
    return { ok: true };
  } finally {
    for (const tempPath of tempFiles) {
      try { unlinkSync(tempPath); } catch { /* best effort temp cleanup */ }
    }
  }
}

function buildTrackTitle(html, prompt) {
  const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, ' ').trim();
  if (title) return title.slice(0, 100);
  const firstLine = String(prompt || '').replace(/\s+/g, ' ').trim();
  return (firstLine || 'AI Track Canvas').slice(0, 100);
}

function listTracks() {
  if (!ensureTracksDir()) return [];
  return readdirSync(TRACKS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md') && entry.name.toLowerCase() !== 'system_rules.md')
    .map((entry) => {
      const slug = entry.name.slice(0, -3);
      try {
        const parsed = parseTrackMarkdown(readFileSync(path.join(TRACKS_DIR, entry.name), 'utf8'));
        const firstPrompt = parsed.prompts.find((item) => item?.role === 'user')?.content || '';
        return {
          slug,
          title: parsed.title,
          updatedAt: parsed.updatedAt,
          promptPreview: firstPrompt.slice(0, 180),
          model: parsed.model
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

function serveFile(res, filePath) {
  if (!existsSync(filePath) || !statSync(filePath).isFile()) return false;
  const content = readFileSync(filePath);
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
    'Content-Length': content.length,
    'Cache-Control': 'no-cache'
  });
  res.end(content);
  return true;
}

function vendorPath(root, encodedSuffix) {
  let suffix;
  try { suffix = decodeURIComponent(encodedSuffix); } catch { return ''; }
  const resolvedRoot = path.resolve(root);
  const resolvedPath = path.resolve(resolvedRoot, suffix);
  if (resolvedPath !== resolvedRoot && !resolvedPath.startsWith(`${resolvedRoot}${path.sep}`)) return '';
  return resolvedPath;
}

function serveVendor(req, res, pathname, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  let target = '';
  if (pathname.startsWith('/vendor/three/')) {
    target = vendorPath(THREE_DIR, pathname.slice('/vendor/three/'.length));
  } else if (pathname === '/vendor/realism-kit.js' && existsSync(REALISM_KIT_PATH)) {
    target = REALISM_KIT_PATH;
  } else if (pathname.startsWith('/vendor/gsap/') && existsSync(GSAP_DIR)) {
    target = vendorPath(GSAP_DIR, pathname.slice('/vendor/gsap/'.length));
  } else {
    return false;
  }
  if (!target) {
    json(res, 403, { ok: false, error: 'Invalid vendor path.' });
    return true;
  }
  if (serveFile(res, target)) return true;
  next();
  return true;
}

function getRequestedUrl(req) {
  try { return new URL(req.url || '/', 'http://localhost'); } catch { return null; }
}

async function handleGenerate(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    json(res, 400, { ok: false, error: error.message });
    return;
  }
  const continueFromHtml = typeof body.continueFromHtml === 'string'
    ? body.continueFromHtml.slice(0, 2_500_000)
    : '';
  const continuing = Boolean(continueFromHtml.trim());
  const prompt = String(body.prompt || (continuing ? 'Continue and complete the partial HTML document.' : '')).trim();
  if (!prompt) {
    json(res, 400, { ok: false, error: 'Enter a prompt before generating.' });
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.flushHeaders?.();
  const controller = new AbortController();
  const deadlineAt = Date.now() + STREAM_MAX_TIMEOUT_MS;
  res.on('close', () => {
    if (!res.writableEnded) controller.abort(new Error('Canvas client disconnected.'));
  });

  let currentStage = 'probing';
  try {
    sendEvent(res, 'status', { message: 'Checking local Qwen 4…' });
    const qwen = await probeQwen();
    if (!qwen.online) throw new Error('Qwen 4 is offline on :8081 and :8080. Start your existing local model server and try again.');
    sendEvent(res, 'status', { message: `Connected to Qwen 4 on :${qwen.port}.`, model: qwen.model, port: qwen.port });

    const realismAvailable = existsSync(REALISM_KIT_PATH);
    let context = '';
    if (body.useObsidianContext !== false) context = readObsidianContext();
    const currentHtml = String(body.currentHtml || '').slice(0, 2_500_000);
    const sourceHtml = continuing ? continueFromHtml : currentHtml;
    const maxTokens = sourceHtml ? 10240 : 8192;
    const messages = makeMessages({
      prompt: prompt.slice(0, 100_000),
      currentHtml: sourceHtml,
      history: body.history,
      context,
      realismAvailable,
      continuation: continuing
    });
    const generatePass = async (passMessages, { continuation = false, maxTokens = 8192 } = {}) => {
      let raw = '';
      sendEvent(res, 'thinking', { message: 'Writing the live canvas…' });
      raw = await streamCompletion({
        qwen,
        messages: passMessages,
        signal: controller.signal,
        maxTokens,
        deadlineAt,
        onToken: (text) => sendEvent(res, 'token', { text })
      });
      const html = continuation ? mergeContinuedHtml(continueFromHtml, raw) : extractHtml(raw);
      return ensureImportMap(html, realismAvailable);
    };

    currentStage = 'generation';
    let html = await generatePass(messages, { continuation: continuing, maxTokens });
    let validation = validateHtml(html);
    if (!validation.ok) {
      currentStage = 'repair';
      sendEvent(res, 'repairing', { message: 'Checking the inline scripts found a syntax issue. Running one automatic repair pass.', error: validation.error });
      const repairContext = messages[1]?.role === 'system' ? [messages[1]] : [];
      const repairMessages = [
        messages[0],
        ...repairContext,
        { role: 'user', content: `Repair this complete HTML document. The inline JavaScript failed node --check with this exact validation error:\n${validation.error}\nReturn the entire corrected HTML5 document only.\n\nBroken HTML:\n${html}` }
      ];
      html = ensureImportMap(extractHtml(await streamCompletion({
        qwen,
        messages: repairMessages,
        signal: controller.signal,
        maxTokens: 10240,
        deadlineAt,
        onToken: (text) => sendEvent(res, 'token', { text })
      })), realismAvailable);
      validation = validateHtml(html);
      if (!validation.ok) throw new Error(`Automatic repair completed, but validation still fails: ${validation.error}`);
    }

    const title = buildTrackTitle(html, prompt);
    const requestedSlug = safeSlug(body.slug);
    const slug = requestedSlug || uniqueSlug(title);
    const priorPrompts = Array.isArray(body.history)
      ? body.history.filter((item) => item?.role === 'user' && typeof item.content === 'string').map((item) => ({ role: 'user', content: item.content, createdAt: item.createdAt }))
      : [];
    priorPrompts.push({ role: 'user', content: prompt, createdAt: new Date().toISOString() });
    const obsidianPath = saveTrack({ slug, title, model: qwen.model, html, prompts: priorPrompts });

    sendEvent(res, 'done', {
      ok: true,
      slug,
      title,
      html,
      model: qwen.model,
      port: qwen.port,
      obsidianPath,
      validation: 'passed'
    });
  } catch (error) {
    if (controller.signal.aborted && !res.writableEnded) {
      sendEvent(res, 'error', { message: String(error?.message || 'Generation stopped.'), stage: currentStage, aborted: true });
    } else {
      sendEvent(res, 'error', { message: String(error?.message || error), stage: currentStage });
    }
  } finally {
    if (!res.writableEnded) res.end();
  }
}

export function aiCanvasPlugin() {
  return {
    name: 'science-explorer-ai-canvas',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = getRequestedUrl(req);
        if (!url) return next();
        const { pathname } = url;

        if (pathname.startsWith('/vendor/')) {
          const handled = serveVendor(req, res, pathname, next);
          if (handled) return;
        }

        if (!pathname.startsWith('/api/ai-canvas/')) return next();
        if (req.method === 'OPTIONS') {
          res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
          res.end();
          return;
        }
        if (pathname === '/api/ai-canvas/status' && req.method === 'GET') {
          const [qwen, obsidian] = await Promise.all([probeQwen(), Promise.resolve(getObsidianStatus())]);
          json(res, 200, {
            ok: qwen.online,
            qwen: { online: qwen.online, url: qwen.url, model: qwen.model, port: qwen.port, contextWindow: 131072 },
            lanUrls: getLanControllerUrls(),
            obsidian
          });
          return;
        }
        if (pathname === '/api/ai-canvas/history' && req.method === 'GET') {
          const tracks = listTracks();
          json(res, 200, { ok: true, tracks, obsidian: getObsidianStatus() });
          return;
        }
        if (pathname === '/api/ai-canvas/load' && req.method === 'GET') {
          const slug = safeSlug(url.searchParams.get('slug'));
          if (!slug) return json(res, 400, { ok: false, error: 'A valid saved track slug is required.' });
          const filePath = path.join(TRACKS_DIR, `${slug}.md`);
          if (!existsSync(filePath) || !statSync(filePath).isFile()) return json(res, 404, { ok: false, error: 'Saved AI Track not found.' });
          const parsed = parseTrackMarkdown(readFileSync(filePath, 'utf8'));
          if (!parsed.html) return json(res, 422, { ok: false, error: 'Saved note does not contain a runnable HTML block.' });
          json(res, 200, { ok: true, slug, title: parsed.title, html: parsed.html, prompts: parsed.prompts, model: parsed.model });
          return;
        }
        if (pathname === '/api/ai-canvas/generate' && req.method === 'POST') {
          await handleGenerate(req, res);
          return;
        }
        json(res, 404, { ok: false, error: 'Unknown AI Canvas endpoint.' });
      });
    }
  };
}
