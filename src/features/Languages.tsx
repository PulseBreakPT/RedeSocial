// Escolher a língua do site. O que as pessoas escrevem fica como está; cada publicação tem o seu «Traduzir».
import { LANGS, lang, setLang, t, type Lang } from '../lib/i18n';
import { Button } from '../ui/controls';
import { Line, Select } from '../ui/kit';

const LIST = (Object.keys(LANGS) as Lang[]).map((k): [Lang, string] => [k, LANGS[k][0]]);
export const LanguageSelect = () => <Select label={t('Língua do site')} hint={t('Só muda neste aparelho. O que as pessoas escrevem fica na língua delas; em cada publicação tens «Traduzir».')} value={lang} options={LIST} onChange={setLang} />;
/** À entrada, cada língua aparece com o seu nome: quem não lê português encontra a sua. */
export const LanguageLinks = () => <nav aria-label={t('Língua')}><Line gap={4} wrap>{LIST.filter(([k]) => k !== lang).map(([k, name]) => <Button key={k} small variant="text" lang={LANGS[k][1]} onClick={() => setLang(k)}>{name}</Button>)}</Line></nav>;
