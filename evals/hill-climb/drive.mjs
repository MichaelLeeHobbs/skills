// Drives one screen the way a person would, and counts what it took. Node built-ins and an installed Chrome or Edge only.
//
//   node drive.mjs open <file, folder or url> --session <dir> [--size 1280x800] [--phone] [--net] [--init <file.js>] [--profile <dir>]
//   node drive.mjs <command> ...            (run from the folder that holds session/, or pass --session <dir>)
//   node drive.mjs signin <profile dir> <url>   (a person at a terminal signs a profile in by hand, once)
//
// --profile opens a copy of a profile signed in with signin, so a walk can reach a screen behind a sign-in. The copy is
// thrown away at close: the walk never changes the profile, and two walks can use it at once.
//
// Commands: look | click <ref> | at <x> <y> | type <ref> <text> | choose <ref> <option> | slide <ref> <value>
//           key <name> | drag <ref> <ref|x,y> | scroll <up|down> [ref] | note <dead-end|wrong-field|unclear> <text>
//           done-step <id> | text | size <WxH> [--phone] | shot <name> [--full] | close
//
// Exit 0 when the command ran, 1 when the page or browser refused it, 2 on a usage error.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, closeSync, cpSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readlinkSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createTcpServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const self = fileURLToPath(import.meta.url);
// climb.mjs sets this to true in a climb's copy, which sits in <climb folder>/tools/.
const CONFINED = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const IDLE_MS = 10 * 60 * 1000;
const isoDate = (t) => (/^\d{4}-\d{2}-\d{2}$/.test(t.trim()) && !Number.isNaN(Date.parse(t.trim())) ? t.trim() : null);

function flags(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--phone' || a === '--net' || a === '--full') out[a.slice(2)] = true;
    else if (a === '--session' || a === '--size' || a === '--init' || a === '--profile') out[a.slice(2)] = argv[++i];
    else out._.push(a);
  }
  return out;
}

const isUrl = (t) => /^[a-z][a-z0-9+.-]+:/i.test(t);

const climbRoot = () => realpathSync.native(resolve(dirname(self), '..'));

// A path is checked after links are followed, so a link inside the folder cannot point out of it.
function inClimbFolder(p) {
  const root = climbRoot();
  let real;
  try { real = realpathSync.native(resolve(p)); } catch { throw new Error(`no such file: ${p}`); }
  const rel = relative(root, real);
  if (isAbsolute(rel) || rel.split(sep)[0] === '..') throw new Error(`${p} is outside this climb's folder; a climb opens only its own files`);
  return real;
}

// The settings file can be written by hand, so the daemon checks it again rather than trusting the client.
function confine(cfg) {
  if (!CONFINED) return cfg;
  if (isUrl(cfg.target)) throw new Error('a climb opens its own files, no web addresses');
  if (cfg.profile) throw new Error('a climb uses no signed-in profile');
  const [path, query] = cfg.target.split('?');
  return { ...cfg, target: inClimbFolder(path) + (query === undefined ? '' : '?' + query), init: cfg.init && inClimbFolder(cfg.init), net: false };
}

// Windows holds lockfile open, unshared, while the browser runs; elsewhere SingletonLock names the browser's process.
function profileInUse(dir) {
  const lock = join(dir, 'lockfile');
  if (existsSync(lock)) { try { closeSync(openSync(lock, 'r+')); } catch { return true; } }
  try { process.kill(Number(readlinkSync(join(dir, 'SingletonLock')).split('-').pop()), 0); return true; } catch { return false; }
}

function checkProfile(dir) {
  if (!existsSync(join(dir, 'Local State'))) throw new Error(`${dir} is not a browser profile: sign it in first with node drive.mjs signin ${dir} <url>`);
  if (profileInUse(dir)) throw new Error(`${dir} is open in a browser: close that browser first`);
}

const NOT_COPIED = new Set(['Cache', 'Code Cache', 'GPUCache', 'GrShaderCache', 'GraphiteDawnCache', 'ShaderCache', 'DawnGraphiteCache', 'DawnWebGPUCache', 'Crashpad', 'lockfile', 'SingletonLock', 'SingletonCookie', 'SingletonSocket', 'DevToolsActivePort',
  // Saved passwords and autofill: a walk that reaches a sign-in form must not fill it in from the profile.
  'Login Data', 'Login Data-journal', 'Login Data For Account', 'Login Data For Account-journal', 'Web Data', 'Web Data-journal']);
const copyProfile = (from, to) => cpSync(from, to, { recursive: true, filter: (p) => !NOT_COPIED.has(basename(p)) });

function findBrowser() {
  const found = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean).find((p) => existsSync(p));
  if (!found) throw new Error('no Chrome or Edge found; set CHROME');
  return found;
}

