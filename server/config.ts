// Tudo o que se liga por variável de ambiente. Sem nenhuma, o servidor arranca com SQLite numa pasta local.
const e = process.env, on = (v?: string) => v === '1' || v === 'true';
const url = (e.PUBLIC_URL ?? e.RENDER_EXTERNAL_URL ?? '').replace(/\/+$/, '');
export const config = {
  port: Number(e.PORT ?? 8787), url: url || `http://localhost:${e.PORT ?? 8787}`, extraOrigins: (e.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean), site: e.SITE_NAME ?? 'Largo', dir: e.DATA_DIR ?? './dados', web: e.WEB_DIR ?? './dist', trustProxy: on(e.TRUST_PROXY) || !!e.RENDER,
  database: e.DATABASE_URL, databaseSsl: e.DATABASE_SSL !== '0', mediaInDb: e.MEDIA_DIR === undefined && !!e.DATABASE_URL, media: e.MEDIA_DIR ?? `${e.DATA_DIR ?? './dados'}/media`, maxUpload: Number(e.MAX_UPLOAD_MB ?? 100) * 1024 * 1024, quota: Number(e.QUOTA_MB ?? 2000) * 1024 * 1024,
  admin: e.ADMIN_CONTACT?.toLowerCase(), limits: e.RATE_LIMITS !== '0', testMoney: on(e.TEST_MONEY) && !e.STRIPE_SECRET_KEY,
  smtp: e.SMTP_URL, from: e.MAIL_FROM ?? '', twilio: e.TWILIO_ACCOUNT_SID && e.TWILIO_AUTH_TOKEN && e.TWILIO_FROM ? { sid: e.TWILIO_ACCOUNT_SID, token: e.TWILIO_AUTH_TOKEN, from: e.TWILIO_FROM } : undefined,
  google: e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET ? { id: e.GOOGLE_CLIENT_ID, secret: e.GOOGLE_CLIENT_SECRET } : undefined, apple: e.APPLE_CLIENT_ID && e.APPLE_TEAM_ID && e.APPLE_KEY_ID && e.APPLE_PRIVATE_KEY ? { id: e.APPLE_CLIENT_ID, team: e.APPLE_TEAM_ID, key: e.APPLE_KEY_ID, pem: e.APPLE_PRIVATE_KEY.replaceAll('\\n', '\n') } : undefined,
  stripe: e.STRIPE_SECRET_KEY && e.STRIPE_WEBHOOK_SECRET ? { key: e.STRIPE_SECRET_KEY, hook: e.STRIPE_WEBHOOK_SECRET } : undefined, ai: e.ANTHROPIC_API_KEY && e.AI_MODEL ? { model: e.AI_MODEL } : undefined,
  ice: [{ urls: e.STUN_URL ?? 'stun:stun.l.google.com:19302' }, ...(e.TURN_URL ? [{ urls: e.TURN_URL.split(','), username: e.TURN_USER ?? '', credential: e.TURN_PASSWORD ?? '' }] : [])],
};
export type Config = typeof config;
