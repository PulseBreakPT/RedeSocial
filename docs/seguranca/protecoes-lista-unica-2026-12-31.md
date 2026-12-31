# Lista única de proteções: o que está feito e o que falta

Revisão de 31/12/2026, feita ao código e, por fora, a lusorae.pt. **Feito** quer dizer visto no código ou em testes. **Operador** quer dizer que se faz no servidor ou num painel e que esta revisão não o confirma. **Não se aplica** quer dizer que o produto não tem essa peça.

## Mudou nesta revisão

| O quê | Onde |
|---|---|
| Palavras-passe compridas mas óbvias são recusadas no servidor | `core/passwordStrength.ts` |
| O navegador recusa HTML e programas injetados (Trusted Types). Só passam a moldura de abertura e o `sw.js` | `src/lib/trusted.ts`, política em `server/app.ts` e `vite.config.ts` |
| Pacotes npm não correm programas ao instalar; versões novas esperam sete dias (npm 11.10 ou mais recente) | `.npmrc` |
| A CI confirma as assinaturas dos pacotes | `.github/workflows/site.yml` |
| Atualizações propostas todas as semanas, sem se juntarem sozinhas | `.github/dependabot.yml` |
| Canal para comunicar falhas | `SECURITY.md` |
| Atualizações automáticas, bloqueio de tentativas e SSH só com chave no servidor | `ops/vps/proteger.sh`, **por correr** |

## Segredos e publicação

| Ponto | Estado |
|---|---|
| Chaves só no servidor, variáveis fora do repositório | Feito. A CI procura segredos no código, no histórico e no que se publica |
| `.env`, `.git`, código e listagens de pastas | Feito. lusorae.pt responde 404 |
| Mapas de código (`sourcemap`) | Feito, desligados |
| Registos sem dados sensíveis; erros sem pormenores | Feito |
| Segredos JWT | Não se aplica: as sessões são aleatórias e guardadas no servidor |
| Vite (CVE-2026-140097) | Usa-se 8.4.2, acima da última versão corrigida da lista (8.3.7), e a auditoria do npm não acusa nada. Em produção só corre o servidor Node; a porta 5173 não faz parte da publicação |
| Dependências por usar | Nenhuma encontrada |
| `ops/security-disclosure/security.txt` em `/.well-known/` | Operador: responde 404 |

## Entrada e sessões

| Ponto | Estado |
|---|---|
| Hash das palavras-passe | Feito com scrypt, alternativa que a OWASP aceita ao Argon2id |
| Cookie HttpOnly, Secure e SameSite; sessão no servidor | Feito |
| Limite por endereço e por conta, IPv6 por /64 | Feito: cinco falhas por minuto e bloqueio de 15 minutos ao fim de oito |
| Mensagem igual exista ou não a conta | Feito na entrada e na recuperação. **Aberto no registo:** diz que já há conta com aquele email ou número, com oito tentativas por hora e por endereço. Fechar isto pede que o contacto seja confirmado antes de a conta existir |
| Código de seis dígitos, dez minutos, cinco tentativas, uso único | Feito |
| Ligações montadas com o endereço configurado, nunca com o do pedido | Feito, `server/securityLinks.test.ts` |
| Mudar a palavra-passe pede a atual, fecha as outras sessões e avisa por email | Feito |
| Aviso de dispositivo novo, segundo fator e chaves de acesso | Feito |
| Comparação com palavras-passe já divulgadas | Código feito; operador tem de instalar a lista (`LARGO_EXPOSURE_DIR`) |
| Travão a robôs | Oito registos por hora e por endereço, recusa de emails de caixas temporárias (`server/disposable.ts`) e menos força a contas novas. Desafio de prova de trabalho no aparelho ainda por juntar (vai em PR próprio com a confirmação de email) |
| Emails de caixas temporárias | Feito no servidor: lista MIT de `disposable-email-domains`, apanha subdomínios, recusa no registo |
| Contas novas com menos força | Feito, `core/novato.ts`: na primeira semana, no máximo cinco ligações e dez menções a estranhos por dia (equipa e verificados isentos). O alcance a muita gente de seguida já era reduzido a um terço |

