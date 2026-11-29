import crypto from 'node:crypto';

export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 45 * 60 * 1000; // 45 minutes
export const SESSION_COOKIE_NAME = 'pb_owner_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function hashPasscode(passcode, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasscodeHash(passcode, storedHash) {
  if (typeof passcode !== 'string' || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function resolveOwnerPasscodeHash(env = process.env) {
  if (env.OWNER_PASSCODE_HASH && env.OWNER_PASSCODE_HASH.startsWith('scrypt$')) {
    return env.OWNER_PASSCODE_HASH;
  }
  if (env.OWNER_PASSCODE) {
    return hashPasscode(env.OWNER_PASSCODE);
  }
  if (env.NODE_ENV === 'production' || env.VERCEL) {
    // Never fall back to a publicly visible default passcode in production
    return hashPasscode(crypto.randomBytes(32).toString('hex'));
  }
  return hashPasscode('survey-owner-2026');
}

export function signSessionToken(secret, now = Date.now()) {
  const payload = Buffer.from(
    JSON.stringify({ role: 'owner', iat: now, exp: now + SESSION_TTL_MS })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token, secret, now = Date.now()) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;

  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return parsed.role === 'owner' && typeof parsed.exp === 'number' && parsed.exp > now;
  } catch {
    return false;
  }
}

export function parseCookies(cookieHeader = '') {
  const result = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}
