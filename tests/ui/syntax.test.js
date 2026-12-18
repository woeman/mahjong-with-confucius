// Every browser module must at least parse: the screens aren't imported by other tests,
// so a stray quote in one of them (as once broke the Settings screen) would otherwise go unnoticed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

function jsFiles(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === 'vendor' ? [] : jsFiles(p);
    return f.endsWith('.js') ? [p] : [];
  });
}

test('every module in src/ parses', () => {
  const bad = jsFiles('src').filter((f) => spawnSync(process.execPath, ['--check', f]).status !== 0);
  assert.deepEqual(bad, []);
});
