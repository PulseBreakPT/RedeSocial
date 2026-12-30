// Onde o motor de movimento se liga. Chega depois da página: enquanto não chega, ou com «Menos movimento», tudo muda logo.
interface Motor {
  /** O som do gesto, para quem o ligou. */ sound(kind: string): void;
  /** Encolher ou alargar o menu do computador. */ side(run: () => void): void;
  /** O tema novo abre em círculo a partir de onde se tocou. */ theme(run: () => void): void;
  /** Só esta região muda; o resto da página continua a responder. `side` diz para que lado se anda. */ swap(el: HTMLElement, side: number, run: () => void): void;
  /** O que se escreveu neste campo vai aparecer como mensagem. */ send(field: HTMLElement): void;
  /** A fotografia desta ligação voa para a página que ela abre. */ fly(link: HTMLAnchorElement): void;
  /** Linha que vai da resposta à mensagem original. */ trace(from: HTMLElement, to: HTMLElement): void;
}
export const motor: Partial<Motor> = {};
