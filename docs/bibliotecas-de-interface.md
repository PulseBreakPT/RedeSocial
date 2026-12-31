# Bibliotecas de interface

O que se aproveitou de cada biblioteca, onde está e com que direito. O site usa StyleX e um motor de movimento próprio. Por isso não entraram Tailwind, shadcn nem Motion: duplicavam o que já existe e não cabiam no orçamento de peso.

| Biblioteca | O que trouxe | Onde se vê | Como entrou |
| --- | --- | --- | --- |
| Base UI (MIT) | Campo de código e campo de quantidade | Entrar com código, lugares de um encontro | Pacote `@base-ui/react`, só carregado nesses sítios |
| coss ui | A ideia de vestir o OTP Field do Base UI com uma casa por algarismo | `pecas/Casas.tsx` | Estilo próprio |
| React Bits (MIT com Commons Clause) | A ideia do Dock: o que está por baixo do dedo cresce | Reações das publicações e das histórias, `ui/lupa.ts` | Escrito de raiz |
| Dice UI | Quadro por colunas e comparação de duas imagens | Moderação, editor de fotografias | Escrito de raiz |
| Kokonut UI (MIT) | Cartão de embarque e deslizar para confirmar | Página do encontro, começar um direto no telemóvel | Escrito de raiz |
| Motion Primitives (MIT) | Números que rodam quando mudam | Reações, republicações, contagem para um encontro, `ui/Rola.tsx` | Escrito de raiz |
| Skiper UI | A ideia dos painéis que se abrem | Comunidades a descobrir, `pecas/Leque.tsx` | Escrito de raiz |
| Craftwork | A ideia do carrossel em roda | Fotografias do Explorar, `pecas/Roda.tsx` | Escrito de raiz |
| Tailark | A ideia da grelha de blocos de apresentação | Página Sobre, `pecas/Vitrina.tsx` | Escrito de raiz |

## Direitos

Visto a 31 de dezembro de 2026. Só entrou código de terceiros através do pacote do Base UI; o aviso dele aparece sozinho na página das licenças. Das outras ficou a ideia, sem copiar código nem imagens. O React Bits deixa usar os componentes num produto, mas não deixa redistribuí-los. Não encontrámos licença pública para copiar código do Skiper UI, do Tailark e dos componentes do Craftwork.
