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
import { active, adultBetaRestricted, type Ctx, type Op } from './ctx';
import { convivio } from './convivio';
import { discover } from './discover';
import { events } from './events';
import { games } from './games';
import { groups } from './groups';
import { juntos } from './juntos';
import { ligar } from './ligar';
import { marcas } from './marcas';
import { mod, porVer } from './mod';
import { birthdays } from './birthdays';
import { notices } from './notices';
import { paused, people } from './people';
import { aberto, decideImagens, descansa, espreita, ficheiros, graveEm, MONTRA, passaTexto, RECUSA, recusou } from './porteiro';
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

/** Onde a equipa encontra o que tem de ver. O resto (perfil, capas, álbuns) vê-se a partir da conta. */
const SHOWN: Record<string, 'publicacao' | 'comentario' | 'historia' | 'grupo' | 'evento'> = { publish: 'publicacao', comment: 'comentario', addStory: 'historia', createGroup: 'grupo', saveEvent: 'evento' };
const added = new Map<string, Op>(), found = (name: string) => (Object.hasOwn(early, name) ? (early as unknown as Record<string, Op>)[name] : added.get(name));
export const knows = (name: string) => !!found(name);
export const addOps = (more: object) => { for (const [k, op] of Object.entries(more)) added.set(k, op as Op); };
/** Única porta de entrada do motor. Confirma a conta, valida os dados e só depois corre a operação. */
export async function call(x: Ctx, name: string, input: unknown): Promise<unknown> {
  const op = found(name);
  if (!op) throw new Fault('Alguma coisa não bateu certo. Atualiza a página.', 'nada');
  const shown = aberto(name, op), ids = shown ? ficheiros(x, input) : new Set<string>();
  // Ver imagens demora. A conta confirma-se só depois, com o que for verdade nesse momento.
  if (ids.size && x.env.nudez && active(x, x.db.users.get(x.me))) { await espreita(x, ids); x = x.refreshSession?.() ?? x; }
  const u = x.db.users.get(x.me);
  if (!u || u.status==='desativada') throw new Fault('Entra na tua conta para continuares.', 'entrar');
  if (u.status === 'suspensa' && (u.until ?? Infinity) > x.now && !SUSPENDED.has(name)) throw new Fault(u.until ? `A tua conta está suspensa até ${new Date(u.until).toLocaleDateString('pt-PT')}.` : 'A tua conta foi encerrada pela moderação.', 'proibido');
  if (adultBetaRestricted(x,u)&&!ADULT_BETA_RIGHTS.has(name)) throw new Fault('A beta inicial é reservada a pessoas com 18 anos ou mais. Podes exercer os teus direitos e pedir apoio.','proibido');
  if (u.memorial && !REMEMBERED.has(name)) throw new Fault('Esta conta está em memória.', 'proibido');
  if (op.write && !op.free) { const why = paused(x, u); if (why) throw new Fault(why, 'proibido'); }
  x = staffScope(x, name, op.topic);
  let data = op.check(input ?? {}, 'pedido');
  if (op.write) { if(termsPending(x)&&!permittedWithoutTerms(x,name,data))requireTermsForUgc(x); gate(x, name, data); }
  if (!shown) return op.run(x, data);
  const dito = new Map<string, string>(), lido: string[] = []; data = passaTexto(data, dito, lido); if (lido.length || ids.size) descansa(x); if (dito.size) x = { ...x, dito };
  // O que não deixa dúvidas não sai. Quem insiste é visto por uma pessoa, que lê o que foi escrito.
  const bad = graveEm(lido); if (bad) { if (recusou(x, bad.reason)) porVer(x, 'pessoa', x.me, 'Tentou publicar isto, e foi recusado', bad.reason, lido.join('\n')); throw new Fault(bad.say, 'proibido'); }
  const seen = decideImagens(x, ids); if (seen.recusa) { if (recusou(x, 'nudez')) porVer(x, 'pessoa', x.me, 'Foi recusado várias vezes no mesmo dia, agora por uma imagem com nudez'); throw new Fault(RECUSA, 'proibido'); }
  if (seen.tapa && name === 'updateProfile') throw new Fault(MONTRA, 'proibido');
  if (seen.tapa && name === 'publish') data = { ...data as object, sensitive: true };
  const out = await op.run(x, data);
  if (seen.porque) { const made = (out as { id?: unknown } | undefined)?.id, what = SHOWN[name]; if (what && typeof made === 'string') porVer(x, what, made, seen.porque); else porVer(x, 'pessoa', x.me, seen.porque); }
  return out;
}
export { Fault, type Ctx };
