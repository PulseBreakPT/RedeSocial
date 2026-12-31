/** Parte um texto em frases que cabem no ecrã de um vídeo de palavras (até 80 letras, 12 no máximo). Se não couber todo, devolve nada: mais vale não cortar o que a pessoa escreveu. */
export function phrases(text: string, max = 80, most = 12): string[] {
  const out: string[] = [];
  for (const bit of text.split(/\n+|(?<=[.!?…])\s+/).map((k) => k.trim()).filter(Boolean)) {
    let line = '';
    for (const word of bit.split(/\s+/)) {
      if (word.length > max) return [];
      if (line && line.length + 1 + word.length > max) { out.push(line); line = word; } else line = line ? `${line} ${word}` : word;
    }
    out.push(line);
  }
  return out.length > most ? [] : out;
}
