import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, 'srs-lint.mjs');
const fixture = (name) => join(here, 'fixtures', name);

function run(...args) {
  const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

function rules(name) {
  const r = run(fixture(name), '--json');
  const json = JSON.parse(r.out);
  return { code: r.code, json, rules: json.findings.map((f) => f.rule).sort() };
}

test('clean SRS has no findings and exits 0', () => {
  const r = rules('clean');
  assert.equal(r.code, 0);
  assert.deepEqual(r.rules, []);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.requirements, 7, 'fenced example rows are not counted');
});

test('text output names the file and line of each finding', () => {
  const r = run(fixture('duplicate-id'));
  assert.equal(r.code, 1);
  assert.match(r.out, /^auth\.md:19: duplicate-id: AUTH-SES-01 is already defined at auth\.md:18/m);
});

const cases = {
  'duplicate-id': ['duplicate-id'],
  'bad-status': ['bad-status'],
  'bad-values': ['bad-id', 'bad-pri', 'bad-verify', 'empty-requirement'],
  'dangling-supersede': ['supersede-target', 'supersede-target'],
  'missing-column': ['missing-column'],
  wording: ['wording'],
  'accepted-no-changelog': ['change-log', 'change-log'],
  'readme-problems': ['area-index', 'area-index', 'readme-section', 'summary-markers'],
  'no-readme': ['readme'],
  'bad-trace': ['bad-verdict', 'trace-duplicate', 'trace-evidence', 'trace-evidence', 'trace-stale', 'trace-unknown-id'],
  empty: ['area-index', 'area-index', 'no-requirements'],
  'trace-shape': ['missing-column'],
  'trace-unparsed': ['trace-unparsed'],
  'supersede-proposed': ['supersede-target'],
  'change-log-shapes': ['change-log'],
  'fence-and-column-order': ['bad-pri', 'bad-verify'],
  'split-area-problems': ['area-index', 'area-index'],
  'moved-row-copy': ['duplicate-text'],
  'area-size': ['area-size'],
  'restated-rule': ['near-duplicate'],
  'cite-target': ['cite-target', 'cite-target', 'cite-target', 'cite-target'],
  'area-parent': ['area-parent', 'area-parent'],
  'changelog-home': ['change-log-home'],
};

test('near-duplicate: a restated rule across areas is flagged; same-area, waived, prose-negated and short rows are not', () => {
  const { json } = rules('restated-rule');
  assert.deepEqual(
    json.findings.map((f) => `${f.id} ${f.file}:${f.line}`),
    ['UPL-CNF-01 uploads.md:7'],
  );
  assert.match(json.findings[0].message, /67% of its words with MED-UPL-01 at media\.md:7/);
  assert.match(json.findings[0].message, /"UPL-CNF-01: distinct from MED-UPL-01: <why>"/);
});

