# Canais reservados, salas de voz e mesa de sons

Âmbito: canais das comunidades. Não há dados novos sobre pessoas fora do que aqui se descreve.

- **Quem entra.** Um canal reservado é das pessoas escolhidas pela equipa e de quem administra a comunidade. Quem modera só entra se for escolhido. A decisão é do servidor, em `seat`/`chatIds` (`core/chats.ts`): mensagens, ficheiros, procura, voz e avisos passam todos por aí. Para os outros, o canal não aparece na lista.
- **Escolher alguém dá-lhe a ler o que já lá está.** O formulário di-lo antes de guardar.
- **Abrir a todos não revela o passado.** O que se disse enquanto era reservado continua só para quem lá estava (`shut`).
- **Sair, ser removido ou banido, ou apagar a conta** tira a pessoa da lista de escolhidos. Quem perde o acesso sai logo da sala de voz.
- **Quem está a falar** só se mostra a quem pode entrar no canal, e respeita os bloqueios.
- **Mesa de sons.** O pedido leva só o nome de um de oito sons, feitos no aparelho de quem ouve. Exige estar na chamada, tem limite por minuto e não funciona para quem está em pausa. Cada pessoa pode desligá-la para si.
- **Volume por pessoa.** Fica só no aparelho de quem o muda e não segue para o servidor.

Risco residual: a lista de escolhidos é visível a toda a equipa que administra a comunidade. Os testes estão em `core/canais.test.ts` e `core/estranho.test.ts`.
