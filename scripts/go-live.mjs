#!/usr/bin/env node
// Puts the course online in the Cloudflare account you are logged in to.
//
//   npx wrangler login     (once)
//   npm run go-live
//
// It finds or creates the intro-to-ai database, remembers its id in .deploy.json,
// applies the schema, makes sure three test codes exist and prints them, builds the app and deploys it.
// Safe to run again: it reuses the database and the same test codes.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { saveLocal, writeDeployConfig } from './config.mjs';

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
let db;
try {
  db = databases().find((d) => d.name === DB);
  if (!db) {
    console.log('None yet, creating it.');
    run(['d1', 'create', DB]);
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

saveLocal({ databaseId: id });
const config = writeDeployConfig();   // wrangler.jsonc plus this deployment's own values

step('Applying the database schema');
run(['d1', 'migrations', 'apply', DB, '--remote', '-c', config]);

// Make sure there are always a few test codes, and show them, so you can sign in straight away.
step('Checking your test codes');
const sql = (command) => {
  const out = run(['d1', 'execute', DB, '--remote', '--json', '-c', config, '--command', command], true);
  return JSON.parse(out.slice(out.indexOf('[')))[0]?.results ?? [];
};
let testCodes = [];
try {
  testCodes = sql("SELECT code FROM codes WHERE sponsor_id = 'test' ORDER BY created_at LIMIT 5").map((r) => r.code);
  if (testCodes.length === 0) {
    execFileSync('node', ['scripts/make-codes.mjs', '--sponsor', 'Test', '--count', '3', '--remote', '--out', 'codes-test.csv'], { stdio: 'inherit' });
    testCodes = sql("SELECT code FROM codes WHERE sponsor_id = 'test' ORDER BY created_at LIMIT 5").map((r) => r.code);
  }
  // The test codes belong to the default sponsor (default-sponsor.json): its name and logo are what a learner sees.
  const sponsor = JSON.parse(readFileSync('default-sponsor.json', 'utf8'));
  const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
  if (sponsor.name) sql(`UPDATE sponsors SET name = ${q(sponsor.name)}, logo_url = ${sponsor.logo ? q(sponsor.logo) : 'NULL'} WHERE id = 'test'`);
} catch (e) {
  console.log('Could not read or create test codes: ' + (e.message ?? e).split('\n')[0]);
}

step('Building the app');
execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });

// Nothing goes live if a test fails. To deploy anyway: SKIP_TESTS=1 npm run go-live
if (!process.env.SKIP_TESTS) {
  step('Running the tests');
  try { execFileSync('npm', ['test'], { stdio: 'inherit' }); }
  catch { console.error('\nA test failed, so nothing was deployed. The lines above say which one. Send them to whoever changed the code last.'); process.exit(1); }
}

step('Deploying');
run(['deploy', '-c', config]);

console.log('\nDone. Open the workers.dev address printed above.');
if (testCodes.length) console.log('\nTest codes you can sign in with (each keeps its own progress):\n  ' + testCodes.join('\n  '));
