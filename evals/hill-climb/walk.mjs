// Walks a first-time user through a screen and writes the evidence bundle the judges read.
//
//   node walk.mjs <screen: file, folder or url> --task <walk.json> --out <bundle folder>
//                 [--model sonnet] [--only desktop|phone|tablet] [--repeat <n>] [--net] [--init <file.js>] [--profile <dir>] [--ledger <file.jsonl>] [--json]
//
// The walker is told what it wants, never which control gives it. It sees screenshots and a list of what is on
// screen, not the source. --profile walks a screen behind a sign-in, from a profile signed in with drive.mjs signin.
// The tablet walk is reported beside the score: it goes to tablet.json, tablet.md and tablet/, which no judge is given,
// and --repeat leaves it at one.
// Exit 0 when every laptop and phone walk ran to its end, 1 when one did not, 2 on a usage error. A tablet walk that
// failed is printed and written to tablet.json, and changes the exit code only under --only tablet: it must not cost a
// screen its score.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ask, dropFolder, exec, parseFlags, pool, runFolder } from './lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const WAYS = { desktop: { size: '1280x800', args: [] }, phone: { size: '390x844', args: ['--phone'] }, tablet: { size: '820x1180', args: ['--phone'], beside: true } };
const sizeOf = (way, task) => task.sizes?.[way] ?? WAYS[way].size;
const MAX_ACTIONS = 70;

const walkerPrompt = (task, way) => `You are trying out a screen you have never seen, on a ${way === 'desktop' ? 'laptop' : way}. ${task.who}

You use the screen through one tool. Each command prints where its screenshot is, the text on screen and the controls on screen, each with a number in brackets. Open the screenshot with Read whenever a person would need to look: at the start, after anything big changes, and when the text does not make sense on its own.

  node tools/drive.mjs look
  node tools/drive.mjs click <number>
  node tools/drive.mjs at <x> <y>                 (tap a spot in the screenshot)
  node tools/drive.mjs type <number> <text>       (replaces what the field holds; a date goes in as 2027-03-15)
  node tools/drive.mjs choose <number> <option>   (a plain dropdown)
  node tools/drive.mjs slide <number> <value>     (a plain slider)
  node tools/drive.mjs drag <number> <number or x,y>
  node tools/drive.mjs key <Enter, Tab, Escape, ArrowDown ...>
  node tools/drive.mjs scroll <up or down> [number]
  node tools/drive.mjs note <dead-end, wrong-field or unclear> <what you expected and what happened>
  node tools/drive.mjs done-step <id>

Run one command at a time. The screen is already open.

What you want, in this order:

${task.goals.map((g, i) => `${i + 1}. [${g.id}] ${g.say}`).join('\n')}

How to behave:

- Act like the person above: do what looks right from what you can see, not what you would guess from how software is built. Do not read the screen's code or any file except the screenshots.
- When you have what you wanted, run done-step with the goal's id while the result is still on screen. If the goal was already met when you reached it, that counts.
- When something does nothing, or takes you somewhere you did not want, run note dead-end. When you put something in a field and it turns out to belong in another, or the field would not take what you naturally typed, or you had to do a sum or change units before you could fill it in, run note wrong-field. When you had to stop and work out what something meant, run note unclear. Only note what really happened to you. Most good screens give you nothing to note.
- A link that leads out of this screen is not followed here. The tool says where it would go: treat it as working.
- If you have tried three different ways to reach a goal and failed, leave it and go on to the next one.
- Stop after ${MAX_ACTIONS} commands, wherever you are.

When you finish, answer in this shape and add nothing else:

${task.goals.map((g) => `${g.id}: <done or not done> | <what the screen told you, or what stopped you>`).join('\n')}
hardest: <the moment that cost you most, in one sentence, or none>
never used: <things on the screen you saw and had no use for, or none>`;