## Dados e autorização

| Ponto | Estado |
|---|---|
| Cada pessoa só vê o que pode ver; administração trancada no servidor | Feito, `core/estranho.test.ts` |
| Fecho por linha no PostgreSQL | Operador, ver [procedimento](protecoes-contra-estranhos-2026-12-31.md) |
| Campos a mais num pedido | Feito: cada operação tem o seu esquema |
| Dados cifrados em repouso | Parcial: segredos do segundo fator, com chave configurada. O resto depende do disco do servidor |
| Apagar a conta apaga os dados | Feito, com os prazos descritos na política de privacidade |
| Rever quem tem acesso à administração | A ficha mostra último acesso e segundo fator; a revisão é do operador |
| Dupla aprovação de ações graves da equipa | Feito, `core/duas.ts`: dar cargos de moderação/administração e apagar uma conta em memória ficam à espera de uma segunda pessoa da administração (72 h), só quando há mesmo outra pessoa elegível para confirmar. Tirar cargos é imediato |
| IA isolada por pessoa | Não se aplica: não há IA ligada |

## Injeção, ficheiros e abuso

| Ponto | Estado |
|---|---|
| SQL com parâmetros, validação no servidor, XSS, CSRF, CORS, cabeçalhos, HTTPS | Feito |
| SSRF | Pré-visualização de ligações desligada; a função recusa endereços internos |
| Ficheiros: tipo pelo conteúdo, tamanho, quota, sem acesso por caminho | Feito |
| Limites na API e alerta de leituras em massa | Feito |
| Iscos de endereço (deception) | Feito, `server/app.ts` + `server/securityWatch.ts`: endereços que só robôs visitam (`/.env`, `/.git`, `/wp-login.php`…) respondem 404 e somam um aviso de «sondagem de portas» ao painel, sem guardar quem foi |
| Quem é expulso não volta logo | Por fazer (próximo PR): guardar só uma impressão cifrada (MAC) do email/telemóvel de contas encerradas, com prazo, e descrevê-lo na política de privacidade |
| Tempo-limite em serviços externos | Feito em email, SMS, meteorologia e entrada com Google e Apple |
| Preços, reembolsos, webhooks de pagamento, teste grátis | Não se aplica: não há pagamentos |

## Servidor e domínio

| Ponto | Estado |
|---|---|
| Só abertas as portas 22, 80 e 443 | Feito na firewall do fornecedor |
| SSH só com chave, bloqueio de tentativas, atualizações automáticas | Operador, `ops/vps/proteger.sh` |
| TLS 1.2 e 1.3, versões antigas recusadas | Feito |
| HSTS | Sete dias. Operador: passar a um ano depois de confirmar todos os subdomínios |
| SPF, DKIM, DMARC e CAA | Feito. DMARC em quarentena, com relatórios |
| Cópias de segurança e ensaio de restauro | Operador: confirmar a cópia diária e guardar uma fora deste servidor |
| Subdomínios separados para email da aplicação e marketing | Por fazer. Não há emails de marketing; justifica-se quando houver |

## Legal e processo

| Ponto | Estado |
|---|---|
| Privacidade, termos, cookies, regras, licenças e apagar conta | Publicados |
| Nome, morada e NIF do responsável | **Em falta** em `src/legal/dono.ts`; só o responsável os pode dar |
| Cinco documentos de base | Existem, `01` a `05` nesta pasta |
| Política de reembolso | Não se aplica |
| Auditoria independente | Por fazer |

## Proteger o servidor

```sh
curl -fsSLo proteger.sh https://raw.githubusercontent.com/PulseBreakPT/RedeSocial/main/ops/vps/proteger.sh
sudo bash proteger.sh           # só mostra
sudo bash proteger.sh aplicar   # liga as proteções
```

Manter uma segunda janela aberta e confirmar que se consegue entrar antes de fechar a primeira. `so-chave` recusa enquanto ninguém tiver entrado com chave. `desfazer` retira tudo. O script foi ensaiado por partes em Ubuntu 24.04 (configuração do fail2ban, do SSH e das atualizações), não no servidor real.
