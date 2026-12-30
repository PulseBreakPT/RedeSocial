import { adminOps } from './admin';
import { adminConfigOps } from './adminConfig';
import { accountCareOps } from './accountCare';
import { adminTrendOps } from './adminTrends';
import { opsAdmin } from './opsAdmin';
import { staffAdminOps } from './staffAdmin';
import { staffScope } from './staffAccess';
import { adminRuleOps } from './adminRules';
import { activity } from './activity';
import { calls } from './calls';
import { chats } from './chats';
import { adultBetaRestricted, type Ctx, type Op } from './ctx';
import { convivio } from './convivio';
import { discover } from './discover';
import { events } from './events';
import { games } from './games';
import { groups } from './groups';
import { juntos } from './juntos';
import { ligar } from './ligar';
import { marcas } from './marcas';
import { memorial } from './memorial';
import { mod } from './mod';
import { birthdays } from './birthdays';
import { notices } from './notices';
import { numeros } from './numeros';
import { paused, people } from './people';
import { posts } from './posts';
import { rooms } from './rooms';
import { Fault } from './schema';
import { gate } from './site';
import { stories } from './stories';
import { termsOps } from './terms';
import { permittedWithoutTerms, requireTermsForUgc, termsPending } from './termsGate';

export const ops = { ...termsOps, ...people, ...posts, ...stories, ...chats, ...groups, ...events, ...rooms, ...mod, ...discover, ...notices, ...birthdays, ...convivio, ...activity, ...numeros, ...games, ...calls, ...memorial, ...ligar, ...juntos, ...marcas, ...adminOps, ...adminRuleOps, ...staffAdminOps, ...opsAdmin, ...adminTrendOps, ...accountCareOps, ...adminConfigOps };
export type Ops = typeof ops;
export type OpName = keyof Ops;
export type In<K extends OpName> = Parameters<Ops[K]['run']>[1];
export type Out<K extends OpName> = Awaited<ReturnType<Ops[K]['run']>>;

/** O que uma conta suspensa ainda pode fazer: saber porquê, recorrer e levar os seus dados. */
const SUSPENDED = new Set<string>(['getMe', 'acceptTerms', 'getMyCases', 'appeal', 'exportData', 'getNotices', 'readNotices', 'openHelpRequest', 'getMyHelpRequests', 'replyHelpRequest', 'getMyAccountReviews', 'requestAccountReview', 'replyAccountReview']);
/** E o que se pode fazer a partir de uma conta em memória: dizer que foi engano. */
// O acesso de conta continua para exercer direitos e contestar a restrição, sem áreas sociais.
const ADULT_BETA_RIGHTS=new Set([...SUSPENDED,'deactivate','addToReport','contestMemorial']);
const REMEMBERED = new Set<string>(['getMe', 'contestMemorial']);

/** Única porta de entrada do motor. Confirma a conta, valida os dados e só depois corre a operação. */
export async function call(x: Ctx, name: string, input: unknown): Promise<unknown> {
  const op = Object.hasOwn(ops, name) ? (ops as unknown as Record<string, Op>)[name]! : undefined;
  if (!op) throw new Fault('Alguma coisa não bateu certo. Atualiza a página.', 'nada');
  const u = x.db.users.get(x.me);
  if (!u || u.status==='desativada') throw new Fault('Entra na tua conta para continuares.', 'entrar');
  if (u.status === 'suspensa' && (u.until ?? Infinity) > x.now && !SUSPENDED.has(name)) throw new Fault(u.until ? `A tua conta está suspensa até ${new Date(u.until).toLocaleDateString('pt-PT')}.` : 'A tua conta foi encerrada pela moderação.', 'proibido');
  if (adultBetaRestricted(x,u)&&!ADULT_BETA_RIGHTS.has(name)) throw new Fault('A beta inicial é reservada a pessoas com 18 anos ou mais. Podes exercer os teus direitos e pedir apoio.','proibido');
  if (u.memorial && !REMEMBERED.has(name)) throw new Fault('Esta conta está em memória.', 'proibido');
  if (op.write && !op.free) { const why = paused(x, u); if (why) throw new Fault(why, 'proibido'); }
  x = staffScope(x, name, op.topic);
  const data = op.check(input ?? {}, 'pedido');
  if (op.write) { if(termsPending(x)&&!permittedWithoutTerms(x,name,data))requireTermsForUgc(x); gate(x, name, data); }
  return op.run(x, data);
}
export { Fault, type Ctx };
export * from './types';
