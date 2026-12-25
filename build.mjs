import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const name = process.env.PUBLIC_OPERATOR_NAME?.trim()
if (!name) throw new Error('Set PUBLIC_OPERATOR_NAME before publishing the site.')

const notice = readFileSync('public/privacy.html', 'utf8')
const operator = /<span data-operator>[^<]*<\/span>/g
if (notice.match(operator)?.length !== 1) throw new Error('Expected one operator in the privacy notice.')

const escaped = name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const published = notice.replace(operator, () => escaped)

// Require a fresh directory so stale files cannot enter a later deployment.
mkdirSync('dist')
cpSync('public', 'dist', { recursive: true })

// Local previews need .html files. Pages serves their extensionless URLs.
for (const file of readdirSync('public')) {
  if (!file.endsWith('.html')) continue
  const page = file === 'privacy.html' ? published : readFileSync('public/' + file, 'utf8')
  const html = page.replace(/href="([a-z0-9-]+)\.html(?=[#?"])/g, 'href="$1')
  writeFileSync('dist/' + file, html)
}
