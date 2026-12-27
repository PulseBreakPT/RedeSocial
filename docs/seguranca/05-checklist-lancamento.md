# 05 — Checklist de lançamento

**Estado: NO-GO para utilizadores reais.** A demo em GitHub Pages pode ser publicada após CI. A aprovação de código não equivale a aprovação operacional. Não lançar utilizadores reais enquanto itens críticos não tiverem prova. O acompanhamento dos 34 requisitos, fontes e evidências está no [registo central de conformidade](../conformidade/registo.md).

## Gate de cada PR

- [x] Projeto possui norma de segurança, autenticação, proteção de dados e mapa de ameaças, com âmbito e lacunas.
- [x] CI inclui scanner de segredos em histórico e builds, npm audit e verificação de tipos/testes/build.
- [x] Publicação separa frontend demo dos artefactos backend.
- [ ] Em cada nova mudança: identificar dados/permissões/ameaças no PR, anexar testes negativos e positivos, atualizar documentação e confirmar resultado da CI. Se não aplicável, justificar.
- [ ] Em cada release: rever alterações de dependências, variáveis, novas rotas, uploads, callbacks, migrações e retenção; não publicar vulnerabilidade crítica aberta.

## Gate de produção real (todos os seguintes pendentes de evidência de operação)

- [ ] Identificar alojamento, responsável, contactos legais e subcontratantes; rever termos, privacidade, conservação e tratamento de menores.
- [ ] Configurar HTTPS e proxy confiável, apenas origens necessárias; comprovar headers e cookies pelo domínio final.
- [ ] Manter API/DB privadas: acesso restrito, utilizador SQL com mínimo privilégio e TLS verificado quando remoto. Nunca fornecer credenciais SQL ao browser. Supabase não faz parte da stack atual; se adotado, testar RLS.
- [ ] VPS, se usado: acesso com chave SSH e conta sem root; permitir SSH administrativo e testar ligação/consola **antes** do firewall; não abrir 8080/porta interna à Internet por conveniência. Público só HTTPS e HTTP para redirecionar. Rever IPv4/IPv6 e regras do fornecedor.
- [ ] Configurar segredos separados de ambiente, rotação e acesso mínimo; efetuar scan do artefacto efetivamente servido. Revogar apenas credenciais comprovadamente comprometidas.
- [ ] Verificar reset de conta/SMTP/SMS, multi-fator/passkeys, sessão e recuperação de gestor. Verificar que não existem contas por defeito nem privilégios excessivos.
- [ ] Testar duas contas/dispositivos reais de ensaio, acesso cruzado, uploads, WebSocket, bloqueios, menores, alterações de papel e sessão.
- [ ] Verificar eliminação/exportação e retenção em execução real. Estabelecer conservação de logs e backup; cópias cifradas fora da raiz web, com armazenamento de media integrado e teste de restauro de ponta a ponta. Verificação lógica isolada não substitui recuperação.
- [ ] Monitorização de disponibilidade, abusos, incidentes, erros, filas, capacidade, falhas de backup e expiração dos certificados; alertas encaminhados para responsável definido, sem informações privadas.
- [ ] Carga controlada, teste independente de segurança e plano de rollback em ensaio autorizado. Não atacar produção nem usar scanner externo não acordado. Mantêm-se sem custos novos por defeito.
- [ ] Registo final das evidências (data, ambiente, revisão, teste, resultado, responsável) e decisão explícita go/no-go. Não marcar itens com hipóteses ou resultados inventados.

Pagamentos, marketplace e webhooks financeiros são N/A. A auditoria anterior encontra-se no [relatório de 25/12](../relatorio-seguranca-2026-12-25.md).

- [ ] Demonstrar pelo menos dois membros reais, independentes e devidamente autorizados para revisão de decisões, incluindo capacidades específicas para casos de menores; testar a disponibilidade e escalonamento de recursos pendentes antes de abrir ao público. A decisão original não pode ser revista pela mesma conta; a falta de pessoal não é uma resolução. (NO-GO operacional, não atribuir cargos ou identidade fictícios.)

## Gate adicional para distribuição pelo Google Play (NO-GO)

- [ ] URL pública estável das normas de segurança infantil/CSAE/CSAM, coerente com a identificação da ficha da aplicação, acessível sem autenticação; preservar a beta fechada e isolar a documentação pública.
- [ ] Provar aceitação dos termos antes de criar/carregar UGC, incluindo contas legadas sem aceitação comprovada; testar denúncia, bloqueio, remoção, revisão e segurança infantil em Android.
- [ ] Designar contacto real apto a responder ao Google Play sobre proteção infantil e demonstrar processo de comunicação à autoridade regional competente, cobertura, contenção e exercícios sintéticos; não certificar sem provas.
- [ ] Validar público-alvo, classificação etária, regras Families aplicáveis, questionários de conteúdo e dados. Não comprar, não submeter e não efetuar lançamento sem autorização.

Ver [matriz UGC e segurança infantil](google-play-seguranca-infantil-2026-12-27.md).
