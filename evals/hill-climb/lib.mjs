import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

export function parseFlags(argv, booleans = []) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) out._.push(a);
    else if (booleans.includes(a.slice(2))) out[a.slice(2)] = true;
    else out[a.slice(2)] = argv[++i];
  }
  return out;
}

// Outside every repository, so a headless run picks up no instruction files. The long form of the path, because a
// Windows short name (MICHAE~1) in it puts the model's writes outside the folder its permissions name.
export const runFolder = (label) => realpathSync.native(mkdtempSync(join(tmpdir(), `hc-eval-${label}-`)));

export function dropFolder(dir) {
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { /* a browser can hold it a moment longer; the system clears temp */ }
}

export function exec(cmd, args, { cwd, input, env, timeoutMs = 20 * 60 * 1000 } = {}) {
  return new Promise((done) => {
    const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, windowsHide: true });
    let out = '', err = '', timedOut = false;
    const timer = setTimeout(() => { timedOut = true; p.kill(); }, timeoutMs);
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('error', (e) => { clearTimeout(timer); done({ code: -1, out, err: err + e.message, timedOut }); });
    p.on('close', (code) => { clearTimeout(timer); done({ code, out, err, timedOut }); });
    p.stdin.on('error', () => {});
    p.stdin.end(input ?? '');
  });
}

// The CLI can report a refused request, such as a usage limit, as subtype "success" with is_error set.
export const stopOf = (result, { timedOut, code }) => {
  if (!result) return timedOut ? 'timeout' : `exit ${code}`;
  return result.is_error && result.subtype === 'success' ? 'error' : result.subtype;
};

// One headless call. A resumed session reports its cost since the start, so pass what is already paid for.
// Every call appends its cost to the ledger, failed ones included.
export async function ask({ model, prompt, cwd, tools = ['Read'], deny = [], settings, budget, label, ledger, mode, timeoutMs, resume, paid = 0 }) {
  const args = ['-p', ...(resume ? ['--resume', resume] : []), '--model', model, '--output-format', 'json', '--max-budget-usd', String(budget), '--setting-sources', 'project', ...(settings ? ['--settings', JSON.stringify(settings)] : []), '--disable-slash-commands', '--strict-mcp-config', ...(mode ? ['--permission-mode', mode] : []), '--disallowedTools', ['WebSearch', 'WebFetch', ...deny].join(','), '--allowedTools', tools.join(',')];
  const started = Date.now();
  const r = await exec(process.env.CLAUDE_BIN || 'claude', args, { cwd, input: prompt, timeoutMs, env: {
    CLAUDE_CODE_DISABLE_CLAUDE_MDS: '1', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
    // A headless run stops its background agents 10 minutes after the main agent goes quiet, unless told otherwise.
    ...(timeoutMs ? { CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS: String(timeoutMs) } : {}),
  } });
  let result = null;
  try { result = JSON.parse(r.out); } catch { /* reported below */ }
  const row = { label, model, cost: result ? result.total_cost_usd - paid : null, seconds: Math.round((Date.now() - started) / 1000), turns: result?.num_turns, stop: stopOf(result, r), models: Object.keys(result?.modelUsage ?? {}), denied: result?.permission_denials?.length ?? 0, session: result?.session_id };
  if (ledger) { mkdirSync(dirname(resolve(ledger)), { recursive: true }); appendFileSync(ledger, JSON.stringify(row) + '\n'); }
  return { text: result?.result ?? '', row, raw: result, error: result ? null : (r.err || r.out).slice(0, 400) };
}

export async function pool(jobs, width) {
  const out = new Array(jobs.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(width, jobs.length) }, async () => { while (next < jobs.length) { const i = next++; out[i] = await jobs[i](); } }));
  return out;
}
