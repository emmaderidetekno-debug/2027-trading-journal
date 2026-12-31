import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.JOURNAL_DATA_DIR ? path.resolve(process.env.JOURNAL_DATA_DIR) : path.resolve(__dirname, '..', 'data');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const CODE_FILE = path.join(DATA_DIR, 'ACCESS-CODE.txt');
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function ensureDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function normalizeCode(code) {
  return String(code ?? '').trim().toUpperCase();
}

export function isValidCode(code) {
  return /^[A-Z0-9_-]{6,64}$/.test(normalizeCode(code));
}

function hashCode(code, salt) {
  return crypto.scryptSync(normalizeCode(code), salt, 64).toString('hex');
}

function generateCode() {
  let out = '';
  for (let i = 0; i < 12; i += 1) {
    if (i === 4 || i === 8) out += '-';
    out += ALPHABET[crypto.randomInt(ALPHABET.length)];
  }
  return `SDX-${out}`;
}

function writeCodeFile(code) {
  ensureDir();
  fs.writeFileSync(
    CODE_FILE,
    [
      "ST. DERRICK'S FX — ACCESS CODE",
      '================================',
      '',
      code,
      '',
      'Type this code on the sign-in screen. Letters are not case sensitive.',
      'Change it any time in Risk Desk → Journal settings → Access code.',
      'Keep this file private. Anyone with the code and the link can open the journal.',
      '',
    ].join('\r\n'),
    'utf8',
  );
}

export function resetAuth(code = null) {
  ensureDir();
  const nextCode = code ? normalizeCode(code) : generateCode();
  if (!isValidCode(nextCode)) {
    throw new Error('Access code must be 6–64 characters: letters, numbers or dashes.');
  }
  const salt = crypto.randomBytes(24).toString('hex');
  const record = {
    salt,
    hash: hashCode(nextCode, salt),
    secret: crypto.randomBytes(48).toString('hex'),
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
  writeCodeFile(nextCode);
  return nextCode;
}

function readAuth() {
  ensureDir();
  if (!fs.existsSync(AUTH_FILE)) {
    resetAuth();
  }
  return JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
}

export function ensureAuth() {
  return readAuth();
}

export function verifyCode(code) {
  const record = readAuth();
  const candidate = Buffer.from(hashCode(code, record.salt), 'hex');
  const expected = Buffer.from(record.hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function setAccessCode(code) {
  resetAuth(code);
  return normalizeCode(code);
}

// A session token names who is signed in: "owner" or "member:<username>".
export function issueToken(subject = 'owner') {
  const record = readAuth();
  const expires = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const body = `${expires}.${Buffer.from(String(subject), 'utf8').toString('base64url')}`;
  const signature = crypto.createHmac('sha256', record.secret).update(body).digest('hex');
  return `${body}.${signature}`;
}

export function getAuthRecord() {
  return readAuth();
}

export function writeAuthRecord(record) {
  ensureDir();
  fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
}

// Returns the signed-in subject ("owner" or "member:<username>") or null.
export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [expiresRaw, subjectRaw, signature] = parts;
  const expires = Number(expiresRaw);
  if (!Number.isFinite(expires) || expires <= Date.now() || !signature || !subjectRaw) return null;
  try {
    const record = readAuth();
    const expected = crypto.createHmac('sha256', record.secret).update(`${expiresRaw}.${subjectRaw}`).digest('hex');
    const a = Buffer.from(signature, 'hex');
    const b = Buffer.from(expected, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return Buffer.from(subjectRaw, 'base64url').toString('utf8') || null;
  } catch {
    return null;
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const code = resetAuth();
  console.log('New access code created:');
  console.log(code);
  console.log(`Saved to ${CODE_FILE}`);
}
