#!/usr/bin/env node
// Sets the password for /admin. You type it in when asked; it is stored on Cloudflare as a secret.
import { execFileSync } from 'node:child_process';
import { writeDeployConfig } from './config.mjs';
console.log('Choose a password for the admin area. Type it when asked, then press Enter.\n');
execFileSync('npx', ['wrangler', 'secret', 'put', 'ADMIN_TOKEN', '-c', writeDeployConfig()], { stdio: 'inherit' });
console.log('\nDone. Open /admin on your site and enter that password.');
