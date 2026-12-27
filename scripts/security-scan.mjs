// Detector conservador de segredos e ficheiros privados. Nunca imprime o valor encontrado.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Padrões de fornecedores com formatos reconhecíveis, e credenciais em URLs.
// Não é um detector de todos os segredos; chaves opacas/curtas requerem revisão e a própria plataforma.
const TOKENS = [
  ['chave privada', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/],
  ['GitHub token', /(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{70,255})\b/],
  ['AWS access key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['Google API key', /\bAIza[A-Za-z0-9_-]{35}\b/],
  ['OpenAI API key', /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{40,255}\b/],
  ['Anthropic API key', /\bsk-ant-[A-Za-z0-9_-]{60,255}\b/],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{20,255}\b/],
  ['Slack webhook', /https:\/\/hooks\.slack\.com\/services\/[A-Z0-9]{8,}\/[A-Z0-9]{8,}\/[A-Za-z0-9]{16,}/],
  ['Stripe secret key', /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{20,255}\b/],
  ['SendGrid API key', /\bSG\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{35,}\b/],
  ['npm access token', /\bnpm_[A-Za-z0-9]{30,255}\b/],
  ['GitLab token', /\bglpat-[A-Za-z0-9_-]{20,255}\b/],
  ['credencial em URL', /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|rediss|amqps?|smtps?):\/\/[^\s:/@"'`]+:([^\s/@"'`]+)@[^\s/@"'`]+/i],
];
const FAKE = /^(?:password|passwd|secret|example|sample|placeholder|changeme|your[_-]?(?:password|secret|token)|test(?:-password)?|pass|dbpass|Senha|\$\{[^}]+\}|<[^>]+>)$/i;
const ENV = /(?:^|\/)\.env(?:$|\.)/i;
const template = /(?:^|\/)\.env\.(?:example|sample|template)$/i;
const privateFile = /(?:^|\/)(?:\.git|\.ssh|\.aws|\.gcloud|\.npmrc|\.netrc|\.pypirc|\.htpasswd|\.envrc|id_rsa|id_ed25519|credentials\.json|secrets\.json)(?:$|\/)|\.(?:db(?:-wal|-shm|-journal)?|sqlite(?:3)?(?:-wal|-shm|-journal)?|p12|pfx|pem|key|bak|backup|dump|lgbak)(?:$|\.)/i;
export const forbiddenPath = (p, artifact = false) => (ENV.test(p) && (artifact || !template.test(p))) || privateFile.test(p) && (artifact || !/(?:^|\/)\.npmrc$/i.test(p)) || artifact && /(?:\.map(?:$|\.)|(?:^|\/)dist-server(?:\/|$)|(?:^|\/)(?:dados|backups)(?:\/|$))/i.test(p);
export function secretKinds(bytes) {
  const s = bytes.toString('utf8');
  const kinds = new Set();
  for (const [label, re] of TOKENS) {
    const matches = s.matchAll(new RegExp(re.source, re.flags + 'g'));
    if ([...matches].some(m => label !== 'credencial em URL' || !FAKE.test(m[1]))) kinds.add(label);
  }
  // Valores literais atribuídos à configuração de produção. Ignora referências a variáveis,
  // valores ilustrativos e chaves nomeadas dentro do README. A combinação chave+valor é analisada em todas as fontes.
  const assign = /(?:^|\n)[ \t]*(?:export[ \t]+)?(?:ANTHROPIC_API_KEY|OPENAI_API_KEY|DATABASE_URL|SMTP_URL|TWILIO_AUTH_TOKEN|GOOGLE_CLIENT_SECRET|APPLE_PRIVATE_KEY|LARGO_BACKUP_KEY|LARGO_OTP_KEY|LARGO_TOTP_KEY|TURN_PASSWORD|TURN_SHARED_SECRET|GITHUB_TOKEN|NPM_TOKEN|AWS_SECRET_ACCESS_KEY|SESSION_SECRET|JWT_SECRET|AZURE_STORAGE_CONNECTION_STRING)[ \t]*=[ \t]*["']?([^\s"'`\r\n#]+)["']?/g;
  for (const m of s.matchAll(assign)) if (m[1].length >= 16 && !FAKE.test(m[1]) && !/^(?:<|\$|\.{2,}|your[-_]|example[-_]|https?:\/\/example\.)/i.test(m[1])) kinds.add('configuração literal sensível');
  // npm aceita autenticação por registry em .npmrc; o ficheiro só pode conter referências ao ambiente.
  const npmAuth = /(?:^|\n)[ \t]*(?:\/\/[^\s=]+:)?(?:_authToken|_auth|_password)[ \t]*=[ \t]*["']?([^\s"'`\r\n#]+)/gi;
  for (const m of s.matchAll(npmAuth)) if (!FAKE.test(m[1]) && !/^(?:<|\$\{|\.{2,}|your[-_]|example[-_])/i.test(m[1])) kinds.add('autenticação npm literal');
  return [...kinds];
}
const git = (args, root, options = {}) => execFileSync('git', args, { cwd: root, maxBuffer: 128 * 1024 * 1024, ...options });
// Falso positivo revisto em 26/12/2026, PR #96: exclusivamente DSN da base descartável do runner.
 // Não permite qualquer URL atual, outro blob/caminho ou outro tipo de segredo; o histórico continua integralmente inspecionado.
// PR #204: apenas dois blobs de testes SMTP sintéticos para o domínio reservado example.invalid.
// A árvore atual usa composição da URL. Nunca excluir outros blobs, caminhos ou categorias.
export const reviewedHistoricalFixture = (path, blob, kind) => kind === 'credencial em URL' && (
  path === '.github/workflows/site.yml' && blob === '4d29a8aa385be1f9fcd72e533757e14d80f5bd7e' ||
  path === 'server/deliveryAdapter.test.ts' && blob === 'fda391f0e782d82af3ce9a30fa4738a7e4715d71' ||
  path === 'server/deliveryBudget.test.ts' && blob === 'a129d2cd4a553f54f8f00a5a9f1de9a8970d1500'
);
export function scan(root, { history = false, artifact = false } = {}) {
  const findings = [], seen = new Set(), found = (path, kind, blob) => {
    // Um nome de ficheiro também pode transportar um segredo: em caso de dúvida, só a impressão do nome sai no relatório.
    if (secretKinds(Buffer.from(path)).length) path = `[nome redigido sha256:${createHash('sha256').update(path).digest('hex').slice(0, 12)}]`;
    const tag = `${path}\0${kind}\0${blob || ''}`;
    if (!seen.has(tag)) { seen.add(tag); findings.push({ path, kind, ...(blob ? { blob } : {}) }); }
  };
  let files = 0, bytes = 0, blobs = 0, commits = 0;
  const examine = (p, data, blob) => { files++; bytes += data.length; if (forbiddenPath(p, artifact)) found(p, 'ficheiro privado/exposto', blob);
    if (artifact && /\.(?:js|mjs|cjs|css)$/i.test(p) && /(?:\/\/[#@]|\/\*[#@])\s*sourceMappingURL\s*=/.test(data.toString('utf8'))) found(p, 'referência source map publicada', blob); for (const type of secretKinds(Buffer.from(p))) found(p, `nome contém ${type}`, blob); for (const type of secretKinds(data)) if (!reviewedHistoricalFixture(p, blob, type)) found(p, type, blob); };
  if (artifact) {
    if (!existsSync(root)) throw new Error('Diretório do artefacto inexistente. Faz primeiro o build.');
    const walk = (dir) => { for (const name of readdirSync(dir)) { const path = resolve(dir, name), rel = relative(root, path), stats = lstatSync(path); if (stats.isSymbolicLink()) { found(rel, 'ligação simbólica no artefacto'); continue; } if (stats.isDirectory()) { if (forbiddenPath(rel, true)) found(rel, 'diretório privado no artefacto'); walk(path); } else if (stats.isFile()) examine(rel, readFileSync(path)); } };
    walk(root);
  } else {
    const paths = git(['ls-files', '-z'], root).toString('utf8').split('\0').filter(Boolean);
    for (const p of paths) { const f = resolve(root, p); if (!existsSync(f)) continue; const stats = lstatSync(f); if (stats.isSymbolicLink()) { if (forbiddenPath(p)) found(p, 'ligação para ficheiro privado'); continue; } if (stats.isFile()) examine(p, readFileSync(f)); }
    if (history) {
      if (git(['rev-parse', '--is-shallow-repository'], root).toString().trim() === 'true') throw new Error('Histórico superficial: é necessário um clone completo.');
      commits = Number(git(['rev-list', '--all', '--count'], root).toString().trim());
      // As mensagens de commit também podem transportar segredos; nunca escrever o conteúdo da mensagem.
      const log = git(['log','--all','-z','--format=%H%x00%B'], root).toString('utf8').split('\0');
      for (let i=0;i+1<log.length;i+=2) {
        const commit = log[i];
        if (!/^[0-9a-f]{40,64}$/.test(commit)) throw new Error('Leitura incompleta das mensagens de commit.');
        for (const type of secretKinds(Buffer.from(log[i+1]))) found('[mensagem de commit]', type, commit);
      }
      // O primeiro nome de um blob não cobre todos os seus aliases: verifica também todos os nomes históricos.
      const pathsSeen = new Set(git(['log', '--all', '--pretty=format:', '--name-only', '-z'], root).toString('utf8').split('\0').map(p => p.replace(/^\n+/, '')).filter(Boolean));
      for (const p of pathsSeen) { if (forbiddenPath(p)) found(p, 'ficheiro privado no histórico'); for (const type of secretKinds(Buffer.from(p))) found(p, `nome histórico contém ${type}`); }
      const objects = git(['rev-list', '--objects', '--all'], root);
      const entries = git(['cat-file', '--batch-check=%(objectname) %(objecttype) %(objectsize) %(rest)'], root, { input: objects }).toString('utf8').split('\n').filter(l => /^\S+ blob \d+ /.test(l)).map(l => { const [, id, size, path] = /^(\S+) blob (\d+) (.*)$/.exec(l); return { id, size: Number(size), path }; });
      // Lotes pequenos evitam consumo de memória sem omitir ficheiros grandes.
      for (let at = 0; at < entries.length; at += 100) {
        const batch = entries.slice(at, at + 100), data = git(['cat-file', '--batch'], root, { input: batch.map(e => e.id).join('\n') + '\n' }); let pos = 0;
        for (const e of batch) { const end = data.indexOf(10, pos); if (end < 0 || !data.subarray(pos, end).toString().endsWith(` blob ${e.size}`)) throw new Error('Leitura incompleta do histórico Git.'); pos = end + 1; examine(e.path, data.subarray(pos, pos + e.size), e.id); pos += e.size + 1; blobs++; }
      }
    }
  }
  return { files, blobs, commits, bytes, findings };
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { const args = process.argv.slice(2), history = args.includes('--history'), artifactAt = args.indexOf('--artifact'), artifact = artifactAt >= 0; const root = resolve(artifact ? args[artifactAt + 1] || 'dist' : '.'); const result = scan(root, { history, artifact });
    for (const { path, kind, blob } of result.findings) console.error(`${kind}: ${JSON.stringify(path)}${blob ? ` (blob ${blob})` : ''}`);
    console.log(`Segurança: ${result.files} inspeções (${result.blobs} blobs históricos; ${result.commits} commits), ${result.bytes} bytes; ${result.findings.length} sinais. Nenhum valor de credencial foi mostrado.`);
    if (result.findings.length) process.exitCode = 1;
  } catch (e) { console.error('Verificação de segurança incompleta:', e instanceof Error && !secretKinds(Buffer.from(e.message)).length ? e.message.split('\n')[0] : 'erro desconhecido ou informação redigida'); process.exitCode = 2; }
}
