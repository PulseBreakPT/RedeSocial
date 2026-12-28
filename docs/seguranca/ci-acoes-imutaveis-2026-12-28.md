# Integridade das ações CI — 28/12/2026

**Âmbito:** revisão de código na main `5a62c410a415e39f331441d8740ca09f510818cb` e correção proposta; não valida a instalação efetiva ou o VPS. Antes, cinco referências diretas usavam tags de versões principais mutáveis nos workflows Site e Android. Agora cada referência conserva a mesma versão principal, mas aponta para o SHA integral do commit obtido dos repositórios oficiais em 28/12/2026.

| Ação | Tag e commit confirmado na origem oficial |
| --- | --- |
| checkout | [v5](https://github.com/actions/checkout/tree/fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09) |
| setup-node | [v5](https://github.com/actions/setup-node/tree/a0853c24544627f65ddf259abe73b1d18a591444) |
| upload-pages-artifact | [v4](https://github.com/actions/upload-pages-artifact/tree/7b1f4a764d45c48632c6b24a0339c27f5614fb0b) |
| deploy-pages | [v4](https://github.com/actions/deploy-pages/tree/d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e) |

A ação composta de upload Pages, no manifesto desse commit, referencia também `actions/upload-artifact` com SHA integral (`ea165f8d65b6e75b540449e92b4886f43607fa02`). Cada manifesto oficial foi lido na versão fixada. Preservam-se os eventos, permissões, instalação, parâmetros, proteção de publicação, teste de PostgreSQL e ausência de assinatura Android. A mitigação impede a troca silenciosa de código por simples movimentação de uma tag, mas não garante que o próprio commit seja isento de vulnerabilidades nem fixa as imagens dos runners, imagens de serviços, downloads internos ou a resolução futura das dependências.

O teste estático `scripts/security-governance.test.mjs`, executado como parte de `npm run security:test`, verifica as referências externas `uses:` na convenção existente (chave em linha própria) de todos os workflows. Referências Docker diretas devem possuir digest, referências Git externas SHA integral; ações locais não são externas. O teste não constitui um analisador YAML completo nem audita transitivamente toda a cadeia. A CI completa continua a ser a prova necessária de funcionamento e os responsáveis devem acompanhar atualizações de segurança para atualizar os SHAs com revisão, testes e origem verificável. Um eventual lockfile de dependências de workflows deverá ser avaliado separadamente, sem pressupor suporte da conta.

**Fontes de boa prática**, consultadas em 28/12/2026: [GitHub Actions – Secure use](https://docs.github.com/en/actions/reference/security/secure-use), em especial a revisão de ações externas e fixação de commits. Não altera requisitos legais, nem introduz serviço, custo, credencial ou aprovação à publicação.

**Reversão:** reverter o commit integrado em novo PR, voltar a validar ambos os workflows e preservar as condições de publicação. Não requer restauro de dados, alterações ao VPS, novas chaves ou alterações no Google Play.

**Evidência inicial:** três testes de governação locais aprovados após a alteração, incluindo o controlo novo; confirmar os restantes testes e as execuções GitHub antes de integrar. O teste da publicação Pages só ocorre após integração no ramo main. A recuperação integral de VPS, a independência das cópias e os RPO/RTO reais continuam por comprovar; nenhum restauro de produção foi realizado.
