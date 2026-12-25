import { startAuthentication, startRegistration, WebAuthnAbortService } from '@simplewebauthn/browser';
import { auth } from '../api/backend';
import { t } from './i18n';
const plain = (e: unknown) => { const n = (e as Error).name; return n === 'NotAllowedError' || n === 'AbortError' ? new Error(t('Não chegaste a confirmar no aparelho.')) : n === 'InvalidStateError' ? new Error(t('Este aparelho já tem uma chave para esta conta.')) : e as Error; };
export async function passkeyLogin() { const { flow, options } = await auth('passkeyLoginStart'); let r; try { r = await startAuthentication({ optionsJSON: options }); } catch (e) { throw plain(e); } return auth('passkeyLogin', { flow, response: JSON.stringify(r) }); }
export async function passkeyAdd(proof?:string) { const options = await auth('passkeyAddStart', {proof}); let r; try { r = await startRegistration({ optionsJSON: options }); } catch (e) { throw plain(e); } return auth('passkeyAdd', { response: JSON.stringify(r) }); }
export const cancelPasskey = () => WebAuthnAbortService.cancelCeremony();
