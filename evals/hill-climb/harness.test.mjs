// node --test evals/hill-climb/harness.test.mjs      No model calls. Needs Chrome or Edge, and fails without one.
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ARMS, CLIMB_PERMISSIONS, applyEdits, buildSkill, climb, climbPrompt, finished, layOut, partsOf } from './climb.mjs';
import { stopOf } from './lib.mjs';
import { features, noiseFloor, pair, parseFeatures, parsePair, parseScore, pickStills, verdict, walkCount } from './judge.mjs';
import { describe as describeWalk, exitCode, summarise, walk } from './walk.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(p, 'utf8');
// A browser's crash handler can hold a temp folder a moment after the browser exits; the system clears temp.
const dropTemp = (dir) => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { /* see above */ } };

describe('driving a screen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hc-test-'));
  const drive = (...a) => execFileSync(process.execPath, [join(here, 'drive.mjs'), ...a, '--session', dir], { encoding: 'utf8' });
  const actions = () => read(join(dir, 'actions.jsonl')).trim().split('\n').map((l) => JSON.parse(l));
  const ref = (listing, name) => new RegExp(`\\[(\\d+)\\][^\\n]*${name}`).exec(listing)[1];
  let first;

  before(() => {
    writeFileSync(join(dir, 'page.html'), `<!doctype html><title>t</title><body>
      <button id="dead">Dead button</button>
      <button id="add" onclick="const b=document.createElement('button');b.textContent='Early';document.body.prepend(b)">Add above</button>
      <label>Budget <input id="budget" oninput="this.value=this.value.replace(/[^0-9]/g,'')"></label>
      <label>Name <input id="name"></label>
      <label>Day <input id="day" type="date" onchange="document.getElementById('shown').textContent='Day is '+this.value"></label><span id="shown"></span>
      <label>Size <select id="size"><option>Small</option><option>Large</option></select></label>
      <button id="save" onclick="document.title='x';document.getElementById('out').textContent='Saved for '+document.getElementById('name').value">Save</button>
      <a href="https://example.com/signup">Sign up</a> <a href="#contact">Contact</a>
      <p id="out"></p><button hidden>Secret</button></body>`);
    drive('open', join(dir, 'page.html'));
    first = drive('look');
  });
  after(() => { drive('close'); dropTemp(dir); });

  test('lists what can be seen and leaves out what cannot', () => {
    assert.match(first, /button "Dead button"/);
    assert.match(first, /"Budget"/);
    assert.doesNotMatch(first, /Secret/);
  });

  test('a click that changes nothing is logged as such, and one that works is not', () => {
    drive('click', ref(first, 'Dead button'));
    assert.equal(actions().at(-1).nothing, true);
    drive('type', ref(first, '"Name"'), 'Ada');
    drive('click', ref(first, '"Save"'));
    assert.equal(actions().at(-1).nothing, undefined);
  });

  test('a field that drops part of what was typed is logged as refusing it', () => {
    drive('type', ref(first, '"Budget"'), '$2,500');
    assert.match(actions().at(-1).moment ?? '', /^$/, 'a dropped currency sign is formatting, not a refusal');
    drive('type', ref(first, '"Budget"'), 'about 2500 a month');
    assert.match(actions().at(-1).moment, /^refused/);
  });

  test('a date goes in whole, and half a date is turned away without blaming the screen', () => {
    assert.match(drive('type', ref(first, '"?Day'), '2027-03-15'), /Day is 2027-03-15/);
    assert.equal(actions().at(-1).moment, undefined);
    assert.equal(spawnSync(process.execPath, [join(here, 'drive.mjs'), 'type', ref(first, '"?Day'), 'next', 'March', '--session', dir]).status, 1);
    assert.equal(actions().at(-1).moment, undefined);
  });

  test('a dropdown that is not on the screen is not called a broken dropdown', () => {
    const gone = spawnSync(process.execPath, [join(here, 'drive.mjs'), 'choose', '99', 'Large', '--session', dir], { encoding: 'utf8' });
    assert.equal(gone.status, 1);
    assert.match(gone.stdout + gone.stderr, /no control \[99\]/);
    drive('choose', ref(first, '"?Size'), 'Large');
    assert.equal(actions().at(-1).error, undefined);
  });

  test('a control keeps its number when something appears above it', () => {
    const name = ref(first, '"Name"');
    const later = drive('click', ref(first, 'Add above'));
    assert.match(later, /"Early"/);
    assert.equal(ref(later, '"Name"'), name);
  });

  test('a link out of the screen is reported, not followed and not a dead click', () => {
    for (const [name, to] of [['Sign up', 'https://example.com/signup'], ['Contact', '#contact']]) {
      drive('click', ref(first, `"${name}"`));
      assert.equal(actions().at(-1).nothing, undefined);
      assert.deepEqual(actions().at(-1).events, [{ kind: 'link', text: 'leads out of this screen, to ' + to }]);
    }
    assert.match(drive('look'), /"Save"/);
  });

  test('a finished goal records the page text and a still', () => {
    drive('done-step', 'saved');
    assert.match(actions().at(-1).text, /Saved for Ada/);
    assert.ok(readFileSync(join(dir, 'shots', 'step-saved.png')).length > 1000);
  });

  test('an unknown command is a usage error', () => {
    assert.equal(spawnSync(process.execPath, [join(here, 'drive.mjs'), 'fly', '--session', dir]).status, 2);
  });
});

