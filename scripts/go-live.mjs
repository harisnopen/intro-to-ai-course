#!/usr/bin/env node
// Puts the course online in the Cloudflare account you are logged in to.
//
//   npx wrangler login     (once)
//   npm run go-live
//
// It finds or creates the intro-to-ai database, records its id in the wrangler config,
// applies the schema, adds five demo codes the first time, builds the app and deploys it.
// Safe to run again: it reuses the database and skips the demo codes.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const DB = 'intro-to-ai';
const run = (args, capture = false) =>
  execFileSync('npx', ['wrangler', ...args], { stdio: capture ? ['inherit', 'pipe', 'inherit'] : 'inherit', encoding: 'utf8' });
const step = (text) => console.log(`\n== ${text}`);

function databases() {
  const out = run(['d1', 'list', '--json'], true);
  return JSON.parse(out.slice(out.indexOf('[')));
}

step('Checking your Cloudflare login');
try { run(['whoami']); } catch { console.error('\nRun `npx wrangler login` first, then run this again.'); process.exit(1); }

step('Finding the database');
let db, isNew = false;
try {
  db = databases().find((d) => d.name === DB);
  if (!db) {
    console.log('None yet, creating it.');
    run(['d1', 'create', DB]);
    isNew = true;
    db = databases().find((d) => d.name === DB);
  }
} catch (e) {
  console.error('\nCould not list or create the database. If you belong to more than one Cloudflare account, pick one:\n' +
    '  CLOUDFLARE_ACCOUNT_ID=<id shown by `npx wrangler whoami`> npm run go-live');
  process.exit(1);
}
const id = db?.uuid ?? db?.database_id;
if (!id) { console.error('The database was not found after creating it. Check `npx wrangler d1 list`.'); process.exit(1); }
console.log(`Using database ${DB} (${id})`);

for (const file of ['wrangler.jsonc', 'wrangler.offline.jsonc']) {
  const text = readFileSync(file, 'utf8');
  writeFileSync(file, text.replace(/("database_id":\s*")[^"]*(")/, `$1${id}$2`));
}

step('Applying the database schema');
run(['d1', 'migrations', 'apply', DB, '--remote']);

if (isNew) {
  step('Adding five demo codes');
  execFileSync('node', ['scripts/make-codes.mjs', '--sponsor', 'Demo Sponsor', '--count', '5', '--remote', '--out', 'codes-demo.csv'], { stdio: 'inherit' });
}

step('Building the app');
execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });

step('Deploying');
run(['deploy']);

console.log('\nDone. Open the workers.dev address printed above.' + (isNew ? ' Your demo codes are in codes-demo.csv.' : ''));
