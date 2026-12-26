// Runs one climb: a fresh agent follows a version of the skill to improve a task's starting draft.
//
//   node climb.mjs <task id> --arm <baseline|use|diverge> --out <results folder> [--name <run name>]
//                  [--model opus] [--refs <folder of stills>] [--budget 14] [--rounds 10] [--ledger <file.jsonl>] [--prepare | --carry-on]
//
// The climb works in an empty folder outside every repository. It gets the skill, the brief, the facts, the draft and
// the tools, and nothing else: no network, no held-out goals, no exemplar of its own task. --prepare stops before the
// agent starts and prints the folder. --carry-on picks up a run that stopped early, in the same session and with what
// is left of its budget. Exit 0 when the climb finished, 1 when it did not, 2 on a usage error.
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ask, dropFolder, parseFlags, runFolder } from './lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const skillFolder = resolve(here, '../../skills/agent-workflow/hill-climb');
export const ARMS = ['baseline', 'use', 'diverge'];
// The folders under arms/ an arm is made of. An arm added to ARMS as `use-diverge` applies both
// folders and has none of its own, so it cannot drift from its parts.
export const partsOf = (arm) => (arm === 'baseline' ? [] : arm.split('-'));
// research.md lists the changes under test, so no climb may read it.
const NOT_SHIPPED = ['research.md'];

export function applyEdits(text, edits) {
  return edits.reduce((t, e) => {
    if (t.split(e.find).length !== 2) throw new Error(`an arm's edit must match the skill exactly once: ${e.find.slice(0, 80)}`);
    return t.replace(e.find, () => e.replace);
  }, text);
}

const lf = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

export function buildSkill(arm, to) {
  mkdirSync(join(to, 'reference'), { recursive: true });
  for (const f of readdirSync(join(skillFolder, 'reference'))) if (!NOT_SHIPPED.includes(f)) copyFileSync(join(skillFolder, 'reference', f), join(to, 'reference', f));
  const folders = partsOf(arm).map((part) => join(here, 'arms', part));
  const edits = folders.flatMap((d) => JSON.parse(readFileSync(join(d, 'edits.json'), 'utf8'))).map((e) => ({ find: e.find.join('\n'), replace: e.replace.join('\n') }));
  writeFileSync(join(to, 'SKILL.md'), applyEdits(lf(join(skillFolder, 'SKILL.md')), edits));
  for (const d of folders) for (const f of readdirSync(d)) if (f.endsWith('.md')) copyFileSync(join(d, f), join(to, 'reference', f));
}

export function climbPrompt({ arm, rounds, refs }) {
  const parts = partsOf(arm), notes = {
    use: '\nwork/practice.json describes a first-time user and what they want from the screen. Use it as the goal list the skill asks for. Run the agent that uses the screen on the model `sonnet`.',
  };
  const references = refs
    ? '\nReferences: the files in refs/ are stills of two excellent, shipped screens on other subjects. Use them as the references the skill asks for. Do not copy their wording.'
    : ' There are no references.';
  const extra = parts.map((p) => notes[p] ?? '').join('');
  return `You are improving one piece of work by following a written procedure exactly.

Read skill/SKILL.md and follow it from the top, including the files it links under skill/reference/. It is the whole procedure. Use no other skill, memory or instruction file.

The work: work/brief.md says what the piece is, what the job needs and the rules it must meet. work/facts.md is everything known about the subject. work/start.html is the starting draft you improve.${references}${extra}

Tools:
- \`node tools/stills.mjs <page.html> <out folder> [states.json]\` takes the same stills every time, on a laptop and on a phone, and can put the page in a named state first. The top of the file explains the states. Judges get these files.
- \`node tools/drive.mjs\` opens a page in a real browser and works it like a person. The top of the file lists the commands. Close what you open.
- \`node tools/check.mjs <page.html>\` checks that the page is one self-contained file.
Run them exactly so, from this folder: \`node tools/<name>.mjs\`. An absolute path to a tool, any other program, and \`node -e\` are refused.

Rules for this run:
- Nobody can answer questions. The owner has approved in advance whatever frame you write: write it to frame.md, then carry on without waiting.
- The rules in the brief are guardrails.
- The target sizes are both: desktop (the tools call it laptop) and phone.
- Stop after ${rounds} rounds, or after 3 rounds in a row with no accepted change, whichever comes first.
- Run every judge on the model \`sonnet\`. Run every worker that builds or edits on the model you are running on.
- Work only inside this folder, and tell every agent you start the same. Do not use the network.
- Run one command per shell call. Copy a file with \`cp\` and change it with edits instead of writing a long page out again.
- There is no version control here. Save the starting draft as checkpoints/round-0.html and each accepted version as checkpoints/round-<n>.html.
- Wait for the agents you start. Schedule nothing for later.
- When you finish, write the final piece to final/index.html, the full log table to log.md, and end your reply with one line: DONE rounds=<n> accepted=<n> stop=<cap|plateau|target>`;
}

