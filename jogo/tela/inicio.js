// A tela inicial: partidas em andamento, cenários, terminadas, estatísticas e novidades.
/* global S, Conta, imagem */
import { $, el, poe, le } from './util.js';
import * as O from '../online.js';
import * as Relato from '../relato.js';
import { NOVIDADES } from '../novidades.js';
import * as L from './livro.js';
import { carteira } from '../campanha.js';

let C, faz, versao, notaAtual = ''; export const usa = (c, f, v) => { C = c; faz = f; versao = v; };
const VISTA = () => 'cs_novidades:' + S.login;
const quando = ts => { const m = Math.round((Date.now() - ts) / 6e4); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : new Date(ts).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }); };
export const nomeCenario = k => C.jogo[k]?.nome || k;
const porNome = n => C.pecas.find(p => p.lados[0].nome === n);
/** Os cenários que esta versão do motor sabe jogar, na ordem da campanha. */
export const cenarios = () => Object.entries(C.jogo).filter(([, J]) => (J.motor || 0) <= faz.motor).sort((a, b) => a[1].capitulo - b[1].capitulo);
const lista = x => el('ul', {}, x.map(t => el('li', {}, t)));
export const textoWave = (J, i) => { const w = J.waves[i]; return `${i + 1}: começa ${w.primeiro === 'eu' ? J.jogador : J.ia}; ${w.renda ? `${w.renda} Source e ` : ''}${w.cp} CP${w.extra ? ' e um ' + w.extra.replace('*', '★') + ' de graça' : ''}; ${w.compra ? `${J.ia} compram ${w.compra.length > 1 ? 'um mercenário' : 'um earthscape'}; ` : ''}${J.ia}: ${w.ia.map(g => g.length > 1 ? `[${g.join(', ')}]` : g[0]).join(', ').replaceAll('*', '★').replace('Merc', 'o mercenário comprado')}${w.invoca ? `; os taproots invocam ${w.invoca.replace('*', '★')}` : ''}.`; };
export function sobre(J) { return el('details', {}, el('summary', {}, 'Objetivos e regras do cenário'), L.botoes(J), el('h3', {}, 'Vencer: ao menos um'), lista(J.objetivos.map(o => o.texto)), el('h3', {}, 'Perder'), lista(J.derrota), el('h3', {}, 'Regras'), lista(J.regras), el('h3', {}, 'Dado de evento'), lista(J.evento.map((e, i) => `${i * 2 + 1}–${i * 2 + 2}: ${e.texto}`)), el('h3', {}, 'Waves'), lista(J.waves.map((_, i) => textoWave(J, i)))); }

