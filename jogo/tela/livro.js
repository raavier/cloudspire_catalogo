// O livro do cenário: a abertura com a história, as regras na íntegra e como andam os objetivos. Os textos vêm dos dados, que são privados.
/* global urlImagem */
import { $, el, poe, icone } from './util.js';
import { nomeHex } from '../motor/mapa.js';

const lista = (l, c) => el('ul', { class: c }, l.map(t => el('li', {}, t)));
/** Realça o começo de um item: "1–2:", "A:", "Wave 3, começam os heirs.". */
function item(t) {
  const m = /^(Wave \d[^.]*\.|[^:.]{1,34}:)\s+(.*)$/s.exec(t); if (!m) return el('li', {}, t);
  if (!m[1].startsWith('Wave')) return el('li', {}, el('b', {}, m[1]), ' ', m[2]);
  return el('li', { class: 'wv' }, el('b', {}, m[1].replace(/\.$/, '')), el('dl', {}, m[2].split(/(?<=\.) (?=(?:Evento|Renda|Market|Market e Build|Build|Prep|Summon):)/).map(p => { const i = p.indexOf(':'); return [el('dt', {}, p.slice(0, i)), el('dd', {}, p.slice(i + 1).trim())]; })));
}
function arte(J) { const i = el('img', { class: 'arte' + (J.historia.espelha ? ' espelha' : ''), alt: '' }); urlImagem(J.historia.img, 'm').then(u => { i.src = u; }, () => i.remove()); return i; }
function abre(classe, ...f) { const d = $('#dlg'); poe(d, f); d.className = 'livro ' + classe; d.addEventListener('close', () => { if (!d.open) d.className = ''; }, { once: true }); if (!d.open) d.showModal(); d.scrollTop = 0; return d; }
const fecha = () => { const d = $('#dlg'); d.close(); d.className = ''; }, olho = J => el('p', { class: 'olho' }, `Capítulo ${J.capitulo} · ${J.jogador} contra ${J.ia}`);

/** A abertura do cenário. `o.comeca` põe o botão de começar; `o.nota` é o que veio do capítulo anterior. */
export function historia(J, o = {}) {
  const volta = () => historia(J, o);
  abre('conto', el('div', { class: 'capa' }, arte(J), el('div', { class: 'titulo' }, olho(J), el('h1', {}, J.nome), el('p', {}, J.historia.titulo))),
    el('div', { class: 'texto' }, J.historia.texto.map(t => el('p', {}, t))),
    el('section', { class: 'missao' }, el('h2', {}, 'Sua missão'), el('p', {}, 'Cumpra ao menos um objetivo. Cada um vale 1 de renown.'), lista(J.objetivos.map(x => x.texto), 'marcas'), el('p', {}, el('b', {}, 'Você perde se: '), J.derrota.map(t => t[0].toLowerCase() + t.slice(1).replace(/\.$/, '')).join('; ') + '.'), o.nota && el('p', { class: 'nota' }, icone('estrela'), o.nota)),
    el('div', { class: 'cont' }, o.comeca ? el('button', { class: 'pri', id: 'comeca', onclick: () => { fecha(); o.comeca(); } }, 'Começar a partida') : el('button', { class: 'pri', onclick: fecha }, 'Fechar'), el('button', { onclick: () => integra(J, volta) }, 'Regras na íntegra'), o.comeca && el('button', { class: 'leve', onclick: fecha }, 'Agora não')));
}
/** As regras do cenário, como no livro. */
export function integra(J, volta) {
  abre('regras', olho(J), el('h1', {}, J.nome), el('p', { class: 'peq' }, `Todas as regras do cenário, da página ${J.pagina + 1} do livro solo em diante, em português.`),
    el('nav', {}, J.integra.map(([t], i) => el('button', { onclick: () => $(`#rg${i}`).scrollIntoView({ block: 'start' }) }, t))), J.integra.map(([t, l], i) => el('section', { id: 'rg' + i }, el('h2', {}, t), el('ul', {}, l.map(item)))),
    el('div', { class: 'cont' }, volta && el('button', { onclick: volta }, '← Voltar à história'), el('button', { class: 'pri', onclick: fecha }, 'Fechar')));
}
export const botoes = J => J.historia && el('div', { class: 'atalhos-i' }, el('button', { class: 'bHist', onclick: () => historia(J) }, 'Ler a história'), el('button', { class: 'bInt', onclick: () => integra(J) }, 'Regras na íntegra'));

// ---- objetivos na partida
/** Como anda cada objetivo: { texto, feito, diz }. */
export function andamento(P) {
  const meu = P.posto.filter(h => P.spireEm(h)?.dono === 'eu').length, posto = P.spires.filter(s => s.posto), levando = P.unidades.filter(u => u.item).length;
  return P.cen.objetivos.map(o => {
    const n = o.op === 'sem_spires' ? P.spires.filter(s => s.dono === 'ia' && (!o.nome || P.face(s).nome === o.nome)).length : 0;
    const fim = P.cen.waves.length, cedo = P.fim && P.wave < fim ? `O cenário acabou na wave ${P.wave}. Pelo livro, este só conta se a wave ${fim} chegar a começar.` : null;
    const diz = { gate: () => `O gate deles tem ${P.gates.ia.vida} de vida.`, sem_spires: () => n ? `${n === 1 ? 'Falta' : 'Faltam'} ${n}.` : cedo ? 'Todas caíram. ' + cedo : P.wave < fim ? `Nenhuma de pé. Só conta se o cenário chegar à wave ${fim}: se o gate deles cair antes, este não vale.` : 'Nenhuma de pé. Precisa continuar assim até o fim.', posto: () => posto.length ? `${posto.length === 1 ? 'Falta' : 'Faltam'} ${posto.map(s => P.onde(s)).join(', ')}.` : 'As três caíram.', ocupa: () => `Você tem ${meu} de ${P.posto.length} (${P.posto.map(nomeHex).join(', ')}).`, pesquisa: () => `${P.coletadas.length} de ${P.pesquisas} na fortaleza${levando ? `, ${levando} a caminho` : ''}.` }[o.op];
    return { texto: o.texto, feito: P.cumpridos.has(o.op) || P.fim?.objetivos.includes(o.texto) || o.op === 'gate' && P.gates.ia.vida <= 0, diz: diz ? diz() : '' };
  });
}
export const objetivos = P => el('div', { class: 'objs' }, andamento(P).map(o => el('p', { class: o.feito ? 'feito' : null }, el('i', { 'aria-label': o.feito ? 'cumprido' : 'em aberto' }, o.feito ? '✓' : ''), el('span', {}, o.texto, el('small', {}, o.diz)))));
