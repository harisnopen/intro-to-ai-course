// Asks for an API key once and remembers it in the macOS Keychain (the Mac's own password store),
// so later runs do not ask again. The key is never written to a file in this folder.
// On other systems there is no shared safe place, so the key is asked for each time.
//
//   npm run forget-keys   removes the remembered keys
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';

const SERVICE = 'intro-to-ai-course';
const mac = process.platform === 'darwin';

export function ask(question, { hidden = false } = {}) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((resolve) => {
    if (hidden) rl._writeToOutput = (s) => { if (s.includes(question)) process.stdout.write(question); };   // do not echo the key
    rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
  });
}

const remembered = (name) => {
  if (!mac) return '';
  const r = spawnSync('security', ['find-generic-password', '-s', SERVICE, '-a', name, '-w'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : '';
};

/** Removes a remembered key, e.g. after the service refused it. */
export function forget(name) { if (mac) spawnSync('security', ['delete-generic-password', '-s', SERVICE, '-a', name], { stdio: 'ignore' }); }

/** The key from the environment, else the Keychain, else typed in (and then remembered). */
export async function secret(name, label) {
  if (process.env[name]) return process.env[name];
  const saved = remembered(name);
  if (saved) { console.log(`Using the ${label} key remembered in your Keychain.`); return saved; }
  const typed = await ask(`Paste your ${label} API key (it will not be shown), then press Enter: `, { hidden: true });
  if (typed && mac) {
    // -U replaces an older entry. The key is passed to the Mac's own `security` tool and stored nowhere else.
    const r = spawnSync('security', ['add-generic-password', '-U', '-s', SERVICE, '-a', name, '-w', typed], { stdio: 'ignore' });
    if (r.status === 0) console.log('Remembered in your Keychain, so you will not be asked again on this Mac.');
  }
  return typed;
}

// `node scripts/secret.mjs forget`
if (process.argv[1]?.endsWith('secret.mjs') && process.argv[2] === 'forget') {
  for (const name of ['ELEVENLABS_API_KEY', 'RESEND_API_KEY']) forget(name);
  console.log(mac ? 'Remembered keys removed from your Keychain.' : 'Nothing is remembered on this system.');
}