// ---------------------------------------------------------------- in-page code

// Runs in the page. Lists what a sighted person could act on in the current viewport.
function pageLook() {
  const refs = (window.__hcRefs = []);
  const vw = innerWidth, vh = innerHeight;
  const clean = (s) => [...(s || '')].filter((c) => !(c >= String.fromCharCode(0x200b) && c <= String.fromCharCode(0x200d))).join('').replace(/\s+/g, ' ').trim();
  const seen = (el) => {
    if (el.checkVisibility && !el.checkVisibility()) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
  };
  const sel = 'a[href],button,input,select,textarea,summary,[contenteditable=""],[contenteditable=true],[role=button],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=slider],[role=combobox],[role=option],[role=menuitem],[role=menuitemradio],[role=link],[role=treeitem],[draggable=true],[tabindex]:not([tabindex="-1"]),[onclick]';
  const roots = [document];
  const els = [];
  while (roots.length) {
    const root = roots.pop();
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) roots.push(el.shadowRoot);
      const pointer = getComputedStyle(el).cursor === 'pointer' && (!el.parentElement || getComputedStyle(el.parentElement).cursor !== 'pointer');
      if (el.matches(sel) || pointer) els.push(el);
    }
  }
  const labelOf = (el) => {
    if (el.labels && el.labels.length) {
      return clean([...el.labels].map((l) => {
        const c = l.cloneNode(true);
        for (const x of c.querySelectorAll('select,input,textarea,button,output,script,style')) x.remove();
        return c.textContent;
      }).join(' '));
    }
    const by = el.getAttribute('aria-labelledby');
    if (by) {
      const t = clean(by.split(/\s+/).map((id) => document.getElementById(id)?.innerText || '').join(' '));
      if (t) return t;
    }
    return '';
  };
  const hit = (x, y) => {
    let top = document.elementFromPoint(x, y);
    for (let inner; top?.shadowRoot && (inner = top.shadowRoot.elementFromPoint(x, y)) && inner !== top;) top = inner;
    return top;
  };
  // The part of a control left after its scrolling ancestors and the window cut it off.
  const clip = (el, r) => {
    const c = { l: Math.max(r.left, 0), t: Math.max(r.top, 0), r: Math.min(r.right, vw), b: Math.min(r.bottom, vh) };
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflow === 'visible') continue;
      const q = p.getBoundingClientRect();
      c.l = Math.max(c.l, q.left); c.t = Math.max(c.t, q.top); c.r = Math.min(c.r, q.right); c.b = Math.min(c.b, q.bottom);
    }
    return c.r - c.l > 2 && c.b - c.t > 2 ? c : null;
  };
  const lines = [];
  let hidden = 0, shapes = 0;
  for (const el of els) {
    let r = el.getBoundingClientRect();
    let target = el;
    if ((r.width < 3 || r.height < 3 || !seen(el)) && el.labels && el.labels[0]) { target = el.labels[0]; r = target.getBoundingClientRect(); }
    if (r.width < 3 || r.height < 3 || !seen(target)) continue;
    if (el.tagName === 'LABEL' && el.control) continue;
    const c = clip(target, r);
    if (!c) continue;
    const spots = [[0.5, 0.5], [0.1, 0.5], [0.9, 0.5], [0.5, 0.15], [0.5, 0.85]].map(([a, b]) => [c.l + (c.r - c.l) * a, c.t + (c.b - c.t) * b]);
    const spot = spots.find(([x, y]) => {
      const top = hit(x, y);
      return top && (target.contains(top) || (el.labels && [...el.labels].some((l) => l.contains(top))));
    });
    if (!spot) { hidden++; continue; }
    const [cx, cy] = spot;
    if (el instanceof SVGElement && !clean(el.textContent) && !el.getAttribute('aria-label')) { shapes++; continue; }
    const tag = el.tagName.toLowerCase();
    const role = el.getAttribute('role') || (tag === 'a' ? 'link' : tag === 'input' ? (el.type || 'text') + ' field' : tag === 'select' ? 'dropdown' : tag === 'textarea' ? 'text area' : tag === 'summary' ? 'disclosure' : tag === 'button' ? 'button' : 'clickable');
    const text = clean(el.innerText || (tag === 'input' && /^(button|submit|reset)$/.test(el.type) ? el.value : ''));
    const label = labelOf(el);
    let name = tag === 'select' ? label : text || label;
    if (!name) {
      const tip = clean(el.getAttribute('aria-label') || el.title || el.querySelector?.('[aria-label],title')?.getAttribute('aria-label') || '');
      name = /field|dropdown|text area/.test(role) ? (tip ? `(no visible label; assistive name "${tip}")` : '(no visible label)') : tip ? `(icon; tooltip "${tip}")` : '(icon, no text)';
    } else name = `"${name.slice(0, 90)}"`;
    const bits = [];
    if (tag === 'input' || tag === 'textarea') {
      if (/^(checkbox|radio)$/.test(el.type)) bits.push(el.checked ? 'on' : 'off');
      else if (el.type === 'password') bits.push(el.value ? 'filled in' : 'empty');
      else if (!/^(button|submit|reset)$/.test(el.type)) bits.push(`value "${String(el.value).slice(0, 120)}"`);
      if (el.placeholder && !el.value) bits.push(`hint "${el.placeholder}"`);
      if (el.type === 'range') bits.push(`from ${el.min || 0} to ${el.max || 100}, step ${el.step || 1}`);
      if (el.readOnly) bits.push('read only');
    }
    if (tag === 'select') {
      const o = [...el.options].map((x) => clean(x.text));
      bits.push(`chosen "${clean(el.selectedOptions[0]?.text)}"`, `${o.length} options: ${o.slice(0, 40).join(' / ')}${o.length > 40 ? ' / ...' : ''}`);
    }
    for (const a of ['aria-checked', 'aria-selected', 'aria-pressed', 'aria-expanded', 'aria-valuenow']) if (el.hasAttribute(a)) bits.push(a.slice(5) + ' ' + el.getAttribute(a));
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') bits.push('greyed out');
    if (el.getAttribute('aria-invalid') === 'true') bits.push('marked invalid');
    if (document.activeElement === el) bits.push('focused');
    // A control keeps its number for as long as it exists, so a number read earlier never lands on a neighbour.
    const n = (target.__hcId ??= window.__hcNext = (window.__hcNext || 0) + 1);
    refs[n - 1] = target;
    target.__hcField = el;
    target.__hcSpot = [cx, cy];
    lines.push(`[${n}] ${role} ${name}${bits.length ? ', ' + bits.join(', ') : ''} @${Math.round(cx)},${Math.round(cy)}`);
  }
  if (shapes) lines.push(`(${shapes} clickable shapes on a drawing; use at <x> <y>)`);
  if (hidden) lines.push(`(${hidden} controls are behind something)`);
  const words = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = clean(n.data);
    if (!t || !n.parentElement || /^(SCRIPT|STYLE|NOSCRIPT|OPTION)$/.test(n.parentElement.tagName) || !seen(n.parentElement)) continue;
    range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    if (r.width && clip(n.parentElement, r)) words.push(t);
  }
  const doc = document.scrollingElement;
  return { lines, text: words.join(' | ').slice(0, 3500), scroll: { y: Math.round(doc.scrollTop), view: vh, height: doc.scrollHeight }, title: document.title, url: location.href };
}

