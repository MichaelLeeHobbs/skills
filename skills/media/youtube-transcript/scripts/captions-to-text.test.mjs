import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, 'captions-to-text.mjs');
const fx = (...parts) => join(here, 'fixtures', ...parts);

function run(args) {
  const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

test('clean json3 folder: header from info.json, prose body, exit 0', () => {
  const r = run([fx('clean')]);
  assert.equal(r.code, 0, r.err);
  assert.equal(
    r.out,
    '# A Talk About Captions\n' +
      '_Example Channel · 1:02:05 · https://www.youtube.com/watch?v=abcdefghijk · captions: en_\n\n' +
      'Welcome to the talk. Today we cover captions.\n',
  );
});

test('--timestamps prints one [M:SS] line per cue', () => {
  const r = run([fx('clean'), '--timestamps']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /\n\n\[0:01\] Welcome to the talk\.\n\[1:05\] Today we cover captions\.\n$/);
});

test('--json returns metadata and cues', () => {
  const r = run([fx('clean'), '--json']);
  assert.equal(r.code, 0, r.err);
  const j = JSON.parse(r.out);
  assert.equal(j.id, 'abcdefghijk');
  assert.equal(j.duration, '1:02:05');
  assert.equal(j.source, 'en');
  assert.equal(j.file, 'abcdefghijk.en.json3');
  assert.deepEqual(j.cues, [
    { start: 1, text: 'Welcome to the talk.' },
    { start: 65, text: 'Today we cover captions.' },
  ]);
});

test('a single file path works without a folder scan', () => {
  const r = run([fx('clean', 'abcdefghijk.en.json3'), '--json']);
  assert.equal(r.code, 0, r.err);
  assert.equal(JSON.parse(r.out).title, 'A Talk About Captions');
});

test('auto-generated VTT: tags stripped, entities decoded, rolling duplicates, cue IDs and NOTE blocks dropped', () => {
  const r = run([fx('vtt-auto'), '--json']);
  assert.equal(r.code, 0, r.err);
  const j = JSON.parse(r.out);
  assert.equal(j.source, 'en (auto-generated)');
  assert.equal(j.channel, 'uploader-only');
  assert.equal(j.duration, '0:12');
  assert.deepEqual(j.cues, [
    { start: 1, text: 'so today we' },
    { start: 3, text: 'talk about Q&A <tags>' },
    { start: 3723, text: 'the end' },
  ]);
});

test('regional track beats the original-ASR track; a machine translation (en-de) never counts', () => {
  const r = run([fx('regional'), '--json']);
  assert.equal(r.code, 0, r.err);
  const j = JSON.parse(r.out);
  assert.equal(j.file, 'abcdefghijk.en-GB.vtt');
  assert.equal(j.source, 'en-GB');
  assert.equal(j.title, null);
  assert.equal(j.id, 'abcdefghijk');
});

test('--lang picks another language', () => {
  const r = run([fx('no-match'), '--lang', 'de', '--json']);
  assert.equal(r.code, 0, r.err);
  assert.equal(JSON.parse(r.out).cues[0].text, 'nur Deutsch');
});

test('--lang de does not match the en-de translation track', () => {
  const r = run([fx('regional'), '--lang', 'de']);
  assert.equal(r.code, 1);
  assert.match(r.err, /Languages present: en-GB, en-de, en-orig\./);
});

test('no caption file for the language: exit 1 and lists what is there', () => {
  const r = run([fx('no-match')]);
  assert.equal(r.code, 1);
  assert.equal(r.out, '');
  assert.match(r.err, /No "en" caption file.*Languages present: de\./);
});

function withTemp(files, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'captions-'));
  try {
    for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body);
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('a folder with no caption files at all: exit 1', () => {
  withTemp({ 'notes.txt': 'x' }, (dir) => {
    const r = run([dir]);
    assert.equal(r.code, 1);
    assert.match(r.err, /No \.json3 or \.vtt files found/);
  });
});

test('a track with no text: exit 1, and --json reports it on stdout', () => {
  const r = run([fx('empty-track'), '--json']);
  assert.equal(r.code, 1);
  assert.match(r.err, /hold no caption text\. Languages present: en\./);
  assert.deepEqual(JSON.parse(r.out), { error: r.err.replace('captions-to-text: ', '').trim(), code: 1, languages: ['en'] });
});

test('an empty top track falls through to the next-ranked one', () => {
  const r = run([fx('fallback'), '--json']);
  assert.equal(r.code, 0, r.err);
  const j = JSON.parse(r.out);
  assert.equal(j.file, 'abcdefghijk.en-orig.vtt');
  assert.equal(j.source, 'en-orig (auto-generated)');
});

test('json3 entries of the wrong shape are skipped, not fatal', () => {
  const r = run([fx('bad-entry'), '--json']);
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(JSON.parse(r.out).cues, [{ start: 0, text: 'kept' }]);
});

test('json3 without an events array: exit 2', () => {
  withTemp({ 'abcdefghijk.en.json3': '{"wireMagic":"pb3"}' }, (dir) => {
    const r = run([dir]);
    assert.equal(r.code, 2);
    assert.match(r.err, /no "events" array/);
  });
});

test('numeric and script regions count as regional variants (es-419, zh-Hant)', () => {
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nhola\n';
  withTemp({ 'abcdefghijk.es-419.vtt': vtt, 'abcdefghijk.zh-Hant.vtt': vtt }, (dir) => {
    assert.equal(run([dir, '--lang', 'es']).code, 0);
    assert.equal(run([dir, '--lang', 'zh']).code, 0);
  });
});

test('malformed json3: exit 2', () => {
  const r = run([fx('malformed')]);
  assert.equal(r.code, 2);
  assert.match(r.err, /not valid json3/);
});

test('a file that is not WebVTT: exit 2', () => {
  const r = run([fx('clean', 'abcdefghijk.info.json')]);
  assert.equal(r.code, 2);
  assert.match(r.err, /does not start with WEBVTT/);
});

test('usage errors exit 2', () => {
  assert.equal(run([]).code, 2);
  assert.equal(run([fx('clean'), '--bogus']).code, 2);
  assert.equal(run([fx('clean'), '--lang']).code, 2);
  assert.equal(run([fx('does-not-exist')]).code, 2);
});

test('--out writes the file and reports counts on stderr', () => {
  const dir = mkdtempSync(join(tmpdir(), 'captions-'));
  try {
    const out = join(dir, 'nested', 'talk.md');
    const r = run([fx('clean'), '--out', out]);
    assert.equal(r.code, 0, r.err);
    assert.equal(r.out, '');
    assert.match(r.err, /Wrote .*talk\.md \(8 words, 2 cues\)/);
    assert.match(readFileSync(out, 'utf8'), /^# A Talk About Captions\n/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
