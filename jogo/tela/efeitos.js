// Quanto dura cada relíquia, equipamento ou efeito, e o que está valendo agora na partida.
import { el, icone } from './util.js';

const CARTA = {
  'Single Use': { c: 'uma', nome: 'Uso único', texto: 'Você usa uma vez, e ela sai.' },
  'Entire Wave': { c: 'wave', nome: 'Vale 1 wave', texto: 'Você liga no começo do seu turno, na Batalha. Vale até o fim da wave, e aí ela sai.' },
  Ongoing: { c: 'dura', nome: 'Permanente', texto: 'Não precisa ligar: vale enquanto estiver com você.' },
};
export const daCarta = c => CARTA[c?.duracao] || null;
const VEZES = [[/^Uma vez por wave/, ', 1 vez por wave'], [/^Uma vez por turno/, ', 1 vez por turno']];
/** O equipamento fica com o herói. Alguns só agem uma vez por wave ou por turno, como diz o talento. */
export function doEquipamento(f, talentos) {
  const t = (f.talentos || []).map(t => talentos[t.nome]?.pt || '');
  if (t.some(x => /[Dd]escarte (este equipamento|esta ficha)/.test(x))) return { ...CARTA['Single Use'], texto: 'Vale uma vez, e a ficha sai.' };
  return { c: 'dura', nome: 'Permanente' + (VEZES.find(([r]) => t.some(x => r.test(x)))?.[1] || ''), texto: 'Fica com o herói que o leva até ele ser derrotado.' };
}
export const selo = d => d && el('span', { class: 'dura-s d-' + d.c, title: d.texto }, d.nome);

const ANTES = { Market: ['Event', 'Income', 'Market'], Prep: ['Event', 'Income', 'Market', 'Build', 'Prep'] };
/** O que está valendo agora: `t` é o rótulo curto, `x` a explicação e `ate`, até quando. Só lê a partida, e nada do que ela ainda esconde. */
export function ativos(P) {
  const l = [], poe = (i, c, t, x, ate) => l.push({ i, c, t, x, ate }), ev = P.cen.evento, na = k => ANTES[k].includes(P.fase), minhas = [...P.ativasReliquias.map(id => [P.carta(id), true]), ...P.minhasReliquias.map(id => [P.carta(id), false])];
  if (P.proibida && na('Prep')) poe('dado', 'ruim', `Sem ${P.proibida.toLowerCase()}`, ev.find(e => e.op === 'proibe' && e.unidade === P.proibida)?.texto, 'Até o fim do Preparo desta wave.');
  if (P.semMercado && na('Market')) poe('dado', 'ruim', 'Sem Market', ev.find(e => e.op === 'sem_market')?.texto, 'Só nesta wave.');
  if (P.reforco && na('Prep')) poe('dado', 'ruim', `Vem mais 1 ${P.reforco.replace('*', '★').toLowerCase()}`, ev.find(e => e.op === 'reforco')?.texto, 'Ele entra na pilha dos inimigos no Preparo desta wave.');
  if (P.area.solta && P.area.l.length) poe('dado', 'ruim', 'Staging Area solta', `Quem espera na Staging Area entra em jogo no turno dos inimigos: ${P.area.l.map(u => P.nome(u)).join(', ')}.`, 'Até todos saírem.');
  if (P.gratisPerto) poe('obra', 'bom', '1 torre de graça', `Você pode construir uma torre básica de graça, a até ${P.gratisPerto} hexes do seu gate.`, 'Só na fase Obras desta wave.');
  if (P.protegida) poe('estrela', 'bom', `${P.protegida} a salvo do dado`, `Hired Protection: o dado de evento não afeta ${P.protegida}.`, 'O cenário inteiro.');
  if (P.eventoSabido) poe('olho', 'bom', `Próximo dado: ${P.eventoSabido}`, `O dado de evento da próxima wave já foi rolado. ${P.oEvento(P.eventoSabido).texto}`, 'Acontece no começo da próxima wave.');
  for (const [d, c, t] of [['eu', 'bom', 'Seus heróis descansam'], ['ia', 'ruim', 'Heróis inimigos descansam']]) if (P.fogueira[d]) poe('vida', c, t, `Campfire: ${d === 'eu' ? 'os inimigos não têm' : 'você não tem'} mais ninguém em jogo. ${d === 'eu' ? 'Seus heróis' : 'Os heróis deles'} não se movem, não atacam e não são alvo das torres.`, 'Até o fim da wave.');
  for (const [c, ligada] of minhas) if (ligada || c.duracao === 'Ongoing') poe('estrela', 'bom', c.nome, (c.pt || c.texto).join(' '), ligada ? 'Até o fim da wave; depois ela sai.' : 'Permanente: vale enquanto estiver com você.');
  return l;
}
/** A faixa no alto do painel. Tocar num efeito abre a explicação. */
export const faixa = (l, abre) => l.length > 0 && [el('b', {}, 'Valendo agora'), l.map(e => el('button', { class: 'efeito ' + e.c, title: `${e.x} ${e.ate}`, onclick: () => abre(e) }, icone(e.i), e.t))];
