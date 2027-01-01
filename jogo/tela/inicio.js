// A tela inicial: a campanha aberta, com os capítulos dela; as outras campanhas, terminadas, estatísticas e novidades.
/* global S, Conta, imagem */
import { $, el, poe, le, obras, deQuem } from './util.js';
import * as O from '../online.js';
import * as Relato from '../relato.js';
import { NOVIDADES } from '../novidades.js';
import * as L from './livro.js';
import * as G from '../campanha.js';

let C, faz, versao, notaAtual = ''; export const usa = (c, f, v) => { C = c; faz = f; versao = v; };
const VISTA = () => 'cs_novidades:' + S.login;
const quando = ts => { const m = Math.round((Date.now() - ts) / 6e4); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : new Date(ts).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }); };
export const nomeCenario = k => C.jogo[k]?.nome || k;
const porNome = n => C.pecas.find(p => p.lados[0].nome === n);
/** Os cenários que esta versão do motor sabe jogar, na ordem da campanha. */
export const cenarios = () => Object.entries(C.jogo).filter(([, J]) => (J.motor || 0) <= faz.motor).sort((a, b) => a[1].capitulo - b[1].capitulo);
const lista = x => el('ul', {}, x.map(t => el('li', {}, t)));
const comeca_ = n => /^(Brawnen|Narora)$/.test(n) ? `começa a ${n}` : `começam os ${n}`;
export const textoWave = (J, i) => { const w = J.waves[i]; return `${i + 1}: ${comeca_(w.primeiro === 'eu' ? J.jogador : J.ia)}; ${w.renda ? `${w.renda} Source e ` : ''}${w.cp} CP${w.extra ? ' e um ' + w.extra.replace('*', '★') + ' de graça' : ''}; ${w.compra ? `${J.ia} compram ${w.compra[0] === 'terra' ? 'um earthscape' : 'um mercenário'}${w.nao_envia ? ', que não entra em jogo' : ''}; ` : ''}${J.ia}: ${w.ia.map(g => g.length > 1 ? `[${g.join(', ')}]` : g[0]).join(', ').replaceAll('*', '★').replace('Merc', 'o mercenário comprado')}${w.invoca ? `; os taproots invocam ${w.invoca.replace('*', '★')}` : ''}. ${obras(J, i).join(' ')}`.trim(); };
const faces = (J, i) => { const l = [1, 2, 3, 4, 5, 6].filter(d => (J.faixas?.[d - 1] ?? Math.ceil(d / 2)) === i + 1); return l.length > 1 ? `${l[0]}–${l.at(-1)}` : l[0]; };
export function sobre(J) { return el('details', {}, el('summary', {}, 'Objetivos e regras do cenário'), L.botoes(J), el('h3', {}, 'Vencer: ao menos um'), lista(J.objetivos.map(o => o.texto)), el('h3', {}, 'Perder'), lista(J.derrota), el('h3', {}, 'Regras'), lista(J.regras), el('h3', {}, 'Dado de evento'), lista(J.evento.map((e, i) => `${faces(J, i)}: ${e.texto}`)), el('h3', {}, 'Waves'), lista(J.waves.map((_, i) => textoWave(J, i)))); }