test('near-duplicate: a rule in four places is one finding per later copy, and its suggested waiver clears it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'srs-lint-'));
  try {
    cpSync(fixture('restated-rule'), dir, { recursive: true });
    const readme = join(dir, 'README.md');
    writeFileSync(readme, readFileSync(readme, 'utf8').replace('| Connector API |', '| X | [x.md](x.md) | x |\n| Y | [y.md](y.md) | y |\n| Connector API |'));
    const area = (id, mb) =>
      `# ${id}\n\n| ID | Requirement | Pri | Verify | Status |\n|---|---|---|---|---|\n| ${id} | The system shall ask the uploader to confirm before sending a file larger than ${mb} MB. | P1 | Test | Proposed |\n`;
    writeFileSync(join(dir, 'x.md'), area('XXX-UPL-01', 75));
    writeFileSync(join(dir, 'y.md'), area('YYY-UPL-01', 25));
    const found = JSON.parse(run(dir, '--json').out).findings;
    assert.deepEqual(found.map((f) => f.id), ['UPL-CNF-01', 'XXX-UPL-01', 'YYY-UPL-01']);
    assert.match(found[2].message, /\(also like [A-Z0-9-]+, [A-Z0-9-]+\)/);
    const suggested = /"(YYY-UPL-01: distinct from [^"]+): <why>"/.exec(found[2].message)[1];
    assert.equal(suggested.split(',').length, 3, 'the suggested waiver names all three earlier copies');
    writeFileSync(join(dir, 'y.md'), `${area('YYY-UPL-01', 25)}\n${suggested}: a test of the waiver.\n`);
    assert.deepEqual(JSON.parse(run(dir, '--json').out).findings.map((f) => f.id), ['UPL-CNF-01', 'XXX-UPL-01']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('one rule, one home: the restated copy rejected and cited by ID instead is clean', () => {
  const r = rules('rule-cited');
  assert.equal(r.code, 0, JSON.stringify(r.json.findings));
});

test('cite-target names each stale or missing citation; an Accepted row citing a superseded rule follows the chain', () => {
  const { json } = rules('cite-target');
  assert.deepEqual(json.findings.map((f) => `${f.id} ${f.message.split(',')[0]}`), [
    'AUTH-TOK-02 cites AUTH-USR-02',
    'AUTH-TOK-03 cites AUTH-RATE-01',
    'AUTH-TOK-04 is Accepted but cites AUTH-USR-04',
    'AUTH-TOK-05 cites AUTH-TOK-06',
  ]);
});

function withAreas(files, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'srs-lint-'));
  try {
    cpSync(fixture('clean'), dir, { recursive: true });
    const readme = join(dir, 'README.md');
    const listed = Object.keys(files).map((f) => `| ${f} | ${f} | x |\n`).join('');
    writeFileSync(readme, readFileSync(readme, 'utf8').replace('| Connector API |', `${listed}| Connector API |`));
    for (const [f, rows] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, f)), { recursive: true });
      const table = rows.map(([id, text]) => `| ${id} | ${text} | P3 | Test | Proposed |`);
      writeFileSync(join(dir, f), ['# Area', '', '| ID | Requirement | Pri | Verify | Status |', '|---|---|---|---|---|', ...table, ''].join('\n'));
    }
    return fn(() => JSON.parse(run(dir, '--json').out).findings);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('near-duplicate ignores words that a quarter of the rows share, so a house template does not lift a pair over 60%', () => {
  const a = ['BAN-GEN-01', 'The system shall show the patient banner field with insurance plan expiry warning badge.'];
  const b = ['CHT-GEN-01', 'The system shall show the patient banner field with insurance plan expiry renewal link.'];
  withAreas({ 'banner.md': [a], 'chart.md': [b] }, (findings) => {
    assert.match(findings().map((f) => f.message).join(), /64% of its words/, 'in a small SRS the template words count');
  });
  const filler = Array.from({ length: 20 }, (_, i) => [`CHT-GEN-${String(i + 2).padStart(2, '0')}`, `The system shall show the patient banner field item${i}.`]);
  withAreas({ 'banner.md': [a], 'chart.md': [b, ...filler] }, (findings) => {
    assert.deepEqual(findings(), [], 'with the template dropped the pair shares 3 of 7 words');
  });
});

test('near-duplicate does not compare sub-area files of one split area', () => {
  const a = ['MOD-DMCA-01', 'The system shall record an audit event naming the moderator and the takedown reason.'];
  const b = ['MOD-STR-01', 'The system shall record an audit event naming the moderator and the strike reason.'];
  withAreas({ 'moderation/dmca.md': [a], 'moderation/strikes.md': [b] }, (findings) => {
    assert.deepEqual(findings().filter((f) => f.rule === 'near-duplicate'), []);
  });
  withAreas({ 'dmca.md': [a], 'strikes.md': [b] }, (findings) => {
    assert.deepEqual(findings().map((f) => f.rule), ['near-duplicate'], 'the same rows in two areas match');
  });
});

test('area-size counts lines as wc -l does, so a file at exactly the limit passes', () => {
  assert.equal(run(fixture('clean'), '--max-lines', '25').code, 0, 'clean/auth.md is 25 lines');
  assert.equal(run(fixture('clean'), '--max-lines', '24').code, 1);
});

test('area-size on an interface spec says to split the contract, not into sub-areas', () => {
  const json = JSON.parse(run(fixture('clean'), '--max-lines', '5', '--json').out);
  const iface = json.findings.find((f) => f.file === 'interfaces/connector.md');
  assert.ok(iface, JSON.stringify(json.findings));
  assert.match(iface.message, /smaller interface specs/);
});

