#!/usr/bin/env node
// Sets where problem alerts are sent, then redeploys.
//
//   npm run alerts
//
// Paste an "incoming webhook" address from Slack or Discord, or an ntfy topic address.
// It is stored as a secret on your Worker, never in a file. For email alerts instead:
//   npm run email, then npm run set -- alertEmail you@yourcompany.com, then npm run go-live
import { execFileSync, spawnSync } from 'node:child_process';
import { writeDeployConfig } from './config.mjs';
import { ask } from './secret.mjs';

const url = await ask('Paste the webhook address for alerts (it will not be shown), then press Enter: ', { hidden: true });
if (!/^https:\/\/\S+$/.test(url)) { console.error('That does not look like an https address.'); process.exit(1); }
const put = spawnSync('npx', ['wrangler', 'secret', 'put', 'ALERT_WEBHOOK', '-c', writeDeployConfig()], { input: url + '\n', stdio: ['pipe', 'inherit', 'inherit'] });
if (put.status !== 0) { console.error('The address could not be stored. Run `npm run go-live` once first, then try again.'); process.exit(1); }
execFileSync('node', ['scripts/go-live.mjs'], { stdio: 'inherit' });
console.log('\nAlerts are on. Open /admin and press "Send a test alert" to see one arrive.');
