// Has a small model write a task's starting draft from the brief and facts alone.
//
//   node draft.mjs <task folder> --out <file.html> [--model haiku] [--ledger <file.jsonl>]
//
// Exit 0 when the draft was written, 1 when it was not, 2 on a usage error.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { ask, dropFolder, parseFlags, runFolder } from './lib.mjs';

const f = parseFlags(process.argv.slice(2));
const [task] = f._;
if (!task || !f.out) { console.error('usage: node draft.mjs <task folder> --out <file.html>'); process.exit(2); }
const cwd = runFolder('draft');
for (const n of ['brief.md', 'facts.md']) copyFileSync(join(resolve(task), n), join(cwd, n));
const prompt = 'Read brief.md and facts.md in this folder, then build the screen they describe as one file, screen.html, in this folder. Make every part work: the numbers must be worked out by the page. A plain, working first version is fine. Answer with one word when it is written.';
const r = await ask({ model: f.model ?? 'haiku', prompt, cwd, tools: ['Read', 'Write(./**)', 'Edit(./**)'], deny: ['Agent', 'Bash'], budget: 1.5, label: 'draft ' + task, ledger: f.ledger });
const made = join(cwd, 'screen.html');
if (!existsSync(made)) { console.error(`no draft: ${r.row.stop} ${r.error ?? r.text}`.slice(0, 400)); process.exit(1); }
mkdirSync(dirname(resolve(f.out)), { recursive: true });
copyFileSync(made, resolve(f.out));
dropFolder(cwd);
console.log(`${f.out} ${r.row.models.join(',')} $${r.row.cost?.toFixed(3)}`);
