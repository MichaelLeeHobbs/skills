// Takes the same stills of a page every time: a laptop window and a phone, the first screen and the whole page.
//
//   node tools/stills.mjs <page.html> <out folder> [states.json]
//
// states.json puts the page in a named state before a still:
//   [{ "name": "own-price", "do": [["set", "Price", "3600"], ["click", "Compare"]] }]
// "set" fills a field, dropdown or slider, "click" presses anything. Both find the control by the words on it.
// Writes laptop.png, laptop-full.png, phone.png, phone-full.png, then <state>-laptop.png and <state>-phone.png.
// Exit 0 when every still was taken, 1 when one was not (the reason is printed), 2 on a usage error.
import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const driver = join(dirname(fileURLToPath(import.meta.url)), 'drive.mjs');
const SIZES = { laptop: { width: 1280, height: 800, args: [] }, phone: { width: 390, height: 844, args: ['--phone'] } };

const [page, out, statesFile] = process.argv.slice(2);
if (!page || !out || !existsSync(page) || (statesFile && !existsSync(statesFile))) {
  console.error('usage: node tools/stills.mjs <page.html> <out folder> [states.json]');
  process.exit(2);
}
const states = statesFile ? JSON.parse(readFileSync(statesFile, 'utf8')) : [];
mkdirSync(out, { recursive: true });

const drive = (session, ...args) => new Promise((done, fail) => {
  execFile(process.execPath, [driver, ...args, '--session', session], { timeout: 90000, windowsHide: true, maxBuffer: 1 << 24 }, (e, so, se) => (e ? fail(new Error((se || e.message).trim().split('\n')[0])) : done(so)));
});

async function act(session, size, [verb, words, value]) {
  await drive(session, 'size', `${size.width}x4000`, ...size.args);
  const listed = (await drive(session, 'look')).split('\n').filter((l) => /^\[\d+\]/.test(l));
  const want = words.toLowerCase();
  const nameOf = (l) => (/"([^"]*)"/.exec(l)?.[1] ?? '').toLowerCase();
  const usable = verb === 'set' ? listed.filter((l) => /^\[\d+\] \S* ?(field|dropdown|text area|slider|combobox)/.test(l)) : listed;
  const line = usable.find((l) => nameOf(l) === want) ?? usable.find((l) => nameOf(l).includes(want));
  if (!line) throw new Error(`no control to ${verb} with the words "${words}"`);
  const n = /^\[(\d+)\]/.exec(line)[1];
  if (verb === 'click') await drive(session, 'click', n);
  else if (verb === 'set') await drive(session, /^\[\d+\] dropdown/.test(line) ? 'choose' : /^\[\d+\] range/.test(line) ? 'slide' : 'type', n, String(value));
  else throw new Error(`unknown step "${verb}"`);
  await drive(session, 'size', `${size.width}x${size.height}`, ...size.args);
}

const failed = [];
for (const [way, size] of Object.entries(SIZES)) {
  for (const state of [null, ...states]) {
    const dir = mkdtempSync(join(tmpdir(), 'hc-still-'));
    const session = join(dir, 'session');
    const keep = async (name, ...extra) => {
      await drive(session, 'shot', name, ...extra);
      copyFileSync(join(session, 'shots', `${name}.png`), join(out, `${name}.png`));
      console.log(join(out, `${name}.png`));
    };
    try {
      await drive(session, 'open', resolve(page), '--size', `${size.width}x${size.height}`, ...size.args);
      if (!state) { await keep(way); await keep(`${way}-full`, '--full'); }
      else { for (const step of state.do) await act(session, size, step); await keep(`${state.name}-${way}`, '--full'); }
    } catch (e) {
      failed.push(`${state?.name ?? 'start'} on ${way}: ${e.message}`);
    }
    await drive(session, 'close').catch(() => {});
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { /* the system clears temp */ }
  }
}
for (const f of failed) console.error(`not taken: ${f}`);
process.exit(failed.length ? 1 : 0);
