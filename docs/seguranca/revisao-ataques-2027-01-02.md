# Revisão defensiva: como se ataca um site como este

Revisão de 02/01/2027. Cenários defensivos sobre a cópia do código e com leituras
normais ao site público. **Nenhum ataque foi feito à produção.** Não é um parecer
de segurança externo independente. Ver também [04-mapa-ameacas.md](04-mapa-ameacas.md)
e [05-checklist-lancamento.md](05-checklist-lancamento.md).

## 1. Os três caminhos reais

1. **Inundar o site (DDoS).** O vetor mais provável contra um VPS pequeno.
2. **Explorar uma falha conhecida no software da borda** (nginx/Node) — o vetor de
   acesso inicial nº 1 do relatório Verizon DBIR 2026 (31%).
3. **Entrar com credenciais ou sessões roubadas.**

## 2. Ataques típicos a sites feitos por IA («vibe code») e como o Lusorae se porta

Estudos de 2026 (Veracode, Escape.tech, Cyble, CSA) mostram que os sites gerados por
IA falham quase sempre nos mesmos pontos. O Lusorae não é construído como um desses
sites — tem servidor próprio, sem Supabase, e autenticação escrita à mão — e resiste
a toda esta classe:

| Ataque típico | Estado no Lusorae | Onde se confirma |
|---|---|---|
| Segredos (chaves de API) no código do navegador | Não encontrado. O `bundle` compilado não tem chaves; só duas `VITE_` booleanas. Os segredos existem só no servidor, lidos de variáveis de ambiente. | `vite.config.ts`, procura no `dist/` |
| Base de dados aberta / sem autorização no servidor | Não encontrado. Sem Supabase/Firebase. SQL parametrizado e autorização no servidor em cada operação. Varrimento de todas as operações como estranho, com controlo positivo. | `core/estranho.test.ts` |
| SSRF | Defendido. A pré-visualização de links recusa IPs internos após DNS e `redirects`, e não liga no arranque normal. O serviço de tempo só fala com `api.met.no`/`open-meteo`, com a terra como parâmetro codificado. | `server/services.ts`, `core/weather.ts` |
| Injeção de `prompt` na IA | Risco baixo. A IA externa está desligada por omissão; `ask` só usa o que a pessoa pode ver e não chama o modelo; `assist` confirma o acesso antes, recusa conversas secretas e, sem IA, não envia texto nenhum. O modelo não tem ferramentas ligadas. | `core/discover.ts` |
| Sem limites de pedidos / upload sem restrição | Defendido. Limites por IP e por conta; uploads com limite, `sniff` e quota; `ffmpeg` sem rede, com ambiente vazio e tempo contado. | `server/webSecurity.ts`, `server/nudez.ts` |
| `.env` / `source maps` / mapas de código | Não encontrado. `sourcemap:false`; sem `.map`/`.ts`/`.env` no `dist`; `privatePath` recusa esses caminhos. | `dist/`, `server/webSecurity.ts` |

Também confirmado: sem `innerHTML`/`dangerouslySetInnerHTML` com dados de utilizador,
CSP com Trusted Types (`require-trusted-types-for 'script'`), e sem `eval` ou
`child_process` fora dos dois sítios controlados.

**Correção posterior, no mesmo dia:** a conclusão abaixo estava errada. Uma leitura mais funda encontrou uma falha de
privacidade: o excerto de uma publicação continuava na lista de avisos de quem deixou de a poder ver. Encontrou
também que a localização só era retirada das fotografias, e não dos vídeos e áudios. As duas estão corrigidas;
ver [continuidade e recolhas](continuidade-e-recolhas.md). Não encontrar uma falha não prova que ela não exista.

**Conclusão original:** não foi encontrada nenhuma falha de código nova nesta lista. A aplicação está bem
acima da norma destes sites.

## 3. O que falta mesmo resolver (infraestrutura, não código)

| # | Falha | Quem | Estado |
|---|---|---|---|
| 1 | IP do servidor à vista (`191.45.18.8`, sem CDN à frente em `lusorae.pt` e `www`). Caminho para DDoS. | Operador | Por fazer. Pôr atrás de CDN/proxy com proteção DDoS e fechar o firewall para só aceitar a CDN. |
| 2 | Confirmar nginx e Node corrigidos (falhas HTTP/2 do nginx de Nov–Dez 2026; lançamento do Node de dez. 2026). Reiniciar o nginx, não só recarregar. | Operador | Por confirmar. `ops/vps/proteger.sh` já trata das atualizações automáticas. |
| 3 | Ramo `main` sem proteção (sem PR nem CI obrigatórios). | Dono (web do GitHub) | Por fazer. A sessão não o pode escrever pela API. |
| 4 | Versão nova por publicar: o site ainda devolve `stun:stun.l.google.com`; as chamadas precisam de TURN próprio. | Operador | Por fazer (`deploy` + coturn). |
| 5 | `security.txt` em 404; DNSSEC sem registo DS. | Operador | Por fazer. |

## 4. Limites desta revisão

Só se analisou o código e o `bundle`, com leituras normais ao site. Não se correu um
ataque autenticado contra a produção, que exigiria autorização e ambiente próprio.
