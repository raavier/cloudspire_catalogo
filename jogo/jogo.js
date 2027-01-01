// Tela da partida. As regras estão em motor/ e o desenho em tela/; aqui se junta tudo e se devolve a escolha ao motor.
/* global Conta, S, lerCatalogo, imagem */
import { nomeHex } from './motor/mapa.js';
import { REVISAO } from './motor/partida.js';
import { $, el, poe, icone, rosto, rico } from './tela/util.js';
import { FASES, ajudaDa, PORQUE, BUILDS } from './tela/ajuda.js';
import { PartidaFilmada, retrato, filma, cenas, acha, doNovo } from './tela/cenas.js';
import * as M from './tela/mapa.js';
import * as K from './tela/cartao.js';
import * as T from './tela/tabuleiro.js';
import * as U from './tela/unidades.js';
import * as I from './tela/inicio.js';
import * as L from './tela/livro.js';
import { daCarta, doEquipamento, selo, faixa } from './tela/efeitos.js';
import { dedo as comDedo, prepara as preparaDedo } from './tela/dedo.js';
import * as O from './online.js';
import * as Relato from './relato.js';

const RITMO = 'cs_ritmo', AVISO = 'cs_aviso', DICA = 'cs_dica_dedo', VERSAO = new URL(import.meta.url).searchParams.get('v') || '';
let C, P, E, D = null, revendo = false, tecla = null, foco = null, filme = null, ultimo = null, pendente = null, abertas = new Set(localStorage.getItem('cs_ritmo') === 'direto' ? ['novas', 'obj'] : ['obj']);

// ---- guardar: D é o documento da partida aberta (ver online.js)
function guarda() { if (revendo) return; D = { ...D, config: P.config, respostas: [...P.respostas], wave: P.wave, ts: Date.now(), estado: P.fim ? 'fim' : 'jogando', fim: P.fim && { venceu: P.fim.venceu, renown: P.fim.renown, texto: P.fim.texto, ...(P.fim.leva ? { leva: P.fim.leva } : {}) } }; O.salva(D); }

// ---- começo
const cenario = () => P.cen;
function inicio(nota) { para(); P = null; D = null; if (location.hash) history.replaceState(null, '', location.pathname); I.mostra(nota); }
// O endereço #p/<id> abre direto naquela partida. Lê a conta antes, para não abrir uma cópia velha deste aparelho.
const doEndereco = () => /^#p\/([a-z0-9]{4,20})$/.exec(location.hash)?.[1];
async function vai(id) {
  const l = await O.lista().catch(() => O.noAparelho()); if (doEndereco() !== id) return; const d = l.find(x => x.id === id); if (d && C.jogo[d.cenario]) return continua(d);
  inicio(); dialogo(el('h2', {}, 'Não consegui abrir esta partida'), el('p', {}, 'Nenhuma partida sua tem o ID ', el('b', {}, id), '. Ela pode ser de outra conta ou ainda estar só no aparelho em que foi jogada.'));
}
addEventListener('hashchange', () => { const id = doEndereco(); if (C && id && id !== D?.id) vai(id); });
/** Copia o endereço da partida, que traz o ID. */
async function copiaEndereco(b) { O.envia(); const t = `${location.origin}${location.pathname}#p/${D.id}`; try { await navigator.clipboard.writeText(t); poe(b, 'Endereço copiado'); } catch { dialogo(el('h2', {}, 'Copie este endereço'), el('textarea', { rows: 3, readonly: true }, t)); } }
function nova(k, { campanha, renown, vantagens, leva }) {
  const J = C.jogo[k], config = { cenario: k, semente: crypto.getRandomValues(new Uint32Array(1))[0], revisao: REVISAO, ...(J.herda ? { renown } : {}), ...(vantagens ? { vantagens } : {}), ...(leva ? { leva } : {}) };
  const [p, linhas] = filma(() => new PartidaFilmada(C, config)); P = p; revendo = false; D = { v: 1, id: O.novoId(), cenario: k, campanha: campanha || O.novoId(), criada: Date.now() }; I.escolhe(D.campanha); guarda(); abre(); if (linhas.length) toca(cenas(linhas, linhas[0].E));
}
function continua(d) {
  try { P = new PartidaFilmada(C, d.config, d.respostas); }
  catch (e) { console.error(e); Relato.anotaErro(e); P = null; const r = Relato.retrato(d, null, Relato.aparelho()); dialogo(el('h2', {}, 'Não consegui abrir esta partida'), el('p', {}, 'O jogo mudou desde a última jogada dela. Ela continua guardada.'), O.naConta() && el('button', { class: 'op', onclick: () => Relato.janela(r, VERSAO) }, 'Relatar este problema')); return inicio(); }
  D = d; revendo = d.estado !== 'jogando'; abre();
}
/** Uma partida guardada pelos apps até a versão 10 vira um documento como os outros. */
function daAntiga(g) { const p = new PartidaFilmada(C, g.config, g.respostas); return { v: 1, id: g.id || O.novoId(), cenario: g.config.cenario, config: g.config, respostas: g.respostas, wave: p.wave, criada: g.quando || Date.now(), ts: g.quando || Date.now(), estado: p.fim ? 'fim' : 'jogando', fim: p.fim && { venceu: p.fim.venceu, renown: p.fim.renown, texto: p.fim.texto } }; }
O.ouve(s => { if (I.visivel()) return I.pinta(); const e = $('#nuvem'); if (e) { e.className = s; e.title = I.situacao(s); } }, d => {
  if (!P || D?.id !== d.id) return I.pinta(); continua(d); dialogo(el('h2', {}, 'Esta partida avançou em outro aparelho'), el('p', {}, 'Ela foi atualizada para o ponto mais recente. A última escolha feita aqui não valeu.'));
});
function abre() { history.replaceState(null, '', `#p/${D.id}`); $('#vInicio').hidden = true; $('#vJogo').hidden = false; ultimo = null; foco = null; pendente = null; K.usa(P, C); T.usa(P, C, mostraCorpo); U.usa(P, C, mostraCorpo); M.prepara(P, C, { toca: tocaHex, sobre: sobreHex, ficha: fichaDoHex }); E = retrato(P); M.mostra(E); M.enquadra(); desenha(); M.foca(alvosDoPedido().length ? alvosDoPedido() : [heroiEm()], true); }
const heroiEm = () => P.unidades.find(u => u.dono === 'eu' && P.heroi(u))?.h || P.gate('eu'), alvosDoPedido = () => [...new Set(P.pedido?.opcoes.flatMap(o => [o.hex, o.de]).filter(Boolean) || [])];

