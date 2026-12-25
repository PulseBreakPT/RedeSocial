# Motor de movimento

O movimento no Largo serve para se perceber de onde uma coisa veio e para onde foi. Se não explicar nada, não se põe.

## Regras

1. **Três durações, duas curvas.** 180 ms responde a um toque, 260 ms aparece ou sai, 380 ms vai de um sítio para outro. `OUT` para chegar, `SPRING` para o que tem peso. Estão em `src/ui/motor/spring.ts`; `spring.test.ts` recusa outra curva.
2. **Quem manda é o dedo.** Durante um gesto, a peça segue o dedo ponto por ponto. Ao largar, a mola parte da velocidade que ele levava e pode agarrar-se a meio.
3. **Só se anima o que mudou.** O resto da página continua a responder.
4. **O aparelho decide a quantidade.** `measure()` mede as imagens enquanto se mexe na página. Duas medidas más seguidas ligam `data-leve`: saem o desfoque, a luz, a profundidade e as ondas. Quatro boas voltam a pô-los. Nas definições escolhe-se à mão.
5. **Sem movimento, nada se perde.** Com «Menos movimento» ou a preferência do sistema, tudo tem uma versão parada com a mesma informação.
6. **Vibrar tem significado.** Só `feel()` em `src/lib/touch.ts` chama a vibração, sempre pelo nome do que aconteceu, e respeita a preferência.

## Onde está cada peça

| # | Efeito | Ficheiro | Parado |
|---|---|---|---|
| 1 | Espreitar a página anterior | `ui/motor/pages.ts` | Botão de voltar |
| 2 | Direção ao navegar | `ui/motor/pages.ts`, `motor.css` | Troca imediata |
| 3 | Tema a partir do botão | `ui/motor/scenes.ts` | Troca imediata |
| 4 | Janelas com peso | `ui/motor/sheets.ts` | Arrasta e fecha sem mola |
| 5 | Só entra o que é novo | `ui/motor/pages.ts` `swap` | Troca imediata |
| 6 | Editor que nasce do botão | `ui/motor/sheets.ts` | Abre no sítio |
| 7, 8, 12 | Fotografia que cresce, dois dedos, luz | `ui/Lightbox.tsx` | Abre no sítio, zoom por botão |
| 9, 21 | Barra e capa com o scroll | `ui/motor/pages.ts` | Barra fixa, faixa aparece inteira |
| 10, 22 | Grelhas que se arrumam | `ui/motor/scenes.ts` `settle`, `data-fluxo` | Mudam de lugar logo |
| 11 | Vídeo para a janela pequena | `lib/mini.ts`, `features/Mini.tsx` | Continua no mesmo segundo |
| 13, 17 | Mensagem que voa, linha da resposta | `ui/motor/scenes.ts` | Aparece no sítio, linha já desenhada |
| 14 | Estado da mensagem | `features/MsgState.tsx` | Muda sem traço |
| 15 | Conversa para página inteira | `features/ChatDock.tsx`, `motor.css` | Troca imediata |
| 16 | Onda da voz | `features/VoiceNote.tsx` | Quatro medidas por segundo |
| 18 | Partilha que se adapta | `features/ShareDialog.tsx` | Igual, sem mola |
| 19, 20 | Profundidade e linhas das histórias | `features/story/Viewer.tsx` | Muda de pessoa ao largar |
| 23 | Mosaico da comunidade | `features/Collective.tsx` | Aparece inteiro |
| 24 | Memórias em filme | `features/Filmstrip.tsx` | Passa à mão |
| 25, 26, 28 | Velocidade, interrupção, coerência | `ui/motor/spring.ts` | |
| 27 | Quantidade conforme o aparelho | `ui/motor/spring.ts` `measure` | |
| 29 | Vibração | `lib/touch.ts` | |
| 30 | Alternativas paradas | todos, com `still()` | |

O motor carrega-se depois da página (`ui/life.ts`). Antes disso, ou se falhar, tudo funciona sem ele: `lib/motor.ts` só guarda ligações opcionais.

## Navegação de polegar e princípios aplicados

