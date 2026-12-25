// O site é só em português de Portugal. `t` põe nomes e números no sítio das chavetas.
export const locale = 'pt-PT';
export const t = (s: string, p?: Record<string, string | number>): string => (p ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(p[k] ?? '')) : s);
