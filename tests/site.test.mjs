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

test('naziv i opis su usklađeni u pretrazi i pri deljenju', () => {
  const title = home.match(/<title>([^<]+)<\/title>/)[1]
  const description = home.match(/<meta name="description" content="([^"]+)"/)[1]
  assert.ok(home.includes('<meta property="og:title" content="' + title + '">'))
  assert.ok(home.includes('<meta property="og:description" content="' + description + '">'))
  assert.ok(home.includes('<h1><img src="wordmark.svg" alt="Wheel of Misery"'))
})

test('primeri verovatnoće su povezani sa točkom i dostupni u mapi sajta', () => {
  const odds = file('odds.html').toString()
  const url = 'https://wheel.byintent.dev/odds'
  assert.ok(home.includes('href="odds.html" target="_blank"'))
  assert.ok(odds.includes('<link rel="canonical" href="' + url + '">'))
  assert.ok(odds.includes('<a href="./">Open Wheel of Misery</a>'))
  assert.ok(file('sitemap.xml').includes('<loc>' + url + '</loc>'))
})

test('izbor pamćenja ne blokira točak i nije deo isečka u pretrazi', () => {
  const banner = home.match(/<section id="consent"[^>]*>[\s\S]*?<\/section>/)?.[0]
  assert.ok(banner)
  assert.match(banner, /data-nosnippet/)
  assert.match(banner, /hidden/)
  assert.doesNotMatch(banner, /autofocus|aria-modal/)
  assert.ok(banner.includes('id="allow"') && banner.includes('id="decline"'))
  assert.ok(banner.includes('href="privacy.html"'))
  assert.ok(home.indexOf(banner) > home.indexOf('</main>'))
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