A pílula móvel usa cinco acessos estáveis e pesquisa junto ao polegar, com indicador em movimento (sem alterar a ordem), compactação por direção do scroll, criação expandida em cinco ações reais e atalhos por pressão longa (menu contextual/Shift+F10 também). Um gesto horizontal na pílula percorre Início, Vídeos e Mensagens, sem navegação circular. Nas páginas internas, arrastar para a direita sobre uma superfície não interativa pode voltar; a margem continua disponível, e não se retêm nós DOM de páginas anteriores. Links, media, chats, carrosséis, campos e diálogos são excluídos para não roubar gestos. A barra lateral móvel empurra a folha, com foco contido na janela. O título reduz-se ao fazer scroll; apenas as capas têm uma faixa compacta adicional, para não duplicar o cabeçalho nas páginas comuns. A pílula adapta-se ao tema e assinala também Pesquisa ou Menu; mantém as legendas quando encolhe. Separadores esbatem nas extremidades que deslizam e filtros ajustam-se em filas em vez de ficarem cortados. Ações explícitas permanecem disponíveis sem gestos.

Os 12 princípios de animação são aplicados de forma proporcional: pose a pose, antecipação e squash/stretch no toque, travagem suave, pequenos arcos de chegada, ações secundárias (indicador/badges), staging (foco ativo), follow-through e timing, feedback reforçado apenas quando necessário, volume subtil da pílula e coerência de linguagem. Reutiliza-se o motor de efeitos existente em vez de duplicar animações. Fitts (alvos de 44px ou maiores), Hick (ações agrupadas), Miller (blocos), Doherty (pré-carregamento e resposta local imediata), Postel (normalização de espaços da pesquisa, nunca relaxar validação do servidor), Jakob (ordem familiar), frequência (acessos frequentes estáveis). Não se promete latência de rede sem medição. O modo menos movimento mantém todos os controlos e elimina transições decorativas.

## Mecanismos de UX em produção de código

- Skeleton: moldura inicial e listas/posts, com handoff ao conteúdo real. Não revelar conteúdo de uma conta anterior.
- Optimistic updates: reações e guardados são imediatos; fila por conta/recurso, confirmação e rollback da última intenção falhada. Guardados podem ser anulados após confirmação; revalidar antes de anular. Mensagens mantêm a outbox com chave.
- Paleta Ctrl/⌘ K: pesquisa local por comando (sem telemetria), teclado, destinos e criação reais; `/` permanece pesquisa. Dicas e atalhos anteriores mantêm-se.
- Stale-while-revalidate: cache em memória, atualizações no foco/rede/tempo real, nunca cache privada persistente adicionada. Pré-carrega código próximo em repouso quando a poupança de dados o permite; não duplica downloads de media nem monta páginas privadas escondidas.
- BlurHash: algoritmo Wolt para miniatura 4×3, calculada a partir da fotografia no dispositivo; somente devolvida em publicação pública normal, fora de grupos e sem avisos sensíveis/audiência limitada. Nunca enviar hash para chats, histórias temporárias ou rascunhos; fallback neutro para fotos antigas/privadas. Sem recriação de imagens indisponíveis.
- Transições: gesto de regressar usa uma prévia estrutural neutra, nunca cópia de DOM privado. Janelas deslizáveis, molas interruptíveis, cantos do sistema com melhoria `corner-shape` quando suportado, áreas principais táteis de 48px, números tabulares, cabeçalhos equilibrados. Pesquisa abre sem animação; outras ações rápidas usam 180–280 ms quando adequado. Mais movimento pode ser necessário para processos de espera reais; não disfarçar latência.
- SMS: `autocomplete=one-time-code` e WebOTP só com contexto HTTPS e SMS vinculado, permissão do navegador e pedido explícito do utilizador. Não confirmar automaticamente nem enfraquecer a validação de seis dígitos.
- Idempotência: chave de publicação por conta e corpo, validação antes e depois do await externo; registo de repetição com expiração de 24h, inclusive após apagar. Não criar publicações repetidas com intenção reaproveitada. Mensagens já tinham chaves; não existem pagamentos.
- Submenus: clique/teclado em todos os dispositivos e tolerância à trajetória diagonal do rato (safe triangle), com atraso curto apenas no percurso para o submenu. Os controlos não dependem de hover.
