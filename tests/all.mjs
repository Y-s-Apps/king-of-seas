// 全部の検査を順に動かす（9分ほど）。記録は logs/ に残る
//   node tests/all.mjs
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)),
  run = (...a) => spawnSync(process.execPath, a, { encoding: 'utf8', maxBuffer: 1e8 });
mkdirSync(at('../logs/'), { recursive: true });
let bad = 0;
for (const a of [[], ['test']]) {
  const r = run(at('../build.mjs'), ...a);
  console.log((r.stdout + r.stderr).trim());
  if (r.status) process.exit(1);
}
for (const t of ['sim', 'record', 'bait', 'site', 'bugs', 'menu', 'play', 'boot', 'sound', 'layout', 'title', 'load']) {
  const t0 = Date.now(),
    r = run(at(`./${t}.mjs`)),
    text = r.stdout + r.stderr;
  writeFileSync(at(`../logs/${t}.txt`), text);
  const ok = (text.match(/^OK /gm) || []).length,
    ng = text.match(/^NG {2}.*/gm) || [];
  if (r.status || ng.length) bad++;
  console.log(
    `${r.status || ng.length ? 'NG' : 'OK'} ${t}: ${ok}項目 ${((Date.now() - t0) / 1000).toFixed(0)}秒 ${ng.join(' / ')}`,
  );
}
process.exitCode = bad ? 1 : 0;
