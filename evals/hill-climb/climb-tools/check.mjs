// Checks that a page is one self-contained file. Says nothing about whether its numbers are right.
//
//   node tools/check.mjs <page.html>
//
// Exit 0 when it is, 1 when it is not (each reason is printed), 2 on a usage error.
import { existsSync, readFileSync } from 'node:fs';

const [page] = process.argv.slice(2);
if (!page || !existsSync(page)) { console.error('usage: node tools/check.mjs <page.html>'); process.exit(2); }
const html = readFileSync(page, 'utf8').replace(/http:\/\/www\.w3\.org\/\d{4}\/\w+/g, '');
const rules = [
  [/<link\b(?![^>]*href=["']?data:)/i, 'a <link> to another file'],
  [/<script\b[^>]*\bsrc=/i, 'a script from another file'],
  [/<(?:img|iframe|video|audio|source|object|embed)\b[^>]*\b(?:src|data)=["']?(?!data:|["'\s>])/i, 'an image, frame or media file'],
  [/@import\b/i, 'an @import'],
  [/(?<![\w.])url\(\s*["']?(?!data:|#|["')])/i, 'a url() to another file'],
  [/\b(?:fetch|importScripts|sendBeacon)\s*\(|new\s+(?:XMLHttpRequest|WebSocket|EventSource)\b/, 'a network request'],
];
const found = rules.filter(([r]) => r.test(html)).map(([, why]) => why);
console.log(found.length ? `FAIL: ${found.join('; ')}` : 'PASS: one self-contained file');
process.exit(found.length ? 1 : 0);
