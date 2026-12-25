# Acesso administrativo e proteção da equipa

O modelo existente distingue pessoa, moderador e administrador. As pessoas da equipa podem receber vários cargos restritos, cuja união determina as operações administrativas autorizadas. Permissões de escrita incluem a consulta correspondente. Os cargos predefinidos não se alteram; é possível duplicá-los e editar a cópia. A Administração de raiz é separada dos cargos atribuíveis: gerir cargos, selos, pausas, avisos e sessões de terceiros nunca é concedido por uma função personalizada.

Cada operação administrativa atravessa o controlo no motor. A interface utiliza a mesma matriz, mas não constitui um mecanismo de segurança. Atribuir, editar ou retirar cargos invalida as sessões afetadas no servidor e liberta denúncias que a pessoa já não pode tratar. As alterações requerem motivo e ficam no registo. Não é possível alterar os próprios privilégios, eliminar um cargo atribuído, ou dar um cargo de equipa a uma conta não ativa ou a uma pessoa menor de idade.

As funções administrativas não são uma forma de passar por cima da privacidade da rede social: fora de uma operação administrativa autorizada, as regras de perfis, publicações, comunidades e mensagens são as de qualquer outra pessoa. O acesso às denúncias não permite ler livremente conversas privadas.

## Instalação real

Definir `ADMIN_CONTACT` no servidor com o contacto do operador. A primeira conta administrativa só é atribuída quando esse contacto tiver sido comprovado; o primeiro registo público não obtém este cargo. É preciso disponibilizar um método de verificação de email/SMS ou entrada externa que confirme a identidade. Uma instalação com administração já existente conserva-a. A política não obriga a modificar dados históricos.

A administração exige autenticação reforçada da sessão: palavra-passe/contacto e segundo fator TOTP, ou chave de acesso com verificação da pessoa. Não chega ter um fator configurado se a sessão atual não o tiver usado. Uma conta administrativa pode continuar a aceder às suas definições para proteger a conta ou voltar a entrar. As contas locais de demonstração são apenas fictícias e não exigem esta infraestrutura; os testes de servidor podem ativar explicitamente o antigo primeiro administrador num ambiente isolado.

Em produção, usar HTTPS, backups testados e gestão externa do acesso ao servidor. O modelo de cargos não substitui uma revisão de segurança completa, um processo de aprovação dupla para operações destrutivas ou uma auditoria independente. 

O convite para uma nova pessoa da equipa dura 14 dias. A pessoa vê os cargos e responsabilidades nas definições de segurança e pode aceitar ou recusar. Se os cargos forem modificados depois de enviado o convite, é preciso emitir outro: a aceitação nunca pode conceder permissões que a pessoa não tinha visto. Só administradores atuais podem enviar/cancelar convites. Não se cria uma conta automaticamente sem o titular.
