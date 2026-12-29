-- TeachForward.online v4.2: Verified TeachForward system notification chat with role-based action buttons

CREATE TABLE IF NOT EXISTS system_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  role TEXT DEFAULT 'user',
  kind TEXT DEFAULT 'info',
  title TEXT DEFAULT '',
  body TEXT NOT NULL,
  actions_json TEXT DEFAULT '[]',
  action_status TEXT DEFAULT '',
  read_at TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_sys_msg_user ON system_messages(user_id, id DESC);