// ---- campanhas. `cs_melhor` é dos apps até a versão 10, que só guardavam o melhor resultado do Ignition.
const ABERTA = () => 'cs_campanha:' + S.login, legado = () => le('cs_melhor:' + S.login)?.renown || 0, jogaveis = () => Object.fromEntries(cenarios());
const todas = () => G.campanhas(jogaveis(), O.noAparelho(), legado()), faccoes = () => [...new Set(cenarios().filter(([, J]) => J.capitulo === 1).map(([, J]) => J.jogador))];
/** Guarda qual campanha está aberta na tela: um id ou "nova:<facção>". */
export const escolhe = id => localStorage.setItem(ABERTA(), id);
function aberta(l) { const id = localStorage.getItem(ABERTA()) || '', nova = faccoes().find(f => id === 'nova:' + f); return l.find(c => c.id === id) || !nova && [...l].sort((a, b) => b.ts - a.ts)[0] || G.nova(jogaveis(), nova || faccoes()[0]); }
const abreCampanha = id => { escolhe(id); pinta(); scrollTo(0, 0); }, nomeDe = c => `Campanha ${c.n} · ${c.jogador}`;
/** A carteira antes do capítulo, ou null se ainda não há renown nenhum. Aparece mesmo sem nada para comprar, para dizer por quê. */
const bolsa = (g, k) => { const c = G.carteira(C.jogo, k, g.docs, g.renown); return c.ganho > 0 ? c : null; };
const gastar = c => { if (!c.tem) return G.semEscolha(c); const g = c.itens.filter(v => v.estado === 'guardada').map(v => v.nome); return [c.livre > 0 && `${c.livre} de renown para gastar em vantagens`, g.length > 0 && `${g.length > 1 ? 'vantagens guardadas' : 'vantagem guardada'}: ${g.join(', ')}`].filter(Boolean).join(' · ') + '.'; };
const heranca = (g, J) => J.herda.texto.replace('#', g.renown(J.herda.cenario) || 1), estrelas = (n, de) => el('span', { class: 'estrelas', role: 'img', 'aria-label': `${n} de ${de} de renown` }, Array.from({ length: de }, (_, i) => el('i', { class: i < n ? 'cheia' : null }, '★')));
/** As siege towers da última vitória no fim da campanha da Brawnen, se o cerco foi cumprido lá. */
const torresDeixadas = () => { const l = O.noAparelho().filter(d => d.cenario === 'annihilation' && d.estado === 'fim' && d.fim?.venceu).sort((a, b) => b.ts - a.ts)[0]?.fim.leva; return l && Object.keys(l.torres).length ? l : null; };
/** O cenário com o número que vem do capítulo anterior já no texto do objetivo. */
const comNumero = (g, J) => ({ ...J, objetivos: J.objetivos.map(o => o.op === 'cerco' ? { ...o, texto: o.texto.replace('#', g.renown(J.herda.cenario) ? 1 + g.renown(J.herda.cenario) : '1 + o renown do capítulo anterior em') } : o) });
function comeca(g, { k, J: cru }) {
  const J = comNumero(g, cru);
  const torres = J.volta_torres && torresDeixadas(), vai = vantagens => faz.nova(k, { campanha: g.id, leva: torres || undefined, renown: J.herda ? g.renown(J.herda.cenario) || 1 : undefined, vantagens });
  L.historia(J, { comeca: volta => { const b = bolsa(g, k); if (b) L.vantagens(J, b, vai, volta); else vai(); }, carteira: bolsa(g, k), nota: J.herda ? heranca(g, J) : torres && `Da campanha da Brawnen: as siege towers que você deixou em ${Object.keys(torres.torres).join(', ')} voltam como estavam, com 2 alcances a mais.` });
}
const CAPITULOS = 4; // cada facção tem 4 no livro; os que o app ainda não tem aparecem como "em breve"
function quadro(g, l) {
  const passo = n => { const c = g.capitulos.find(c => c.J.capitulo === n), v = c?.venceu, a = c && !v && c.aberto; return el('li', { class: v ? 'feito' : a ? 'agora' : null }, el('b', {}, String(n)), el('span', {}, c ? c.J.nome : `Capítulo ${n}`), v ? estrelas(c.renown, c.J.objetivos.length) : el('small', {}, !c ? 'em breve' : c.viva ? 'em andamento' : a ? 'é a vez dele' : 'fechado')); };
  return el('section', { class: 'campanha', id: 'campanha' }, el('p', { class: 'olho' }, g.vazia ? 'Campanha nova' : l.length > 1 ? `Campanha ${g.n}` : 'Campanha solo'), el('h2', {}, `A guerra ${deQuem(g.jogador)}`), el('ol', { class: 'trilha' }, Array.from({ length: CAPITULOS }, (_, i) => passo(i + 1))),
    el('p', { class: 'peq' }, g.vazia ? 'Começa do zero, com renown e vantagens próprios. Ela passa a existir quando você começar o capítulo 1.' : `${g.total} de renown nesta campanha. Cada campanha tem o seu renown e as suas vantagens.`));
}
function andamento(d, principal, rotulo) {
  return el('div', { class: 'partida' }, el('div', {}, el('b', {}, nomeCenario(d.cenario)), el('small', {}, `${rotulo ? rotulo + ' · ' : ''}Wave ${Math.max(1, d.wave)} de ${C.jogo[d.cenario]?.waves.length || '?'} · ${d.respostas.length} escolhas · ${quando(d.ts)} · ID ${d.id}`)),
    el('button', { class: principal ? 'pri' : null, onclick: () => { escolhe(G.daCampanha(d)); faz.abre(d); } }, 'Continuar'), el('button', { class: 'leve', 'aria-label': 'Abandonar esta partida', title: 'Abandonar', onclick: () => { if (confirm('Abandonar esta partida? Ela sai da lista e não conta nas estatísticas.' + (d.config.vantagens?.usa.length ? ' As vantagens usadas nela voltam para você.' : ''))) { O.salva({ ...d, estado: 'encerrada', ts: Date.now() }); pinta(); } } }, '✕'));
}
const terminada = (d, rotulo) => el('div', { class: 'partida' }, el('div', {}, el('b', {}, nomeCenario(d.cenario)), el('small', { class: d.fim?.venceu ? 'certa' : 'errada' }, `${d.fim?.venceu ? `Vitória, ${d.fim.renown} de renown` : 'Derrota'} na wave ${d.wave} · ${rotulo ? rotulo + ' · ' : ''}${quando(d.ts)} · ID ${d.id}`)), el('button', { onclick: () => faz.abre(d) }, 'Rever'));
function cartao(g, c, principal) {
  const { k } = c, J = comNumero(g, c.J), h = porNome(J.heroi?.nome || J.capa), i = porNome(J.heroi_ia?.nome || J.capa_ia), b = c.aberto && !c.venceu && bolsa(g, k), de = J.objetivos.length;
  return el('section', { class: 'cenario' + (c.aberto ? '' : ' fechado') }, el('div', { class: 'duelo' }, imagem(h.lados[0].img, 'm', { class: 'eu', alt: h.lados[0].nome }), el('div', {}, el('p', { class: 'olho' }, `Capítulo ${J.capitulo} · ${J.waves.length} waves`), el('h2', {}, J.nome), el('p', { class: 'peq' }, `${J.jogador} contra ${J.ia}`)), imagem(i.lados[0].img, 'm', { class: 'ia', alt: i.lados[0].nome })),
    el('p', {}, J.resumo), c.venceu ? el('p', { class: 'certa' }, `Vencido, com ${c.renown} de ${de} de renown.${c.renown < de ? ' Para tentar mais, comece outra campanha.' : ''}`) : c.derrotas > 0 && el('p', { class: 'peq' }, `Ainda sem vitória; ${c.derrotas === 1 ? 'uma tentativa' : c.derrotas + ' tentativas'}.`), c.aberto && !c.venceu && J.herda && el('p', { class: 'peq' }, heranca(g, J)), b && el('p', { class: 'peq renown' }, gastar(b)),
    c.venceu ? c.vitoria && el('button', { class: 'op', onclick: () => faz.abre(c.vitoria) }, 'Rever a vitória') : c.viva ? el('button', { class: 'op', onclick: () => faz.abre(c.viva) }, 'Continuar a partida') : c.aberto ? el('button', { class: principal ? 'pri op' : 'op', onclick: () => comeca(g, c) }, c.derrotas ? 'Tentar de novo' : 'Começar') : el('p', { class: 'peq' }, `Abre quando você vencer o capítulo ${J.capitulo - 1} nesta campanha.`), sobre(J));
}
function outras(g, l) {
  const linha = c => el('div', { class: 'camp' }, el('div', {}, el('b', {}, nomeDe(c)), el('small', {}, `${c.capitulos.filter(x => x.venceu).length} de ${CAPITULOS} capítulos vencidos · ${c.total} de renown${c.ts ? ' · ' + quando(c.ts) : ''}`)), el('button', { onclick: () => abreCampanha(c.id) }, 'Abrir')), resto = l.filter(c => c.id !== g.id).reverse();
  return el('section', { class: 'outras' }, el('h2', {}, resto.length ? 'Outras campanhas' : 'Outra campanha'), resto.map(linha), faccoes().filter(f => !g.vazia || f !== g.jogador).map(f => el('button', { class: 'op novaC', onclick: () => abreCampanha('nova:' + f) }, `Nova campanha ${deQuem(f)}`)), !g.vazia && el('p', { class: 'peq' }, 'Recomeça do capítulo 1 sem mexer nas que você já tem.'));
}
const SITUACAO = { conta: 'Guardadas na sua conta: dá para continuar em outro aparelho.', enviando: 'Enviando para a sua conta…', aparelho: 'Por enquanto, guardadas só neste aparelho. O envio para a conta é tentado de novo sozinho.' };
export const situacao = s => SITUACAO[s] || '';
export const visivel = () => !$('#vInicio').hidden;
let respostas = 0;
export function pinta() {
  if (!visivel()) return; const l = O.noAparelho().filter(d => C.jogo[d.cenario]), cs = todas(), g = aberta(cs), minha = d => G.daCampanha(d) === g.id, viva = l.filter(d => d.estado === 'jogando').sort((a, b) => minha(b) - minha(a)), fim = l.filter(d => d.estado === 'fim'), novo = localStorage.getItem(VISTA()) !== String(NOVIDADES[0].v), dobra = $('#vInicio .terminadas')?.open, na = O.naConta();
  const rotulo = d => { const c = cs.length > 1 && cs.find(c => c.id === G.daCampanha(d)); return c ? `Campanha ${c.n}` : ''; }, temMinha = viva.some(minha), ordem = c => c === g.proximo ? 0 : c.venceu ? 2 : 1;
  poe($('#vInicio'), el('p', {}, el('a', { href: '../' }, '← Catálogo')), el('h1', {}, 'Campanhas solo'), notaAtual && el('p', { class: 'aviso' }, notaAtual),
    el('div', { class: 'atalhos-i' }, na && el('button', { id: 'bEstat', onclick: () => estatisticas() }, 'Estatísticas'), na && el('button', { id: 'bRelata', onclick: () => { respostas = 0; Relato.janela(null, versao); pinta(); } }, 'Relatar ou sugerir', respostas > 0 && el('i', { class: 'bolha' }, String(respostas))), el('button', { id: 'bNovas', onclick: novidades }, 'Novidades', novo && el('i', { class: 'bolha' }, 'novo'))),
    quadro(g, cs), viva.length > 0 && el('section', {}, el('h2', {}, 'Em andamento'), viva.map((d, i) => andamento(d, !i && temMinha, rotulo(d)))), [...g.capitulos].sort((a, b) => ordem(a) - ordem(b)).map(c => cartao(g, c, !temMinha && c === g.proximo)), outras(g, cs),
    fim.length > 0 && el('details', { class: 'terminadas', open: dobra }, el('summary', {}, `Terminadas (${fim.length})`), fim.map(d => terminada(d, rotulo(d)))), el('p', { class: 'peq', id: 'situacao' }, situacao(na ? O.agora() : '') || 'A partida fica guardada neste computador.'), na && el('p', { class: 'peq', id: 'quem' }, 'Você entrou como ', el('b', {}, S.login), '. Campanhas e partidas são desta conta.'));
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
