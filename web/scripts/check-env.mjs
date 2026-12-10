// Environment variable checker. Run from web/:
//
//   npm run check:env                 names only: no secrets needed, runs in CI on every push
//   npm run check:env -- --values     also validates the actual values (process env, then web/.env.local,
//                                     and supabase/functions/.env if it exists). Run it by hand; CI only runs the names check.
//
// Names check (always):
//   1. every import.meta.env.VITE_* used in src/ and every Deno.env.get('X') used in the edge functions is
//      declared below, and every declared variable is still used (no stale entries)
//   2. web/.env.example and supabase/functions/.env.example list exactly the declared variables
//   3. no VITE_ variable has a secret-looking name (VITE_ variables end up in the public JavaScript)
// Values check (--values):
//   required variables are set, are not still the example value, and have the right shape. A service role /
//   secret key in a VITE_ variable is an error. Values are never printed.
//
// Adding a variable? Declare it in WEB or FUNCTIONS below and in the matching .env.example.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const web = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const repo = join(web, '..')
const withValues = process.argv.includes('--values')

// ---- what the project needs ---------------------------------------------------------------------------

const isUrl = (v) => {
  try {
    const u = new URL(v)
    const local = ['localhost', '127.0.0.1'].includes(u.hostname)
    return u.protocol === 'https:' || (u.protocol === 'http:' && local) ? null : 'must be an https:// URL'
  } catch {
    return 'is not a valid URL'
  }
}
const inRange = (min, max) => (v) =>
  Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max ? null : `must be a number from ${min} to ${max}`

function jwtRole(token) {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).role
  } catch {
    return undefined
  }
}
const publishableKey = (v) => {
  if (v.startsWith('sb_secret_')) return 'is a SECRET key. Use the publishable key (sb_publishable_...)'
  if (v.startsWith('sb_publishable_')) return v.length > 25 ? null : 'looks truncated'
  if (v.split('.').length === 3) {
    const role = jwtRole(v)
    if (role === 'service_role') return 'is the SERVICE ROLE key. Use the anon / publishable key'
    return role === 'anon' ? null : 'is a JWT but not an anon key'
  }
  return 'is not a Supabase publishable (sb_publishable_...) or anon (JWT) key'
}

// required: must be set when checking values. check(value) returns an error string, or null when fine.
const WEB = {
  VITE_SUPABASE_URL: { required: true, check: isUrl },
  VITE_SUPABASE_PUBLISHABLE_KEY: { required: true, check: publishableKey },
  VITE_PUBLIC_URL: { required: false, check: isUrl },
}
// platform: Supabase provides it to every function, so it is not in .env.example and may be unused.
const FUNCTIONS = {
  SUPABASE_URL: { platform: true },
  SUPABASE_SERVICE_ROLE_KEY: { platform: true },
  SUPABASE_ANON_KEY: { platform: true },
  SUPABASE_DB_URL: { platform: true },
  DAFA_API_KEY: { required: true },
  DAFA_API_URL: { check: isUrl },
  APP_URL: { check: isUrl },
  DOOR_LAT: { check: inRange(-90, 90) },
  DOOR_LNG: { check: inRange(-180, 180) },
  DOOR_RADIUS_M: { check: (v) => (Number(v) > 0 ? null : 'must be a positive number') },
  DOOR_CODE_SECRET: { check: (v) => (v.length >= 16 ? null : 'is too short (use at least 16 characters)') },
}
const VITE_BUILTIN = new Set(['MODE', 'DEV', 'PROD', 'BASE_URL', 'SSR'])
const SECRET_NAME = /SECRET|SERVICE_ROLE|PRIVATE|PASSWORD|TOKEN|API_KEY/i
const PLACEHOLDER = /YOUR-|YOUR_|CHANGEME|CHANGE_ME|<.*>|\.\.\.$|example\.supabase\.co/i

// ---- helpers ------------------------------------------------------------------------------------------

const errors = []
const notes = []
const err = (m) => errors.push(m)

function* walk(dir, exts) {
  if (!existsSync(dir)) return
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* walk(p, exts)
    else if (exts.test(name)) yield p
  }
}

function usedNames(files, pattern) {
  const found = new Map() // name -> first file
  for (const file of files) {
    for (const m of readFileSync(file, 'utf8').matchAll(pattern)) {
      if (!found.has(m[1])) found.set(m[1], relative(repo, file))
    }
  }
  return found
}

