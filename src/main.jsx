import React, { useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { FontAwesomeIcon as I } from '@fortawesome/react-fontawesome';
import {
  faHouse, faUser, faGraduationCap, faMagnifyingGlass, faStore, faGamepad, faBrain,
  faChartLine, faShieldHalved, faPaperPlane, faFloppyDisk, faArrowRight, faStar,
  faCircleInfo, faBars, faXmark, faCheck, faRotate, faFileLines, faKey, faTrash,
  faPen, faCertificate, faBullhorn, faBan, faDownload, faBook, faComments, faEye,
  faRobot, faRightFromBracket, faRightToBracket, faCirclePlay, faAt, faWallet, faUpload, faLink, faImage, faShareNodes
} from '@fortawesome/free-solid-svg-icons';
import './style.css';
import { apiCall, fetchMe, loginWithTelegram, logout, prettySize, uploadToR2 } from './lib/api.js';
import { markdownToSafeHtml } from './lib/richText.js';

const NAV = [
  ['home', faHouse, 'Bosh sahifa'],
  ['media', faCirclePlay, 'Media'],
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

const PUBLIC_TABS = new Set(['home', 'media', 'mediaView', 'news', 'mentors', 'mentor', 'market', 'material', 'search', 'about', 'handle']);

function parseRoute() {
  const parts = window.location.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  const tab = parts[0] || 'home';
  const id = parts[1] || '';
  if (tab.startsWith('@') && tab.length > 1) return { tab: 'handle', p: { username: tab.slice(1) } };
  if (tab === 'media' && id) return { tab: 'mediaView', p: { id } };
  if (tab === 'material' && id) return { tab: 'material', p: { id } };
  if (tab === 'mentor' && id) return { tab: 'mentor', p: { id } };
  if (tab === 'chats' && id) return { tab: 'chats', p: { peer: id } };
  return { tab: ['home', 'media', 'news', 'mentors', 'market', 'chats', 'games', 'daily', 'progress', 'profile', 'settings', 'about', 'search', 'admin'].includes(tab) ? tab : 'home', p: {} };
}

function buildPath(tab, p = {}) {
  if (tab === 'home') return '/';
  if (tab === 'handle' && p.username) return `/@${String(p.username).replace(/^@+/, '')}`;
  if (tab === 'mediaView' && p.id) return `/media/${p.id}`;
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
    <div className="login-modal-backdrop" onClick={onClose}>
      <div className="login-modal-card" onClick={e => e.stopPropagation()}>
        <div className="login-modal-logo">TF</div>
        <h3>TeachForward.online</h3>
        <p className="muted">Google yoki Telegram akkauntingiz orqali bir bosishda tizimga kiring.</p>
        <a className="btn google-btn" style={{ textDecoration: 'none', marginTop: 0 }} href={`/api/auth/google?return_to=${encodeURIComponent(returnTo || '/')}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.83z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.11A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.27 14.29a7.2 7.2 0 0 1 0-4.58V6.6H1.27a12 12 0 0 0 0 10.8l4-3.11z"/><path fill="#EA4335" d="M12 4.77c1.76 0 3.34.6 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.6l4 3.11C6.22 6.88 8.87 4.77 12 4.77z"/></svg>
          <span>Google orqali kirish</span>
        </a>
        <div className="login-divider">yoki</div>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
          <TelegramWidget botUsername={botUsername} onAuth={onTelegramSuccess} />
        </div>
        <Btn soft onClick={onClose}>Bekor qilish</Btn>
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
      <section className="tf-hero">
        <div className="tf-hero-copy">
          <span className="tf-hero-kicker">TeachForward.online</span>
          <h1>{u ? `Xush kelibsiz, ${u.first_name || u.name}!` : 'Bilim ulash, birga rivojlan'}</h1>
          <p>O‘quvchilar va mentorlar uchun zamonaviy ta’lim maydoni, saralangan materiallar marketi va <b>UzFPS AI</b> yordamchisi — hammasi bitta joyda.</p>
          <div className="tf-hero-actions">
            <Btn icon={faStore} onClick={() => cx.go('market')}>Marketni ko‘rish</Btn>
            <button type="button" className="btn ghost" onClick={() => cx.go('mentors')}><I icon={faGraduationCap} /> Mentorlar</button>
            {u
              ? <button type="button" className="btn ghost" onClick={() => cx.go('chats', { peer: 'uzfps_ai' })}><I icon={faRobot} /> UzFPS AI</button>
              : <button type="button" className="btn ghost" onClick={cx.openLogin}><I icon={faRightToBracket} /> Kirish</button>}
          </div>
        </div>
        <div className="tf-hero-badge" aria-hidden="true"><I icon={faGraduationCap} /></div>
      </section>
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
          <div className="tf-grid">
            {pub.latestMaterials.map(m => (
              <article key={m.id} className="tf-card-item" onClick={() => cx.go('material', { id: m.id })}>
                <b>{m.title}</b>
                <p>{m.description || 'Tavsif kiritilmagan.'}</p>
                <div className="tf-card-meta">
                  <span><I icon={faEye} /> {m.views}</span>
                  <span className={`tf-price-pill ${m.price > 0 ? 'paid' : ''}`}>{m.price > 0 ? `${m.price} ⭐` : 'Bepul'}</span>
                </div>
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
        <div className="tf-grid">
          {(data?.items || []).map(m => (
            <article key={m.id} className="tf-card-item" onClick={() => cx.go('material', { id: m.id })}>
              <b>{m.title}</b>
              <p>{m.description || 'Tavsif kiritilmagan.'}</p>
              <div className="tf-card-meta">
                <span><I icon={faEye} /> {m.views}{m.subject || m.category ? ` · ${m.subject || m.category}` : ''}</span>
                <span className={`tf-price-pill ${m.price > 0 ? 'paid' : ''}`}>{m.price > 0 ? `${m.price} ⭐` : 'Bepul'}</span>
              </div>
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

function MentionText({ text, go, className = 'prewrap' }) {
  const s = String(text || '');
  const parts = s.split(/((?:^|[\s(])@[a-zA-Z0-9_]{4,20})/g);
  return (
    <span className={className}>
      {parts.map((part, i) => {
        const m = part.match(/^([\s(]?)(@([a-zA-Z0-9_]{4,20}))$/);
        if (!m) return <React.Fragment key={i}>{part}</React.Fragment>;
        return (
          <React.Fragment key={i}>
            {m[1]}
            <button type="button" className="mention-link" onClick={e => { e.stopPropagation(); go('handle', { username: m[3].toLowerCase() }); }}>{m[2]}</button>
          </React.Fragment>
        );
      })}
    </span>
  );
}

function VerifiedBadge() {
  return (
    <span className="tf-verified" title="Tasdiqlangan rasmiy akkaunt" aria-label="Tasdiqlangan">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 2l2.6 2.1 3.3-.2 1.2 3.1 2.9 1.6-.9 3.2.9 3.2-2.9 1.6-1.2 3.1-3.3-.2L12 22l-2.6-2.1-3.3.2-1.2-3.1-2.9-1.6.9-3.2-.9-3.2 2.9-1.6 1.2-3.1 3.3.2L12 2z" fill="#229ed9"/>
        <path d="M8.7 12.2l2.2 2.2 4.6-4.7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    </span>
  );
}

function fmtChatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function fmtChatDay(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  const yest = new Date(Date.now() - 86400e3);
  if (d.toDateString() === today.toDateString()) return 'Bugun';
  if (d.toDateString() === yest.toDateString()) return 'Kecha';
  return d.toLocaleDateString('uz-UZ', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function ChatsPage({ cx, peerParam }) {
  const [list, setList] = useState([]);
  const [peer, setPeer] = useState(peerParam || '');
  const [msgs, setMsgs] = useState([]);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [busyMsg, setBusyMsg] = useState(null);
  const [animateId, setAnimateId] = useState(null);
  const [typedText, setTypedText] = useState('');
  const endRef = useRef(null);

  const peerStr = String(peer || '');
  const isAI = peerStr === 'uzfps_ai';
  const isSys = peerStr === 'teachforward_sys';
  const isChannel = peerStr === 'news_channel';
  const isWallet = peerStr === 'wallet_sys';
  const isReadOnly = isSys || isChannel || isWallet;
  const activePeer = list.find(x => String(x.id) === peerStr);

  const loadList = () => cx.call('chat.list').then(r => r && setList(r));
  const loadMsgs = p => p && cx.call('chat.messages', { peer: p }).then(r => { if (r) { setMsgs(r); if (String(p) === 'teachforward_sys' || String(p) === 'news_channel') loadList(); } });

  useEffect(() => { loadList(); }, []);
  useEffect(() => { if (peerParam) setPeer(peerParam); }, [peerParam]);
  useEffect(() => { if (peer) loadMsgs(peer); else setMsgs([]); }, [peer]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs.length, typedText, sending]);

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
    if (!body.trim() || sending || isReadOnly) return;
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

  const handleSysAction = async (msg, act) => {
    if (act.type === 'navigate') {
      cx.go(act.tab, act.id ? { id: act.id } : act.peer ? { peer: act.peer } : {});
      return;
    }
    if (act.type === 'decision') {
      setBusyMsg(msg.id);
      try {
        const r = await cx.call('system.action', {
          message_id: msg.id,
          target_type: act.target_type,
          target_id: act.target_id,
          approve: act.approve
        });
        if (r) {
          cx.say(r.message);
          setMsgs(prev => prev.map(x => x.id === msg.id ? { ...x, action_status: r.action_status } : x));
        }
      } finally { setBusyMsg(null); }
    }
  };

  const renderAvatar = u => {
    if (u.avatar_url) return <img className="chat-av" src={u.avatar_url} alt="" />;
    if (u.is_system) return <span className="chat-av sys">TF</span>;
    if (u.is_channel) return <span className="chat-av chan"><I icon={faBullhorn} /></span>;
    if (u.is_wallet) return <span className="chat-av wallet"><I icon={faWallet} /></span>;
    if (u.is_ai) return <span className="chat-av ai">AI</span>;
    return <span className="chat-av">{(u.name || 'U')[0]}</span>;
  };

  return (
    <section className={`tf-chat-shell ${peer ? 'has-active' : ''}`}>
      <aside className="tf-chat-sidebar">
        <div className="tf-chat-sidebar-head"><b>Suhbatlar</b><small>{list.length} ta chat</small></div>
        <div className="tf-chat-list">
          {list.map(u => {
            const active = String(u.id) === peerStr;
            return (
              <button key={u.id} type="button" className={`tf-chat-row ${active ? 'active' : ''} ${u.is_system ? 'is-sys' : ''} ${u.is_ai ? 'is-ai' : ''}`} onClick={() => setPeer(u.id)}>
                {renderAvatar(u)}
                <span className="tf-chat-row-body">
                  <span className="tf-chat-row-top">
                    <b className="tf-chat-name">{u.name}{u.verified && <VerifiedBadge />}</b>
                    <small className="tf-chat-time">{fmtChatTime(u.created_at)}</small>
                  </span>
                  <span className="tf-chat-row-bottom">
                    <span className="tf-chat-preview">{u.last}</span>
                    {Number(u.unread) > 0 && <span className="tf-unread">{u.unread}</span>}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="tf-chat-main">
        {!peer ? (
          <div className="tf-chat-empty">
            <div className="chat-av sys" style={{ width: 56, height: 56, fontSize: 20 }}>TF</div>
            <h3>Suhbatni tanlang</h3>
            <p className="muted">Rasmiy bildirishnomalar uchun <b>TeachForward</b>, savollar uchun <b>UzFPS AI</b> ni oching.</p>
          </div>
        ) : (
          <>
            <header className="tf-chat-head">
              <button type="button" className="tf-chat-back" onClick={() => setPeer('')}>←</button>
              {activePeer ? renderAvatar(activePeer) : <span className="chat-av sys">{isSys ? 'TF' : isAI ? 'AI' : 'S'}</span>}
              <div className="tf-chat-head-meta">
                <b className="tf-chat-name">{isSys ? 'TeachForward' : isChannel ? 'Rasmiy kanal' : isWallet ? 'Hamyon' : isAI ? 'UzFPS AI' : (activePeer?.name || 'Suhbat')}{(isReadOnly || activePeer?.verified) && <VerifiedBadge />}</b>
                <small>{isSys ? '@teachforward · Rasmiy tizim' : isChannel ? '@news · Rasmiy e’lonlar kanali' : isWallet ? '@wallet · Credits hamyoni' : isAI ? 'AI ta’lim yordamchisi' : (activePeer?.username ? '@' + activePeer.username : 'Shaxsiy suhbat')}</small>
              </div>
            </header>

            <div className="tf-chat-messages">
              {msgs.length === 0 && <div className="tf-chat-empty-small muted">Hozircha xabarlar yo‘q.</div>}
              {msgs.map((m, i) => {
                const prevDay = i > 0 ? fmtChatDay(msgs[i - 1].created_at) : '';
                const curDay = fmtChatDay(m.created_at);
                const mine = !isReadOnly && Number(m.sender_id) === Number(cx.user?.id);
                const aiReply = isAI && m.role === 'assistant';
                const text = aiReply && animateId === m.id ? typedText : m.body;
                return (
                  <React.Fragment key={m.id}>
                    {curDay && curDay !== prevDay && <div className="tf-date-pill"><span>{curDay}</span></div>}
                    <div className={`tf-bubble ${mine ? 'mine' : ''} ${isReadOnly ? 'sys-card' : ''} ${aiReply ? 'ai-card' : ''}`}>
                      {isReadOnly && m.title && <div className="tf-sys-title">{m.title}</div>}
                      {m.image_url && <img className="chat-image" src={m.image_url} alt="" loading="lazy" />}
                      <div className="tf-bubble-body">{aiReply ? <AIFormattedText value={text} /> : <MentionText text={text} go={cx.go} />}</div>
                      {isSys && m.action_status && <div className="tf-sys-status">{m.action_status}</div>}
                      {isSys && !m.action_status && Array.isArray(m.actions) && m.actions.length > 0 && (
                        <div className="tf-sys-actions">
                          {m.actions.map((act, idx) => (
                            <button
                              key={idx}
                              type="button"
                              disabled={busyMsg === m.id}
                              className={`tf-sys-btn ${act.style === 'primary' ? 'primary' : act.style === 'danger' ? 'danger' : ''}`}
                              onClick={() => handleSysAction(m, act)}
                            >
                              {act.label}
                            </button>
                          ))}
                        </div>
                      )}
                      {isChannel && m.link_url && (
                        <div className="tf-sys-actions">
                          {m.link_url.startsWith('/') ? (
                            <button type="button" className="tf-sys-btn primary" onClick={() => {
                              const parts = m.link_url.replace(/^\/+/, '').split('/');
                              cx.go(parts[0] || 'home', parts[0] === 'material' ? { id: parts[1] } : parts[0] === 'chats' ? { peer: parts[1] } : {});
                            }}>{m.link_label || 'Ochish'}</button>
                          ) : (
                            <a className="tf-sys-btn primary" href={m.link_url} target="_blank" rel="noreferrer">{m.link_label || 'Havolani ochish'}</a>
                          )}
                        </div>
                      )}
                      <small className="tf-bubble-time">{fmtChatTime(m.created_at)}</small>
                    </div>
                  </React.Fragment>
                );
              })}
              {sending && isAI && <div className="ai-typing-bubble"><span>UzFPS AI javob tayyorlamoqda</span><i /><i /><i /></div>}
              <div ref={endRef} />
            </div>

            {isReadOnly ? (
              <div className="tf-sys-footer"><VerifiedBadge /> {isChannel ? 'Rasmiy kanal — faqat admin/owner e’lon joylaydi.' : isWallet ? 'Hamyon chati — v4.4 da chek va Credits shu yerda ishlaydi.' : 'Bu rasmiy bildirishnomalar kanali — javob yozish talab etilmaydi.'}</div>
            ) : (
              <div className="tf-chat-compose">
                <textarea rows="1" placeholder={isAI ? 'UzFPS AI’ga savol yozing…' : 'Xabar yozing…'} value={body} onChange={e => setBody(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                <button type="button" disabled={sending || !body.trim()} onClick={send}>{sending ? '…' : <I icon={faPaperPlane} />}</button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function MentorProfilePage({ cx, id }) {
  const [data, setData] = useState(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    setData(null); setMissing(false);
    cx.call('mentor.profile', { mentor_id: id }).then(r => {
      if (r) setData(r);
      else setMissing(true);
    });
  }, [id]);
  if (missing) return <Card title="Mentor topilmadi" icon={faGraduationCap}><p className="muted">Bu mentor profili mavjud emas yoki tasdiqlanmagan.</p><Btn soft onClick={() => cx.go('mentors')}>Mentorlar ro‘yxati</Btn></Card>;
  if (!data) return <Card><p className="muted">Yuklanmoqda…</p></Card>;
  const m = data.mentor || {};
  return (
    <>
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          {m.avatar_url
            ? <img className="chat-av" style={{ width: 68, height: 68 }} src={m.avatar_url} alt="" />
            : <span className="chat-av sys" style={{ width: 68, height: 68, fontSize: 24 }}>{(m.name || 'M')[0]}</span>}
          <div>
            <h2 style={{ margin: 0 }}>{m.name}</h2>
            <small className="muted">
              {m.username ? `@${m.username} · ` : ''}
              {m.grade ? `${m.grade}-sinf · ` : ''}
              ⭐ {m.mentor_rating || 0} ({m.mentor_votes || 0} ta baho)
            </small>
          </div>
        </div>
        {m.topics && <p style={{ marginTop: 12 }}><b>Fanlar:</b> {m.topics}</p>}
        {m.bio && <p className="prewrap">{m.bio}</p>}
        {m.experience && <p className="prewrap"><b>Tajriba:</b> {m.experience}</p>}
        {m.availability && <p className="prewrap"><b>Bo‘sh vaqt:</b> {m.availability}</p>}
        <div className="actions" style={{ marginTop: 12 }}>
          {!data.is_self && <Btn icon={faComments} onClick={() => cx.go('chats', { peer: m.id })}>Xabar yozish</Btn>}
          {m.username && <Btn soft onClick={() => cx.go('handle', { username: m.username })}>@{m.username}</Btn>}
          <Btn soft onClick={() => cx.go('mentors')}>← Mentorlar</Btn>
        </div>
      </Card>
      {(data.certificates || []).length > 0 && (
        <Card title="Sertifikatlar" icon={faCertificate}>
          <div className="tf-grid">
            {data.certificates.map(c => (
              <article className="item" key={c.id}>
                {c.image_url && <img src={c.image_url} alt={c.title} style={{ width: '100%', borderRadius: 10, marginBottom: 8, maxHeight: 220, objectFit: 'cover' }} />}
                <b>{c.title}</b>
                <p className="muted" style={{ margin: '4px 0' }}>{[c.issuer, c.year].filter(Boolean).join(' · ')}</p>
                {c.link && <a className="btn soft" href={c.link} target="_blank" rel="noreferrer"><I icon={faLink} /> Sertifikat havolasi</a>}
              </article>
            ))}
          </div>
        </Card>
      )}
      <Card title="Mentor materiallari" icon={faBook}>
        {(data.materials || []).length === 0 ? (
          <p className="muted">Hozircha tasdiqlangan materiallar yo‘q.</p>
        ) : (
          <div className="tf-grid">
            {data.materials.map(mat => (
              <article className="item" key={mat.id} onClick={() => cx.go('material', { id: mat.id })}>
                <b>{mat.title}</b>
                <p className="muted">{mat.subject || mat.category || 'Material'}</p>
                <small>{mat.price > 0 ? `${mat.price} ⭐` : 'Bepul'} · 👁 {mat.views}</small>
              </article>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

function MediaPage({ cx }) {
  const [kind, setKind] = useState('all');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    cx.call('media.list', { kind }).then(r => { if (r) setItems(r); setLoading(false); });
  }, [kind]);
  return (
    <>
      <Card title="Media" icon={faCirclePlay}>
        <p className="muted" style={{ marginTop: 0 }}>
          Barcha video, audio va podkastlar rasmiy <button type="button" className="link-inline" onClick={() => cx.go('handle', { username: 'media' })}><b>Media</b> <VerifiedBadge /> (@media)</button> nomidan joylanadi.
        </p>
        <Chips options={[['all', 'Hammasi'], ['video', 'Video'], ['audio', 'Audio'], ['podcast', 'Podkast'], ['document', 'Hujjat']]} value={kind} onChange={setKind} />
      </Card>
      {loading && <Card><p className="muted">Yuklanmoqda…</p></Card>}
      {!loading && items.length === 0 && <Card><p className="muted">Hozircha media joylanmagan.</p></Card>}
      <div className="tf-grid media-grid">
        {items.map(m => (
          <article className="card media-tile" key={m.id} onClick={() => cx.go('mediaView', { id: m.id })}>
            <div className="media-thumb">
              {m.thumbnail_url ? <img src={m.thumbnail_url} alt={m.title} loading="lazy" /> : <div className="media-thumb-ph"><I icon={faCirclePlay} /></div>}
              <span className="media-badge">{m.kind}</span>
            </div>
            <h4 className="media-tile-title">{m.title}</h4>
            <div className="media-foot">
              <small className="tf-chat-name"><b>Media</b> <VerifiedBadge /></small>
              <small className="muted"><I icon={faEye} /> {m.views}</small>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

function MediaWatchPage({ cx, id }) {
  const [item, setItem] = useState(null);
  const [more, setMore] = useState([]);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    setItem(null); setMissing(false);
    cx.call('media.view', { id }).then(r => { if (r) setItem(r); else setMissing(true); });
    cx.call('media.list', { kind: 'all' }).then(r => r && setMore((r || []).filter(x => String(x.id) !== String(id)).slice(0, 8)));
  }, [id]);
  if (missing) return <Card title="Media topilmadi" icon={faCirclePlay}><Btn soft onClick={() => cx.go('media')}>← Media</Btn></Card>;
  if (!item) return <Card><p className="muted">Yuklanmoqda…</p></Card>;
  const share = () => {
    const url = `${window.location.origin}/media/${item.id}`;
    navigator.clipboard?.writeText(url).then(() => cx.say('Havola nusxalandi!')).catch(() => cx.say(url));
  };
  return (
    <>
      <Card>
        {item.source_type === 'youtube' && item.embed_url && (
          <div className="media-frame"><iframe src={item.embed_url} title={item.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div>
        )}
        {item.source_type === 'r2' && item.kind === 'video' && item.file_url && (
          <video className="media-video" controls preload="metadata" src={item.file_url} />
        )}
        {item.source_type === 'r2' && (item.kind === 'audio' || item.kind === 'podcast') && item.file_url && (
          <audio className="media-audio" controls preload="metadata" src={item.file_url} />
        )}
        {item.source_type === 'r2' && item.kind === 'document' && item.file_url && (
          <a className="btn" href={item.file_url} target="_blank" rel="noreferrer"><I icon={faDownload} /> {item.file_name || 'Hujjatni ochish'}</a>
        )}
        {item.source_type === 'external' && item.external_url && (
          <a className="btn" href={item.external_url} target="_blank" rel="noreferrer"><I icon={faLink} /> Havolani ochish</a>
        )}
        <h2 style={{ margin: '12px 0 6px' }}>{item.title}</h2>
        <div className="media-watch-meta">
          <button type="button" className="link-inline" onClick={() => cx.go('handle', { username: 'media' })}><b>Media</b> <VerifiedBadge /> (@media)</button>
          <small className="muted"><I icon={faEye} /> {item.views} · {String(item.created_at || '').slice(0, 10)}</small>
          <Btn soft icon={faShareNodes} onClick={share}>Ulashish</Btn>
          <Btn soft onClick={() => cx.go('media')}>← Barchasi</Btn>
        </div>
        {item.description && <div className="media-desc"><MentionText text={item.description} go={cx.go} /></div>}
      </Card>
      {more.length > 0 && (
        <Card title="Boshqa media" icon={faCirclePlay}>
          <div className="tf-grid media-grid">
            {more.map(m => (
              <article className="card media-tile" key={m.id} onClick={() => cx.go('mediaView', { id: m.id })}>
                <div className="media-thumb">
                  {m.thumbnail_url ? <img src={m.thumbnail_url} alt={m.title} loading="lazy" /> : <div className="media-thumb-ph"><I icon={faCirclePlay} /></div>}
                  <span className="media-badge">{m.kind}</span>
                </div>
                <h4 className="media-tile-title">{m.title}</h4>
                <small className="muted"><I icon={faEye} /> {m.views}</small>
              </article>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}

function PublicProfilePage({ cx, username }) {
  const [data, setData] = useState(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    setData(null); setMissing(false);
    cx.call('profile.resolve', { username }).then(r => {
      if (r) setData(r);
      else setMissing(true);
    });
  }, [username]);
  if (missing) return <Card title={`@${username}`} icon={faAt}><p className="muted">Bunday @username topilmadi.</p><Btn soft onClick={() => cx.go('home')}>Bosh sahifa</Btn></Card>;
  if (!data) return <Card><p className="muted">Yuklanmoqda…</p></Card>;
  return (
    <Card>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        {data.avatar_url
          ? <img className="chat-av" style={{ width: 64, height: 64 }} src={data.avatar_url} alt="" />
          : <span className={`chat-av ${data.slug === 'news_channel' ? 'chan' : data.slug === 'wallet_sys' ? 'wallet' : 'sys'}`} style={{ width: 64, height: 64, fontSize: 22 }}>{(data.name || '@')[0]}</span>}
        <div>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>{data.name}{data.verified && <VerifiedBadge />}</h2>
          <small className="muted">@{data.username}{data.aliases?.length > 1 ? ` · Aliaslar: ${data.aliases.filter(a => a !== data.username).map(a => '@' + a).join(', ')}` : ''}</small>
        </div>
      </div>
      {data.description && <p className="prewrap" style={{ marginTop: 12 }}>{data.description}</p>}
      {data.bio && <p className="prewrap" style={{ marginTop: 12 }}>{data.bio}</p>}
      <div className="actions" style={{ marginTop: 12 }}>
        {data.slug === 'media_sys' && <Btn icon={faCirclePlay} onClick={() => cx.go('media')}>Media bo‘limini ochish</Btn>}
        {data.slug === 'news_channel' && <Btn icon={faBullhorn} onClick={() => cx.go('chats', { peer: 'news_channel' })}>Rasmiy kanalni ochish</Btn>}
        {data.slug === 'wallet_sys' && <Btn icon={faWallet} onClick={() => cx.go('chats', { peer: 'wallet_sys' })}>Hamyonni ochish</Btn>}
        {data.slug === 'teachforward_sys' && <Btn icon={faComments} onClick={() => cx.go('chats', { peer: 'teachforward_sys' })}>Tizim chatini ochish</Btn>}
        {data.type !== 'official' && data.id && Number(data.id) !== Number(cx.user?.id) && (
          <Btn icon={faComments} onClick={() => cx.go('chats', { peer: data.id })}>Xabar yozish</Btn>
        )}
      </div>
    </Card>
  );
}

function ProfilePage({ cx }) {
  const u = cx.user;
  const [f, setF] = useState({ first_name: u.first_name, last_name: u.last_name, grade: u.grade, bio: u.bio, topics: u.topics, availability: u.availability, experience: u.experience, show_last_name: u.show_last_name });
  const [uname, setUname] = useState(u.username || '');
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
      <Card title="@username va profil havolasi" icon={faAt}>
        <Field label="Username (4–20 ta kichik harf, raqam yoki _)" value={uname} onChange={setUname} placeholder="masalan: ali_dev" />
        <p className="muted" style={{ marginTop: 0 }}>
          Havolangiz: <b>teachforward.online/@{String(uname || u.username || 'username').toLowerCase().replace(/^@+/, '')}</b>
          <br /><small>30 kunda 1 marta o‘zgartirish mumkin. Rasmiy nomlar tizim uchun band qilingan.</small>
        </p>
        <div className="actions">
          <Btn icon={faCheck} onClick={async () => { const r = await cx.call('profile.username', { username: uname }); if (r) { cx.say(r.message); cx.reloadMe(); } }}>Username saqlash</Btn>
          {u.username && <Btn soft onClick={() => cx.go('handle', { username: u.username })}>Profilimni ko‘rish</Btn>}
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
  const [brForm, setBrForm] = useState({ target_role: 'all', title: '', body: '', link_url: '', link_label: '' });
  const [mdForm, setMdForm] = useState({ title: '', description: '', kind: 'video', source_type: 'youtube', external_url: '', r2_key: '', file_name: '', mime_type: '', file_size: 0, category: '' });
  const [uploading, setUploading] = useState(false);
  const load = () => {
    setData(null);
    const action = sub === 'ai-tools' ? 'owner.ai.keys'
      : sub === 'broadcast' ? 'broadcast.list'
      : sub === 'media' ? 'media.list'
      : sub === 'branding' ? 'branding.get'
      : ({ overview: 'admin.overview', pending: 'admin.pending', users: 'admin.users' }[sub] || 'admin.overview');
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
      <Chips options={[['overview', 'Umumiy'], ['pending', 'Tasdiqlash'], ['broadcast', 'Broadcast'], ['media', 'Media'], ['users', 'Foydalanuvchilar'], ...(cx.user?.is_owner ? [['branding', 'Brending'], ['ai-tools', 'AI Tools']] : [])]} value={sub} onChange={setSub} />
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
      {sub === 'broadcast' && (
        <Card title="Rasmiy kanalga Broadcast (@news)" icon={faBullhorn}>
          <label className="field"><span>Kimga yuborilsin?</span><select value={brForm.target_role} onChange={e => setBrForm(x => ({ ...x, target_role: e.target.value }))}><option value="all">Hammaga</option><option value="student">O‘quvchilarga</option><option value="mentor">Mentorlarga</option><option value="admin">Adminlarga</option></select></label>
          <Field label="Sarlavha (ixtiyoriy)" value={brForm.title} onChange={v => setBrForm(x => ({ ...x, title: v }))} />
          <Field area rows={4} label="Xabar matni" value={brForm.body} onChange={v => setBrForm(x => ({ ...x, body: v }))} />
          <Field label="Havola (ixtiyoriy, masalan /media yoki https://...)" value={brForm.link_url} onChange={v => setBrForm(x => ({ ...x, link_url: v }))} />
          <Field label="Tugma matni (ixtiyoriy)" value={brForm.link_label} onChange={v => setBrForm(x => ({ ...x, link_label: v }))} />
          <Btn icon={faPaperPlane} onClick={async () => { const r = await cx.call('admin.broadcast.send', brForm); if (r) { cx.say(r.message); setBrForm({ target_role: 'all', title: '', body: '', link_url: '', link_label: '' }); load(); } }}>Kanalga yuborish</Btn>
          <div className="list" style={{ marginTop: 14 }}>
            {(Array.isArray(data) ? data : []).map(b => (
              <div className="row" key={b.id}><span><b>{b.title || 'E’lon'}</b> <small>({b.target_role})</small><br /><small className="muted">{String(b.body || '').slice(0, 90)}</small></span><Btn soft danger icon={faTrash} onClick={async () => { await cx.call('admin.broadcast.delete', { id: b.id }); load(); }} /></div>
            ))}
          </div>
        </Card>
      )}
      {sub === 'media' && (
        <Card title="Media joylash (@media)" icon={faCirclePlay}>
          <p className="muted" style={{ marginTop: 0 }}>Joylangan barcha media saytda <b>Media</b> <VerifiedBadge /> nomidan chiqadi. Katta videolar uchun YouTube Unlisted tavsiya etiladi.</p>
          <Field label="Sarlavha" value={mdForm.title} onChange={v => setMdForm(x => ({ ...x, title: v }))} />
          <Field area label="Tavsif" value={mdForm.description} onChange={v => setMdForm(x => ({ ...x, description: v }))} />
          <label className="field"><span>Turi</span><select value={mdForm.kind} onChange={e => setMdForm(x => ({ ...x, kind: e.target.value }))}><option value="video">Video</option><option value="audio">Audio</option><option value="podcast">Podkast</option><option value="document">Hujjat (PDF)</option></select></label>
          <label className="field"><span>Manba</span><select value={mdForm.source_type} onChange={e => setMdForm(x => ({ ...x, source_type: e.target.value }))}><option value="youtube">YouTube (havola)</option><option value="r2">Fayl yuklash (R2, max 25 MB)</option><option value="external">Tashqi havola</option></select></label>
          {mdForm.source_type !== 'r2' ? (
            <Field label={mdForm.source_type === 'youtube' ? 'YouTube havolasi' : 'https:// havola'} value={mdForm.external_url} onChange={v => setMdForm(x => ({ ...x, external_url: v }))} placeholder="https://youtu.be/..." />
          ) : (
            <label className="field"><span><I icon={faUpload} /> Fayl tanlang (max 25 MB)</span><input type="file" onChange={async e => {
              const file = e.target.files?.[0]; if (!file) return;
              setUploading(true);
              try {
                const up = await uploadToR2(file, 'media');
                const autoTitle = up.file_name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
                const guessedKind = /^video\//i.test(up.mime_type) ? 'video' : /^audio\//i.test(up.mime_type) ? 'audio' : 'document';
                setMdForm(x => ({ ...x, title: x.title || autoTitle, kind: x.kind || guessedKind, r2_key: up.key, file_name: up.file_name, mime_type: up.mime_type, file_size: up.file_size }));
                cx.say('Fayl tayyor! Endi «Joylashtirish» tugmasini bosing.');
              } catch (err) { cx.setError(err.message); }
              finally { setUploading(false); }
            }} />{mdForm.file_name && <small className="muted">{mdForm.file_name} ({prettySize(mdForm.file_size)})</small>}</label>
          )}
          <div className="actions">
            <Btn icon={faFloppyDisk} disabled={uploading} onClick={async () => {
              if (!mdForm.title.trim()) return cx.setError('Media sarlavhasini kiriting.');
              if (mdForm.source_type === 'r2' && !mdForm.r2_key) return cx.setError('Avval fayl yuklang.');
              if (mdForm.source_type !== 'r2' && !mdForm.external_url.trim()) return cx.setError('Havolani kiriting.');
              const r = await cx.call('admin.media.save', mdForm);
              if (r) { cx.say(r.message); setMdForm({ title: '', description: '', kind: 'video', source_type: 'youtube', external_url: '', r2_key: '', file_name: '', mime_type: '', file_size: 0, category: '' }); load(); }
            }}>{uploading ? 'Fayl yuklanmoqda…' : 'Joylashtirish'}</Btn>
            <Btn soft icon={faCirclePlay} onClick={() => cx.go('media')}>Media bo‘limini ochish</Btn>
          </div>
          <div className="list" style={{ marginTop: 14 }}>
            {(Array.isArray(data) ? data : []).map(m => (
              <div className="row" key={m.id}><span><b>{m.title}</b> <small>· {m.kind} · {m.source_type}</small></span><Btn soft danger icon={faTrash} onClick={async () => { await cx.call('admin.media.delete', { id: m.id }); load(); }} /></div>
            ))}
          </div>
        </Card>
      )}
      {sub === 'branding' && cx.user?.is_owner && (
        <Card title="Platforma va Rasmiy akkauntlar rasmlari" icon={faImage}>
          <div className="row">
            <span><b>Platforma OG banneri</b><br /><small className="muted">Havola Telegram/WhatsApp’da ulashilganda chiqadi</small></span>
            <label className="btn soft">Yuklash<input type="file" accept="image/*" hidden onChange={async e => {
              const file = e.target.files?.[0]; if (!file) return;
              try { const up = await uploadToR2(file, 'brand'); await cx.call('owner.branding.save', { og_image_key: up.key }); cx.say('OG banner yangilandi!'); load(); }
              catch (err) { cx.setError(err.message); }
            }} /></label>
          </div>
          {data?.og_image_url && <img src={data.og_image_url} alt="OG" style={{ width: '100%', maxWidth: 360, borderRadius: 10, margin: '8px 0 14px' }} />}
          {[['teachforward_sys', 'TeachForward ✓ (@teachforward)'], ['wallet_sys', 'Hamyon ✓ (@wallet)'], ['news_channel', 'Rasmiy kanal ✓ (@news)'], ['media_sys', 'Media ✓ (@media)']].map(([slug, label]) => {
            const av = data?.official?.[slug]?.avatar_url;
            return (
              <div className="row" key={slug}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {av ? <img className="chat-av" src={av} alt="" /> : <span className="chat-av sys">{label[0]}</span>}
                  <b>{label}</b>
                </span>
                <label className="btn soft">Rasm<input type="file" accept="image/*" hidden onChange={async e => {
                  const file = e.target.files?.[0]; if (!file) return;
                  try { const up = await uploadToR2(file, 'brand'); await cx.call('owner.branding.save', { slug, avatar_key: up.key }); cx.say(`${label} rasmi yangilandi!`); load(); }
                  catch (err) { cx.setError(err.message); }
                }} /></label>
              </div>
            );
          })}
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
    media: <MediaPage cx={cx} />,
    mediaView: <MediaWatchPage cx={cx} id={route.p.id} />,
    handle: <PublicProfilePage cx={cx} username={route.p.username} />,
    news: <SimpleListPage cx={cx} title="Yangiliklar" icon={faBullhorn} action="news.list" render={n => <article className="item" key={n.id}><p className="prewrap">{n.text}</p><small>{String(n.created_at || '').slice(0, 10)}</small></article>} />,
    mentors: <SimpleListPage cx={cx} title="Mentorlar" icon={faGraduationCap} action="mentors.list" render={m => <article className="item" key={m.id} onClick={() => go('mentor', { id: m.id })}><b>{m.name}</b><p>{m.topics}</p><small>⭐ {m.mentor_rating} ({m.mentor_votes})</small></article>} />,
    mentor: <MentorProfilePage cx={cx} id={route.p.id} />,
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
        <nav className="mobile-nav">
          {[['home', faHouse, 'Bosh sahifa'], ['mentors', faGraduationCap, 'Mentorlar'], ['market', faStore, 'Market'], ['chats', faComments, 'Chats'], ['profile', faUser, 'Profil']].map(([id, icon, label]) => (
            <button key={id} type="button" className={route.tab === id ? 'active' : ''} onClick={() => go(id)}>
              <I icon={icon} /><small>{label}</small>
            </button>
          ))}
        </nav>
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
