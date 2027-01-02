// Makes the key that opens the dashboards: npm run stats:key. It goes into dashboards/key.js, which git ignores and the build never
// publishes. Only its fingerprint goes into supabase/setup.sql, so run that file in Supabase afterwards. Making a new key locks the old one out.
import { createHash, randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
const root = new URL('../', import.meta.url), file = new URL('dashboards/key.js', root);
const env = parseEnv(await readFile(new URL('.env.local', root), 'utf8')), url = (env.SUPABASE_URL || '').trim().replace(/\/+$/, ''), pub = (env.SUPABASE_PUBLISHABLE_KEY || '').trim();
if (!url || !pub.startsWith('sb_publishable_')) { console.error('Fill in SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in .env.local first.'); process.exit(1); }
if (!process.argv.includes('--new') && await readFile(file).then(() => true, () => false)) { console.error('There is a key already. To replace it: npm run stats:key -- --new'); process.exit(1); }
const key = randomBytes(32).toString('base64url');
await writeFile(file, `// Opens the statistics. Keep it on this computer: do not share it or put it on the site. Made by npm run stats:key.\nwindow.STATS = ${JSON.stringify({ url, pub, key }, null, 2)};\n`, { mode: 0o600 });
await writeFile(new URL('supabase/stats-key.sha256', root), createHash('sha256').update(key).digest('hex') + '\n');
await import('./sql.mjs');
console.log('The key is in dashboards/key.js. Now run supabase/setup.sql in the Supabase SQL Editor.');
