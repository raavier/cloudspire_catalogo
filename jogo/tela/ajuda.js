// Explicações curtas, com palavras nossas: das fases, das perguntas do motor e das cenas.
export const FASES = [['Event', 'Evento', 'Um dado dá um reforço aos inimigos.'], ['Income', 'Renda', 'Source que entra sozinho, se você tiver de onde tirar.'], ['Market', 'Mercado', 'Compre mercenários, torres, equipamentos ou terreno.'], ['Build', 'Obras', 'Gaste Source em torres, melhorias e avanços da fortaleza.'], ['Prep', 'Preparo', 'Gaste CP para escolher quem sai do gate nesta wave.'], ['Onslaught', 'Batalha', 'Os dois lados se alternam: mover, levar tiros, explorar e atacar.']];

const PERGUNTAS = [
  [/^Comprar no market/, 'O que você compra fica guardado até ser usado. Source que sobra passa para a fase Build.'],
  [/^Fase Build/, 'Torres só cabem em Source wells sob a sua influência. O que você não gastar fica para depois.'],
  [/^Construir qual/, 'As melhorias de uma torre são também a vida dela: cada golpe tira a de baixo.'],
  [/ordem ficam/, 'A última da lista é a primeira a sair quando a torre leva um golpe. Fortificação só sai com 2 de dano ou mais.'],
  [/^Qual avanço/, 'Avanços valem até o fim da partida.'],
  [/põem .* embaixo de uma spire/, 'É um reforço dos inimigos, mas quem escolhe a torre é você. Prefira a que menos atrapalha.'],
  [/^Fase Prep/, 'CP só vale nesta fase. Quem entra primeiro sai primeiro. "Embaixo de" forma um grupo: só o de cima luta, e o de baixo assume quando ele cai.'],
  [/^Movimento: quem/, 'Minions são obrigados a avançar rumo ao gate inimigo. O herói vai aonde você quiser. Quem anda por cima de alguém empurra essa peça para o hex de onde veio.'],
  [/^Para onde vai/, 'O número vermelho diz quantas torres inimigas alcançam aquele hex. Elas atiram logo depois do seu movimento.'],
  [/sem avanço/, 'Não há como chegar mais perto do gate neste turno.'],
  [/^As spires inimigas atiram/, 'Todas as torres com alguém no alcance vão atirar uma vez. Você só escolhe a ordem.'],
  [/^Suas spires atiram/, 'Cada torre sua atira uma vez em alguém no alcance dela.'],
  [/^Exploração/, 'Olhar mostra a ficha só para você. Depois dá para abrir ou deixar fechada. Pode ser ajuda ou um monstro.'],
  [/Revelar\?/, 'Se abrir, ela passa a valer para todos.'],
  [/^Ataque: qual/, 'Minions são obrigados a atacar, se puderem. Quem sobrevive ao golpe revida, uma vez por turno.'],
  [/sobe de nível/, 'Ataque soma 1 ao golpe e não se gasta. Fortificação absorve 1 de dano e some.'],
  [/Promover\?/, 'O lado promovido é mais forte, mas as melhorias que ele tem agora saem.'],
  [/^Começo do turno/, 'Ações opcionais. "Seguir" passa direto para o movimento.'],
  [/ataca o seu gate/, 'Quem estiver no topo da pilha pode receber o golpe no lugar do gate.'],
  [/^Quem da IA se move/, 'Os inimigos seguem regras fixas. Quando há empate na ordem, você decide.'],
  [/As opções avançam o mesmo tanto|mesma distância/, 'Os caminhos são equivalentes para os inimigos, então quem decide é você. Escolha o que mais ajuda o seu lado.'],
  [/^A IA ataca/, 'A IA já decidiu quem ataca quem; o empate na ordem fica com você.'],
  [/explode\?/, 'O elfinkaze causa 2 de dano em todos em volta e sai do jogo.'],
  [/^Quem o|vai atrás da unidade mais próxima/, 'O herói deles vai sempre à sua unidade mais perto. No empate, você decide.'],
  [/ao lado de uma pesquisa/, 'Só dá para pegar antes de mover, uma por herói. Ela conta quando ele volta à fortaleza; se ele cair, ela fica no hex.'],
  [/^Qual spire do posto/, 'É para ela que os seus minions vão andar. As duas estão à mesma distância; a escolha vale até ela cair ou até a próxima wave.'],
  [/perde a melhoria de baixo\?/, 'As melhorias são a vida da torre. Uma spire do posto com uma melhoria só cairia aqui.'],
  [/compram um mercenário/, 'Eles levam o mais caro. No empate, você decide qual enfrentar.'],
  [/^Ram:/, 'Tirar o ataque ignora a fortificação e deixa a torre atirando menos.'],
  [/^Improve/, 'É um reforço dos inimigos; prefira a torre que menos atrapalha.'],
  [/^Inside Information/, 'É a sua vantagem de renown, e só dá para usar uma vez. O quadro do cenário diz o que cada resultado do dado faria.'],
  [/^Mining/, 'Devolvida, ela rende 6 Source e pode ser construída de novo na próxima wave.'],
  [/^Quick Strike/, 'Quem tem Quick Strike pode atacar antes de levar os tiros.'],
  [/^Splash/, 'O respingo também atinge peças suas que estejam ao lado do alvo.'],
  [/dado forsaken/, 'O forsaken é forte e teimoso: o dado pode impedir que ele ande ou ataque neste turno.'],
];
export const ajudaDa = t => PERGUNTAS.find(([r]) => r.test(t))?.[1];

/** Por que aquilo aconteceu. */
export const PORQUE = {
  posto: { ia: 'Com uma spire sua no posto, os minions deles vão a ela, não ao seu gate.', eu: 'Seus minions avançam rumo à spire marcada do posto. Quando as três caírem, vão ao gate inimigo.' },
  mov: { ia: 'Os minions deles andam tudo o que podem pelo caminho mais curto até o seu gate.', eu: 'Seus minions avançam rumo ao gate inimigo.' },
  tiros: { ia: 'Depois que você se move, cada torre inimiga atira uma vez. Cada melhoria de ataque é um dado: quase sempre 1, às vezes 0 ou 2.', eu: 'Suas torres atiram depois que os inimigos se movem.' },
  luta: { ia: 'O alvo que sobrevive revida, se ainda não revidou neste turno.', eu: 'O alvo que sobrevive revida, se ainda não revidou neste turno.' },
  bomba: { ia: 'O elfinkaze voa até o herói, explode e sai do jogo.' },
  evento: { ia: 'O dado do começo da wave quase sempre ajuda os inimigos.' },
  fimwave: { ia: 'A batalha acaba quando não resta minion em jogo. Torres e heróis continuam onde estão.' },
};
