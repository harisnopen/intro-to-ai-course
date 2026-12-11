#!/usr/bin/env node
// Switches on sponsor sign-in by email, sent through Resend (resend.com), then redeploys.
//
//   npm run email
//
// You need a Resend account with your own domain verified there, and an API key from it.
// The key is stored as a secret on your Worker and is never written to a file.
import { execFileSync, spawnSync } from 'node:child_process';
import { readLocal, saveLocal, writeDeployConfig } from './config.mjs';
import { ask, secret } from './secret.mjs';

const local = readLocal();
const from = await ask(`Sender, on a domain you verified in Resend, e.g. Intro to AI <hello@yourdomain.com>${local.mailFrom ? ` [${local.mailFrom}]` : ''}: `) || local.mailFrom;
if (!from || !/@[^\s@>]+\.[^\s@>]+/.test(from)) { console.error('A sender address is needed.'); process.exit(1); }
const key = await secret('RESEND_API_KEY', 'Resend');
if (!key) { console.error('An API key is needed.'); process.exit(1); }

saveLocal({ mailFrom: from });
console.log('\n== Storing the key on your Worker');
const put = spawnSync('npx', ['wrangler', 'secret', 'put', 'RESEND_API_KEY', '-c', writeDeployConfig()], { input: key + '\n', stdio: ['pipe', 'inherit', 'inherit'] });
if (put.status !== 0) { console.error('The key could not be stored. Run `npm run go-live` once first, then try again.'); process.exit(1); }

console.log('\n== Redeploying');
execFileSync('node', ['scripts/go-live.mjs'], { stdio: 'inherit' });
console.log('\nEmail sign-in is on. In /admin, edit a sponsor and add their sign-in email. They sign in at /sponsor.');
