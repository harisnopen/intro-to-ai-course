#!/usr/bin/env node
// Creates a sponsor (if new) and a batch of access codes.
//
//   npm run codes -- --sponsor "Acme Bank" --count 500 [--logo https://...] [--remote] [--out codes.csv]
//
// Writes the codes to a CSV for the sponsor and loads them into D1 (local by default, --remote for production).
import { randomInt } from 'node:crypto';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { writeDeployConfig } from './config.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const sponsor = opt('sponsor');
const count = Number(opt('count', '100'));
const logo = opt('logo', '');
const remote = args.includes('--remote');
if (!sponsor || !Number.isInteger(count) || count < 1 || count > 100000) {
  console.error('Usage: npm run codes -- --sponsor "Company name" --count 500 [--logo URL] [--remote] [--out file.csv]');
  process.exit(1);
}

// No 0/O, 1/I/L: easy to read from a printed card.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const group = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
const codes = new Set();
while (codes.size < count) codes.add(`${group()}-${group()}-${group()}`);

const sponsorId = sponsor.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const batch = new Date().toISOString().slice(0, 10) + '-' + group().toLowerCase();
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

const lines = [`INSERT INTO sponsors (id, name, logo_url, dashboard_token) VALUES (${q(sponsorId)}, ${q(sponsor)}, ${logo ? q(logo) : 'NULL'}, lower(hex(randomblob(16)))) ON CONFLICT (id) DO UPDATE SET name = excluded.name, logo_url = COALESCE(excluded.logo_url, logo_url);`];
const list = [...codes];
for (let i = 0; i < list.length; i += 200) {
  lines.push(`INSERT INTO codes (code, sponsor_id, batch) VALUES ${list.slice(i, i + 200).map((c) => `(${q(c)}, ${q(sponsorId)}, ${q(batch)})`).join(', ')};`);
}

const sqlFile = join(mkdtempSync(join(tmpdir(), 'codes-')), 'codes.sql');
writeFileSync(sqlFile, lines.join('\n'));
const out = opt('out', `codes-${sponsorId}-${batch}.csv`);
writeFileSync(out, 'code\n' + list.join('\n') + '\n');

execFileSync('npx', ['wrangler', 'd1', 'execute', 'intro-to-ai', ...(remote ? ['--remote', '-c', writeDeployConfig()] : ['--local']), '--file', sqlFile, '--yes'], { stdio: 'inherit' });
console.log('\nFirst codes: ' + list.slice(0, 5).join('  '));
console.log(`\n${count} codes for ${sponsor} (batch ${batch}) saved to ${out} and loaded into the ${remote ? 'production' : 'local'} database.`);