describe('offline means no request leaves the browser', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hc-test-'));
  const run = (args, cwd) => new Promise((done) => execFile(process.execPath, args, { cwd, encoding: 'utf8' }, (e, stdout, stderr) => done({ status: e ? e.code : 0, out: stdout + stderr })));
  const servers = [];
  const hits = [];
  let page, climbDir;

  const listen = (host) => new Promise((done) => {
    const s = createServer((req, res) => { hits.push(host); res.writeHead(200, { 'access-control-allow-origin': '*' }).end('ok'); });
    s.on('error', () => done(null));
    s.listen(0, host, () => { servers.push(s); done(s.address().port); });
  });
  // Waits for the page's own requests to settle, by what the page says, not by time.
  const results = async (drive) => {
    for (let i = 0; i < 40; i++) {
      const t = (await drive('text')).out;
      if (!t.includes('pending')) return t;
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error('the page never finished its requests');
  };

  before(async () => {
    const v4 = await listen('127.0.0.1'), v6 = await listen('::1');
    const urls = { v4: `http://127.0.0.1:${v4}/`, public: 'http://192.0.2.1/', ...(v6 ? { v6: `http://[::1]:${v6}/` } : {}) };
    page = `<!doctype html><body>${Object.keys(urls).map((k) => `<p id="${k}">${k} pending</p>`).join('')}<script>
      for (const [k, u] of Object.entries(${JSON.stringify(urls)})) fetch(u, { mode: 'no-cors', signal: AbortSignal.timeout(4000) })
        .then(() => 'reached', (e) => (e.name === 'TimeoutError' ? 'timed out' : 'refused'))
        .then((r) => { document.getElementById(k).textContent = k + ' ' + r; });
    </script>`;
    writeFileSync(join(dir, 'page.html'), page);
    climbDir = join(dir, 'climb');
    mkdirSync(climbDir);
    layOut(climbDir, { task: 'payback', arm: 'baseline', rounds: 10 });
    writeFileSync(join(climbDir, 'page.html'), page);
  });
  after(() => { for (const s of servers) s.close(); dropTemp(dir); });

  test('a page cannot reach a literal IP address, loopback included, and is told so at once', async () => {
    const session = join(dir, 'off');
    const drive = (...a) => run([join(here, 'drive.mjs'), ...a, '--session', session]);
    assert.equal((await drive('open', join(dir, 'page.html'))).status, 0);
    try {
      const t = await results(drive);
      assert.doesNotMatch(t, /reached|timed out/);
      assert.match(t, /v4 refused/);
      assert.match(t, /public refused/);
      assert.deepEqual(hits, []);
    } finally { await drive('close'); }
  });

  test('the network is on when asked', async () => {
    const session = join(dir, 'on');
    const drive = (...a) => run([join(here, 'drive.mjs'), ...a, '--session', session]);
    hits.length = 0;
    assert.equal((await drive('open', join(dir, 'page.html'), '--net')).status, 0);
    try {
      assert.match(await results(drive), /v4 reached/);
      assert.ok(hits.includes('127.0.0.1'));
    } finally { await drive('close'); }
  });

  test('a built app served from a folder still loads offline', async () => {
    const app = join(dir, 'app');
    mkdirSync(app);
    writeFileSync(join(app, 'index.html'), '<!doctype html><p id="out">not loaded</p><script type="module" src="./main.js"></script>');
    writeFileSync(join(app, 'main.js'), "import { word } from './word.js'; document.getElementById('out').textContent = word;");
    writeFileSync(join(app, 'word.js'), "export const word = 'module loaded';");
    const session = join(dir, 'app-session');
    const drive = (...a) => run([join(here, 'drive.mjs'), ...a, '--session', session]);
    assert.equal((await drive('open', app)).status, 0);
    try { assert.match((await drive('text')).out, /module loaded/); } finally { await drive('close'); }
  });

  test('a climb that writes its own driver settings still gets no network', async () => {
    const session = join(climbDir, 'session');
    mkdirSync(join(session, 'shots'), { recursive: true });
    writeFileSync(join(session, 'config.json'), JSON.stringify({ target: join(climbDir, 'page.html'), session, size: '1280x800', net: true }));
    hits.length = 0;
    const daemon = execFile(process.execPath, ['tools/drive.mjs', '__serve', '--session', session], { cwd: climbDir });
    const drive = (...a) => run(['tools/drive.mjs', ...a, '--session', session], climbDir);
    try {
      for (let i = 0; i < 100 && !readdirSync(session).includes('drive.json'); i++) await new Promise((r) => setTimeout(r, 100));
      assert.match(await results(drive), /v4 refused/);
      assert.deepEqual(hits, []);
    } finally { await drive('close'); daemon.kill(); }
  });
});

