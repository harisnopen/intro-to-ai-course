#!/usr/bin/env node
// Switches on reminder notifications, then redeploys.
//
//   npm run notifications
//
// It makes the key pair that proves to browsers that a notification comes from your site.
// The public half is saved in .deploy.json; the private half is made here and stored straight away as a
// secret on your Worker. Run it once: making new keys later would silently switch off every learner's reminders.
import { generateKeyPairSync } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { readLocal, saveLocal, writeDeployConfig } from './config.mjs';
import { ask } from './secret.mjs';

const local = readLocal();
if (local.vapidPublic && !process.argv.includes('--new')) {
  console.log('Notification keys already exist. Redeploying with them. (To replace them, add -- --new; learners must then turn reminders on again.)');
} else {
  let contact = local.privacyEmail || local.salesEmail || await ask('An email address push services can reach you at if there is a problem: ');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) { console.error('A real email address is needed.'); process.exit(1); }
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = privateKey.export({ format: 'jwk' });
  const raw = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]);   // the form browsers expect
  saveLocal({ vapidPublic: raw.toString('base64url'), vapidSubject: `mailto:${contact}` });
  const put = spawnSync('npx', ['wrangler', 'secret', 'put', 'VAPID_PRIVATE', '-c', writeDeployConfig()], { input: JSON.stringify(jwk) + '\n', stdio: ['pipe', 'inherit', 'inherit'] });
  if (put.status !== 0) { saveLocal({ vapidPublic: '', vapidSubject: '' }); console.error('The key could not be stored. Run `npm run go-live` once first, then try again.'); process.exit(1); }
  console.log('Keys created and stored.');
}
execFileSync('node', ['scripts/go-live.mjs'], { stdio: 'inherit' });
console.log('\nReminders are on. Learners see "Remind me on this device" on the course home. They are sent once a day at 17:00 UTC.');
