import {
  createSession,
  clearSessionCookie,
  destroySession,
  getSessionUser,
  makeSessionCookie,
  randomToken,
  verifyGoogleCode,
  verifyTelegramAuth
} from './auth.js';
import { askUzFPSAI, safeAIKeyRecord } from './ai.js';

const CATEGORIES = ['Matematika', 'Fizika', 'Kimyo', 'Biologiya', 'Tarix', 'Ona tili', 'Ingliz tili', 'Informatika', 'Imtihonga tayyorgarlik', 'Boshqa'];
const GRADES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', 'Boshqa'];
const MAX_PRICE = 10000;
const ALLOWED_PUBLIC_ACTIONS = new Set(['public.home', 'news.list', 'mentors.list', 'mentor.profile', 'market.list', 'materials.view', 'about', 'search', 'profile.resolve', 'media.list', 'media.view', 'broadcast.list', 'branding.get']);
const PUBLIC_R2_PREFIXES = ['avatars/', 'certs/', 'media/', 'brand/'];
const RESERVED_USERNAMES = new Set([
  'teachforward', 'teach', 'forward', 'teach_forward', 'tf',
  'wallet', 'hamyon', 'kashelyok',
  'news', 'thenews', 'yangiliklar', 'rasmiy', 'kanal', 'channel',
  'media', 'muhammadali', 'toshpulatov', 'toshpolatov', 'owner', 'admin',
  'support', 'yordam', 'moderator', 'official', 'bot', 'credits', 'credit',
  'api', 'login', 'logout', 'auth', 'my', 'settings', 'profile', 'chats',
  'market', 'mentors', 'games', 'search', 'progress', 'material', 'uzfps'
]);
const normalizeUsername = v => String(v || '').trim().toLowerCase().replace(/^@+/, '');
const isValidUsername = u => /^[a-z0-9_]{4,20}$/.test(u);
function toYouTubeId(url) {
  const s = String(url || '').trim();
  const m = s.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}
function toYouTubeEmbed(url) {
  const id = toYouTubeId(url);
  return id ? `https://www.youtube.com/embed/${id}` : '';
}
function toYouTubeThumb(url) {
  const id = toYouTubeId(url);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '';
}

const nowIso = () => new Date().toISOString();
const int = v => Math.floor(Number(v) || 0);
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers }
  });
const ok = (data, headers = {}) => json({ ok: true, data }, 200, headers);
const fail = (error, code, status = 200) => json({ ok: false, error: String(error || 'Xatolik'), ...(code ? { code } : {}) }, status);
const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const publicName = u => `${u?.first_name || ''}${u?.show_last_name && u?.last_name ? ' ' + u.last_name : ''}`.trim() || String(u?.name || 'Mentor');
const displayName = u => `${u?.first_name || ''} ${u?.last_name || ''}`.trim() || String(u?.name || 'Foydalanuvchi');

function isOwnerUser(user, env) {
  if (!user) return false;
  const tgMatch = Number(user.tg_id) > 0 && Number(user.tg_id) === Number(env.OWNER_TG_ID || 0);
  const emailMatch = !!env.OWNER_EMAIL && String(user.email || "").toLowerCase() === String(env.OWNER_EMAIL).toLowerCase();
  return tgMatch || emailMatch;
}

async function isAdminUser(user, env) {
  if (!user) return false;
  if (isOwnerUser(user, env)) return true;
  const row = await env.DB.prepare('SELECT user_id FROM extra_admins WHERE user_id = ?').bind(user.id).first();
  return !!row;
}

function safeUser(user, env, isAdmin = false) {
  if (!user) return null;
  return {
    id: user.id,
    tg_id: user.tg_id || null,
    google_linked: !!user.google_id,
    telegram_linked: !!user.tg_id,
    email: user.email || '',
    name: user.name,
    first_name: user.first_name || '',
    last_name: user.last_name || '',
    username: user.username || '',
    username_updated_at: user.username_updated_at || '',
    verified: isOwnerUser(user, env),
    avatar_url: user.avatar_key ? `/api/files/${user.avatar_key}` : '',
    grade: user.grade || '',
    bio: user.bio || '',
    points: Number(user.points || 0),
    mentor_status: user.mentor_status || 'none',
    mentor_rating: Number(user.mentor_rating || 0),
    mentor_votes: Number(user.mentor_votes || 0),
    topics: user.topics || '',
    availability: user.availability || '',
    experience: user.experience || '',
    show_last_name: !!user.show_last_name,
    onboarded: !!user.onboarded,
    notify_bot: user.notify_bot !== 0,
    is_admin: isAdmin,
    is_owner: isOwnerUser(user, env)
  };
}

function pubMentor(u) {
  return {
    id: u.id,
    tg_id: u.tg_id || null,
    name: publicName(u),
    first_name: u.first_name || '',
    last_name: u.show_last_name ? u.last_name || '' : '',
    avatar_url: u.avatar_key ? `/api/files/${u.avatar_key}` : '',
    grade: u.grade || '',
    topics: u.topics || '',
    bio: u.bio || '',
    availability: u.availability || '',
    experience: u.experience || '',
    username: u.username || '',
    mentor_rating: Number(u.mentor_rating || 0),
    mentor_votes: Number(u.mentor_votes || 0)
  };
}

function pubMaterial(m) {
  return {
    id: m.id,
    owner_id: m.owner_id,
    title: m.title,
    subject: m.subject || '',
    category: m.category || '',
    description: m.description || '',
    price: Number(m.price || 0),
    views: Number(m.views || 0),
    purchases: Number(m.purchases || 0),
    status: m.status,
    kind: m.kind || 'text',
    author_type: m.author_type || 'user',
    created_at: m.created_at
  };
}

async function tgSend(env, chatId, text, replyMarkup) {
  if (!env.BOT_TOKEN || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: Number(chatId),
        text,
        parse_mode: 'HTML',
        ...(replyMarkup ? { reply_markup: replyMarkup } : {})
      })
    });
  } catch {}
}

async function hasPurchase(env, userId, materialId) {
  if (!userId) return false;
  const row = await env.DB.prepare('SELECT id FROM purchases WHERE buyer_id = ? AND material_id = ?').bind(userId, materialId).first();
  return !!row;
}

async function getSetting(env, key, def = '') {
  const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first();
  return row ? String(row.value) : def;
}

async function setSetting(env, key, value) {
  await env.DB.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).bind(key, String(value)).run();
}

async function recomputeMentor(env, mentorId) {
  const row = await env.DB.prepare(
    'SELECT COUNT(*) as cnt, AVG(stars) as avg_stars FROM mentor_feedback WHERE mentor_id = ?'
  ).bind(mentorId).first();
  const cnt = Number(row?.cnt || 0);
  const avg = cnt ? Math.round(Number(row.avg_stars || 0) * 100) / 100 : 0;
  await env.DB.prepare('UPDATE users SET mentor_rating = ?, mentor_votes = ? WHERE id = ?').bind(avg, cnt, mentorId).run();
}


