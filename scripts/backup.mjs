#!/usr/bin/env node
// Saves a copy of the live database to the backups/ folder on this computer.
//
//   npm run backup
//
// The file is plain SQL and contains every access code and all progress, so keep it private
// (backups/ is ignored by git). Cloudflare also keeps its own 30-day history of the database
// ("Time Travel"), which can roll it back to any minute: `npx wrangler d1 time-travel restore`.
import { mkdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { writeDeployConfig } from './config.mjs';

mkdirSync('backups', { recursive: true });
const file = `backups/intro-to-ai-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.sql`;
execFileSync('npx', ['wrangler', 'd1', 'export', 'intro-to-ai', '--remote', '--output', file, '-c', writeDeployConfig()], { stdio: 'inherit' });
console.log(`\nSaved ${file} (${Math.round(statSync(file).size / 1024)} KB). Copy it somewhere safe.`);
