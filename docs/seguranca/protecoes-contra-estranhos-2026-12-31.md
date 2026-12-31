# Proteções contra um estranho com sessão iniciada

Entrar na conta diz quem a pessoa é. Não diz o que ela pode ver. Este documento percorre os nove passos de um ataque comum e diz o que trava cada um.

| Passo | O que trava | Onde se prova |
|---|---|---|
| 1. Ler a base diretamente | A base não tem chave no navegador nem porta pública: só o servidor lhe fala. O fecho por linha é uma segunda barreira, **por aplicar pelo operador** (ver abaixo). | Procedimento abaixo |
| 2. Trocar o número no endereço | Cada operação confirma a audiência no servidor. | `core/estranho.test.ts`, `server/media-security.test.ts` |
| 3. Aviso de pagamento falso | Não há pagamentos, planos nem webhooks. Pedidos desses são recusados. | `server/securityWatch.test.ts` |
| 4. Ficheiros abertos por ligação | A ligação sozinha não abre nada: cada pedido volta a confirmar a sessão e a audiência, sem cache. É mais apertado do que uma ligação assinada, que serve a quem a tiver até caducar. A exceção é o que o próprio autor abre a quem não tem conta, com prazo de 30 dias e que ele pode fechar. | `server/media-security.test.ts`, `server/porta.test.ts` |
| 5. Erros que mostram o sistema | A pessoa vê uma frase genérica. O registo interno guarda a referência (também no cabeçalho `x-ref`), a rota sem identificadores, o tipo de erro e o sítio no código. A mensagem original fica de fora, porque pode trazer dados pessoais. | `server/web-security.test.ts`, `server/securityWatch.test.ts` |
| 6. Experimentar palavras-passe | Cinco tentativas falhadas por minuto e por endereço, no nome e palavra-passe, no segundo fator e nos códigos. Uma entrada certa não gasta tentativas. Somam-se os limites que já havia: 20 em dez minutos por endereço e por conta, e 15 minutos de bloqueio após oito falhas. | `server/securityWatch.test.ts`, `core/authSecurity.test.ts` |
| 7. Enganar a IA | Não há IA ligada. O adaptador externo está desativado no código, mesmo com chave configurada. | `server/aiSecurity.test.ts` |
| 8. Ninguém reparar | Alertas para a equipa de segurança (ver abaixo). | `server/securityWatch.test.ts` |
| 9. Revisão de portas abertas | Uma conta sem ligação a ninguém corre as operações com os identificadores de coisas privadas de outra. Nada privado pode sair ou mudar. | `core/estranho.test.ts` |

## Alertas

Contam-se em janelas de dez minutos, só em memória:

- uma conta que leia 1000 registos diferentes (pessoas, publicações, mensagens, ficheiros e outros registos com dono). Voltar a ver o mesmo não soma, e levar os próprios dados não conta;
- uma conta com 100 pedidos recusados ou a coisas que não existem para ela;
- 30 tentativas de entrar travadas pelos limites, somando todos os endereços.

O alerta abre um registo em Administração, Segurança, e avisa quem tem essa competência. Se `ADMIN_CONTACT` for um email e houver envio configurado, segue também um email sem nomes, no máximo um por hora. O alerta não bloqueia a conta: 1000 registos podem ser uso intenso, e a decisão é de uma pessoa. Apagar a conta apaga os alertas de leitura e de recusas sobre ela.

Limites: as contagens recomeçam quando o servidor reinicia, e os valores são um ponto de partida, sem uso real que os afine.

## O que o varrimento não cobre

Treze operações pedem dados que o varrimento não sabe inventar e ficam de fora. Uma operação nova que caia nesse grupo faz falhar o teste, para pedir uma prova própria. O varrimento cobre um estranho completo; ex-membros, pessoas bloqueadas e mudanças de audiência têm os seus testes à parte. Não substitui uma auditoria independente.

## Fecho por linha no PostgreSQL (operador)

O armazenamento é uma fronteira que a publicação automática não deixa mudar sem revisão, por isso isto não vai no código. As linhas são lidas apenas pelo servidor, que é o dono das tabelas e continua a trabalhar como antes. Qualquer outro papel passa a ver zero linhas, mesmo que alguém lhe dê `SELECT` por engano.

Antes, confirmar que a cópia diária usa o papel dono das tabelas ou um superutilizador. Com outro papel, `pg_dump` passa a falhar com `query would be affected by row-level security policy`.

```sql
-- 1. Quem é o dono e quem mais tem acesso.
SELECT relname, pg_get_userbyid(relowner) AS dono, relrowsecurity AS fechada, relacl
FROM pg_class WHERE oid IN ('linhas'::regclass, 'ficheiros'::regclass);

-- 2. Como dono das tabelas, com uma cópia recente feita.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE linhas ENABLE ROW LEVEL SECURITY;
ALTER TABLE ficheiros ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON linhas, ficheiros FROM PUBLIC;
COMMIT;
```

Depois, confirmar `/saude`, abrir uma conversa e fazer uma cópia de ensaio. Para desfazer: `ALTER TABLE linhas DISABLE ROW LEVEL SECURITY; ALTER TABLE ficheiros DISABLE ROW LEVEL SECURITY;`.

Ensaiado em PostgreSQL 16 descartável: o dono continua a ler e a escrever, outro papel com permissões dadas vê zero linhas e não consegue inserir, e a cópia feita pelo dono funciona.
