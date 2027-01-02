import {stunFrom,turnConfig} from './ice';
import {OWNER_MISSING} from '../src/legal/dono';
// Tudo o que se liga por variável de ambiente. Sem nenhuma, o servidor arranca com SQLite numa pasta local.
const e = process.env, on = (v?: string) => v === '1' || v === 'true';
const bindHost = e.LARGO_BIND_HOST?.trim() || undefined;
const url = (e.PUBLIC_URL ?? e.RENDER_EXTERNAL_URL ?? '').replace(/\/+$/, '');
function registrationFlag(v:string|undefined):boolean {
  if(v===undefined||v==='0')return false;
  if(v==='1')return true;
  throw new Error('LUSORAE_REGISTRATION_CLOSED deve ser 0 ou 1, ou ficar ausente.');
}
function releaseStage(sha:string|undefined){
  if(sha===undefined)return undefined;
  if(!/^[a-f0-9]{40}$/.test(sha))throw new Error('LUSORAE_RELEASE_STAGE deve identificar uma revisão exata.');
  return {sha,path:'/var/lib/lusorae-activation/active'};
}
const production = e.NODE_ENV === 'production' || !!e.RENDER || url.startsWith('https://');
export const config = {
  ...(e.LUSORAE_RELEASE_STAGE!==undefined&&{releaseStage:releaseStage(e.LUSORAE_RELEASE_STAGE)}),
  // Sem responsável identificado, a beta real não recebe contas novas. Só um «0» escrito pelo operador o contraria.
  registrationClosedByConfig: registrationFlag(e.LUSORAE_REGISTRATION_CLOSED) || (production && OWNER_MISSING && e.LUSORAE_REGISTRATION_CLOSED===undefined),
  production,
  // A primeira beta real é 18+. A demonstração local não usa esta configuração.
  adultBetaOnly: e.LUSORAE_BETA_ADULTS_ONLY==='0'||e.LUSORAE_BETA_ADULTS_ONLY==='false' ? false : on(e.LUSORAE_BETA_ADULTS_ONLY)||e.NODE_ENV==='production'||!!e.RENDER||url.startsWith('https://'),
  trustedProxyIPs: (e.TRUST_PROXY_IPS ?? '').split(',').map(s=>s.trim()).filter(Boolean), proxyPrivate: !!e.RENDER,
  port: Number(e.PORT ?? 8787), ...(bindHost && { bindHost }), url: url || `http://localhost:${e.PORT ?? 8787}`, extraOrigins: (e.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean), site: e.SITE_NAME ?? 'Lusorae', dir: e.DATA_DIR ?? './dados', web: e.WEB_DIR ?? './dist', trustProxy: on(e.TRUST_PROXY) || !!e.RENDER,
  /** Ver se as fotografias e os vídeos publicados têm nudez. Corre neste servidor. */ nudity: e.LARGO_NUDEZ !== '0', /** De quanto em quanto tempo se vê um ficheiro antigo. */ reviseEvery: undefined as number | undefined,
  database: e.DATABASE_URL, ...(e.LARGO_DATABASE_BACKEND !== undefined && {expectedDatabaseBackend:e.LARGO_DATABASE_BACKEND}), databaseSsl: e.DATABASE_SSL !== '0', mediaInDb: e.MEDIA_DIR === undefined && !!e.DATABASE_URL, media: e.MEDIA_DIR ?? `${e.DATA_DIR ?? './dados'}/media`, maxUpload: Number(e.MAX_UPLOAD_MB ?? 100) * 1024 * 1024, quota: Number(e.QUOTA_MB ?? 500) * 1024 * 1024,
  erasureDir: e.LUSORAE_ERASURE_DIR as string | undefined, erasureKey: e.LUSORAE_ERASURE_KEY as string | undefined, /** Só na primeira vez: cria o registo do que foi apagado. */ erasureInit: e.LUSORAE_ERASURE_INIT === '1',
  backupDir: e.LARGO_BACKUP_DIR, backupKey: e.LARGO_BACKUP_KEY, otpKey: e.LARGO_OTP_KEY, totpKey: e.LARGO_TOTP_KEY,
  admin: e.ADMIN_CONTACT?.toLowerCase(), allowFirstAdmin: false, limits: e.RATE_LIMITS !== '0',
  ...(e.LUSORAE_PUBLIC_ROOT_LANDING!==undefined&&{publicRootLanding:e.LUSORAE_PUBLIC_ROOT_LANDING}),
  childSafetyAlerts: on(e.LUSORAE_CHILD_ALERTS), smtp: e.SMTP_URL, from: e.MAIL_FROM ?? '', twilio: e.TWILIO_ACCOUNT_SID && e.TWILIO_AUTH_TOKEN && e.TWILIO_FROM ? { sid: e.TWILIO_ACCOUNT_SID, token: e.TWILIO_AUTH_TOKEN, from: e.TWILIO_FROM } : undefined,
  google: e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET ? { id: e.GOOGLE_CLIENT_ID, secret: e.GOOGLE_CLIENT_SECRET } : undefined, apple: e.APPLE_CLIENT_ID && e.APPLE_TEAM_ID && e.APPLE_KEY_ID && e.APPLE_PRIVATE_KEY ? { id: e.APPLE_CLIENT_ID, team: e.APPLE_TEAM_ID, key: e.APPLE_KEY_ID, pem: e.APPLE_PRIVATE_KEY.replaceAll('\\n', '\n') } : undefined,
  // Configuração legada, conservada para compatibilidade; o adaptador externo está desativado.
  ai: e.ANTHROPIC_API_KEY && e.AI_MODEL ? { model: e.AI_MODEL } : undefined,
  // Nenhum servidor de terceiros por omissão: ou o STUN indicado, ou o do nosso próprio TURN, ou nenhum.
  ice:e.STUN_URL?[{urls:e.STUN_URL}]:stunFrom(turnConfig(e.TURN_URL,e.TURN_SHARED_SECRET)),
  turn:turnConfig(e.TURN_URL,e.TURN_SHARED_SECRET),
};
export type Config = Omit<typeof config,'childSafetyAlerts'|'erasureDir'|'erasureKey'|'erasureInit'> & {erasureDir?: string|undefined;erasureKey?: string|undefined;erasureInit?: boolean;childSafetyAlerts?: boolean;reviewPrefix?: true};

// A expectativa é independente da ligação: não escolhe nem migra a base, apenas confirma a intenção.
export class DatabaseBackendError extends Error {
  constructor(reason:'invalid'|'mismatch'){
    super(reason==='invalid'?'LARGO_DATABASE_BACKEND deve ser postgresql ou sqlite, ou ficar ausente.':'LARGO_DATABASE_BACKEND não corresponde à configuração DATABASE_URL.');
  }
}
export function selectDatabaseBackend(cfg:Pick<Config,'database'|'expectedDatabaseBackend'>):'postgresql'|'sqlite'{
  const actual=cfg.database?'postgresql':'sqlite',expected=cfg.expectedDatabaseBackend;
  if(expected!==undefined){
    if(expected!=='postgresql'&&expected!=='sqlite')throw new DatabaseBackendError('invalid');
    if(expected!==actual)throw new DatabaseBackendError('mismatch');
  }
  return actual;
}