test('a prose README in a folder does not unlist files the top Areas section names', () => {
  const dir = mkdtempSync(join(tmpdir(), 'srs-lint-'));
  try {
    cpSync(fixture('clean'), dir, { recursive: true });
    writeFileSync(join(dir, 'interfaces', 'README.md'), '# Interfaces\n\nContracts other code builds against.\n');
    const readme = join(dir, 'README.md');
    writeFileSync(readme, readFileSync(readme, 'utf8').replace('| Connector API |', '| Interfaces | [interfaces/](interfaces/README.md) | Index |\n| Connector API |'));
    const r = run(dir, '--json');
    assert.equal(r.code, 0, r.out);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('--decisions-since across schemes: dated records count as newer than prefixed ones', () => {
  const since = (name) => {
    const r = run(fixture('decisions/srs'), '--decisions', fixture('decisions/records-mixed-schemes'), '--decisions-since', name, '--json');
    return JSON.parse(r.out).findings.map((f) => f.decision).sort();
  };
  assert.deepEqual(since('adr-0010-old-attempts'), ['2026-11-28-new-thing', 'adr-0010-old-attempts']);
  assert.deepEqual(since('2026-11-28'), ['2026-11-28-new-thing']);
});

test('a split area folder indexed by its own README, with a moved row that kept its ID, is clean', () => {
  const r = rules('split-area');
  assert.equal(r.code, 0, JSON.stringify(r.json.findings));
  assert.equal(r.json.requirements, 12);
});

test('the top README may name a split area by its folder alone', () => {
  const dir = mkdtempSync(join(tmpdir(), 'srs-lint-'));
  try {
    cpSync(fixture('split-area'), dir, { recursive: true });
    const readme = join(dir, 'README.md');
    writeFileSync(readme, readFileSync(readme, 'utf8').replace('[moderation/](moderation/README.md)', 'moderation/'));
    assert.equal(run(dir).code, 0);
    writeFileSync(readme, readFileSync(readme, 'utf8').replace('| Moderation | moderation/ |', '| Moderation | moderation |'));
    assert.deepEqual(JSON.parse(run(dir, '--json').out).findings.map((f) => f.message), [
      'area file moderation/README.md is not listed in the Areas section',
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a split-area finding names the folder index that misses the file', () => {
  const { json } = rules('split-area-problems');
  assert.deepEqual(json.findings.map((f) => `${f.file} ${f.message}`).sort(), [
    "moderation/README.md links appeals.md, which does not exist",
    "moderation/README.md strikes.md is not listed in this folder's index",
  ]);
});

test('duplicate text ignores case, spacing and a trailing period, but not Superseded or Rejected rows', () => {
  const { json } = rules('moved-row-copy');
  assert.deepEqual(json.findings.map((f) => f.id), ['AUTH-SES-03']);
});

test('area-size: a file past the default 60 rows is a finding, and 60 rows is not', () => {
  const dir = mkdtempSync(join(tmpdir(), 'srs-lint-'));
  try {
    cpSync(fixture('clean'), dir, { recursive: true });
    const rows = (n) => Array.from({ length: n }, (_, i) => `| BIG-GEN-${String(i + 1).padStart(2, '0')} | The system shall do thing ${i + 1}. | P3 | Test | Proposed |`);
    const area = (n) => ['# Big', '', '| ID | Requirement | Pri | Verify | Status |', '|---|---|---|---|---|', ...rows(n), ''].join('\n');
    const readme = join(dir, 'README.md');
    writeFileSync(readme, readFileSync(readme, 'utf8').replace('| Connector API |', '| Big | [big.md](big.md) | Many rows |\n| Connector API |'));
    writeFileSync(join(dir, 'big.md'), area(60));
    assert.equal(run(dir).code, 0);
    writeFileSync(join(dir, 'big.md'), area(61));
    const json = JSON.parse(run(dir, '--json').out);
    assert.deepEqual(json.findings.map((f) => `${f.rule} ${f.file}`), ['area-size big.md']);
    assert.match(json.findings[0].message, /61 requirement rows \(limit 60\)/);
    assert.equal(run(dir, '--max-rows', '61').code, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('area-size: --max-rows and --max-lines lower the limits', () => {
  const r = run(fixture('clean'), '--max-rows', '5', '--max-lines', '10', '--json');
  assert.equal(r.code, 1);
  const msgs = JSON.parse(r.out).findings.map((f) => `${f.rule} ${f.file} ${f.message}`);
  assert.equal(msgs.length, 1, msgs.join('\n'));
  assert.match(msgs[0], /^area-size auth\.md 6 requirement rows \(limit 5\) and 25 lines \(limit 10\)/);
});

test('decisions sharing an ID or a bare sequence number collide; same-day dated names do not', () => {
  const { code, json } = decisions('records-collide');
  assert.equal(code, 1);
  assert.deepEqual(json.findings.map((f) => `${f.rule} ${f.decision}`).sort(), ['decision-id-collision 42', 'decision-id-collision D-7']);
});

test('--decisions pointed at a single log file exits 2 and says to split it', () => {
  const r = run(fixture('decisions/srs'), '--decisions', fixture('decisions/records-clean/0001-lockout.md'));
  assert.equal(r.code, 2);
  assert.match(r.err, /one record per decision/);
});

test('a wrapped change-log item counts, a dated mention without "Accepted" does not', () => {
  const { json } = rules('change-log-shapes');
  assert.deepEqual(json.findings.map((f) => f.id), ['AUTH-USR-01']);
});

test('a broken link inside the SRS is a finding, not a crash or a clean pass', () => {
  const dir = mkdtempSync(join(tmpdir(), 'srs-lint-'));
  try {
    cpSync(fixture('clean'), dir, { recursive: true });
    const target = join(dir, 'gone-target');
    mkdirSync(target);
    symlinkSync(target, join(dir, 'gone'), 'junction');
    rmSync(target, { recursive: true });
    const r = run(dir, '--json');
    assert.equal(r.code, 1, r.err);
    assert.deepEqual(JSON.parse(r.out).findings.map((f) => f.rule), ['unreadable']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

for (const [name, expected] of Object.entries(cases)) {
  test(`${name} fixture reports exactly ${expected.join(', ')} and exits 1`, () => {
    const r = rules(name);
    assert.equal(r.code, 1);
    assert.equal(r.json.ok, false);
    assert.deepEqual(r.rules, expected.slice().sort());
  });
}

test('supersede findings name the missing target', () => {
  const { json } = rules('dangling-supersede');
  assert.ok(json.findings.some((f) => f.id === 'AUTH-USR-02' && f.message.includes('AUTH-USR-09')));
});

test('an escaped pipe stays inside the requirement cell', () => {
  const { json } = rules('clean');
  assert.equal(json.findings.length, 0, 'AUTH-USR-04 contains \\| and still parses as five columns');
});

test('the area index must name the file itself, not a longer name that contains it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'srs-lint-'));
  try {
    cpSync(fixture('clean'), dir, { recursive: true });
    const readme = join(dir, 'README.md');
    writeFileSync(readme, readFileSync(readme, 'utf8').replace('[auth.md](auth.md)', '[oauth.md](oauth.md)'));
    const json = JSON.parse(run(dir, '--json').out);
    assert.deepEqual(json.findings.map((f) => f.message).sort(), [
      'Areas section links oauth.md, which does not exist',
      'area file auth.md is not listed in the Areas section',
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const decisions = (records) => {
  const r = run(fixture('decisions/srs'), '--decisions', fixture(`decisions/${records}`), '--json');
  return { code: r.code, json: JSON.parse(r.out) };
};

test('decision records cited by file name or ID line, opted out, inactive, index or template: clean', () => {
  const { code, json } = decisions('records-clean');
  assert.equal(code, 0, JSON.stringify(json.findings));
  assert.deepEqual(json.findings, []);
  assert.equal(json.decisions, 3, 'only 0001, 0002 and 0006 are active decisions that need a citation');
});

test('text output says how many decision records were checked', () => {
  const r = run(fixture('decisions/srs'), '--decisions', fixture('decisions/records-clean'));
  assert.equal(r.code, 0);
  assert.match(r.out, /; 3 decision record\(s\) checked$/m);
});

test('a decisions folder with no records is a finding, not a clean pass', () => {
  const { code, json } = decisions('records-empty');
  assert.equal(code, 1);
  assert.deepEqual(json.findings.map((f) => f.rule), ['decisions-empty']);
});

test('--decisions-since skips records whose file name sorts before it', () => {
  const r = run(fixture('decisions/srs'), '--decisions', fixture('decisions/records-uncited'), '--decisions-since', '0011', '--json');
  assert.equal(r.code, 1);
  assert.deepEqual(JSON.parse(r.out).findings.map((f) => f.decision).sort(), ['0001-lock', '0011-fenced-status']);
});

test('an unreadable decision record is a finding', () => {
  const dir = mkdtempSync(join(tmpdir(), 'srs-lint-dec-'));
  try {
    cpSync(fixture('decisions/records-clean'), dir, { recursive: true });
    const target = join(dir, 'gone-target');
    mkdirSync(target);
    symlinkSync(target, join(dir, 'gone'), 'junction');
    rmSync(target, { recursive: true });
    const r = run(fixture('decisions/srs'), '--decisions', dir, '--json');
    assert.equal(r.code, 1, r.err);
    assert.deepEqual(JSON.parse(r.out).findings.map((f) => f.rule), ['unreadable']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a decisions folder that contains or sits inside the SRS folder exits 2', () => {
  assert.equal(run(fixture('decisions/srs'), '--decisions', fixture('decisions')).code, 2);
  assert.equal(run(fixture('decisions/srs'), '--decisions', fixture('decisions/srs/interfaces')).code, 2);
});

test('an uncited decision, a status only inside a fence, and a prefix-only match are each decision-uncited', () => {
  const { code, json } = decisions('records-uncited');
  assert.equal(code, 1);
  assert.deepEqual(json.findings.map((f) => `${f.rule} ${f.decision}`).sort(), [
    'decision-uncited 0001-lock',
    'decision-uncited 0010-hex-switch',
    'decision-uncited 0011-fenced-status',
  ]);
});

test('without --decisions, decision records are not checked', () => {
  const r = run(fixture('decisions/srs'), '--json');
  assert.equal(r.code, 0);
  assert.equal(JSON.parse(r.out).decisions, undefined);
});

test('usage errors exit 2', () => {
  assert.equal(run(fixture('clean'), '--decisions').code, 2);
  assert.equal(run(fixture('clean'), '--decisions-since', '0001').code, 2);
  assert.equal(run(fixture('decisions/srs'), '--decisions', fixture('decisions/records-clean'), '--decisions-since').code, 2);
  assert.equal(run(fixture('clean'), '--decisions', join(here, 'fixtures', 'does-not-exist')).code, 2);
  assert.equal(run().code, 2);
  assert.equal(run(fixture('clean'), '--bogus').code, 2);
  assert.equal(run(join(here, 'fixtures', 'does-not-exist')).code, 2);
  assert.equal(run(fixture('clean'), fixture('clean')).code, 2);
  assert.equal(run(fixture('clean'), '--max-rows').code, 2);
  assert.equal(run(fixture('clean'), '--max-rows', '0').code, 2);
  assert.equal(run(fixture('clean'), '--max-lines', '1.5').code, 2);
  assert.equal(run(fixture('clean'), '--compare').code, 2);
  assert.equal(run(fixture('clean'), '--compare', join(here, 'fixtures', 'does-not-exist')).code, 2);
  assert.equal(run(fixture('clean'), '--list').code, 2);
  assert.equal(run(fixture('clean'), '--list', 'parked').code, 2);
  assert.equal(run(fixture('clean'), '--list', 'deferred', '--compare', fixture('clean')).code, 2);
  assert.equal(run(fixture('split-area/moderation'), '--compare', fixture('split-area')).code, 2, 'old copy holds the SRS');
  assert.equal(run(fixture('split-area'), '--compare', fixture('split-area/moderation')).code, 2, 'SRS holds the old copy');
});

test('a change log kept in CHANGELOG.md counts, and the README needs only a pointer', () => {
  const r = rules('changelog-file');
  assert.equal(r.code, 0, JSON.stringify(r.json.findings));
  const dir = mkdtempSync(join(tmpdir(), 'srs-lint-'));
  try {
    cpSync(fixture('changelog-file'), dir, { recursive: true });
    const log = join(dir, 'CHANGELOG.md');
    writeFileSync(log, readFileSync(log, 'utf8').replace('Accepted AUTH-USR-01, ', 'Accepted '));
    assert.deepEqual(JSON.parse(run(dir, '--json').out).findings.map((f) => `${f.rule} ${f.id}`), ['change-log AUTH-USR-01']);
    const readme = join(dir, 'README.md');
    const text = readFileSync(readme, 'utf8');
    writeFileSync(readme, text.slice(0, text.indexOf('## Change log')));
    rmSync(log);
    const msgs = JSON.parse(run(dir, '--json').out).findings.filter((f) => f.rule === 'readme-section').map((f) => f.message);
    assert.deepEqual(msgs, ['README has no "## Change log" section and there is no CHANGELOG.md']);
    writeFileSync(log, readFileSync(fixture('changelog-file/CHANGELOG.md'), 'utf8'));
    assert.equal(run(dir).code, 0, 'CHANGELOG.md alone stands in for the README section');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('--compare: a split that only moved rows differs in nothing', () => {
  const r = run(fixture('split-area'), '--compare', fixture('split-area-before'), '--json');
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(JSON.parse(r.out).compared, { rows: 12, differ: 0 });
  assert.match(run(fixture('split-area'), '--compare', fixture('split-area-before')).out, /12 row\(s\) compared with .*, 0 differ$/m);
});

test('--compare reports rows removed, added and changed, wherever they live', () => {
  const dir = mkdtempSync(join(tmpdir(), 'srs-lint-'));
  try {
    cpSync(fixture('split-area'), dir, { recursive: true });
    const dmca = join(dir, 'moderation', 'dmca.md');
    writeFileSync(
      dmca,
      readFileSync(dmca, 'utf8')
        .replace('within 24 hours', 'within 48 hours')
        .replace('| P1 | Demonstration | Proposed |', '| P1 | Test | Proposed |')
        .replace(/^\| MOD-GEN-03 .*\r?\n/m, '')
        .replace(/^(\| MOD-DMCA-02 .*\r?\n)/m, '$1| MOD-DMCA-03 | The system shall restore content after a valid counter-notice. | P1 | Test | Proposed |\n'),
    );
    const r = run(dir, '--compare', fixture('split-area-before'), '--json');
    assert.equal(r.code, 1);
    const json = JSON.parse(r.out);
    assert.deepEqual(json.findings.map((f) => `${f.rule} ${f.id}`).sort(), [
      'compare-added MOD-DMCA-03',
      'compare-changed MOD-DMCA-01',
      'compare-changed MOD-DMCA-02',
      'compare-removed MOD-GEN-03',
    ]);
    assert.match(json.findings.find((f) => f.id === 'MOD-DMCA-02').message, /changed Verify /);
    assert.deepEqual(json.compared, { rows: 12, differ: 4 });
    const strikes = join(dir, 'moderation', 'strikes.md');
    writeFileSync(strikes, readFileSync(strikes, 'utf8').replace('| P2 | Test | Proposed |', '| P1 | Test | Deferred |'));
    const after = JSON.parse(run(dir, '--compare', fixture('split-area-before'), '--json').out);
    assert.match(after.findings.find((f) => f.id === 'MOD-STR-02').message, /changed Pri, Status /);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('--compare against a folder with no rows is a finding, not a clean pass', () => {
  const r = run(fixture('clean'), '--compare', fixture('no-readme').replace('no-readme', 'empty'), '--json');
  assert.equal(r.code, 1);
  assert.ok(JSON.parse(r.out).findings.some((f) => f.rule === 'compare-empty'));
});

test('--list prints the rows with one status and exits 0', () => {
  const r = run(fixture('clean'), '--list', 'Deferred', '--json');
  assert.equal(r.code, 0);
  const json = JSON.parse(r.out);
  assert.equal(json.status, 'deferred');
  assert.deepEqual(json.rows.map((x) => x.id), ['AUTH-SES-02']);
  const accepted = JSON.parse(run(fixture('clean'), '--list', 'accepted', '--json').out).rows.map((x) => x.id);
  assert.ok(accepted.length > 0 && !accepted.includes('AUTH-SES-02'), accepted.join(' '));
  assert.match(run(fixture('clean'), '--list', 'deferred').out, /srs-lint: \d+ deferred row\(s\)$/m);
});

test('--help exits 0', () => {
  assert.equal(run('--help').code, 0);
});
