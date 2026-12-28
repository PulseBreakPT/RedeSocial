# Candidato security.txt — canal de segurança

Revisão de 28/12/2026. **Artefacto preparado, publicação operacional deliberadamente separada.** O ficheiro [security.txt](../../ops/security-disclosure/security.txt) contém apenas o endereço público existente `geral@lusorae.pt`, domínio canónico, validade e instruções mínimas de comunicação em PT-PT e inglês. Não autoriza testes intrusivos, não cria programa de recompensas, nenhuma garantia de prazo/resposta e não afirma certificação. Não há URL Policy separado, chave pública Encryption ou canal alternativo inventado. O endereço tem de permanecer válido e acompanhado antes da instalação e de cada renovação. Não enviar mensagens de teste sem autorização específica.

## Validação do candidato

```sh
node --test scripts/security-governance.test.mjs
node scripts/security-disclosure.mjs
```

O verificador, específico do Lusorae e não um parser genérico de todo o RFC, aceita texto UTF-8 NFC e LF sem BOM, campos e valores autorizados, um único Expires UTC futuro e inferior a 365 dias, e devolve SHA-256 e validade. Rejeita adulteração de destino, canonical, duplicação, campos não aprovados, data impossível ou expirada e texto inválido. Validade atual: **28/06/2027 00:00 UTC**. O operador deve confirmar a caixa, rever o âmbito e renovar por PR antes da data; não avançar a validade automaticamente. O teste falha com candidato expirado: rever contacto e documento antes de retomar. Não cria tarefa agendada.

O ficheiro fica em `ops/security-disclosure/`, não em `public/` nem em `dist/`. Os dois builds são verificados pela CI para garantir que não o incluem. A demo, os outros serviços/domínios e a aplicação autenticada não passam a publicá-lo. O SHA-256 inicial é `e6cc14e9835d60da76163cfebdecc8e28870767cfd6dd3abb51eb5d11c651522`.

## Procedimento candidato Nginx — não executar automaticamente

Depois de o contacto ser confirmado pelo operador e o PR aprovado/não alterado, copiar **apenas** o ficheiro validado para um caminho estático dedicado, regular, sem ligação simbólica, controlado pelo operador e só legível (não modificável) pelo processo Nginx. Comparar SHA-256. Manter cópia restaurável da configuração ativa e do ficheiro anterior, se existir. Não servir a raiz do repo, `dist`, diretórios de backups, API, media ou o diretório inteiro `/.well-known/`.

Acrescentar apenas ao vhost HTTPS canónico do domínio Lusorae uma localização **exata**, baseada na localização de assetlinks existente. Exemplo ilustrativo (caminho e cabeçalhos devem ser confirmados no ambiente autorizado):

```nginx
location = /.well-known/security.txt {
    auth_basic off;
    # A localização compara URI normalizado; limita também o URI bruto canónico.
    if ($request_uri != "/.well-known/security.txt") { return 404; }
    if ($request_method !~ ^(GET|HEAD)$) { return 405; }
    alias /CAMINHO/DEDICADO/security.txt;
    types { text/plain txt; }
    default_type text/plain;
    charset utf-8;
    autoindex off;
    # Copiar/incluir os cabeçalhos efetivos da configuração pública existente,
    # sem enfraquecer HSTS nem produzir duplicados de Content-Type.
    # Acrescentar Cache-Control: no-store e X-Content-Type-Options: nosniff.
}
```

O exemplo não está pronto a instalar sem substituir/confirmar os caminhos e cabeçalhos. Em Nginx, adicionar um `add_header` dentro da localização pode impedir a herança dos cabeçalhos existentes na versão instalada. Confirmar a versão e reutilizar os cabeçalhos efetivos HSTS/segurança do vhost, incluindo `always` quando aplicável. Configurar explicitamente `Cache-Control: no-store`, `X-Content-Type-Options: nosniff` e, para 405, `Allow: GET, HEAD` sem reduzir a proteção. Não aplicar `auth_basic off` a qualquer localização maior, outro vhost ou alias de diretório. Não introduzir `proxy_pass`, processamento de formulários, reenvio de email ou cookies. Não expor `/security.txt` legado nem aplicar a política a subdomínios sem decisão específica.

Validar primeiro a sintaxe com `nginx -t`; só promover após revisão independente, segundo acesso administrativo e procedimento autorizado de reload. Não alterar DNS, firewall, TLS, TLS settings gerais, SSH ou serviços de terceiros. Na configuração ativa confirmar:

- GET canónico HTTPS: 200, `Content-Type: text/plain; charset=utf-8`, sem redirecionamento, sem autenticação, sem cookies e com cabeçalhos de segurança/cache esperados. Comparar o hash do corpo com o candidato e a validade. HEAD: 200 sem corpo.
- Um pedido com método não permitido ao caminho exato: 405; não transmite dados.
- Confirmar que os caminhos parecidos/normalizados não ampliam a exceção, que o assetlinks continua igual e que as rotas privadas /entrar, API e media continuam com o gate esperado. Preservar os redirecionamentos HTTP, www e domínio demo existentes.
- Se falhar: restaurar a configuração anterior e o artefacto anterior (ou remover exclusivamente o novo candidato), validar `nginx -t` de novo, retomar a configuração anterior pelo procedimento autorizado e repetir os controlos essenciais. Nenhum dado de utilizador é alterado por esta operação.
- Registar timestamp, origem, SHA-256, resultado de cada método/cabeçalho e próxima data de revisão. Não confundir entrega desta informação com prova de triagem humana, monitorização ou certificação de segurança.

Referências oficiais consultadas em 28/12/2026: [RFC 9116, secções 2.5/3/4](https://www.rfc-editor.org/rfc/rfc9116.html), [Nginx core location e alias](https://nginx.org/en/docs/http/ngx_http_core_module.html), [auth_basic](https://nginx.org/en/docs/http/ngx_http_auth_basic_module.html), [headers e herança](https://nginx.org/en/docs/http/ngx_http_headers_module.html). Esta é uma melhoria voluntária de comunicação de vulnerabilidades, não uma aprovação de lançamento.
