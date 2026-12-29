// UzFPS AI adapter for Cloudflare Workers (global fetch + AbortController timeout)

const SYSTEM_PROMPT = `You are UzFPS AI, the AI assistant inside TeachForward.online. Be helpful, accurate, respectful, and useful for school learning, quizzes, explanations, writing, and platform guidance. Answer in Uzbek by default; follow the user's language if they write in another language. Explain uncertainty instead of inventing facts. Platform sections: Bosh sahifa, Mentorlar, Market, Sessiyalar, Arizalar, Chats, O‘yinlar, Kun savoli, Progress, Profil, Xavfsizlik and Admin.`;

const PROVIDER_DEFAULTS = {
  openai: 'https://api.openai.com/v1',
  groq: 'https://api.groq.com/openai/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  deepseek: 'https://api.deepseek.com/v1',
  together: 'https://api.together.xyz/v1',
  cerebras: 'https://api.cerebras.ai/v1',
  fireworks: 'https://api.fireworks.ai/inference/v1',
  mistral: 'https://api.mistral.ai/v1',
  custom: ''
};

export function parseModels(value) {
  try {
    const parsed = JSON.parse(String(value || '[]'));
    return Array.isArray(parsed) ? parsed.map(x => String(x || '').trim()).filter(Boolean) : [];
  } catch {
    return String(value || '').split(/[\n,;]/).map(x => x.trim()).filter(Boolean);
  }
}

export function safeAIKeyRecord(row) {
  const key = String(row.api_key || '');
  return {
    id: Number(row.id),
    name: String(row.name || ''),
    provider: String(row.provider || ''),
    base_url: String(row.base_url || ''),
    models: parseModels(row.models),
    default_model: String(row.default_model || ''),
    active: Number(row.active) === 1,
    is_default: Number(row.is_default) === 1,
    masked_key: key ? `${'•'.repeat(Math.max(4, Math.min(10, key.length - 4)))}${key.slice(-4)}` : '',
    created_at: String(row.created_at || '')
  };
}

async function postJson(url, headers, body, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    const raw = await res.text();
    let payload;
    try { payload = raw ? JSON.parse(raw) : {}; } catch { payload = { message: raw.slice(0, 700) }; }
    if (!res.ok) {
      const detail = payload?.error?.message || payload?.message || payload?.error || `HTTP ${res.status}`;
      throw new Error(`AI provayderi xatosi (${res.status}): ${String(detail).slice(0, 500)}`);
    }
    return payload;
  } finally {
    clearTimeout(timer);
  }
}

async function callProvider(config, model, history) {
  const messages = history.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.body || '') }));
  if (config.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.api_key)}`;
    const contents = history.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.body || '') }] }));
    const res = await postJson(url, {}, {
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: { temperature: 0.65, maxOutputTokens: 1800 }
    });
    return String(res?.candidates?.[0]?.content?.parts?.map(x => x?.text || '').join('\n') || '').trim();
  }
  if (config.provider === 'anthropic') {
    const res = await postJson('https://api.anthropic.com/v1/messages', {
      'x-api-key': config.api_key,
      'anthropic-version': '2023-06-01'
    }, { model, system: SYSTEM_PROMPT, max_tokens: 1800, messages });
    return String(res?.content?.filter(x => x?.type === 'text').map(x => x.text).join('\n') || '').trim();
  }
  if (config.provider === 'cohere') {
    const res = await postJson('https://api.cohere.com/v2/chat', {
      authorization: `Bearer ${config.api_key}`
    }, { model, messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages], temperature: 0.65, max_tokens: 1800 });
    const content = res?.message?.content;
    if (Array.isArray(content)) return content.filter(x => x?.type === 'text').map(x => x.text).join('\n').trim();
    return String(content || '').trim();
  }
  const base = String(config.base_url || PROVIDER_DEFAULTS[config.provider] || '').replace(/\/+$/, '');
  if (!base) throw new Error('Custom provider uchun Base URL kiritilmagan.');
  const url = /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
  const res = await postJson(url, { authorization: `Bearer ${config.api_key}` }, {
    model,
    messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
    temperature: 0.65,
    max_tokens: 1800,
    stream: false
  });
  const text = res?.choices?.[0]?.message?.content;
  if (Array.isArray(text)) return text.map(x => x?.text || '').join('\n').trim();
  return String(text || '').trim();
}

export async function askUzFPSAI(env, userId, prompt) {
  const { results: keys } = await env.DB.prepare(
    'SELECT * FROM ai_keys WHERE active = 1 ORDER BY is_default DESC, id DESC LIMIT 5'
  ).all();
  if (!keys?.length) throw new Error('UzFPS AI hozircha ulanmagan. Owner AI Tools orqali kalit qo‘shishi kerak.');
  const config = keys[0];
  const models = parseModels(config.models);
  const model = String(config.default_model || models[0] || '').trim();
  if (!config.api_key || !model) throw new Error('UzFPS AI sozlamasi to‘liq emas.');

  const { results: prevRows } = await env.DB.prepare(
    'SELECT role, body FROM ai_messages WHERE user_id = ? ORDER BY id DESC LIMIT 18'
  ).bind(Number(userId)).all();
  const history = [...(prevRows || [])].reverse();
  const cleanPrompt = String(prompt).slice(0, 8000);
  history.push({ role: 'user', body: cleanPrompt });

  const answer = (await callProvider(config, model, history)).slice(0, 16000);
  if (!answer) throw new Error('AI provayderi bo‘sh javob qaytardi.');

  const created = new Date().toISOString();
  const uRes = await env.DB.prepare(
    'INSERT INTO ai_messages (user_id, role, body, key_id, model, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(Number(userId), 'user', cleanPrompt, Number(config.id), model, created).run();
  const aCreated = new Date().toISOString();
  const aRes = await env.DB.prepare(
    'INSERT INTO ai_messages (user_id, role, body, key_id, model, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(Number(userId), 'assistant', answer, Number(config.id), model, aCreated).run();

  return {
    message: 'UzFPS AI javob berdi.',
    user_message: { id: uRes.meta.last_row_id, sender_id: Number(userId), role: 'user', body: cleanPrompt, created_at: created, is_ai: true },
    assistant_message: { id: aRes.meta.last_row_id, sender_id: 0, role: 'assistant', body: answer, model, created_at: aCreated, is_ai: true }
  };
}
