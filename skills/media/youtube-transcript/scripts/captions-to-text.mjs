#!/usr/bin/env node
// Turns caption files downloaded by yt-dlp (json3 or WebVTT) into clean transcript text.
// Reads local files only: no network, no child processes.
//
// Usage: node captions-to-text.mjs <folder-or-file> [--lang CODE] [--timestamps] [--json] [--out FILE]
// Exit codes: 0 transcript written; 1 no caption text for that language; 2 usage error or unreadable file.

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const USAGE = 'Usage: node captions-to-text.mjs <folder-or-file> [--lang CODE] [--timestamps|-t] [--json] [--out|-o FILE]';
const CAPTION_EXT = /\.(json3|vtt)$/i;

function fail(code, msg, extra = {}) {
  process.stderr.write(`captions-to-text: ${msg}\n`);
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify({ error: msg, code, ...extra }, null, 2) + '\n');
  process.exit(code);
}

class BadFile extends Error {}

const opts = { lang: 'en', timestamps: false, json: false, out: null };
let target = null;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const val = () => {
    const v = argv[++i];
    if (v === undefined || v.startsWith('-')) fail(2, `Missing value for ${a}\n${USAGE}`);
    return v;
  };
  if (a === '--timestamps' || a === '-t') opts.timestamps = true;
  else if (a === '--json') opts.json = true;
  else if (a === '--lang') opts.lang = val();
  else if (a === '--out' || a === '-o') opts.out = val();
  else if (a === '--help' || a === '-h') { process.stdout.write(USAGE + '\n'); process.exit(0); }
  else if (!a.startsWith('-') && !target) target = a;
  else fail(2, `Unknown argument: ${a}\n${USAGE}`);
}
if (!target) fail(2, USAGE);
if (!existsSync(target)) fail(2, `No such file or folder: ${target}`);

const isDir = statSync(target).isDirectory();
const dir = isDir ? target : path.dirname(target);
const files = readdirSync(dir);
const captionFiles = isDir ? files.filter((f) => CAPTION_EXT.test(f)).sort() : [path.basename(target)];

// yt-dlp names caption files <id>.<lang>.<ext>.
const langOf = (f) => f.split('.').slice(-2, -1)[0] || '';

// Exact language first, then regional variants (en-GB), then the original-ASR track (en-orig).
// YouTube names machine translations <target>-<source> in lower case (en-de), so a regional
// variant must have an upper-case region to count.
function rank(f) {
  const code = langOf(f);
  const c = code.toLowerCase();
  const l = opts.lang.toLowerCase();
  if (c === l) return 3;
  if (c === `${l}-orig`) return 1;
  if (c.startsWith(`${l}-`) && /-([A-Z]{2}|\d{3}|[A-Z][a-z]{3})$/.test(code)) return 2;
  return 0;
}

const candidates = isDir
  ? captionFiles.filter(rank).sort((a, b) => rank(b) - rank(a) || a.localeCompare(b))
  : captionFiles;
const languages = captionFiles.map(langOf);
const present = languages.length ? `Languages present: ${languages.join(', ')}.` : 'No .json3 or .vtt files found.';
if (!candidates.length) fail(1, `No "${opts.lang}" caption file in ${dir}. ${present}`, { languages });

function parseJson3(text, name) {
  let j;
  try {
    j = JSON.parse(text);
  } catch (e) {
    throw new BadFile(`${name} is not valid json3: ${e.message}`);
  }
  if (!j || !Array.isArray(j.events)) throw new BadFile(`${name} has no "events" array, so it is not json3`);
  const cues = [];
  for (const ev of j.events) {
    if (!ev || !Array.isArray(ev.segs)) continue;
    const t = ev.segs.map((s) => (typeof s?.utf8 === 'string' ? s.utf8 : '')).join('').replace(/\s+/g, ' ').trim();
    if (t) cues.push({ start: Math.floor((Number(ev.tStartMs) || 0) / 1000), text: t });
  }
  return cues;
}

