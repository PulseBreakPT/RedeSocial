# RedeSocial

Rede social para pessoas, sem publicidade, monetização, carteira, marketplace ou contas comerciais: publicações, histórias, sondagens, comentários, amigos, grupos, mensagens e notificações.
O nome que aparece no site é **Lusorae**, definido em `src/brand.ts`.

> **A versão GitHub Pages é uma demonstração.** O repositório também contém servidor Node.js, com armazenamento SQLite ou PostgreSQL, autenticação e WebSockets. A demonstração guarda os dados no navegador. Nenhuma operação comercial está disponível no motor ou no servidor.

## Correr

```sh
npm install
npm run dev      # http://localhost:5173
npm run check    # tipos, testes, compilação e orçamento de tamanho
```

Precisa de Node 22 ou mais recente.

## Publicar no GitHub Pages

1. Em **Settings → Pages → Build and deployment → Source**, escolhe **GitHub Actions**. Com «Deploy from a branch» o GitHub
   publica o código por compilar e a página fica em branco.
2. Junta o código a `main`. O workflow `.github/workflows/site.yml` testa, compila e publica.

## Tecnologia

As bases são as que a Meta tornou públicas e usa nos seus sites (React e StyleX), com equivalentes abertos para as peças internas.

| Peça | Aqui | Porquê |
| --- | --- | --- |
| Interface | React 19 e TypeScript | O Facebook foi [reconstruído em React](https://engineering.fb.com/2020/05/08/web/facebook-redesign/) |
| Estilos | StyleX | CSS atómico da Meta, [usado no Facebook, Instagram, WhatsApp, Messenger e Threads](https://engineering.fb.com/2025/11/11/web/stylex-a-styling-library-for-css-at-scale/) |
| Dados | TanStack Query | Faz o papel do Relay (cache, paginação, respostas otimistas) sem obrigar a GraphQL |
| Navegação | React Router | Cada página é um ficheiro à parte |
| Compilação | Vite | |

Práticas copiadas desse mesmo artigo: código e dados pedidos ao mesmo tempo quando se aponta para uma ligação, uma parte de código por página,
ícones SVG dentro do JavaScript, temas com variáveis CSS e limites de tamanho verificados a cada alteração (`scripts/budget.mjs`).

## Desenho

A identidade está em [docs/identidade.md](docs/identidade.md): preto e branco como a calçada, o azul do azulejo em segundo.

O tema **misto** junta uma moldura preta (topo, menu lateral e barra de baixo) a uma folha clara com cartões brancos. Cada zona tem o seu desenho de calçada no cabeçalho. Tudo em que se toca tem o canto cortado, como pedra de cantaria. A vista ativa tem um fio azul com um losango e o que está escolhido fica com fundo azul. As histórias de visualização única ficam sem prévia. Uma linha liga as publicações de texto à primeira resposta quando há espaço. No telemóvel a navegação fica ao fundo, fora da área reservada aos gestos do sistema. O claro e o escuro continuam disponíveis através de `MORE_TONES` em `src/lib/prefs.ts`. As histórias abertas, os vídeos, as chamadas e os avisos mantêm o fundo escuro.
A cor é rara e cada uma quer dizer uma só coisa:

| Cor | Quer dizer |
| --- | --- |
| Preto e branco | A casa: moldura, folha e botão principal |
| Azul | Escolhido, ativo, por ler e ligações |
| Rosa | Um gosto |
| Verde | Está online |
| Âmbar | Guardado |
| Vermelho | Erro, recusar ou apagar |

Os avatares têm seis tons suaves, com a mesma claridade, só para distinguir as pessoas. As cores estão em `src/theme/tokens.stylex.ts`.

## Organização

```
src/api        dados: tipos, exemplos, servidor simulado e consultas
src/features   publicações, histórias, conversas, pessoas
src/layout     moldura, página, menu
src/pages      uma página por endereço
src/theme      cores, letras e temas misto, claro e escuro
src/ui         botões, campos, avatares, caixas de diálogo
```

## Regras

- [`docs/regras-das-paginas.md`](docs/regras-das-paginas.md): cinco regras de inteligência e cinco de lógica para cada página.
- [`docs/regras-dos-motores.md`](docs/regras-dos-motores.md): as 30 regras do que trabalha por trás, e as 10 que mandam em todas.
- [`docs/regras-novas.md`](docs/regras-novas.md): mais 86 regras em todo o site, de publicar até à moderação.

## Ligar a um servidor a sério

O resto da aplicação só conhece as funções assíncronas de `src/api/server.ts`. Para passar a uma rede com pessoas reais, essas funções
passam a chamar uma API e os avisos de `onEvent` passam a chegar por WebSocket. É também aí que entram as contas, as palavras-passe,
a moderação e a proteção de dados, que esta demonstração não tem.

## Páginas legais

Sobre, ajuda, privacidade, termos, regras, cookies, direitos de autor, contactos, aviso legal e denúncia abrem-se sem conta. **Antes de abrir a rede a pessoas reais:**

1. Preenche `src/legal/dono.ts` (nome, morada, email, NIF e alojamento). O que faltar aparece no sítio como «Por preencher».
2. Liga o envio de emails (`SMTP_URL`), para responder a quem denuncia sem conta.
3. Pede a um advogado que reveja `src/legal/textos.ts`. Os textos descrevem o que o motor faz: se um mudar, muda o outro.

Ao mudar os textos legais, atualiza a data e o hash em `core/termsVersion.ts` e conserva o arquivo legal correspondente. `core/terms.ts` usa esse identificador único para registar a aceitação e enviar o aviso uma só vez.
Os contactos de quem denuncia sem conta apagam-se seis meses depois da decisão e as denúncias ao fim de dois anos (`core/mod.ts`).

A ajuda está em `src/legal/ajuda.ts`. Um teste confirma que os botões e as páginas de que fala existem.

## Motores de busca

A construção (`scripts/spa-fallback.mjs`) escreve um ficheiro HTML para cada página aberta, com título e resumo próprios, e ainda `sitemap.xml` e
`robots.txt`. Perfis, publicações e tudo o que pede conta ficam de fora: o servidor responde-lhes com `noindex`.

- **Servidor:** usa o `PUBLIC_URL`. Não há mais nada a fazer.
- **GitHub Pages:** usa o `SITE_URL`, já no fluxo de publicação. Os motores de busca só leem o `robots.txt` na raiz do domínio, por isso ali é
  ignorado; o `sitemap.xml` pode ser entregue à mão na Google Search Console.

## O tempo

O início mostra a temperatura da terra que cada pessoa escreveu no perfil. Nunca se pede a localização do aparelho. As regras estão em
`core/weather.ts` e a lista dos 308 concelhos em `core/terras.ts`; o que não é concelho procura-se no serviço de terras da Open-Meteo.

- **Previsão:** [MET Norway](https://api.met.no/) e, se falhar, [Open-Meteo](https://open-meteo.com/), ambas sem chave e com licença CC BY 4.0.
  A versão grátis da Open-Meteo é só para uso não comercial e tem um limite de 10 000 pedidos por dia. Terras: [GeoNames](https://www.geonames.org/), CC BY 4.0.
- **Com servidor**, é ele que pede, uma vez por terra para toda a gente, e guarda até o serviço dizer que há dados novos. Quem dá o tempo não
  vê o endereço de ninguém. A MET Norway quer saber quem pede: vai o `SITE_NAME` e o `PUBLIC_URL`.
- **Na demonstração**, pede o navegador, e por isso o endereço IP de quem visita chega a esses serviços.

## Letras

DM Sans, Manrope e Barlow Condensed, com licença SIL Open Font License. Ver `public/fonts`.

### Cópias lógicas privadas do backoffice

O serviço de servidor pode habilitar criação e validação isolada de cópias lógicas de base de dados mediante `LARGO_BACKUP_DIR` (pasta dedicada privada, permissões 0700, fora das pastas web e de media) e `LARGO_BACKUP_KEY` (chave AES-256 gerada com 32 bytes aleatórios, codificada em 64 hexadecimais). Guarda a chave como segredo do servidor, separadamente das cópias; nunca a coloques no Git, no navegador ou em logs. Sem estas duas opções válidas, os controlos de cópia de servidor ficam indisponíveis.

As cópias são cifradas e autenticadas com AES-256-GCM, ficheiros privados 0600, sem transferência pelo painel. A validação verifica autenticidade, identificadores, tabelas e carregamento numa base em memória isolada. Não altera a base ativa. Limites: 64 MiB de JSON, 20 ficheiros por pasta; a conservação é responsabilidade do operador. Inclui as tabelas lógicas e informação de conta necessária à recuperação, excluindo sessões, códigos temporários e subscrições push. Não inclui binários de media, nem constitui uma cópia integral de desastre. Para recuperação integral continua a ser necessário um plano do operador para base de dados, media, chaves e armazenamento fora do servidor, testes de restauro e aprovação independente. O backoffice não executa restauro sobre produção.

## Segurança desde a conceção

Cinco documentos obrigatórios para evoluir o Lusorae sem regressões: [Segurança](docs/seguranca/01-seguranca.md), [Autenticação](docs/seguranca/02-autenticacao.md), [Proteção de dados](docs/seguranca/03-protecao-dados.md), [Mapa de ameaças](docs/seguranca/04-mapa-ameacas.md), [Checklist de lançamento](docs/seguranca/05-checklist-lancamento.md). A demo e a produção real têm gates separados; sem evidência não há aprovação de produção.
