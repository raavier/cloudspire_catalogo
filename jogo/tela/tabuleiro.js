// O tabuleiro de cada facção: o que já foi comprado, o que dá para comprar e o que cada avanço faz.
import { frente } from '../motor/mapa.js';
import { el, sv, icone, rico } from './util.js';
import { efeito, lados } from './unidades.js';

/** Onde o nível 1 de cada construção está impresso na imagem da fortaleza (1273 × 1400). Os outros níveis vêm em seguida, a cada PASSO no x. */
const LUGAR = {
  Brawnen: { Stronghold: [876, 652], Gateport: [733, 551], Smelter: [609, 189], 'Honor Pit': [560, 636], Assembly: [606, 771], 'Source Drill': [615, 1136] },
  Heirs: { 'Academy Peak': [637, 1138], Stables: [519, 725], 'Kaze Roost': [580, 523], Gateport: [695, 929], Airstrip: [755, 552], Sanctuary: [875, 653] },
  Grovetenders: { Gateport: [573, 1255], Sharpener: [580, 963], 'Inner Oak': [874, 652], 'Sacred Grove': [738, 566], 'Forming Glade': [591, 185], 'Hall Of Shaping': [713, 799] },
};
const PASSO = 33;
let P, C, abre; export const usa = (p, c, a) => { P = p; C = c; abre = a; };
const dono = d => d === 'eu' ? P.cen.jogador : P.cen.ia, faccao = d => C.faccoes.find(f => f.nome === dono(d));

/** Situação de um avanço: 'tem', 'gasto' (a artilharia já usada), 'proximo', 'depois' ou 'fora' (não dá mais para comprar). */
export function situacao(d, e, a) {
  if (d === 'ia') return P.avancosIA.has(e.nome + a.nivel) ? 'tem' : 'ia';
  if (P.avancou(e.nome, a.nivel)) return 'tem';
  if (e.nome === 'Stronghold' && P.artilhariaGasta) return a.nivel === 1 ? 'gasto' : 'fora';
  return e.avancos.find(x => !P.avancou(e.nome, x.nivel)) === a ? 'proximo' : 'depois';
}
const quantos = d => faccao(d).estruturas.reduce((n, e) => n + e.avancos.filter(a => situacao(d, e, a) === 'tem').length, 0);
const aviso = (s, a) => ({ tem: 'valendo', gasto: 'já usado', fora: 'não dá mais para comprar', depois: `${a.custo} Source, depois do nível ${a.nivel - 1}`, ia: null })[s] ?? (s === 'proximo' ? `${a.custo} Source` : null);

/** Uma construção e os níveis dela. */
export function daEstrutura(d, e, clica) {
  return el('div', { class: 'obra' }, el('h4', {}, e.nome), e.avancos.map(a => { const s = situacao(d, e, a), t = aviso(s, a); return el('div', { class: 'niv ' + s }, el('span', { class: 'bola' }, s === 'tem' ? '✓' : String(a.nivel)), el('div', {}, el('b', {}, a.nome), t && el('small', {}, t), el('p', {}, rico(a.pt || a.texto)), efeito(d, e, a, clica))); }));
}
/** O tabuleiro inteiro, com os comprados em cima. */
export function doTabuleiro(d) {
  const F = faccao(d), tem = e => e.avancos.some(a => situacao(d, e, a) === 'tem'), l = [...F.estruturas].sort((a, b) => tem(b) - tem(a)), n = quantos(d);
  return el('div', { class: 'tabu ' + d }, el('h3', {}, `Tabuleiro ${d === 'eu' ? 'da' : 'dos'} ${F.nome}`),
    el('p', {}, d === 'ia' ? n ? `${n} avanço${n > 1 ? 's' : ''} valendo, com ✓. Os ${F.nome} não compram: recebem os que o cenário manda, nas waves marcadas.` : P.cen.waves.some(w => w.construcao?.some(c => c.op === 'avanco')) ? `Os ${F.nome} ainda não têm avanços. O cenário dá alguns a eles; veja quais em Waves do cenário.` : `Neste cenário os ${F.nome} não têm nenhum avanço, então nada abaixo está valendo. O que eles fazem vem das torres e das unidades.` : n ? `${n} avanço${n > 1 ? 's' : ''} valendo, com ✓. Os outros se compram na fase Build, um nível de cada vez.` : 'Nenhum avanço ainda. Eles se compram na fase Build, um nível de cada vez.'),
    el('div', { class: 'obras' }, l.map(e => daEstrutura(d, e, p => abre(el('div', {}, el('button', { class: 'volta', onclick: () => abre(doTabuleiro(d)) }, '← Voltar ao tabuleiro'), lados(p, d)))))));
}
/** Resumo para o painel: o que está valendo, com o efeito ao passar o mouse; abre o tabuleiro. */
export function resumo(d) {
  const l = faccao(d).estruturas.flatMap(e => e.avancos.filter(a => situacao(d, e, a) === 'tem').map(a => a.nome));
  return el('button', { class: 'tabu-b', onclick: () => abre(doTabuleiro(d)) }, icone('estrela'), el('span', {}, el('b', {}, 'Tabuleiro'), l.length ? l.join(', ') : 'sem avanços'));
}
/** Marcas em cima da arte da fortaleza: um selo com os níveis comprados e uma área para tocar em cada construção. As coordenadas são as da imagem. */
export function marcas(d) {
  const L = LUGAR[dono(d)] || {};
  return faccao(d).estruturas.filter(e => L[e.nome]).map(e => {
    const x = L[e.nome][0] + (e.avancos.length - 1) / 2 * PASSO, y = L[e.nome][1], n = e.avancos.filter(a => situacao(d, e, a) === 'tem').length;
    return sv('g', { class: 'obra-m', 'data-t': `${d}:${e.nome}`, transform: `translate(${x} ${y}) rotate(${-90 - frente(P.cen.gates[d]) * 60})` }, sv('circle', { r: 80, class: 'toque' }), n > 0 && sv('g', { class: 'tem' }, sv('circle', { r: 50 }), sv('text', { y: 3 }, '✓' + n)));
  });
}
/** A ficha de uma construção tocada no mapa ("eu:Assembly"). */
export function daMarca(t) { const [d, n] = t.split(':'), e = faccao(d).estruturas.find(e => e.nome === n); return el('div', { class: 'tabu ' + d }, d === 'ia' && !e.avancos.some(a => situacao(d, e, a) === 'tem') && el('p', {}, `Agora os ${dono(d)} não têm este avanço.`), daEstrutura(d, e)); }