function decode(s) {
  return s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
}

const TIMING = /^((?:\d+:)?\d{1,2}:\d{2}[.,]\d{3})\s*-->/;

function parseVtt(text, name) {
  if (!/^WEBVTT/.test(text)) throw new BadFile(`${name} does not start with WEBVTT`);
  const cues = [];
  let start = 0;
  let last = null;
  let inBlock = false;
  const lines = text.replace(/\r/g, '').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t) { inBlock = false; continue; }
    if (/^(WEBVTT|Kind:|Language:)/.test(t)) continue;
    if (/^(NOTE|STYLE|REGION)\b/.test(t)) { inBlock = true; continue; }
    if (inBlock) continue;
    const tc = t.match(TIMING);
    if (tc) { start = tc[1].replace(',', '.').split(':').reduce((s, p) => s * 60 + Number(p), 0) | 0; continue; }
    // A line directly above a timing line is a cue identifier, not caption text.
    if (TIMING.test((lines[i + 1] || '').trim())) continue;
    const clean = decode(t.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    // Auto-generated VTT repeats each line as the next cue scrolls in.
    if (!clean || clean === last) continue;
    cues.push({ start, text: clean });
    last = clean;
  }
  return cues;
}

// Falls through to the next-ranked track when one is empty; a malformed file stops the run.
let pick = null;
let cues = [];
for (const name of candidates) {
  let raw;
  try {
    raw = readFileSync(path.join(dir, name), 'utf8');
    if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);
  } catch (e) {
    fail(2, `Cannot read ${name}: ${e.message}`);
  }
  try {
    cues = name.toLowerCase().endsWith('.json3') ? parseJson3(raw, name) : parseVtt(raw, name);
  } catch (e) {
    if (e instanceof BadFile) fail(2, e.message);
    throw e;
  }
  if (cues.length) { pick = name; break; }
}
if (!pick) fail(1, `${candidates.join(', ')} hold no caption text. ${present}`, { languages });

let info = null;
const infoFile = files.find((f) => f === `${pick.split('.')[0]}.info.json`);
if (infoFile) {
  try {
    info = JSON.parse(readFileSync(path.join(dir, infoFile), 'utf8'));
  } catch {
    process.stderr.write(`captions-to-text: ignoring unreadable ${infoFile}\n`);
  }
}

function fmtTime(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
}

const lang = langOf(pick);
const auto = /-orig$/.test(lang) || Boolean(info && !info.subtitles?.[lang] && info.automatic_captions?.[lang]);
const meta = {
  id: info?.id ?? pick.split('.')[0],
  title: info?.title ?? null,
  channel: info?.channel ?? info?.uploader ?? null,
  seconds: Number.isFinite(info?.duration) ? Math.round(info.duration) : null,
  url: info?.webpage_url ?? null,
  source: `${lang}${auto ? ' (auto-generated)' : ''}`,
  file: pick,
};

let output;
if (opts.json) {
  output = JSON.stringify({ ...meta, duration: meta.seconds != null ? fmtTime(meta.seconds) : null, cues }, null, 2) + '\n';
} else {
  const line = [meta.channel, meta.seconds != null ? fmtTime(meta.seconds) : null, meta.url, `captions: ${meta.source}`].filter(Boolean);
  const body = opts.timestamps
    ? cues.map((c) => `[${fmtTime(c.start)}] ${c.text}`).join('\n')
    : cues.map((c) => c.text).join(' ').replace(/\s+/g, ' ').trim();
  output = `# ${meta.title ?? meta.id}\n_${line.join(' · ')}_\n\n${body}\n`;
}

if (opts.out) {
  mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
  writeFileSync(opts.out, output);
  const words = cues.reduce((n, c) => n + c.text.split(' ').length, 0);
  process.stderr.write(`Wrote ${path.resolve(opts.out)} (${words} words, ${cues.length} cues)\n`);
} else {
  process.stdout.write(output);
}
