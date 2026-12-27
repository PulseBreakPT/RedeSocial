# Auditoria de licenças e serviços terceiros — 27/12/2026

Âmbito: ficheiros versionados da rede social, dependências instaladas e pedidos de rede provenientes do código; não inclui direitos sobre materiais publicados por utilizadores, contratos comerciais, nem confirmação jurídica da marca. A base examinada foi `63018b1`. Nada foi comprado ou enviado a terceiros. A presença de uma licença declarada no npm não equivale a uma auditoria da autoria de cada ficheiro.

## Inventário e estado

- **Fontes:** nove WOFF2 servidas localmente (`public/fonts/`): Anton, Bangers, Barlow Condensed, Caveat, Courier Prime, DM Sans, Manrope, Pacifico, Playfair Display. `LICENCAS.txt` tem os nove avisos copyright e texto SIL OFL 1.1; Barlow também possui aviso próprio. Não há pedido ao Google Fonts no código pesquisado. A proveniência exata das compilações/subsets e o respeito de nomes reservados exigem confirmar os ficheiros contra os lançamentos upstream, não apenas os textos.
- **Imagens de interface:** três PNG de ícones PWA e um SVG local; não encontrei fotografias de stock versionadas na árvore. O SVG é código vetorial local. Isto não prova titularidade/originalidade ou liberdade de uso de marca; guardar confirmação de origem do proprietário.
- **Código:** a página gera inventário de 81 nomes/versões instalados no ambiente de auditoria. As licenças declaradas pertencem à lista MIT, ISC, Apache-2.0, BSD, Unlicense, MPL-2.0 e variantes permissivas já revistas no projeto. A geração antiga abreviava cabeçalhos e não recolhia `THIRD-PARTY-LICENSE`. A nova publicação guarda também o arquivo integral dos ficheiros de avisos existentes; o resumo deixa de inventar um titular quando o pacote não inclui aviso original.
- **Pacotes sem ficheiro de aviso na distribuição instalada:** `@stylexjs/stylex@0.19.2`, `http_ece@1.2.1`, `pg-types@2.2.0`, `pgpass@1.0.5`, `proxy-agent-negotiate@1.1.0`, `standardwebhooks@1.3.0`. Todos declaram MIT, mas é necessário recuperar o aviso original na versão correspondente e confirmar a titularidade; não substituir por texto copiado de uma versão não validada, nem afirmar que o inventário está completo. O repositório oficial StyleX declara copyright da Meta e MIT na versão atual; falta ligação comprovada ao artefacto específico.
- **Lucide:** licença ISC e avisos MIT para ícones derivados de Feather. Conservar ambos; o arquivo integral preserva os avisos do pacote instalado.

## Dados externos, serviços e privacidade

- **OpenStreetMap:** atribuição visível nos mapas, com link para copyright; módulos de amizade/conversa tornam a consulta externa opcional e usam área aproximada. Os pedidos de mosaicos transmitem IP e coordenadas implícitas. A política do serviço também exige identificação do website no Referer e aproveitamento da cache; uma política documental `no-referrer` global impede a primeira condição se não houver exceção por recurso. Não utilizar o serviço gratuito para pré-carregar mapas offline, realizar consultas massivas ou assumir SLA. Reavaliar a capacidade antes de lançar publicamente.
- **MET Norway:** a atribuição está na página de meteorologia; o servidor identifica-se pelo User-Agent e aplica cache/If-Modified-Since. A demonstração sem servidor não consegue personalizar o User-Agent e pode ter pedidos condicionados; não alegar disponibilidade garantida.
- **Open-Meteo e GeoNames:** a licença CC BY 4.0 dos dados tem de ser distinguida das condições da API gratuita, que limita uso não comercial e volume. Fontes já constam dos textos de licenças; verificar atribuição junto a toda a apresentação relevante e medir quota diária real antes de abertura. Não contratar API nem mudar a finalidade não comercial.
- **SDK/infraestrutura de terceiros:** Google/Apple OAuth, Twilio, Anthropic, STUN/TURN/Web Push, SMTP e hospedagem só são elegíveis quando habilitados e configurados. Dependência instalada não demonstra que o fornecedor está ativo, nem que os contratos de tratamento foram celebrados. Confirmar fornecedor, região, dados enviados, retenção e limites reais em ambiente autorizado antes de validar RGPD/produção. Não presumir contratos nem efetuar comunicações.

## Fontes primárias consultadas

- [SIL OFL — utilização de fontes](https://openfontlicense.org/how-to-use-ofl-fonts/)
- [Lucide — avisos ISC e MIT](https://lucide.dev/license)
- [OpenStreetMap — política do servidor de mosaicos](https://operations.osmfoundation.org/policies/tiles/)
- [MET Norway — Getting Started](https://docs.api.met.no/doc/GettingStarted)
- [Open-Meteo — licença](https://open-meteo.com/en/license), [condições da API](https://open-meteo.com/en/terms) e [geocodificação](https://open-meteo.com/en/docs/geocoding-api)
- [StyleX — aviso oficial atual](https://github.com/meta/stylex/blob/main/LICENSE)

## Evidência e verificações

`src/legal/licencas.test.ts` valida cobertura das dependências diretas, licenças conhecidas, todos os avisos das nove fontes e a presença literal de avisos integrais Vite, Rolldown, Lucide. O novo arquivo `fonts/LICENCAS-CODIGO.txt` é produzido pela build, exposto sob o caminho permitido de ficheiros de texto em `fonts/`, ligado em `/licencas` com e sem JavaScript e não incluído na lista de precache. Os avisos faltantes mantêm estado explícito. Não declarar conformidade absoluta; as verificações contratuais, identidade de ativos e direitos específicos de conteúdos permanecem pendentes.
