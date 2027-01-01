# Modelo que reconhece nudez

`nudez.onnx` é o [Marqo/nsfw-image-detection-384](https://huggingface.co/Marqo/nsfw-image-detection-384) (revisão `0c26ec22111b83f106d72a55f611ec35962bcb65`, licença Apache 2.0), convertido para ONNX com os pesos lineares em 8 bits.

- **Entrada `x`:** lotes de imagens RGB de 384 × 384, de -1 a 1. **Saída `p`:** probabilidade de nudez ou conteúdo sexual, de 0 a 1.
- **Corre no nosso servidor.** Nenhuma imagem sai daqui para ser analisada.
- **Engana-se.** Os autores dizem 98,6 % no conjunto de teste deles; não é uma medida do que se passa nesta rede.
- **Vídeos e imagens animadas** precisam do `ffmpeg` no servidor (`/usr/bin/ffmpeg`, `/usr/local/bin/ffmpeg` ou `LARGO_FFMPEG`). Sem ele são publicados e uma pessoa da equipa vê.
- `LARGO_NUDEZ=0` desliga a verificação.
