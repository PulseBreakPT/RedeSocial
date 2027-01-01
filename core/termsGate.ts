// Aceitação dos termos é distinta de aviso, consentimento RGPD e autorização de operação.
import type { Ctx } from './ctx';
import { Fault } from './schema';
import { TERMS } from './terms';

/** Só o servidor real impõe este gate. A demo local não é prova de aceitação de contas reais. */
export function termsPending(x:Ctx, who=x.me) {
  return !!x.env.requireTermsForUgc && x.db.users.get(who)?.termsAccepted?.v!==TERMS;
}
export function requireTermsForUgc(x:Ctx) {
  if(termsPending(x))throw new Fault('Lê e aceita os Termos e as Regras da comunidade em vigor antes de publicar ou enviar conteúdo.','proibido');
}

// As novas mutações são sujeitas ao gate por defeito. As exceções são ações pessoais de leitura,
// proteção, direitos ou manutenção que não criam conteúdo de utilizador para outras pessoas.
// A administração autorizada passa pelas suas próprias permissões de staff antes da exceção.
const SAFE = new Set(`acceptTerms report addToReport appeal requestCaseReview answerStaffInvite openHelpRequest replyHelpRequest requestAccountReview replyAccountReview
 block updateSettings deactivate deleteList deletePost deleteComment deleteMessage deleteStory deleteHighlight deleteNote
 dropEventPhoto cancelEvent dropFromAlbum leaveAlbum leaveCapsule deleteAlbum endChallenge deleteGroup leaveGroup deleteChannel
 cancelGuard askGuard askTime giveTime setGuard stopPlace removeFollower untag detachQuote
 deleteBox dropLostSaves manySaves save saveList hideMemory clearActivity hideSuggestion seenSuggestion notInterested tune resetFeed
 setInterests followTag unhideAll unhidePerson readNotices deleteNotices deleteNotice snoozeNotice
 seen viewStory readChannels readAll openOnce markRead manyChats manyMessages leaveChat setChat setChatList putKey
 dropOption clearAlerts dropMemberNote setGroupNews cancelPlan declineCall leaveRoom closeRoom deleteRecord dropCallLink dropLive dropLine deleteWish
 doneLesson endMentor dropOut ask assist askMemorial cancelMemorial contestMemorial orderPosts orderHighlights seeGroup agreeRules usage passDaily closeEnding dropCafe`.split(/\s+/));
// Restringir também staff a operações administrativas conhecidas, sem uma exceção ampla
// para futuras operações sociais. O motor valida as capacidades antes desta decisão.
const STAFF_SAFE=new Set(`setRole verify setNotice setBrake endSessions purgePost saveStaffRole deleteStaffRole setStaffRoles inviteStaff cancelStaffInvite proposeAdminRule decideAdminRule archiveAdminRule setAdminTrend restoreAdminTrend saveAdminConfig restoreAdminConfig exportAccountSummary
 decide setCase askReporter reviewCase restoreCase answerAppeal decideMemorial liftSuspension suspendAccount staffNote dropStaffNote freezeGroup createAccountCase warnAccount openAccountReview editAccountReview createLegalIntake createOpsRecord updateOpsRecord runOpsBackup`.split(/\s+/));
const rank:Record<string,number>={eu:0,proximos:1,amigos:2,publico:3};
const lower = (from:unknown,to:unknown) => typeof from==='string' && typeof to==='string' && from in rank && to in rank && rank[to]!<=rank[from]!;
const only = (i:Record<string,unknown>,keys:string[]) => Object.keys(i).every(k=>keys.includes(k));

/** Operações mistas: apenas retirar dados/restringir exposição; nunca abrir publicação/partilha nova. */
export function permittedWithoutTerms(x:Ctx,name:string,data:unknown):boolean {
  if(SAFE.has(name)||STAFF_SAFE.has(name)&&x.staffScope===x.me && x.db.users.get(x.me)?.role!=='pessoa')return true;
  const i=(data??{}) as Record<string,unknown>;
  switch(name){
    case 'openEvent': case 'openCallLink': return i.on===false;
    case 'roomGuest': return i.do==='recusar';
    case 'shareScreen': return !i.stream;
    case 'linkChat': return !i.group;
    case 'setOpsPilot': case 'childFriend': case 'setFriend': case 'follow': case 'answerCo': case 'answerTag': case 'answerRequest': case 'setTaping': return i.on===false;
    case 'setNote':case 'setTribute':return i.text==='';
    case 'setTrip':return !i.city;
    case 'movePlace':return i.stop===true;
    case 'rsvp':return i.state==='nao';
    case 'askEnding':case 'answerCafe':return i.on===false;
    case 'setLegacy':return i.then==='apagar'&&!i.letter;
    case 'updateProfile':return Object.entries(i).every(([k,v])=>['bio','work','city','pronouns','photo','cover'].includes(k)&&v===''||['links','hooks'].includes(k)&&Array.isArray(v)&&v.length===0);
    case 'editPost':{const p=x.db.posts.get(String(i.id));return !!p&&p.author===x.me&&only(i,['id','audience','place','comments','hideCounts','sensitive'])&&(i.audience===undefined||lower(p.audience,i.audience))&&(i.place===undefined||i.place==='')&&(i.comments===undefined||i.comments==='ninguem')&&(i.hideCounts===undefined||i.hideCounts===true)&&(i.sensitive===undefined||i.sensitive===true);}
    case 'saveBox':{const b=x.db.boxes.get(String(i.id));return !!b&&b.user===x.me&&i.name===b.name&&Array.isArray(i.shared)&&i.shared.length===0&&(i.cover===undefined||i.cover===b.cover);}
    case 'updateGroup':{const g=x.db.groups.get(String(i.id));const ranks:Record<string,number>={secreto:0,privado:1,publico:2};return !!g&&only(i,['id','privacy'])&&typeof i.privacy==='string'&&i.privacy in ranks&&ranks[i.privacy]!<=ranks[g.privacy]!;}
    case 'setStoryAudience':{const p=x.db.stories.get(String(i.id));return !!p&&p.author===x.me&&lower(p.audience,i.audience);}
    case 'tidyPosts':return i.do==='apagar'||i.do==='arquivar';
    case 'setPost':return ['arquivar','recolher','desafixar','soltarDoGrupo','recusar','encerrar'].includes(String(i.do));
    case 'pauseGroup':return i.on===false;case 'linkPage':return i.on===false;case 'planPost':return i.drop===true;
    case 'setComment':return i.hidden===true&&i.pinned!==true&&i.best!==true;
    case 'manyComments':return i.do==='apagar'||i.do==='esconder';
    case 'setLink':return i.kind!=='proximo'||i.on===false;
    case 'setMessage':return i.pinned!==true;
    case 'setChatPerson':return ['remover','tirarAdmin'].includes(String(i.do));
    case 'setMember':return ['recusar','remover','banir','perdoar','calar'].includes(String(i.do));
    case 'setMembers':return i.do==='recusar';
    case 'setGuest':return ['retirar','tirarCo'].includes(String(i.do));
    case 'setRoomRole':return ['ouvinte','tirar'].includes(String(i.do));
    case 'setMyRoom':return i.mic!==true&&i.cam!==true&&i.hand!==true;
    case 'lockCallLink':return i.on===true;
    case 'react':case 'reactStory':case 'reactMessage':return !i.kind;
    default:return false;
  }
}
