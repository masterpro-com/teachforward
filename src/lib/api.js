// TeachForward.online API client & R2 upload helper

export async function apiCall(action, payload = {}) {
  const res = await fetch('/api', {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action, ...payload })
  });
  const data = await res.json().catch(() => ({ ok: false, error: 'Server javobini o‘qib bo‘lmadi.' }));
  if (!data?.ok) {
    const err = new Error(data?.error || 'Server xatosi');
    err.code = data?.code;
    err.status = res.status;
    throw err;
  }
  return data.data;
}

export async function fetchMe() {
  const res = await fetch('/api/auth/me', { credentials: 'include' });
  const data = await res.json().catch(() => ({ ok: false }));
  return data?.ok ? data.data : { user: null, bot_username: '' };
}

export async function logout() {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
}

export async function loginWithTelegram(tgUser, linkMode = false) {
  const url = linkMode ? '/api/auth/link/telegram' : '/api/auth/telegram';
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(tgUser)
  });
  const data = await res.json().catch(() => ({ ok: false, error: 'Kirishda xatolik.' }));
  if (!data?.ok) throw new Error(data?.error || 'Telegram orqali kirib bo‘lmadi.');
  return data.data;
}

export async function uploadToR2(file, folder = 'uploads') {
  const form = new FormData();
  form.append('file', file);
  form.append('folder', folder);
  const res = await fetch('/api/files/upload', {
    method: 'POST',
    credentials: 'include',
    body: form
  });
  const data = await res.json().catch(() => ({ ok: false, error: 'Fayl yuklashda xatolik.' }));
  if (!data?.ok) throw new Error(data?.error || 'Fayl yuklanmadi.');
  return data.data;
}

export function prettySize(bytes) {
  const n = Number(bytes || 0);
  if (!n) return 'Hajmi noma’lum';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = n;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  return `${val.toFixed(i ? 1 : 0)} ${units[i]}`;
}