// Phone stills sit four to a sheet at full size, and a still that repeats the one before it is dropped: fewer images for each judge to read.
async function sheets(bundle, ids) {
  const at = (n) => join(bundle, 'stills', n);
  const fresh = (way) => {
    let last = '';
    return ids.filter((id) => {
      const f = at(`${way}-after-${id}.png`);
      if (!existsSync(f)) return false;
      const h = createHash('sha1').update(readFileSync(f)).digest('hex');
      if (h === last) { rmSync(f); return false; }
      last = h;
      return true;
    });
  };
  fresh('desktop');
  const phone = fresh('phone');
  for (let i = 0; i * 4 < phone.length; i++) {
    const part = phone.slice(i * 4, i * 4 + 4), dir = runFolder('sheet');
    const cells = part.map((id) => `<figure style="margin:0"><figcaption style="font:16px sans-serif;height:24px">after ${id}</figcaption><img src="${pathToFileURL(at(`phone-after-${id}.png`)).href}" style="display:block"></figure>`);
    writeFileSync(join(dir, 'sheet.html'), `<!doctype html><body style="margin:0;display:flex;gap:10px;background:#fff">${cells.join('')}</body>`);
    const drive = (...a) => exec(process.execPath, [join(here, 'drive.mjs'), ...a, '--session', join(dir, 'session')], { timeoutMs: 60000 });
    await drive('open', join(dir, 'sheet.html'), '--size', `${part.length * 400}x870`);
    await drive('shot', 'sheet');
    await drive('close');
    copyFileSync(join(dir, 'session/shots/sheet.png'), at(`phone-sheet-${i + 1}.png`));
    dropFolder(dir);
  }
}

// What the action log says happened, goal by goal. The walker's own account is kept apart from this.
export function summarise(task, actions, report) {
  const goals = task.goals.map((g) => ({ id: g.id, say: g.say, actions: 0, scrolls: 0, recorded: false, confirmed: null, claim: new RegExp(`^${g.id}:\\s*(.*)$`, 'mi').exec(report)?.[1]?.trim() ?? null }));
  const counts = { actions: 0, scrolls: 0, dead: 0, refused: 0, retyped: 0, backtracks: 0, errors: 0 };
  const moments = [];
  let current = 0;
  for (const a of actions) {
    const g = goals[Math.min(current, goals.length - 1)];
    if (a.cmd === 'done-step') {
      const i = goals.findIndex((x) => x.id === a.step);
      if (i < 0) continue;
      goals[i].recorded = true;
      goals[i].missing = (task.goals[i].expect ?? []).filter((p) => !new RegExp(p, 'i').test(a.text));
      goals[i].confirmed = task.goals[i].expect?.length ? goals[i].missing.length === 0 : null;
      current = Math.max(current, i + 1);
      continue;
    }
    const at = `goal ${g.id}`;
    if (a.cmd === 'note') { moments.push({ at, kind: a.kind, by: 'walker', text: a.text }); continue; }
    if (a.cmd === 'scroll') { counts.scrolls++; g.scrolls++; continue; }
    counts.actions++; g.actions++;
    const what = `${a.cmd} ${a.on ? `"${a.on}"` : a.args.join(' ')}`;
    if (a.error) { counts.errors++; continue; }
    if (a.nothing && a.cmd !== 'key') { counts.dead++; moments.push({ at, kind: 'nothing happened', by: 'log', text: what }); }
    if (a.moment) { if (a.moment.startsWith('retyped')) counts.retyped++; else counts.refused++; moments.push({ at, kind: 'field', by: 'log', text: `${what}: ${a.moment}` }); }
    if (a.backTo !== undefined) counts.backtracks++;
    for (const e of a.events ?? []) moments.push({ at, kind: e.kind, by: 'log', text: e.text });
  }
  counts.deadEnds = moments.filter((m) => m.kind === 'dead-end').length;
  counts.wrongField = moments.filter((m) => m.kind === 'wrong-field').length;
  counts.unclear = moments.filter((m) => m.kind === 'unclear').length;
  counts.reached = goals.filter((g) => g.recorded && !/^not done/i.test(g.claim ?? '')).length;
  const line = (k) => new RegExp(`^${k}:\\s*(.*)$`, 'mi').exec(report)?.[1]?.trim() ?? '';
  return { goals, counts, moments, hardest: line('hardest'), neverUsed: line('never used') };
}