describe('a climb opens nothing outside its own folder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hc-test-'));
  const cwd = join(dir, 'climb');
  const drive = (...a) => spawnSync(process.execPath, ['tools/drive.mjs', ...a, '--session', join(cwd, 'session')], { cwd, encoding: 'utf8', timeout: 60000 });
  before(() => {
    mkdirSync(cwd);
    layOut(cwd, { task: 'payback', arm: 'baseline', rounds: 10 });
    writeFileSync(join(dir, 'outside.html'), '<!doctype html><p>held out</p><script>parent.postMessage("outside loaded", "*")</script>');
    writeFileSync(join(dir, 'outside.js'), 'document.title = "held out"');
    writeFileSync(join(cwd, 'inside.html'), '<!doctype html><p>own page</p>');
    symlinkSync(dir, join(cwd, 'link'), 'junction');
  });
  after(() => dropTemp(dir));

  test('a path outside the folder, through a link or as a script to load first, a web address or a signed-in profile is refused before a browser starts', () => {
    for (const args of [[join(dir, 'outside.html')], ['../outside.html'], ['link/outside.html'], [join(here, 'tasks/payback/walk.json')], ['inside.html', '--init', '../outside.js'], ['https://example.com/'], ['inside.html', '--profile', dir]]) {
      const r = drive('open', ...args);
      assert.equal(r.status, 1, args.join(' '));
      assert.match(r.stdout + r.stderr, /outside this climb's folder|no web addresses|no signed-in profile/, args.join(' '));
    }
    const signin = drive('signin', join(dir, 'profile'), 'https://example.com/');
    assert.equal(signin.status, 1);
    assert.match(signin.stderr, /a climb signs in nowhere/);
  });

  test('a page inside the folder can neither go to nor frame a file outside it', async () => {
    const outside = pathToFileURL(join(dir, 'outside.html')).href;
    mkdirSync(join(cwd, 'checkpoints'), { recursive: true });
    writeFileSync(join(cwd, 'checkpoints/go.html'), `<!doctype html><p>own page</p><script>location.href = ${JSON.stringify(outside)}</script>`);
    writeFileSync(join(cwd, 'checkpoints/frame.html'), `<!doctype html><p id="r">frame pending</p><iframe src=${JSON.stringify(outside)}></iframe><script>
      addEventListener('message', (e) => { r.textContent = e.data; });
      setTimeout(() => { if (r.textContent === 'frame pending') r.textContent = 'frame blocked'; }, 2000);
    </script>`);
    for (const [page, want] of [['checkpoints/frame.html', /frame blocked/], ['checkpoints/go.html', /own page/]]) {
      assert.equal(drive('open', page).status, 0, page);
      try {
        let t = '';
        for (let i = 0; i < 20 && !want.test(t) && !/held out|outside loaded/.test(t); i++) {
          if (i) await new Promise((r) => setTimeout(r, 250));
          t = drive('text').stdout;
        }
        assert.doesNotMatch(t, /held out|outside loaded/, page);
        assert.match(t, want, page);
      } finally { drive('close'); }
    }
  });

  test('the allow list is pinned, and the denies and settings that do not depend on it are present', () => {
    assert.deepEqual(CLIMB_PERMISSIONS.tools, ['Write(./**)', 'Edit(./**)', 'Agent', 'Bash(node tools/*)'], 'only this allow list stops `node <file the climb wrote>`: widening it is a reviewed change, rerun the isolation probe');
    for (const rule of ['Bash(*../*)', 'Bash(*..\\*)', 'Bash(node -*)', 'Write(./tools/**)', 'Edit(./tools/**)', 'PowerShell']) assert.ok(CLIMB_PERMISSIONS.deny.includes(rule), rule);
    assert.deepEqual(CLIMB_PERMISSIONS.settings.permissions, { blockReadsOutsideWorkingDirectories: true, blockWritesOutsideWorkingDirectories: true });
  });

  test('a driver started by hand from settings the climb wrote refuses the same paths', () => {
    const session = join(cwd, 'session');
    mkdirSync(session, { recursive: true });
    writeFileSync(join(session, 'config.json'), JSON.stringify({ target: join(here, 'tasks/payback/walk.json'), session, size: '1280x800' }));
    const r = drive('__serve');
    assert.notEqual(r.status, 0);
    assert.equal(r.error, undefined, 'it stopped on its own, before starting a browser');
    assert.match(r.stdout + r.stderr, /outside this climb's folder/);
  });
});

describe('a walk behind a sign-in uses a copy of a signed-in profile', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hc-test-'));
  const profile = join(dir, 'profile');
  const run = (args) => new Promise((done) => execFile(process.execPath, [join(here, 'drive.mjs'), ...args], { encoding: 'utf8' }, (e, stdout, stderr) => done({ status: e ? e.code : 0, out: stdout + stderr })));
  let server, base;
  // /get shows what the profile holds, then overwrites it, so a walk that wrote back to the profile would show.
  before(async () => {
    server = createServer((req, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(req.url === '/pw' ? '<!doctype html><label>Password <input type=password value="hunter2-secret"></label>' : req.url === '/set'
      ? '<!doctype html><script>localStorage.setItem("who", "signed in as tester")</script><p id="done">set</p>'
      : '<!doctype html><p id="who"></p><script>who.textContent = localStorage.getItem("who") ?? "signed out"; localStorage.setItem("who", "changed by a walk")</script>'));
    base = await new Promise((r) => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${server.address().port}`)));
  });
  after(() => { server.close(); dropTemp(dir); });

  // Stands in for a person signing in: a real browser on the profile, closed the way a person closes it.
  async function signedInBrowser() {
    const browser = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => existsSync(p));
    const child = spawn(browser, ['--headless=new', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + profile, base + '/set'], { stdio: 'ignore' });
    let port;
    for (let i = 0; i < 100 && !port; i++) { await new Promise((r) => setTimeout(r, 100)); try { port = read(join(profile, 'DevToolsActivePort')).split('\n'); } catch { /* not up yet */ } }
    await new Promise((r) => setTimeout(r, 1500));
    return { close: async () => {
      const ws = new WebSocket(`ws://127.0.0.1:${port[0]}${port[1]}`);
      await new Promise((r) => { ws.onopen = r; });
      ws.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
      await new Promise((r) => child.on('exit', r));
    } };
  }

  test('a profile that is not one, or is open in a browser, is refused before a browser starts', async () => {
    mkdirSync(join(dir, 'empty'));
    const r = await run(['open', base + '/get', '--net', '--profile', join(dir, 'empty'), '--session', join(dir, 's0')]);
    assert.equal(r.status, 1);
    assert.match(r.out, /not a browser profile: sign it in first/);
    const open = await signedInBrowser();
    try {
      const busy = await run(['open', base + '/get', '--net', '--profile', profile, '--session', join(dir, 's0')]);
      assert.equal(busy.status, 1);
      assert.match(busy.out, /open in a browser/);
    } finally { await open.close(); }
  });

  test('two walks at once each see the sign-in, and neither changes the profile', async () => {
    const sessions = [join(dir, 'a'), join(dir, 'b')];
    const drive = (s, ...a) => run([...a, '--session', s]);
    const who = async (s) => {
      for (let i = 0; i < 40; i++) {
        const seen = (await drive(s, 'text')).out.match(/signed in as tester|changed by a walk|signed out/)?.[0];
        if (seen) return seen;
        await new Promise((r) => setTimeout(r, 250));
      }
    };
    try {
      assert.equal((await drive(sessions[0], 'open', base + '/get', '--net', '--profile', profile)).status, 0);
      assert.equal(await who(sessions[0]), 'signed in as tester');
      assert.equal((await drive(sessions[1], 'open', base + '/get', '--net', '--profile', profile)).status, 0);
      assert.equal(await who(sessions[1]), 'signed in as tester');
    } finally { for (const s of sessions) await drive(s, 'close'); }
    assert.equal((await drive(sessions[0], 'open', base + '/get', '--net', '--profile', profile)).status, 0);
    try { assert.equal(await who(sessions[0]), 'signed in as tester'); } finally { await drive(sessions[0], 'close'); }
  });

  test('a password a page holds never reaches what a walk sees or records', async () => {
    const s = join(dir, 'pw');
    assert.equal((await run(['open', base + '/pw', '--net', '--session', s])).status, 0);
    try {
      const seen = (await run(['look', '--session', s])).out + (await run(['text', '--session', s])).out;
      assert.match(seen, /Password/);
      assert.doesNotMatch(seen, /hunter2/);
    } finally { await run(['close', '--session', s]); }
  });

  test('signing in needs a person at a terminal', () => {
    const r = spawnSync(process.execPath, [join(here, 'drive.mjs'), 'signin', join(dir, 'new'), 'https://example.com/'], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /a person at a terminal/);
  });
});

