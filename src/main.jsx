import React, { useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { FontAwesomeIcon as I } from '@fortawesome/react-fontawesome';
import {
  faHouse, faUser, faGraduationCap, faMagnifyingGlass, faStore, faGamepad, faBrain,
  faChartLine, faShieldHalved, faPaperPlane, faFloppyDisk, faArrowRight, faStar,
  faCircleInfo, faBars, faXmark, faCheck, faRotate, faFileLines, faKey, faTrash,
  faPen, faCertificate, faBullhorn, faBan, faDownload, faBook, faComments, faEye,
  faRobot, faRightFromBracket, faRightToBracket
} from '@fortawesome/free-solid-svg-icons';
import './style.css';
import { apiCall, fetchMe, loginWithTelegram, logout, prettySize, uploadToR2 } from './lib/api.js';
import { markdownToSafeHtml } from './lib/richText.js';

const NAV = [
  ['home', faHouse, 'Bosh sahifa'],
  ['news', faBullhorn, 'Yangiliklar'],
  ['mentors', faGraduationCap, 'Mentorlar'],
  ['market', faStore, 'Market'],
  ['chats', faComments, 'Chats'],
  ['games', faGamepad, 'O‘yinlar'],
  ['daily', faBrain, 'Kun savoli'],
  ['progress', faChartLine, 'Progress'],
  ['profile', faUser, 'Profil'],
  ['about', faCircleInfo, 'Biz haqimizda'],
  ['admin', faShieldHalved, 'Admin']
];

const PUBLIC_TABS = new Set(['home', 'news', 'mentors', 'mentor', 'market', 'material', 'search', 'about']);

function parseRoute() {
  const parts = window.location.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  const tab = parts[0] || 'home';
  const id = parts[1] || '';
  if (tab === 'material' && id) return { tab: 'material', p: { id } };
  if (tab === 'mentor' && id) return { tab: 'mentor', p: { id } };
  if (tab === 'chats' && id) return { tab: 'chats', p: { peer: id } };
  return { tab: ['home', 'news', 'mentors', 'market', 'chats', 'games', 'daily', 'progress', 'profile', 'settings', 'about', 'search', 'admin'].includes(tab) ? tab : 'home', p: {} };
}

function buildPath(tab, p = {}) {
  if (tab === 'home') return '/';
  if (tab === 'material' && p.id) return `/material/${p.id}`;
  if (tab === 'mentor' && p.id) return `/mentor/${p.id}`;
  if (tab === 'chats' && p.peer) return `/chats/${p.peer}`;
  return `/${tab}`;
}

const Card = ({ title, icon, children }) => (
  <section className="card">
    {title && <h3>{icon && <I icon={icon} />} {title}</h3>}
    {children}
  </section>
);
const Btn = ({ children, onClick, icon, soft, danger, disabled, type = 'button' }) => (
  <button type={type} className={`btn ${soft ? 'soft' : ''} ${danger ? 'danger' : ''}`} disabled={disabled} onClick={onClick}>
    {icon && <I icon={icon} />} {children}
  </button>
);
const Field = ({ label, value, onChange, area, rows = 3, type = 'text', placeholder }) => (
  <label className="field">
    <span>{label}</span>
    {area
      ? <textarea rows={rows} value={value ?? ''} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
      : <input type={type} value={value ?? ''} placeholder={placeholder} onChange={e => onChange(e.target.value)} />}
  </label>
);
const Chips = ({ options, value, onChange }) => (
  <div className="chips">
    {options.map(([v, label]) => (
      <button key={v} type="button" className={`chip ${value === v ? 'active' : ''}`} onClick={() => onChange(v)}>{label}</button>
    ))}
  </div>
);

function AIFormattedText({ value }) {
  return <div className="ai-formatted-content" dangerouslySetInnerHTML={{ __html: markdownToSafeHtml(value) }} />;
}

function TelegramWidget({ botUsername, onAuth, linkMode = false }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!botUsername || !ref.current) return;
    ref.current.innerHTML = '';
    const cbName = linkMode ? 'onTelegramLinkAuth' : 'onTelegramLoginAuth';
    window[cbName] = user => onAuth(user);
    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.async = true;
    script.setAttribute('data-telegram-login', botUsername.replace(/^@/, ''));
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-radius', '12');
    script.setAttribute('data-onauth', `${cbName}(user)`);
    script.setAttribute('data-request-access', 'write');
    ref.current.appendChild(script);
    return () => { delete window[cbName]; };
  }, [botUsername, linkMode]);
  if (!botUsername) return <p className="muted">Telegram bot nomi hali sozlanmagan.</p>;
  return <div ref={ref} />;
}

