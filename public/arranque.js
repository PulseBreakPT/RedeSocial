// Corre antes da aplicação. Se um ficheiro do arranque já não existir, porque saiu uma versão nova, pede a página outra vez.
// Só uma vez em cada meio minuto: se continuar a faltar, diz o que se passa em vez de deixar o ecrã em branco.
const reviewStoragePrefix = location.pathname.startsWith('/__lusorae_review/app/') ? 'lusorae-review:' : '';
{
  // O que se vê enquanto o resto chega: com sessão, a moldura com as barras; sem ela, a marca ao centro.
  let inside = ''; try { inside = localStorage.getItem(reviewStoragePrefix+'largo:dentro') ?? ''; } catch { /* fica a marca */ }
  // Quem escolheu o modo escuro não leva com um clarão branco enquanto espera.
  let dark = false; try { const { theme, from = 20, to = 7, hold } = JSON.parse(localStorage.getItem(reviewStoragePrefix+'largo:preferencias') ?? '{}'); const now = new Date(), h = now.getHours(), [rise, set] = JSON.parse(localStorage.getItem(reviewStoragePrefix+'largo:sol') ?? '[7,20]'), at = h + now.getMinutes() / 60; dark = theme === 'dark' || (theme === 'sol' && (at < rise || at >= set)) || (theme === 'noite' && (from <= to ? h >= from && h < to : h >= from || h < to)) || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); if (hold && /^(sol|auto|noite)$/.test(theme)) dark = hold === 'dark'; } catch { /* fica o claro */ }
  const base = document.currentScript.src.replace(/arranque\.js.*$/, ''), path = location.href.split(/[?#]/)[0].slice(base.length), open = /^(entrar|ver|administracao|sobre|ajuda|privacidade|termos|regras|cookies|direitos-de-autor|contactos|aviso-legal|licencas|denunciar|conta-em-memoria)\b/.test(path);
  document.documentElement.dataset.abre = inside && !open ? `dentro${path ? '' : ' inicio'}${inside === 'estreita' ? ' estreita' : ''}${dark ? ' escura' : ''}` : 'marca';
  // Os ficheiros da primeira página pedem-se já, em vez de esperarem que a aplicação arranque para os descobrir.
  const plainEntry = path === 'entrar' && !location.search && !location.hash;
  const next = inside && (!path || plainEntry) ? 'inicio' : (!open || path === 'entrar') && 'entrada', files = next && document.querySelector(`meta[name=largo-${next}]`)?.content;
  for (const f of files ? files.split(' ') : []) { const l = document.createElement('link'), css = f.endsWith('.css'); l.rel = css ? 'preload' : 'modulepreload'; if (css) l.as = 'style'; l.crossOrigin = ''; l.href = base + f; document.head.append(l); }
}
addEventListener('error', (e) => {
  const el = e.target; if (!(el instanceof HTMLScriptElement) && !(el instanceof HTMLLinkElement && el.rel === 'stylesheet')) return;
  let last = Date.now(); try { last = Number(sessionStorage.getItem(reviewStoragePrefix+'largo:renovado')); sessionStorage.setItem(reviewStoragePrefix+'largo:renovado', String(Date.now())); } catch { /* sem onde lembrar, não se arrisca um ciclo */ }
  if (navigator.onLine && Date.now() - last > 3e4) { location.reload(); return; }
  const root = document.getElementById('root'); if (!root || root.querySelector(':scope > :not([data-abertura])')) return; root.textContent = '';
  const box = document.createElement('div'), p = document.createElement('p'), b = document.createElement('button'); box.setAttribute('role', 'alert');
  box.style.cssText = 'min-height:100dvh;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;text-align:center;background:#1f1b1c;color:#fff;font:500 1rem/1.5 system-ui,sans-serif'; b.style.cssText = 'min-height:44px;padding:0 20px;border:0;border-radius:12px;background:#fff;color:#1f1b1c;font:inherit;font-weight:700';
  p.style.margin = '0'; p.textContent = 'O Lusorae não abriu. Vê a ligação e tenta de novo.'; b.type = 'button'; b.textContent = 'Tentar de novo'; b.onclick = () => location.reload(); box.append(p, b); root.append(box);
}, true);
