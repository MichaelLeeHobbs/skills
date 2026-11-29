#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, isAbsolute, join, posix, relative, resolve, sep } from 'node:path';

const DEFAULT_MAX_ROWS = 60;
const DEFAULT_MAX_LINES = 300;

const USAGE = `Usage: node srs-lint.mjs <srs-dir> [--decisions <dir> [--decisions-since <name>]]
                     [--max-rows <n>] [--max-lines <n>] [--compare <old-srs-dir>] [--json]
       node srs-lint.mjs <srs-dir> --list <status> [--json]

Checks the format of a Software Requirements Specification folder (usually docs/srs).
--decisions also flags decision records in <dir> that no SRS file cites, and records that share an ID.
--decisions-since skips records whose file name sorts before <name> (records older than the SRS).
--max-rows and --max-lines set the size past which a file must be split (default ${DEFAULT_MAX_ROWS} rows, ${DEFAULT_MAX_LINES} lines).
--compare also reports every row added, removed or changed since <old-srs-dir> (a copy of the SRS before
  a move), ignoring which file a row lives in. An empty result proves a move changed nothing.
--list prints the rows with that status (for example deferred) instead of checking; it exits 0.
Exit 0 clean, 1 findings, 2 usage error or the script could not run.`;

// ---- SRS parsing. srs-verify/scripts/srs-coverage.mjs carries its own copy of this block because each
// ---- skill installs on its own. Change both together; each copy is pinned by its own skill's tests.

const ID_RE = /^[A-Z][A-Z0-9]*-[A-Z][A-Z0-9]*-\d{2,}$/;
const PRI = ['P1', 'P2', 'P3'];
const VERIFY = ['Test', 'Demonstration', 'Inspection', 'Analysis'];
const STATUS = ['Proposed', 'Accepted', 'Deferred', 'Rejected', 'Superseded'];
const VERDICTS = ['Met', 'Partial', 'Not met', 'Regressed', 'Cannot verify'];
const REQ_COLUMNS = ['id', 'requirement', 'pri', 'verify', 'status'];
const SUMMARY_START = '<!-- srs-summary:start -->';
const SUMMARY_END = '<!-- srs-summary:end -->';

