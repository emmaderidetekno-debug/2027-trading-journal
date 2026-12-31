// Cloud storage for the hosted journal (for example on Render's free plan,
// where the local filesystem is erased on every restart).
//
// When UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set, the trade
// database, the sign-in record and the screenshots are kept in Upstash Redis.
// Without those variables the journal uses the local files as before.

const URL_BASE = String(process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
const TOKEN = String(process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();

export const cloudEnabled = Boolean(URL_BASE && TOKEN);

export const DB_KEY = 'sdfx:db';
export const AUTH_KEY = 'sdfx:auth';
const UPLOAD_PREFIX = 'sdfx:upload:';

async function command(args) {
  let response;
  try {
    response = await fetch(`${URL_BASE}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([args]),
    });
  } catch (err) {
    throw new Error(`Cloud storage is not reachable (${err.message}).`);
  }
  if (!response.ok) {
    throw new Error(`Cloud storage refused the request (${response.status}).`);
  }
  const data = await response.json();
  const first = Array.isArray(data) ? data[0] : data;
  if (first && first.error) throw new Error(`Cloud storage error: ${first.error}`);
  return first ? first.result : null;
}

export async function cloudGet(key) {
  const value = await command(['GET', key]);
  return typeof value === 'string' ? value : null;
}

export async function cloudSet(key, value) {
  await command(['SET', key, value]);
}

export async function cloudDel(key) {
  await command(['DEL', key]);
}

export async function cloudSetUpload(filename, buffer) {
  await command(['SET', `${UPLOAD_PREFIX}${filename}`, buffer.toString('base64')]);
}

export async function cloudGetUpload(filename) {
  const value = await command(['GET', `${UPLOAD_PREFIX}${filename}`]);
  if (typeof value !== 'string' || !value) return null;
  const buffer = Buffer.from(value, 'base64');
  return buffer.length ? buffer : null;
}

export async function cloudDelUpload(filename) {
  await command(['DEL', `${UPLOAD_PREFIX}${filename}`]);
}
