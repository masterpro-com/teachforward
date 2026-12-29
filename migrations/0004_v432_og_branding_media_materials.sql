-- TeachForward.online v4.3.2: Media materials, Official Account avatars, Auto @user1000+id, OG branding

ALTER TABLE official_accounts ADD COLUMN avatar_key TEXT DEFAULT '';
ALTER TABLE materials ADD COLUMN author_type TEXT DEFAULT 'user';

UPDATE users SET username = 'user' || (1000 + id) WHERE username IS NULL OR TRIM(username) = '';

INSERT OR IGNORE INTO settings (key, value) VALUES ('og_image_key', '');
