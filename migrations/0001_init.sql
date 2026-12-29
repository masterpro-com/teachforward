-- TeachForward.online Cloudflare D1 schema (v4.0)
-- Evolved from TeachForward v3.1.1 with Google + Telegram OAuth, R2 keys, and dedicated chat/material_files tables.

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tg_id INTEGER UNIQUE,
  google_id TEXT UNIQUE,
  email TEXT,
  name TEXT NOT NULL,
  first_name TEXT,
  last_name TEXT DEFAULT '',
  username TEXT DEFAULT '',
  avatar_key TEXT DEFAULT '',
  grade TEXT DEFAULT '',
  subjects TEXT DEFAULT '[]',
  bio TEXT DEFAULT '',
  points INTEGER DEFAULT 0,
  referrer INTEGER,
  mentor_status TEXT DEFAULT 'none',
  mentor_rating REAL DEFAULT 0,
  mentor_votes INTEGER DEFAULT 0,
  is_banned INTEGER DEFAULT 0,
  topics TEXT DEFAULT '',
  availability TEXT DEFAULT '',
  experience TEXT DEFAULT '',
  show_last_name INTEGER DEFAULT 0,
  onboarded INTEGER DEFAULT 0,
  notify_bot INTEGER DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_users_mentor ON users(mentor_status, is_banned);
CREATE INDEX IF NOT EXISTS ix_users_points ON users(points DESC);

CREATE TABLE IF NOT EXISTS oauth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  provider TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_oauth_sessions_user ON oauth_sessions(user_id);

CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  mode TEXT DEFAULT 'login',
  user_id INTEGER,
  return_to TEXT DEFAULT '/',
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS extra_admins (
  user_id INTEGER PRIMARY KEY,
  added_by INTEGER,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  kind TEXT,
  note TEXT,
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_ledger_user ON ledger(user_id, id DESC);

CREATE TABLE IF NOT EXISTS materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  description TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  category TEXT DEFAULT '',
  kind TEXT DEFAULT 'text',
  price INTEGER DEFAULT 0,
  status TEXT DEFAULT 'pending',
  views INTEGER DEFAULT 0,
  purchases INTEGER DEFAULT 0,
  search_text TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_mat_status ON materials(status, owner_id);

CREATE TABLE IF NOT EXISTS material_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  material_id INTEGER NOT NULL,
  r2_key TEXT DEFAULT '',
  tg_file_id TEXT DEFAULT '',
  tg_chat_id INTEGER,
  tg_message_id INTEGER,
  file_name TEXT NOT NULL,
  mime_type TEXT DEFAULT '',
  file_size INTEGER DEFAULT 0,
  kind TEXT DEFAULT 'document',
  sort_order INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_mat_files ON material_files(material_id, sort_order);

CREATE TABLE IF NOT EXISTS material_views (
  material_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (material_id, user_id)
);

CREATE TABLE IF NOT EXISTS purchases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  buyer_id INTEGER NOT NULL,
  material_id INTEGER NOT NULL,
  seller_id INTEGER,
  stars INTEGER DEFAULT 0,
  charge_id TEXT NOT NULL UNIQUE,
  status TEXT DEFAULT 'paid',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_purchase_buyer ON purchases(buyer_id, material_id);

CREATE TABLE IF NOT EXISTS certificates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  issuer TEXT DEFAULT '',
  year TEXT DEFAULT '',
  link TEXT DEFAULT '',
  image_key TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_cert_owner ON certificates(owner_id);

CREATE TABLE IF NOT EXISTS help_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  mentor_id INTEGER,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  preferred_time TEXT DEFAULT '',
  status TEXT DEFAULT 'open',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER,
  student_id INTEGER NOT NULL,
  mentor_id INTEGER NOT NULL,
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  status TEXT DEFAULT 'scheduled',
  student_done INTEGER DEFAULT 0,
  mentor_done INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS connections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  mentor_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  ref_id INTEGER DEFAULT 0,
  remind_at INTEGER NOT NULL,
  reminded INTEGER DEFAULT 0,
  rated INTEGER DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE(student_id, mentor_id, kind, ref_id)
);
CREATE INDEX IF NOT EXISTS ix_conn_due ON connections(reminded, rated, remind_at);

CREATE TABLE IF NOT EXISTS mentor_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  connection_id INTEGER NOT NULL UNIQUE,
  rater_id INTEGER NOT NULL,
  mentor_id INTEGER NOT NULL,
  stars INTEGER NOT NULL,
  comment TEXT DEFAULT '',
  helpfulness INTEGER DEFAULT 0,
  clarity INTEGER DEFAULT 0,
  preparation INTEGER DEFAULT 0,
  communication INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_feedback_mentor ON mentor_feedback(mentor_id);

CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id INTEGER NOT NULL,
  recipient_id INTEGER NOT NULL,
  body TEXT DEFAULT '',
  image_key TEXT DEFAULT '',
  edited INTEGER DEFAULT 0,
  read_at TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_chat_pair ON chat_messages(sender_id, recipient_id, id DESC);
CREATE INDEX IF NOT EXISTS ix_chat_recipient ON chat_messages(recipient_id, id DESC);

CREATE TABLE IF NOT EXISTS ai_keys (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  provider TEXT NOT NULL,
  base_url TEXT DEFAULT '',
  models TEXT NOT NULL,
  default_model TEXT NOT NULL,
  api_key TEXT NOT NULL,
  active INTEGER DEFAULT 1,
  is_default INTEGER DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  body TEXT NOT NULL,
  key_id INTEGER DEFAULT 0,
  model TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_ai_messages_user ON ai_messages(user_id, id DESC);

CREATE TABLE IF NOT EXISTS game_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  question TEXT NOT NULL,
  options TEXT DEFAULT '[]',
  answer_idx INTEGER DEFAULT -1,
  explanation TEXT DEFAULT '',
  active INTEGER DEFAULT 1,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS game_answers (
  user_id INTEGER NOT NULL,
  item_id INTEGER NOT NULL,
  correct INTEGER DEFAULT 0,
  created_at TEXT,
  PRIMARY KEY (user_id, item_id)
);

CREATE TABLE IF NOT EXISTS daily_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL,
  options TEXT NOT NULL,
  answer_idx INTEGER NOT NULL,
  explanation TEXT DEFAULT '',
  active INTEGER DEFAULT 1,
  scheduled_date TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS daily_answers (
  user_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  q_id INTEGER NOT NULL,
  choice INTEGER,
  correct INTEGER,
  answered_at TEXT,
  PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS referrals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  referrer_id INTEGER NOT NULL,
  referred_id INTEGER NOT NULL UNIQUE,
  status TEXT DEFAULT 'pending',
  reward INTEGER DEFAULT 0,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS broadcast_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER,
  text TEXT,
  sent INTEGER DEFAULT 0,
  failed INTEGER DEFAULT 0,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_id INTEGER,
  target_id INTEGER,
  reason TEXT,
  status TEXT DEFAULT 'open',
  created_at TEXT
);
