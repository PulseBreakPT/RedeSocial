# Larguras de ecrã

| Largura | Menu | Colunas |
| --- | --- | --- |
| até 640 px | barra em baixo | uma, de lado a lado |
| 641 a 760 px | barra em baixo | uma |
| 761 a 1080 px | menu lateral só com ícones | uma, e duas nas mensagens e nas definições |
| 1081 a 1240 px | menu lateral só com ícones | conteúdo e coluna do lado |
| a partir de 1241 px | menu lateral completo, que a pessoa pode encolher | conteúdo e coluna do lado |

As larguras estão em `src/theme/tokens.stylex.ts`. As folhas CSS repetem os mesmos números: ao mudar um, mudam todos, incluindo `index.html`.