export function describe(way, s) {
  const c = s.counts;
  return [
    `## ${way} walk`,
    '',
    `Reached ${c.reached} of ${s.goals.length} goals in ${c.actions} actions and ${c.scrolls} scrolls. Dead ends ${c.deadEnds}, clicks that did nothing ${c.dead}, wrong-field moments ${c.wrongField}, input refused ${c.refused}, values typed again ${c.retyped}, unclear moments ${c.unclear}.`,
    '',
    ...s.goals.map((g) => `- ${g.id} (${g.say}) ${g.actions} actions, ${g.scrolls} scrolls. ${g.recorded ? 'Recorded' : 'Never recorded'}. User said: ${g.claim ?? 'nothing'}`),
    '',
    ...s.moments.map((m) => `- At ${m.at}, ${m.kind}${m.by === 'walker' ? ' (user)' : ' (log)'}: ${m.text}`),
    '',
    `Hardest moment: ${s.hardest || 'not given'}`,
    `Never used: ${s.neverUsed || 'not given'}`,
    '',
  ].join('\n');
}

async function walkOnce(way, o, n = 1) {
  const name = n === 1 ? way : `${way}-${n}`;
  const cwd = runFolder('walk');
  mkdirSync(join(cwd, 'tools'));
  copyFileSync(join(here, 'drive.mjs'), join(cwd, 'tools/drive.mjs'));
  const drive = (...a) => exec(process.execPath, ['tools/drive.mjs', ...a], { cwd, timeoutMs: 120000 });
  const open = () => drive('open', o.screen, '--session', join(cwd, 'session'), '--size', sizeOf(way, o.task), ...WAYS[way].args, ...(o.net ? ['--net'] : []), ...(o.init ? ['--init', resolve(o.init)] : []), ...(o.profile ? ['--profile', resolve(o.profile)] : []));
  const bundle = resolve(o.out), stills = join(bundle, WAYS[way].beside ? way : 'stills');
  mkdirSync(stills, { recursive: true });
  const opened = await open();
  if (opened.code !== 0) { dropFolder(cwd); throw new Error(`${way}: the screen did not open: ${opened.err}`); }
  try {
    if (n === 1) {
      const full = `${way}-start-full`;
      await drive('shot', `${way}-start`);
      await drive('shot', full, '--full');
      const text = (await drive('text')).out;
      await drive('size', sizeOf(way, o.task).split('x')[0] + 'x3200', ...WAYS[way].args);
      const controls = (await drive('look')).out.split('controls on screen:\n')[1] ?? '';
      await drive('size', sizeOf(way, o.task), ...WAYS[way].args);
      writeFileSync(join(bundle, `${way}-start.txt`), `${text}\n\n[controls]\n${controls}`);
      for (const s of [`${way}-start`, full]) copyFileSync(join(cwd, 'session/shots', s + '.png'), join(stills, s + '.png'));
    }

    const r = await ask({ model: o.model ?? 'sonnet', prompt: walkerPrompt(o.task, way), cwd, tools: ['Bash(node tools/drive.mjs *)', 'Read'], deny: ['Read(./session/*.json)', 'Read(./session/*.jsonl)', 'Read(./tools/**)', 'Agent', 'Write', 'Edit', 'Glob', 'Grep'], budget: o.budget ?? 2, label: `walk ${o.label ?? ''} ${name}`.replace(/\s+/g, ' '), ledger: o.ledger });
    const log = join(cwd, 'session/actions.jsonl');
    const actions = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
    const s = summarise(o.task, actions, r.text);
    s.ended = r.row.stop;
    s.cost = r.row.cost;
    for (const g of s.goals) {
      const from = join(cwd, 'session/shots', `step-${g.id}.png`);
      if (n === 1 && existsSync(from)) copyFileSync(from, join(stills, `${way}-after-${g.id}.png`));
    }
    writeFileSync(join(bundle, `${name}-actions.jsonl`), actions.map((a) => JSON.stringify(a)).join('\n') + '\n');
    writeFileSync(join(bundle, `${name}-report.txt`), r.text || r.error || '');
    return [(o.repeat ?? 1) > 1 && !WAYS[way].beside ? `${way} ${n}` : way, s];
  } finally {
    await drive('close');
    dropFolder(cwd);
  }
}