function splitRow(line) {
  const t = line.trim();
  if (!t.startsWith('|')) return null;
  const cells = [];
  let cur = '';
  for (let i = 1; i < t.length; i++) {
    const c = t[i];
    if (c === '\\' && t[i + 1] === '|') {
      cur += '|';
      i++;
    } else if (c === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  if (cur.trim() !== '') cells.push(cur.trim());
  return cells;
}

const isSeparator = (cells) => cells.length > 0 && cells.every((c) => /^:?-+:?$/.test(c));

// CommonMark: a fence closes only on the same character, at least as long as the opener.
function fenceTracker() {
  let open = null;
  return (line) => {
    const m = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (m && (!open || (m[1][0] === open[0] && m[1].length >= open.length && /^\s{0,3}[`~]+\s*$/.test(line)))) {
      open = open ? null : m[1];
      return true;
    }
    return open !== null;
  };
}

function parseTables(text) {
  const lines = text.split(/\r?\n/);
  const tables = [];
  const fenced = fenceTracker();
  for (let i = 0; i < lines.length; i++) {
    if (fenced(lines[i])) continue;
    const header = splitRow(lines[i]);
    const sepCells = i + 1 < lines.length ? splitRow(lines[i + 1]) : null;
    if (!header || !sepCells || !isSeparator(sepCells)) continue;
    const table = { line: i + 1, header: header.map((h) => h.toLowerCase()), rows: [] };
    let j = i + 2;
    for (; j < lines.length; j++) {
      const cells = splitRow(lines[j]);
      if (!cells) break;
      table.rows.push({ line: j + 1, cells });
    }
    tables.push(table);
    i = j - 1;
  }
  return tables;
}

function statOrNull(path) {
  try {
    return statSync(path);
  } catch {
    return null;
  }
}

function listMarkdown(dir, skipped) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const st = statOrNull(full);
    if (!st) skipped.push(full);
    else if (st.isDirectory()) out.push(...listMarkdown(full, skipped));
    else if (name.toLowerCase().endsWith('.md')) out.push(full);
  }
  return out;
}

function parseStatus(cell) {
  const m = /^Superseded(?:\s+by\s+(\S+?))?\.?$/.exec(cell);
  if (m) return { status: 'Superseded', supersededBy: m[1] ?? null };
  return { status: STATUS.includes(cell) ? cell : null, supersededBy: null };
}

function sections(text) {
  const lines = text.split(/\r?\n/);
  const out = [];
  const fenced = fenceTracker();
  lines.forEach((l, i) => {
    const m = !fenced(l) && /^##\s+(.+?)\s*#*\s*$/.exec(l);
    if (m) out.push({ name: m[1].trim().toLowerCase(), line: i + 1, body: [] });
    else if (out.length) out[out.length - 1].body.push({ line: i + 1, text: l });
  });
  return out;
}

function loadSrs(srsDir) {
  const skipped = [];
  const files = listMarkdown(srsDir, skipped);
  const rel = (f) => relative(srsDir, f).split(sep).join('/');
  const srs = { readme: null, changelog: null, trace: null, areaFiles: [], requirements: [], tables: [], unreadable: skipped.map(rel) };
  for (const f of files) {
    const r = rel(f);
    const text = readFileSync(f, 'utf8');
    if (r.toLowerCase() === 'readme.md') {
      srs.readme = { file: r, text };
      continue;
    }
    if (r.toLowerCase() === 'changelog.md') {
      srs.changelog = { file: r, text };
      continue;
    }
    if (r.toLowerCase() === 'trace.md') {
      srs.trace = { file: r, text, tables: parseTables(text) };
      continue;
    }
    srs.areaFiles.push(r);
    for (const t of parseTables(text)) {
      if (!t.header.includes('id') || !t.header.includes('requirement')) continue;
      const col = Object.fromEntries(REQ_COLUMNS.map((c) => [c, t.header.indexOf(c)]));
      srs.tables.push({ file: r, line: t.line, col });
      for (const row of t.rows) {
        const cell = (c) => (col[c] >= 0 ? (row.cells[col[c]] ?? '') : null);
        const st = cell('status') === null ? { status: null, supersededBy: null } : parseStatus(cell('status'));
        srs.requirements.push({
          file: r,
          line: row.line,
          id: cell('id'),
          text: cell('requirement'),
          pri: cell('pri'),
          verify: cell('verify'),
          statusCell: cell('status'),
          status: st.status,
          supersededBy: st.supersededBy,
        });
      }
    }
  }
  return srs;
}

// ---- end of the SRS parsing block.

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const namesPath = (body, path) => new RegExp(`(^|[^\\w./-])(\\./)?${escapeRe(path)}($|[^\\w.-])`, 'm').test(body);
const isReadme = (f) => posix.basename(f).toLowerCase() === 'readme.md';
const normalText = (t) => t.toLowerCase().replace(/\s+/g, ' ').replace(/[.\s]+$/, '');

const ID_IN_TEXT = /(?<![A-Za-z0-9-])[A-Z][A-Z0-9]*-[A-Z][A-Z0-9]*-\d{2,}(?![\w-])/g;
// Backticks let a requirement name an outside identifier shaped like an ID (`ISO-IEC-27001`).
const citedIds = (text) => [...new Set(text.replace(/`[^`]*`/g, ' ').match(ID_IN_TEXT) ?? [])];

// Near-duplicate tuning, chosen against restated rules and template-shaped rows; see reference/one-rule-one-home.md.
const NEAR_DUP_JACCARD = 0.6;
const NEAR_DUP_MIN_WORDS = 5;
const BOILERPLATE_SHARE = 0.25;
const BOILERPLATE_MIN_ROWS = 20;
const STOP_WORDS = new Set(
  'a an the and or nor but if then than of to in on at by for with from into onto as is are was were be been being it its this that these those each every any all no not shall should may must will can system'.split(' '),
);
const contentWords = (text) =>
  normalText(text.replace(ID_IN_TEXT, ' '))
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !STOP_WORDS.has(w) && (w.length > 1 || /\d/.test(w)))
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
const pairKey = (a, b) => (a < b ? `${a} ${b}` : `${b} ${a}`);
const areaOf = (file) => file.split('/')[0];

const WAIVER_ID = '`?[A-Z][A-Z0-9]*-[A-Z][A-Z0-9]*-\\d{2,}`?';
const WAIVER_IDS = `${WAIVER_ID}(?:\\s*,\\s*(?:and\\s+)?${WAIVER_ID}|\\s+and\\s+${WAIVER_ID})*`;
// Format: "A: distinct from B, C: <why>". Anchored so prose such as "not distinct from" waives nothing.
const WAIVER_RE = new RegExp(`^\\s*(?:[-*+]\\s+)?(${WAIVER_IDS})\\s*:\\s*distinct from\\s+(${WAIVER_IDS})\\s*:\\s*\\S`, 'i');

function nearDuplicateWaivers(srsDir, areaFiles) {
  const waived = new Set();
  for (const f of areaFiles) {
    const fenced = fenceTracker();
    for (const line of readFileSync(join(srsDir, f), 'utf8').split(/\r?\n/)) {
      const m = !fenced(line) && WAIVER_RE.exec(line);
      if (!m) continue;
      for (const a of m[1].match(ID_IN_TEXT) ?? []) for (const b of m[2].match(ID_IN_TEXT) ?? []) waived.add(pairKey(a, b));
    }
  }
  return waived;
}

// One string per list item, its indented continuation lines folded in.
function logItems(lines) {
  const items = [];
  const fenced = fenceTracker();
  for (const l of lines) {
    if (fenced(l)) continue;
    if (/^\s*[-*+]\s|^#{1,6}\s/.test(l) || !items.length) items.push(l);
    else if (l.trim()) items[items.length - 1] += ` ${l.trim()}`;
  }
  return items;
}

function lint(srsDir, limits) {
  const srs = loadSrs(srsDir);
  const findings = [];
  const add = (rule, file, line, message, id) => findings.push({ rule, file, line, message, ...(id ? { id } : {}) });

  for (const u of srs.unreadable) add('unreadable', u, 0, 'cannot be read (a broken link or a permissions problem), so it was not checked');

  const rowsIn = new Map();
  for (const r of srs.requirements) rowsIn.set(r.file, (rowsIn.get(r.file) ?? 0) + 1);
  for (const f of srs.areaFiles) {
    const rows = rowsIn.get(f) ?? 0;
    const lines = readFileSync(join(srsDir, f), 'utf8').replace(/\r?\n$/, '').split(/\r?\n/).length;
    const over = [
      rows > limits.maxRows ? `${rows} requirement rows (limit ${limits.maxRows})` : null,
      lines > limits.maxLines ? `${lines} lines (limit ${limits.maxLines})` : null,
    ].filter(Boolean);
    if (over.length) {
      const fix = f.startsWith('interfaces/')
        ? 'split the contract into smaller interface specs, each with its own version'
        : 'split it into one file per sub-area under a folder, moving whole sub-areas so every ID keeps its prefix';
      add('area-size', f, 0, `${over.join(' and ')}: ${fix}`);
    }
  }

  // A split area's rules live only in its sub-area files, so a reader never asks whether parent rows overlap them.
  for (const f of srs.areaFiles) {
    if (isReadme(f)) {
      const first = srs.requirements.find((r) => r.file === f);
      if (first) add('area-parent', f, first.line, `a folder index holds no requirement rows: move them into a sub-area file in ${posix.dirname(f)}/ (a general.md if none fits); IDs do not change`);
      continue;
    }
    const folder = f.replace(/\.md$/i, '');
    if (statOrNull(join(srsDir, folder))?.isDirectory()) {
      add('area-parent', f, 0, `${f} sits next to the folder ${folder}/: move its rows into the folder's sub-area files and its purpose into ${folder}/README.md, then remove ${f}`);
    }
  }

  if (srs.requirements.length === 0) {
    add('no-requirements', '.', 0, 'no requirement tables found (a table whose header starts | ID | Requirement |)');
  }

  for (const t of srs.tables) {
    const missing = REQ_COLUMNS.filter((c) => t.col[c] < 0);
    if (missing.length) add('missing-column', t.file, t.line, `requirement table lacks column(s): ${missing.join(', ')}`);
  }

  const byId = new Map();
  for (const r of srs.requirements) {
    if (!r.id || !ID_RE.test(r.id)) {
      add('bad-id', r.file, r.line, `ID "${r.id ?? ''}" is not AREA-SUB-NN (capitals, two or more digits)`);
      continue;
    }
    if (byId.has(r.id)) {
      const first = byId.get(r.id);
      add('duplicate-id', r.file, r.line, `${r.id} is already defined at ${first.file}:${first.line}; IDs are never reused. If two branches took the same number, the one merged second gives its Proposed row the next free number and updates every citation of it (source notes, decision records, tests); an Accepted row never changes ID. With parallel writers, give each sub-area to one writer at a time`, r.id);
      continue;
    }
    byId.set(r.id, r);
  }

  for (const r of srs.requirements) {
    if (r.text !== null && r.text === '') add('empty-requirement', r.file, r.line, 'requirement text is empty', r.id);
    if (r.pri !== null && !PRI.includes(r.pri)) add('bad-pri', r.file, r.line, `Pri "${r.pri}" is not one of ${PRI.join(', ')}`, r.id);
    if (r.verify !== null && !VERIFY.includes(r.verify)) {
      add('bad-verify', r.file, r.line, `Verify "${r.verify}" is not one of ${VERIFY.join(', ')}`, r.id);
    }
    if (r.statusCell !== null && r.status === null) {
      add('bad-status', r.file, r.line, `Status "${r.statusCell}" is not one of ${STATUS.join(', ')} (Superseded reads "Superseded by ID")`, r.id);
    }
    if (r.status === 'Superseded') {
      if (!r.supersededBy) add('supersede-target', r.file, r.line, 'Superseded row does not name its replacement ("Superseded by ID")', r.id);
      else if (r.supersededBy === r.id) add('supersede-target', r.file, r.line, `${r.id} is superseded by itself`, r.id);
      else if (!byId.has(r.supersededBy)) add('supersede-target', r.file, r.line, `superseded by ${r.supersededBy}, which does not exist`, r.id);
      else if (!['Accepted', 'Superseded'].includes(byId.get(r.supersededBy).status)) {
        const target = byId.get(r.supersededBy);
        add('supersede-target', r.file, r.line, `superseded by ${r.supersededBy}, which is ${target.status}; a row is superseded only once its replacement is Accepted`, r.id);
      }
    }
    if (r.text && r.status !== null && !['Superseded', 'Rejected'].includes(r.status)) {
      for (const c of citedIds(r.text)) {
        const target = byId.get(c);
        if (c === r.id || (target && target.status === null)) continue;
        if (!target) add('cite-target', r.file, r.line, `cites ${c}, which does not exist`, r.id);
        else if (target.status === 'Rejected') add('cite-target', r.file, r.line, `cites ${c}, which is Rejected; cite the row that holds the rule now`, r.id);
        // Accepted and Deferred text is frozen, so their citations follow the Superseded-by chain (whose
        // breaks supersede-target reports); only a Proposed row can still be revised to cite the current ID.
        else if (target.status === 'Superseded') {
          if (r.status === 'Proposed') add('cite-target', r.file, r.line, `cites ${c}, which is superseded${target.supersededBy ? `; cite ${target.supersededBy} instead` : ''}`, r.id);
        } else if (r.status === 'Accepted' && target.status !== 'Accepted') {
          add('cite-target', r.file, r.line, `is Accepted but cites ${c}, which is ${target.status}; a row is accepted only with or after the rule it cites`, r.id);
        }
      }
    }
    const interfaceRow = r.file.startsWith('interfaces/');
    if (!interfaceRow && r.text && !/\b(shall|should|may)\b/i.test(r.text) && ['Proposed', 'Accepted'].includes(r.status)) {
      add('wording', r.file, r.line, 'requirement uses none of shall / should / may', r.id);
    }
  }

  // Interface rows legitimately repeat shapes (two fields "shall be a string"), so only area rows count.
  const byText = new Map();
  const compared = [];
  for (const r of srs.requirements) {
    if (!r.text || r.file.startsWith('interfaces/') || ['Superseded', 'Rejected'].includes(r.status)) continue;
    const key = normalText(r.text);
    const first = byText.get(key);
    if (!first) {
      byText.set(key, r);
      compared.push({ r, key, words: contentWords(r.text) });
    } else {
      add('duplicate-text', r.file, r.line, `same requirement text as ${first.id} at ${first.file}:${first.line}; if it is a copy left by a move, ask the developer to reject it as a duplicate (never delete a row), and if both are meant, reword each to name its context`, r.id);
    }
  }

  // Only across areas (a top-level file or folder): an area's rows are written together and often share a
  // template, and restated rules drift between areas, where no reviewer reads both copies.
  const rowsWithWord = new Map();
  for (const c of compared) for (const w of new Set(c.words)) rowsWithWord.set(w, (rowsWithWord.get(w) ?? 0) + 1);
  const boilerplate = (w) => compared.length >= BOILERPLATE_MIN_ROWS && rowsWithWord.get(w) > compared.length * BOILERPLATE_SHARE;
  const waived = nearDuplicateWaivers(srsDir, srs.areaFiles);
  const sets = compared.map((c) => ({ r: c.r, words: new Set(c.words.filter((w) => !boilerplate(w))) })).filter((c) => c.words.size >= NEAR_DUP_MIN_WORDS);
  for (let j = 1; j < sets.length; j++) {
    const b = sets[j];
    const matches = [];
    for (let i = 0; i < j; i++) {
      const a = sets[i];
      if (areaOf(a.r.file) === areaOf(b.r.file) || waived.has(pairKey(a.r.id, b.r.id))) continue;
      if (Math.min(a.words.size, b.words.size) / Math.max(a.words.size, b.words.size) < NEAR_DUP_JACCARD) continue;
      let shared = 0;
      for (const w of a.words) if (b.words.has(w)) shared++;
      const jaccard = shared / (a.words.size + b.words.size - shared);
      if (jaccard >= NEAR_DUP_JACCARD) matches.push({ a: a.r, jaccard });
    }
    if (!matches.length) continue;
    matches.sort((x, y) => y.jaccard - x.jaccard);
    const { a, jaccard } = matches[0];
    const others = matches.slice(1).map((m) => m.a.id);
    const also = others.length ? ` (also like ${others.join(', ')})` : '';
    const all = matches.map((m) => m.a.id).join(', ');
    add('near-duplicate', b.r.file, b.r.line, `shares ${Math.round(jaccard * 100)}% of its words with ${a.id} at ${a.file}:${a.line}${also}; if they state one rule, pick its home and make the other rows cite the home's ID instead of restating it; if they are different rules, add the line "${b.r.id}: distinct from ${all}: <why>" under a table in either area`, b.r.id);
  }

  if (!srs.readme) {
    add('readme', 'README.md', 0, 'README.md is missing; it carries the purpose, scope, conventions, area index and change log');
  } else {
    const file = srs.readme.file;
    const secs = sections(srs.readme.text);
    const find = (name) => secs.find((s) => s.name === name);
    for (const name of ['purpose', 'scope', 'out of scope', 'user classes', 'conventions', 'areas', 'completeness summary', 'change log']) {
      if (name === 'change log' && srs.changelog) continue;
      if (!find(name)) {
        const hint = name === 'change log' ? ' and there is no CHANGELOG.md' : '';
        add('readme-section', file, 0, `README has no "## ${name[0].toUpperCase()}${name.slice(1)}" section${hint}`);
      }
    }
    const starts = srs.readme.text.split(SUMMARY_START).length - 1;
    const ends = srs.readme.text.split(SUMMARY_END).length - 1;
    if (starts !== 1 || ends !== 1 || srs.readme.text.indexOf(SUMMARY_START) > srs.readme.text.indexOf(SUMMARY_END)) {
      add('summary-markers', file, 0, `README needs exactly one ${SUMMARY_START} followed by one ${SUMMARY_END}`);
    }

    const areas = find('areas');
    if (areas) {
      const body = areas.body.map((b) => b.text).join('\n');
      const folderReadme = (dir) => (dir === '.' ? null : srs.areaFiles.find((f) => isReadme(f) && posix.dirname(f) === dir) ?? null);
      // A split area is a folder whose README.md indexes its files; the README above it names the folder.
      for (const a of srs.areaFiles) {
        const owner = folderReadme(isReadme(a) ? posix.dirname(posix.dirname(a)) : posix.dirname(a));
        if (!owner) {
          const folder = isReadme(a) ? `${posix.dirname(a)}/` : null;
          if (!namesPath(body, a) && !(folder && namesPath(body, folder))) add('area-index', file, areas.line, `area file ${a} is not listed in the Areas section`);
          continue;
        }
        const base = posix.dirname(owner);
        const local = posix.relative(base, a);
        const localFolder = isReadme(a) ? `${posix.dirname(local)}/` : null;
        const ownerText = readFileSync(join(srsDir, owner), 'utf8');
        const namedAbove = namesPath(body, a);
        if (!namedAbove && !namesPath(ownerText, local) && !(localFolder && namesPath(ownerText, localFolder))) {
          add('area-index', owner, 0, `${local} is not listed in this folder's index`);
        }
      }
      for (const b of areas.body) {
        for (const m of b.text.matchAll(/\]\(([^)#\s]+\.md)\)/g)) {
          const target = m[1].replace(/^\.\//, '');
          if (!existsSync(join(srsDir, target))) add('area-index', file, b.line, `Areas section links ${target}, which does not exist`);
        }
      }
      for (const owner of srs.areaFiles.filter(isReadme)) {
        readFileSync(join(srsDir, owner), 'utf8').split(/\r?\n/).forEach((l, i) => {
          for (const m of l.matchAll(/\]\(([^)#\s]+\.md)\)/g)) {
            if (!existsSync(join(srsDir, posix.dirname(owner), m[1]))) add('area-index', owner, i + 1, `links ${m[1]}, which does not exist`);
          }
        });
      }
    }

    const log = find('change log');
    const readmeItems = log ? logItems(log.body.map((b) => b.text)) : [];
    if (srs.changelog && readmeItems.some((t) => /^\s*[-*+]\s/.test(t))) {
      add('change-log-home', file, log.line, 'the README\'s Change log holds entries but CHANGELOG.md exists: move them into CHANGELOG.md and leave the section a one-line pointer written as plain text, not a list item, so every decision has one home');
    }
    if (log || srs.changelog) {
      const items = [...readmeItems, ...(srs.changelog ? logItems(srs.changelog.text.split(/\r?\n/)) : [])];
      for (const r of byId.values()) {
        if (r.status !== 'Accepted') continue;
        const acceptedRe = new RegExp(`\\baccept[a-z]*\\b[^.;"]*?(^|[^A-Z0-9-])${r.id}([^0-9]|$)`, 'i');
        const ok = items.some((t) => acceptedRe.test(t) && /\b\d{4}-\d{2}-\d{2}\b/.test(t));
        if (!ok) add('change-log', r.file, r.line, `${r.id} is Accepted but no dated change-log line says "Accepted ... ${r.id}"`, r.id);
      }
    }
  }

  if (srs.trace) {
    const file = srs.trace.file;
    const seen = new Map();
    const traceTables = srs.trace.tables.filter((t) => t.header.includes('id'));
    if (traceTables.length === 0 && /[A-Z][A-Z0-9]*-[A-Z][A-Z0-9]*-\d{2,}/.test(srs.trace.text)) {
      add('trace-unparsed', file, 0, 'trace.md names requirement IDs but holds no | ID | Verdict | Evidence | table');
    }
    for (const t of traceTables) {
      const col = Object.fromEntries(['id', 'verdict', 'evidence', 'notes'].map((c) => [c, t.header.indexOf(c)]));
      const missing = ['verdict', 'evidence'].filter((c) => col[c] < 0);
      if (missing.length) add('missing-column', file, t.line, `trace table lacks column(s): ${missing.join(', ')}`);
      if (col.verdict < 0) continue;
      for (const row of t.rows) {
        const cell = (c) => (col[c] >= 0 ? (row.cells[col[c]] ?? '').trim() : '');
        const id = cell('id');
        const verdict = cell('verdict');
        const filled = (v) => v !== '' && !/^[-–—]+$/.test(v);
        const req = byId.get(id);
        if (!req) {
          add('trace-unknown-id', file, row.line, `trace cites ${id || '(empty)'}, which is not a requirement in this SRS`, id || undefined);
        } else if (req.status !== 'Accepted') {
          add('trace-stale', file, row.line, `${id} is ${req.status}; only Accepted requirements carry a verdict`, id);
        }
        if (seen.has(id)) add('trace-duplicate', file, row.line, `${id} already has a verdict at line ${seen.get(id)}`, id);
        else seen.set(id, row.line);
        if (!VERDICTS.includes(verdict)) {
          add('bad-verdict', file, row.line, `verdict "${verdict}" is not one of ${VERDICTS.join(', ')}`, id);
        } else if (['Met', 'Partial', 'Regressed'].includes(verdict) && !filled(cell('evidence'))) {
          add('trace-evidence', file, row.line, `${id} is ${verdict} but names no evidence`, id);
        } else if (verdict === 'Cannot verify' && !filled(cell('notes')) && !filled(cell('evidence'))) {
          add('trace-evidence', file, row.line, `${id} is Cannot verify but does not say why`, id);
        }
      }
    }
  }

  return { srs, findings };
}

const INACTIVE_DECISION = ['proposed', 'draft', 'rejected', 'superseded', 'deprecated', 'withdrawn'];

// Accepts YAML front matter, list items, blockquotes and headings: `status: "proposed"`, `- Status: X`,
// `> SRS: none`, `## Status: Rejected`, and a `## Status` heading with the value on the next line.
const FIELD_LEAD = '^\\s*(?:>\\s*)*(?:[-*+]\\s+)?(?:#{1,6}\\s+)?';
const stripMarks = (s) => s.replace(/[*`"']/g, '').replace(/^\s*(?:>\s*)*(?:[-*+]\s+)?/, '').trim();

function readDecision(text) {
  const lines = text.split(/\r?\n/);
  const fenced = fenceTracker();
  const open = lines.map((l) => (fenced(l) ? null : l));
  const field = (name) => {
    const re = new RegExp(`${FIELD_LEAD}\\**\\s*${name}\\s*\\**\\s*:\\s*(.*)$`, 'i');
    for (const l of open) {
      const m = l !== null && re.exec(l);
      if (m) return stripMarks(m[1]);
    }
    return null;
  };
  const firstWord = (s) => stripMarks(s ?? '').split(/[\s,.;:(]/)[0].toLowerCase();
  let status = field('status');
  if (status === null) {
    const h = open.findIndex((l) => l !== null && /^#{2,6}\s+status\s*#*\s*$/i.test(l));
    if (h >= 0) status = open.slice(h + 1).find((l) => l !== null && l.trim() !== '') ?? null;
  }
  const id = /^[^\s,;]+/.exec(field('id') ?? '')?.[0].replace(/[.:]+$/, '') || null;
  return {
    id,
    optOut: firstWord(field('srs')) === 'none',
    inactive: INACTIVE_DECISION.includes(firstWord(status)),
  };
}

function lintDecisions(srsDir, decisionsDir, since, findings) {
  const skipped = [];
  const srsText = listMarkdown(srsDir, []).map((f) => readFileSync(f, 'utf8')).join('\n');
  const rel = (f) => relative(srsDir, f).split(sep).join('/');
  const records = listMarkdown(decisionsDir, skipped).filter((f) => {
    const n = basename(f).toLowerCase();
    return n !== 'readme.md' && n !== 'index.md' && !n.includes('template');
  });
  for (const u of skipped) findings.push({ rule: 'unreadable', file: rel(u), line: 0, message: 'cannot be read, so it was not checked' });
  if (records.length === 0 && skipped.length === 0) {
    findings.push({
      rule: 'decisions-empty',
      file: rel(decisionsDir),
      line: 0,
      message: 'holds no .md decision records, so nothing was checked; is this the right folder?',
    });
  }
  let checked = 0;
  const byId = new Map();
  const bySeq = new Map();
  const claim = (map, key, f, what) => {
    const first = map.get(key);
    if (!first) return map.set(key, f);
    findings.push({
      rule: 'decision-id-collision',
      file: rel(f),
      line: 1,
      message: `${what} is also used by ${rel(first)}; give one of them a new ID and update the SRS rows that cite it (date-and-slug names such as 2026-11-28-dmca-counter-notice.md cannot collide silently)`,
      decision: key,
    });
  };
  for (const f of records) {
    const stem = basename(f).replace(/\.md$/i, '');
    // Dated names (2026-11-28-...) are the newest scheme but sort before prefixed ones (adr-0010-...), so
    // across schemes the digit-led name is the newer one rather than whichever sorts later.
    const digitLed = /^\d/.test(stem);
    const older = since !== null && (digitLed === /^\d/.test(since) ? stem.toLowerCase() < since.toLowerCase() : !digitLed);
    if (older) continue;
    const d = readDecision(readFileSync(f, 'utf8'));
    const id = d.id ?? stem;
    claim(byId, id, f, `decision ID ${id}`);
    // A bare counter (0042-slug) is what parallel branches both take; a date (2026-11-28-slug) is not one.
    const seq = /^(\d{1,6})-(?!\d)/.exec(stem);
    if (seq && d.id === null) claim(bySeq, String(Number(seq[1])), f, `decision number ${seq[1]}`);
    if (d.optOut || d.inactive) continue;
    checked++;
    const cited = new RegExp(`(^|[^\\w-])${escapeRe(id)}($|[^\\w-])`).test(srsText);
    if (!cited) {
      findings.push({
        rule: 'decision-uncited',
        file: rel(f),
        line: 1,
        message: `no SRS file cites decision ${id}: add or revise the rows it sets, citing ${id}, or write "SRS: none" in the record if it sets no product behaviour`,
        decision: id,
      });
    }
  }
  return checked;
}

const firstById = (rows) => {
  const m = new Map();
  for (const r of rows) if (r.id && !m.has(r.id)) m.set(r.id, r);
  return m;
};

// Which file a row lives in is deliberately ignored: a move changes the file and nothing else.
function compareSrs(oldDir, srs, findings) {
  const old = loadSrs(oldDir);
  for (const u of old.unreadable) findings.push({ rule: 'unreadable', file: `(old) ${u}`, line: 0, message: 'cannot be read in the old SRS, so the comparison is incomplete' });
  const before = firstById(old.requirements);
  const after = firstById(srs.requirements);
  let differ = 0;
  for (const [id, o] of before) {
    const n = after.get(id);
    if (!n) {
      differ++;
      findings.push({ rule: 'compare-removed', file: `(old) ${o.file}`, line: o.line, message: `${id} is in the old SRS and missing from the new one; a move keeps every row`, id });
      continue;
    }
    const changed = ['text', 'pri', 'verify', 'statusCell'].filter((k) => (o[k] ?? '') !== (n[k] ?? ''));
    if (changed.length) {
      differ++;
      const what = changed.map((k) => ({ text: 'Requirement', pri: 'Pri', verify: 'Verify', statusCell: 'Status' })[k]).join(', ');
      findings.push({ rule: 'compare-changed', file: n.file, line: n.line, message: `${id} changed ${what} since the old SRS (${o.file}:${o.line}); a move changes nothing but the file`, id });
    }
  }
  for (const [id, n] of after) {
    if (before.has(id)) continue;
    differ++;
    findings.push({ rule: 'compare-added', file: n.file, line: n.line, message: `${id} is new since the old SRS; keep additions out of a move so the move reviews as rows only`, id });
  }
  if (old.requirements.length === 0) {
    findings.push({ rule: 'compare-empty', file: '(old)', line: 0, message: 'the old SRS holds no requirement rows; is --compare pointed at the right folder?' });
  }
  return { rows: before.size, differ };
}

function listRows(srs, status, json) {
  if (srs.unreadable.length) {
    console.error(`Cannot read ${srs.unreadable.join(', ')}, so the list would be incomplete.`);
    return 2;
  }
  const rows = srs.requirements
    .filter((r) => (r.status ?? '').toLowerCase() === status)
    .map((r) => ({ id: r.id, file: r.file, line: r.line, pri: r.pri, text: r.text }));
  if (json) console.log(JSON.stringify({ status, rows }, null, 2));
  else {
    for (const r of rows) console.log(`${r.file}:${r.line}: ${r.id} (${r.pri}): ${r.text}`);
    console.log(`srs-lint: ${rows.length} ${status} row(s)`);
  }
  return 0;
}

function main(argv) {
  const args = argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(USAGE);
    return 0;
  }
  const json = args.includes('--json');
  const rest = args.filter((a) => a !== '--json');
  const takeValue = (flag) => {
    const i = rest.indexOf(flag);
    if (i < 0) return null;
    const v = rest[i + 1];
    rest.splice(i, 2);
    return !v || v.startsWith('-') ? '' : v;
  };
  const decisionsArg = takeValue('--decisions');
  const since = takeValue('--decisions-since');
  if (decisionsArg === '' || since === '' || (since !== null && decisionsArg === null)) {
    console.error(since !== null && decisionsArg === null ? '--decisions-since needs --decisions.' : '--decisions and --decisions-since each need a value.');
    console.error(USAGE);
    return 2;
  }
  const limits = {};
  for (const [flag, key, fallback] of [['--max-rows', 'maxRows', DEFAULT_MAX_ROWS], ['--max-lines', 'maxLines', DEFAULT_MAX_LINES]]) {
    const v = takeValue(flag);
    if (v !== null && !/^[1-9]\d*$/.test(v)) {
      console.error(`${flag} needs a positive whole number.`);
      console.error(USAGE);
      return 2;
    }
    limits[key] = v === null ? fallback : Number(v);
  }
  const compareArg = takeValue('--compare');
  const listArg = takeValue('--list');
  if (compareArg === '' || listArg === '') {
    console.error('--compare and --list each need a value.');
    console.error(USAGE);
    return 2;
  }
  const listStatus = listArg?.toLowerCase() ?? null;
  if (listStatus !== null && !STATUS.map((s) => s.toLowerCase()).includes(listStatus)) {
    console.error(`--list takes a status: ${STATUS.join(', ')}.`);
    return 2;
  }
  if (listStatus !== null && (compareArg !== null || decisionsArg !== null)) {
    console.error('--list prints rows only; run it without --compare or --decisions.');
    return 2;
  }
  const unknown = rest.filter((a) => a.startsWith('-'));
  if (unknown.length || rest.length !== 1) {
    console.error(unknown.length ? `Unknown option: ${unknown.join(' ')}` : 'Expected exactly one <srs-dir>.');
    console.error(USAGE);
    return 2;
  }
  const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
  const dir = resolve(rest[0]);
  if (!isDir(dir)) {
    console.error(`Not a directory: ${rest[0]}`);
    return 2;
  }
  const decisionsDir = decisionsArg === null ? null : resolve(decisionsArg);
  if (decisionsDir !== null && !isDir(decisionsDir)) {
    console.error(
      existsSync(decisionsDir)
        ? `${decisionsArg} is a file; --decisions takes a folder holding one record per decision. Split the log into one file per decision first.`
        : `Not a directory: ${decisionsArg}`,
    );
    return 2;
  }
  const inside = (a, b) => {
    const r = relative(a, b);
    return r === '' || (!r.startsWith('..') && !isAbsolute(r));
  };
  if (decisionsDir !== null && (inside(dir, decisionsDir) || inside(decisionsDir, dir))) {
    console.error('The decisions folder and the SRS folder must not contain each other.');
    return 2;
  }
  if (listStatus !== null) return listRows(loadSrs(dir), listStatus, json);
  const compareDir = compareArg === null ? null : resolve(compareArg);
  if (compareDir !== null && !isDir(compareDir)) {
    console.error(`Not a directory: ${compareArg}`);
    return 2;
  }
  if (compareDir !== null && (inside(dir, compareDir) || inside(compareDir, dir))) {
    console.error('The old copy and the SRS folder must not contain each other: put the old copy outside docs/srs, and point --compare at its SRS folder.');
    return 2;
  }
  const { srs, findings } = lint(dir, limits);
  const decisions = decisionsDir === null ? undefined : lintDecisions(dir, decisionsDir, since, findings);
  const compared = compareDir === null ? undefined : compareSrs(compareDir, srs, findings);
  const decisionsNote = decisions === undefined ? '' : `; ${decisions} decision record(s) checked`;
  const compareNote = compared === undefined ? '' : `; ${compared.rows} row(s) compared with ${compareArg}, ${compared.differ} differ`;
  if (json) {
    console.log(
      JSON.stringify({ ok: findings.length === 0, requirements: srs.requirements.length, files: srs.areaFiles.length, decisions, compared, findings }, null, 2),
    );
  } else {
    for (const f of findings) console.log(`${f.file}:${f.line}: ${f.rule}: ${f.message}`);
    const counts = `${srs.requirements.length} requirement row(s) in ${srs.areaFiles.length} file(s)${decisionsNote}${compareNote}`;
    console.log(findings.length ? `srs-lint: ${findings.length} finding(s); ${counts}` : `srs-lint: clean; ${counts}`);
  }
  return findings.length ? 1 : 0;
}

try {
  process.exitCode = main(process.argv);
} catch (err) {
  console.error(`srs-lint could not run: ${err?.message ?? err}`);
  process.exitCode = 2;
}