// "KEY=value" lines. A commented "# KEY=value" counts as a documented (optional) key in .env.example.
const keysOf = (text) => new Set([...text.matchAll(/^[ \t]*#?[ \t]*([A-Z][A-Z0-9_]*)[ \t]*=/gm)].map((m) => m[1]))

function parseEnv(text) {
  const out = {}
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
    if (!m) continue
    let v = m[2].trim()
    if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1)
    else v = v.replace(/\s+#.*$/, '')
    out[m[1]] = v
  }
  return out
}
const readEnvFile = (p) => (existsSync(p) ? parseEnv(readFileSync(p, 'utf8')) : {})

function syncNames(title, schema, used, exampleFile) {
  const where = relative(repo, exampleFile)
  for (const [name, file] of used) {
    if (!(name in schema)) err(`${title}: ${name} is used in ${file} but not declared in scripts/check-env.mjs`)
  }
  for (const [name, spec] of Object.entries(schema)) {
    if (!spec.platform && !used.has(name)) err(`${title}: ${name} is declared but never used in code (remove it)`)
  }
  if (!existsSync(exampleFile)) return err(`${title}: ${where} is missing`)
  const documented = keysOf(readFileSync(exampleFile, 'utf8'))
  for (const [name, spec] of Object.entries(schema)) {
    if (!spec.platform && !documented.has(name)) err(`${title}: ${name} is not listed in ${where}`)
  }
  for (const name of documented) {
    if (!(name in schema)) err(`${title}: ${name} is listed in ${where} but not declared in scripts/check-env.mjs`)
  }
}

function checkValues(title, schema, env, source) {
  let checked = 0
  for (const [name, spec] of Object.entries(schema)) {
    if (spec.platform) continue
    const value = env[name]
    if (value === undefined || value === '') {
      if (spec.required) err(`${title}: ${name} is not set (${source})`)
      continue
    }
    checked++
    if (PLACEHOLDER.test(value)) err(`${title}: ${name} is still a placeholder value`)
    else if (spec.check) {
      const problem = spec.check(value)
      if (problem) err(`${title}: ${name} ${problem}`)
    }
  }
  notes.push(`${title}: ${checked} value(s) checked (${source})`)
}

// ---- names --------------------------------------------------------------------------------------------

const webFiles = [...walk(join(web, 'src'), /\.(ts|tsx)$/), join(web, 'vite.config.ts')].filter(existsSync)
const webUsed = usedNames(webFiles, /import\.meta\.env\.([A-Z][A-Z0-9_]*)/g)
for (const name of VITE_BUILTIN) webUsed.delete(name)

const fnFiles = [...walk(join(repo, 'supabase', 'functions'), /\.ts$/)]
const fnUsed = usedNames(fnFiles, /Deno\.env\.get\(\s*['"]([A-Z][A-Z0-9_]*)['"]/g)

syncNames('web', WEB, webUsed, join(web, '.env.example'))
syncNames('functions', FUNCTIONS, fnUsed, join(repo, 'supabase', 'functions', '.env.example'))

for (const name of [...Object.keys(WEB), ...webUsed.keys()]) {
  if (!name.startsWith('VITE_')) err(`web: ${name} is not prefixed VITE_, so Vite will not expose it to the app`)
  else if (SECRET_NAME.test(name))
    err(`web: ${name} looks like a secret, but VITE_ variables are bundled into the public JavaScript`)
}
notes.push(
  `names: ${Object.keys(WEB).length} web and ${Object.keys(FUNCTIONS).filter((n) => !FUNCTIONS[n].platform).length} function variables in sync with code and .env.example`,
)

// ---- values -------------------------------------------------------------------------------------------

if (withValues) {
  const fromFiles = { ...readEnvFile(join(web, '.env')), ...readEnvFile(join(web, '.env.local')) }
  const webEnv = {}
  for (const name of new Set([...Object.keys(WEB), ...Object.keys(fromFiles), ...Object.keys(process.env)])) {
    if (name.startsWith('VITE_')) webEnv[name] = process.env[name] ?? fromFiles[name]
  }
  checkValues('web', WEB, webEnv, 'process env + web/.env.local')
  // Any VITE_ variable at all, even one the app does not use yet, must not carry a secret.
  for (const [name, value] of Object.entries(webEnv)) {
    if (name in WEB || !value) continue
    if (SECRET_NAME.test(name) || value.startsWith('sb_secret_') || jwtRole(value) === 'service_role') {
      err(`web: ${name} is set and looks like a secret, but VITE_ variables are bundled into the public JavaScript`)
    }
  }

  const fnEnvFile = join(repo, 'supabase', 'functions', '.env')
  if (existsSync(fnEnvFile))
    checkValues('functions', FUNCTIONS, { ...readEnvFile(fnEnvFile) }, 'supabase/functions/.env')
  else notes.push('functions: no supabase/functions/.env, so the secrets set on Supabase were not checked')
}

// ---- report -------------------------------------------------------------------------------------------

for (const n of notes) console.log(`  ${n}`)
if (errors.length) {
  console.error(`env check failed (${errors.length}):\n` + errors.map((e) => `  - ${e}`).join('\n'))
  process.exit(1)
}
console.log(withValues ? 'env OK (names and values)' : 'env OK (names)')
