import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { segments } from '../public/assets/wheel.js'

const file = path => readFileSync(new URL('../public/' + path, import.meta.url))
const home = file('index.html').toString()

test('naziv sajta i glavna adresa se poklapaju u HTML-u, JSON-LD i mapi sajta', () => {
  const site = JSON.parse(home.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])
  assert.equal(site['@type'], 'WebSite')
  assert.equal(site.name, 'Wheel of Misery')
  assert.equal(site.url, 'https://wheel.byintent.dev/')
  assert.equal(site.alternateName, new URL(site.url).hostname)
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
  for (const page of ['index.html', 'yes-no.html', 'what-should-i-do.html']) {
    const footer = file(page).toString().split('<footer>')[1].split('</footer>')[0]
    const visible = footer.replace(/<details>[\s\S]*?<\/details>/g, '')
    assert.match(visible, /<a href="odds.html" target="_blank" rel="noopener">Odds calculator<\/a>/, page)
  }
  const title = odds.match(/<title>([^<]+)<\/title>/)[1]
  assert.ok(odds.includes('<meta property="og:title" content="' + title + '">'))
  assert.ok(odds.includes('src="assets/odds.js"'))
  assert.ok(odds.includes('href="assets/odds.css"'))
  assert.ok(odds.includes('<output for="matches slices spins"'))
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

const preset = file('yes-no.html').toString()

test('Yes or No ima sopstvenu adresu, sliku i veze sa glavnog sajta', () => {
  const url = 'https://wheel.byintent.dev/yes-no'
  assert.ok(home.includes('href="yes-no.html" target="_blank" rel="noopener"'))
  assert.ok(file('odds.html').includes('href="yes-no.html"'))
  assert.ok(preset.includes('<a href="./">Make your own wheel</a>'))
  assert.ok(preset.includes('<link rel="canonical" href="' + url + '">'))
  assert.ok(preset.includes('<meta property="og:url" content="' + url + '">'))
  assert.ok(preset.includes('<meta property="og:image" content="' + url + '.png">'))
  assert.ok(preset.includes('<h1 id="title">Yes or No Wheel</h1>'))
  assert.doesNotMatch(preset, /noindex/)
  assert.ok(file('sitemap.xml').includes('<loc>' + url + '</loc>'))
  const image = file('yes-no.png')
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1200, 630])
})

test('Yes or No ima pet parova bez mogućnosti izmene liste ili broja kopija', () => {
  const labels = [...preset.matchAll(/<span>(Yes|No)<\/span><span>50%<\/span>/g)].map(match => match[1])
  const copies = Number(preset.match(/Copies <data value="(\d+)">\1×<\/data>/)[1])
  assert.deepEqual(labels, ['Yes', 'No'])
  const order = segments(labels.map(() => 1), copies)
  assert.deepEqual(order.map(i => labels[i]),
    ['Yes', 'No', 'Yes', 'No', 'Yes', 'No', 'Yes', 'No', 'Yes', 'No'])
  assert.doesNotMatch(preset, /<textarea|Read only|id="(copies|shuffle|remove|remember|add|clear|advanced|editor-mode)"/)
  assert.ok(preset.includes('src="assets/preset.js"'))
})

test('svaka stranica sa točkom koristi zajednički mehanizam za izvlačenje i zaustavljanje', () => {
  const pages = readdirSync(new URL('../public/', import.meta.url)).filter(name => name.endsWith('.html'))
  const wheels = []
  for (const name of pages) {
    const html = file(name).toString()
    if (!html.includes('id="disc"')) continue
    wheels.push(name)
    const entry = html.match(/<script type="module" src="([^"]+)"/)[1]
    const script = file(entry).toString()
    assert.ok(script.includes("import { mountSpinner } from './spinner.js'"), name)
    assert.ok(script.includes('mountSpinner('), name)
  }
  for (const name of ['index.html', 'yes-no.html', 'what-should-i-do.html']) assert.ok(wheels.includes(name))
})

test('točak aktivnosti otvara osam izmenjivih predloga u istom editoru kao glavni točak', () => {
  const page = file('what-should-i-do.html').toString()
  const url = 'https://wheel.byintent.dev/what-should-i-do'
  assert.ok(home.includes('href="what-should-i-do.html#wheel"'))
  assert.ok(page.includes('<link rel="canonical" href="' + url + '">'))
  assert.ok(file('sitemap.xml').includes('<loc>' + url + '</loc>'))
  assert.ok(page.includes('src="assets/app.js"'))
  assert.ok(!home.includes('id="ideas"'))
  const list = page.match(/<ol id="ideas">([\s\S]*?)<\/ol>/)[1]
  const ideas = [...list.matchAll(/<li>([^<]+)<\/li>/g)].map(match => match[1])
  assert.equal(ideas.length, 8)
  assert.equal(new Set(ideas).size, 8)
  for (const idea of ['Watch Reels', 'Do the dishes', 'Vibe code', 'Draw a comic']) assert.ok(ideas.includes(idea))
  const ids = html => [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1])
  assert.deepEqual(ids(page).filter(id => id !== 'ideas'), ids(home))
  const image = file('activities.png')
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1200, 630])
})
