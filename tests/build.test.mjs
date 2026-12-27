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
  assert.ok(read('dist/index.html').includes('href="what-should-i-do#wheel"'))
  assert.ok(read('public/index.html').includes('href="what-should-i-do.html#wheel"'))
  assert.match(read('dist/indexnow.txt').trim(), /^[0-9a-f]{32}$/)
  const sitemap = read('dist/sitemap.xml')
  assert.equal(sitemap, read('public/sitemap.xml'))
  const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)]
  assert.ok(entries.length > 0)
  for (const [, entry] of entries) {
    const [, url] = entry.match(/<loc>([^<]+)<\/loc>/)
    const dates = [...entry.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)]
    assert.equal(dates.length, 1, url)
    const date = dates[0][1]
    assert.equal(new Date(date).toISOString().slice(0, 10), date, url)
    const route = new URL(url).pathname.slice(1) || 'index'
    const html = read('dist/' + route + '.html')
    assert.ok(html.includes('<link rel="canonical" href="' + url + '">'))
    for (const [, target] of html.matchAll(/<a href="([^"]+)"/g)) {
      const link = new URL(target, url)
      if (link.origin !== new URL(url).origin) continue
      assert.ok(sitemap.includes('<loc>' + link.origin + link.pathname + '</loc>'), target)
    }
  }
  for (const path of ['_headers', 'assets/app.js', 'yes-no.png']) {
    assert.equal(read('dist/' + path), read('public/' + path))
  }
})