function LoginModal({ botUsername, onClose, onTelegramSuccess, returnTo }) {
  return (
    <div className="chat-action-overlay" onClick={onClose}>
      <div className="card" style={{ maxWidth: 400, width: '92%' }} onClick={e => e.stopPropagation()}>
        <h3><I icon={faRightToBracket} /> TeachForward.online ga kirish</h3>
        <p className="muted">Google yoki Telegram akkauntingiz orqali bir bosishda kiring.</p>
        <div className="actions" style={{ flexDirection: 'column', gap: 12, marginTop: 16 }}>
          <a className="btn" style={{ justifyContent: 'center', textDecoration: 'none' }} href={`/api/auth/google?return_to=${encodeURIComponent(returnTo || '/')}`}>
            Google orqali kirish
          </a>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <TelegramWidget botUsername={botUsername} onAuth={onTelegramSuccess} />
          </div>
          <Btn soft onClick={onClose}>Bekor qilish</Btn>
        </div>
      </div>
    </div>
  );
}

function Onboarding({ user, grades, onDone, call }) {
  const [f, setF] = useState({ first_name: user.first_name || '', last_name: user.last_name || '', grade: user.grade || '9' });
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  return (
    <div className="gate">
      <h2>Profilni yakunlang</h2>
      <p className="muted">Platformadan to‘liq foydalanish uchun ism, familiya va sinfingizni kiriting.</p>
      <Field label="Ism" value={f.first_name} onChange={v => set('first_name', v)} />
      <Field label="Familiya" value={f.last_name} onChange={v => set('last_name', v)} />
      <label className="field"><span>Sinf</span>
        <select value={f.grade} onChange={e => set('grade', e.target.value)}>
          {(grades || ['1','2','3','4','5','6','7','8','9','10','11','Boshqa']).map(g => <option key={g} value={g}>{g === 'Boshqa' ? g : `${g}-sinf`}</option>)}
        </select>
      </label>
      <Btn icon={faCheck} disabled={!f.first_name.trim() || !f.last_name.trim()} onClick={async () => { const r = await call('profile.onboard', f); if (r) onDone(r.user); }}>Davom etish</Btn>
    </div>
  );
}

