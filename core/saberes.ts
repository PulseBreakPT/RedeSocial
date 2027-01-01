// Perguntas sobre Portugal para «Quem sabe?». A primeira resposta é sempre a certa; o jogo baralha-as. Só entram factos que não mudam de um ano para o outro.
const RAW = `Qual é o rio que passa no Porto?|Douro|Tejo|Mondego|Minho
Qual é o ponto mais alto de Portugal?|Pico, nos Açores|Torre, na Serra da Estrela|Pico Ruivo, na Madeira|Larouco, no Barroso
Quantas ilhas têm os Açores?|Nove|Sete|Cinco|Doze
Em que ano foi a Revolução dos Cravos?|1974|1910|1986|1961
Quem escreveu «Os Lusíadas»?|Luís de Camões|Fernando Pessoa|Eça de Queirós|Gil Vicente
Que escritor português ganhou o Nobel da Literatura?|José Saramago|António Lobo Antunes|Miguel Torga|Fernando Pessoa
Qual destes é um heterónimo de Fernando Pessoa?|Álvaro de Campos|Almada Negreiros|Cesário Verde|Antero de Quental
De que cidade são os ovos moles?|Aveiro|Viseu|Évora|Braga
De que cidade é a francesinha?|Porto|Lisboa|Coimbra|Faro
Onde fica a universidade mais antiga de Portugal?|Coimbra|Lisboa|Évora|Braga
Que cidade tem um templo romano no centro histórico?|Évora|Guarda|Setúbal|Aveiro
Qual é o arquipélago onde fica o Funchal?|Madeira|Açores|Berlengas|Selvagens
Que santo se festeja em Lisboa a 13 de junho?|Santo António|São João|São Pedro|São Martinho
Que santo se festeja no Porto na noite de 23 de junho?|São João|Santo António|São Pedro|São Brás
O que se come no São Martinho?|Castanhas|Sardinhas|Folar|Bolo-rei
Que navegador chegou à Índia em 1498?|Vasco da Gama|Bartolomeu Dias|Pedro Álvares Cabral|Fernão de Magalhães
Quem comandou a armada que chegou ao Brasil em 1500?|Pedro Álvares Cabral|Vasco da Gama|Gil Eanes|Diogo Cão
Quem foi o primeiro rei de Portugal?|D. Afonso Henriques|D. Dinis|D. João I|D. Sancho I
Em que dia se festeja a Implantação da República?|5 de outubro|1 de dezembro|10 de junho|25 de abril
O que se restaurou a 1 de dezembro de 1640?|A independência|A república|A monarquia constitucional|O calendário
Que queijo se faz com leite de ovelha e cardo, na Beira?|Serra da Estrela|São Jorge|Flamengo|Ilha
De que ilha é o queijo São Jorge?|São Jorge|Pico|Terceira|Faial
Que instrumento acompanha o fado com a viola?|Guitarra portuguesa|Acordeão|Cavaquinho|Gaita de foles
Que cantora é conhecida como a Rainha do Fado?|Amália Rodrigues|Mariza|Ana Moura|Simone de Oliveira
Que língua, além do português, é oficial em Portugal desde 1999?|Mirandês|Galego|Barranquenho|Latim
Onde se fala mirandês?|Miranda do Douro|Mirandela|Miranda do Corvo|Mira
Que rio passa em Coimbra?|Mondego|Vouga|Lima|Sado
Que rio passa em Setúbal?|Sado|Guadiana|Tejo|Mira
Qual é o cabo mais ocidental da Europa continental?|Cabo da Roca|Cabo de São Vicente|Cabo Espichel|Cabo Carvoeiro
Em que cidade fica a Torre dos Clérigos?|Porto|Braga|Lisboa|Guimarães
A que cidade se chama «berço da nação»?|Guimarães|Braga|Lisboa|Santarém
Que cidade é conhecida pelo Santuário do Bom Jesus do Monte?|Braga|Viana do Castelo|Lamego|Vila Real
Onde fica o Convento de Cristo?|Tomar|Batalha|Alcobaça|Mafra
Que mosteiro celebra a vitória em Aljubarrota?|Batalha|Jerónimos|Alcobaça|Tibães
Em que vila fica o convento do «Memorial do Convento»?|Mafra|Sintra|Queluz|Vila Viçosa
De que árvore se tira a cortiça?|Sobreiro|Azinheira|Carvalho|Pinheiro
Qual é a flor associada ao 25 de Abril?|Cravo|Rosa|Papoila|Malmequer
De que terra é o galo mais famoso de Portugal?|Barcelos|Braga|Loulé|Viseu
Que vila do Alentejo é famosa pelos tapetes bordados?|Arraiolos|Portalegre|Beja|Elvas
De que zona de Lisboa são os pastéis de nata mais famosos?|Belém|Alfama|Cascais|Benfica
Que doce é típico de Torres Vedras?|Pastel de feijão|Pastel de Tentúgal|Queijada|Dom Rodrigo
De que vila são os travesseiros?|Sintra|Óbidos|Arouca|Lamego
Que terra é famosa pelas ondas gigantes?|Nazaré|Peniche|Ericeira|Espinho
Que bebida se faz com ginjas?|Ginjinha|Licor Beirão|Medronho|Jeropiga
De que fruto é a aguardente típica do Algarve?|Medronho|Figo|Laranja|Romã
Com quantas cartas se joga a sueca?|40|52|48|36
Que carta vale 10 pontos na sueca?|O sete|O rei|O valete|A dama
Quantas peças tem um dominó?|28|24|32|21
Que rio separa Portugal de Espanha em Vila Real de Santo António?|Guadiana|Guadalquivir|Minho|Tejo
Que rio separa Portugal de Espanha em Valença?|Minho|Lima|Douro|Cávado
Qual é a maior ilha dos Açores?|São Miguel|Terceira|Pico|Faial
Onde se cozinha o cozido com o calor da terra?|Furnas|Gerês|Chaves|Porto Santo
Quem anda à solta no Carnaval de Podence?|Caretos|Pauliteiros|Gigantones|Campinos
Que dança se faz com paus em Miranda do Douro?|Pauliteiros|Corridinho|Vira|Fandango
Que dança é típica do Algarve?|Corridinho|Vira|Chula|Fandango
Que dança é típica do Ribatejo?|Fandango|Corridinho|Malhão|Chamarrita
Que canto alentejano é Património da Humanidade?|Cante|Fado|Chula|Desgarrada`;
/** A pergunta tem de ter quatro respostas diferentes. */
export const ASKED = RAW.split('\n').map((l) => l.split('|')).filter((l) => l.length === 5 && new Set(l).size === 5).map(([q, ...a]) => ({ q: q!, a }));
export const ROUND = 5;
