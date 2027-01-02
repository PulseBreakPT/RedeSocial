# Motor de movimento

O movimento no Largo serve para se perceber de onde uma coisa veio e para onde foi. Se não explicar nada, não se põe.

## Regras

1. **Três durações, duas curvas.** 240 ms responde a um toque, 340 ms aparece ou sai, 460 ms vai de um sítio para outro. Nada do que se usa passa de meio segundo, e nada fica abaixo do que se consegue ver: a 160 ms, com quase todo o caminho feito no primeiro quarto do tempo, o movimento parecia um salto. A curva `OUT` parte à velocidade do dedo e trava devagar; `SPRING` é para o que tem peso. Estão em `src/ui/motor/spring.ts`; `spring.test.ts` recusa outra curva. A paleta de comandos continua sem animação, porque se abre muitas vezes ao dia.
2. **Quem manda é o dedo.** Durante um gesto, a peça segue o dedo ponto por ponto. Ao largar, a mola parte da velocidade que ele levava e pode agarrar-se a meio.
3. **Só se anima o que mudou.** O resto da página continua a responder.
4. **O aparelho decide a quantidade.** `measure()` mede as imagens enquanto se mexe na página. Duas medidas más seguidas ligam `data-leve`: saem o desfoque, a luz, a profundidade e as ondas. Quatro boas voltam a pô-los. Nas definições escolhe-se à mão.
5. **Sem movimento, nada se perde.** Com «Menos movimento» ou a preferência do sistema, tudo tem uma versão parada com a mesma informação.
6. **Vibrar tem significado.** Só `feel()` em `src/lib/touch.ts` chama a vibração, sempre pelo nome do que aconteceu, e respeita a preferência.
7. **Só andam `translate`, `scale`, `transform` e `opacity`.** São as únicas que a placa gráfica faz sozinha. Quem muda de tamanho passa logo ao tamanho final e o resto desliza até lá (`slip` e `stretch` em `ui/life.ts`, `useGlide`, a folha em `sheets.ts`). `width`, `height`, `grid-template-rows` e cores a meio de um movimento obrigam a refazer a página a cada imagem. `clip-path` só em peças pequenas ou numa camada à parte.
8. **Uma peça, um dono.** O que está dentro de um `data-fluxo` é arrumado por `settle`; fora dele, por `ui/life.ts`. Dois motores a mexer na mesma caixa davam saltos.
9. **Com a página a andar, o resto espera.** `hold` em `ui/motor/lock.ts` segura as respostas do servidor até a página chegar, no máximo 300 ms. Sem isto, o esqueleto dava lugar ao conteúdo a meio, o navegador perdia as peças que voam e cortava a transição. E o que chega no primeiro segundo da página acende-se no sítio, sem empurrar nada (`arriving` em `ui/motion.ts`).
10. **Abre-se com o que já se sabe.** Quem já apareceu numa lista tem nome e cara (`met` em `api/queries.ts`): a página dessa pessoa, comunidade ou encontro abre com isso. A página de espera e a página cheia são a mesma peça (`opening` em `layout/Page.tsx`), por isso nada volta a animar quando o resto chega.
11. **Nenhuma regra de estilo obriga a refazer tudo.** `html:has(…)`, `body:has(…)`, irmãos sem dono (`> * + *`), `:active-view-transition` e `::selection` no `<html>` faziam o navegador rever todos os elementos a cada toque. Em vez disso, `useMark` põe um atributo no `<html>`, e as listas usam `:where(:not(:first-child))`. `ui/nomes.test.ts` recusa as antigas.

## Onde está cada peça

