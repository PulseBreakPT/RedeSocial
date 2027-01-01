// O motor: a única porta de entrada das operações. Quem as junta todas é o `index.ts`.
import { adminConfigOps } from './adminConfig';
import { accountCareOps } from './accountCare';
import { adminTrendOps } from './adminTrends';
import { opsAdmin } from './opsAdmin';
import { staffScope } from './staffAccess';
import { adminRuleOps } from './adminRules';
import { activity } from './activity';
import { aovivo } from './aovivo';
import { cafe } from './cafe';
import { fim } from './fim';
import { fios } from './fios';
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
import { mod } from './mod';
import { birthdays } from './birthdays';
import { notices } from './notices';
import { paused, people } from './people';
import { posts } from './posts';
import { pulso } from './pulso';
import { rooms } from './rooms';
import { Fault } from './schema';
import { gate } from './site';
import { stories } from './stories';
import { termsOps } from './terms';
import { permittedWithoutTerms, requireTermsForUgc, termsPending } from './termsGate';

/** O que qualquer pessoa usa logo. O resto está em `tarde.ts`: o servidor junta tudo, a demonstração só quando é preciso. */
export const early = { ...termsOps, ...people, ...posts, ...stories, ...chats, ...groups, ...events, ...rooms, ...mod, ...discover, ...notices, ...birthdays, ...convivio, ...activity, ...games, ...calls, ...ligar, ...pulso, ...juntos, ...marcas, ...fim, ...cafe, ...aovivo, ...fios, ...adminRuleOps, ...opsAdmin, ...adminTrendOps, ...accountCareOps, ...adminConfigOps };
/** O que uma conta suspensa ainda pode fazer: saber porquê, recorrer e levar os seus dados. */
const SUSPENDED = new Set<string>(['getMe', 'acceptTerms', 'getMyCases', 'appeal', 'exportData', 'getNotices', 'readNotices', 'openHelpRequest', 'getMyHelpRequests', 'replyHelpRequest', 'getMyAccountReviews', 'requestAccountReview', 'replyAccountReview']);
/** E o que se pode fazer a partir de uma conta em memória: dizer que foi engano. */
// O acesso de conta continua para exercer direitos e contestar a restrição, sem áreas sociais.
const ADULT_BETA_RIGHTS=new Set([...SUSPENDED,'deactivate','addToReport','contestMemorial']);
const REMEMBERED = new Set<string>(['getMe', 'contestMemorial']);

const added = new Map<string, Op>(), found = (name: string) => (Object.hasOwn(early, name) ? (early as unknown as Record<string, Op>)[name] : added.get(name));
export const knows = (name: string) => !!found(name);
export const addOps = (more: object) => { for (const [k, op] of Object.entries(more)) added.set(k, op as Op); };
/** Única porta de entrada do motor. Confirma a conta, valida os dados e só depois corre a operação. */
export async function call(x: Ctx, name: string, input: unknown): Promise<unknown> {
  const op = found(name);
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