// ---- cenas: o que aconteceu, um passo de cada vez
const ritmo = () => localStorage.getItem(RITMO) || 'passo', calmo = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const DURA = { anda: 480, ataca: 520, tiro: 560, revida: 520, dano: 620, morre: 520, tira: 520, evento: 300, bomba: 600, revela: 500 };
function para() { clearTimeout(filme?.relogio); filme = null; }
function toca(l, revendo) { if (!l.length || (ritmo() === 'direto' && !revendo)) return acabou(); para(); K.some(); fechaFolha(); M.opcoes([]); M.acende([]); M.raio(null); filme = { l, i: -1, revendo }; proxima(); }
function acabou() { para(); M.limpaFx(); E = retrato(P); M.mostra(E); desenha(); M.foca(alvosDoPedido()); }
function proxima() { clearTimeout(filme.relogio); if (!$('#folha').hidden) fechaFolha(); if (++filme.i >= filme.l.length) return acabou(); filme.b = 0; M.limpaFx(); E = filme.l[filme.i].antes; M.mostra(E); painelCena(); passo(); }
/** Mostra a próxima linha da cena; no fim dela, espera quem joga ou segue sozinho. */
function passo(rapido) {
  const c = filme.l[filme.i], e = c.passos[filme.b];
  if (e) { filme.b++; if (e.k === 'anda' || e.k === 'ataca' || e.k === 'tiro') M.foca(e.k === 'anda' ? [e.de, e.h] : [e.de, e.h].filter(Boolean)); E = e.E; M.mostra(E); M.efeito(e); $(`#cena [data-i="${filme.b - 1}"]`)?.classList.remove('vem'); topo(); forcas(); $('#cena .rola')?.scrollTo(0, 1e6); if (rapido) return passo(true); filme.relogio = setTimeout(passo, calmo() ? 60 : DURA[e.k] || 260); return; }
  filme.pronta = true; $('#cena')?.classList.add('pronta');
  if (ritmo() !== 'passo' && !filme.revendo) filme.relogio = setTimeout(proxima, c.pausa ? 1500 + 250 * c.passos.length : 350); else if (!c.pausa && !filme.revendo) filme.relogio = setTimeout(proxima, 350);
}
/** Um toque completa a cena que ainda está se mexendo; o seguinte vai para a próxima. */
function adiante() { if (!filme) return; if (filme.b < filme.l[filme.i].passos.length) { clearTimeout(filme.relogio); passo(true); } else proxima(); }
const TITULO = { mov: { ia: 'avançam', eu: 'avança' }, tiros: 'Tiros das torres', luta: 'Combate', bomba: 'Explosão!', evento: 'Dado de evento', revela: 'Landmark revelado', geral: 'Aconteceu' };
function tituloDa(c) {
  const p = c.passos[0]; if (c.tipo === 'wave') return p.t; if (c.tipo === 'fimwave') return p.t.replace('.', ''); if (c.tipo === 'mov') return c.dono === 'ia' ? `${P.os('ia')} avançam` : 'Você se move';
  if (c.tipo === 'tiros') return c.dono === 'ia' ? 'As torres inimigas atiram' : 'Suas torres atiram'; if (c.tipo === 'luta' && p.k === 'ataca') return `${nomeId(c, p.q)} ataca ${nomeId(c, p.a)}`; return TITULO[c.tipo];
}
const gateDe = id => typeof id === 'string' && id.startsWith('gate:') ? id.slice(5) : null, nomeId = (c, id) => gateDe(id) ? (gateDe(id) === 'eu' ? 'o seu gate' : 'o gate inimigo') : P.nome(fichaDa(c, id));
const fichaDa = (c, id) => { for (const s of [c.antes, ...c.passos.map(e => e.E)]) { const x = acha(s, id); if (x) return x; } return P.casas[0]; };
const caraDe = (c, id) => { const g = gateDe(id); if (g) return el('span', { class: 'rosto brasao ' + g }, icone('gate')); const x = fichaDa(c, id); return x ? rosto(P.face(x).img, { classe: x.dono, d: { 'data-f': x.id } }) : null; };
const dado = n => el('span', { class: 'dadinho d' + n, title: `O dado deu ${n}` }, String(n));
const SINAIS = { dano: 'vida', morre: 'vida', tira: 'ataque', nada: 'fortificação', revida: 'ataque', nivel: 'estrela', objetivo: 'estrela', troca: 'estrela', provoca: 'olho', ganho: 'source', cura: 'vida', evento: 'dado', dado: 'dado', obra: 'gate' };
function linhaCena(c, e, i) {
  const a = { class: 'lc vem ' + (e.k || ''), 'data-i': i };
  if (e.k === 'anda') return el('li', a, caraDe(c, e.q), el('span', {}, el('b', {}, P.nome(fichaDa(c, e.q))), el('small', {}, `${nomeHex(e.de)} → ${nomeHex(e.h)}`)));
  if (e.k === 'sai') return el('li', { ...a, class: a.class + ' some' });
  if (e.k === 'tiro') return el('li', a, caraDe(c, e.q), el('span', { class: 'dados' }, e.dados.map(dado)), icone('segue'), caraDe(c, e.a), el('span', { class: 'res' }, e.n ? `−${e.n}` : 'não fere', e.dados.reduce((x, y) => x + y, 0) > e.n && el('small', {}, 'armadura')));
  if (e.k === 'ataca' && i === 0) return el('li', { ...a, class: a.class + ' versus' }, caraDe(c, e.q), icone('ataque'), caraDe(c, e.a));
  return el('li', { ...a, class: a.class + ' texto' }, SINAIS[e.k] && icone(SINAIS[e.k]), el('span', {}, e.t));
}
/** A wave acabou com forsaken no mapa e nenhum outro minion de facção. */
const soForsaken = E => { const l = E.unidades.filter(u => u.dono !== 'neutro' && !P.heroi(u) && !P.tem(u, 'Precious')); return l.length > 0 && l.every(u => P.tem(u, 'Neglected')) && E.wave < P.cen.waves.length; };
function painelCena() {
  const c = filme.l[filme.i], quem = c.vez ? `Turno ${P.de(c.vez)}` : `Wave ${Math.max(1, c.passos[0].E.wave)}`, n = filme.l.length, semRevide = c.tipo === 'luta' && (gateDe(c.passos[0].a) || fichaDa(c, c.passos[0].a)?.spire), pq = semRevide ? (gateDe(c.passos[0].a) ? null : 'Torre não revida. Cada golpe tira a melhoria de baixo; sem nenhuma, ela cai.') : (c.tipo === 'fimwave' && soForsaken(c.passos[0].E) ? { [c.dono]: PORQUE.neglected } : c.tipo === 'mov' && c.passos[0].E.marca[c.dono] ? PORQUE.posto : PORQUE[c.tipo])?.[c.dono] || (c.tipo === 'wave' && cenario().waves[c.passos[0].E.wave - 1] ? 'Wave ' + I.textoWave(P.cen, c.passos[0].E.wave - 1) : null); filme.pronta = false;
  const darb = c.tipo === 'mov' && c.dono === 'ia' && c.passos.some(e => e.k === 'anda' && P.chefe(fichaDa(c, e.q)));
  const cena = el('div', { id: 'cena', class: `${c.vez || ''} t-${c.tipo}` }, el('p', { class: 'olho' }, quem, el('span', {}, `${filme.i + 1} de ${n}`)), el('h2', { 'aria-live': 'polite' }, tituloDa(c)), el('ol', { class: 'rola' }, c.passos.map((e, i) => linhaCena(c, e, i))), pq && el('p', { class: 'porque' }, pq, darb && ` ${P.cen.heroi_ia.nome} vai atrás ${P.cen.heroi ? 'do seu herói' : 'da sua unidade mais próxima'}.`),
    el('div', { class: 'cont' }, el('button', { class: 'pri', id: 'segue', onclick: adiante }, 'Continuar', el('kbd', {}, 'espaço')), n - filme.i > 1 && el('button', { onclick: acabou }, 'Pular tudo'), !filme.revendo && P.podeDesfazer && botaoVolta()), seletor());
  $('#painel').classList.add('em-cena'); poe($('#quadro'), cena); $('#painel').scrollTop = 0; topo(); forcas(); poe($('#faixa'), el('b', {}, tituloDa(c)), el('span', {}, comDedo() ? 'toque no mapa para continuar' : 'clique no mapa para continuar')); $('#faixa').hidden = false; $('#faixa').className = c.dono;
}
function seletor() { const r = ritmo(); return el('div', { class: 'ritmo', role: 'group', 'aria-label': 'Ritmo do jogo' }, [['passo', 'Passo a passo'], ['auto', 'Automático'], ['direto', 'Sem cenas']].map(([v, t]) => el('button', { 'aria-pressed': String(r === v), onclick() { localStorage.setItem(RITMO, v); if (v === 'direto') abertas.add('novas'); if (!filme) return desenha(); if (v === 'direto') return acabou(); $('.ritmo').replaceWith(seletor()); if (filme.b >= filme.l[filme.i].passos.length) { clearTimeout(filme.relogio); if (v === 'auto') filme.relogio = setTimeout(proxima, 900); } } }, t))); }

