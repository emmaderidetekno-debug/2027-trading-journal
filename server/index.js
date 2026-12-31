import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureAuth, getAuthRecord, isValidCode, issueToken, resetAuth, setAccessCode, verifyCode, verifyToken, writeAuthRecord } from './auth.js';
import { makeDemoTrades } from './demo.js';
import { AUTH_KEY, DB_KEY, cloudDelUpload, cloudEnabled, cloudGet, cloudGetUpload, cloudSet, cloudSetUpload } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = process.env.JOURNAL_DATA_DIR ? path.resolve(process.env.JOURNAL_DATA_DIR) : path.join(ROOT, 'data');
const UPLOAD_DIR = process.env.JOURNAL_UPLOAD_DIR ? path.resolve(process.env.JOURNAL_UPLOAD_DIR) : path.join(ROOT, 'uploads');
const DIST_DIR = path.join(ROOT, 'dist');
const DB_FILE = path.join(DATA_DIR, 'journal.json');
const INDEX_FILE = path.join(DIST_DIR, 'index.html');
// Render sets PORT and needs the server to listen on all interfaces.
// Locally, the journal stays on 127.0.0.1 only.
const PORT = Number(process.env.PORT || process.env.JOURNAL_PORT) || 4780;
const HOST = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');

const ALLOWED_CURRENCIES = ['USD', 'EUR', 'GBP', 'KES', 'ZAR', 'NGN', 'GHS', 'INR', 'AED', 'CAD', 'AUD', 'JPY', 'CHF', 'SGD'];
const DEFAULT_SETTINGS = { startingBalance: 10000, currency: 'USD', maxRiskPct: 1.5 };
const DEFAULT_BILLING = { price: 50, currency: 'KES', days: 30, mpesaNumber: '', mpesaName: "ST. DERRICK'S FX" };
const MEMBER_FREE_TRADES = 1;
const MAX_SCREENSHOTS = 4;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const COOKIE_NAME = 'sdfx_session';
const SESSION_DAYS = 30;
const OWNER = 'owner';
const MEMBER_PREFIX = 'member:';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

await fs.mkdir(DATA_DIR, { recursive: true });
await fs.mkdir(UPLOAD_DIR, { recursive: true });

// In cloud mode the sign-in record is kept in cloud storage, so a code change
// made in Risk Desk survives a restart. A fresh server uses JOURNAL_ACCESS_CODE
// as its first access code.
let hadAuth = existsSync(path.join(DATA_DIR, 'auth.json'));
if (cloudEnabled) {
  try {
    const remote = await cloudGet(AUTH_KEY);
    if (remote) {
      writeAuthRecord(JSON.parse(remote));
      hadAuth = true;
    }
  } catch (err) {
    console.warn('Could not read the sign-in record from cloud storage:', err.message);
  }
}
ensureAuth();
const ENV_CODE = process.env.JOURNAL_ACCESS_CODE;
if (ENV_CODE && !hadAuth) {
  if (isValidCode(ENV_CODE)) resetAuth(ENV_CODE);
  else console.warn('JOURNAL_ACCESS_CODE is not valid. Use 6–64 letters, numbers or dashes.');
}
if (cloudEnabled) {
  try {
    await cloudSet(AUTH_KEY, JSON.stringify(getAuthRecord()));
  } catch (err) {
    console.warn('Could not save the sign-in record to cloud storage:', err.message);
  }
}

/* ------------------------------------------------------------------ */
/* Storage                                                             */
/* ------------------------------------------------------------------ */

function emptyDb() {
  return {
    trades: [],
    settings: { ...DEFAULT_SETTINGS },
    members: {},
    payments: [],
    billing: { ...DEFAULT_BILLING },
  };
}

function normalizeDb(parsed) {
  const data = parsed && typeof parsed === 'object' ? parsed : {};
  return {
    trades: Array.isArray(data.trades) ? data.trades : [],
    settings: { ...DEFAULT_SETTINGS, ...(data.settings || {}) },
    members: data.members && typeof data.members === 'object' && !Array.isArray(data.members) ? data.members : {},
    payments: Array.isArray(data.payments) ? data.payments : [],
    billing: { ...DEFAULT_BILLING, ...(data.billing || {}) },
  };
}