// `cs_melhor` é dos apps até a versão 10, que só guardavam o melhor resultado do Ignition.
const melhor = (l, k) => l.filter(d => d.cenario === k && d.fim?.venceu).reduce((m, d) => Math.max(m, d.fim.renown), k === 'ignition' ? le('cs_melhor:' + S.login)?.renown || 0 : 0);
/** O renown do melhor resultado em um cenário, que o capítulo seguinte usa. */
export const renownDe = k => melhor(O.noAparelho(), k);
/** O que há para gastar antes do cenário, ou null se não há nada. */
const bolsa = k => { const c = carteira(C.jogo, k, O.noAparelho(), renownDe); return c.tem ? c : null; };
const gastar = c => { const g = c.itens.filter(v => v.estado === 'guardada').map(v => v.nome); return [c.livre > 0 && `${c.livre} de renown para gastar em vantagens`, g.length > 0 && `${g.length > 1 ? 'vantagens guardadas' : 'vantagem guardada'}: ${g.join(', ')}`].filter(Boolean).join(' · ') + '.'; };
const heranca = J => J.herda.texto.replace('#', renownDe(J.herda.cenario) || 1);
function andamento(d, principal) {
  return el('div', { class: 'partida' }, el('div', {}, el('b', {}, nomeCenario(d.cenario)), el('small', {}, `Wave ${Math.max(1, d.wave)} de ${C.jogo[d.cenario]?.waves.length || '?'} · ${d.respostas.length} escolhas · ${quando(d.ts)}`)),
    el('button', { class: principal ? 'pri' : null, onclick: () => faz.abre(d) }, 'Continuar'), el('button', { class: 'leve', 'aria-label': 'Abandonar esta partida', title: 'Abandonar', onclick: () => { if (confirm('Abandonar esta partida? Ela sai da lista e não conta nas estatísticas.' + (d.config.vantagens?.usa.length ? ' As vantagens usadas nela voltam para você.' : ''))) { O.salva({ ...d, estado: 'encerrada', ts: Date.now() }); pinta(); } } }, '✕'));
}
const terminada = d => el('div', { class: 'partida' }, el('div', {}, el('b', {}, nomeCenario(d.cenario)), el('small', { class: d.fim?.venceu ? 'certa' : 'errada' }, `${d.fim?.venceu ? `Vitória, ${d.fim.renown} de renown` : 'Derrota'} na wave ${d.wave} · ${quando(d.ts)}`)), el('button', { onclick: () => faz.abre(d) }, 'Rever'));
function cartao([k, J], l, principal) {
  const h = porNome(J.heroi?.nome || J.capa), i = porNome(J.heroi_ia.nome), m = melhor(l, k), jogou = l.some(d => d.cenario === k && d.estado === 'fim'), c = bolsa(k);
  return el('section', { class: 'cenario' }, el('div', { class: 'duelo' }, imagem(h.lados[0].img, 'm', { class: 'eu', alt: h.lados[0].nome }), el('div', {}, el('p', { class: 'olho' }, `Capítulo ${J.capitulo} · ${J.waves.length} waves`), el('h2', {}, J.nome), el('p', { class: 'peq' }, `${J.jogador} contra ${J.ia}`)), imagem(i.lados[0].img, 'm', { class: 'ia', alt: i.lados[0].nome })),
    el('p', {}, J.resumo), m > 0 ? el('p', { class: 'certa' }, `Vencido. Seu melhor: ${m} de ${J.objetivos.length} de renown.`) : jogou && el('p', { class: 'peq' }, 'Ainda sem vitória.'), J.herda && el('p', { class: 'peq' }, heranca(J)), c && el('p', { class: 'peq renown' }, gastar(c)),
    el('button', { class: principal ? 'pri op' : 'op', onclick: () => L.historia(J, { comeca: volta => { const b = bolsa(k); if (b) L.vantagens(J, b, v => faz.nova(k, v), volta); else faz.nova(k); }, carteira: c, nota: J.herda && heranca(J) }) }, 'Começar'), sobre(J));
}
const SITUACAO = { conta: 'Guardadas na sua conta: dá para continuar em outro aparelho.', enviando: 'Enviando para a sua conta…', aparelho: 'Por enquanto, guardadas só neste aparelho. O envio para a conta é tentado de novo sozinho.' };
export const situacao = s => SITUACAO[s] || '';
export const visivel = () => !$('#vInicio').hidden;
let respostas = 0;
export function pinta() {
  if (!visivel()) return; const l = O.noAparelho(), viva = l.filter(d => d.estado === 'jogando' && C.jogo[d.cenario]), fim = l.filter(d => d.estado === 'fim'), cs = cenarios(), novo = localStorage.getItem(VISTA()) !== String(NOVIDADES[0].v), aberto = $('#vInicio .terminadas')?.open;
  const proximo = cs.find(([k]) => !melhor(l, k)) || cs[0], na = O.naConta();
  poe($('#vInicio'), el('p', {}, el('a', { href: '../' }, '← Catálogo')), el('h1', {}, 'Cenários solo'), notaAtual && el('p', { class: 'aviso' }, notaAtual),
    el('div', { class: 'atalhos-i' }, na && el('button', { id: 'bEstat', onclick: () => estatisticas() }, 'Estatísticas'), na && el('button', { id: 'bRelata', onclick: () => { respostas = 0; Relato.janela(null, versao); pinta(); } }, 'Relatar ou sugerir', respostas > 0 && el('i', { class: 'bolha' }, String(respostas))), el('button', { id: 'bNovas', onclick: novidades }, 'Novidades', novo && el('i', { class: 'bolha' }, 'novo'))),
    viva.length > 0 && el('section', {}, el('h2', {}, 'Em andamento'), viva.map((d, i) => andamento(d, !i))), cs.map(x => cartao(x, l, !viva.length && x === proximo)),
    fim.length > 0 && el('details', { class: 'terminadas', open: aberto }, el('summary', {}, `Terminadas (${fim.length})`), fim.map(terminada)), el('p', { class: 'peq', id: 'situacao' }, situacao(na ? O.agora() : '') || 'A partida fica guardada neste computador.'));
}
export function mostra(nota = '') {
  notaAtual = nota; $('#vJogo').hidden = true; $('#carga').hidden = true; $('#vInicio').hidden = false; pinta(); if (!O.naConta()) return;
  O.lista().then(pinta, e => { console.warn(e.message); $('#situacao')?.replaceChildren(SITUACAO.aparelho); }); Relato.novas().then(n => { if (n !== respostas) { respostas = n; pinta(); } });
}

