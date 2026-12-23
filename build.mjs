import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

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
writeFileSync('dist/privacy.html', published)