export function layOut(cwd, o) {
  const task = join(here, 'tasks', o.task);
  for (const d of ['work', 'tools', 'checkpoints', 'final']) mkdirSync(join(cwd, d));
  for (const f of ['brief.md', 'facts.md', 'start.html', ...(partsOf(o.arm).includes('use') ? ['practice.json'] : [])]) copyFileSync(join(task, f), join(cwd, 'work', f));
  buildSkill(o.arm, join(cwd, 'skill'));
  for (const f of ['stills.mjs', 'check.mjs']) copyFileSync(join(here, 'climb-tools', f), join(cwd, 'tools', f));
  const driver = readFileSync(join(here, 'drive.mjs'), 'utf8'), netFlag = "a === '--net' || ", open = 'const CONFINED = false;';
  if (!driver.includes(netFlag) || !driver.includes(open)) throw new Error('could not take the network flag out of the climb\'s copy of drive.mjs, or confine it to the climb\'s folder');
  writeFileSync(join(cwd, 'tools/drive.mjs'), driver.replace(netFlag, '').replace(open, 'const CONFINED = true;'));
  // An unset shell variable or an empty folder would start a paid climb that differs from the ones it is compared with.
  if ('refs' in o) {
    if (typeof o.refs !== 'string' || !existsSync(o.refs) || !readdirSync(o.refs).length) throw new Error(`--refs needs a folder with stills in it, got: ${o.refs}`);
    cpSync(resolve(o.refs), join(cwd, 'refs'), { recursive: true });
  }
  writeFileSync(join(cwd, 'prompt.txt'), climbPrompt(o));
}

// The climb's own transcripts, so that a read or write outside its folder can be found afterwards.
function keepTranscripts(session, to) {
  const projects = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects');
  for (const p of readdirSync(projects)) {
    const main = join(projects, p, `${session}.jsonl`);
    if (!existsSync(main)) continue;
    mkdirSync(to, { recursive: true });
    copyFileSync(main, join(to, 'main.jsonl'));
    if (existsSync(join(projects, p, session, 'subagents'))) cpSync(join(projects, p, session, 'subagents'), join(to, 'subagents'), { recursive: true });
    return true;
  }
  return false;
}

export const finished = (text) => /^DONE rounds=\d+ accepted=\d+ stop=\w+/m.test(text ?? '');

// Says nothing about the work, so that it cannot help one version of the skill more than another.
const CARRY_ON = 'Your last reply ended before the run was finished. Nobody will reply to you. Carry on with the procedure from where you are, until the stop rule is met and the DONE line is written. If an agent you started did not finish, start it again.';

export const CLIMB_PERMISSIONS = {
  // Read is left out on purpose: the agent may read its own folder without asking, and nothing beyond it.
  // Writes stay in the folder, and never in tools/, or the agent could write a script there and run it.
  tools: ['Write(./**)', 'Edit(./**)', 'Agent', 'Bash(node tools/*)'],
  // A deny beats an allow, so these still hold if the allow list grows: no climbing out of the folder, no Node flags
  // (-e, --import), no writes into tools/. Not `Bash(*..*)`: drive.mjs may type "Loading...". They cannot stop
  // `node x.txt` on a file the climb wrote (Node runs any extension), so only the allow list guards against that.
  deny: [
    'Write(./tools/**)', 'Edit(./tools/**)', 'ScheduleWakeup', 'CronCreate', 'Workflow', 'RemoteTrigger', 'Artifact', 'PowerShell', 'ListAgents',
    'Bash(*../*)', 'Bash(*..\\*)', 'Bash(node -*)',
  ],
  // Path rules have no form for "outside the working directory", so reads and writes beyond it are blocked by setting.
  settings: { permissions: { blockReadsOutsideWorkingDirectories: true, blockWritesOutsideWorkingDirectories: true } },
};

// One limit for the whole run, carried-on steps included. A climb that reaches it keeps its files but loses its cost, and
// can't be carried on, so it sits well past the longest one seen (100 minutes). It leaves an hour for the walks and
// scores on a machine that ends a job after four.
const CLIMB_MINUTES = 180;

