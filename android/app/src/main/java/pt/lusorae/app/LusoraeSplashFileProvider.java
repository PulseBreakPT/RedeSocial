package pt.lusorae.app;

import androidx.core.content.FileProvider;

/**
 * Provider privado da imagem de arranque da TWA. O AndroidX recomenda uma
 * subclasse em vez da classe FileProvider direta por compatibilidade de dispositivos.
 * O manifesto mantém a autoridade e a concessão temporária de leitura existentes.
 */
public final class LusoraeSplashFileProvider extends FileProvider {
}