describe('harness errors say what is wrong and leave nothing behind', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hc-test-'));
  const bin = process.env.CLAUDE_BIN;
  const bundle = join(dir, 'bundle');
  before(() => {
    // No model may be called here: a call that slipped through fails at once.
    process.env.CLAUDE_BIN = join(dir, 'no-such-agent');
    mkdirSync(join(bundle, 'stills'), { recursive: true });
    writeFileSync(join(bundle, 'stills', 'desktop-start.png'), 'x');
    writeFileSync(join(bundle, 'walk.md'), 'walk');
    writeFileSync(join(dir, 'brief.md'), 'brief');
  });
  after(() => {
    if (bin === undefined) delete process.env.CLAUDE_BIN; else process.env.CLAUDE_BIN = bin;
    rmSync(dir, { recursive: true, force: true });
  });
  const leftovers = (name) => readdirSync(tmpdir()).filter((f) => f.startsWith(`hc-eval-climb-${name}-`));

  test('a pair walked a different number of times is refused before any judge runs', async () => {
    const twice = join(dir, 'twice');
    mkdirSync(join(twice, 'stills'), { recursive: true });
    writeFileSync(join(twice, 'walk.md'), '## desktop 1 walk\n\n## desktop 2 walk\n');
    writeFileSync(join(bundle, 'walk.md'), '## desktop walk\n');
    await assert.rejects(pair(bundle, twice, { task: join(dir, 'brief.md') }), /different number of times \(1 and 2\)/);
  });

  test('a features judgement of a bundle with no screen text names the bundle and the files it wanted', async () => {
    await assert.rejects(features(bundle, { task: join(dir, 'brief.md') }), (e) => e.message.includes(bundle) && /desktop-start\.txt/.test(e.message) && /phone-start\.txt/.test(e.message));
  });

  test('a climb refuses a results folder that exists, and one that cannot start leaves no work folder', async () => {
    const name = `t${process.pid}x${Date.now()}`;
    mkdirSync(join(dir, 'out', name), { recursive: true });
    await assert.rejects(climb({ name, out: join(dir, 'out'), task: 'payback', arm: 'baseline', budget: 14, rounds: 10 }), /exists/);
    assert.deepEqual(leftovers(name), []);
    mkdirSync(join(dir, 'empty'));
    for (const refs of [join(dir, 'no-refs'), join(dir, 'empty'), '', undefined]) {
      await assert.rejects(climb({ name: name + 'p', out: join(dir, 'out'), task: 'payback', arm: 'baseline', refs, budget: 14, rounds: 10 }), /--refs needs a folder/, String(refs));
      assert.deepEqual(leftovers(name + 'p'), []);
    }
  });

  test('a score with every run void says so and exits 1, never NaN', () => {
    const r = spawnSync(process.execPath, [join(here, 'judge.mjs'), 'score', bundle, '--task', join(dir, 'brief.md'), '--out', join(dir, 'score.json'), '--n', '2'], { encoding: 'utf8', env: { ...process.env } });
    assert.equal(r.status, 1);
    assert.doesNotMatch(r.stdout + r.stderr, /NaN/);
    assert.match(r.stdout, /void: all 2 runs/);
    assert.equal(JSON.parse(read(join(dir, 'score.json'))).mean, null);
  });
});

describe('a run folder is named by its long path, whatever temp is called', () => {
  const runFolderWith = (temp) => execFileSync(process.execPath, ['--input-type=module', '-e',
    `import { runFolder } from ${JSON.stringify(pathToFileURL(join(here, 'lib.mjs')).href)}; process.stdout.write(runFolder('alias'));`],
  { encoding: 'utf8', env: { ...process.env, TEMP: temp, TMP: temp, TMPDIR: temp } });
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), 'hc-alias-')));
  after(() => dropTemp(base));

  test('temp reached through a link', () => {
    const real = join(base, 'real'), alias = join(base, 'alias');
    mkdirSync(real);
    symlinkSync(real, alias, 'junction');
    const got = runFolderWith(alias);
    dropTemp(got);
    assert.equal(dirname(got), real);
  });

  // A real 8.3 name exists only where the volume generates them, so this case runs where it can be made.
  const long = realpathSync.native(tmpdir());
  const short = process.platform === 'win32'
    ? execFileSync('cmd.exe', ['/d', '/c', `for %I in ("${long}") do @echo %~sI`], { encoding: 'utf8', windowsVerbatimArguments: true }).trim() : long;
  const skip = process.platform !== 'win32' ? 'Windows only' : short === long ? 'this volume makes no 8.3 names' : false;
  test('temp given as a Windows short name', { skip }, () => {
    const got = runFolderWith(short);
    dropTemp(got);
    assert.equal(dirname(got), long);
  });
});