function novidades() {
  localStorage.setItem(VISTA(), NOVIDADES[0].v); const d = $('#dlg'), parte = (t, l) => l?.length ? [el('h3', {}, t), lista(l)] : [];
  poe(d, el('h2', {}, 'Novidades'), NOVIDADES.map(n => el('div', { class: 'relato' }, el('b', {}, `Versão ${n.v}`), el('small', {}, n.data.split('-').reverse().join('/')), parte('Novo', n.novo), parte('Melhor', n.melhor), parte('Corrigido', n.corrigido))), el('button', { class: 'pri op', onclick: () => d.close() }, 'Fechar')); d.showModal(); d.scrollTop = 0; pinta();
}
async function estatisticas() {
  const d = $('#dlg'), corpo = el('div', {}, el('p', { role: 'status' }, 'Carregando…')); poe(d, el('h2', {}, 'Estatísticas'), corpo, el('button', { class: 'pri op', onclick: () => d.close() }, 'Fechar')); d.showModal();
  let l; try { await O.envia(); l = (await O.fichas()).filter(x => C.jogo[x.cenario]); } catch (e) { return poe(corpo, el('p', { class: 'errada' }, e.cod === 403 ? 'As estatísticas ainda não estão liberadas.' : e.message)); }
  const minhas = l.filter(x => x.login === S.login), n = (v, t) => el('span', { class: 'num' }, el('b', {}, String(v)), t), quadro = x => el('div', { class: 'nums' }, n(x.partidas, x.partidas === 1 ? 'partida' : 'partidas'), n(x.vitorias, x.vitorias === 1 ? 'vitória' : 'vitórias'), n(x.renown, 'maior renown'), x.rapida && n(x.rapida, 'wave da vitória mais rápida'));
  const tabela = (t, q) => el('table', {}, el('thead', {}, el('tr', {}, [t, 'Partidas', 'Vitórias', 'Renown'].map(x => el('th', {}, x)))), el('tbody', {}, q.map(x => el('tr', {}, el('td', {}, x.nome), [x.partidas, x.vitorias, x.renown].map(v => el('td', {}, String(v)))))));
  poe(corpo, el('h3', {}, 'Suas'), minhas.length ? [quadro(O.soma(minhas)), tabela('Cenário', O.por(minhas, 'cenario').map(x => ({ ...x, nome: nomeCenario(x.nome) })))] : el('p', {}, 'Nenhuma partida terminada ainda.'), l.length > 0 && [el('h3', {}, 'De todos'), tabela('Jogador', O.por(l, 'login'))], el('p', { class: 'peq' }, 'Só entram partidas que chegaram ao fim.'));
}
