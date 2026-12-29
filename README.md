# TeachForward.online — Cloudflare Deployment Guide (v4.0)

## 1. GitHub ga yuklash
Ushbu papkadagi barcha fayllarni yangi GitHub repository ga yuklang (hech qanday secret kalitlar ichida yo'q).

## 2. Cloudflare da R2 bucket yaratish
- **Storage & Databases → R2 Object Storage → Create bucket**
- Bucket nomi: `teachforward-files`

(D1 `teachforward-file` va `database_id: ab030233-33e3-4d17-b41a-56f676ac4d7c` `wrangler.toml` ga yozilgan.)

## 3. Workers & Pages orqali GitHub ni ulash
- **Workers & Pages → Create → Import a repository**
- Build command: `npm run build`
- Deploy command: `npx wrangler d1 execute teachforward-file --remote --file=migrations/0001_init.sql && npx wrangler deploy`
  *(Birinchi deploydan keyin oddiy `npx wrangler deploy` ga qaytarishingiz mumkin, chunki `0001_init.sql` da `CREATE TABLE IF NOT EXISTS` ishlatilgan.)*

## 4. Cloudflare Secretlar (faqat Dashboard da)
Worker → **Settings → Variables and Secrets** bo'limiga quyidagilarni **Secret** sifatida qo'shing:
- `GOOGLE_CLIENT_SECRET`
- `BOT_TOKEN`
- `TG_WEBHOOK_SECRET` (ixtiyoriy, lekin tavsiya etiladi)

## 5. Google OAuth va Telegram BotFather sozlamasi
- **Google Cloud Console → OAuth Client** → Authorized redirect URI:
  `https://teachforward.online/api/auth/google/callback`
- **@BotFather**:
  - `/setdomain` → `@TheTeachForwardBot` → `teachforward.online`
  - Webhook (deploydan keyin bir marta brauzerda oching):
    `https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=https://teachforward.online/api/bot/webhook&secret_token=<TG_WEBHOOK_SECRET>`