// ---- fichas: com o mouse, flutuam; no toque, abrem embaixo do mapa
function sobreHex(h, e, t) {
  if (t && $('#folha').hidden) { M.raio(null); K.flutua(T.daMarca(t), e.clientX, e.clientY); return; }
  if (!h || !$('#folha').hidden) { K.some(); M.raio(null); return; }
  M.raio(K.principal(E, h)); K.flutua(K.doHex(E, h), e.clientX, e.clientY);
}
function dialogo(...f) { const d = $('#dlg'); K.some(); poe(d, f, el('button', { class: 'pri op', onclick: () => d.close() }, 'Fechar')); if (!d.open) d.showModal(); d.scrollTop = 0; }
const fichaDoHex = h => dialogo(K.doHex(E, h, true));
function fechaFolha() { $('#folha').hidden = true; if (E) { M.raio(null); M.acende([]); } }
function folha(corpo, botoes, hs = [], x) { K.some(); const f = $('#folha'); poe(f, el('button', { class: 'fecha', 'aria-label': 'Fechar', onclick: fechaFolha }, '✕'), el('div', { class: 'rola' }, corpo), botoes?.length ? el('div', { class: 'cont' }, botoes) : null); f.hidden = false; M.acende(hs); M.raio(x); }
const mostraCorpo = x => { if (innerWidth < 860) folha(x); else dialogo(x); };
function tocaHex(h, dedo, t) {
  if (filme) return adiante(); if (t) return mostraCorpo(T.doTabuleiro(t.split(':')[0])); if (!h) return fechaFolha();
  const is = pendente ? [] : P.pedido?.opcoes.flatMap((o, i) => o.hex === h ? [i] : []) || [];
  if (dedo) return folha(K.doHex(E, h), is.map((i, k) => el('button', { class: k ? '' : 'pri', onclick: () => responde(i) }, verbo(P.pedido.opcoes[i]))), [h], K.principal(E, h));
  if (is.length === 1) responde(is[0]); else if (is.length) { foco = h; desenha(); } else fichaDoHex(h);
}
/** O que há para ver numa opção antes de escolher: as peças dela, ou o hex. */
function corpoDa(o) {
  const l = [], t = o.terra && P.terra(o.terra), alvo = o.t && o.t.tipo !== 'gate' ? o.t.x : o.s || o.m && (o.m.visto || o.m.aberto) && o.m, h = o.hex || o.m?.h;
  if (o.peca) l.push(K.daPeca(o.peca, o.lado || 0, true)); if (t) l.push(el('div', { class: 'cf' }, imagem(t.img, 'm', { alt: '', class: 'grande' }), el('h3', {}, `Earthscape ${t.numero}`), el('p', {}, t.hexes.map(h => h.terreno + (h.well ? ' com Source well' : '')).join(', '))));
  if (o.u) l.push(K.daFicha(o.u)); if (alvo) l.push(K.daFicha(alvo)); if (o.t?.tipo === 'gate') l.push(K.doHex(E, P.gate(o.u?.dono === 'ia' ? 'eu' : 'ia'))); if (!l.length && h) l.push(K.doHex(E, h)); return l;
}
/** A folha de uma opção, com o botão de escolher. */
function veOpcao(i) { const o = P.pedido?.opcoes[i], l = o && corpoDa(o); if (!l?.length) return false; folha(el('div', {}, l, o.aviso && el('p', { class: 'peq errada' }, o.aviso)), [el('button', { class: 'pri', onclick: () => responde(i) }, o.hex ? verbo(o) : 'Escolher: ' + o.texto)], o.hexes || [o.de, o.hex].filter(Boolean), o.u); return true; }
/** O que o dedo mostra ao segurar. Dentro de um quadro aberto, num balão; fora, na folha, sem cobrir o mapa. */
function sobDedo(t, x, y) {
  if (!P || !t.closest || $('#vJogo').hidden) return false; const op = t.closest('#ops [data-i]'); if (op && !pendente && veOpcao(+op.dataset.i)) return true;
  if (t.closest('#mapa')) { const h = M.hexDe({ clientX: x, clientY: y }); if (h) folha(K.doHex(E, h), null, [h], K.principal(E, h)); return !!h; }
  const a = t.closest('[data-f],[data-p]'), d = a && K.doElemento(E, a.dataset); if (!d) return false;
  if ($('#dlg').open) K.flutua(d.corpo, x, y, true); else folha(d.corpo, null, [d.x?.h].filter(Boolean), d.x); return true;
}
preparaDedo(sobDedo);
const verbo = o => o.hex && o.texto === nomeHex(o.hex) ? (/Para onde vai|está sem avanço/.test(P.pedido.texto) ? 'Ir para ' : 'Escolher ') + o.texto : o.texto;
{ // qualquer elemento do painel com data-f (ficha em jogo) ou data-p (peça) mostra a ficha dela
  const acha1 = e => e.target.closest?.('[data-f],[data-p]');
  document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || comDedo() || !P) return; const a = acha1(e); if (!a) { if (!e.target.closest?.('#mapa')) K.some(); return; } const d = K.doElemento(E, a.dataset); if (!d) return; M.raio(d.x); if (d.x?.h) M.acende([d.x.h]); K.flutua(d.corpo, e.clientX, e.clientY); });
  document.addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && !comDedo() && P && E && acha1(e)) { K.some(); M.raio(null); M.acende([]); } });
  document.addEventListener('keyup', e => { if (e.key === tecla) e.preventDefault(); tecla = null; }); // sem isto, soltar o espaço apertaria também o botão com foco
  document.addEventListener('keydown', e => {
    if (P && !$('#dlg').open && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (!e.repeat) volta(); return; }
    if (!P || $('#dlg').open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (filme) { if ([' ', 'Enter', 'ArrowRight'].includes(e.key)) { e.preventDefault(); tecla = e.key; if (!e.repeat) adiante(); } else if (e.key === 'Escape') acabou(); return; }
    if (e.key === 'Escape') { fechaFolha(); if (pendente) cancela(); else if (foco) { foco = null; desenha(); } } else if (/^[1-9]$/.test(e.key)) $(`#ops [data-n="${e.key}"]`)?.click();
  });
}