// ---------- Verified TeachForward System Chat helpers ----------
async function pushSystemMessage(env, { userId, role = 'user', kind = 'info', title = '', body = '', actions = [] }) {
  try {
    await env.DB.prepare(
      'INSERT INTO system_messages (user_id, role, kind, title, body, actions_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(Number(userId), String(role), String(kind), String(title || '').slice(0, 140), String(body || '').slice(0, 2000), JSON.stringify(actions || []), nowIso()).run();
  } catch {}
}

async function getAdminUsers(env) {
  const owners = [];
  if (env.OWNER_TG_ID) owners.push(env.DB.prepare('SELECT id, tg_id, notify_bot FROM users WHERE tg_id = ?').bind(Number(env.OWNER_TG_ID)).first());
  if (env.OWNER_EMAIL) owners.push(env.DB.prepare('SELECT id, tg_id, notify_bot FROM users WHERE LOWER(email) = LOWER(?)').bind(String(env.OWNER_EMAIL)).first());
  const extras = await env.DB.prepare('SELECT u.id, u.tg_id, u.notify_bot FROM extra_admins e JOIN users u ON u.id = e.user_id').all();
  const seen = new Map();
  for (const r of [...(await Promise.all(owners)), ...(extras.results || [])]) {
    if (r?.id && !seen.has(r.id)) seen.set(r.id, r);
  }
  return [...seen.values()];
}

async function notifyAdminsSystem(env, { kind, title, body, actions = [], tgText = '' }) {
  const admins = await getAdminUsers(env);
  for (const a of admins) {
    await pushSystemMessage(env, { userId: a.id, role: 'admin', kind, title, body, actions });
    if (tgText && a.tg_id && a.notify_bot !== 0) {
      await tgSend(env, a.tg_id, tgText, {
        inline_keyboard: [[{ text: '✅ TeachForward chatida ko‘rish', url: `${env.APP_URL}/chats/teachforward_sys` }]]
      });
    }
  }
}

async function applyDecision(env, type, targetId, approve) {
  const status = approve ? 'approved' : 'rejected';
  if (type === 'mentor') {
    const u = await env.DB.prepare('SELECT id, tg_id, notify_bot, first_name, name FROM users WHERE id = ?').bind(targetId).first();
    if (!u) return { ok: false, message: 'Foydalanuvchi topilmadi.' };
    await env.DB.prepare('UPDATE users SET mentor_status = ? WHERE id = ?').bind(status, targetId).run();
    await pushSystemMessage(env, {
      userId: u.id,
      role: 'mentor',
      kind: 'mentor_decision',
      title: approve ? 'Mentor arizangiz tasdiqlandi!' : 'Mentor arizangiz rad etildi',
      body: approve
        ? 'Tabriklaymiz! Endi pullik materiallar joylash, o‘quvchilar so‘rovlarini qabul qilish va sertifikat qo‘shish huquqiga egasiz.'
        : 'Arizangiz hozircha rad etildi. Profil va fanlaringizni to‘ldirib qayta yuborishingiz mumkin.',
      actions: [{ label: approve ? 'Marketni ochish' : 'Profilni tahrirlash', type: 'navigate', tab: approve ? 'market' : 'profile' }]
    });
    if (u.tg_id && u.notify_bot !== 0) {
      await tgSend(env, u.tg_id, approve ? '🎉 Mentor arizangiz tasdiqlandi!' : 'Mentor arizangiz rad etildi.');
    }
    return { ok: true, message: approve ? 'Mentor tasdiqlandi.' : 'Mentor rad etildi.' };
  }
  if (type === 'mat') {
    const m = await env.DB.prepare('SELECT id, owner_id, title FROM materials WHERE id = ?').bind(targetId).first();
    if (!m) return { ok: false, message: 'Material topilmadi.' };
    await env.DB.prepare('UPDATE materials SET status = ? WHERE id = ?').bind(status, targetId).run();
    await pushSystemMessage(env, {
      userId: m.owner_id,
      role: 'mentor',
      kind: 'material_decision',
      title: approve ? 'Materialingiz tasdiqlandi' : 'Materialingiz rad etildi',
      body: `“${m.title}” materiali ${approve ? 'moderatsiyadan o‘tdi va Market’da ko‘rinadi.' : 'hozircha rad etildi. Tahrirlab qayta yuborishingiz mumkin.'}`,
      actions: [{ label: 'Materialni ochish', type: 'navigate', tab: 'material', id: m.id }]
    });
    return { ok: true, message: approve ? 'Material tasdiqlandi.' : 'Material rad etildi.' };
  }
  return { ok: false, message: 'Noma’lum tur.' };
}

// ---------- OAuth routes ----------
async function handleAuthRoutes(request, env, url) {
  const path = url.pathname;
  const appUrl = (env.APP_URL || url.origin).replace(/\/+$/, '');

  if (path === '/api/auth/me') {
    const user = await getSessionUser(request, env);
    if (!user) return ok({ user: null, bot_username: env.BOT_USERNAME || '' });
    if (user.is_banned) return ok({ user: null, banned: true });
    const admin = await isAdminUser(user, env);
    return ok({ user: safeUser(user, env, admin), bot_username: env.BOT_USERNAME || '' });
  }

  if (path === '/api/auth/logout' && request.method === 'POST') {
    await destroySession(request, env);
    return ok({ message: 'Chiqildi.' }, { 'set-cookie': clearSessionCookie() });
  }

  if (path === '/api/auth/google' || path === '/api/auth/link/google') {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      return json({ ok: false, error: 'Google OAuth hali sozlanmagan.' }, 503);
    }
    const mode = path.includes('/link/') ? 'link' : 'login';
    const currentUser = mode === 'link' ? await getSessionUser(request, env) : null;
    if (mode === 'link' && !currentUser) return json({ ok: false, error: 'Avval tizimga kiring.' }, 401);

    const state = randomToken(18);
    const returnTo = url.searchParams.get('return_to') || '/';
    await env.DB.prepare(
      'INSERT INTO oauth_states (state, provider, mode, user_id, return_to, expires_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(state, 'google', mode, currentUser?.id || null, returnTo.startsWith('/') ? returnTo : '/', Date.now() + 10 * 60 * 1000).run();

    const redirectUri = `${appUrl}/api/auth/google/callback`;
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('prompt', 'select_account');
    return Response.redirect(authUrl.toString(), 302);
  }

  if (path === '/api/auth/google/callback') {
    const code = url.searchParams.get('code') || '';
    const state = url.searchParams.get('state') || '';
    if (!code || !state) return Response.redirect(`${appUrl}/?auth_error=google_missing_code`, 302);

    const stateRow = await env.DB.prepare(
      'SELECT * FROM oauth_states WHERE state = ? AND provider = ? AND expires_at > ?'
    ).bind(state, 'google', Date.now()).first();
    if (!stateRow) return Response.redirect(`${appUrl}/?auth_error=invalid_state`, 302);
    await env.DB.prepare('DELETE FROM oauth_states WHERE state = ?').bind(state).run();

    try {
      const profile = await verifyGoogleCode(env, code, `${appUrl}/api/auth/google/callback`);
      const googleId = String(profile.sub || '');
      const email = String(profile.email || '').toLowerCase();
      if (!googleId) throw new Error('Google ID topilmadi');

      if (stateRow.mode === 'link' && stateRow.user_id) {
        const conflict = await env.DB.prepare('SELECT id FROM users WHERE google_id = ? AND id != ?').bind(googleId, stateRow.user_id).first();
        if (conflict) return Response.redirect(`${appUrl}/settings?auth_error=google_already_linked`, 302);
        await env.DB.prepare('UPDATE users SET google_id = ?, email = ? WHERE id = ?').bind(googleId, email, stateRow.user_id).run();
        return Response.redirect(`${appUrl}/settings?linked=google`, 302);
      }

      let user = await env.DB.prepare('SELECT * FROM users WHERE google_id = ?').bind(googleId).first();
      if (!user && email) {
        user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
        if (user) {
          await env.DB.prepare('UPDATE users SET google_id = ? WHERE id = ?').bind(googleId, user.id).run();
        }
      }
      if (!user) {
        const firstName = str(profile.given_name || profile.name || 'Foydalanuvchi', 64);
        const lastName = str(profile.family_name || '', 64);
        const fullName = `${firstName} ${lastName}`.trim().slice(0, 130);
        const res = await env.DB.prepare(
          'INSERT INTO users (google_id, email, name, first_name, last_name, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        ).bind(googleId, email, fullName, firstName, lastName, nowIso()).run();
        const autoUname = `user${1000 + Number(res.meta.last_row_id)}`;
        await env.DB.prepare('UPDATE users SET username = ? WHERE id = ?').bind(autoUname, res.meta.last_row_id).run();
        user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(res.meta.last_row_id).first();
      }
      if (user.is_banned) return Response.redirect(`${appUrl}/?auth_error=banned`, 302);

      const sessionToken = await createSession(env, user.id, 'google');
      return new Response(null, {
        status: 302,
        headers: {
          location: `${appUrl}${stateRow.return_to || '/'}`,
          'set-cookie': makeSessionCookie(sessionToken)
        }
      });
    } catch {
      return Response.redirect(`${appUrl}/?auth_error=google_failed`, 302);
    }
  }

  if ((path === '/api/auth/telegram' || path === '/api/auth/link/telegram') && request.method === 'POST') {
    const body = await request.json().catch(() => ({}));
    if (!env.BOT_TOKEN) return fail('Telegram bot token sozlanmagan.');
    const valid = await verifyTelegramAuth(body, env.BOT_TOKEN);
    if (!valid) return fail('Telegram maʼlumotlarini tasdiqlab bo‘lmadi.', 'TG_INVALID');

    const tgId = Number(body.id);
    const firstName = str(body.first_name || 'Foydalanuvchi', 64);
    const lastName = str(body.last_name || '', 64);
    const username = str(body.username || '', 64);
    const fullName = `${firstName} ${lastName}`.trim().slice(0, 130);

    if (path.includes('/link/')) {
      const current = await getSessionUser(request, env);
      if (!current) return fail('Avval tizimga kiring.', 'AUTH_REQUIRED');
      const conflict = await env.DB.prepare('SELECT id FROM users WHERE tg_id = ? AND id != ?').bind(tgId, current.id).first();
      if (conflict) return fail('Bu Telegram akkaunti boshqa profilga ulangan.');
      await env.DB.prepare('UPDATE users SET tg_id = ?, username = ? WHERE id = ?').bind(tgId, username, current.id).run();
      const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(current.id).first();
      return ok({ message: 'Telegram akkaunti muvaffaqiyatli ulandi!', user: safeUser(updated, env, await isAdminUser(updated, env)) });
    }

    let user = await env.DB.prepare('SELECT * FROM users WHERE tg_id = ?').bind(tgId).first();
    if (!user) {
      const res = await env.DB.prepare(
        'INSERT INTO users (tg_id, name, first_name, last_name, username, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).bind(tgId, fullName, firstName, lastName, '', nowIso()).run();
      const autoUname = `user${1000 + Number(res.meta.last_row_id)}`;
      await env.DB.prepare('UPDATE users SET username = ? WHERE id = ?').bind(autoUname, res.meta.last_row_id).run();
      user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(res.meta.last_row_id).first();
    } else if (!user.username) {
      const autoUname = `user${1000 + Number(user.id)}`;
      await env.DB.prepare('UPDATE users SET username = ? WHERE id = ?').bind(autoUname, user.id).run();
      user.username = autoUname;
    }
    if (user.is_banned) return fail('Hisobingiz vaqtincha cheklangan.', 'BANNED');

    const sessionToken = await createSession(env, user.id, 'telegram');
    return ok(
      { user: safeUser(user, env, await isAdminUser(user, env)) },
      { 'set-cookie': makeSessionCookie(sessionToken) }
    );
  }

  return null;
}

// ---------- R2 file upload & gated serve ----------
async function handleFileRoutes(request, env, url) {
  const path = url.pathname;

  if (path === '/api/files/upload' && request.method === 'POST') {
    const user = await getSessionUser(request, env);
    if (!user || user.is_banned) return fail('Avval tizimga kiring.', 'AUTH_REQUIRED', 401);
    const form = await request.formData();
    const file = form.get('file');
    const folder = str(form.get('folder') || 'uploads', 24);
    if (!file || typeof file === 'string') return fail('Fayl tanlanmagan.');
    const allowedFolders = new Set(['avatars', 'certs', 'chats', 'materials', 'media', 'brand']);
    const safeFolder = allowedFolders.has(folder) ? folder : 'uploads';
    if (safeFolder === 'materials' && user.mentor_status !== 'approved' && !(await isAdminUser(user, env))) {
      return fail('Material yuklash uchun tasdiqlangan mentor bo‘lishingiz kerak.', 'FORBIDDEN', 403);
    }
    if (safeFolder === 'media' && !(await isAdminUser(user, env))) {
      return fail('Media yuklash faqat admin va owner uchun.', 'FORBIDDEN', 403);
    }
    if (safeFolder === 'brand' && !isOwnerUser(user, env)) {
      return fail('Brend rasmlarini yuklash faqat Owner uchun.', 'FORBIDDEN', 403);
    }
    const maxBytes = (safeFolder === 'materials' || safeFolder === 'media') ? 25 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) return fail(`Fayl hajmi ${Math.round(maxBytes / 1048576)} MB dan oshmasin.`);

    const ext = (file.name.split('.').pop() || 'bin').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'bin';
    const key = `${safeFolder}/${user.id}/${Date.now()}_${randomToken(6)}.${ext}`;
    await env.FILES.put(key, file.stream(), {
      httpMetadata: { contentType: file.type || 'application/octet-stream' }
    });
    return ok({
      key,
      url: `/api/files/${key}`,
      file_name: file.name.slice(0, 180),
      mime_type: file.type || 'application/octet-stream',
      file_size: file.size
    });
  }

  if (path.startsWith('/api/files/') && request.method === 'GET') {
    const key = decodeURIComponent(path.slice('/api/files/'.length));
    if (!key || key.includes('..')) return new Response('Not found', { status: 404 });

    const isPublic = PUBLIC_R2_PREFIXES.some(p => key.startsWith(p));
    if (!isPublic) {
      const user = await getSessionUser(request, env);
      if (!user || user.is_banned) return new Response('Unauthorized', { status: 401 });
      const admin = await isAdminUser(user, env);
      if (key.startsWith('materials/') && !admin) {
        const mf = await env.DB.prepare('SELECT material_id FROM material_files WHERE r2_key = ?').bind(key).first();
        if (!mf) return new Response('Forbidden', { status: 403 });
        const mat = await env.DB.prepare('SELECT owner_id, price, status FROM materials WHERE id = ?').bind(mf.material_id).first();
        if (!mat || (mat.status !== 'approved' && mat.owner_id !== user.id)) return new Response('Not found', { status: 404 });
        const allowed = mat.owner_id === user.id || Number(mat.price) === 0 || (await hasPurchase(env, user.id, mf.material_id));
        if (!allowed) return new Response('Payment required', { status: 402 });
      }
      if (key.startsWith('chats/') && !admin) {
        const msg = await env.DB.prepare('SELECT sender_id, recipient_id FROM chat_messages WHERE image_key = ?').bind(key).first();
        if (!msg || (msg.sender_id !== user.id && msg.recipient_id !== user.id)) return new Response('Forbidden', { status: 403 });
      }
    }

    const rangeHeader = request.headers.get('range');
    if (rangeHeader) {
      const m = rangeHeader.match(/bytes=(\d+)-(\d*)/);
      if (m) {
        const start = Number(m[1]);
        const end = m[2] ? Number(m[2]) : undefined;
        const head = await env.FILES.head(key);
        if (!head) return new Response('Not found', { status: 404 });
        const total = head.size;
        const last = end !== undefined ? Math.min(end, total - 1) : total - 1;
        if (start >= total || start > last) return new Response('Range Not Satisfiable', { status: 416 });
        const obj = await env.FILES.get(key, { range: { offset: start, length: last - start + 1 } });
        if (!obj) return new Response('Not found', { status: 404 });
        const headers = new Headers();
        obj.writeHttpMetadata(headers);
        headers.set('etag', obj.httpEtag);
        headers.set('accept-ranges', 'bytes');
        headers.set('content-range', `bytes ${start}-${last}/${total}`);
        headers.set('content-length', String(last - start + 1));
        headers.set('cache-control', isPublic ? 'public, max-age=31536000, immutable' : 'private, max-age=3600');
        return new Response(obj.body, { status: 206, headers });
      }
    }
    const obj = await env.FILES.get(key);
    if (!obj) return new Response('Not found', { status: 404 });
    const headers = new Headers();
    obj.writeHttpMetadata(headers);
    headers.set('etag', obj.httpEtag);
    headers.set('accept-ranges', 'bytes');
    headers.set('content-length', String(obj.size));
    headers.set('cache-control', isPublic ? 'public, max-age=31536000, immutable' : 'private, max-age=3600');
    return new Response(obj.body, { headers });
  }

  return null;
}

// ---------- Main RPC API ----------
async function handleApi(request, env) {
  const input = await request.json().catch(() => ({}));
  const action = String(input.action || 'public.home');
  const user = await getSessionUser(request, env);
  if (user?.is_banned) return fail('Hisobingiz vaqtincha cheklangan.', 'BANNED', 403);

  const admin = user ? await isAdminUser(user, env) : false;
  const owner = user ? isOwnerUser(user, env) : false;

  if (!user && !ALLOWED_PUBLIC_ACTIONS.has(action)) {
    return fail('Davom etish uchun Telegram yoki Google orqali kiring.', 'AUTH_REQUIRED', 401);
  }
  if (user && !user.onboarded && !['dashboard', 'profile.onboard', 'public.home', 'news.list', 'about'].includes(action)) {
    return fail('Avval ism, familiya va sinfingizni kiriting.', 'ONBOARD');
  }

  // Public & Shared
  if (action === 'public.home') {
    const [latest, mentors, news] = await Promise.all([
      env.DB.prepare("SELECT * FROM materials WHERE status = 'approved' ORDER BY id DESC LIMIT 6").all(),
      env.DB.prepare("SELECT * FROM users WHERE mentor_status = 'approved' AND is_banned = 0 ORDER BY mentor_rating DESC LIMIT 6").all(),
      env.DB.prepare('SELECT id, text, created_at FROM broadcast_log ORDER BY id DESC LIMIT 5').all()
    ]);
    return ok({
      categories: CATEGORIES,
      grades: GRADES,
      latestMaterials: (latest.results || []).map(pubMaterial),
      topMentors: (mentors.results || []).map(pubMentor),
      latestNews: news.results || []
    });
  }

  if (action === 'about') return ok({ extra: await getSetting(env, 'about_extra', '') });

  if (action === 'news.list') {
    const { results } = await env.DB.prepare('SELECT id, text, sent, created_at FROM broadcast_log ORDER BY id DESC LIMIT 50').all();
    return ok((results || []).filter(x => String(x.text || '').trim()));
  }

  if (action === 'dashboard') {
    const uid = user.id;
    const [mats, sess, reqs, refs, top, certs, latest] = await Promise.all([
      env.DB.prepare('SELECT COUNT(*) as c FROM materials WHERE owner_id = ?').bind(uid).first(),
      env.DB.prepare('SELECT COUNT(*) as c FROM sessions WHERE student_id = ? OR mentor_id = ?').bind(uid, uid).first(),
      env.DB.prepare('SELECT COUNT(*) as c FROM help_requests WHERE student_id = ?').bind(uid).first(),
      env.DB.prepare('SELECT COUNT(*) as c FROM referrals WHERE referrer_id = ?').bind(uid).first(),
      env.DB.prepare('SELECT id, first_name, points, mentor_rating FROM users WHERE is_banned = 0 ORDER BY points DESC LIMIT 10').all(),
      env.DB.prepare('SELECT * FROM certificates WHERE owner_id = ? ORDER BY id DESC').bind(uid).all(),
      env.DB.prepare("SELECT * FROM materials WHERE status = 'approved' ORDER BY id DESC LIMIT 8").all()
    ]);
    return ok({
      user: safeUser(user, env, admin),
      is_admin: admin,
      is_owner: owner,
      stats: { materials: mats?.c || 0, sessions: sess?.c || 0, requests: reqs?.c || 0, referrals: refs?.c || 0 },
      leaderboard: top.results || [],
      categories: CATEGORIES,
      grades: GRADES,
      certificates: (certs.results || []).map(c => ({ ...c, image_url: c.image_key ? `/api/files/${c.image_key}` : c.image_url })),
      latestMaterials: (latest.results || []).map(pubMaterial)
    });
  }

  if (action === 'branding.get') {
    const [ogKey, accounts] = await Promise.all([
      getSetting(env, 'og_image_key', ''),
      env.DB.prepare('SELECT slug, display_name, primary_username, avatar_key, avatar_color FROM official_accounts').all()
    ]);
    const official = {};
    for (const a of accounts.results || []) {
      official[a.slug] = { ...a, avatar_url: a.avatar_key ? `/api/files/${a.avatar_key}` : '' };
    }
    return ok({ og_image_key: ogKey, og_image_url: ogKey ? `/api/files/${ogKey}` : '', official });
  }

  if (action === 'owner.branding.save') {
    if (!owner) return fail('Faqat Owner uchun.', 'FORBIDDEN', 403);
    if (input.og_image_key !== undefined) {
      const k = str(input.og_image_key, 260);
      if (k && !k.startsWith('brand/')) return fail('Brend rasmi kaliti noto‘g‘ri.');
      await setSetting(env, 'og_image_key', k);
    }
    if (input.slug && input.avatar_key !== undefined) {
      const slug = str(input.slug, 40);
      const k = str(input.avatar_key, 260);
      if (k && !k.startsWith('brand/')) return fail('Avatar kaliti noto‘g‘ri.');
      await env.DB.prepare('UPDATE official_accounts SET avatar_key = ? WHERE slug = ?').bind(k, slug).run();
    }
    return ok({ message: 'Brending rasmi saqlandi!' });
  }

  if (action === 'profile.resolve') {
    const uname = normalizeUsername(input.username);
    if (!uname) return fail('Username kiriting.');
    const alias = await env.DB.prepare('SELECT * FROM username_aliases WHERE alias = ?').bind(uname).first();
    if (alias) {
      if (alias.target_type === 'official') {
        const oa = await env.DB.prepare('SELECT * FROM official_accounts WHERE slug = ?').bind(alias.target_id).first();
        if (oa) {
          const aliases = await env.DB.prepare("SELECT alias FROM username_aliases WHERE target_type = 'official' AND target_id = ?").bind(oa.slug).all();
          return ok({
            type: 'official',
            slug: oa.slug,
            name: oa.display_name,
            username: oa.primary_username,
            aliases: (aliases.results || []).map(a => a.alias),
            verified: true,
            verified_type: oa.verified_type,
            description: oa.description,
            avatar_color: oa.avatar_color,
            avatar_url: oa.avatar_key ? `/api/files/${oa.avatar_key}` : ''
          });
        }
      }
      if (alias.target_type === 'owner') {
        const oUser = (env.OWNER_TG_ID
          ? await env.DB.prepare('SELECT * FROM users WHERE tg_id = ?').bind(Number(env.OWNER_TG_ID)).first()
          : null) || (env.OWNER_EMAIL
          ? await env.DB.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').bind(String(env.OWNER_EMAIL)).first()
          : null);
        if (oUser) {
          return ok({
            type: 'owner',
            id: oUser.id,
            name: displayName(oUser) || 'Muhammadali',
            username: 'muhammadali',
            aliases: ['muhammadali', 'toshpulatov', 'toshpolatov', 'owner', 'admin'],
            avatar_url: oUser.avatar_key ? `/api/files/${oUser.avatar_key}` : '',
            bio: oUser.bio || 'TeachForward asoschisi.',
            verified: true,
            is_owner: true
          });
        }
      }
    }
    const found = await env.DB.prepare('SELECT * FROM users WHERE LOWER(username) = ? AND is_banned = 0').bind(uname).first();
    if (!found) return fail('Bunday @username topilmadi.');
    return ok({
      type: 'user',
      id: found.id,
      name: found.mentor_status === 'approved' ? publicName(found) : displayName(found),
      username: found.username,
      avatar_url: found.avatar_key ? `/api/files/${found.avatar_key}` : '',
      bio: found.bio || '',
      grade: found.grade || '',
      mentor_status: found.mentor_status || 'none',
      mentor_rating: Number(found.mentor_rating || 0),
      mentor_votes: Number(found.mentor_votes || 0),
      verified: isOwnerUser(found, env)
    });
  }

  // Media ✓ (@media) — public list & view
  if (action === 'media.list') {
    const kind = str(input.kind, 20);
    const { results } = kind && kind !== 'all'
      ? await env.DB.prepare("SELECT id, title, description, kind, source_type, r2_key, external_url, file_name, mime_type, file_size, category, views, status, created_at FROM media_items WHERE status = 'published' AND kind = ? ORDER BY id DESC LIMIT 60").bind(kind).all()
      : await env.DB.prepare("SELECT id, title, description, kind, source_type, r2_key, external_url, file_name, mime_type, file_size, category, views, status, created_at FROM media_items WHERE status = 'published' ORDER BY id DESC LIMIT 60").all();
    return ok((results || []).map(m => ({
      ...m,
      author_name: 'Media',
      author_username: 'media',
      author_verified: true,
      file_url: m.r2_key ? `/api/files/${m.r2_key}` : '',
      embed_url: m.source_type === 'youtube' ? toYouTubeEmbed(m.external_url) : '',
      thumbnail_url: m.source_type === 'youtube' ? toYouTubeThumb(m.external_url) : ''
    })));
  }

  if (action === 'media.view') {
    const mid = int(input.id);
    const m = await env.DB.prepare("SELECT id, title, description, kind, source_type, r2_key, external_url, file_name, mime_type, file_size, category, views, status, created_at FROM media_items WHERE id = ? AND status = 'published'").bind(mid).first();
    if (!m) return fail('Media topilmadi.');
    try { await env.DB.prepare('UPDATE media_items SET views = views + 1 WHERE id = ?').bind(mid).run(); } catch {}
    return ok({
      ...m,
      views: Number(m.views || 0) + 1,
      author_name: 'Media',
      author_username: 'media',
      author_verified: true,
      file_url: m.r2_key ? `/api/files/${m.r2_key}` : '',
      embed_url: m.source_type === 'youtube' ? toYouTubeEmbed(m.external_url) : '',
      thumbnail_url: m.source_type === 'youtube' ? toYouTubeThumb(m.external_url) : ''
    });
  }

  // Broadcasts (Rasmiy kanal ✓ / @news)
  if (action === 'broadcast.list') {
    const roles = ['all'];
    if (user) {
      roles.push('student');
      if (user.mentor_status === 'approved') roles.push('mentor');
      if (admin) roles.push('admin');
    }
    const ph = roles.map(() => '?').join(',');
    const { results } = await env.DB.prepare(`SELECT * FROM broadcasts WHERE target_role IN (${ph}) ORDER BY id DESC LIMIT 60`).bind(...roles).all();
    const list = results || [];
    if (user && list.length) {
      const topId = Number(list[0].id || 0);
      await env.DB.prepare(
        'INSERT INTO broadcast_reads (user_id, last_read_id, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET last_read_id = MAX(last_read_id, excluded.last_read_id), updated_at = excluded.updated_at'
      ).bind(user.id, topId, nowIso()).run();
    }
    return ok(list);
  }

  // User's unique @username update (30-day cooldown)
  if (action === 'profile.username') {
    const uname = normalizeUsername(input.username);
    if (!isValidUsername(uname)) return fail('Username 4–20 ta kichik lotin harfi, raqam yoki _ dan iborat bo‘lsin.');
    if (!owner && RESERVED_USERNAMES.has(uname)) return fail('Bu @username rasmiy tizim uchun band qilingan.');
    const aliasHit = await env.DB.prepare('SELECT target_type FROM username_aliases WHERE alias = ?').bind(uname).first();
    if (aliasHit && !(owner && aliasHit.target_type === 'owner')) return fail('Bu @username band qilingan.');
    const taken = await env.DB.prepare('SELECT id FROM users WHERE LOWER(username) = ? AND id != ?').bind(uname, user.id).first();
    if (taken) return fail('Bu @username boshqa foydalanuvchiga tegishli.');
    if (!owner && user.username && user.username_updated_at) {
      const lastMs = Date.parse(user.username_updated_at) || 0;
      const diffDays = (Date.now() - lastMs) / 86400000;
      if (diffDays < 30 && normalizeUsername(user.username) !== uname) {
        return fail(`@username ni 30 kunda 1 marta o‘zgartirish mumkin (${Math.ceil(30 - diffDays)} kun qoldi).`);
      }
    }
    await env.DB.prepare('UPDATE users SET username = ?, username_updated_at = ? WHERE id = ?').bind(uname, nowIso(), user.id).run();
    const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first();
    return ok({ message: `@${uname} saqlandi!`, user: safeUser(updated, env, admin) });
  }

  if (action === 'profile.onboard' || action === 'profile.update') {
    const onboard = action === 'profile.onboard';
    const first = str(input.first_name, 64), last = str(input.last_name, 64), grade = str(input.grade, 20);
    if (!first || !last) return fail('Ism va familiyani kiriting.');
    if (!GRADES.includes(grade)) return fail('Sinfni tanlang (1–11 yoki “Boshqa”).');
    const name = `${first} ${last}`.trim().slice(0, 130);
    if (onboard) {
      await env.DB.prepare('UPDATE users SET name=?, first_name=?, last_name=?, grade=?, onboarded=1 WHERE id=?')
        .bind(name, first, last, grade, user.id).run();
      await pushSystemMessage(env, {
        userId: user.id,
        role: 'student',
        kind: 'welcome',
        title: 'TeachForward.online ga xush kelibsiz!',
        body: 'Bu rasmiy TeachForward xabarnoma chati. Arizalar, tasdiqlashlar, eslatmalar va muhim yangiliklar shu yerga keladi.',
        actions: [{ label: 'Marketni ko‘rish', type: 'navigate', tab: 'market' }, { label: 'UzFPS AI', type: 'navigate', tab: 'chats', peer: 'uzfps_ai' }]
      });
    } else {
      await env.DB.prepare(
        'UPDATE users SET name=?, first_name=?, last_name=?, grade=?, bio=?, topics=?, availability=?, experience=?, show_last_name=? WHERE id=?'
      ).bind(name, first, last, grade, str(input.bio, 1000), str(input.topics, 1000), str(input.availability, 300), str(input.experience, 1000), input.show_last_name ? 1 : 0, user.id).run();
    }
    const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first();
    return ok({ message: onboard ? 'Xush kelibsiz!' : 'Profil saqlandi.', user: safeUser(updated, env, admin) });
  }

  if (action === 'profile.avatar') {
    const key = str(input.avatar_key, 240);
    if (!key.startsWith(`avatars/${user.id}/`)) return fail('Avatar kaliti noto‘g‘ri.');
    await env.DB.prepare('UPDATE users SET avatar_key = ? WHERE id = ?').bind(key, user.id).run();
    return ok({ message: 'Profil rasmi saqlandi.', avatar_url: `/api/files/${key}` });
  }

  if (action === 'notifications.preference') {
    if (input.enabled !== undefined) {
      await env.DB.prepare('UPDATE users SET notify_bot = ? WHERE id = ?').bind(input.enabled ? 1 : 0, user.id).run();
    }
    return ok({ enabled: input.enabled === undefined ? user.notify_bot !== 0 : !!input.enabled, message: 'Bildirishnoma sozlamasi saqlandi.' });
  }

  // Mentors & Certificates
  if (action === 'mentors.list') {
    const { results } = await env.DB.prepare(
      "SELECT * FROM users WHERE mentor_status = 'approved' AND is_banned = 0 ORDER BY mentor_rating DESC LIMIT 50"
    ).all();
    return ok((results || []).filter(m => !user || m.id !== user.id).map(pubMentor));
  }

  if (action === 'mentor.profile') {
    const mid = int(input.mentor_id);
    const u = await env.DB.prepare('SELECT * FROM users WHERE id = ? OR tg_id = ?').bind(mid, mid).first();
    if (!u || u.is_banned || (u.mentor_status !== 'approved' && (!user || u.id !== user.id))) return fail('Mentor topilmadi.');
    const [certs, mats] = await Promise.all([
      env.DB.prepare('SELECT * FROM certificates WHERE owner_id = ? ORDER BY id DESC').bind(u.id).all(),
      env.DB.prepare("SELECT * FROM materials WHERE owner_id = ? AND status = 'approved' ORDER BY id DESC LIMIT 30").bind(u.id).all()
    ]);
    return ok({
      mentor: pubMentor(u),
      is_self: !!user && u.id === user.id,
      certificates: (certs.results || []).map(c => ({ ...c, image_url: c.image_key ? `/api/files/${c.image_key}` : c.image_url })),
      materials: (mats.results || []).map(pubMaterial)
    });
  }

  if (action === 'cert.save') {
    if (!['approved', 'pending'].includes(user.mentor_status) && !admin) return fail('Sertifikat qo‘shish uchun mentor bo‘ling.');
    const title = str(input.title, 120), link = str(input.link, 300), imageKey = str(input.image_key, 240);
    if (!title) return fail('Sertifikat nomini kiriting.');
    if (link && !/^https?:\/\//i.test(link)) return fail('Havola http:// yoki https:// bilan boshlansin.');
    if (imageKey && !imageKey.startsWith(`certs/${user.id}/`)) return fail('Rasm kaliti noto‘g‘ri.');
    if (input.id) {
      const c = await env.DB.prepare('SELECT * FROM certificates WHERE id = ?').bind(int(input.id)).first();
      if (!c || c.owner_id !== user.id) return fail('Sertifikat topilmadi.');
      await env.DB.prepare('UPDATE certificates SET title=?, issuer=?, year=?, link=?, image_key=? WHERE id=?')
        .bind(title, str(input.issuer, 120), str(input.year, 10), link, imageKey || c.image_key || '', c.id).run();
    } else {
      await env.DB.prepare('INSERT INTO certificates (owner_id, title, issuer, year, link, image_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(user.id, title, str(input.issuer, 120), str(input.year, 10), link, imageKey, nowIso()).run();
    }
    return ok({ message: 'Sertifikat saqlandi.' });
  }

  if (action === 'cert.delete') {
    const c = await env.DB.prepare('SELECT * FROM certificates WHERE id = ?').bind(int(input.id)).first();
    if (!c || c.owner_id !== user.id) return fail('Sertifikat topilmadi.');
    await env.DB.prepare('DELETE FROM certificates WHERE id = ?').bind(c.id).run();
    if (c.image_key) { try { await env.FILES.delete(c.image_key); } catch {} }
    return ok({ message: 'Sertifikat o‘chirildi.' });
  }

  if (action === 'mentor.apply') {
    const topics = str(input.topics, 1000);
    if (!topics) return fail('Fanlarni kiriting.');
    if (user.mentor_status === 'approved') return fail('Siz allaqachon tasdiqlangan mentorsiz.');
    await env.DB.prepare('UPDATE users SET mentor_status = ?, topics = ?, availability = ?, experience = ? WHERE id = ?')
      .bind('pending', topics, str(input.availability, 300), str(input.experience, 1000), user.id).run();
    await notifyAdminsSystem(env, {
      kind: 'mentor_request',
      title: 'Yangi mentor arizasi',
      body: `${displayName(user)} mentorlikka ariza yubordi.\nFanlar: ${topics}${input.experience ? `\nTajriba: ${str(input.experience, 300)}` : ''}`,
      actions: [
        { label: '✓ Tasdiqlash', type: 'decision', target_type: 'mentor', target_id: user.id, approve: true, style: 'primary' },
        { label: '✕ Rad etish', type: 'decision', target_type: 'mentor', target_id: user.id, approve: false, style: 'danger' }
      ],
      tgText: `🧑‍🏫 <b>Yangi mentor arizasi</b>\n${esc(displayName(user))}\nFanlar: ${esc(topics)}`
    });
    await pushSystemMessage(env, {
      userId: user.id,
      role: 'student',
      kind: 'mentor_pending',
      title: 'Mentor arizangiz yuborildi',
      body: 'Administrator arizangizni ko‘rib chiqishi bilan shu chatda javob olasiz.'
    });
    return ok({ message: 'Mentor arizangiz yuborildi.' });
  }

  // Market & Materials (with v3.1.1 bug fixes: price triggers re-moderation, admin access in materials.get)
  if (action === 'market.list' || action === 'materials.list') {
    const q = str(input.q, 80), cat = str(input.category, 40), pr = str(input.price || 'all', 12), page = Math.max(0, int(input.page));
    const where = ["status = 'approved'"];
    const params = [];
    if (cat) { where.push('category = ?'); params.push(cat); }
    if (pr === 'free') where.push('price = 0');
    else if (pr === 'paid') where.push('price > 0');
    if (q) { where.push('(title LIKE ? OR description LIKE ? OR subject LIKE ?)'); const p = `%${q}%`; params.push(p, p, p); }
    const sql = `SELECT * FROM materials WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT 20 OFFSET ?`;
    const [{ results }, countRow] = await Promise.all([
      env.DB.prepare(sql).bind(...params, page * 20).all(),
      env.DB.prepare(`SELECT COUNT(*) as c FROM materials WHERE ${where.join(' AND ')}`).bind(...params).first()
    ]);
    return ok({ items: (results || []).map(pubMaterial), total: Number(countRow?.c || 0), page });
  }

  if (action === 'materials.mine') {
    const { results } = await env.DB.prepare('SELECT * FROM materials WHERE owner_id = ? ORDER BY id DESC LIMIT 100').bind(user.id).all();
    return ok((results || []).map(pubMaterial));
  }

  if (action === 'materials.create' || action === 'materials.update') {
    const upd = action === 'materials.update';
    const old = upd ? await env.DB.prepare('SELECT * FROM materials WHERE id = ?').bind(int(input.id)).first() : null;
    if (upd && (!old || (old.owner_id !== user.id && !admin))) return fail('Material topilmadi.');
    const title = str(input.title, 150), content = String(input.content ?? '').trim().slice(0, 20000);
    const description = str(input.description, 500), category = str(input.category, 40), subject = str(input.subject, 100);
    const price = int(input.price);
    const newFiles = Array.isArray(input.files) ? input.files.filter(f => String(f.r2_key || '').startsWith(`materials/${user.id}/`)) : [];
    if (!title || (!content && !newFiles.length && !upd)) return fail('Sarlavha va matn yoki fayl kiriting.');
    if (price < 0 || price > MAX_PRICE) return fail(`Narx 0 dan ${MAX_PRICE} gacha bo‘lsin.`);
    if (category && !CATEGORIES.includes(category)) return fail('Kategoriya noto‘g‘ri.');
    if (price > 0 && user.mentor_status !== 'approved' && !admin) return fail('Pullik material faqat tasdiqlangan mentorlar uchun.');

    let materialId;
    let needsNotify = false;
    if (!upd) {
      const status = admin ? 'approved' : 'pending';
      const authorType = (admin && input.author_type === 'media') ? 'media' : 'user';
      const res = await env.DB.prepare(
        'INSERT INTO materials (owner_id, title, content, description, subject, category, kind, price, status, search_text, author_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(user.id, title, content, description, subject, category, newFiles.length ? (content ? 'text_files' : 'files') : 'text', price, status, `${title} ${description}`.slice(0, 2000), authorType, nowIso()).run();
      materialId = res.meta.last_row_id;
      needsNotify = !admin;
    } else {
      materialId = old.id;
      const changed = title !== old.title || content !== old.content || description !== old.description || subject !== old.subject || category !== old.category || price !== Number(old.price) || newFiles.length > 0;
      const nextStatus = ((changed && !admin && old.status === 'approved') || old.status === 'rejected') ? 'pending' : old.status;
      await env.DB.prepare(
        'UPDATE materials SET title=?, content=?, description=?, subject=?, category=?, price=?, status=?, search_text=? WHERE id=?'
      ).bind(title, content, description, subject, category, price, nextStatus, `${title} ${description}`.slice(0, 2000), materialId).run();
      needsNotify = !admin && nextStatus === 'pending' && changed;
    }
    for (let i = 0; i < newFiles.length; i++) {
      const f = newFiles[i];
      await env.DB.prepare(
        'INSERT INTO material_files (material_id, r2_key, file_name, mime_type, file_size, kind, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(materialId, f.r2_key, str(f.file_name, 180), str(f.mime_type, 100), int(f.file_size), str(f.kind || 'document', 30), i + 1, nowIso()).run();
    }
    if (needsNotify) {
      await notifyAdminsSystem(env, {
        kind: 'material_pending',
        title: 'Yangi material moderatsiyasi',
        body: `“${title}”\nMuallif: ${displayName(user)}\nNarx: ${price > 0 ? price + ' ⭐' : 'Bepul'}${description ? `\n\n${description.slice(0, 300)}` : ''}`,
        actions: [
          { label: '✓ Tasdiqlash', type: 'decision', target_type: 'mat', target_id: materialId, approve: true, style: 'primary' },
          { label: '✕ Rad etish', type: 'decision', target_type: 'mat', target_id: materialId, approve: false, style: 'danger' },
          { label: 'Ochish', type: 'navigate', tab: 'material', id: materialId }
        ],
        tgText: `📚 <b>Material moderatsiyasi</b>\n<b>${esc(title)}</b>\nNarx: ${price > 0 ? price + ' ⭐' : 'Bepul'}`
      });
      await pushSystemMessage(env, {
        userId: user.id,
        role: 'mentor',
        kind: 'material_pending',
        title: 'Material moderatsiyaga yuborildi',
        body: `“${title}” tekshiruvga yuborildi. Tasdiqlangach Market’da ko‘rinadi.`,
        actions: [{ label: 'Materialni ochish', type: 'navigate', tab: 'material', id: materialId }]
      });
    }
    return ok({ id: materialId, message: needsNotify ? 'Moderatsiyaga yuborildi.' : 'Saqlandi.' });
  }

  if (action === 'materials.view') {
    const mid = int(input.id);
    const m = await env.DB.prepare('SELECT * FROM materials WHERE id = ?').bind(mid).first();
    if (!m || (m.status !== 'approved' && (!user || (m.owner_id !== user.id && !admin)))) return fail('Material topilmadi.');
    const isOwner = !!user && m.owner_id === user.id;
    const price = Number(m.price || 0);
    const owned = user && (isOwner || admin || price === 0 || (await hasPurchase(env, user.id, mid)));
    const access = isOwner ? 'owner' : price === 0 ? 'free' : owned ? 'owned' : 'buy';
    if (user && !isOwner) {
      try {
        await env.DB.prepare('INSERT INTO material_views (material_id, user_id, created_at) VALUES (?, ?, ?)').bind(mid, user.id, nowIso()).run();
        await env.DB.prepare('UPDATE materials SET views = views + 1 WHERE id = ?').bind(mid).run();
      } catch {}
    }
    const [ou, files] = await Promise.all([
      env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(m.owner_id).first(),
      env.DB.prepare('SELECT id, r2_key, file_name, mime_type, file_size, kind FROM material_files WHERE material_id = ? ORDER BY sort_order, id').bind(mid).all()
    ]);
    return ok({
      material: pubMaterial(m),
      owner_name: m.author_type === 'media' ? 'Media' : publicName(ou),
      owner_username: m.author_type === 'media' ? 'media' : (ou?.username || ''),
      owner_verified: m.author_type === 'media' ? true : isOwnerUser(ou, env),
      access,
      content: owned ? m.content : undefined,
      files: (files.results || []).map(f => ({
        file_name: f.file_name,
        mime_type: f.mime_type,
        file_size: Number(f.file_size || 0),
        kind: f.kind,
        download_url: owned && f.r2_key ? `/api/files/${f.r2_key}` : ''
      }))
    });
  }

  // Chats (D1 chat_messages + UzFPS AI)
  if (action === 'chat.list') {
    const uid = user.id;
    const { results: msgs } = await env.DB.prepare(
      'SELECT * FROM chat_messages WHERE sender_id = ? OR recipient_id = ? ORDER BY id DESC LIMIT 300'
    ).bind(uid, uid).all();
    const peerMap = new Map();
    for (const m of msgs || []) {
      const peerId = m.sender_id === uid ? m.recipient_id : m.sender_id;
      if (!peerMap.has(peerId)) peerMap.set(peerId, m);
    }
    const out = [];
    for (const [peerId, last] of peerMap.entries()) {
      const p = await env.DB.prepare('SELECT id, name, first_name, last_name, username, avatar_key FROM users WHERE id = ?').bind(peerId).first();
      out.push({
        id: peerId,
        name: displayName(p),
        username: p?.username || '',
        avatar_url: p?.avatar_key ? `/api/files/${p.avatar_key}` : '',
        last: last.image_key ? (last.body ? `📷 ${last.body}` : '📷 Rasm') : last.body,
        created_at: last.created_at
      });
    }
    const roles = ['all', 'student'];
    if (user.mentor_status === 'approved') roles.push('mentor');
    if (admin) roles.push('admin');
    const ph = roles.map(() => '?').join(',');
    const [aiLast, sysLast, sysUnread, brLast, brRead, oaRows] = await Promise.all([
      env.DB.prepare('SELECT body, created_at FROM ai_messages WHERE user_id = ? ORDER BY id DESC LIMIT 1').bind(uid).first(),
      env.DB.prepare('SELECT title, body, created_at FROM system_messages WHERE user_id = ? ORDER BY id DESC LIMIT 1').bind(uid).first(),
      env.DB.prepare("SELECT COUNT(*) as c FROM system_messages WHERE user_id = ? AND (read_at IS NULL OR read_at = '')").bind(uid).first(),
      env.DB.prepare(`SELECT id, title, body, created_at FROM broadcasts WHERE target_role IN (${ph}) ORDER BY id DESC LIMIT 1`).bind(...roles).first(),
      env.DB.prepare('SELECT last_read_id FROM broadcast_reads WHERE user_id = ?').bind(uid).first(),
      env.DB.prepare('SELECT slug, avatar_key FROM official_accounts').all()
    ]);
    const oaAv = {};
    for (const r of oaRows.results || []) oaAv[r.slug] = r.avatar_key ? `/api/files/${r.avatar_key}` : '';
    let newsUnread = 0;
    if (brLast && Number(brLast.id) > Number(brRead?.last_read_id || 0)) {
      const nu = await env.DB.prepare(`SELECT COUNT(*) as c FROM broadcasts WHERE id > ? AND target_role IN (${ph})`).bind(Number(brRead?.last_read_id || 0), ...roles).first();
      newsUnread = Number(nu?.c || 0);
    }
    out.unshift({
      id: 'uzfps_ai',
      name: 'UzFPS AI',
      username: 'AI yordamchi',
      last: aiLast?.body ? String(aiLast.body).slice(0, 110) : 'Savol bering — yordam beraman.',
      created_at: aiLast?.created_at || '',
      is_ai: true
    });
    out.unshift({
      id: 'wallet_sys',
      name: 'Hamyon',
      username: '@wallet',
      last: 'Credits balansi va chek so‘rovlari (tez orada v4.4).',
      created_at: '',
      is_official: true,
      is_wallet: true,
      verified: true,
      avatar_url: oaAv.wallet_sys || ''
    });
    out.unshift({
      id: 'news_channel',
      name: 'Rasmiy kanal',
      username: '@news',
      last: brLast ? (brLast.title || String(brLast.body || '').slice(0, 90)) : 'Rasmiy e’lonlar va yangiliklar shu yerda.',
      created_at: brLast?.created_at || '',
      is_channel: true,
      verified: true,
      avatar_url: oaAv.news_channel || '',
      unread: newsUnread
    });
    out.unshift({
      id: 'teachforward_sys',
      name: 'TeachForward',
      username: '@teachforward',
      last: sysLast ? (sysLast.title || String(sysLast.body || '').slice(0, 90)) : 'Tizim xabarlari va so‘rovlar shu yerda.',
      created_at: sysLast?.created_at || '',
      is_system: true,
      verified: true,
      avatar_url: oaAv.teachforward_sys || '',
      unread: Number(sysUnread?.c || 0)
    });
    return ok(out);
  }

  if (action === 'system.action') {
    const msgId = int(input.message_id);
    const targetType = str(input.target_type, 20);
    const targetId = int(input.target_id);
    const approve = !!input.approve;
    if (!admin) return fail('Bu amal faqat adminlar uchun.', 'FORBIDDEN', 403);
    const msg = await env.DB.prepare('SELECT * FROM system_messages WHERE id = ? AND user_id = ?').bind(msgId, user.id).first();
    if (!msg) return fail('Xabar topilmadi.');
    if (msg.action_status) return fail('Bu so‘rov allaqachon ko‘rib chiqilgan.');
    const result = await applyDecision(env, targetType, targetId, approve);
    if (!result.ok) return fail(result.message);
    const statusText = approve ? '✅ Tasdiqlandi' : '❌ Rad etildi';
    await env.DB.prepare('UPDATE system_messages SET action_status = ? WHERE id = ?').bind(statusText, msgId).run();
    return ok({ message: result.message, action_status: statusText });
  }

  if (action === 'chat.messages') {
    if (String(input.peer) === 'teachforward_sys') {
      const { results } = await env.DB.prepare('SELECT * FROM system_messages WHERE user_id = ? ORDER BY id DESC LIMIT 80').bind(user.id).all();
      await env.DB.prepare("UPDATE system_messages SET read_at = ? WHERE user_id = ? AND (read_at IS NULL OR read_at = '')").bind(nowIso(), user.id).run();
      return ok((results || []).reverse().map(m => {
        let actions = [];
        try { actions = JSON.parse(m.actions_json || '[]'); } catch {}
        return { id: m.id, sender_id: 0, role: m.role, kind: m.kind, title: m.title, body: m.body, actions, action_status: m.action_status || '', created_at: m.created_at, is_system: true };
      }));
    }
    if (String(input.peer) === 'news_channel') {
      const roles = ['all', 'student'];
      if (user.mentor_status === 'approved') roles.push('mentor');
      if (admin) roles.push('admin');
      const ph = roles.map(() => '?').join(',');
      const { results } = await env.DB.prepare(`SELECT * FROM broadcasts WHERE target_role IN (${ph}) ORDER BY id DESC LIMIT 60`).bind(...roles).all();
      const list = (results || []).reverse();
      if (list.length) {
        const topId = Number(list[list.length - 1].id || 0);
        await env.DB.prepare(
          'INSERT INTO broadcast_reads (user_id, last_read_id, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET last_read_id = MAX(last_read_id, excluded.last_read_id), updated_at = excluded.updated_at'
        ).bind(user.id, topId, nowIso()).run();
      }
      return ok(list.map(b => ({ id: b.id, sender_id: 0, title: b.title, body: b.body, link_url: b.link_url, link_label: b.link_label, target_role: b.target_role, created_at: b.created_at, is_channel: true })));
    }
    if (String(input.peer) === 'wallet_sys') {
      return ok([{
        id: 'wallet_intro',
        sender_id: 0,
        title: 'Hamyon ✓ (@wallet) — Credits tizimi',
        body: 'Tez orada v4.4 da shu yerda Credits to‘ldirish (1 Credit = 100 so‘m, min 20 Credits), aniq chek yuborish va mentor daromadini (80% / 20%) yechib olish ishga tushadi.',
        created_at: nowIso(),
        is_wallet: true
      }]);
    }
    if (String(input.peer) === 'uzfps_ai') {
      const { results } = await env.DB.prepare('SELECT * FROM ai_messages WHERE user_id = ? ORDER BY id DESC LIMIT 80').bind(user.id).all();
      return ok((results || []).reverse().map(m => ({ ...m, sender_id: m.role === 'user' ? user.id : 0, is_ai: true })));
    }
    const peer = int(input.peer);
    if (!peer || peer === user.id) return ok([]);
    const { results } = await env.DB.prepare(
      'SELECT * FROM chat_messages WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?) ORDER BY id DESC LIMIT 80'
    ).bind(user.id, peer, peer, user.id).all();
    return ok((results || []).reverse().map(m => ({ ...m, image_url: m.image_key ? `/api/files/${m.image_key}` : '' })));
  }

  if (action === 'chat.send') {
    if (String(input.peer) === 'uzfps_ai') {
      const prompt = str(input.body, 8000);
      if (!prompt) return fail('Savolingizni yozing.');
      return ok(await askUzFPSAI(env, user.id, prompt));
    }
    const peer = int(input.peer), body = str(input.body, 2000), imageKey = str(input.image_key, 240);
    if (!peer || peer === user.id || (!body && !imageKey)) return fail('Xabar yoki qabul qiluvchi noto‘g‘ri.');
    if (imageKey && !imageKey.startsWith(`chats/${user.id}/`)) return fail('Rasm kaliti noto‘g‘ri.');
    const target = await env.DB.prepare('SELECT id, tg_id, notify_bot FROM users WHERE id = ? AND is_banned = 0').bind(peer).first();
    if (!target) return fail('Foydalanuvchi topilmadi.');
    await env.DB.prepare('INSERT INTO chat_messages (sender_id, recipient_id, body, image_key, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(user.id, peer, body, imageKey, nowIso()).run();
    if (target.tg_id && target.notify_bot !== 0) {
      await tgSend(env, target.tg_id, `💬 <b>${esc(displayName(user))}</b>: ${esc((body || '📷 Rasm').slice(0, 600))}`, {
        inline_keyboard: [[{ text: '💬 TeachForward.online da ochish', url: `${env.APP_URL}/chats/${user.id}` }]]
      });
    }
    return ok({ message: 'Xabar yuborildi.' });
  }

  // Games & Daily Question & Progress
  if (action === 'games.list') {
    const { results } = await env.DB.prepare('SELECT * FROM game_items WHERE active = 1 LIMIT 100').all();
    return ok(results || []);
  }
  if (action === 'games.answer') {
    const item = await env.DB.prepare('SELECT * FROM game_items WHERE id = ?').bind(int(input.id)).first();
    if (!item) return fail('Savol topilmadi.');
    const correct = int(input.choice) === Number(item.answer_idx);
    try {
      await env.DB.prepare('INSERT INTO game_answers (user_id, item_id, correct, created_at) VALUES (?, ?, ?, ?)').bind(user.id, item.id, correct ? 1 : 0, nowIso()).run();
    } catch { return ok({ correct, explanation: item.explanation, points: 0, already: true }); }
    if (correct) {
      await env.DB.batch([
        env.DB.prepare('UPDATE users SET points = points + 2 WHERE id = ?').bind(user.id),
        env.DB.prepare('INSERT INTO ledger (user_id, amount, kind, note, created_at) VALUES (?, 2, ?, ?, ?)').bind(user.id, 'game', 'Mini-o‘yin: to‘g‘ri javob', nowIso())
      ]);
    }
    return ok({ correct, explanation: item.explanation, points: correct ? 2 : 0 });
  }
  if (action === 'daily.question') {
    const day = nowIso().slice(0, 10);
    const q = await env.DB.prepare('SELECT * FROM daily_questions WHERE active = 1 ORDER BY id DESC LIMIT 1').first();
    if (!q) return fail('Kun savoli hali qo‘shilmagan.');
    const ans = await env.DB.prepare('SELECT * FROM daily_answers WHERE user_id = ? AND day = ?').bind(user.id, day).first();
    return ok({ question: q, answered: ans || null });
  }
  if (action === 'daily.answer') {
    const day = nowIso().slice(0, 10);
    const q = await env.DB.prepare('SELECT * FROM daily_questions WHERE id = ?').bind(int(input.id)).first();
    if (!q) return fail('Savol topilmadi.');
    const correct = int(input.choice) === Number(q.answer_idx);
    try {
      await env.DB.prepare('INSERT INTO daily_answers (user_id, day, q_id, choice, correct, answered_at) VALUES (?, ?, ?, ?, ?, ?)').bind(user.id, day, q.id, int(input.choice), correct ? 1 : 0, nowIso()).run();
    } catch { return fail('Bugungi savolga javob bergansiz.'); }
    if (correct) {
      await env.DB.batch([
        env.DB.prepare('UPDATE users SET points = points + 5 WHERE id = ?').bind(user.id),
        env.DB.prepare('INSERT INTO ledger (user_id, amount, kind, note, created_at) VALUES (?, 5, ?, ?, ?)').bind(user.id, 'daily', 'Kun savoli', nowIso())
      ]);
    }
    return ok({ correct, explanation: q.explanation, reward: correct ? 5 : 0 });
  }
  if (action === 'progress') {
    const [logs, sess] = await Promise.all([
      env.DB.prepare('SELECT * FROM ledger WHERE user_id = ? ORDER BY id DESC LIMIT 30').bind(user.id).all(),
      env.DB.prepare('SELECT * FROM sessions WHERE student_id = ? OR mentor_id = ? ORDER BY id DESC').bind(user.id, user.id).all()
    ]);
    return ok({ ledger: logs.results || [], sessions: sess.results || [] });
  }

  // Search
  if (action === 'search') {
    const q = str(input.q, 80);
    if (!q) return ok({ materials: [], mentors: [] });
    const p = `%${q}%`;
    const [ms, mt] = await Promise.all([
      env.DB.prepare("SELECT * FROM materials WHERE status = 'approved' AND (title LIKE ? OR description LIKE ? OR subject LIKE ?) ORDER BY id DESC LIMIT 20").bind(p, p, p).all(),
      env.DB.prepare("SELECT * FROM users WHERE mentor_status = 'approved' AND is_banned = 0 AND (topics LIKE ? OR first_name LIKE ? OR bio LIKE ?) LIMIT 20").bind(p, p, p).all()
    ]);
    return ok({ materials: (ms.results || []).map(pubMaterial), mentors: (mt.results || []).map(pubMentor) });
  }

  // Owner AI Tools
  if (action.startsWith('owner.ai.')) {
    if (!owner) return fail('AI Tools faqat Owner uchun.', 'FORBIDDEN', 403);
    if (action === 'owner.ai.keys') {
      const { results } = await env.DB.prepare('SELECT * FROM ai_keys ORDER BY id DESC').all();
      return ok({ items: (results || []).map(safeAIKeyRecord) });
    }
    if (action === 'owner.ai.key.save') {
      const name = str(input.name, 80), provider = str(input.provider, 32);
      const rawModels = Array.isArray(input.models) ? input.models : String(input.models || '').split(/[\n,;]/);
      const models = [...new Set(rawModels.map(x => String(x || '').trim()).filter(Boolean))].slice(0, 30);
      if (!name || !models.length) return fail('Nom va kamida bitta model kiriting.');
      const defaultModel = str(input.default_model || models[0], 160);
      const keyId = int(input.id);
      const old = keyId ? await env.DB.prepare('SELECT * FROM ai_keys WHERE id = ?').bind(keyId).first() : null;
      const apiKey = String(input.api_key || '').trim() || String(old?.api_key || '');
      if (!apiKey) return fail('API kalit kiriting.');
      const isDefault = input.is_default ? 1 : 0;
      if (isDefault) await env.DB.prepare('UPDATE ai_keys SET is_default = 0').run();
      if (old) {
        await env.DB.prepare('UPDATE ai_keys SET name=?, provider=?, base_url=?, models=?, default_model=?, api_key=?, is_default=?, updated_at=? WHERE id=?')
          .bind(name, provider, str(input.base_url, 300), JSON.stringify(models), defaultModel, apiKey, isDefault, nowIso(), keyId).run();
      } else {
        await env.DB.prepare('INSERT INTO ai_keys (owner_id, name, provider, base_url, models, default_model, api_key, active, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)')
          .bind(user.id, name, provider, str(input.base_url, 300), JSON.stringify(models), defaultModel, apiKey, isDefault, nowIso(), nowIso()).run();
      }
      return ok({ message: old ? 'AI kaliti yangilandi.' : 'AI kaliti saqlandi.' });
    }
    if (action === 'owner.ai.key.delete') {
      await env.DB.prepare('DELETE FROM ai_keys WHERE id = ?').bind(int(input.id)).run();
      return ok({ message: 'AI kaliti o‘chirildi.' });
    }
  }

  // Admin panel
  if (action.startsWith('admin.')) {
    if (!admin) return fail('Admin huquqi kerak.', 'FORBIDDEN', 403);
    if (action === 'admin.overview') {
      const [u, b, m, pm, pme, pur] = await Promise.all([
        env.DB.prepare('SELECT COUNT(*) as c FROM users').first(),
        env.DB.prepare('SELECT COUNT(*) as c FROM users WHERE is_banned = 1').first(),
        env.DB.prepare('SELECT COUNT(*) as c FROM materials').first(),
        env.DB.prepare("SELECT COUNT(*) as c FROM materials WHERE status = 'pending'").first(),
        env.DB.prepare("SELECT COUNT(*) as c FROM users WHERE mentor_status = 'pending'").first(),
        env.DB.prepare('SELECT COUNT(*) as c, COALESCE(SUM(stars),0) as s FROM purchases').first()
      ]);
      return ok({ users: u?.c || 0, banned: b?.c || 0, materials: m?.c || 0, pendingMaterials: pm?.c || 0, pendingMentors: pme?.c || 0, purchases: pur?.c || 0, stars: pur?.s || 0 });
    }
    if (action === 'admin.pending') {
      const [mentors, mats] = await Promise.all([
        env.DB.prepare("SELECT * FROM users WHERE mentor_status = 'pending' LIMIT 50").all(),
        env.DB.prepare("SELECT * FROM materials WHERE status = 'pending' ORDER BY id DESC LIMIT 50").all()
      ]);
      return ok({ mentors: (mentors.results || []).map(pubMentor), materials: (mats.results || []).map(m => ({ ...pubMaterial(m), content: m.content.slice(0, 1500) })) });
    }
    if (action === 'admin.decide') {
      const result = await applyDecision(env, input.type, int(input.id), !!input.approve);
      return result.ok ? ok({ message: result.message }) : fail(result.message);
    }
    if (action === 'admin.users') {
      const q = str(input.q, 80);
      const { results } = q
        ? await env.DB.prepare('SELECT * FROM users WHERE name LIKE ? OR email LIKE ? OR username LIKE ? LIMIT 50').bind(`%${q}%`, `%${q}%`, `%${q}%`).all()
        : await env.DB.prepare('SELECT * FROM users ORDER BY id DESC LIMIT 50').all();
      return ok((results || []).map(u => safeUser(u, env, false)));
    }
    if (action === 'admin.broadcast.send') {
      const title = str(input.title, 140);
      const body = str(input.body, 3000);
      const allowedRoles = new Set(['all', 'student', 'mentor', 'admin']);
      const targetRole = allowedRoles.has(String(input.target_role || 'all')) ? String(input.target_role || 'all') : 'all';
      const linkUrl = str(input.link_url, 300);
      const linkLabel = str(input.link_label, 60);
      if (!body) return fail('Xabar matnini kiriting.');
      if (linkUrl && !/^(\/|https?:\/\/)/i.test(linkUrl)) return fail('Havola noto‘g‘ri.');
      await env.DB.prepare(
        'INSERT INTO broadcasts (author_id, target_role, title, body, link_url, link_label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).bind(user.id, targetRole, title, body, linkUrl, linkLabel, nowIso()).run();
      return ok({ message: 'E’lon Rasmiy kanalga yuborildi!' });
    }
    if (action === 'admin.broadcast.delete') {
      await env.DB.prepare('DELETE FROM broadcasts WHERE id = ?').bind(int(input.id)).run();
      return ok({ message: 'E’lon o‘chirildi.' });
    }
    if (action === 'admin.media.save') {
      const title = str(input.title, 160);
      const description = str(input.description, 2000);
      const kind = ['video', 'audio', 'podcast', 'document'].includes(String(input.kind)) ? String(input.kind) : 'video';
      const sourceType = ['r2', 'youtube', 'external'].includes(String(input.source_type)) ? String(input.source_type) : 'youtube';
      const r2Key = str(input.r2_key, 260);
      const externalUrl = str(input.external_url, 400);
      if (!title) return fail('Media sarlavhasini kiriting.');
      if (sourceType === 'r2' && !r2Key.startsWith('media/')) return fail('Fayl kaliti noto‘g‘ri.');
      if (sourceType === 'youtube' && !toYouTubeEmbed(externalUrl)) return fail('To‘g‘ri YouTube havolasini kiriting.');
      if (sourceType === 'external' && !/^https?:\/\//i.test(externalUrl)) return fail('To‘g‘ri https:// havola kiriting.');
      await env.DB.prepare(
        'INSERT INTO media_items (uploaded_by, title, description, kind, source_type, r2_key, external_url, file_name, mime_type, file_size, category, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(user.id, title, description, kind, sourceType, sourceType === 'r2' ? r2Key : '', sourceType !== 'r2' ? externalUrl : '', str(input.file_name, 180), str(input.mime_type, 100), int(input.file_size), str(input.category, 60), nowIso()).run();
      return ok({ message: 'Media @media nomidan joylandi!' });
    }
    if (action === 'admin.media.delete') {
      const item = await env.DB.prepare('SELECT id, r2_key FROM media_items WHERE id = ?').bind(int(input.id)).first();
      if (!item) return fail('Media topilmadi.');
      if (item.r2_key) {
        try { await env.FILES.delete(item.r2_key); } catch {}
      }
      await env.DB.prepare('DELETE FROM media_items WHERE id = ?').bind(item.id).run();
      return ok({ message: 'Media o‘chirildi.' });
    }
    if (action === 'admin.ban') {
      await env.DB.prepare('UPDATE users SET is_banned = ? WHERE id = ?').bind(input.banned ? 1 : 0, int(input.id)).run();
      return ok({ message: input.banned ? 'Foydalanuvchi bloklandi.' : 'Blok olib tashlandi.' });
    }
  }

  return fail(`Noma’lum amal: ${action}`);
}

// ---------- Lightweight Telegram Companion Bot Webhook ----------
async function handleBotWebhook(request, env) {
  if (env.TG_WEBHOOK_SECRET) {
    const sig = request.headers.get('x-telegram-bot-api-secret-token');
    if (sig !== env.TG_WEBHOOK_SECRET) return new Response('Forbidden', { status: 403 });
  }
  const update = await request.json().catch(() => null);
  const msg = update?.message;
  if (msg?.chat?.id) {
    const appUrl = env.APP_URL || 'https://teachforward.online';
    await tgSend(
      env,
      msg.chat.id,
      `<b>TeachForward</b> endi toʻliq web platformada ishlaydi!\n\nBarcha darslar, mentorlar, chatlar, UzFPS AI va materiallardan <b>teachforward.online</b> saytida foydalaning.`,
      { inline_keyboard: [[{ text: '🚀 TeachForward.online ni ochish', url: appUrl }]] }
    );
  }
  return new Response('OK');
}

// ---------- Cron Trigger: Reminders & Cleanup ----------
async function handleScheduled(env) {
  const nowMs = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM oauth_states WHERE expires_at < ?').bind(nowMs),
    env.DB.prepare('DELETE FROM oauth_sessions WHERE expires_at < ?').bind(nowMs)
  ]);

  const { results: due } = await env.DB.prepare(
    'SELECT * FROM connections WHERE reminded = 0 AND rated = 0 AND remind_at <= ? LIMIT 20'
  ).bind(nowMs).all();
  for (const c of due || []) {
    await env.DB.prepare('UPDATE connections SET reminded = 1 WHERE id = ?').bind(c.id).run();
    const student = await env.DB.prepare('SELECT tg_id, notify_bot FROM users WHERE id = ?').bind(c.student_id).first();
    const mentor = await env.DB.prepare('SELECT first_name, last_name, name, show_last_name FROM users WHERE id = ?').bind(c.mentor_id).first();
    if (student?.tg_id && student.notify_bot !== 0 && mentor) {
      await tgSend(env, student.tg_id, `⏰ <b>${esc(publicName(mentor))}</b> bilan mashg‘ulotingizni baholang.`, {
        inline_keyboard: [[{ text: '⭐ Baholash', url: `${env.APP_URL}/mentors/${c.mentor_id}` }]]
      });
    }
  }
}


// ---------- Dynamic Open Graph (Web Preview) via HTMLRewriter ----------
async function serveHtmlWithOg(request, env, url) {
  const res = await env.ASSETS.fetch(request);
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('text/html')) return res;

  const appUrl = (env.APP_URL || url.origin).replace(/\/+$/, '');
  const parts = url.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  let title = 'TeachForward.online';
  let description = 'O‘quvchilar va mentorlar uchun peer-mentoring, materiallar, Media va UzFPS AI platformasi.';
  let image = '';

  try {
    const ogKey = await getSetting(env, 'og_image_key', '');
    if (ogKey) image = `${appUrl}/api/files/${ogKey}`;

    if (parts[0] === 'media' && parts[1]) {
      const m = await env.DB.prepare("SELECT title, description, kind, source_type, external_url FROM media_items WHERE id = ? AND status = 'published'").bind(int(parts[1])).first();
      if (m) {
        title = `${m.title} · Media ✓`;
        description = (m.description || `TeachForward Media (${m.kind})`).slice(0, 200);
        const ytThumb = m.source_type === 'youtube' ? toYouTubeThumb(m.external_url) : '';
        if (ytThumb) image = ytThumb;
      }
    } else if (parts[0] === 'material' && parts[1]) {
      const m = await env.DB.prepare("SELECT title, description, subject, price FROM materials WHERE id = ? AND status = 'approved'").bind(int(parts[1])).first();
      if (m) {
        title = `${m.title} · TeachForward Market`;
        description = (m.description || `${m.subject || 'Material'}${m.price > 0 ? ` · ${m.price} Credits` : ' · Bepul'}`).slice(0, 200);
      }
    } else if (parts[0] === 'mentor' && parts[1]) {
      const u = await env.DB.prepare("SELECT first_name, last_name, name, show_last_name, bio, topics, avatar_key FROM users WHERE (id = ? OR tg_id = ?) AND mentor_status = 'approved' AND is_banned = 0").bind(int(parts[1]), int(parts[1])).first();
      if (u) {
        title = `${publicName(u)} · TeachForward Mentor`;
        description = (u.bio || u.topics || 'TeachForward mentori').slice(0, 200);
        if (u.avatar_key) image = `${appUrl}/api/files/${u.avatar_key}`;
      }
    } else if (parts[0] && parts[0].startsWith('@') && parts[0].length > 1) {
      const uname = normalizeUsername(parts[0]);
      const alias = await env.DB.prepare('SELECT * FROM username_aliases WHERE alias = ?').bind(uname).first();
      if (alias?.target_type === 'official') {
        const oa = await env.DB.prepare('SELECT display_name, description, avatar_key FROM official_accounts WHERE slug = ?').bind(alias.target_id).first();
        if (oa) {
          title = `${oa.display_name} ✓ (@${uname})`;
          description = (oa.description || 'Rasmiy TeachForward akkaunti').slice(0, 200);
          if (oa.avatar_key) image = `${appUrl}/api/files/${oa.avatar_key}`;
        }
      } else {
        const u = await env.DB.prepare('SELECT first_name, last_name, name, show_last_name, bio, avatar_key FROM users WHERE LOWER(username) = ? AND is_banned = 0').bind(uname).first();
        if (u) {
          title = `${publicName(u)} (@${uname}) · TeachForward`;
          description = (u.bio || 'TeachForward foydalanuvchisi').slice(0, 200);
          if (u.avatar_key) image = `${appUrl}/api/files/${u.avatar_key}`;
        }
      }
    }
  } catch {}

  const fullUrl = `${appUrl}${url.pathname}`;
  return new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(title); } })
    .on('head', {
      element(el) {
        el.append(`<meta property="og:title" content="${esc(title)}">`, { html: true });
        el.append(`<meta property="og:description" content="${esc(description)}">`, { html: true });
        el.append(`<meta property="og:type" content="website">`, { html: true });
        el.append(`<meta property="og:url" content="${esc(fullUrl)}">`, { html: true });
        el.append(`<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`, { html: true });
        if (image) el.append(`<meta property="og:image" content="${esc(image)}">`, { html: true });
      }
    })
    .transform(res);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/auth/')) {
      const res = await handleAuthRoutes(request, env, url);
      if (res) return res;
    }
    if (url.pathname.startsWith('/api/files/')) {
      const res = await handleFileRoutes(request, env, url);
      if (res) return res;
    }
    if (url.pathname === '/api/bot/webhook' && request.method === 'POST') {
      return handleBotWebhook(request, env);
    }
    if (url.pathname === '/api' && request.method === 'POST') {
      try { return await handleApi(request, env); }
      catch (e) { return fail(e?.message || 'Server xatosi', 'SERVER_ERROR', 500); }
    }
    return serveHtmlWithOg(request, env, url);
  },
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(handleScheduled(env));
  }
};
