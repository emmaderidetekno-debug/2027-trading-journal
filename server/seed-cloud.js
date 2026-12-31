// Copy this computer's journal and screenshots to cloud storage (Upstash Redis).
// Use it once after the cloud database is created:
//   UPSTASH_REDIS_REST_URL=... UPSTASH_REDIS_REST_TOKEN=... npm run seed-cloud

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DB_KEY, cloudEnabled, cloudSet, cloudSetUpload } from './store.js';

if (!cloudEnabled) {
  console.error('Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN before running this script.');
  process.exit(1);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dbFile = path.join(ROOT, 'data', 'journal.json');
const uploadDir = path.join(ROOT, 'uploads');

let dbText = null;
try {
  dbText = await fs.readFile(dbFile, 'utf8');
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}

if (dbText !== null) {
  await cloudSet(DB_KEY, dbText);
}

let files = [];
try {
  files = await fs.readdir(uploadDir);
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}

let uploads = 0;
for (const name of files) {
  if (!/\.(png|jpe?g|webp)$/i.test(name)) continue;
  const buffer = await fs.readFile(path.join(uploadDir, name));
  await cloudSetUpload(name, buffer);
  uploads += 1;
}

console.log(`Copied ${dbText === null ? 'no journal file' : 'the journal'} and ${uploads} screenshot(s) to cloud storage.`);