async function getDb() {
  try {
    const raw = cloudEnabled ? await cloudGet(DB_KEY) : await fs.readFile(DB_FILE, 'utf8');
    if (raw === null) return emptyDb();
    return normalizeDb(JSON.parse(raw));
  } catch (err) {
    if (err.code === 'ENOENT') return emptyDb();
    throw err;
  }
}

async function saveDb(db) {
  if (cloudEnabled) {
    await cloudSet(DB_KEY, JSON.stringify(db, null, 2));
    return;
  }
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tmp, DB_FILE);
}

let writeChain = Promise.resolve();
function mutateDb(mutator) {
  const run = writeChain.then(async () => {
    const db = await getDb();
    const result = await mutator(db);
    await saveDb(db);
    return result;
  });
  writeChain = run.catch(() => {});
  return run;
}

async function removeUploads(paths) {
  await Promise.all(
    (paths || []).map(async (publicPath) => {
      const name = path.basename(publicPath);
      if (!name || !publicPath.startsWith('/uploads/')) return;
      try {
        if (cloudEnabled) await cloudDelUpload(name);
        else await fs.unlink(path.join(UPLOAD_DIR, name));
      } catch (err) {
        if (err.code !== 'ENOENT') console.warn('Could not remove upload:', err.message);
      }
    }),
  );
}

/* ------------------------------------------------------------------ */
/* Members and billing helpers                                         */
/* ------------------------------------------------------------------ */

const MONTH_MS = 24 * 60 * 60 * 1000;

function normalizeUsername(value) {
  return String(value ?? '').trim().toLowerCase();
}

function isValidUsername(username) {
  return /^[a-z0-9_]{3,20}$/.test(username);
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function safeEqualHex(leftHex, rightHex) {
  const a = Buffer.from(String(leftHex || ''), 'hex');
  const b = Buffer.from(String(rightHex || ''), 'hex');
  return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
}

function memberTrades(member) {
  return Array.isArray(member.trades) ? member.trades : [];
}

function memberActive(member) {
  return Boolean(member.paidUntil) && Date.parse(member.paidUntil) > Date.now();
}

function memberCanAddTrade(member) {
  return memberActive(member) || memberTrades(member).length < MEMBER_FREE_TRADES;
}

function extendPaidUntil(member, days) {
  const current = member.paidUntil ? Date.parse(member.paidUntil) : NaN;
  const start = Math.max(Date.now(), Number.isFinite(current) ? current : 0);
  member.paidUntil = new Date(start + days * MONTH_MS).toISOString();
}

function memberView(member, db) {
  const trades = memberTrades(member);
  const pendingPayment =
    db.payments
      .filter((p) => p.username === member.username && p.status === 'pending')
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0] || null;
  const billing = db.billing;
  return {
    username: member.username,
    createdAt: member.createdAt || null,
    paidUntil: member.paidUntil || null,
    active: memberActive(member),
    tradeCount: trades.length,
    canAddTrade: memberCanAddTrade(member),
    freeTradeUsed: trades.length >= MEMBER_FREE_TRADES,
    billing: {
      price: billing.price,
      currency: billing.currency,
      days: billing.days,
      mpesaNumber: billing.mpesaNumber,
      mpesaName: billing.mpesaName,
    },
    pendingPayment: pendingPayment
      ? { id: pendingPayment.id, code: pendingPayment.code, amount: pendingPayment.amount, currency: pendingPayment.currency, createdAt: pendingPayment.createdAt }
      : null,
  };
}

