// Local release script. Replaces the old GitHub Actions workflow. Run from web/:
//
//   npm run deploy               checks -> push dev -> fast-forward main -> build -> Firebase Hosting (live)
//   npm run deploy -- --dry-run  checks + build only: no push, no deploy (safe to try any time)
//
// Steps, in order (any failure stops the run):
//   1. you are on `dev` with a clean working tree
//   2. format, lint, typecheck, i18n and env-name checks; deno check + lint on the edge functions
//      (skipped with a warning when deno is not installed); npm audit (warning only, needs network)
//   3. `main` can be fast-forwarded to `dev` (main has nothing dev lacks)
//   4. push `dev`, then push `dev` to `main`
//   5. build with the real environment (web/.env.local) and deploy Firebase Hosting
//
// Only Firebase Hosting is deployed. Supabase migrations and edge functions stay manual
// (`supabase db push`, `supabase functions deploy`).
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const web = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const repo = join(web, '..')
const dryRun = process.argv.includes('--dry-run')

const step = (title) => console.log(`\n\x1b[1m\x1b[36m==> ${title}\x1b[0m`)
const warn = (msg) => console.log(`\x1b[33m!! ${msg}\x1b[0m`)
const fail = (msg) => {
  console.error(`\n\x1b[31mxx ${msg}\x1b[0m`)
  process.exit(1)
}

// shell: true so `npm` / `npx` resolve to their .cmd shims on Windows.
function run(command, cwd = web, { allowFail = false } = {}) {
  console.log(`\x1b[2m$ ${command}\x1b[0m`)
  const result = spawnSync(command, { cwd, stdio: 'inherit', shell: true })
  if (result.status !== 0 && !allowFail) fail(`Command failed: ${command}`)
  return result.status === 0
}

function capture(command, cwd = repo) {
  const result = spawnSync(command, { cwd, shell: true, encoding: 'utf8' })
  return { ok: result.status === 0, out: (result.stdout ?? '').trim() }
}

// 1. branch and working tree
step('Checking the branch')
const branch = capture('git rev-parse --abbrev-ref HEAD').out
if (branch !== 'dev') fail(`You are on "${branch}". Switch to dev first (git switch dev).`)
if (capture('git status --porcelain').out) fail('The working tree has uncommitted changes. Commit or stash them first.')

// 2. checks
step('Web checks')
for (const script of ['format:check', 'lint', 'typecheck', 'check:i18n', 'check:env']) {
  run(`npm run ${script}`)
}

step('Edge function checks')
if (capture('deno --version').ok) {
  run('deno check supabase/functions/*/index.ts', repo)
  run('deno lint supabase/functions', repo)
} else {
  warn('deno is not installed: skipping the edge function checks.')
}

step('Dependency audit (high and critical)')
if (!run('npm audit --audit-level=high', web, { allowFail: true })) {
  warn('npm audit reported problems (or could not reach the registry). Not blocking, but look at it.')
}

// 3. main must be a fast-forward target
step('Checking that main can be fast-forwarded')
run('git fetch origin', repo)
if (!capture('git merge-base --is-ancestor origin/main HEAD').ok) {
  fail('origin/main has commits that dev does not have. Merge main into dev, then run this again.')
}

// 4. real build, before anything leaves the machine
step('Building with the real environment')
if (!existsSync(join(web, '.env.local'))) fail('web/.env.local is missing: the build would have no Supabase settings.')
run('npm run check:env:values')
run('npm run build')

if (dryRun) {
  console.log('\n\x1b[32mDry run finished: everything passed. Nothing was pushed or deployed.\x1b[0m')
  process.exit(0)
}

// 5. push, then deploy
step('Pushing dev and fast-forwarding main')
run('git push origin dev', repo)
run('git push origin dev:main', repo)

step('Deploying Firebase Hosting (live)')
run('npx firebase-tools deploy --only hosting', repo)

console.log('\n\x1b[32mDone. main now equals dev and the site is deployed.\x1b[0m')
