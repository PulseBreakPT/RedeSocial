// Por onde começar uma comunidade: o assunto, umas regras curtas e uma frase para receber quem chega. São só propostas: nada fica escrito sem a pessoa tocar.
import { BookOpen, Goal, House, Music, Mountain, Sprout, TrainFront, UtensilsCrossed, type LucideIcon } from 'lucide-react';

export interface Ideia { topic: string; icon: LucideIcon; /** O assunto que empresta a capa, quando este não tem uma sua. */ capa?: string; /** O que se pode escrever em «Sobre o que é». */ about: string; rules: string[]; welcome: string }
export const IDEIAS: Ideia[] = [
  { topic: 'Vizinhança', icon: House, capa: 'casa', about: 'Para quem mora por aqui se conhecer e dar uma mão.', rules: ['Quem pede emprestado, devolve.', 'Moradas e telefones, só por mensagem.', 'Fala-se de tudo, menos da vida dos outros.'], welcome: 'Que bom teres vindo. Diz em que rua moras, se quiseres, e o que te faz falta por aqui.' },
  { topic: 'Desporto', icon: Goal, capa: 'tecnologia', about: 'Para combinar jogos e treinos com quem gosta de se mexer.', rules: ['Quem falta, avisa.', 'Quem chega de novo joga também.', 'Conta mais jogar do que ganhar.'], welcome: 'Que bom haver mais gente. Diz o que jogas e em que dias te dá jeito.' },
  { topic: 'Comida', icon: UtensilsCrossed, about: 'Receitas de família, petiscos e mesas onde cabe mais um.', rules: ['As receitas dizem de quem vieram.', 'Alergias levam-se a sério.', 'Ninguém goza com o que correu mal.'], welcome: 'Senta-te. Conta qual é o prato que melhor te sai.' },
  { topic: 'Livros', icon: BookOpen, about: 'O que andamos a ler e o que vale a pena passar à frente.', rules: ['Avisa antes de contares o fim.', 'Um livro emprestado volta para casa.', 'Não há leituras menores.'], welcome: 'Que andas a ler? Conta sem revelar o fim.' },
  { topic: 'Música', icon: Music, about: 'Para tocar, ouvir e ir a concertos em boa companhia.', rules: ['Diz sempre de quem é a música.', 'Quem está a começar é tão de cá como os outros.', 'Critica com jeito.'], welcome: 'Diz o que ouves ou o que tocas, e puxamos uma cadeira.' },
  { topic: 'Natureza', icon: Sprout, about: 'Hortas, bichos e o que vai crescendo.', rules: ['O que se apanha, partilha-se.', 'Bichos e plantas não são brinquedos.', 'O lixo volta connosco.'], welcome: 'Mostra o que tens a crescer, nem que seja um vaso à janela.' },
  { topic: 'Viagens', icon: TrainFront, about: 'Para trocar percursos e descobrir o que fica fora do caminho.', rules: ['Diz quanto tempo se demora a lá chegar.', 'Diz quando lá foste, porque as coisas mudam.', 'Deixa os sítios como os encontraste.'], welcome: 'Qual foi o último sítio de que não querias sair?' },
  { topic: 'Caminhadas', icon: Mountain, capa: 'viagens', about: 'Passeios ao ritmo de quem vai mais devagar.', rules: ['Anda-se ao passo do último.', 'Quem falta, avisa.', 'O lixo volta connosco.'], welcome: 'Diz de onde sais e quanto costumas andar.' },
];
/** Servem em qualquer lado. */
export const REGRAS = ['Fala com os outros como gostas que falem contigo.', 'Nada de publicidade.', 'O que se diz cá dentro fica cá dentro.'];
/** «comida» e «Comida» são o mesmo assunto. */
export const ideiaDe = (topic: string) => IDEIAS.find((k) => k.topic.localeCompare(topic.trim(), 'pt', { sensitivity: 'base' }) === 0);
