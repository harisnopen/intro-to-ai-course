#!/usr/bin/env node
// Saves a setting for your deployment, then run `npm run go-live` to apply it.
//
//   npm run set -- salesEmail hello@yourcompany.com
//   npm run set -- priceNote "From 5 euros per code. Volume discounts from 500 codes."
import { saveLocal } from './config.mjs';
const KEYS = { siteAiCap: 'AI answers the whole site may give per day', siteVoiceCap: 'spoken answers the whole site may give per day', siteTalkCap: 'live conversations the whole site may start per day', salesEmail: 'the contact address on the page for companies', priceNote: 'the pricing line on the page for companies', voiceId: "Mira's ElevenLabs Voice ID", agentId: 'the ElevenLabs agent for live voice conversations', supportAgentId: 'the ElevenLabs agent that answers Help questions', pointline: 'write on to let the help assistant point at the page through Pointline', alertEmail: 'where problem alerts are emailed (needs npm run email)', retentionDays: 'forget learners not seen for this many days, 30 or more', legalName: 'the company that runs the site, for the privacy and terms pages', legalAddress: "that company's postal address", privacyEmail: 'the address for privacy questions', mailFrom: 'the sender of sponsor sign-in emails, e.g. "Intro to AI <hello@yourdomain.com>"' };
const [key, ...rest] = process.argv.slice(2);
const value = rest.join(' ').trim();
if (!KEYS[key] || !value) {
  console.error('Usage: npm run set -- <setting> <value>\n\nSettings:\n' + Object.entries(KEYS).map(([k, d]) => `  ${k}: ${d}`).join('\n'));
  process.exit(1);
}
saveLocal({ [key]: value });
console.log(`Saved ${key}. Run \`npm run go-live\` to put it on the site.`);