const step = (cwd, o, prompt, resume, paid, timeoutMs) => ask({
  model: o.model ?? 'opus', prompt, resume, paid, cwd, mode: 'acceptEdits', timeoutMs,
  ...CLIMB_PERMISSIONS,
  budget: Math.round((o.budget - paid) * 100) / 100, label: `climb ${o.name}`, ledger: o.ledger,
});

async function work(cwd, o, before) {
  const total = { cost: before?.cost ?? 0, seconds: before?.seconds ?? 0, denied: before?.denied ?? 0, carriedOn: before?.carriedOn ?? 0, costUnknown: before?.costUnknown ?? false };
  const end = Date.now() + CLIMB_MINUTES * 60 * 1000;
  let session = before?.session, r;
  do {
    if (session) total.carriedOn++;
    r = await step(cwd, o, session ? CARRY_ON : readFileSync(join(cwd, 'prompt.txt'), 'utf8'), session, total.cost, end - Date.now());
    if (r.row.cost == null) total.costUnknown = true;
    total.cost += r.row.cost ?? 0; total.seconds += r.row.seconds; total.denied += r.row.denied;
    session = r.row.session ?? session;
  } while (r.row.stop === 'success' && !finished(r.text) && total.carriedOn < 3 && o.budget - total.cost > 1 && end - Date.now() > 60 * 1000);
  return { ...r, row: { ...r.row, ...total, session } };
}

export async function climb(o) {
  const out = resolve(o.out ?? '.', o.name);
  let cwd, before;
  if (o['carry-on']) {
    before = JSON.parse(readFileSync(join(out, 'result.json'), 'utf8'));
    if (finished(before.text)) throw new Error(`${o.name} already finished`);
    // A killed run reports no session and no cost: carrying it on would start a second climb on a fresh budget.
    if (!before.session || before.costUnknown) throw new Error(`${o.name} cannot be carried on (stop: ${before.stop}): a step was killed, so its spend is unknown`);
    if (o.model && before.model && o.model !== before.model) throw new Error(`${o.name} ran on ${before.model}: it cannot be carried on with ${o.model}`);
    o = { ...o, model: before.model };
    cwd = before.ranIn;
    if (existsSync(cwd)) throw new Error(`${cwd} is still there: is the climb running?`);
    try { cpSync(out, cwd, { recursive: true, filter: (p) => !['result.json', 'transcripts'].some((n) => p === join(out, n)) }); } catch (e) { dropFolder(cwd); throw e; }
  } else {
    if (!o.prepare && existsSync(out)) throw new Error(`${out} exists: a climb is never run twice`);
    cwd = runFolder(`climb-${o.name}`);
    try { layOut(cwd, o); } catch (e) { dropFolder(cwd); throw e; }
    if (o.prepare) return { cwd };
  }
  const r = await work(cwd, o, before);
  cpSync(cwd, out, { recursive: true, filter: (p) => !/[\\/]session[\\/]profile/.test(p) });
  writeFileSync(join(out, 'result.json'), JSON.stringify({ ...r.row, arm: o.arm, task: o.task, ranIn: cwd, text: r.text, error: r.error, raw: r.raw }, null, 2));
  const kept = r.row.session ? keepTranscripts(r.row.session, join(out, 'transcripts')) : false;
  dropFolder(cwd);
  return { out, kept, ...r.row, text: r.text, error: r.error };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const f = parseFlags(process.argv.slice(2), ['prepare', 'carry-on']);
  const task = f._[0];
  if (!task || !existsSync(join(here, 'tasks', basename(task))) || !ARMS.includes(f.arm) || (!f.out && !f.prepare)) { console.error(`usage: node climb.mjs <task id> --arm <${ARMS.join('|')}> --out <results folder>`); process.exit(2); }
  const r = await climb({ ...f, task, name: f.name ?? `${task}-${f.arm}`, budget: Number(f.budget ?? 14), rounds: Number(f.rounds ?? 10) });
  if (f.prepare) { console.log(r.cwd); process.exit(0); }
  const done = existsSync(join(r.out, 'final/index.html'));
  console.log(`${r.label}: ${r.stop}, $${r.cost?.toFixed(2)}, ${Math.round(r.seconds / 60)} min, refused calls ${r.denied}, final page ${done ? 'written' : 'MISSING'}, transcripts ${r.kept ? 'kept' : 'NOT FOUND'}\n${(r.text || r.error || '').trim().split('\n').pop()}`);
  process.exit(done && r.stop === 'success' ? 0 : 1);
}
