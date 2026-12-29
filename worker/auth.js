// Google OAuth + Telegram Login Widget + HttpOnly session helpers for Cloudflare Workers

const encoder = new TextEncoder();

export const SESSION_COOKIE = 'tf_session';
export const SESSION_TTL_MS = 30 * 24 * 3600 * 1000; // 30 kun

export function randomToken(bytes = 24) {
  const arr = crypto.getRandomValues(new Uint8Array(bytes));
  let s = '';
  for (const b of arr) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(String(value)));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function hmacSha256Raw(keyBytes, message) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

export function parseCookies(request) {
  const header = request.headers.get('cookie') || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function makeSessionCookie(token, maxAgeSec = 30 * 24 * 3600) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSec}`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export async function createSession(env, userId, provider) {
  const raw = randomToken(32);
  const hash = await sha256Hex(raw);
  const nowMs = Date.now();
  await env.DB.prepare(
    'INSERT INTO oauth_sessions (token_hash, user_id, provider, expires_at, created_at) VALUES (?, ?, ?, ?, ?)'
  ).bind(hash, Number(userId), String(provider), nowMs + SESSION_TTL_MS, new Date(nowMs).toISOString()).run();
  return raw;
}

export async function getSessionUser(request, env) {
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE] || '';
  if (!token || token.length < 20) return null;
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT u.* FROM oauth_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  ).bind(hash, Date.now()).first();
  return row || null;
}

export async function destroySession(request, env) {
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE] || '';
  if (!token) return;
  const hash = await sha256Hex(token);
  await env.DB.prepare('DELETE FROM oauth_sessions WHERE token_hash = ?').bind(hash).run();
}

// Telegram Login Widget HMAC-SHA256 verification
export async function verifyTelegramAuth(payload, botToken) {
  if (!payload?.hash || !payload?.id || !botToken) return false;
  const authDate = Number(payload.auth_date || 0);
  if (!authDate || Math.abs(Date.now() / 1000 - authDate) > 86400) return false;

  const dataCheckString = Object.keys(payload)
    .filter(k => k !== 'hash' && payload[k] !== undefined && payload[k] !== null && payload[k] !== '')
    .sort()
    .map(k => `${k}=${payload[k]}`)
    .join('\n');

  const secretKey = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(botToken)));
  const sig = await hmacSha256Raw(secretKey, dataCheckString);
  const computedHex = [...sig].map(b => b.toString(16).padStart(2, '0')).join('');
  return computedHex === String(payload.hash).toLowerCase();
}

export async function verifyGoogleCode(env, code, redirectUri) {
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code'
    })
  });
  if (!tokenRes.ok) throw new Error('Google token almashishda xatolik.');
  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) throw new Error('Google access_token olinmadi.');

  const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { authorization: `Bearer ${tokenData.access_token}` }
  });
  if (!profileRes.ok) throw new Error('Google profil maʼlumotlarini olishda xatolik.');
  return profileRes.json();
}
