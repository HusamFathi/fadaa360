// Checks the translation files. Run: npm run check:i18n
//
//   1. every key exists in both en.json and ar.json
//   2. no empty values
//   3. {{placeholders}} are the same in both languages
//   4. every literal t("some.key") used in src/ exists (dynamic keys like t(`a.${b}`) are skipped)
//
// Exits 1 on any problem so CI fails.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const load = (lang) => JSON.parse(readFileSync(join(root, 'src/locales', `${lang}.json`), 'utf8'))

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out)
    else out[key] = v
  }
  return out
}

const en = flatten(load('en'))
const ar = flatten(load('ar'))
const problems = []

// Plural forms differ by language (Arabic has _two/_few/_many, English only _one/_other), so plural keys are
// compared by their base key, and their placeholders are not compared (Arabic may drop {{count}} in "one").
const PLURAL = /_(zero|one|two|few|many|other)$/
const base = (key) => key.replace(PLURAL, '')
const bases = (dict) => new Set(Object.keys(dict).map(base))
const enBases = bases(en)
const arBases = bases(ar)

for (const key of enBases) if (!arBases.has(key)) problems.push(`missing in ar.json: ${key}`)
for (const key of arBases) if (!enBases.has(key)) problems.push(`missing in en.json: ${key}`)

for (const [lang, dict] of [
  ['en', en],
  ['ar', ar],
]) {
  for (const [key, value] of Object.entries(dict)) {
    if (typeof value === 'string' && value.trim() === '') problems.push(`empty value in ${lang}.json: ${key}`)
  }
}

const vars = (s) =>
  [...String(s).matchAll(/\{\{\s*([\w.]+)\s*[,}]/g)]
    .map((m) => m[1])
    .sort()
    .join(',')
for (const key of Object.keys(en)) {
  if (!PLURAL.test(key) && key in ar && vars(en[key]) !== vars(ar[key])) {
    problems.push(`placeholders differ for ${key}: en={${vars(en[key])}} ar={${vars(ar[key])}}`)
  }
}

// Keys used in code
function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* walk(p)
    else if (/\.(ts|tsx)$/.test(name)) yield p
  }
}

const plural = ['', '_zero', '_one', '_two', '_few', '_many', '_other']
const exists = (key) => plural.some((s) => `${key}${s}` in en) || Object.keys(en).some((k) => k.startsWith(`${key}.`))
const usage =
  /(?<![\w.])(?:t|i18n\.t)\(\s*(["'])([A-Za-z][\w-]*(?:\.[\w-]+)+)\1|i18nKey=(["'])([A-Za-z][\w-]*(?:\.[\w-]+)+)\3/g

for (const file of walk(join(root, 'src'))) {
  const text = readFileSync(file, 'utf8')
  for (const m of text.matchAll(usage)) {
    const key = m[2] ?? m[4]
    if (!exists(key)) problems.push(`${relative(root, file)}: unknown key "${key}"`)
  }
}

if (problems.length) {
  console.error(`i18n check failed (${problems.length}):\n` + problems.map((p) => `  - ${p}`).join('\n'))
  process.exit(1)
}
console.log(`i18n OK: ${Object.keys(en).length} keys in en and ar.`)
