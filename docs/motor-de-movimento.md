# Motor de movimento

O movimento no Largo serve para se perceber de onde uma coisa veio e para onde foi. Se não explicar nada, não se põe.

## Regras

1. **Três durações, duas curvas.** 240 ms responde a um toque, 340 ms aparece ou sai, 460 ms vai de um sítio para outro. Nada do que se usa passa de meio segundo, e nada fica abaixo do que se consegue ver: a 160 ms, com quase todo o caminho feito no primeiro quarto do tempo, o movimento parecia um salto. A curva `OUT` parte à velocidade do dedo e trava devagar; `SPRING` é para o que tem peso. Estão em `src/ui/motor/spring.ts`; `spring.test.ts` recusa outra curva. A paleta de comandos continua sem animação, porque se abre muitas vezes ao dia.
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
| 34 | Menu que empurra o ecrã | `layout/Drawer.tsx`, `motor.css` | Abre no sítio |
| 35 | Triângulo seguro | `ui/aim.ts` | Igual |
| 38 | Roda do rato com inércia; a placa tátil e o dedo ficam com a do sistema | `ui/motor/glide.ts` | Scroll normal |
| 39 | Nada aparece do nada: a caixa em que se carrega cresce até ser a página, e ao voltar a página encolhe para ela. Com ela viajam a fotografia e a cara | `ui/motor/flight.ts` | Troca imediata |
| 40 | Menus, listas, calendários e avisos nascem do botão e voltam a entrar nele | `ui/bloom.ts`, `ui/Drop.tsx`, `layout/Bells.tsx` | Abre no sítio |
| 41 | Janelas nascem do botão que as abriu | `ui/motor/sheets.ts` `morph` | Abre no sítio |
| 42 | Barra de baixo em pílula, solta do fundo, que encolhe com o scroll; cada ícone tem o seu gesto | `layout/Shell.tsx`, `ui/motor/nav.ts` `tapped` | Tamanho fixo |
| 43 | Títulos de trás de uma máscara; capa viva que recua ao entrar (700 ms, só na chegada); grão nas capas desenhadas | `motor.css`, `pages/entry.css` | Título e capa parados |
| 44 | Cena presa em «Tu e…»: as caras juntam-se e as contas enchem-se com o scroll | `pages/us.css` | Tudo à vista |
| 45 | Interruptor que estica, coração que balança como líquido, bolha das barras de valor que tomba com a velocidade, marca dos separadores com a frente à frente | `ui/life.ts`, `ui/motion.ts` `useGlide` | Muda logo |
| 46 | O brilho do esqueleto destapa o conteúdo | `ui/motion.ts` `useHandoff` | Troca imediata |
| 47 | Sons curtos dos gestos, desligados de origem | `ui/motor/som.ts`, Definições | Não depende do movimento |
| 48 | O que sai também se vê sair: reações, avisos e cartões de pessoa esbatem-se no sítio | `ui/motion.ts` `parting` | Sai logo |
| 49 | O que se desdobra abre à altura do que traz | `ui/tip.css` `details` | Abre logo |
| 30 | Alternativas paradas | todos, com `still()` | |

O motor carrega-se depois da página (`ui/life.ts`). Antes disso, ou se falhar, tudo funciona sem ele: `lib/motor.ts` só guarda ligações opcionais.