| # | Efeito | Ficheiro | Parado |
|---|---|---|---|
| 1 | Espreitar a página anterior | `ui/motor/pages.ts` | Botão de voltar |
| 2 | Direção ao navegar | `ui/motor/pages.ts`, `motor.css` | Troca imediata |
| 3 | Tema a partir do botão | `ui/motor/scenes.ts` | Troca imediata |
| 4 | Janelas com peso, pela barra de cima ou puxando a lista já no topo | `ui/motor/sheets.ts` | Arrasta e fecha sem mola |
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
| 31 | Barra de baixo: encolhe, amassa e estica, manter o dedo, correr com o dedo | `ui/motor/nav.ts` | Muda logo |
| 36 | Barra de cima e de baixo a encolher e a abrir: uma só mola, atrás do scroll, só com deslocação, escala e opacidade | `ui/motor/nav.ts` `shrink` | Muda logo |
| 37 | Menu do computador a encolher e a alargar | `ui/motor/nav.ts` `widen` | Muda logo |
| 32 | De lado no conteúdo: separador seguinte ou página anterior | `ui/motor/nav.ts` `sideways` | Troca imediata |
| 33 | Botão + que cresce para um menu | `layout/Quick.tsx` | Abre no sítio |
| 35 | Triângulo seguro | `ui/aim.ts` | Igual |
| 38 | Roda do rato com inércia; a placa tátil e o dedo ficam com a do sistema | `ui/motor/glide.ts` | Scroll normal |
| 39 | Nada aparece do nada: a caixa em que se carrega cresce até ser a página, e ao voltar a página encolhe para ela. Com ela viajam a fotografia e a cara. Partem já com o tamanho final e só mudam de escala | `ui/motor/flight.ts`, `ui/motor/lift.ts` | Troca imediata |
| 40 | Calendários nascem do botão e voltam a entrar nele; o que fizeste sobe da barra de baixo numa gota da cor do que aconteceu, e o que os outros fizeram cai do sino | `ui/bloom.ts`, `ui/Drop.tsx`, `ui/gota.ts`, `layout/Toasts.tsx`, `layout/Bells.tsx` | Abre no sítio |
| 41 | No computador, as janelas nascem do botão que as abriu; no telemóvel sobem de baixo | `ui/motor/sheets.ts` `morph` | Abre no sítio |
| 54 | Na entrada, a escolha entre conta nova e a de sempre é uma gota que se arrasta e estica, e o botão é um copo que enche com o que já está certo | `pages/entrada-agua.ts` | A gota e a água já no sítio |
| 42 | Barra de baixo em pílula, solta do fundo, que encolhe com o scroll; cada ícone tem o seu gesto | `layout/Shell.tsx`, `ui/motor/nav.ts` `tapped` | Tamanho fixo |
| 43 | Títulos de trás de uma máscara; capa viva que recua ao entrar (700 ms, só na chegada); grão nas capas desenhadas | `motor.css`, `pages/entry.css` | Título e capa parados |
| 44 | Cena presa em «Tu e…»: as caras juntam-se e as contas enchem-se com o scroll | `pages/us.css` | Tudo à vista |
| 45 | Interruptor que estica, coração que balança como líquido, bolha das barras de valor que tomba com a velocidade, marca dos separadores com a frente à frente | `ui/life.ts`, `ui/motion.ts` `useGlide` | Muda logo |
| 46 | O esqueleto esbate-se por cima do conteúdo, que já lá está | `ui/motion.ts` `useHandoff` | Troca imediata |
| 47 | Sons curtos dos gestos, desligados de origem | `ui/motor/som.ts`, Definições | Não depende do movimento |
| 48 | O que sai também se vê sair: reações, avisos e cartões de pessoa esbatem-se no sítio | `ui/motion.ts` `parting` | Sai logo |
| 49 | O que se desdobra destapa-se, e o que está por baixo desce com ele | `ui/life.ts` `unroll` | Abre logo |
| 50 | No telemóvel, a página nova entra por cima, da direita, e a anterior recua; entre os sítios da barra de baixo, uma sai por onde a outra entra | `motor.css`, `ui/motor/lock.ts` | Troca imediata |
| 51 | Barras que enchem ao aparecer (sondagens, progresso) | `motor.css` `data-enche` | Cheias logo |
| 52 | Todos os menus são uma só forma líquida: nasce do botão, da barra de baixo ou da tira do lado, ligada por ombros curvos, e muda de tamanho sem se partir ao trocar de nível ou de botão na barra. O nome da reação apontada derrete do topo; o que se escolhe acende-se em azul e volta ao botão como uma gota. A superfície tem balanço ao abrir e ao trocar de nível, e a borda puxa-se com o dedo ou o rato até se soltar; num segundo nível, deslizar para a direita recua. Se o que se escolhe abrir uma janela, é a própria forma do menu que se estica até ela; fechar uma e abrir outra logo a seguir também é a mesma forma a mudar. Janelas, calendários, notificações, conversas e folhas das histórias nascem do botão e voltam a ele (`ui/bloom.ts`). Uma lista só de ações é um nível do menu, nunca uma janela. Em aparelhos fracos (`data-leve`) a superfície fica firme. Por trás de menus e janelas a página fica nítida, só um pouco mais escura: nunca se desfoca. Em cada fotograma só se pinta a forma, numa tela do tamanho dela; o texto, os ícones e a sombra andam com transformações, e nada se mede nem se recorta a meio | `ui/Liquido.tsx`, `ui/liquido-contas.ts`, `ui/bloom.ts`, `ui/motor/sheets.ts` | Abre no sítio |
| 53 | Líquido nos gestos pequenos: a marca dos separadores com cabeça, cauda e pescoço (`ui/motion.ts` `verte`), a dica que escorre para o botão, a gota que entra no botão pelo lado do rato, o sublinhado que escorre, a geleia ao largar, o número que pinga, a página que entra com a borda curva | `ui/motor/liquido.ts`, `liquido.css` | Muda logo |
| 55 | Os botões são feitos da água da barra de baixo: levanta-se por baixo do rato ou do dedo, corre atrás dele, afunda onde se carrega e balança ao largar. Na barra, a mancha de onde estás cresce com o que sobe, para nada sair de dentro dela (`--sobe`) | `ui/motor/tona.ts`, `mare-contas.ts`, `liquido.css` | O botão de sempre |
| 56 | O líquido não atrasa a página: a água da barra pinta-se na sua própria tela, por cima de um vidro que fica quieto, e para quando já não se vê mexer. Enquanto um menu ou uma janela abre ou fecha, o mar do topo e a água dos botões esperam (`ocupa()`, `ocupado()`) | `ui/motor/mare.ts`, `ui/motor/spring.ts`, `ui/mar.ts`, `ui/motor/tona.ts` | Nada se mexe |
| 30 | Alternativas paradas | todos, com `still()` | |

O motor carrega-se depois da página (`ui/life.ts`). Antes disso, ou se falhar, tudo funciona sem ele: `lib/motor.ts` só guarda ligações opcionais.