// Runs in the page. Everything a visible change would alter, minus hover and button focus.
function pageState() {
  const vals = [...document.querySelectorAll('input,select,textarea')].map((e) => (/^(checkbox|radio)$/.test(e.type) ? e.checked : e.value)).join('');
  const a = document.activeElement;
  const focus = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) ? [...document.querySelectorAll(a.tagName)].indexOf(a) + a.tagName : '';
  const scroll = [...document.querySelectorAll('*')].filter((e) => e.scrollTop || e.scrollLeft).map((e) => e.scrollTop + ',' + e.scrollLeft).join(';');
  const canvas = [...document.querySelectorAll('canvas')].map((c) => { try { return c.toDataURL('image/jpeg', 0.2).slice(-400); } catch { return ''; } }).join('');
  return { content: document.body.innerHTML + vals + canvas + location.href, transient: focus + scroll };
}

function pageAllText() {
  const t = document.body.innerText;
  const vals = [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=password]),textarea,select')].map((e) => (e.tagName === 'SELECT' ? e.selectedOptions[0]?.text : e.value)).filter(Boolean);
  return t + '\n[field values] ' + vals.join(' | ');
}

// Runs in the page before its own scripts. A link out of the screen is reported, not followed: there is nothing behind it.
function reportLeaving(net) {
  if (!net) window.print = () => console.log('__hc_print');
  addEventListener('click', (e) => {
    const a = e.composedPath().find((x) => x.tagName === 'A' && x.getAttribute('href'));
    if (!a || e.defaultPrevented) return;
    const to = new URL(a.href, location.href), here = new URL(location.href);
    const same = to.origin === here.origin && to.pathname === here.pathname && to.search === here.search;
    if (same && (to.hash.length < 2 || document.getElementById(decodeURIComponent(to.hash.slice(1))))) return;
    if (!same && !net) e.preventDefault();
    console.log('__hc_leaves', a.getAttribute('href'));
  });
}

