# Continuidade, recolhas e dados dos ficheiros

Verificado no código e em testes com dados fictícios, em 2027-01-02. Nada aqui foi confirmado no servidor de produção.

## Fechar uma publicação vale para trás

Um aviso guarda um excerto do texto. Esse excerto só se mostra enquanto a pessoa puder ver a publicação **agora**
(`core/notices.ts`, `stillSees`). O aviso não se apaga: se o autor voltar a abrir a audiência, reaparece. As decisões da
moderação chegam sempre. Ao fechar, arquivar ou apagar, os aparelhos ligados de quem perdeu o acesso recebem ordem para
refrescar, sem se dizer porquê, e a cópia em memória sai do ecrã. `core/recolher.test.ts` corre todas as leituras do motor.

**Limites:** não se apaga uma captura de ecrã, nem um aviso já entregue pelo sistema do telemóvel, nem o que está num
aparelho sem rede até ele se voltar a ligar.

## Localização em vídeos e áudios

`server/limpa.ts` copia só a imagem e o som para um ficheiro novo, sem recomprimir, antes de o guardar. Saem a localização,
o modelo do aparelho, a data, os títulos, a capa, as legendas, os capítulos e as faixas de sensores. Se falhar, o envio é
recusado e não fica nada guardado. Precisa de `ffmpeg` no servidor: **sem ele, os
vídeos e áudios MP4, MOV, M4A, MP3 e WAV são recusados**. Os WebM e OGG, que é o que os navegadores costumam gravar na
própria app, entram sem limpeza, porque o navegador não lhes junta a localização.

Os ficheiros enviados antes são limpos um a um, quando o servidor está folgado. O painel de serviços mostra se já acabou.
Um que não se consiga limpar fica como estava e é contado.

**Limites:** quem escolhe enviar «como ficheiro» manda o original, com tudo. O que se vê ou ouve no vídeo não muda. Dados
escondidos dentro da própria imagem comprimida não são analisados. AVIF e HEIC só entram depois de convertidos no navegador.

## Disco

| Ocupação | Efeito |
|---|---|
| 75% | email ao endereço de administração, no máximo um por dia |
| 85% | vídeos, áudios e ficheiros em pausa |
| 95% | todos os envios em pausa |

Ler e escrever texto não pára por esta regra. Cada conta tem 500 MB (`QUOTA_MB` muda o valor). Quem já tiver mais não perde
nada, só não consegue enviar mais. Se a base estiver noutra máquina, o espaço dela não se consegue medir daqui.

## Repor uma cópia antiga

Uma cópia de segurança ainda tem o que entretanto se apagou. Com o registo de apagados ligado, o arranque volta a aplicar,
antes do primeiro pedido: contas eliminadas, publicações, comentários, histórias e mensagens apagados, audiências reduzidas,
publicações arquivadas e bloqueios. Nunca reabre nada. As recolhas ficam 90 dias; as cópias da aplicação duram 30.

| Variável | Para quê |
|---|---|
| `LUSORAE_ERASURE_DIR` | pasta só para isto, permissões 0700, do utilizador do serviço, **fora** das cópias da base |
| `LUSORAE_ERASURE_KEY` | 64 caracteres hexadecimais, diferente das outras chaves |
| `LUSORAE_ERASURE_INIT=1` | só no primeiro arranque; retirar a seguir |

- Sem configuração, a aplicação funciona como antes e avisa no arranque: **repor uma cópia traz de volta o apagado**.
- Com configuração, se o registo faltar, estiver alterado ou a chave for outra, o servidor **não abre**. É intencional.
- Nunca repor a pasta do registo a partir de uma cópia antiga, e guardar a chave fora do servidor.
- Uma conta com pedido de eliminação sem prova de que acabou fica fechada, não apagada. Entrar reabre-a.
- As linhas vão cifradas com AES-256-GCM e as contas eliminadas ficam só como código HMAC. Quem tiver a pasta **e** a chave consegue ler as recolhas.

**Limites:** o registo só sabe o que aconteceu depois de ser ligado. Se o disco inteiro se perder, perde-se também a pasta,
por isso convém copiá-la para fora em separado, sempre a versão mais recente. Não recupera reações nem amizades desfeitas.
Uma falha a gravar uma recolha não impede a pessoa de apagar: fica assinalada no painel e tenta-se outra vez.

## O que ficou de fora

- **«Já há uma conta com este email» no registo.** Revela se um endereço tem conta. Uma resposta neutra obriga a mudar os
  passos do registo, com confirmação por email antes de criar a conta. Fica por decidir; os limites de pedidos mantêm-se.
- **Limite de duração dos vídeos.** Cortaria gravações de diretos. A quota e a pausa por espaço protegem o servidor.