// ---- painel
/** Linha do diário; a que fala de um hex o acende no mapa ao passar o mouse ou tocar. */
const linha = n => { const hs = [n.de, n.h].filter(Boolean), on = () => M.acende(hs), off = () => M.acende([]); return el('li', { class: [n.titulo && 'titulo', n.turno && 'turno ' + n.turno, n.forte && 'forte', n.h && 'temhex'].filter(Boolean).join(' ') || null, ...(n.h ? { onclick: on, onpointerenter: on, onpointerleave: e => { if (e.pointerType === 'mouse') off(); } } : {}) }, n.t); };
const cartaPt = id => { const c = P.carta(id); return (c.pt || c.texto).map(rico).join(' '); };
const resumo = f => [[f.vida != null && `vida ${f.vida}`, f.ataque != null && `ataque ${f.ataque}`, f.movimento != null && `${f.movimento} passos`, ...Object.entries(f.melhorias || {}).filter(x => x[1]).map(([k, n]) => `${n} ${k}`)].filter(Boolean).join(' · '), (f.talentos || []).map(K.nomeTal).join(', ')].filter(Boolean).join(' · ');
/** Na hora de construir ou de montar a pilha: quantas fichas daquele tipo ainda há. */
const restam = id => { const p = P.peca(id); if (!/^(Construir qual|Fase Prep|Embaixo)/.test(P.pedido.texto) || p.conjunto !== P.cen.jogador || p.tipo === 'hero') return null; const { livres, total } = U.conta(p); return el('small', { class: 'restam' }, livres > 1 ? `${livres} de ${total} no barracks` : `última das ${total} no barracks`.replace('última das 1', 'a única')); };
/** No toque, `pointerenter` vem junto com o próprio toque: não serve para mostrar nada antes. */
const soMouse = e => !e.pointerType || e.pointerType === 'mouse';
function botao(o, i, n) {
  const f = o.peca ? P.peca(o.peca).lados[o.lado || 0] : null, t = o.terra && P.terra(o.terra), alvo = o.t && o.t.tipo !== 'gate' ? o.t.x : o.s || o.m && (o.m.visto || o.m.aberto) && o.m || null, x = !f && (o.u || alvo), marca = v => e => soMouse(e) && M.acende(v ? o.hexes || [o.de, o.hex].filter(Boolean) : []);
  const b = el('button', { class: 'opc' + (o.passa ? ' passa' : ''), 'data-n': n, 'data-i': i, onclick: () => responde(i) }, el('span', { class: 'n' }, String(n)), f && rosto(f.img, { d: { 'data-p': `${o.peca}:${o.lado || 0}` } }), t && rosto(t.img, { classe: 'terra' }), x && rosto(P.face(x).img, { classe: x.dono, d: { 'data-f': x.id } }), o.u && o.t && [icone('segue'), alvo ? rosto(P.face(alvo).img, { classe: alvo.dono, d: { 'data-f': alvo.id } }) : el('span', { class: 'rosto brasao ia' }, icone('gate'))], !f && !x && !t && o.melhoria && el('span', { class: 'mel-h ' + o.melhoria }, icone(o.melhoria)),
    el('span', { class: 'tx' }, o.texto, f && el('small', {}, resumo(f)), f && restam(o.peca), o.carta && el('small', {}, selo(daCarta(P.carta(o.carta))), ' ', cartaPt(o.carta)), f && P.peca(o.peca).tipo === 'equipment' && el('small', {}, selo(doEquipamento(f, C.talentos))), o.aviso && el('small', { class: 'alerta' }, o.aviso), o.avanco && el('small', {}, rico(o.avanco.pt || o.avanco.texto)), t && !o.hexes && el('small', {}, t.hexes.map(h => h.terreno + (h.well ? ' com well' : '')).join(', '))));
  if (o.hexes || o.hex) { b.onpointerenter = b.onfocus = marca(true); b.onpointerleave = b.onblur = marca(false); }
  return f || t || x || o.u ? el('div', { class: 'op-i' }, b, el('button', { class: 'info', 'aria-label': `Ver ${o.texto}`, onclick: () => veOpcao(i) }, 'i')) : b;
}
function chip(o, i, n) { const k = /Para onde vai|sem avanço/.test(P.pedido.texto) ? M.torresEm(o.hex).length : 0, b = el('button', { class: 'chip', 'data-n': n, 'data-i': i, onclick: () => responde(i) }, o.texto, k > 0 && el('i', { title: `${k} torre${k > 1 ? 's' : ''} inimiga${k > 1 ? 's' : ''} alcança${k > 1 ? 'm' : ''}` }, String(k))); b.onpointerenter = b.onfocus = e => soMouse(e) && M.acende([o.hex]); b.onpointerleave = b.onblur = e => soMouse(e) && M.acende([]); return b; }
function painel() {
  const q = P.pedido, novas = P.log.slice(P.marcaLog || 0), pergunta = el('h2', { id: 'pergunta', 'aria-live': 'polite' }), extra = el('div', { id: 'extra' }), ops = el('div', { id: 'ops' }), pe = el('div', { id: 'pe' }); $('#painel').classList.remove('em-cena'); $('#faixa').hidden = true;
  const vezDe = P.fim ? 'Fim da partida' : P.vez === 'ia' ? `Turno ${P.de('ia')}: você decide` : P.vez ? 'Sua vez' : FASES.find(f => f[0] === P.fase)?.[1] || P.fase;
  if (P.fim) { pergunta.textContent = P.fim.texto; extra.append(el('div', {}, P.fim.objetivos.map(o => el('p', { class: 'certa' }, '✓ ' + o)), el('p', {}, `Renown ganho: ${P.fim.renown} de ${P.cen.objetivos.length}.`), el('p', { class: 'peq' }, 'O quadro Objetivos, abaixo, diz o que faltou. A partida fica em Terminadas, na tela inicial, com o diário inteiro.')), el('button', { class: 'pri op', onclick: () => inicio() }, 'Voltar ao começo')); }
  else {
    pergunta.textContent = q.texto; const aj = ajudaDa(q.texto); if (aj) extra.append(el('p', { class: 'porque' }, aj)); if (q.carta) extra.append(el('p', {}, selo(daCarta(P.carta(q.carta))), ' ', cartaPt(q.carta)), el('p', { class: 'peq' }, daCarta(P.carta(q.carta))?.texto)); if (q.peca) extra.append(K.daPeca(q.peca, 0, true)); if (q.avisos?.length) extra.append(el('ul', { class: 'avisos' }, q.avisos.map(a => el('li', { class: a.tom }, a.t))));
    const l = q.opcoes.map((o, i) => [o, i]).filter(([o]) => !foco || o.hex === foco || o.passa), curtas = l.filter(([o]) => o.hex && !o.t && !o.s && !o.u && !o.m), resto = l.filter(x => !curtas.includes(x)); let n = 0;
    if (curtas.length) ops.append(el('p', { class: 'peq' }, comDedo() ? 'Toque num hex aceso do mapa para ver antes de escolher, ou escolha aqui:' : 'Escolha um hex aceso no mapa ou aqui:'), el('div', { class: 'curtas' }, curtas.map(([o, i]) => chip(o, i, ++n))));
    ops.append(...resto.map(([o, i]) => botao(o, i, ++n))); if (foco) ops.append(el('button', { class: 'opc passa', onclick() { foco = null; desenha(); } }, 'Ver todas as opções')); M.opcoes(q.opcoes);
  }
  if (P.fim) M.opcoes([]);
  if (pendente) {
    const o = q.opcoes[pendente.i]; pergunta.textContent = 'Confirma esta escolha?'; M.opcoes([]); M.acende([o.de, o.hex].filter(Boolean)); poe(extra, el('p', {}, q.texto, ' ', el('b', {}, o.texto)), o.aviso && el('ul', { class: 'avisos' }, el('li', {}, o.aviso)), el('p', { class: 'novidade' }, icone('estrela'), el('span', {}, 'Algo novo vai aparecer: ', el('b', {}, pendente.oque), '. Depois disso não dá mais para voltar.')));
    poe(ops, el('button', { class: 'opc confirma', 'data-n': 1, onclick: () => responde(pendente.i, true) }, el('span', { class: 'n' }, '1'), el('span', { class: 'tx' }, 'Confirmar')), el('button', { class: 'opc passa', 'data-n': 2, onclick: cancela }, el('span', { class: 'n' }, '2'), el('span', { class: 'tx' }, 'Cancelar e escolher de novo')), caixaAviso());
    poe($('#faixa'), el('b', {}, 'Confirme no painel')); $('#faixa').hidden = false; $('#faixa').className = '';
  }
  if (!pendente && !P.podeDesfazer && P.respostas.length && P.novidade) pe.append(el('p', { class: 'peq' }, `Daqui não dá para voltar, porque já apareceu: ${P.novidade}.`)); if (ultimo?.length && !pendente) pe.append(el('button', { onclick: () => toca(ultimo, true) }, '↺ Rever as cenas'));
  const dica = comDedo() && !localStorage.getItem(DICA) && !P.fim && el('div', { class: 'novidade', id: 'dica' }, icone('olho'), el('span', {}, 'Segure o dedo em qualquer peça, opção ou símbolo para ver o que é. O botão ', el('b', {}, 'i'), ' faz o mesmo nas opções.'), el('button', { onclick: () => { localStorage.setItem(DICA, '1'); $('#dica').remove(); } }, 'Entendi'));
  poe($('#quadro'), dica, el('div', { class: 'caixa' + (P.vez === 'ia' ? ' ia' : '') }, el('div', { class: 'cab' }, el('p', { class: 'olho' }, vezDe), !pendente && !revendo && P.respostas.length > 0 && botaoVolta()), pergunta, extra, ops, pe), el('details', { id: 'novas', open: abertas.has('novas'), ontoggle: lembra('novas') }, el('summary', {}, 'O que acabou de acontecer'), novas.length ? el('ol', {}, doNovo(novas).map(linha)) : el('p', { class: 'peq' }, 'Nada ainda.')));
}
const lembra = k => function () { if (this.open) abertas.add(k); else abertas.delete(k); };
/** Quem está em jogo e quem ainda vem, dos dois lados. */
function forcas() {
  const barra = (n, d) => el('div', { class: 'barra ' + d, role: 'img', 'aria-label': `${n} de ${P.cen.gates[d].vida || 10}` }, Array.from({ length: P.cen.gates[d].vida || 10 }, (_, i) => el('i', { class: i < n ? 'cheio' : null }))), peao = (u, c) => el('span', { class: 'peao ' + (c || ''), 'data-f': u.id, tabindex: 0, role: 'button', 'aria-label': P.nome(u), onclick: () => abreFicha(u.id) }, rosto(P.face(u).img, { classe: u.dono }), u.vida != null && el('b', {}, String(P.resistencia(u))), u.grupo?.length > 0 && el('i', {}, '+' + u.grupo.length));
  const l = d => { const u = E.unidades.filter(u => u.dono === d), f = E.fila[d]; return el('div', { class: 'forca ' + d }, el('header', {}, el('b', {}, d === 'eu' ? P.cen.jogador : P.cen.ia), icone('gate', d), barra(E.gates[d].vida, d), el('span', { class: 'n' }, String(E.gates[d].vida))), el('div', { class: 'peoes' }, d === 'eu' && E.casas.map(x => peao(x, 'casa')), u.map(x => peao(x)), f.length > 0 && el('small', {}, 'no gate:'), f.map(x => peao(x, 'espera')), !u.length && !f.length && !(d === 'eu' && E.casas.length) && el('small', {}, 'ninguém em jogo')), U.tira(d, E), el('div', { class: 'atalhos' }, T.resumo(d), U.botao(d))); };
  poe($('#forcas'), l('ia'), l('eu')); poe($('#efeitos'), faixa(E.efeitos, e => dialogo(el('h2', {}, e.t), el('p', {}, rico(e.x)), el('p', { class: 'peq' }, e.ate)))); $('#efeitos').hidden = !E.efeitos.length;
}
function abreFicha(id) { const x = acha(E, id); if (!x) return; if (innerWidth < 860) { folha(K.daFicha(x), null, [x.h], x); M.foca([x.h]); } else dialogo(K.daFicha(x, true)); }
function mesa() {
  const f = x => el('button', { class: 'ficha ' + x.dono, 'data-f': x.id, onclick: () => abreFicha(x.id) }, rosto(P.face(x).img, { classe: x.dono }), el('span', {}, x.h ? P.onde(x) : P.nome(x), el('small', {}, x.spire ? x.melhorias.join(', ') : x.vida != null ? `vida ${P.resistencia(x)}, ataque ${P.ataque(x)}` : '')));
  const p = id => { const l = P.peca(id).lados[0]; return el('button', { class: 'ficha', 'data-p': id + ':0', onclick: () => dialogo(K.daPeca(id, 0, true)) }, rosto(l.img), el('span', {}, l.nome, l.custo?.source != null ? el('small', {}, `${l.custo.source} Source`) : '')); };
  const dobra = (k, t, ...f) => el('details', { open: abertas.has(k), ontoggle: lembra(k) }, el('summary', {}, t), f), av = P.faccao.estruturas.flatMap(e => e.avancos.filter(a => P.avancou(e.nome, a.nivel)).map(a => [e, a]));
  poe($('#mesa'),
    dobra('obj', 'Objetivos', L.objetivos(P)),
    dobra('waves', 'Waves do cenário: quem vem', U.waves()),
    dobra('jogo', 'Torres e landmarks', el('div', { class: 'fichas' }, [...P.spires, ...P.marcos.filter(m => m.aberto)].map(f))),
    dobra('meu', 'O que é seu', (P.config.vantagens?.usa || []).map(id => P.cen.vantagens.find(v => v.id === id)).map(v => el('div', { class: 'tal' }, el('b', {}, `Vantagem: ${v.nome}`), el('p', {}, v.texto, ['reprioritize', 'inside'].includes(v.id) && el('b', {}, P.vantagens.has(v.id) ? ' Ainda não usada.' : ' Já usada.'), v.id === 'hired' && P.protegida && el('b', {}, ` Protegido: ${P.protegida}.`)))), el('div', { class: 'fichas' }, P.casas.map(f), P.meus.map(p)), P.terras.map(t => el('p', {}, `Earthscape ${P.terra(t).numero} por colocar.`)), [...P.ativasReliquias.map(id => [id, 'Ligada agora: vale até o fim da wave.']), ...P.minhasReliquias.map(id => [id, P.carta(id).duracao === 'Ongoing' ? 'Já está valendo.' : P.carta(id).duracao === 'Entire Wave' ? 'Guardada, ainda não usada: ligue no começo do seu turno, na Batalha.' : 'Guardada: ainda não usada.'])].map(([id, diz]) => el('div', { class: 'tal' }, el('b', {}, `Relíquia: ${P.carta(id).nome}`), ' ', selo(daCarta(P.carta(id))), el('p', {}, cartaPt(id), ' ', el('b', {}, diz)))), av.map(([e, a]) => el('div', { class: 'tal' }, el('b', {}, `${e.nome}: ${a.nome}`), el('p', {}, rico(a.pt || a.texto)))), !P.casas.length && !P.meus.length && !P.terras.length && !P.minhasReliquias.length && !P.ativasReliquias.length && !av.length && el('p', { class: 'peq' }, 'Nada guardado ainda.')),
    dobra('loja', 'Market', el('div', { class: 'fichas' }, P.oferta.map(p)), P.baralhoTerras.length ? el('p', { class: 'peq' }, `Earthscape à venda: ${P.terra(P.baralhoTerras.at(-1)).numero}, por 2 Source.`) : null),
    Object.assign(I.sobre(P.cen), { open: abertas.has('cen'), ontoggle: lembra('cen') }), dobra('log', 'Diário completo', el('ol', { class: 'diario' }, doNovo(P.log).map(linha))), dobra('ritmo', 'Ritmo do jogo', seletor(), caixaAviso()), el('div', { class: 'qual' }, el('p', {}, 'ID desta partida: ', el('b', { class: 'id' }, D.id)), el('p', { class: 'peq' }, 'Com ele, quem ajuda você lê tudo o que aconteceu e como ela está agora.'), el('button', { id: 'bCopiaId', onclick: e => copiaEndereco(e.currentTarget) }, 'Copiar o endereço')), O.naConta() && el('button', { class: 'op', id: 'bRelataJ', onclick: relata }, 'Relatar, sugerir ou elogiar'));
}
function topo() {
  const w = Math.max(1, E.wave), i = FASES.findIndex(f => f[0] === E.fase), m = (c, t, v) => el('span', { class: 'medida ' + c, title: t }, icone(c), el('b', {}, String(v)), el('small', {}, t));
  poe($('#topo'), el('a', { href: '#', onclick(e) { e.preventDefault(); inicio(); }, 'aria-label': 'Sair da partida' }, '←'), el('span', { class: 'wave' }, `Wave ${w}`, el('span', { class: 'pontos', 'aria-hidden': 'true' }, P.cen.waves.map((_, k) => el('i', { class: k < w ? 'cheio' : null })))),
    el('ol', { class: 'fases' }, FASES.map(([n, t, d], k) => el('li', { class: k === i ? 'agora' : k < i ? 'foi' : null, title: `${n}: ${d}`, 'aria-current': k === i ? 'step' : null }, t))), el('span', { class: 'medidas' }, O.naConta() && el('i', { id: 'nuvem', class: O.agora(), title: I.situacao(O.agora()) }), el('button', { class: 'medida builds' + (E.builds ? '' : ' zero'), id: 'builds', title: 'Builds da batalha que restam nesta wave', 'aria-label': `Builds da batalha: restam ${E.builds} de 2. O que são?`, onclick: () => dialogo(el('h2', {}, `Builds da batalha: ${E.builds} de 2`), el('ul', {}, BUILDS(E.builds, P.minhasSpires().length).map(t => el('li', {}, t)))) }, icone('obra'), el('b', {}, `${E.builds}/2`), el('small', {}, 'Builds')), E.cp != null && m('cp', 'CP', E.cp), m('source', 'Source', `${E.source}/${P.teto}`)));
}
function desenha() { K.some(); fechaFolha(); topo(); forcas(); painel(); mesa(); }
/** Desfaz a última escolha. O motor só deixa enquanto nada novo tiver aparecido. */
function volta() { if (pendente) return cancela(); if (revendo || !P.podeDesfazer) return; P.desfazer(); P.marcaLog = P.log.length; foco = null; ultimo = null; guarda(); acabou(); $('#painel').scrollTop = 0; }
function cancela() { pendente = null; desenha(); }
const botaoVolta = () => el('button', { class: 'desfaz', disabled: !P.podeDesfazer, title: P.podeDesfazer ? `Desfaz: ${P.ultima} (Ctrl+Z)` : `Já apareceu: ${P.novidade}`, onclick: volta }, '↶ Voltar', P.podeDesfazer && el('small', {}, P.ultima));
const avisa = () => localStorage.getItem(AVISO) !== 'nao', caixaAviso = () => el('label', { class: 'avisar' }, Object.assign(el('input', { type: 'checkbox' }), { checked: avisa(), onchange() { localStorage.setItem(AVISO, this.checked ? 'sim' : 'nao'); } }), 'Avisar antes de aparecer algo novo');
function responde(i, certo) {
  let oque; try { oque = !certo && avisa() && P.espia(i); } catch { oque = null; } if (oque) { pendente = { i, oque }; desenha(); $('#quadro .caixa').scrollIntoView({ block: 'nearest' }); return; }
  pendente = null; foco = null; const antes = retrato(P); let linhas; try { [, linhas] = filma(() => P.responder(i)); } catch (e) { return travou(e); } ultimo = cenas(linhas, antes);
  guarda(); toca(ultimo); $('#painel').scrollTop = 0;
}

const relata = () => Relato.janela(Relato.retrato(D, P, Relato.aparelho()), VERSAO);
/** O motor falhou numa escolha: conta o que houve e volta para antes dela. */
function travou(e) {
  console.error(e); Relato.anotaErro(e); const boas = P.respostas.slice(0, D.respostas.length), r = Relato.retrato(D, P, Relato.aparelho()); P = new PartidaFilmada(C, D.config, boas); ultimo = null; acabou();
  dialogo(el('h2', {}, 'O jogo travou nesta escolha'), el('p', {}, 'A partida voltou para antes dela. Se puder, relate: a jogada vai junto.'), O.naConta() && el('button', { class: 'op', onclick: () => Relato.janela(r, VERSAO) }, 'Relatar este problema'));
}

Conta.abre(async () => { $('#carga').hidden = false; try { C = await lerCatalogo(); if (!C.jogo) throw new Error('Os dados do jogo ainda não chegaram. Tente de novo daqui a pouco.'); I.usa(C, { abre: continua, nova, motor: REVISAO }, VERSAO); O.migra(daAntiga); const id = doEndereco(); if (id) await vai(id); else inicio(); } catch (e) { console.error(e); $('#carga').textContent = e.message; } });