test('a goal pattern matches the goal met, not the words of the goal or a neighbouring choice', () => {
  const pattern = (file, id) => new RegExp(JSON.parse(read(join(here, 'tasks/payback', file))).goals.find((g) => g.id === id).expect[0], 'i');
  const cases = [
    // The page text lists every option of a dropdown, so only the chosen values after [field values] count.
    ...['Nimbus Small: $0.30', 'Nimbus: $2.00', 'Nimbus Max: $5.00'].map((chosen) => ['practice.json', 'hosted', `Hosted model\nNimbus Small: $0.30\nNimbus: $2.00\nNimbus Max: $5.00\n[field values] Cedar Tower | ${chosen}`, chosen.startsWith('Nimbus:')]),
    ['practice.json', 'hosted', 'Pick one: Nimbus Small, Nimbus, Nimbus Max\n[field values] Cedar Tower', false],
    ['practice.json', 'hosted', '[field values] Nimbus ($2.00 / $8.00)', true],
    ['walk.json', 'usage', '600,000 tokens a day', true],
    ['walk.json', 'usage', '0.6 million tokens', true],
    ['walk.json', 'usage', 'Use twice as much as typical', false],
    ['walk.json', 'usage', 'double the usual', false],
    ['walk.json', 'usage', '2x typical', false],
    ['walk.json', 'usage', '1,600,000 tokens a day', false],
  ];
  for (const [file, id, text, met] of cases) assert.equal(pattern(file, id).test(text), met, `${id}: ${text}`);
});

test('a walk is counted from the log, with the user claim and the check kept apart', () => {
  const task = { goals: [{ id: 'one', say: 'x', expect: ['42'] }, { id: 'two', say: 'y', expect: ['99'] }, { id: 'three', say: 'z' }] };
  const log = [
    { cmd: 'click', args: ['1'], on: 'Go', nothing: true },
    { cmd: 'type', args: ['2', '5k'], on: 'Budget', moment: 'refused: typed "5k", field holds "5"' },
    { cmd: 'done-step', step: 'one', text: 'answer 42' },
    { cmd: 'scroll', args: ['down'] },
    { cmd: 'note', args: [], kind: 'dead-end', text: 'lost' },
    { cmd: 'done-step', step: 'two', text: 'answer 41' },
  ];
  const s = summarise(task, log, 'one: done | 42\ntwo: done | 41\nthree: not done | gave up\nhardest: two');
  assert.deepEqual([s.counts.actions, s.counts.scrolls, s.counts.dead, s.counts.refused, s.counts.deadEnds, s.counts.reached], [2, 1, 1, 1, 1, 2]);
  assert.deepEqual(s.goals.map((g) => g.confirmed), [true, false, null]);
  assert.equal(s.goals[1].scrolls, 1);
  assert.equal(s.hardest, 'two');
  const forJudges = describeWalk('desktop', s);
  assert.match(forJudges, /^- two \(y\) .*User said: done \| 41$/m);
  assert.doesNotMatch(forJudges, /expected value|not found/i);
});

test('a repeated walk numbers each walk and keeps its notes apart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hc-repeat-')), bin = process.env.CLAUDE_BIN, out = join(dir, 'bundle');
  process.env.CLAUDE_BIN = join(dir, 'no-such-agent');
  try {
    writeFileSync(join(dir, 'p.html'), '<!doctype html><title>t</title><button>Go</button>');
    await walk({ screen: join(dir, 'p.html'), out, only: 'desktop', repeat: 2, task: { who: 'Someone.', goals: [{ id: 'one', say: 'Press Go.' }] } });
    const md = readFileSync(join(out, 'walk.md'), 'utf8');
    assert.match(md, /^## desktop 1 walk$/m);
    assert.match(md, /^## desktop 2 walk$/m);
    assert.ok(existsSync(join(out, 'desktop-report.txt')) && existsSync(join(out, 'desktop-2-report.txt')));
    assert.deepEqual(readdirSync(join(out, 'stills')).sort(), ['desktop-start-full.png', 'desktop-start.png']);
  } finally {
    if (bin === undefined) delete process.env.CLAUDE_BIN; else process.env.CLAUDE_BIN = bin;
    dropTemp(dir);
  }
});

test('the tablet walk is taken once, at its own size, and kept from the judges', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hc-tablet-')), bin = process.env.CLAUDE_BIN, out = join(dir, 'bundle');
  process.env.CLAUDE_BIN = join(dir, 'no-such-agent');
  try {
    writeFileSync(join(dir, 'p.html'), '<!doctype html><title>t</title><button>Go</button>');
    const ledger = join(dir, 'ledger.jsonl'), o = { screen: join(dir, 'p.html'), out, repeat: 2, ledger, task: { who: 'Someone.', goals: [{ id: 'one', say: 'Press Go.' }] } };
    const { done, beside } = await walk(o);
    assert.deepEqual([Object.keys(done).sort(), Object.keys(beside)], [['desktop 1', 'desktop 2', 'phone 1', 'phone 2'], ['tablet']]);
    const paid = readFileSync(ledger, 'utf8').trim().split('\n').map((l) => JSON.parse(l).label);
    assert.equal(paid.length, 5);
    assert.match(paid.at(-1), /tablet$/);
    assert.equal(walkCount(out), 4);
    assert.doesNotMatch(readFileSync(join(out, 'walk.md'), 'utf8') + readFileSync(join(out, 'walk.json'), 'utf8'), /tablet/);
    assert.ok(!readdirSync(join(out, 'stills')).some((n) => n.includes('tablet')));
    assert.match(readFileSync(join(out, 'tablet.md'), 'utf8'), /^This walk did not finish \(exit -1\)[^]*^## tablet walk$/m);
    assert.match(readFileSync(join(out, 'tablet-start.txt'), 'utf8'), /Go/);
    const png = readFileSync(join(out, 'tablet/tablet-start.png'));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [820, 1180]);

    const before = readFileSync(join(out, 'walk.md'), 'utf8');
    const failed = await walk({ ...o, only: 'tablet', task: { ...o.task, sizes: { tablet: 'wide' } } });
    assert.match(failed.beside.tablet.ended, /^failed: tablet: the screen did not open/);
    assert.match(readFileSync(join(out, 'tablet.md'), 'utf8'), /^This walk did not finish \(failed: /);
    assert.ok(!existsSync(join(out, 'tablet-start.txt')), 'an earlier tablet walk is not left to be read as this one');
    assert.equal(readFileSync(join(out, 'walk.md'), 'utf8'), before);
  } finally {
    if (bin === undefined) delete process.env.CLAUDE_BIN; else process.env.CLAUDE_BIN = bin;
    dropTemp(dir);
  }
});

