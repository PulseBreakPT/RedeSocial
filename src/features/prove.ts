import { queryOptions, useQuery } from '@tanstack/react-query';
import { auth } from '../api/backend';
import { queryClient } from '../api/queries';
import { t } from '../lib/i18n';
import { ask } from '../ui/ask';
const securityQuery = queryOptions({ queryKey: ['seguranca'], queryFn: () => auth('security') });
export const useSecurity = () => useQuery(securityQuery);
/** Pede a palavra-passe antes de uma mudança sensível. Falso se a pessoa desistir. */
export async function prove(why: string): Promise<{ proof?: string } | false> { const s = await queryClient.fetchQuery(securityQuery); if (!s.password) return {}; const proof = await ask({ title: t('Confirma que és tu'), text: why, field: { label: t('Palavra-passe'), type: 'password', max: 200, min: 1 }, yes: t('Continuar') }); return proof ? { proof } : false; }
