// As páginas que se abrem sem conta: uma só lista para as rotas, a entrada, a coluna do Início, as Definições e a moldura.
import { t } from '../lib/i18n';
export const LAW = (): [string, string][] => [['/privacidade', t('Privacidade')], ['/termos', t('Termos')], ['/regras', t('Regras')], ['/cookies', t('Cookies')], ['/contactos', t('Contactos')], ['/aviso-legal', t('Aviso legal')], ['/denunciar', t('Denunciar')]];
