-- TeachForward.online v4.3: @username + 5 Official Accounts & Aliases + Official News Channel (Broadcast) + Media

ALTER TABLE users ADD COLUMN username_updated_at TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS official_accounts (
  slug TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  primary_username TEXT NOT NULL UNIQUE,
  verified_type TEXT DEFAULT 'official',
  description TEXT DEFAULT '',
  avatar_color TEXT DEFAULT '#1f6feb',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS username_aliases (
  alias TEXT PRIMARY KEY,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  is_primary INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_alias_target ON username_aliases(target_type, target_id);

-- Seed 5 Official Accounts
INSERT OR IGNORE INTO official_accounts (slug, display_name, primary_username, verified_type, description, avatar_color, created_at) VALUES
  ('teachforward_sys', 'TeachForward', 'teachforward', 'system', 'Rasmiy tizim xabarlari, arizalar va moderatsiya.', '#1f6feb', datetime('now')),
  ('wallet_sys', 'Hamyon', 'wallet', 'wallet', 'Credits balansi, chek yuborish va to‘lov so‘rovlari (tez orada v4.4).', '#10b981', datetime('now')),
  ('news_channel', 'Rasmiy kanal', 'news', 'channel', 'TeachForward yangiliklari va rasmiy e’lonlar kanali.', '#6366f1', datetime('now')),
  ('media_sys', 'Media', 'media', 'media', 'Admin va Owner tomonidan joylangan video, audio va podkastlar.', '#ec4899', datetime('now'));

-- Seed Official Aliases (including Owner aliases)
INSERT OR IGNORE INTO username_aliases (alias, target_type, target_id, is_primary, created_at) VALUES
  ('teachforward', 'official', 'teachforward_sys', 1, datetime('now')),
  ('teach', 'official', 'teachforward_sys', 0, datetime('now')),
  ('forward', 'official', 'teachforward_sys', 0, datetime('now')),
  ('wallet', 'official', 'wallet_sys', 1, datetime('now')),
  ('hamyon', 'official', 'wallet_sys', 0, datetime('now')),
  ('kashelyok', 'official', 'wallet_sys', 0, datetime('now')),
  ('news', 'official', 'news_channel', 1, datetime('now')),
  ('thenews', 'official', 'news_channel', 0, datetime('now')),
  ('yangiliklar', 'official', 'news_channel', 0, datetime('now')),
  ('rasmiy', 'official', 'news_channel', 0, datetime('now')),
  ('kanal', 'official', 'news_channel', 0, datetime('now')),
  ('channel', 'official', 'news_channel', 0, datetime('now')),
  ('media', 'official', 'media_sys', 1, datetime('now')),
  ('muhammadali', 'owner', 'owner', 1, datetime('now')),
  ('toshpulatov', 'owner', 'owner', 0, datetime('now')),
  ('toshpolatov', 'owner', 'owner', 0, datetime('now')),
  ('owner', 'owner', 'owner', 0, datetime('now')),
  ('admin', 'owner', 'owner', 0, datetime('now'));

-- D1 Free Tier-friendly Broadcasts (1 row per broadcast)
CREATE TABLE IF NOT EXISTS broadcasts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author_id INTEGER NOT NULL,
  target_role TEXT DEFAULT 'all',
  title TEXT DEFAULT '',
  body TEXT NOT NULL,
  link_url TEXT DEFAULT '',
  link_label TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_broadcasts_id ON broadcasts(id DESC);

CREATE TABLE IF NOT EXISTS broadcast_reads (
  user_id INTEGER PRIMARY KEY,
  last_read_id INTEGER DEFAULT 0,
  updated_at TEXT NOT NULL
);

-- Media items published under Media ✓ (@media)
CREATE TABLE IF NOT EXISTS media_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uploaded_by INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  kind TEXT NOT NULL,
  source_type TEXT NOT NULL,
  r2_key TEXT DEFAULT '',
  external_url TEXT DEFAULT '',
  file_name TEXT DEFAULT '',
  mime_type TEXT DEFAULT '',
  file_size INTEGER DEFAULT 0,
  category TEXT DEFAULT '',
  views INTEGER DEFAULT 0,
  status TEXT DEFAULT 'published',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_media_status ON media_items(status, id DESC);
