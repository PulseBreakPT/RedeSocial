# Supervisão de menores — revisão de 26/12/2026

A consulta do código encontrou que o pedido pendente já revelava o histórico de utilização ao adulto e que a ligação de supervisão podia continuar a permitir operações após a maioridade. A presente correção impede o acesso e novas ações quando a relação não é elegível, incluindo conta inativa, bloqueio e maioridade, e não comunica o historial enquanto o pedido não está ativo. A autorização voluntária no Largo até aos 18 anos é distinta da idade para consentimento do RGPD em Portugal.

**Lançamento continua bloqueado:** a idade declarada e a aceitação por uma conta adulta não demonstram responsabilidade parental legítima. Ainda é necessário definir procedimento de prova proporcional, alternativas acessíveis, minimização de dados, revisão humana, revogação/contestação, retenção e avaliar o risco de abuso; não recolher documentos nem dados biométricos por defeito antes da AIPD e análise legal. As notificações já recebidas fora da rede e o apagamento de ligações antigas requerem revisão adicional.

Fontes oficiais lidas em 26/12/2026: [Lei 58/2019, art. 16.º](https://diariodarepublica.pt/dr/detalhe/lei/58-2019-123815982); [EDPB Statement 1/2025 on Age Assurance](https://www.edpb.europa.eu/system/files/documents/2025-04/edpb_statement_20250211ageassurance_v1-2_en.pdf), princípios de proporcionalidade e minimização; [orientações DSA da Comissão Europeia](https://digital-strategy.ec.europa.eu/en/policies/dsa-guidelines), medidas para proteção dos menores. Não se presume que todas as obrigações do DSA se apliquem ao serviço, nem que as orientações sejam certificação.

Incluídos testes sintéticos de dados pendentes, aniversário de 18 anos e conta inativa; sem ação em dados reais.
