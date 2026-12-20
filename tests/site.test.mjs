import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const file = path => readFileSync(new URL('../public/' + path, import.meta.url))
const home = file('index.html').toString()

test('naziv sajta i glavna adresa se poklapaju u HTML-u, JSON-LD i mapi sajta', () => {
  const site = JSON.parse(home.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])
  assert.equal(site['@type'], 'WebSite')
  assert.equal(site.name, 'Wheel of Misery')
  assert.equal(site.url, 'https://wheel.byintent.dev/')
  assert.ok(home.includes('<title>' + site.name))
  assert.ok(home.includes('<meta property="og:site_name" content="' + site.name + '">'))
  assert.ok(home.includes('<link rel="canonical" href="' + site.url + '">'))
  assert.ok(file('sitemap.xml').includes('<loc>' + site.url + '</loc>'))
  assert.ok(file('robots.txt').includes('Sitemap: ' + site.url + 'sitemap.xml'))
})

test('PNG ikone imaju deklarisane dimenzije za pretragu i početni ekran', () => {
  const icons = JSON.parse(file('site.webmanifest')).icons
  const links = home.matchAll(/<link rel="(?:icon|apple-touch-icon)" href="([^"]+\.png)"[^>]*sizes="(\d+x\d+)"/g)
  for (const [, src, sizes] of links) icons.push({ src, sizes })
  assert.deepEqual(icons.map(icon => parseInt(icon.sizes)).sort((a, b) => a - b), [96, 180, 192, 512])
  for (const { src, sizes } of icons) {
    const png = file(src)
    assert.equal(png.toString('ascii', 1, 4), 'PNG')
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), sizes)
  }
})