function ownerMembersView(db) {
  return Object.values(db.members)
    .map((member) => ({
      username: member.username,
      createdAt: member.createdAt || null,
      paidUntil: member.paidUntil || null,
      active: memberActive(member),
      tradeCount: memberTrades(member).length,
    }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

/* ------------------------------------------------------------------ */
/* Validation helpers                                                  */
/* ------------------------------------------------------------------ */

function cleanText(value, max = 2000) {
  return String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
}

function positiveNumber(value, label, { required = false } = {}) {
  if (value === '' || value === null || value === undefined) {
    if (required) throw new HttpError(400, `${label} is required.`);
    return null;
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw new HttpError(400, `${label} must be a number above zero.`);
  return n;
}

function signedNumber(value, label) {
  if (value === '' || value === null || value === undefined) throw new HttpError(400, `${label} is required for a closed trade.`);
  const n = Number(value);
  if (!Number.isFinite(n)) throw new HttpError(400, `${label} must be a number. It can be negative, zero or positive.`);
  return n;
}

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

function normalizeSettings(input, current) {
  const base = { ...DEFAULT_SETTINGS, ...(current || {}) };
  if (!input || typeof input !== 'object') throw new HttpError(400, 'Settings are missing.');
  const balance = Number(input.startingBalance);
  if (!Number.isFinite(balance) || balance <= 0 || balance > 1e12) {
    throw new HttpError(400, 'Starting balance must be a number above zero.');
  }
  const currency = String(input.currency || base.currency).toUpperCase();
  if (!ALLOWED_CURRENCIES.includes(currency)) throw new HttpError(400, 'That currency is not supported.');
  const maxRiskPct = Number(input.maxRiskPct);
  if (!Number.isFinite(maxRiskPct) || maxRiskPct <= 0 || maxRiskPct > 100) {
    throw new HttpError(400, 'Risk per trade must be between 0.1% and 100%.');
  }
  return { startingBalance: balance, currency, maxRiskPct };
}

const IMAGE_DATA_RE = /^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/=\s]+)$/;

async function buildTrade(input, existing = null) {
  if (!input || typeof input !== 'object') throw new HttpError(400, 'Trade data is missing.');

  const pair = cleanText(input.pair, 16).toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z0-9._/-]{2,16}$/.test(pair)) {
    throw new HttpError(400, 'Choose an instrument, or type a symbol with 2–16 letters or numbers.');
  }

  const direction = input.direction === 'short' ? 'short' : input.direction === 'long' ? 'long' : null;
  if (!direction) throw new HttpError(400, 'Direction must be Long or Short.');

  const status = input.status === 'open' ? 'open' : 'closed';
  if (input.status !== 'open' && input.status !== 'closed') throw new HttpError(400, 'Status must be Open or Closed.');

  const date = cleanText(input.date, 10);
  if (!isValidIsoDate(date)) throw new HttpError(400, 'Pick a valid trade date.');

  const entry = positiveNumber(input.entry, 'Entry price', { required: true });
  const stop = positiveNumber(input.stop, 'Stop loss');
  const target = positiveNumber(input.target, 'Take profit');
  const risk = positiveNumber(input.risk, 'Risk amount', { required: status === 'closed' });

  let exit = null;
  let pnl = null;
  if (status === 'closed') {
    exit = positiveNumber(input.exit, 'Exit price', { required: true });
    pnl = signedNumber(input.pnl, 'Profit / loss');
  }

  const confidenceRaw = Number(input.confidence);
  const confidence = Number.isFinite(confidenceRaw) ? Math.min(5, Math.max(1, Math.round(confidenceRaw))) : 3;

  const tags = [];
  if (Array.isArray(input.tags)) {
    for (const tag of input.tags) {
      const text = cleanText(tag, 24);
      if (text && !tags.includes(text)) tags.push(text);
      if (tags.length >= 8) break;
    }
  }

  const existingShots = new Set(existing?.screenshots || []);
  const rawShots = Array.isArray(input.screenshots) ? input.screenshots : [];
  if (rawShots.length > MAX_SCREENSHOTS) throw new HttpError(400, `Attach up to ${MAX_SCREENSHOTS} screenshots.`);

  const screenshots = [];
  const filesToWrite = [];
  for (let i = 0; i < rawShots.length; i += 1) {
    const shot = rawShots[i];
    if (typeof shot !== 'string') throw new HttpError(400, 'One of the screenshots is not valid.');
    if (shot.startsWith('/uploads/')) {
      if (!existingShots.has(shot)) throw new HttpError(400, 'An attached screenshot could not be matched to this trade.');
      screenshots.push(shot);
      continue;
    }
    const match = IMAGE_DATA_RE.exec(shot);
    if (!match) throw new HttpError(400, 'Screenshots must be PNG, JPG or WebP images.');
    const ext = match[1] === 'png' ? 'png' : match[1] === 'webp' ? 'webp' : 'jpg';
    const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    if (!buffer.length) throw new HttpError(400, 'One of the screenshots is empty.');
    if (buffer.length > MAX_IMAGE_BYTES) throw new HttpError(400, 'Each screenshot must be under 6 MB after upload.');
    const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
    screenshots.push(`/uploads/${filename}`);
    filesToWrite.push({ filename, buffer });
  }

  const now = new Date().toISOString();
  const trade = {
    id: existing?.id || crypto.randomUUID(),
    pair,
    direction,
    status,
    date,
    entry,
    stop,
    target,
    exit,
    risk,
    pnl,
    setup: cleanText(input.setup, 40) || 'Other',
    timeframe: cleanText(input.timeframe, 10) || 'M15',
    session: cleanText(input.session, 30) || 'Other',
    confidence,
    mood: cleanText(input.mood, 30) || 'Calm',
    followedPlan: input.followedPlan === true,
    thesis: cleanText(input.thesis, 4000),
    review: cleanText(input.review, 4000),
    tags,
    screenshots,
    sample: existing?.sample === true,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  return { trade, filesToWrite };
}

async function persistNewFiles(files) {
  const written = [];
  try {
    for (const file of files) {
      if (cloudEnabled) await cloudSetUpload(file.filename, file.buffer);
      else await fs.writeFile(path.join(UPLOAD_DIR, file.filename), file.buffer);
      written.push(file.filename);
    }
  } catch (err) {
    await removeUploads(written.map((name) => `/uploads/${name}`));
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* App and auth                                                        */
/* ------------------------------------------------------------------ */

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
app.use(express.json({ limit: '40mb' }));

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

function isHttps(req) {
  return req.headers['x-forwarded-proto'] === 'https' || req.protocol === 'https';
}

function setSessionCookie(req, res, subject) {
  const token = issueToken(subject);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    `Max-Age=${SESSION_DAYS * 24 * 60 * 60}`,
    'SameSite=Lax',
  ];
  if (isHttps(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req, res) {
  const parts = [`${COOKIE_NAME}=`, 'HttpOnly', 'Path=/', 'Max-Age=0', 'SameSite=Lax'];
  if (isHttps(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function sessionSubject(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  return verifyToken(cookies[COOKIE_NAME]);
}

function requireAuth(req, res, next) {
  const subject = sessionSubject(req);
  if (!subject) return res.status(401).json({ error: 'Authentication required.' });
  req.subject = subject;
  return next();
}

function requireOwner(req, res, next) {
  if (req.subject === OWNER) return next();
  return res.status(403).json({ error: 'Only the owner can do that.' });
}

const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;

function clientKey(req) {
  return String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.ip || 'local').split(',')[0].trim();
}

function loginLocked(key) {
  const item = loginAttempts.get(key);
  if (!item) return false;
  if (Date.now() - item.first > LOGIN_WINDOW_MS) {
    loginAttempts.delete(key);
    return false;
  }
  return item.count >= LOGIN_MAX_ATTEMPTS;
}

function recordFailedLogin(key) {
  const item = loginAttempts.get(key);
  if (!item || Date.now() - item.first > LOGIN_WINDOW_MS) {
    loginAttempts.set(key, { count: 1, first: Date.now() });
  } else {
    item.count += 1;
  }
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, app: "ST. DERRICK'S FX", time: new Date().toISOString() });
});

app.get('/api/auth/status', async (req, res, next) => {
  try {
    const subject = sessionSubject(req);
    if (!subject) return res.json({ authenticated: false, role: null, user: null });
    if (subject === OWNER) return res.json({ authenticated: true, role: 'owner', user: null });
    const username = subject.startsWith(MEMBER_PREFIX) ? subject.slice(MEMBER_PREFIX.length) : '';
    const db = await getDb();
    const member = db.members[username];
    if (!member) {
      clearSessionCookie(req, res);
      return res.json({ authenticated: false, role: null, user: null });
    }
    return res.json({ authenticated: true, role: 'member', user: memberView(member, db) });
  } catch (err) {
    return next(err);
  }
});

/* Member sign-up */
app.post('/api/auth/register', async (req, res, next) => {
  try {
    const key = `ip:${clientKey(req)}`;
    if (loginLocked(key)) {
      return res.status(429).json({ error: 'Too many tries. Wait 10 minutes, then try again.' });
    }
    const username = normalizeUsername(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!isValidUsername(username)) {
      recordFailedLogin(key);
      throw new HttpError(400, 'Username must be 3–20 characters: letters, numbers or underscore.');
    }
    if (password.length < 6 || password.length > 72) {
      throw new HttpError(400, 'Password must be 6–72 characters.');
    }
    const db = await mutateDb((state) => {
      if (state.members[username]) throw new HttpError(409, 'That username is taken. Pick another one.');
      const salt = crypto.randomBytes(16).toString('hex');
      state.members[username] = {
        username,
        salt,
        hash: hashPassword(password, salt),
        createdAt: new Date().toISOString(),
        paidUntil: null,
        trades: [],
        settings: { ...DEFAULT_SETTINGS },
      };
      return state;
    });
    setSessionCookie(req, res, `${MEMBER_PREFIX}${username}`);
    return res.status(201).json({ ok: true, role: 'member', user: memberView(db.members[username], db) });
  } catch (err) {
    return next(err);
  }
});

/* Member sign-in */
app.post('/api/auth/login', async (req, res, next) => {
  try {
    const key = `member:${clientKey(req)}`;
    if (loginLocked(key)) {
      return res.status(429).json({ error: 'Too many wrong tries. Wait 10 minutes, then try again.' });
    }
    const username = normalizeUsername(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const db = await getDb();
    const member = username ? db.members[username] : null;
    const ok = member && password && safeEqualHex(hashPassword(password, member.salt), member.hash);
    if (!ok) {
      recordFailedLogin(key);
      return res.status(401).json({ error: 'That username or password is not right.' });
    }
    loginAttempts.delete(key);
    setSessionCookie(req, res, `${MEMBER_PREFIX}${username}`);
    return res.json({ ok: true, role: 'member', user: memberView(member, db) });
  } catch (err) {
    return next(err);
  }
});

/* Owner master sign-in */
app.post('/api/auth/owner', (req, res) => {
  const key = `owner:${clientKey(req)}`;
  if (loginLocked(key)) {
    return res.status(429).json({ error: 'Too many wrong codes. Wait 10 minutes, then try again.' });
  }
  const code = typeof req.body?.code === 'string' ? req.body.code : '';
  if (!verifyCode(code)) {
    recordFailedLogin(key);
    return res.status(401).json({ error: 'That access code is not right. Check it and try again.' });
  }
  loginAttempts.delete(key);
  setSessionCookie(req, res, OWNER);
  return res.json({ ok: true, role: 'owner' });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

/* Everything below this line requires a valid session. */
app.use('/api', requireAuth);

function uploadContentType(name) {
  const ext = path.extname(name).slice(1).toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
}

if (cloudEnabled) {
  app.get('/uploads/:name', requireAuth, async (req, res, next) => {
    try {
      const name = path.basename(req.params.name);
      if (!/^[A-Za-z0-9._-]+$/.test(name)) return res.status(404).json({ error: 'Image not found.' });
      const buffer = await cloudGetUpload(name);
      if (!buffer) return res.status(404).json({ error: 'Image not found.' });
      res.setHeader('Content-Type', uploadContentType(name));
      res.setHeader('Cache-Control', 'private, max-age=2592000, immutable');
      return res.send(buffer);
    } catch (err) {
      return next(err);
    }
  });
} else {
  app.use('/uploads', requireAuth, express.static(UPLOAD_DIR, { fallthrough: true, maxAge: '30d', immutable: true }));
}

/* Owner only: change the master access code */
app.put('/api/auth/code', requireOwner, async (req, res, next) => {
  try {
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    if (!isValidCode(code)) {
      throw new HttpError(400, 'Use 6–64 characters: letters, numbers or dashes.');
    }
    setAccessCode(code);
    if (cloudEnabled) {
      try {
        await cloudSet(AUTH_KEY, JSON.stringify(getAuthRecord()));
      } catch (err) {
        console.warn('Could not save the new access code to cloud storage:', err.message);
      }
    }
    setSessionCookie(req, res, OWNER);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/* Journal state for the signed-in person */
app.get('/api/state', async (req, res, next) => {
  try {
    const db = await getDb();
    if (req.subject === OWNER) {
      return res.json({
        role: 'owner',
        trades: db.trades,
        settings: db.settings,
        owner: {
          memberCount: Object.keys(db.members).length,
          pendingPayments: db.payments.filter((p) => p.status === 'pending').length,
          billing: db.billing,
        },
      });
    }
    const username = req.subject.startsWith(MEMBER_PREFIX) ? req.subject.slice(MEMBER_PREFIX.length) : '';
    const member = db.members[username];
    if (!member) throw new HttpError(401, 'That account no longer exists.');
    return res.json({
      role: 'member',
      trades: memberTrades(member),
      settings: { ...DEFAULT_SETTINGS, ...(member.settings || {}) },
      user: memberView(member, db),
    });
  } catch (err) {
    return next(err);
  }
});

app.put('/api/settings', async (req, res, next) => {
  try {
    const settings = await mutateDb((db) => {
      if (req.subject === OWNER) {
        db.settings = normalizeSettings(req.body, db.settings);
        return db.settings;
      }
      const username = req.subject.slice(MEMBER_PREFIX.length);
      const member = db.members[username];
      if (!member) throw new HttpError(401, 'That account no longer exists.');
      member.settings = normalizeSettings(req.body, { ...DEFAULT_SETTINGS, ...(member.settings || {}) });
      return member.settings;
    });
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

function paywallError(db) {
  const b = db.billing;
  return new HttpError(402, `Your free trade is used. Pay ${b.currency} ${b.price} to keep adding trades.`);
}

/* Create a trade */
app.post('/api/trades', async (req, res, next) => {
  try {
    const isOwner = req.subject === OWNER;
    if (!isOwner) {
      const db = await getDb();
      const member = db.members[req.subject.slice(MEMBER_PREFIX.length)];
      if (!member) throw new HttpError(401, 'That account no longer exists.');
      if (!memberCanAddTrade(member)) throw paywallError(db);
    }
    const { trade, filesToWrite } = await buildTrade(req.body, null);
    await persistNewFiles(filesToWrite);
    try {
      if (isOwner) {
        await mutateDb((db) => {
          db.trades.push(trade);
          return trade;
        });
      } else {
        const username = req.subject.slice(MEMBER_PREFIX.length);
        await mutateDb((db) => {
          const member = db.members[username];
          if (!member) throw new HttpError(401, 'That account no longer exists.');
          if (!memberCanAddTrade(member)) throw paywallError(db);
          member.trades = memberTrades(member);
          member.trades.push(trade);
          return trade;
        });
      }
    } catch (err) {
      await removeUploads(trade.screenshots);
      throw err;
    }
    res.status(201).json({ trade });
  } catch (err) {
    next(err);
  }
});

async function findTrade(req, id) {
  const db = await getDb();
  if (req.subject === OWNER) {
    return { existing: db.trades.find((t) => t.id === id) || null, username: null };
  }
  const username = req.subject.slice(MEMBER_PREFIX.length);
  const member = db.members[username];
  if (!member) throw new HttpError(401, 'That account no longer exists.');
  return { existing: memberTrades(member).find((t) => t.id === id) || null, username };
}

function tradeListMutator(req, username) {
  return (db) => {
    if (req.subject === OWNER) return db.trades;
    const member = db.members[username];
    if (!member) throw new HttpError(401, 'That account no longer exists.');
    member.trades = memberTrades(member);
    return member.trades;
  };
}

app.put('/api/trades/:id', async (req, res, next) => {
  try {
    const { existing, username } = await findTrade(req, req.params.id);
    if (!existing) throw new HttpError(404, 'That trade no longer exists.');
    const { trade, filesToWrite } = await buildTrade(req.body, existing);
    await persistNewFiles(filesToWrite);
    try {
      await mutateDb((db) => {
        const list = tradeListMutator(req, username)(db);
        const index = list.findIndex((t) => t.id === req.params.id);
        if (index === -1) throw new HttpError(404, 'That trade no longer exists.');
        list[index] = trade;
        return trade;
      });
    } catch (err) {
      await removeUploads(trade.screenshots.filter((s) => !existing.screenshots.includes(s)));
      throw err;
    }
    const removed = existing.screenshots.filter((s) => !trade.screenshots.includes(s));
    await removeUploads(removed);
    res.json({ trade });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/trades/:id', async (req, res, next) => {
  try {
    if (!(await findTrade(req, req.params.id)).existing) throw new HttpError(404, 'That trade no longer exists.');
    const removed = await mutateDb((db) => {
      const list = tradeListMutator(req, req.subject === OWNER ? null : req.subject.slice(MEMBER_PREFIX.length))(db);
      const index = list.findIndex((t) => t.id === req.params.id);
      if (index === -1) throw new HttpError(404, 'That trade no longer exists.');
      return list.splice(index, 1)[0];
    });
    await removeUploads(removed.screenshots || []);
    res.json({ ok: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

/* Sample trades are only for the owner's own journal */
app.post('/api/demo', requireOwner, async (req, res, next) => {
  try {
    const db = await mutateDb((state) => {
      if (!state.trades.some((t) => t.sample)) {
        state.trades.push(...makeDemoTrades());
      }
      return state;
    });
    res.json({ role: 'owner', trades: db.trades, settings: db.settings });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/demo', requireOwner, async (req, res, next) => {
  try {
    const removed = await mutateDb((db) => {
      const samples = db.trades.filter((t) => t.sample);
      db.trades = db.trades.filter((t) => !t.sample);
      return samples;
    });
    await removeUploads(removed.flatMap((t) => t.screenshots || []));
    res.json({ ok: true, removed: removed.length });
  } catch (err) {
    next(err);
  }
});

/* ----------------------------- Member payments --------------------------- */

app.post('/api/member/payment', async (req, res, next) => {
  try {
    if (req.subject === OWNER) throw new HttpError(400, 'The owner does not need to pay.');
    const username = req.subject.slice(MEMBER_PREFIX.length);
    const phone = cleanText(req.body?.phone, 24).replace(/[\s-]/g, '');
    const code = cleanText(req.body?.code, 16).toUpperCase().replace(/\s+/g, '');
    if (!/^(\+?254|0)?[17]\d{8}$/.test(phone)) {
      throw new HttpError(400, 'Enter a valid M-Pesa number, for example 0712345678.');
    }
    if (!/^[A-Z0-9]{6,12}$/.test(code)) {
      throw new HttpError(400, 'Enter the M-Pesa code from the SMS, for example SKE4H8J2K9.');
    }
    const payment = await mutateDb((db) => {
      const member = db.members[username];
      if (!member) throw new HttpError(401, 'That account no longer exists.');
      if (db.payments.some((p) => p.username === username && p.status === 'pending')) {
        throw new HttpError(409, 'You already sent a payment. The owner will check it soon.');
      }
      const record = {
        id: crypto.randomUUID(),
        username,
        phone,
        code,
        amount: db.billing.price,
        currency: db.billing.currency,
        days: db.billing.days,
        createdAt: new Date().toISOString(),
        status: 'pending',
        decidedAt: null,
      };
      db.payments.push(record);
      return record;
    });
    res.status(201).json({ payment });
  } catch (err) {
    next(err);
  }
});

/* ----------------------------- Owner screens ----------------------------- */

app.get('/api/owner/members', requireOwner, async (req, res, next) => {
  try {
    const db = await getDb();
    res.json({ members: ownerMembersView(db) });
  } catch (err) {
    next(err);
  }
});

app.get('/api/owner/payments', requireOwner, async (req, res, next) => {
  try {
    const db = await getDb();
    const payments = [...db.payments].sort((a, b) => {
      if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
    res.json({ payments });
  } catch (err) {
    next(err);
  }
});

app.post('/api/owner/payments/:id/approve', requireOwner, async (req, res, next) => {
  try {
    const result = await mutateDb((db) => {
      const payment = db.payments.find((p) => p.id === req.params.id);
      if (!payment) throw new HttpError(404, 'That payment no longer exists.');
      if (payment.status !== 'pending') throw new HttpError(409, 'That payment is already decided.');
      const member = db.members[payment.username];
      if (!member) throw new HttpError(404, 'That member account no longer exists.');
      extendPaidUntil(member, Number(payment.days) || db.billing.days);
      payment.status = 'approved';
      payment.decidedAt = new Date().toISOString();
      return { payment, member: memberView(member, db) };
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.post('/api/owner/payments/:id/reject', requireOwner, async (req, res, next) => {
  try {
    const payment = await mutateDb((db) => {
      const item = db.payments.find((p) => p.id === req.params.id);
      if (!item) throw new HttpError(404, 'That payment no longer exists.');
      if (item.status !== 'pending') throw new HttpError(409, 'That payment is already decided.');
      item.status = 'rejected';
      item.decidedAt = new Date().toISOString();
      return item;
    });
    res.json({ payment });
  } catch (err) {
    next(err);
  }
});

app.post('/api/owner/members/:username/paid', requireOwner, async (req, res, next) => {
  try {
    const member = await mutateDb((db) => {
      const item = db.members[normalizeUsername(req.params.username)];
      if (!item) throw new HttpError(404, 'That member account does not exist.');
      extendPaidUntil(item, db.billing.days);
      return { ...memberView(item, db) };
    });
    res.json({ member });
  } catch (err) {
    next(err);
  }
});

app.put('/api/owner/billing', requireOwner, async (req, res, next) => {
  try {
    const billing = await mutateDb((db) => {
      const price = Number(req.body?.price);
      const days = Number(req.body?.days);
      const mpesaNumber = cleanText(req.body?.mpesaNumber, 24);
      const mpesaName = cleanText(req.body?.mpesaName, 60);
      if (!Number.isFinite(price) || price <= 0 || price > 1e6) throw new HttpError(400, 'Price must be a number above zero.');
      if (!Number.isInteger(days) || days < 1 || days > 366) throw new HttpError(400, 'Days must be a whole number from 1 to 366.');
      if (!/^[0-9+ -]{9,24}$/.test(mpesaNumber)) throw new HttpError(400, 'Enter the M-Pesa number that receives payments.');
      if (!mpesaName) throw new HttpError(400, 'Enter the name shown to members.');
      db.billing = { ...db.billing, price, days, mpesaNumber, mpesaName };
      return db.billing;
    });
    res.json({ billing });
  } catch (err) {
    next(err);
  }
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'That page of the ledger does not exist.' });
});

/* ------------------------------------------------------------------ */
/* Frontend                                                            */
/* ------------------------------------------------------------------ */

app.use(
  express.static(DIST_DIR, {
    index: false,
    setHeaders(res, filePath) {
      if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    },
  }),
);

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (req.path.startsWith('/uploads/')) return res.status(404).json({ error: 'Image not found.' });
  if (!existsSync(INDEX_FILE)) {
    return res.status(503).send('The journal frontend is not built yet. Run "npm run build", then restart.');
  }
  res.setHeader('Cache-Control', 'no-cache');
  return res.sendFile(INDEX_FILE);
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'That upload is too large. Use fewer or smaller screenshots.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'The request could not be read. Try again.' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  return res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server. Try again.' : err.message });
});

const server = app.listen(PORT, HOST, () => {
  console.log('');
  console.log("  ST. DERRICK'S FX — The Trader's Ledger");
  console.log('  ---------------------------------------');
  console.log(`  Local:   http://${HOST}:${PORT}`);
  console.log(`  Storage: ${cloudEnabled ? 'cloud (Upstash Redis)' : DB_FILE}`);
  console.log('  The owner opens the journal with the access code (see data/ACCESS-CODE.txt).');
  console.log('');
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Close the other journal window or set JOURNAL_PORT to a free port.`);
  } else {
    console.error('Server error:', err.message);
  }
  process.exit(1);
});
