# Segurança: segredos, dependências e publicação

Auditoria inicial ao `main` em `f3f65192eca31d0edd0bef24733f0da1566551d4` (25-12-2026): 369 ficheiros atuais, 124 commits acessíveis e 1960 blobs históricos únicos em todas as referências obtidas pelo clone completo. Também foram obtidas as 52 referências de cabeças de pull requests disponíveis (sem commits adicionais) e confirmada a inexistência de tags. O scanner conservador não encontrou padrões reconhecíveis de credenciais nem nomes privados proibidos nesses ficheiros. Isto não prova que nunca tenha existido uma credencial fora dessas referências (outros repositórios, GitHub Secrets, logs, backups e infraestrutura não foram inspeccionados), nem substitui um fornecedor de análise de segredos. Nenhuma credencial real foi impressa ou revogada; não existiu evidência que justificasse revogação.

`npm audit --json` consultou a base de avisos npm e não reportou vulnerabilidades antes nem após as atualizações. Os 14 pacotes de execução têm utilizações reais no código. Foram selecionadas atualizações de patch compatíveis de dependências que lidam diretamente com autenticação, email e ligações WebSocket (`@simplewebauthn/server` 14.2.0→14.2.1, `nodemailer` 10.6.5→10.6.11 e `ws` 8.23.1→8.23.4). Não são correções de CVE conhecidas. As outras atualizações não relacionadas com vulnerabilidades ficam sujeitas a testes, sem mudanças maiores automáticas.

## Novos controlos

- O `.gitignore` exclui `.env` locais, chaves, bases de dados e cópias de segurança comuns. Modelos `.env.example`, `.env.sample` e `.env.template` podem ser versionados **sem valores reais**.
- `npm run security:test`: testes do scanner (incluem um segredo sintético removido de um commit e verificação de não divulgação em logs).
- `npm run security:check`: verificação dos ficheiros versionados atuais.
- `npm run security:history`: histórico das referências Git disponíveis (requer clone completo; não ignora blobs grandes, falha se leitura incompleta).
- `npm run security:artifact`: pesquisa de credenciais e ficheiros proibidos no conteúdo que se vai publicar de `dist`.
- O CI executa os testes/scan completos, `npm audit --audit-level=high` e scan de ambos os builds. A publicação Pages só usa o artefacto de demonstração e nunca o bundle do servidor. Tokens de checkout não ficam persistidos.
- O Vite já não injeta valores `VITE_*` arbitrários: apenas os valores internos do Vite e o booleano explícito de execução `VITE_API` são fornecidos ao browser. O modo produção não gera source maps nem mostra erros internos pelos componentes de depuração próprios.

## Operação real (não usar dados reais no Pages)

- Configurar `DATABASE_URL`, `SMTP_URL`, `TWILIO_AUTH_TOKEN`, `GOOGLE_CLIENT_SECRET`, `APPLE_PRIVATE_KEY`, `ANTHROPIC_API_KEY`, `LARGO_BACKUP_KEY` e `TURN_SHARED_SECRET`, quando necessários, no gestor de segredos **do servidor**, nunca num ficheiro em `public`, mensagem, README, variável de frontend ou repositório. O Vite não importa variáveis arbitrárias da configuração do servidor. A demonstração Pages não é um sistema multiutilizador ou um teste de segurança da produção.
- Se um scan sinalizar possível credencial, não publicar o valor: investigar o fornecedor e a conta, revogar/substituir o valor real com acesso autorizado, rever logs e permissões, remover o valor dos ficheiros atuais, confirmar revisão Git e cópias; a limpeza de histórico publicado exige coordenação de todos os clones e não substitui rotação. Não se elimina automaticamente histórico do utilizador.
- Os padrões incluem tokens reconhecíveis, chaves privadas, algumas configurações literais e URLs com credenciais. Podem não detetar segredos arbitrários ou mascarados. `npm audit` reflete avisos conhecidos do registo no momento da verificação, não é uma garantia contra vulnerabilidades futuras.