// ---------------------------------------------------------------- daemon

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };

// A built app (a folder with index.html) loads ES modules, which browsers refuse over file://. A climb's page is always
// served this way, because a page from file:// may load or navigate to any other local file, and one from http:// may not.
function serveFolder(dir) {
  const root = resolve(dir);
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = join(root, path.endsWith('/') ? path + 'index.html' : path);
    if (!file.startsWith(root + sep) || !existsSync(file)) { res.writeHead(404).end(); return; }
    if (CONFINED) try { inClimbFolder(file); } catch { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${server.address().port}/`)));
}

// Offline sends every request through a proxy that hangs up at once, so a literal IP address fails as fast as a
// host name does. Loopback goes through it too, except the screen's own address when that is on this machine.
async function offlineArgs(url) {
  const refuse = createTcpServer((s) => s.destroy());
  const port = await new Promise((r) => refuse.listen(0, '127.0.0.1', () => r(refuse.address().port)));
  const { protocol, hostname, host } = new URL(url);
  const own = /^https?:$/.test(protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(hostname) ? ';' + host : '';
  return [
    `--proxy-server=http://127.0.0.1:${port}`, `--proxy-bypass-list=<-loopback>${own}`,
    '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost',
  ];
}

async function screenUrl(target) {
  if (isUrl(target)) return target;
  const [path, query] = target.split('?'), q = query === undefined ? '' : '?' + query;
  const folder = statSync(path).isDirectory();
  if (!CONFINED) return folder ? (await serveFolder(path)) + q : pathToFileURL(target).href;
  const root = climbRoot(), rel = relative(root, path).split(sep).map(encodeURIComponent).join('/');
  return (await serveFolder(root)) + (rel && folder ? rel + '/' : rel) + q;
}