export async function walk(o) {
  const at = (n) => join(resolve(o.out), n);
  const ways = o.only ? [o.only] : Object.keys(WAYS), scored = ways.filter((w) => !WAYS[w].beside), beside = ways.filter((w) => WAYS[w].beside);
  if (scored.length) rmSync(at('stills'), { recursive: true, force: true });
  for (const w of beside) for (const f of [w, `${w}.json`, `${w}.md`, `${w}-start.txt`, `${w}-actions.jsonl`, `${w}-report.txt`]) rmSync(at(f), { recursive: true, force: true });
  const repeat = Number(o.repeat ?? 1);
  const done = Object.fromEntries(await pool(scored.flatMap((w) => Array.from({ length: repeat }, (_, i) => () => walkOnce(w, o, i + 1))), o.width ?? 2));
  // Written before the tablet walk starts, so that a run ended during it can still be scored.
  if (scored.length) {
    await sheets(resolve(o.out), o.task.goals.map((g) => g.id));
    writeFileSync(at('walk.json'), JSON.stringify(done, null, 2) + '\n');
    writeFileSync(at('walk.md'), Object.keys(done).map((w) => describe(w, done[w])).join('\n'));
  }
  mkdirSync(resolve(o.out), { recursive: true });
  const extra = {};
  for (const w of beside) {
    const [, s] = await walkOnce(w, o).catch((e) => [w, { ended: `failed: ${e.message}` }]);
    extra[w] = s;
    writeFileSync(at(`${w}.json`), JSON.stringify(s, null, 2) + '\n');
    writeFileSync(at(`${w}.md`), (s.ended === 'success' ? '' : `This walk did not finish (${s.ended}): it says nothing about the screen.\n\n`) + (s.counts ? describe(w, s) : ''));
  }
  return { done, beside: extra };
}

export const exitCode = ({ done, beside }) => (Object.values(Object.keys(done).length ? done : beside).every((s) => s.ended === 'success') ? 0 : 1);

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const f = parseFlags(process.argv.slice(2), ['net', 'json']);
  if (!f._[0] || !f.task || !f.out || (f.only && !WAYS[f.only]) || (f.repeat !== undefined && !(Number.isInteger(Number(f.repeat)) && Number(f.repeat) >= 1))) { console.error('usage: node walk.mjs <screen> --task <walk.json> --out <folder>'); process.exit(2); }
  const screen = /^https?:/.test(f._[0]) ? f._[0] : resolve(f._[0].split('?')[0]) + (f._[0].includes('?') ? '?' + f._[0].split('?')[1] : '');
  const { done, beside } = await walk({ ...f, screen, task: JSON.parse(readFileSync(f.task, 'utf8')), label: f.label ?? f.out });
  console.log(f.json ? JSON.stringify({ ...done, ...beside }) : [...(Object.keys(done).length ? ['walk'] : []), ...Object.keys(beside)].map((n) => readFileSync(join(resolve(f.out), `${n}.md`), 'utf8')).join('\n'));
  for (const [w, s] of Object.entries(beside)) if (s.ended !== 'success') console.error(`${w}: the walk beside the score did not finish (${s.ended})`);
  process.exit(exitCode({ done, beside }));
}
