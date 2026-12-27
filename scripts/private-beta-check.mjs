import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import { PUBLIC_LEGAL_FILES } from './public-legal-files.mjs';

const exec = promisify(execFile);
const canonical = 'https://lusorae.pt/';
const demo = 'https://demo.lusorae.pt/';
export const checks = [
  { name: 'beta', url: canonical + 'entrar', gate: true },
  { name: 'www', url: 'https://www.lusorae.pt/', secure: true },
  { name: 'http', url: 'http://lusorae.pt/' },
  // Check distinct reverse-proxy location classes, without account IDs, data or credentials.
  { name: 'api', url: canonical + 'api/auth/state', gate: true },
  { name: 'media', url: canonical + 'media/lusorae-beta-probe-not-a-real-id', gate: true },
  { name: 'static', url: canonical + 'sw.js', gate: true },
  { name: 'canonical-entry', url: canonical, secure: true, publicDocument: true },
  { name: 'legacy-entry', url: demo, secure: true, legacyRedirect: canonical },
  { name: 'showcase-api', url: demo + 'api/auth/state', secure: true, demoStatus: 404 },
  { name: 'showcase-media', url: demo + 'media/lusorae-beta-probe-not-a-real-id', secure: true, demoStatus: 404 },
  { name: 'showcase-secret', url: demo + '.env', secure: true, demoStatus: 404 },
  { name: 'real-denounce', url: canonical + 'denunciar', gate: true },
  ...PUBLIC_LEGAL_FILES.flatMap(file => [
    { name: 'legal-document:' + file, url: canonical + 'informacao-publica/' + file, secure: true, publicDocument: true },
    { name: 'legacy-legal:' + file, url: demo + 'informacao-publica/' + file, secure: true, legacyRedirect: canonical + 'informacao-publica/' + file },
  ]),
];

// A proxy CONNECT and informational responses can precede the origin headers.
// Never accept a CONNECT acknowledgement as an origin response.
export function parseOriginHeaders(raw) {
  const blocks = raw.replace(/\r\n/g, '\n').split(/\n\n+/);
  let response;
  for (const block of blocks) {
    const [statusLine, ...lines] = block.split('\n');
    const match = /^HTTP\/[\d.]+\s+(\d{3})(?:\s+(.*))?$/i.exec(statusLine.trim());
    if (!match || /connection established/i.test(match[2] ?? '') || Number(match[1]) < 200) continue;
    const headers = new Map();
    for (const line of lines) {
      const colon = line.indexOf(':');
      if (colon < 1) continue;
      const key = line.slice(0, colon).trim().toLowerCase();
      const values = headers.get(key) ?? [];
      values.push(line.slice(colon + 1).trim());
      headers.set(key, values);
    }
    response = { status: Number(match[1]), headers };
  }
  if (!response) throw new Error('origin-response-missing');
  return response;
}

export function assess(check, response) {
  const { status, headers } = response;
  const issues = [];
  const values = name => headers.get(name) ?? [];
  if (check.gate) {
    if (status >= 200 && status < 300) issues.push('gate-open');
    else if (status !== 401) issues.push('unexpected-gate-status');
    if (!values('www-authenticate').some(value => /^Basic\s+realm="Lusorae - Beta privada"(?:\s*,|$)/i.test(value))) issues.push('beta-auth-header');
    if (!values('cache-control').some(value => /(?:^|,)\s*no-store\s*(?:,|$)/i.test(value))) issues.push('beta-cache-control');
  } else if (check.legacyRedirect) {
    if (status !== 302) issues.push('redirect-status');
    if (status >= 200 && status < 300) issues.push('gate-open');
    if (values('location').length !== 1 || values('location')[0] !== check.legacyRedirect) issues.push('redirect-target');
    if (['set-cookie','set-cookie2','www-authenticate','authorization','proxy-authorization'].some(name=>values(name).length)) issues.push('legacy-unexpected-state');
  } else if (check.publicDocument) {
    if (status !== 200) issues.push('unexpected-document-status');
    if (values('content-type').length !== 1 || !/^text\/html(?:;\s*charset=utf-8)?$/i.test(values('content-type')[0] ?? '')) issues.push('legal-content-type');
    if (!values('cache-control').some(value => /(?:^|,)\s*no-store\s*(?:,|$)/i.test(value))) issues.push('legal-cache-control');
    if (['set-cookie','set-cookie2','location','www-authenticate','authorization','proxy-authorization'].some(name=>values(name).length)) issues.push('legal-unexpected-state');
    if (!values('content-security-policy').some(value => /(?:^|;)\s*default-src\s+'none'\s*(?:;|$)/i.test(value) && /(?:^|;)\s*frame-ancestors\s+'none'\s*(?:;|$)/i.test(value))) issues.push('document-csp');
  } else if (check.demoStatus !== undefined) {
    if (check.demoStatus === 404 && status >= 200 && status < 300) issues.push('gate-open');
    else if (status !== check.demoStatus) issues.push('unexpected-demo-status');
    if (values('set-cookie').length || values('set-cookie2').length) issues.push('demo-cookie');
  } else {
    const accepted = check.showcaseRedirect ? [302] : [301, 308];
    if (!accepted.includes(status)) issues.push('redirect-status');
    if (values('location').length !== 1 || values('location')[0] !== (check.showcaseRedirect ? demo : canonical)) issues.push('redirect-target');
    if (check.showcaseRedirect && status >= 200 && status < 300) issues.push('gate-open');
  }
  if (check.gate || check.secure) {
    const hsts = values('strict-transport-security');
    const age = /(?:^|;)\s*max-age=(\d+)\s*(?:;|$)/i.exec(hsts[0] ?? '');
    if (hsts.length !== 1 || !age || Number(age[1]) < 604800) issues.push('hsts');
    if (!values('x-robots-tag').some(value => /\bnoindex\b/i.test(value))) issues.push('noindex');
  }
  return { name: check.name, status, issues };
}

async function runCheck(check) {
  try {
    // No password, redirects, cookies or user-supplied URLs. Ignore .curlrc.
    const { stdout } = await exec('curl', ['--disable', '--silent', '--show-error', '--suppress-connect-headers', '--head', '--max-time', '10', '--connect-timeout', '5', '--proto', '=http,https', '--dump-header', '-', '--output', '/dev/null', check.url], { timeout: 12000, maxBuffer: 128 * 1024 });
    return assess(check, parseOriginHeaders(stdout));
  } catch (error) {
    return { name: check.name, status: null, issues: ['origin-unverified'], probeCode: Number.isInteger(error.code) ? error.code : null };
  }
}

export async function inspectPrivateBeta() {
  const results = await Promise.all(checks.map(runCheck));
  const gateOpen = results.some(result => result.issues.includes('gate-open'));
  const ok = results.every(result => result.issues.length === 0);
  return { checkedAt: new Date().toISOString(), verdict: gateOpen ? 'gate-open' : ok ? 'verified' : 'investigate', results };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await inspectPrivateBeta();
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.verdict === 'verified' ? 0 : result.verdict === 'gate-open' ? 2 : 1;
}
