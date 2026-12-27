# Catálogo cumulativo de evidências do Lusorae

Complementa o [registo de conformidade](registo.md), sem substituir os requisitos, os testes, a avaliação de impacto ou a validação jurídica. O objetivo aspiracional do proprietário é **mais de 500 fontes úteis, distintas e verificáveis por tema**, acumuladas ao longo das rondas. Não é uma alegação de leitura de 500 documentos numa ronda ou de 500 autoridades independentes por tema.

## Método

- O ficheiro [fontes.json](fontes.json) identifica a fonte pública, autoridade, tipo de documento, versão/data quando confirmada, data de tentativa/consulta, temas, âmbito analisado, conclusão e aplicação ao projeto. Cada fonte tem um ID estável; a mesma referência pode integrar vários temas, sem ser duplicada na contagem global.
- `localizada`: descoberta mas ainda não consultada; `consultada_parcialmente`: secções, resumo ou excertos efetivamente verificados (não significa leitura integral); `consultada_integralmente`: apenas quando todo o documento relevante foi validado; `bloqueada`: acesso não confirmado; `desatualizada`: regressão, revogação ou supersessão verificada. Reavaliar fontes com alterações materiais; nunca inventar datas, conclusões jurídicas ou resultados.
- Distinguir leis, decisões, orientações, documentação, normas, estudos e políticas voluntárias. Não assumir que uma recomendação se aplica ao Lusorae sem avaliar contexto, jurisdição, dimensão, natureza do serviço e dependências.
- Consulta relevante do navegador e das fontes oficiais em cada ronda. Acrescentar fontes primárias independentes e comparar contradições. Preferir o documento original e a versão consolidada; não contar traduções, âncoras de página, parâmetros de tracking ou republicações como documentos independentes.
- Não enviar dados privados a fontes externas, não copiar textos completos, não recolher segredos. Associar requisitos e alterações aos IDs úteis e manter evidências de testes no registo central. Se o limite de fontes não for atingível com qualidade, assinalar a insuficiência em vez de preencher com duplicados.
- `npm run sources:summary` calcula as contagens efetivas por tema, documentos, autoridades e domínios; a validação automática rejeita IDs/URLs repetidos, entradas incompletas e datas inválidas. Este comando **não consulta a Internet**. A existência de uma entrada não prova exatidão jurídica nem funcionamento da aplicação.

**Semente inicial:** 18 referências, 16 consultadas parcialmente e 2 inacessíveis nesta ronda (27/12/2026). Nenhuma é marcada como lida integralmente. Existem 11 autoridades distintas entre as fontes consultadas. Continuar a expandir incrementalmente sem transformar quantidade numa métrica de qualidade.
