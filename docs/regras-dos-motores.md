# Regras dos motores

As páginas têm as suas regras em [`regras-das-paginas.md`](regras-das-paginas.md). Aqui estão as 30 regras do que trabalha por trás delas, em `core/`.
«(novo)» marca o que foi feito ou corrigido com este documento. O que ainda não está completo diz «Falta». Os testes das regras novas estão em `core/motores.test.ts`.

## Regras supremas
1. A privacidade prevalece sobre o algoritmo.
2. Nenhuma interação deve ser duplicada.
3. Nenhum conteúdo privado deve escapar à sua audiência.
4. Nenhuma ação deve existir apenas visualmente.
5. Todas as operações devem respeitar o estado real do servidor.
6. O utilizador deve controlar as recomendações e notificações.
7. O sistema deve recuperar de falhas sem perder dados.
8. As métricas devem medir interações reais, não popularidade artificial.
9. A inteligência deve respeitar as escolhas das pessoas.
10. A qualidade das relações sociais deve prevalecer sobre o tempo de utilização.

## Identidade e relações
1. **Identidade.** O nome de utilizador é único. Um nome que se lê como o de uma conta verificada ou da equipa é recusado (`ru1.costa` por `ruicosta`). (novo) As contas suspeitas vão à moderação com a razão.
2. **Amizades.** Ninguém se pede a si próprio nem pede a quem bloqueou. Um pedido repetido não conta nem avisa outra vez. (novo)
3. **Seguidores.** Amigos, seguidores, próximos e pedidos são ligações separadas.
4. **Afinidade.** As sugestões contam também os interesses em comum, tirados só do que é público. (novo)
5. **Descoberta.** Sugere por amigos em comum, comunidades, terra, trabalho e interesses. Quem esconde os amigos não serve de ponte. (novo)

## Início
6. **Relevância.** Pessoa 30, assunto 25, tempo 20, conversa 15, descoberta 10. (novo) Os pesos estão em `WEIGHTS`, em `core/posts.ts`.
7. **Diversidade.** A mesma pessoa espera pela vez, e quem tens visto menos ganha pontos. (novo)
8. **Repetido.** Uma republicação ou o mesmo texto da mesma pessoa só aparece uma vez. (novo) Repetir muito chama a moderação.
9. **Personalização.** Aprende com gostos, comentários, tempo de leitura e «Não me interessa». Tirar um gosto desfaz o que ensinou. (novo)
10. **Controlo.** «Recente» segue só a hora, há Favoritos, e cada publicação explica porque apareceu.

Quem pode ver e quem está bloqueado decide-se antes da conta, em `listed`. Nenhuma pontuação passa por cima disso.

## Publicações
11. **Publicar.** Conteúdo, audiência, anexos e permissões são validados no motor. Dois toques publicam uma vez. (novo)
12. **Reações.** Uma por pessoa e publicação. Pôr e tirar não volta a avisar no mesmo dia. (novo)
13. **Comentários.** Dois níveis, menções só a quem pode ver, audiência e moderação. Dois toques comentam uma vez. (novo)
14. **Partilhas.** Só se republica o que é público; uma citação de algo privado aparece vazia a quem não o pode ver.
15. **Histórias.** Acabam sozinhas, contam uma vista por pessoa e respeitam a audiência.

## Conversas e comunidades
16. **Mensagens.** O relógio da conversa nunca anda para trás; cada mensagem leva uma chave e não se repete; sem rede, espera e segue depois.
17. **Presença.** Quem não mostra que está online também não mostra que escreve. (novo) Num pedido por aceitar, também não. (novo)
18. **Notificações.** Juntam-se as iguais, e respeitam silêncio, horas de sossego e escolhas por tipo.
19. **Comunidades.** Cargos, regras, convites, aprovação de membros e de publicações.
20. **Eventos.** Lotação com lista de espera, cancelamento com aviso, datas e lembretes.
- Jogos de mesa: as cartas dos outros nunca saem do motor; só se diz quantas têm. A casa joga quando alguém sai ou está doze horas sem jogar. Não há classificações entre pessoas.
- Assuntos: aprendem-se pelas palavras e pelo contexto; saúde, fé e política ficam sempre de fora.

## Segurança
21. **Privacidade.** Cada leitura e cada escrita confirma a permissão no motor, e não no ecrã.
22. **Bloqueios.** Quem se bloqueia deixa de se encontrar, também na pesquisa e nas sugestões.
23. **Antispam.** Há limites por minuto. A mesma mensagem não segue para mais de quatro desconhecidos num dia. (novo)
24. **Moderação.** Denúncia com ou sem conta, decisão com motivo, recurso analisado por outra pessoa.
25. **Menores.** Conta fechada à partida, contactos só com amigos, responsável. Até aos 16 não se sugere conteúdo sensível de desconhecidos, nem se é encontrado pela terra ou pelo trabalho. (novo)

## Funcionamento
26. **Pesquisa.** Quando a procura exata não dá nada, aceita enganos e palavras com o mesmo sentido, como «jantar» e «restaurante». (novo) Usa uma lista de palavras, e só procura no que a pessoa pode ver.
27. **Multimédia.** As fotografias são reduzidas antes de seguir, a poupança de dados evita que os vídeos toquem sozinhos e os vídeos aceitam legendas. **Falta** ter cada vídeo em várias qualidades, para mudar com a ligação: precisa de um servidor que os converta.
28. **Sincronização.** O servidor manda, e avisa os outros aparelhos quando algo muda. Os rascunhos por enviar ficam só no aparelho onde foram escritos.
29. **Integridade.** Os pedidos repetidos dão o mesmo resultado. Ler uma lista já não faz saltar o que falta ver, também nos vídeos. (novo)
30. **Aprendizagem.** A equipa vê, em Moderação, o que as recomendações fizeram de facto em duas semanas, só com somas. (novo) Com menos de 50 vistas ou de 5 pessoas não se tira conclusões. Os pesos mudam-se à mão: **falta** haver gente a usar a rede para os afinar.
