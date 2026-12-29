import {REVIEW_BASE} from '../core/reviewPrefix';
import type {Config} from './config';
/** This opt-in belongs solely to the isolated review instance; no env activates it. */
export function reviewCookieScope(cfg:Config,origin:string){
 if(!cfg.reviewPrefix)return;
 if(!cfg.production||origin!=='https://lusorae.pt'||cfg.bindHost!=='127.0.0.1'||!cfg.trustProxy||cfg.proxyPrivate||!cfg.limits||!cfg.adultBetaOnly||cfg.allowFirstAdmin||cfg.database!==undefined||cfg.expectedDatabaseBackend!=='sqlite'||cfg.mediaInDb||cfg.backupDir||cfg.backupKey||cfg.turn||cfg.smtp||cfg.twilio||cfg.google||cfg.apple||cfg.ai||cfg.childSafetyAlerts||cfg.publicRootLanding!==undefined||cfg.extraOrigins.length)
   throw Error('Prefixo de revisão exige a instância sintética isolada.');
 return {path:REVIEW_BASE,account:'__Secure-lusorae-review-contas',oauth:'__Secure-lusorae-review-ida'};
}
