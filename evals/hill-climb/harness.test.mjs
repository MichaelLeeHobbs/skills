// node --test evals/hill-climb/harness.test.mjs      No model calls. Needs Chrome or Edge, and fails without one.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ARMS, applyEdits, buildSkill, climb, finished, layOut } from './climb.mjs';
import { noiseFloor, parseFeatures, parsePair, parseScore, pickStills, verdict } from './judge.mjs';
import { describe as describeWalk, summarise } from './walk.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(p, 'utf8');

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
  after(() => { drive('close'); rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });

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
  for (const t of ['payback', 'speed', 'retire', 'poster']) {
    const [held, practice] = ['walk.json', 'practice.json'].map((f) => JSON.parse(read(join(here, 'tasks', t, f))));
    assert.notEqual(held.who, practice.who);
    const shared = practice.goals.filter((g) => held.goals.some((h) => h.say === g.say) && g.say !== 'Print it.');
    assert.deepEqual(shared, [], t);
    for (const g of [...held.goals, ...practice.goals]) for (const p of g.expect) new RegExp(p, 'i');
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
  after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));
  const skill = (arm) => { const to = join(dir, arm, 'skill'); buildSkill(arm, to); return { text: read(join(to, 'SKILL.md')), files: readdirSync(join(to, 'reference')).sort() }; };

  test('every arm is the current skill plus its own change, and none ships the list of changes under test', () => {
    const base = skill('baseline');
    assert.deepEqual(base.files, ['isolated-agent-rules.md', 'judge-brief.md']);
    for (const arm of ARMS.filter((a) => a !== 'baseline')) {
      const { text, files } = skill(arm);
      assert.notEqual(text, base.text, arm);
      assert.ok(!files.includes('research.md'), arm);
      for (const [, f] of text.matchAll(/\]\(reference\/([\w-]+\.md)\)/g)) assert.ok(files.includes(f), `${arm} links to ${f}`);
    }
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
    writeFileSync(join(dir, 'p.html'), '<!doctype html><label>Price <input oninput="document.title=this.value"></label><button>Go</button>');
    writeFileSync(join(dir, 's.json'), JSON.stringify([{ name: 'own', do: [['set', 'Price', '5'], ['click', 'Go']] }, { name: 'lost', do: [['click', 'Stop']] }]));
    const r = spawnSync(process.execPath, [join(dir, 'run-baseline/tools/stills.mjs'), join(dir, 'p.html'), join(dir, 'shots'), join(dir, 's.json')], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /lost on phone: no control to click with the words "Stop"/);
    assert.deepEqual(readdirSync(join(dir, 'shots')).sort(), ['laptop-full.png', 'laptop.png', 'own-laptop.png', 'own-phone.png', 'phone-full.png', 'phone.png']);
  });

  test('the file check passes an inline page and names what reaches outside', () => {
    const check = (html) => { writeFileSync(join(dir, 'c.html'), html); return spawnSync(process.execPath, [join(here, 'climb-tools/check.mjs'), join(dir, 'c.html')], { encoding: 'utf8' }); };
    assert.equal(check('<style>a{fill:url(#g)}</style><svg xmlns="http://www.w3.org/2000/svg"></svg><img src="data:image/png;base64,AA">').status, 0);
    for (const bad of ['<link rel=stylesheet href="a.css">', '<script src="a.js"></script>', '<img src="a.png">', '<style>@import "a.css"</style>', '<style>a{background:url(a.png)}</style>', '<script>fetch("/x")</script>']) assert.equal(check(bad).status, 1, bad);
  });
});