function HomePage({ cx }) {
  const [pub, setPub] = useState(null);
  useEffect(() => { cx.call('public.home').then(r => r && setPub(r)); }, []);
  const u = cx.user;
  return (
    <>
      <Card title={u ? `Xush kelibsiz, ${u.first_name || u.name}!` : 'TeachForward.online — Bilim ulash, birga rivojlan'} icon={faHouse}>
        <p className="muted">Mentorlar, o‘quv materiallari, chatlar va <b>UzFPS AI</b> yordamchisi endi bitta web platformada.</p>
        <div className="actions">
          <Btn icon={faStore} onClick={() => cx.go('market')}>Market</Btn>
          <Btn soft icon={faGraduationCap} onClick={() => cx.go('mentors')}>Mentorlar</Btn>
          {u ? <Btn soft icon={faRobot} onClick={() => cx.go('chats', { peer: 'uzfps_ai' })}>UzFPS AI</Btn> : <Btn soft icon={faRightToBracket} onClick={cx.openLogin}>Kirish</Btn>}
        </div>
      </Card>
      {cx.home?.stats && (
        <div className="stats s4">
          <div><b>{cx.home.stats.materials}</b><small>Materiallar</small></div>
          <div><b>{cx.home.stats.sessions}</b><small>Sessiyalar</small></div>
          <div><b>{cx.home.stats.requests}</b><small>Arizalar</small></div>
          <div><b>{u?.points || 0}</b><small>Ball</small></div>
        </div>
      )}
      {pub?.latestMaterials?.length > 0 && (
        <Card title="Yangi materiallar" icon={faStore}>
          <div className="list">
            {pub.latestMaterials.map(m => (
              <article key={m.id} className="item" onClick={() => cx.go('material', { id: m.id })}>
                <b>{m.title}</b><p>{m.description}</p>
                <small><I icon={faEye} /> {m.views} · {m.price > 0 ? `${m.price} ⭐` : 'Bepul'}</small>
              </article>
            ))}
          </div>
        </Card>
      )}
      {pub?.topMentors?.length > 0 && (
        <Card title="Top mentorlar" icon={faGraduationCap}>
          <div className="list">
            {pub.topMentors.map(m => (
              <article key={m.id} className="item" onClick={() => cx.go('mentor', { id: m.id })}>
                <b>{m.name}</b><small>⭐ {m.mentor_rating} ({m.mentor_votes}) · {m.topics}</small>
              </article>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}

function MarketPage({ cx }) {
  const [cat, setCat] = useState(''), [pr, setPr] = useState('all'), [q, setQ] = useState(''), [data, setData] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const load = (qq = q, cc = cat, pp = pr) => cx.call('market.list', { q: qq, category: cc, price: pp, page: 0 }).then(r => r && setData(r));
  useEffect(() => { load(); }, [cat, pr]);
  return (
    <>
      {cx.user && <div className="actions"><Btn icon={showForm ? faXmark : faPen} onClick={() => setShowForm(x => !x)}>{showForm ? 'Yopish' : 'Material joylash'}</Btn></div>}
      {showForm && <MaterialForm cx={cx} onDone={() => { setShowForm(false); load(); }} />}
      <Card title="Market" icon={faStore}>
        <div className="searchbar">
          <input placeholder="Material qidirish…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && load()} />
          <button className="btn" onClick={() => load()}><I icon={faMagnifyingGlass} /></button>
        </div>
        <Chips options={[['all', 'Barchasi'], ['free', 'Bepul'], ['paid', 'Pullik']]} value={pr} onChange={setPr} />
        <div className="list">
          {(data?.items || []).map(m => (
            <article key={m.id} className="item" onClick={() => cx.go('material', { id: m.id })}>
              <b>{m.title}</b><p>{m.description}</p>
              <small><I icon={faEye} /> {m.views} · {m.subject || m.category} · {m.price > 0 ? `${m.price} ⭐` : 'Bepul'}</small>
            </article>
          ))}
        </div>
      </Card>
    </>
  );
}

function MaterialForm({ cx, onDone }) {
  const [f, setF] = useState({ title: '', subject: '', category: '', description: '', content: '', price: 0, files: [] });
  const [uploading, setUploading] = useState(false);
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const onPickFile = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const up = await uploadToR2(file, 'materials');
      set('files', [...f.files, { r2_key: up.key, file_name: up.file_name, mime_type: up.mime_type, file_size: up.file_size, kind: file.type.startsWith('image/') ? 'photo' : 'document' }]);
      cx.say('Fayl yuklandi!');
    } catch (err) { cx.setError(err.message); } finally { setUploading(false); e.target.value = ''; }
  };
  return (
    <Card title="Yangi material" icon={faPaperPlane}>
      <Field label="Sarlavha" value={f.title} onChange={v => set('title', v)} />
      <Field label="Fan" value={f.subject} onChange={v => set('subject', v)} />
      <Field area label="Qisqa tavsif" value={f.description} onChange={v => set('description', v)} />
      <Field area rows={5} label="Material matni (ixtiyoriy)" value={f.content} onChange={v => set('content', v)} />
      <Field label="Narx (⭐, bepul uchun 0)" type="number" value={f.price} onChange={v => set('price', v)} />
      <label className="field"><span>Fayl biriktirish (R2, maks. 25 MB)</span><input type="file" onChange={onPickFile} disabled={uploading} /></label>
      {f.files.map((fl, i) => <div className="row" key={i}><span><b>{fl.file_name}</b><small> · {prettySize(fl.file_size)}</small></span></div>)}
      <Btn icon={faPaperPlane} onClick={async () => { const r = await cx.call('materials.create', { ...f, price: Number(f.price) || 0 }); if (r) { cx.say(r.message); onDone(); } }}>Saqlash</Btn>
    </Card>
  );
}

function MaterialView({ cx, id }) {
  const [d, setD] = useState(null);
  useEffect(() => { cx.call('materials.view', { id: Number(id) }).then(r => r && setD(r)); }, [id]);
  if (!d) return <p className="muted">Yuklanmoqda…</p>;
  const m = d.material;
  return (
    <Card title={m.title} icon={faBook}>
      <p><b>{m.price > 0 ? `${m.price} ⭐` : 'Bepul'}</b> · {m.subject || m.category} · <I icon={faEye} /> {m.views}</p>
      <p className="prewrap">{m.description || 'Tavsif kiritilmagan.'}</p>
      {d.content && <><h4>Mazmuni</h4><p className="prewrap content">{d.content}</p></>}
      {d.files?.length > 0 && (
        <><h4>Biriktirilgan fayllar</h4>
          <div className="list">{d.files.map((f, i) => (
            <div className="row" key={i}>
              <span><b>{f.file_name}</b><small> · {prettySize(f.file_size)}</small></span>
              {f.download_url ? <a className="btn soft" href={f.download_url} target="_blank" rel="noreferrer"><I icon={faDownload} /> Ochish</a> : <small className="muted">Sotib olgandan keyin ochiladi</small>}
            </div>
          ))}</div>
        </>
      )}
      {d.access === 'buy' && !cx.user && <Btn icon={faRightToBracket} onClick={cx.openLogin}>Kirish va sotib olish</Btn>}
    </Card>
  );
}

function ChatsPage({ cx, peerParam }) {
  const [list, setList] = useState([]);
  const [peer, setPeer] = useState(peerParam || '');
  const [msgs, setMsgs] = useState([]);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [animateId, setAnimateId] = useState(null);
  const [typedText, setTypedText] = useState('');
  const isAI = String(peer) === 'uzfps_ai';

  const loadList = () => cx.call('chat.list').then(r => r && setList(r));
  const loadMsgs = p => p && cx.call('chat.messages', { peer: p }).then(r => r && setMsgs(r));
  useEffect(() => { loadList(); }, []);
  useEffect(() => { loadMsgs(peer); }, [peer]);
  useEffect(() => {
    if (!animateId) return;
    const msg = msgs.find(m => m.id === animateId);
    if (!msg) return;
    const full = String(msg.body || '');
    let pos = 0, timer = null, stopped = false;
    const tick = () => {
      if (stopped) return;
      pos = Math.min(full.length, pos + Math.max(2, Math.ceil(full.length / 160)));
      setTypedText(full.slice(0, pos));
      if (pos < full.length) timer = setTimeout(tick, 14);
      else setAnimateId(null);
    };
    tick();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [animateId]);

  const send = async () => {
    if (!body.trim() || sending) return;
    setSending(true);
    try {
      const r = await cx.call('chat.send', { peer, body: body.trim() });
      if (r) {
        setBody('');
        if (isAI && r.assistant_message) {
          setMsgs(prev => [...prev, r.user_message, r.assistant_message]);
          setAnimateId(r.assistant_message.id);
          loadList();
        } else {
          loadMsgs(peer);
          loadList();
        }
      }
    } finally { setSending(false); }
  };

  if (!peer) {
    return (
      <Card title="Chats" icon={faComments}>
        <div className="list">
          {list.map(u => (
            <article key={u.id} className={`item ${u.is_ai ? 'ai-chat-list-item' : ''}`} onClick={() => setPeer(u.is_ai ? 'uzfps_ai' : u.id)}>
              <b>{u.is_ai ? '✦ ' : ''}{u.name}</b>
              <p>{u.last}</p>
            </article>
          ))}
        </div>
      </Card>
    );
  }
  return (
    <section className={`tg-chat-page ${isAI ? 'uzfps-ai-chat' : ''}`}>
      <header className="tg-chat-head">
        <button className="back" onClick={() => setPeer('')}>← Ortga</button>
        <b>{isAI ? '✦ UzFPS AI' : (list.find(x => String(x.id) === String(peer))?.name || 'Suhbat')}</b>
      </header>
      <div className="tg-chat-log">
        {msgs.map(m => {
          const mine = Number(m.sender_id) === Number(cx.user?.id);
          const aiReply = isAI && m.role === 'assistant';
          const text = aiReply && animateId === m.id ? typedText : m.body;
          return (
            <div key={m.id} className={`tg-msg ${mine ? 'mine' : ''} ${aiReply ? 'ai-response' : ''}`}>
              {m.image_url && <img className="chat-image" src={m.image_url} alt="" loading="lazy" />}
              <div className="chat-message-body">{aiReply ? <AIFormattedText value={text} /> : text}</div>
            </div>
          );
        })}
        {sending && isAI && <div className="ai-typing-bubble"><span>UzFPS AI javob tayyorlamoqda</span><i /><i /><i /></div>}
      </div>
      <div className="tg-chat-compose">
        <textarea rows="2" placeholder={isAI ? 'UzFPS AI’ga savol yozing…' : 'Xabar…'} value={body} onChange={e => setBody(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button disabled={sending || !body.trim()} onClick={send}>{sending ? '…' : '➤'}</button>
      </div>
    </section>
  );
}

function ProfilePage({ cx }) {
  const u = cx.user;
  const [f, setF] = useState({ first_name: u.first_name, last_name: u.last_name, grade: u.grade, bio: u.bio, topics: u.topics, availability: u.availability, experience: u.experience, show_last_name: u.show_last_name });
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const onAvatar = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const up = await uploadToR2(file, 'avatars');
      await cx.call('profile.avatar', { avatar_key: up.key });
      cx.say('Profil rasmi yangilandi!');
      cx.reloadMe();
    } catch (err) { cx.setError(err.message); }
  };
  return (
    <>
      <Card title="Profil" icon={faUser}>
        <label className="avatar-picker">{u.avatar_url ? <img src={u.avatar_url} alt="" /> : <span>Rasm yuklash</span>}<input type="file" accept="image/*" onChange={onAvatar} /></label>
        <Field label="Ism" value={f.first_name} onChange={v => set('first_name', v)} />
        <Field label="Familiya" value={f.last_name} onChange={v => set('last_name', v)} />
        <Field label="Bio" area value={f.bio} onChange={v => set('bio', v)} />
        <Field label="Fanlar" value={f.topics} onChange={v => set('topics', v)} />
        <div className="actions">
          <Btn icon={faFloppyDisk} onClick={async () => { const r = await cx.call('profile.update', f); if (r) { cx.say(r.message); cx.reloadMe(); } }}>Saqlash</Btn>
          <Btn soft danger icon={faRightFromBracket} onClick={cx.doLogout}>Chiqish</Btn>
        </div>
      </Card>
      <Card title="Ulangan akkauntlar" icon={faKey}>
        <p>Google: <b>{u.google_linked ? 'Ulangan ✅' : 'Ulanmagan'}</b></p>
        {!u.google_linked && <a className="btn soft" href="/api/auth/link/google?return_to=/profile">Google akkauntni ulash</a>}
        <p style={{ marginTop: 12 }}>Telegram: <b>{u.telegram_linked ? 'Ulangan ✅' : 'Ulanmagan'}</b></p>
        {!u.telegram_linked && <TelegramWidget botUsername={cx.botUsername} linkMode onAuth={async tg => { await loginWithTelegram(tg, true); cx.say('Telegram ulandi!'); cx.reloadMe(); }} />}
      </Card>
    </>
  );
}

function AdminPage({ cx }) {
  const [sub, setSub] = useState('overview');
  const [data, setData] = useState(null);
  const [aiForm, setAiForm] = useState({ id: 0, name: '', provider: 'groq', models: '', default_model: '', api_key: '', base_url: '', is_default: true });
  const load = () => {
    const action = sub === 'ai-tools' ? 'owner.ai.keys' : ({ overview: 'admin.overview', pending: 'admin.pending', users: 'admin.users' }[sub] || 'admin.overview');
    cx.call(action).then(r => r && setData(r));
  };
  useEffect(() => { load(); }, [sub]);
  const aiModelList = [...new Set(String(aiForm.models || '').split(/[\n,;]/).map(x => x.trim()).filter(Boolean))];
  const onModelsChange = v => {
    const nextList = [...new Set(String(v || '').split(/[\n,;]/).map(x => x.trim()).filter(Boolean))];
    setAiForm(x => ({ ...x, models: v, default_model: nextList.includes(x.default_model) ? x.default_model : (nextList[0] || '') }));
  };
  return (
    <>
      <Chips options={[['overview', 'Umumiy'], ['pending', 'Tasdiqlash'], ['users', 'Foydalanuvchilar'], ...(cx.user?.is_owner ? [['ai-tools', 'AI Tools']] : [])]} value={sub} onChange={setSub} />
      {sub === 'overview' && data && (
        <Card title="Umumiy statistika" icon={faShieldHalved}>
          <div className="stats s3">
            <div><b>{data.users}</b><small>Foydalanuvchi</small></div>
            <div><b>{data.materials}</b><small>Material</small></div>
            <div><b>{data.stars}</b><small>Sotuv ⭐</small></div>
          </div>
        </Card>
      )}
      {sub === 'pending' && data && (
        <Card title="Kutilayotgan arizalar" icon={faCertificate}>
          {(data.mentors || []).map(m => (
            <div className="row" key={`m-${m.id}`}><span><b>{m.name}</b> · {m.topics}</span><div className="actions"><Btn onClick={async () => { await cx.call('admin.decide', { type: 'mentor', id: m.id, approve: true }); load(); }}>✓</Btn><Btn soft danger onClick={async () => { await cx.call('admin.decide', { type: 'mentor', id: m.id, approve: false }); load(); }}>✕</Btn></div></div>
          ))}
          {(data.materials || []).map(m => (
            <div className="row" key={`mat-${m.id}`}><span><b>{m.title}</b> · {m.price} ⭐</span><div className="actions"><Btn onClick={async () => { await cx.call('admin.decide', { type: 'mat', id: m.id, approve: true }); load(); }}>✓</Btn><Btn soft danger onClick={async () => { await cx.call('admin.decide', { type: 'mat', id: m.id, approve: false }); load(); }}>✕</Btn></div></div>
          ))}
        </Card>
      )}
      {sub === 'users' && (
        <Card title="Foydalanuvchilar">
          {(data || []).map(u => (
            <div className="row" key={u.id}><span><b>{u.name}</b><small> · {u.email || u.username || u.id}</small></span><Btn soft danger={!u.is_banned} icon={faBan} onClick={async () => { await cx.call('admin.ban', { id: u.id, banned: !u.is_banned }); load(); }}>{u.is_banned ? 'Ochish' : 'Bloklash'}</Btn></div>
          ))}
        </Card>
      )}
      {sub === 'ai-tools' && cx.user?.is_owner && (
        <Card title="UzFPS AI · AI Tools" icon={faRobot}>
          <Field label="Kalit nomi" value={aiForm.name} onChange={v => setAiForm(x => ({ ...x, name: v }))} />
          <label className="field"><span>Provayder</span><select value={aiForm.provider} onChange={e => setAiForm(x => ({ ...x, provider: e.target.value }))}>{['groq', 'openai', 'gemini', 'anthropic', 'cohere', 'openrouter', 'deepseek', 'together', 'cerebras', 'fireworks', 'mistral', 'custom'].map(p => <option key={p} value={p}>{p}</option>)}</select></label>
          {aiForm.provider === 'custom' && <Field label="Base URL" value={aiForm.base_url} onChange={v => setAiForm(x => ({ ...x, base_url: v }))} />}
          <Field area label="Modellar (har qatorda bitta)" value={aiForm.models} onChange={onModelsChange} />
          <label className="field"><span>Asosiy model</span><select value={aiForm.default_model} onChange={e => setAiForm(x => ({ ...x, default_model: e.target.value }))}>{aiModelList.map(m => <option key={m} value={m}>{m}</option>)}</select></label>
          <Field label="API kalit" type="password" value={aiForm.api_key} onChange={v => setAiForm(x => ({ ...x, api_key: v }))} />
          <Btn icon={faFloppyDisk} onClick={async () => { const r = await cx.call('owner.ai.key.save', { ...aiForm, models: aiModelList }); if (r) { cx.say(r.message); load(); } }}>Saqlash</Btn>
          <div className="list" style={{ marginTop: 12 }}>
            {(data?.items || []).map(item => (
              <div className="row" key={item.id}><span><b>{item.name}</b> ({item.provider} · {item.default_model})</span><Btn soft danger icon={faTrash} onClick={async () => { await cx.call('owner.ai.key.delete', { id: item.id }); load(); }} /></div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}

function SimpleListPage({ cx, title, icon, action, render }) {
  const [items, setItems] = useState(null);
  useEffect(() => { cx.call(action).then(r => r && setItems(r)); }, [action]);
  return <Card title={title} icon={icon}><div className="list">{(items || []).map(render)}</div></Card>;
}

function App() {
  const [route, setRoute] = useState(() => parseRoute());
  const [user, setUser] = useState(null);
  const [botUsername, setBotUsername] = useState('');
  const [home, setHome] = useState(null);
  const [ready, setReady] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const say = m => { setToast(m); setTimeout(() => setToast(''), 3200); };

  const call = async (action, payload = {}) => {
    setError('');
    try { return await apiCall(action, payload); }
    catch (err) {
      if (err.code === 'AUTH_REQUIRED') { setLoginOpen(true); return null; }
      setError(err.message);
      return null;
    }
  };

  const reloadMe = async () => {
    const me = await fetchMe();
    setUser(me.user || null);
    if (me.bot_username) setBotUsername(me.bot_username);
    if (me.user?.onboarded) {
      const h = await apiCall('dashboard').catch(() => null);
      if (h) setHome(h);
    }
    setReady(true);
  };

  useEffect(() => {
    reloadMe();
    const onPop = () => setRoute(parseRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = (tab, p = {}) => {
    const nextPath = buildPath(tab, p);
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
    setRoute({ tab, p });
    setMenu(false);
    setError('');
    window.scrollTo?.(0, 0);
  };

  const doLogout = async () => {
    await logout();
    setUser(null);
    setHome(null);
    go('home');
    say('Tizimdan chiqdingiz.');
  };

  const cx = { user, home, botUsername, call, say, setError, go, reloadMe, doLogout, openLogin: () => setLoginOpen(true) };

  if (!ready) return <div className="gate"><div className="mark big">TF</div><h2>Yuklanmoqda…</h2></div>;
  if (user && !user.onboarded) return <Onboarding user={user} grades={home?.grades} call={call} onDone={() => reloadMe()} />;

  const needsAuth = !user && !PUBLIC_TABS.has(route.tab);
  const page = needsAuth ? (
    <Card title="Kirish talab qilinadi" icon={faRightToBracket}>
      <p className="muted">Bu bo‘limdan foydalanish uchun Google yoki Telegram orqali kiring.</p>
      <Btn icon={faRightToBracket} onClick={() => setLoginOpen(true)}>Kirish</Btn>
    </Card>
  ) : ({
    home: <HomePage cx={cx} />,
    news: <SimpleListPage cx={cx} title="Yangiliklar" icon={faBullhorn} action="news.list" render={n => <article className="item" key={n.id}><p className="prewrap">{n.text}</p><small>{String(n.created_at || '').slice(0, 10)}</small></article>} />,
    mentors: <SimpleListPage cx={cx} title="Mentorlar" icon={faGraduationCap} action="mentors.list" render={m => <article className="item" key={m.id} onClick={() => go('mentor', { id: m.id })}><b>{m.name}</b><p>{m.topics}</p><small>⭐ {m.mentor_rating} ({m.mentor_votes})</small></article>} />,
    market: <MarketPage cx={cx} />,
    material: <MaterialView cx={cx} id={route.p.id} />,
    chats: <ChatsPage cx={cx} peerParam={route.p.peer} />,
    profile: <ProfilePage cx={cx} />,
    admin: user?.is_admin ? <AdminPage cx={cx} /> : <p className="muted">Ruxsat yo‘q.</p>,
    about: <Card title="Biz haqimizda" icon={faCircleInfo}><p>TeachForward.online — o‘quvchilar va mentorlar uchun zamonaviy peer-mentoring va materiallar platformasi.</p></Card>
  }[route.tab] || <HomePage cx={cx} />);

  return (
    <div className="app-shell is-auth">
      {menu && <button aria-label="Menyuni yopish" className="sidebar-backdrop" onClick={() => setMenu(false)} />}
      <aside className={`sidebar ${menu ? 'open' : ''}`}>
        <button className="sidebar-brand" onClick={() => go('home')}>
          <span className="sidebar-brand-mark">TF</span>
          <span className="sidebar-brand-copy"><b>TeachForward</b><small>ONLINE PLATFORM</small></span>
        </button>
        <div className="sidebar-scroll">
          {NAV.filter(([id]) => id !== 'admin' || user?.is_admin).map(([id, icon, label]) => (
            <button key={id} className={`side-link ${route.tab === id ? 'active' : ''}`} onClick={() => go(id)}>
              <I icon={icon} /><span>{label}</span>
            </button>
          ))}
        </div>
        <div className="sidebar-bottom">
          {user
            ? <button className="sidebar-profile" onClick={() => go('profile')}><span className="avatar sidebar-avatar">{user.avatar_url ? <img src={user.avatar_url} alt="" /> : (user.first_name || 'U')[0]}</span><span className="profile-meta"><b>{user.name}</b><small>{user.grade ? `${user.grade}-sinf` : 'A’zo'}</small></span><I icon={faArrowRight} /></button>
            : <Btn icon={faRightToBracket} onClick={() => setLoginOpen(true)}>Kirish</Btn>}
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left"><button className="menu-btn" onClick={() => setMenu(!menu)}><I icon={menu ? faXmark : faBars} /></button><b>TeachForward.online</b></div>
          <div className="topbar-right">
            {user ? <div className="points-pill"><I icon={faStar} /><b>{user.points}</b><small>ball</small></div> : <Btn soft onClick={() => setLoginOpen(true)}>Kirish</Btn>}
          </div>
        </header>
        <main className="main-content">
          {error && <div className="alert"><I icon={faCircleInfo} /> {error}</div>}
          {toast && <div className="toast"><I icon={faCheck} /> {toast}</div>}
          {page}
        </main>
      </div>
      {loginOpen && (
        <LoginModal
          botUsername={botUsername}
          returnTo={window.location.pathname}
          onClose={() => setLoginOpen(false)}
          onTelegramSuccess={async tgUser => {
            try {
              await loginWithTelegram(tgUser);
              setLoginOpen(false);
              await reloadMe();
              say('Xush kelibsiz!');
            } catch (err) { setError(err.message); }
          }}
        />
      )}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
