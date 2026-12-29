// Só resultados de transporte, agregados em memória. Não recebe dados da mensagem,
// destinatário, pedido, conta ou erro do fornecedor. Aceite não significa entregue.
const CHANNELS = ['email', 'sms'] as const;
const OUTCOMES = ['accepted', 'rejected', 'unconfirmed', 'auth', 'timeout', 'connection', 'configuration', 'other'] as const;
export type RecoveryChannel = typeof CHANNELS[number];
export type RecoveryOutcome = typeof OUTCOMES[number];
export type RecoveryDeliveryReport = (channel: RecoveryChannel, outcome: RecoveryOutcome) => void;
const empty = () => Object.fromEntries(OUTCOMES.map(key => [key, 0])) as Record<RecoveryOutcome, number>;
const counters = () => ({ email: empty(), sms: empty() });

// A mensagem/stack/resposta SMTP podem conter dados sensíveis; nunca são utilizadas.
export function smtpOutcome(info: unknown): RecoveryOutcome {
  try {
    if (info && typeof info === 'object') {
      const { accepted, rejected } = info as { accepted?: unknown; rejected?: unknown };
      if (Array.isArray(accepted) && accepted.length > 0) return 'accepted';
      if (Array.isArray(rejected) && rejected.length > 0) return 'rejected';
    }
  } catch { /* uma confirmação ilegível não altera o comportamento do transporte */ }
  return 'unconfirmed';
}

export function deliveryFailure(error: unknown): RecoveryOutcome {
  try {
    if (!error || typeof error !== 'object') return 'other';
    const { code, name, responseCode } = error as { code?: unknown; name?: unknown; responseCode?: unknown };
    if (code === 'EAUTH') return 'auth';
    if (code === 'ETIMEDOUT' || name === 'TimeoutError' || name === 'AbortError') return 'timeout';
    if (['ECONNECTION', 'ESOCKET', 'ECONNREFUSED', 'ECONNRESET', 'EDNS', 'ENOTFOUND', 'EAI_AGAIN', 'ETLS'].some(value => value === code)) return 'connection';
    if (typeof responseCode === 'number' && responseCode >= 400 && responseCode < 600) return 'rejected';
  } catch { /* nenhum erro ou objeto arbitrário chega ao registo */ }
  return 'other';
}

// Despejo agregado a cada minuto, usado pelo relógio existente do servidor.
// Não espera pelo transporte nem pelo registo no percurso de resposta HTTP.
export function recoveryDeliveryMetrics(write: (line: string) => void, now = Date.now()) {
  let counts = counters(), last = now, dirty = false;
  const record: RecoveryDeliveryReport = (channel, outcome) => {
    if (!CHANNELS.includes(channel) || !OUTCOMES.includes(outcome)) return;
    counts[channel][outcome] = Math.min(Number.MAX_SAFE_INTEGER, counts[channel][outcome] + 1);
    dirty = true;
  };
  const flush = (at = Date.now()) => {
    if (at - last < 60_000) return;
    last = at;
    if (!dirty) return;
    try { write('recovery-delivery ' + JSON.stringify(counts)); } catch { return; }
    counts = counters(); dirty = false;
  };
  return { record, flush };
}