async function serve(config) {
  const cfg = confine(config);
  const { target, session, size, phone, net, init } = cfg;
  const url = await screenUrl(target);
  const profile = mkdtempSync(join(tmpdir(), 'hc-drive-'));
  if (cfg.profile) {
    try { checkProfile(cfg.profile); copyProfile(cfg.profile, profile); } catch (e) { rmSync(profile, { recursive: true, force: true }); throw e; }
  }
  const args = ['--headless=new', '--hide-scrollbars', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--mute-audio', '--lang=en-US', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--window-size=1280,900'];
  if (!net) args.push(...(await offlineArgs(url)));
  const chrome = spawn(findBrowser(), [...args, 'about:blank'], { stdio: 'ignore' });
  const logFile = join(session, 'actions.jsonl');
  const state = { n: 0, shots: 0, events: [], seenStates: new Map(), typed: new Map(), phone: !!phone, size };
  let stopping = false;
  const stop = async (code) => {
    if (stopping) return;
    stopping = true;
    try { await cdp('Browser.close', {}, null); } catch { chrome.kill(); }
    await sleep(400);
    for (let i = 0; i < 5; i++) { try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); break; } catch { await sleep(300); } }
    rmSync(join(session, 'drive.json'), { force: true });
    process.exit(code);
  };
  chrome.on('exit', () => stop(1));

  let port;
  for (let i = 0; i < 100 && !port; i++) { await sleep(100); try { port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n'); } catch { /* not up yet */ } }
  if (!port) throw new Error('browser did not start');
  const ws = new WebSocket(`ws://127.0.0.1:${port[0]}${port[1]}`);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('cannot reach browser')); });
  let id = 0, sid = null, dragData = null;
  const waiting = new Map();
  function cdp(method, params = {}, s = sid, ms = 20000) {
    return new Promise((res, rej) => {
      const k = ++id;
      const timer = setTimeout(() => { waiting.delete(k); rej(new Error(method + ' timed out')); }, ms);
      waiting.set(k, { res: (v) => { clearTimeout(timer); res(v); }, rej: (e) => { clearTimeout(timer); rej(e); } });
      ws.send(JSON.stringify({ id: k, method, params, ...(s ? { sessionId: s } : {}) }));
    });
  }
  ws.onmessage = (m) => {
    const o = JSON.parse(m.data);
    if (o.id) { const w = waiting.get(o.id); waiting.delete(o.id); if (w) o.error ? w.rej(new Error(o.error.message)) : w.res(o.result); return; }
    if (o.method === 'Page.javascriptDialogOpening') { state.events.push({ kind: 'dialog', text: o.params.message }); cdp('Page.handleJavaScriptDialog', { accept: true, promptText: o.params.defaultPrompt || '' }).catch(() => {}); }
    if (o.method === 'Browser.downloadWillBegin') state.events.push({ kind: 'download', text: o.params.suggestedFilename });
    if (o.method === 'Runtime.exceptionThrown') state.events.push({ kind: 'page-error', text: (o.params.exceptionDetails.exception?.description || o.params.exceptionDetails.text).split('\n')[0] });
    if (o.method === 'Runtime.consoleAPICalled' && o.params.args[0]?.value === '__hc_print') state.events.push({ kind: 'print', text: 'the print dialog opened' });
    if (o.method === 'Runtime.consoleAPICalled' && o.params.args[0]?.value === '__hc_leaves') state.events.push({ kind: 'link', text: `leads out of this screen, to ${o.params.args[1]?.value}` });
    if (o.method === 'Target.targetCreated' && o.params.targetInfo.type === 'page' && o.params.targetInfo.openerId) state.events.push({ kind: 'new-tab', text: o.params.targetInfo.url || 'a new tab opened' });
    if (o.method === 'Input.dragIntercepted') dragData = o.params.data;
  };
  ws.onclose = () => stop(1);

  const { targetInfos } = await cdp('Target.getTargets', {}, null);
  const page = targetInfos.find((t) => t.type === 'page');
  sid = (await cdp('Target.attachToTarget', { targetId: page.targetId, flatten: true }, null)).sessionId;
  await cdp('Page.enable'); await cdp('Runtime.enable');
  await cdp('Target.setDiscoverTargets', { discover: true }, null);
  // Nothing is ever saved to disk: the file name in the event is all a judge needs.
  await cdp('Browser.setDownloadBehavior', { behavior: 'deny', eventsEnabled: true }, null);
  await cdp('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }, null).catch(() => {});
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(${reportLeaving})(${!!net});` + (init ? readFileSync(init, 'utf8') : '') });
  const setSize = async (s, ph) => {
    const [width, height] = s.split('x').map(Number);
    state.size = s; state.phone = !!ph;
    await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!ph });
    await cdp('Emulation.setTouchEmulationEnabled', { enabled: !!ph });
  };
  await setSize(size, phone);

  const evaluate = async (fn, ...a) => {
    const r = await cdp('Runtime.evaluate', { expression: `(${fn})(${a.map((x) => JSON.stringify(x)).join(',')})`, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] || 'page script failed');
    return r.result.value;
  };
  const hash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 12);
  const snap = async () => { const s = await evaluate(pageState); return { content: hash(s.content), full: hash(s.content + s.transient) }; };
  const settle = async () => {
    let last = '';
    for (let i = 0; i < 14; i++) { await sleep(150); const s = (await snap().catch(() => ({ full: 'nav' + i }))).full; if (s === last) return; last = s; }
  };
  const shot = async (name, full) => {
    const p = { format: 'png' };
    if (full) {
      const m = await cdp('Page.getLayoutMetrics');
      const [w] = state.size.split('x').map(Number);
      p.captureBeyondViewport = true;
      p.clip = { x: 0, y: 0, width: w, height: Math.min(Math.ceil(m.cssContentSize.height), 3000), scale: 1 };
    }
    const file = join(session, 'shots', name + '.png');
    writeFileSync(file, Buffer.from((await cdp('Page.captureScreenshot', p)).data, 'base64'));
    return file;
  };
  const look = async () => {
    const v = await evaluate(pageLook);
    const file = await shot('view');
    const more = v.scroll.y + v.scroll.view < v.scroll.height - 4 ? `${v.scroll.height - v.scroll.y - v.scroll.view}px more below` : 'nothing more below';
    return `screenshot: ${file.replaceAll('\\', '/')}\nscrolled ${v.scroll.y}px, ${more}\ntext on screen: ${v.text}\ncontrols on screen:\n${v.lines.join('\n') || '(none)'}`;
  };
  const point = async (ref) => {
    const xy = /^(\d+),(\d+)$/.exec(ref);
    if (xy) return { x: +xy[1], y: +xy[2] };
    const p = await evaluate((i) => {
      const el = window.__hcRefs?.[i - 1];
      if (!el || !el.isConnected) return null;
      const r = el.getBoundingClientRect();
      const s = el.__hcSpot;
      if (s && s[0] >= r.left && s[0] <= r.right && s[1] >= r.top && s[1] <= r.bottom) return { x: s[0], y: s[1] };
      return { x: Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1), y: Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1) };
    }, Number(ref));
    if (!p) throw new Error(`no control [${ref}] on the screen now; run look again`);
    return p;
  };
  const mouse = (type, p, o = {}) => cdp('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...o });
  const click = async (p) => { await mouse('mouseMoved', p, { button: 'none', buttons: 0 }); await mouse('mousePressed', p); await mouse('mouseReleased', p); };
  const KEYS = { enter: [13, 'Enter', '\r'], tab: [9, 'Tab'], escape: [27, 'Escape'], backspace: [8, 'Backspace'], delete: [46, 'Delete'], arrowup: [38, 'ArrowUp'], arrowdown: [40, 'ArrowDown'], arrowleft: [37, 'ArrowLeft'], arrowright: [39, 'ArrowRight'], home: [36, 'Home'], end: [35, 'End'], space: [32, ' ', ' '] };
  const press = async (spec) => {
    const parts = spec.toLowerCase().split('+'), k = parts.pop();
    const modifiers = (parts.includes('alt') ? 1 : 0) | (parts.includes('ctrl') ? 2 : 0) | (parts.includes('shift') ? 8 : 0);
    const [code, key, text] = KEYS[k] || [k.toUpperCase().charCodeAt(0), k, modifiers & 3 ? undefined : k];
    const base = { windowsVirtualKeyCode: code, key, code: key.length === 1 && /[a-z]/i.test(key) ? 'Key' + key.toUpperCase() : key, modifiers };
    await cdp('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text ? { text } : {}), ...(k === 'a' && modifiers === 2 ? { commands: ['selectAll'] } : {}) });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  };
  const typeText = async (t) => {
    for (const c of t) {
      const up = c.toUpperCase();
      const code = /[a-z0-9]/i.test(c) ? up.charCodeAt(0) : 0;
      await cdp('Input.dispatchKeyEvent', { type: 'keyDown', text: c, key: c, windowsVirtualKeyCode: code });
      await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: c, windowsVirtualKeyCode: code });
    }
  };
  const field = (ref) => evaluate((i) => {
    const el = window.__hcRefs?.[i - 1]?.__hcField;
    if (!el) return null;
    const all = [...document.querySelectorAll('input,select,textarea,[contenteditable]')];
    return { tag: el.tagName, type: el.type || '', value: el.type === 'password' ? (el.value ? '(hidden)' : '') : el.value ?? el.innerText, key: el.id || el.name || 'field' + all.indexOf(el), label: (el.labels?.[0]?.innerText || el.getAttribute('aria-label') || el.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 60), invalid: el.getAttribute('aria-invalid') === 'true' || (el.validity ? !el.validity.valid : false) };
  }, Number(ref));

  const verbs = {
    async click([ref]) { const p = await point(ref); await click(p); return {}; },
    async at([x, y]) { await click({ x: Number(x), y: Number(y) }); return {}; },
    async type([ref, ...rest]) {
      const text = rest.join(' ');
      const f = await field(ref);
      const p = await point(ref);
      // Typed keys land in the browser's own day, month and year boxes in the machine's order, so a full date is set as the calendar would set it.
      const day = f?.type === 'date' ? isoDate(text) : null;
      if (f?.type === 'date' && !day) throw new Error('write the date as year-month-day, like 2027-03-15');
      if (day) await evaluate((i, v) => {
        const el = window.__hcRefs[i - 1].__hcField;
        el.focus();
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
        el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
      }, Number(ref), day);
      else if (f && /^(time|month|week|datetime-local)$/.test(f.type)) await evaluate((i) => window.__hcRefs[i - 1].__hcField.focus(), Number(ref));
      else { await click(p); await press('ctrl+a'); }
      if (!day) await typeText(text);
      await sleep(80);
      const g = await field(ref);
      const out = { field: g?.label || g?.key, text };
      const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9.]/g, '');
      if (g && g.value !== undefined) {
        out.value = g.value;
        const asDate = /^(date|month|week|datetime-local|time)$/.test(g.type);
        if (asDate ? !g.value : norm(g.value) !== norm(text)) out.moment = `refused: typed "${text}", field holds "${g.value}"`;
        else if (g.invalid) out.moment = `invalid: the field rejects "${text}"`;
        const before = state.typed.get(g.key);
        if (before !== undefined && before !== text) out.moment ??= `retyped: "${before}" became "${text}"`;
        else if (before === undefined && [...state.typed].some(([k, v]) => v === text && text.length > 3 && k !== g.key)) out.again = true;
        state.typed.set(g.key, text);
      } else out.moment = 'refused: this is not something you can type into';
      return out;
    },
    async choose([ref, ...rest]) {
      const want = rest.join(' ');
      const r = await evaluate((i, w) => {
        const at = window.__hcRefs?.[i - 1];
        if (!at?.isConnected) return { err: `no control [${i}] on the screen now; run look again` };
        const el = at.__hcField;
        if (!el || el.tagName !== 'SELECT') return { err: 'not a plain dropdown; click it and pick from what opens' };
        const o = [...el.options].find((x) => x.text.trim().toLowerCase() === w.toLowerCase()) || [...el.options].find((x) => x.text.toLowerCase().includes(w.toLowerCase()));
        if (!o) return { err: 'no option like that' };
        el.focus();
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, o.value);
        el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
        return { value: o.text };
      }, Number(ref), want);
      if (r.err) throw new Error(r.err);
      return r;
    },
    async slide([ref, value]) {
      const g = await evaluate((i) => {
        const el = window.__hcRefs?.[i - 1]?.__hcField;
        if (!el || el.type !== 'range') return null;
        const r = el.getBoundingClientRect();
        return { l: r.left, w: r.width, y: r.top + r.height / 2, min: Number(el.min || 0), max: Number(el.max || 100), v: Number(el.value) };
      }, Number(ref));
      if (!g) throw new Error('not a plain slider; use drag');
      const thumb = 16;
      const x = (v) => g.l + thumb / 2 + ((v - g.min) / (g.max - g.min)) * (g.w - thumb);
      await mouse('mouseMoved', { x: x(g.v), y: g.y }, { button: 'none', buttons: 0 });
      await mouse('mousePressed', { x: x(g.v), y: g.y });
      await mouse('mouseMoved', { x: x(Number(value)), y: g.y });
      await mouse('mouseReleased', { x: x(Number(value)), y: g.y });
      const f = await field(ref);
      return { value: f?.value, ...(Number(f?.value) === Number(value) ? {} : { moment: `missed: aimed for ${value}, slider landed on ${f?.value}` }) };
    },
    async key([name]) { if (!name) throw new Error('name a key'); await press(name); return {}; },
    async drag([from, to]) {
      const a = await point(from), b = await point(to);
      dragData = null;
      await cdp('Input.setInterceptDrags', { enabled: true });
      await mouse('mouseMoved', a, { button: 'none', buttons: 0 }); await mouse('mousePressed', a);
      for (let i = 1; i <= 8; i++) { await mouse('mouseMoved', { x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8 }); await sleep(30); }
      if (dragData) for (const type of ['dragEnter', 'dragOver', 'drop']) { await cdp('Input.dispatchDragEvent', { type, x: b.x, y: b.y, data: dragData }); await sleep(60); }
      await mouse('mouseReleased', b);
      await cdp('Input.setInterceptDrags', { enabled: false });
      return {};
    },
    async scroll([dir, ref]) {
      const [w, h] = state.size.split('x').map(Number);
      await cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', ...(ref ? await point(ref) : { x: w / 2, y: h / 2 }), deltaX: 0, deltaY: (dir === 'up' ? -1 : 1) * h * 0.8 });
      await sleep(250);
      return {};
    },
  };

  const run = async (cmd, a, f) => {
    if (cmd === 'look') return look();
    if (cmd === 'text') return evaluate(pageAllText);
    if (cmd === 'size') { await setSize(a[0], f.phone); await settle(); return 'ok'; }
    if (cmd === 'shot') return shot(a[0], f.full);
    const rec = { n: ++state.n, cmd, args: a };
    const write = () => appendFileSync(logFile, JSON.stringify(rec) + '\n');
    if (cmd === 'note') { rec.kind = a[0]; rec.text = a.slice(1).join(' '); write(); return 'noted'; }
    if (cmd === 'done-step') { rec.step = a[0]; rec.text = await evaluate(pageAllText); rec.shot = await shot('step-' + String(a[0]).replace(/\W/g, '')); write(); return 'recorded'; }
    if (!verbs[cmd]) throw Object.assign(new Error('unknown command ' + cmd), { usage: true });
    if (/^\d+$/.test(a[0] || '') && cmd !== 'at') rec.on = await evaluate((i) => { const e = window.__hcRefs?.[i - 1]?.__hcField; return e ? (e.labels?.[0]?.innerText || e.innerText || e.getAttribute('aria-label') || e.title || e.placeholder || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 70) : null; }, Number(a[0]));
    const before = await snap();
    state.seenStates.set(before.content, state.seenStates.get(before.content) ?? state.n - 1);
    state.events.length = 0;
    try { Object.assign(rec, await verbs[cmd](a)); } catch (e) { rec.error = e.message; write(); throw e; }
    await settle();
    const after = await snap();
    if (state.events.length) rec.events = [...state.events];
    if (after.full === before.full && !state.events.length && cmd !== 'scroll') rec.nothing = true;
    const prior = state.seenStates.get(after.content);
    if (prior !== undefined && after.content !== before.content && state.n - prior >= 2 && cmd !== 'scroll') rec.backTo = prior;
    write();
    const says = [rec.nothing && 'Nothing on the page changed.', rec.moment, ...(rec.events || []).map((e) => `${e.kind}: ${e.text}`)].filter(Boolean);
    return (says.length ? says.join('\n') + '\n' : '') + (await look());
  };

  await cdp('Page.navigate', { url }, sid, net ? 60000 : 20000);
  await sleep(net ? 3500 : 900);
  await settle();

  let idle = setTimeout(() => stop(0), IDLE_MS);
  let chain = Promise.resolve();
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      clearTimeout(idle); idle = setTimeout(() => stop(0), IDLE_MS);
      chain = chain.then(async () => {
        const { cmd, args, f } = JSON.parse(body);
        if (cmd === 'close') { res.end(JSON.stringify({ ok: true, out: 'closed' })); setTimeout(() => stop(0), 50); return; }
        try { res.end(JSON.stringify({ ok: true, out: await run(cmd, args, f) })); } catch (e) { res.end(JSON.stringify({ ok: false, usage: e.usage, out: e.message })); }
      });
    });
  });
  server.listen(0, '127.0.0.1', () => writeFileSync(join(session, 'drive.json'), JSON.stringify({ port: server.address().port, pid: process.pid, chrome: chrome.pid })));
}

// ---------------------------------------------------------------- client

// An ordinary browser window with no debugging port, so nothing typed into it reaches this tool or a log. A climb
// never signs in, and an agent has no terminal, so neither can open a window with the network on.
async function signin(dir, url) {
  if (CONFINED) { console.error('a climb signs in nowhere'); process.exit(1); }
  if (!process.stdin.isTTY) { console.error('signin is for a person at a terminal'); process.exit(1); }
  mkdirSync(dir, { recursive: true });
  if (profileInUse(dir)) { console.error(`${dir} is open in a browser: close that browser first`); process.exit(1); }
  const browser = spawn(findBrowser(), ['--user-data-dir=' + dir, '--no-first-run', '--no-default-browser-check', url], { stdio: 'ignore' });
  console.log('Sign in in the window that opened, then close the whole browser. This tool sees nothing you type.');
  await new Promise((r) => browser.on('exit', r));
  // A launcher can hand over to a browser that is already running and exit at once.
  while (profileInUse(dir)) await sleep(1000);
  console.log(existsSync(join(dir, 'Local State')) ? `Saved. Walks use it with --profile ${dir}` : `${dir} holds no profile: the browser did not start`);
  process.exit(existsSync(join(dir, 'Local State')) ? 0 : 1);
}

async function main() {
  const f = flags(process.argv.slice(2));
  const [cmd, ...args] = f._;
  const session = resolve(f.session || 'session');
  if (cmd === '__serve') return serve(JSON.parse(readFileSync(join(session, 'config.json'), 'utf8')));
  if (!cmd || (cmd === 'open' && !args[0]) || (cmd === 'signin' && !(args[0] && isUrl(args[1] ?? '')))) { console.error('usage: see the header of drive.mjs'); process.exit(2); }
  if (cmd === 'signin') return signin(resolve(args[0]), args[1]);
  const info = join(session, 'drive.json');
  if (cmd === 'open') {
    const [path, query] = args[0].split('?');
    let cfg = { target: isUrl(args[0]) ? args[0] : resolve(path) + (query === undefined ? '' : '?' + query), session, size: f.size || '1280x800', phone: f.phone, net: f.net, init: f.init && resolve(f.init), profile: f.profile && resolve(f.profile) };
    try { cfg = confine(cfg); if (cfg.profile) checkProfile(cfg.profile); } catch (e) { console.error(e.message); process.exit(1); }
    mkdirSync(join(session, 'shots'), { recursive: true });
    rmSync(info, { force: true });
    rmSync(join(session, 'actions.jsonl'), { force: true });
    writeFileSync(join(session, 'config.json'), JSON.stringify(cfg));
    const err = openSync(join(session, 'daemon.log'), 'w');
    spawn(process.execPath, [self, '__serve', '--session', session], { detached: true, stdio: ['ignore', err, err], windowsHide: true, cwd: dirname(session) }).unref();
    for (let i = 0, n = cfg.net ? 750 : 600; i < n; i++) { if (existsSync(info)) { console.log('open'); return; } await sleep(100); }
    console.error('did not start: ' + readFileSync(join(session, 'daemon.log'), 'utf8').slice(0, 400));
    process.exit(1);
  }
  if (!existsSync(info)) { console.error('no open screen in ' + session); process.exit(1); }
  const { port } = JSON.parse(readFileSync(info, 'utf8'));
  const r = await (await fetch('http://127.0.0.1:' + port, { method: 'POST', body: JSON.stringify({ cmd, args, f }) })).json();
  (r.ok ? console.log : console.error)(r.out);
  process.exit(r.ok ? 0 : r.usage ? 2 : 1);
}

await main();
