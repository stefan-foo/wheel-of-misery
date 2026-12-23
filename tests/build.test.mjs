import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

test('objava upisuje ime samo u izlazni HTML i ne menja izvor', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'wheel-build-'))
  t.after(() => rmSync(cwd, { recursive: true }))
  cpSync(new URL('../public/', import.meta.url), join(cwd, 'public'), { recursive: true })
  const script = fileURLToPath(new URL('../build.mjs', import.meta.url))
  const build = name => spawnSync(process.execPath, [script], {
    cwd, encoding: 'utf8', env: { ...process.env, PUBLIC_OPERATOR_NAME: name }
  })
  const read = path => readFileSync(join(cwd, path), 'utf8')
  const source = read('public/privacy.html')
  assert.match(build('  ').stderr, /Set PUBLIC_OPERATOR_NAME/)
  assert.equal(existsSync(join(cwd, 'dist')), false)
  const result = build(' A & B <test> $& ')
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout, '')
  assert.equal(read('public/privacy.html'), source)
  assert.match(read('dist/privacy.html'), /A &amp; B &lt;test&gt; \$&amp;/)
  assert.doesNotMatch(read('dist/privacy.html'), /data-operator/)
  for (const path of ['_headers', 'assets/app.js', 'index.html', 'yes-no.html']) {
    assert.equal(read('dist/' + path), read('public/' + path))
  }
})