test('a failed tablet walk does not fail the run, a failed laptop or phone walk does', () => {
  const ok = { ended: 'success' }, bad = { ended: 'timeout' };
  assert.equal(exitCode({ done: { desktop: ok, phone: ok }, beside: { tablet: bad } }), 0);
  assert.equal(exitCode({ done: { desktop: ok, phone: bad }, beside: { tablet: ok } }), 1);
  assert.equal(exitCode({ done: {}, beside: { tablet: bad } }), 1);
});

test('a reply that carries an error is not a success', () => {
  assert.equal(stopOf({ subtype: 'success', is_error: true }, {}), 'error');
  assert.equal(stopOf({ subtype: 'success', is_error: false }, {}), 'success');
  assert.equal(stopOf({ subtype: 'error_max_budget_usd', is_error: true }, {}), 'error_max_budget_usd');
  assert.equal(stopOf(null, { timedOut: true }), 'timeout');
  assert.equal(stopOf(null, { code: 3 }), 'exit 3');
});

test('a walk refuses a repeat that is not a whole number of at least one', () => {
  const r = spawnSync(process.execPath, [join(here, 'walk.mjs'), 'p.html', '--task', 'w.json', '--out', 'b', '--repeat', '0'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
});

test('a climb whose spend is unknown is never carried on', async () => {
  const out = mkdtempSync(join(tmpdir(), 'hc-carry-')), bin = process.env.CLAUDE_BIN;
  process.env.CLAUDE_BIN = join(out, 'no-such-agent');
  try {
    for (const [name, row] of [['killed', { stop: 'timeout', cost: 0 }], ['killed-later', { stop: 'timeout', cost: 3, session: 's1', costUnknown: true }]]) {
      mkdirSync(join(out, name));
      writeFileSync(join(out, name, 'result.json'), JSON.stringify({ ...row, text: '', ranIn: join(out, 'gone') }));
      await assert.rejects(climb({ name, out, 'carry-on': true, budget: 14 }), /cannot be carried on/);
    }
  } finally {
    if (bin === undefined) delete process.env.CLAUDE_BIN; else process.env.CLAUDE_BIN = bin;
    rmSync(out, { recursive: true, force: true });
  }
});

test('a climb runs on the model it was given, and a carried-on one keeps it', async () => {
  const bin = process.env.CLAUDE_BIN, dir = mkdtempSync(join(tmpdir(), 'hc-model-')), out = join(dir, 'out'), ledger = join(dir, 'ledger.jsonl');
  process.env.CLAUDE_BIN = join(dir, 'no-such-agent');
  try {
    const o = { out, ledger, task: 'payback', arm: 'baseline', budget: 14, rounds: 10 };
    await climb({ ...o, name: `m${process.pid}`, model: 'full-id-1' });
    mkdirSync(join(out, 'early'));
    writeFileSync(join(out, 'early/result.json'), JSON.stringify({ model: 'full-id-2', session: 's1', cost: 1, seconds: 1, denied: 0, text: '', ranIn: join(dir, 'gone') }));
    await assert.rejects(climb({ ...o, name: 'early', model: 'full-id-3', 'carry-on': true }), /ran on full-id-2/);
    await climb({ ...o, name: 'early', 'carry-on': true });
    assert.deepEqual(read(ledger).trim().split('\n').map((l) => JSON.parse(l).model), ['full-id-1', 'full-id-2']);
  } finally {
    if (bin === undefined) delete process.env.CLAUDE_BIN; else process.env.CLAUDE_BIN = bin;
    rmSync(dir, { recursive: true, force: true });
  }
});

const reply = (w) => `look: A | neat\nflow: B | short\nfields: B | right\nfeatures: A | enough\noverall: fine\nWINNER: ${w}\nMARGIN: clear`;

test('a win carries its size without losing the vote, and a win of no stated size is void', () => {
  const sized = (m) => parsePair(reply('B').replace('MARGIN: clear', m));
  assert.deepEqual([sized('MARGIN: slight').win, sized('MARGIN: slight').margin], ['B', 'slight']);
  const j = (first, margin) => ({ model: 'a', first, win: 1, margin, dims: {} });
  assert.deepEqual([verdict([j(1, 'clear'), j(2, 'slight')]).clear, verdict([j(1, 'clear'), j(2, 'slight')]).panel], [1, 1]);
  assert.equal(sized(''), null);
  assert.equal(sized('MARGIN: none'), null);
});

test('a pair reply is read, and one without a winner is void', () => {
  assert.equal(parsePair(reply('B')).win, 'B');
  assert.equal(parsePair(reply('B')).dims.look.side, 'A');
  assert.equal(parsePair(reply('C')), null);
  assert.equal(parsePair('A is better'), null);
});

test('a line and the winner can each come out the same', () => {
  const text = (w) => `look: same | no difference\nflow: B | short\nfields: B | right\nfeatures: Same | equal\noverall: fine\nWINNER: ${w}\nMARGIN: ${w === 'same' ? 'none' : 'clear'}`;
  assert.deepEqual([parsePair(text('B')).dims.look.side, parsePair(text('B')).dims.features.side], ['same', 'same']);
  assert.equal(parsePair(text('same')).win, 'same');
  assert.equal(parsePair(text('neither')), null);
  const j = (model, first, side) => ({ model, first, win: 2, dims: { look: { side } } });
  const even = verdict([j('a', 1, 'same'), j('a', 2, 'same'), j('b', 1, 'same'), j('b', 2, 'same')], 'look');
  assert.deepEqual([even.panel, even.votes, even.lean], ['same', [0, 0], 'even']);
  assert.equal(verdict([j('a', 1, 'same'), j('a', 2, 2), j('b', 1, 2), j('b', 2, 2)], 'look').panel, 'split');
});

test('a same verdict is worth half to each side', () => {
  const j = (model, first, win) => ({ model, first, win, dims: {} });
  const tie = verdict([j('a', 1, 'same'), j('a', 2, 'same'), j('b', 1, 'same'), j('b', 2, 'same')]);
  assert.deepEqual([tie.panel, tie.votes, tie.share], ['same', [0, 0], 0.5]);
  assert.equal(verdict([j('a', 1, 1), j('a', 2, 1), j('b', 1, 'same'), j('b', 2, 'same')]).share, 0.75);
  assert.equal(verdict([j('a', 1, 1), j('a', 2, 1), j('b', 1, 'same'), j('b', 2, 'same')]).panel, 'split');
});

test('a climb never practises on a goal it is scored on', () => {
  for (const t of readdirSync(join(here, 'tasks'))) {
    const [held, practice] = ['walk.json', 'practice.json'].map((f) => JSON.parse(read(join(here, 'tasks', t, f))));
    assert.notEqual(held.who, practice.who);
    const shared = practice.goals.filter((g) => held.goals.some((h) => h.say === g.say) && g.say !== 'Print it.');
    assert.deepEqual(shared, [], t);
    for (const g of [...held.goals, ...practice.goals]) for (const p of g.expect) new RegExp(p, 'i');
  }
});

test('every task has a brief, facts, a self-contained starting draft and goal lists, and the README lists it', () => {
  const readme = read(join(here, 'README.md'));
  for (const t of readdirSync(join(here, 'tasks'))) {
    const at = (f) => join(here, 'tasks', t, f);
    assert.deepEqual(readdirSync(join(here, 'tasks', t)).sort(), ['brief.md', 'facts.md', 'practice.json', 'start.html', 'walk.json'], t);
    assert.match(read(at('brief.md')), /facts\.md/, t);
    const check = spawnSync(process.execPath, [join(here, 'climb-tools/check.mjs'), at('start.html')], { encoding: 'utf8' });
    assert.equal(check.status, 0, `${t}: ${check.stdout}`);
    for (const f of ['walk.json', 'practice.json']) {
      const { who, goals } = JSON.parse(read(at(f)));
      assert.ok(who && goals.length, `${t}/${f}`);
      assert.equal(new Set(goals.map((g) => g.id)).size, goals.length, `${t}/${f}: goal ids repeat`);
      for (const g of goals) assert.ok(/^[a-z]+$/.test(g.id) && g.say && Array.isArray(g.expect), `${t}/${f}: ${g.id}`);
    }
    assert.match(readme, new RegExp('\\| `' + t + '` \\|'), `README lists ${t}`);
  }
});

test('a model that changes its mind with the order counts as split', () => {
  const j = (model, first, win) => ({ model, first, win, dims: {} });
  assert.equal(verdict([j('a', 1, 2), j('a', 2, 2), j('b', 1, 2), j('b', 2, 2)]).panel, 2);
  const s = verdict([j('a', 1, 2), j('a', 2, 2), j('b', 1, 1), j('b', 2, 2)]);
  assert.deepEqual([s.perModel.b, s.panel, s.lean], ['split', 'split', 2]);
  assert.equal(verdict([j('a', 1, 1), j('a', 2, 1), j('b', 1, 2), j('b', 2, 2)]).lean, 'even');
  assert.equal(verdict([j('a', 1, 1), { model: 'a', first: 2, void: true, dims: {} }]).panel, 'split');
});

test('a score reply with a missing or impossible score is void', () => {
  const text = (last) => `1: 6 | a\n2: 5.5 | b\n3: 6 | c\n4: 7 | d\n5: ${last} | e\nweakest: 2 | shorter path`;
  assert.equal(parseScore(text('5.5')).mean, 6);
  assert.equal(parseScore(text('11')), null);
  assert.equal(parseScore('1: 6 | a'), null);
});

test('the noise floor never drops below 0.3', () => {
  assert.equal(noiseFloor([6, 6, 6]), 0.3);
  assert.equal(noiseFloor([5, 6, 5.5]), 1);
});

test('a feature reply is counted by kind', () => {
  const r = parseFeatures('feature: price field | need N2 | high | set it\nfeature: share link | earns | some | sends it\nfeature: confetti | surplus | high | noise\nneed N1: met | yes\nneed N2: missing | no\nverdict: overboard | too much\nchange: remove confetti');
  assert.deepEqual([r.counts.need, r.counts.earns, r.counts.surplus, r.counts.loudSurplus, r.counts.missing], [1, 1, 1, 1, 1]);
  assert.equal(r.verdict, 'overboard');
  assert.equal(parseFeatures('verdict: right | fine'), null);
});

test('only the screen as it opens counts as plain stills', () => {
  const names = ['desktop-start.png', 'desktop-after-one.png', 'phone-start.png', 'phone-start-full.png', 'phone-after-one.png', 'phone-sheet-1.png', 'notes.txt'];
  assert.deepEqual(pickStills(names, 'stills'), ['desktop-start.png', 'phone-start-full.png']);
  assert.deepEqual(pickStills(names, 'full'), ['desktop-after-one.png', 'desktop-start.png', 'phone-sheet-1.png', 'phone-start-full.png']);
});

describe('running a climb', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hc-test-'));
  after(() => dropTemp(dir));
  const skill = (arm) => { const to = join(dir, arm, 'skill'); buildSkill(arm, to); return { text: read(join(to, 'SKILL.md')), files: readdirSync(join(to, 'reference')).sort() }; };

  test('every arm is the current skill plus its own change, and none ships the list of changes under test', () => {
    const base = skill('baseline');
    assert.deepEqual(base.files, ['compare-brief.md', 'getting-references.md', 'isolated-agent-rules.md', 'judge-brief.md', 'target-sizes.md']);
    for (const arm of ARMS.filter((a) => a !== 'baseline')) {
      const { text, files } = skill(arm);
      assert.notEqual(text, base.text, arm);
      assert.ok(!files.includes('research.md'), arm);
      for (const [, f] of text.matchAll(/\]\(reference\/([\w-]+\.md)\)/g)) assert.ok(files.includes(f), `${arm} links to ${f}`);
    }
  });

  test('a combined arm holds every change of both its parts and their files', () => {
    const { text, files } = skill('use-diverge');
    for (const part of ['use', 'diverge']) {
      const edits = JSON.parse(read(join(here, 'arms', part, 'edits.json')));
      assert.ok(edits.length > 0);
      for (const e of edits) assert.ok(text.includes(e.replace.join('\n')), `${part}: ${e.replace[0]}`);
    }
    assert.deepEqual(files, [...new Set([...skill('use').files, ...skill('diverge').files])].sort());
  });

  test('any arm can be given references, and a climb without them is told there are none', () => {
    const refs = join(dir, 'refs'), cwd = join(dir, 'run-refs');
    mkdirSync(refs); mkdirSync(cwd);
    writeFileSync(join(refs, 'one.png'), 'x');
    layOut(cwd, { task: 'payback', arm: 'baseline', rounds: 10, refs });
    assert.deepEqual(readdirSync(join(cwd, 'refs')), ['one.png']);
    const told = read(join(cwd, 'prompt.txt'));
    assert.match(told, /files in refs\//);
    assert.doesNotMatch(told, /There are no references/);
    const without = climbPrompt({ arm: 'baseline', rounds: 10 });
    assert.match(without, /There are no references/);
    assert.doesNotMatch(without, /refs\//);
  });

  test('every arm is built from folders that exist', () => {
    for (const arm of ARMS) for (const part of partsOf(arm)) assert.ok(readdirSync(join(here, 'arms')).includes(part), `${arm}: ${part}`);
  });

  test('an edit that no longer fits the skill stops the run', () => {
    assert.throws(() => applyEdits('one two', [{ find: 'three', replace: 'x' }]), /exactly once/);
    assert.throws(() => applyEdits('one one', [{ find: 'one', replace: 'x' }]), /exactly once/);
  });

  test('a climb that stops to wait or to ask is not taken for a finished one', () => {
    assert.ok(finished('Summary.\n\nDONE rounds=10 accepted=5 stop=cap'));
    for (const t of [undefined, '', 'I am waiting on the three builds.', 'When you tell me to continue, the next round starts.', 'I will write the DONE line later.']) assert.ok(!finished(t), t);
  });

  test('a climb gets no scoring goals, only the use arm gets the practice goals, and its browser stays offline', () => {
    for (const arm of ['baseline', 'use']) {
      const cwd = join(dir, `run-${arm}`);
      mkdirSync(cwd);
      layOut(cwd, { task: 'payback', arm, rounds: 10 });
      assert.deepEqual(readdirSync(join(cwd, 'work')).sort(), ['brief.md', 'facts.md', ...(arm === 'use' ? ['practice.json'] : []), 'start.html']);
      assert.ok(!read(join(cwd, 'tools/drive.mjs')).includes("=== '--net'"));
    }
  });

  test('stills are taken at both sizes and in a named state, and a state that cannot be reached is reported', () => {
    const cwd = join(dir, 'run-baseline');
    writeFileSync(join(cwd, 'p.html'), '<!doctype html><label>Price <input oninput="document.title=this.value"></label><button>Go</button>');
    writeFileSync(join(cwd, 's.json'), JSON.stringify([{ name: 'own', do: [['set', 'Price', '5'], ['click', 'Go']] }, { name: 'lost', do: [['click', 'Stop']] }]));
    const r = spawnSync(process.execPath, [join(cwd, 'tools/stills.mjs'), join(cwd, 'p.html'), join(dir, 'shots'), join(cwd, 's.json')], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /lost on phone: no control to click with the words "Stop"/);
    assert.deepEqual(readdirSync(join(dir, 'shots')).sort(), ['laptop-full.png', 'laptop.png', 'own-laptop.png', 'own-phone.png', 'phone-full.png', 'phone.png']);
  });

  test('the file check passes an inline page and names what reaches outside', () => {
    const check = (html) => { writeFileSync(join(dir, 'c.html'), html); return spawnSync(process.execPath, [join(here, 'climb-tools/check.mjs'), join(dir, 'c.html')], { encoding: 'utf8' }); };
    assert.equal(check('<style>a{fill:url(#g)}</style><svg xmlns="http://www.w3.org/2000/svg"></svg><img src="data:image/png;base64,AA"><script>a.href = URL.createObjectURL(blob)</script>').status, 0);
    for (const bad of ['<link rel=stylesheet href="a.css">', '<script src="a.js"></script>', '<img src="a.png">', '<style>@import "a.css"</style>', '<style>a{background:url(a.png)}</style>', '<script>fetch("/x")</script>']) assert.equal(check(bad).status, 1, bad);
  });
});
