// Corre antes da aplicação. Se um ficheiro do arranque já não existir, porque saiu uma versão nova, pede a página outra vez.
// Só uma vez em cada meio minuto: se continuar a faltar, diz o que se passa em vez de deixar o ecrã em branco.
addEventListener('error', (e) => {
  const el = e.target; if (!(el instanceof HTMLScriptElement) && !(el instanceof HTMLLinkElement && el.rel === 'stylesheet')) return;
  let last = Date.now(); try { last = Number(sessionStorage.getItem('largo:renovado')); sessionStorage.setItem('largo:renovado', String(Date.now())); } catch { /* sem onde lembrar, não se arrisca um ciclo */ }
  if (navigator.onLine && Date.now() - last > 3e4) { location.reload(); return; }
  const root = document.getElementById('root'); if (!root || root.childElementCount) return;
  const box = document.createElement('div'), p = document.createElement('p'), b = document.createElement('button'); box.setAttribute('role', 'alert');
  box.style.cssText = 'min-height:100dvh;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;text-align:center;background:#1f1b1c;color:#fff;font:500 1rem/1.5 system-ui,sans-serif'; b.style.cssText = 'min-height:44px;padding:0 20px;border:0;border-radius:12px;background:#fff;color:#1f1b1c;font:inherit;font-weight:700';
  p.style.margin = '0'; p.textContent = 'O Largo não abriu. Vê a ligação e tenta de novo.'; b.type = 'button'; b.textContent = 'Tentar de novo'; b.onclick = () => location.reload(); box.append(p, b); root.append(box);
}, true);
