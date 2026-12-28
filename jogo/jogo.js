// Tela da partida. As regras estão em motor/; aqui só se desenha o estado e se devolve a escolha.
/* global Conta, S, lerCatalogo, urlImagem, imagem */
import { Partida } from './motor/partida.js';
import { cr, hexesDaIlha, nomeHex } from './motor/mapa.js';

const $ = s => document.querySelector(s), VERSAO = 1, GUARDA = 'cs_partida', MELHOR = 'cs_melhor', NOMES = 'cs_nomes';
function por(e, p, f) { for (const [k, v] of Object.entries(p || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...f.flat(5).filter(x => x != null && x !== false && x !== '')); return e; }
const el = (t, p, ...f) => por(document.createElement(t), p, f), sv = (t, p, ...f) => por(document.createElementNS('http://www.w3.org/2000/svg', t), p, f);
const poe = (e, ...f) => { e.replaceChildren(); return por(e, null, f); };
let C, P, foco = null, mostra = [];

// ---- guardar no aparelho
const le = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const chave = k => k + ':' + S.login;
function guarda() { if (P.fim) localStorage.removeItem(chave(GUARDA)); else localStorage.setItem(chave(GUARDA), JSON.stringify({ v: VERSAO, ...P.salvar(), wave: P.wave, quando: Date.now() })); }

// ---- começo
const cenario = () => C.jogo.ignition, porNome = n => C.pecas.find(p => p.lados[0].nome === n);
function inicio(nota) {
  P = null; $('#vJogo').hidden = true; const v = $('#vInicio'), J = cenario(), g = le(chave(GUARDA)), m = le(chave(MELHOR)), h = porNome(J.heroi.nome); v.hidden = false; $('#carga').hidden = true;
  const novo = () => { if (g && !confirm('Começar outra partida apaga a que está em andamento. Continuar?')) return; P = new Partida(C, { cenario: 'ignition', semente: crypto.getRandomValues(new Uint32Array(1))[0] }); guarda(); abre(); };
  poe(v, el('p', {}, el('a', { href: '../' }, '← Catálogo')), el('h1', {}, J.nome), el('p', { class: 'peq' }, `Solo · ${J.jogador} contra ${J.ia} · ${J.waves.length} waves · só a caixa base`),
    nota && el('p', { class: 'aviso' }, nota), imagem(h.lados[0].img, 'm', { class: 'capa', alt: h.lados[0].nome }), el('p', {}, J.resumo), sobre(),
    g && el('button', { class: 'pri op', onclick: () => continua(g) }, `Continuar a partida (wave ${g.wave})`), el('button', { class: g ? 'op' : 'pri op', onclick: novo }, g ? 'Começar outra' : 'Começar'),
    m && el('p', { class: 'peq' }, `Seu melhor resultado: ${m.renown} de renown.`), el('p', { class: 'peq' }, 'A partida fica guardada neste aparelho.'));
}
function sobre() { const J = cenario(), l = x => el('ul', {}, x.map(t => el('li', {}, t))); return el('details', {}, el('summary', {}, 'Objetivos e regras do cenário'), el('h3', {}, 'Vencer: ao menos um'), l(J.objetivos.map(o => o.texto)), el('h3', {}, 'Perder'), l(J.derrota), el('h3', {}, 'Regras'), l(J.regras), el('h3', {}, 'Dado de evento'), l(J.evento.map((e, i) => `${i * 2 + 1}–${i * 2 + 2}: ${e.texto}`)), el('h3', {}, 'Waves'), l(J.waves.map((w, i) => `${i + 1}: começa ${w.primeiro === 'eu' ? J.jogador : J.ia}; ${w.cp} CP${w.extra ? ' e um ' + w.extra.replace('*', '★') + ' de graça' : ''}; ${J.ia}: ${w.ia.map(g => g.length > 1 ? `[${g.join(', ')}]` : g[0]).join(', ').replaceAll('*', '★')}.`))); }
function continua(g) { try { if (g.v !== VERSAO) throw 0; P = new Partida(C, g.config, g.respostas); } catch { localStorage.removeItem(chave(GUARDA)); return inicio('O jogo mudou desde aquela partida, e ela não pode mais ser continuada.'); } abre(); }
function abre() { $('#vInicio').hidden = true; $('#vJogo').hidden = false; base = ''; desenha(); enquadra(); }

// ---- mapa
const R = 100, H = R * Math.sqrt(3) / 2, xy = h => { const [c, r] = cr(h); return [c * 1.5 * R, r * H]; }, em = h => `translate(${xy(h).map(n => n.toFixed(1))})`;
const HEX = [[1, 0], [.5, 1], [-.5, 1], [-1, 0], [-.5, -1], [.5, -1]].map(([a, b]) => `${a * R},${(b * H).toFixed(1)}`).join(' ');
const img = (id, t, a) => { const e = sv('image', a); urlImagem(id, t).then(u => e.setAttribute('href', u), () => {}); return e; };
let base = '', vista = null;
const camada = {};
function fundo() {
  const J = P.cen, l = [], forte = (n, lado) => { const g = J.gates[lado], f = C.pecas.length && C.apoio.find(a => a.tipo === 'fortaleza' && a.conjunto === n); return img(f.img[0], 'm', { width: 1273, height: 1400, transform: `${em(P.gate(lado))} rotate(${g.d * -90}) scale(${R / 160}) translate(-328 -700)` }); };
  l.push(forte(J.ia, 'ia'), forte(J.jogador, 'eu'));
  // As imagens têm fundo opaco: cada uma aparece só dentro dos seus hexes.
  const corta = (id, hs, e) => sv('g', {}, sv('clipPath', { id }, hs.map(h => sv('polygon', { points: HEX, transform: em(h) + ' scale(1.01)' }))), sv('g', { 'clip-path': `url(#${id})` }, e));
  for (const i of J.ilhas) l.push(corta('ci' + i.n, hexesDaIlha(C.ilhas.find(x => x.numero === i.n), i.c, i.r, i.giro).map(x => x[0]), img(C.ilhas.find(x => x.numero === i.n).img, 'm', { x: -4 * R, y: -4 * H, width: 8 * R, height: 8 * H, preserveAspectRatio: 'none', transform: `translate(${i.c * 1.5 * R} ${i.r * H}) rotate(${i.giro * 60})` })));
  for (const t of P.camadas) { const p = t.hexes.map(xy), x = p.reduce((s, a) => s + a[0], 0) / 3, y = p.reduce((s, a) => s + a[1], 0) / 3, q = p[t.giro]; l.push(corta('ct' + t.terra, t.hexes, img(P.terra(t.terra).img, 'm', { width: 1366, height: 1400, transform: `translate(${x} ${y}) rotate(${Math.atan2(q[1] - y, q[0] - x) * 180 / Math.PI + 90}) scale(${R / 343}) translate(-685 -793)` }))); }
  return l;
}
const selo = (x, y, c, t, r = 21) => [sv('circle', { cx: x, cy: y, r, class: 'b ' + c }), sv('text', { x, y: y + 1 }, String(t))];
function ficha(x, h, o = {}) {
  const r = o.r || 62, g = sv('g', { class: x.dono, transform: em(h) + (o.d ? ` translate(${o.d})` : '') }, sv('circle', { r: r + 3, class: 'aro' }), img(P.face(x).img, 'p', { x: -r, y: -r, width: 2 * r, height: 2 * r, 'clip-path': r === 62 ? 'url(#redondo)' : null }));
  if (x.spire) { const n = x.melhorias.length, p = Math.min(27, 130 / n); x.melhorias.forEach((m, i) => g.append(sv('circle', { cx: (i - (n - 1) / 2) * p, cy: 62, r: 13, class: 'm ' + m }))); }
  else if (x.vida != null) { g.append(...selo(-r * .72, r * .72, 'vida', P.resistencia(x))); if (P.face(x).ataque != null) g.append(...selo(r * .72, r * .72, 'ataque', P.ataque(x))); }
  const q = (x.grupo?.length || 0) + (o.mais || 0); if (q) g.append(...selo(r * .72, -r * .72, 'mais', '+' + q)); return g;
}
function pecas() {
  const l = [], novas = P.log.slice(P.marcaLog || 0);
  for (const m of P.marcos) { if (m.aberto || m.visto) { const f = ficha(m, m.h); if (!m.aberto) f.classList.add('visto'); l.push(f); } else l.push(sv('g', { transform: em(m.h) }, sv('circle', { r: 56, class: 'fechado' }), sv('text', { y: 1 }, P.peca(m.peca).terreno_landmark[0].toUpperCase() + '?'))); }
  for (const s of P.spires) l.push(ficha(s, s.h));
  for (const u of P.unidades) l.push(u.poleiro ? ficha(u, u.h, { r: 34, d: '-52 -48' }) : ficha(u, u.h));
  for (const d of ['eu', 'ia']) { const t = P.fila[d][0]; if (t) l.push(ficha(t, P.gate(d), { mais: P.fila[d].slice(1).reduce((s, u) => s + 1 + u.grupo.length, 0) })); const [x, y] = xy(P.gate(d)); l.push(...selo(x, y + (d === 'eu' ? 1 : -1) * H * .98, 'gate', P.gates[d].vida, 25)); }
  const vistos = new Set(); for (const n of novas) { if (n.de && n.h && n.de !== n.h) { const [a, b] = xy(n.de), [c, d] = xy(n.h); l.push(sv('line', { x1: a, y1: b, x2: c, y2: d, class: 'traco' })); } if (n.h && !vistos.has(n.h)) { vistos.add(n.h); l.push(sv('polygon', { points: HEX, transform: em(n.h), class: 'foi' })); } }
  return l;
}
function alvos() {
  const ops = P.pedido?.opcoes || [], l = [], m = new Map(); ops.forEach((o, i) => { if (o.hex) m.set(o.hex, [...m.get(o.hex) || [], i]); });
  for (const h of mostra) l.push(sv('polygon', { points: HEX, transform: em(h), class: 'hex mostra' }));
  for (const [h, is] of m) l.push(sv('polygon', { points: HEX, transform: em(h), class: 'hex op' + (ops[is[0]].t ? ' mira' : ''), tabindex: 0, role: 'button', 'data-h': h, 'aria-label': is.map(i => ops[i].texto).join('; ') }));
  return l;
}
function mapa() {
  const s = $('#mapa');
  if (!camada.fundo) { s.append(sv('defs', {}, sv('clipPath', { id: 'redondo' }, sv('circle', { r: 62 })))); for (const n of ['fundo', 'pecas', 'nomes', 'alvos']) s.append(camada[n] = sv('g', { id: 'c_' + n })); }
  const b = P.config.semente + ':' + P.camadas.length; if (b !== base) { base = b; camada.fundo.replaceChildren(...fundo()); camada.nomes.replaceChildren(...[...P.hexes.keys()].map(h => sv('text', { transform: em(h) + ' translate(0 -68)' }, nomeHex(h)))); }
  nomes(); camada.pecas.replaceChildren(...pecas()); camada.alvos.replaceChildren(...alvos());
}
/** Coordenadas ligadas ou não; a escolha fica no aparelho. */
const comNomes = () => localStorage.getItem(NOMES) !== '0';
function nomes() { const v = comNomes(); camada.nomes.toggleAttribute('hidden', !v); $('[data-c=nomes]').setAttribute('aria-pressed', String(v)); }
function enquadra() { const t = [...P.hexes.keys()].map(xy), x = t.map(p => p[0]), y = t.map(p => p[1]), a = Math.min(...x) - 130, b = Math.min(...y) - 260; vista = { x: a, y: b, w: Math.max(...x) + 130 - a, h: Math.max(...y) + 260 - b }; ve(); }
function ve() { $('#mapa').setAttribute('viewBox', [vista.x, vista.y, vista.w, vista.h].map(n => n.toFixed(1)).join(' ')); $('#mapa').style.setProperty('--nh', Math.min(34, Math.max(13, 11.5 * escala())).toFixed(1) + 'px'); } // o nome dos hexes fica do mesmo tamanho na tela
const escala = () => { const r = $('#mapa').getBoundingClientRect(); return Math.max(vista.w / r.width, vista.h / r.height); };
function ponto(e) { const q = $('#mapa').createSVGPoint(); q.x = e.clientX; q.y = e.clientY; return q.matrixTransform($('#mapa').getScreenCTM().inverse()); }
function zoom(f, p) { const w = Math.min(9000, Math.max(450, vista.w * f)), k = w / vista.w; p ||= { x: vista.x + vista.w / 2, y: vista.y + vista.h / 2 }; vista = { x: p.x - (p.x - vista.x) * k, y: p.y - (p.y - vista.y) * k, w, h: vista.h * k }; ve(); }
{
  const m = $('#mapa'), dedos = new Map(); let andou = 0, longe = 0;
  m.onpointerdown = e => { if (!dedos.size) andou = 0; dedos.set(e.pointerId, [e.clientX, e.clientY]); longe = 0; };
  m.onpointermove = e => {
    const a = dedos.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; andou += Math.abs(dx) + Math.abs(dy); if (andou > 9 && !m.hasPointerCapture(e.pointerId)) m.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, [e.clientX, e.clientY]); const k = escala() / dedos.size; vista.x -= dx * k; vista.y -= dy * k; ve();
    if (dedos.size === 2) { const [p, q] = [...dedos.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (longe) zoom(longe / d, ponto({ clientX: (p[0] + q[0]) / 2, clientY: (p[1] + q[1]) / 2 })); longe = d; }
  };
  m.onpointerup = m.onpointercancel = e => { dedos.delete(e.pointerId); longe = 0; };
  m.onwheel = e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, ponto(e)); };
  const hexDe = e => { const p = ponto(e), l = [...P.hexes.keys()].map(h => { const [x, y] = xy(h); return [Math.hypot(x - p.x, y - p.y), h]; }).sort((a, b) => a[0] - b[0])[0]; return l[0] < R ? l[1] : null; };
  const toca = h => { const is = P.pedido?.opcoes.flatMap((o, i) => o.hex === h ? [i] : []) || []; if (is.length === 1) responde(is[0]); else if (is.length) { foco = h; desenha(); } else fichaDoHex(h); };
  m.onclick = e => { if (andou > 9) return; const h = hexDe(e); if (h) toca(h); };
  m.oncontextmenu = e => { e.preventDefault(); const h = hexDe(e); if (h) fichaDoHex(h); };
  m.onkeydown = e => { const h = e.target.dataset?.h; if (h && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toca(h); } };
  $('#cam').onclick = e => { const c = e.target.dataset.c; if (c === 'mais') zoom(1 / 1.3); else if (c === 'menos') zoom(1.3); else if (c === 'centro') enquadra(); else if (c === 'nomes') { localStorage.setItem(NOMES, comNomes() ? '0' : '1'); nomes(); } };
}

// ---- fichas e textos
const nomeTal = t => t.valor == null ? t.nome : t.nome.replace('#', t.valor), rico = s => s.replace(/\[([^\]]+)\]/g, (_, x) => ({ P: 'planície', F: 'floresta', M: 'montanha', W: 'água' })[x] || x);
function numeros(f) { const m = f.melhorias; return [f.vida != null && `vida ${f.vida}`, f.ataque != null && `ataque ${f.ataque}`, f.movimento != null && `movimento ${f.movimento}`, m && Object.entries(m).filter(x => x[1]).map(([k, n]) => `${n} ${k}`).join(', '), f.capacidade && `capacidade ${f.capacidade}`, f.terreno && `anda até ${f.terreno}`].filter(Boolean).join(' · '); }
const resumo = f => [numeros(f), f.talentos.map(nomeTal).join(', ')].filter(Boolean).join('. ');
function dialogo(...f) { const d = $('#dlg'); poe(d, f, el('button', { class: 'pri op', onclick: () => d.close() }, 'Fechar')); d.showModal(); d.scrollTop = 0; }
function verFace(f, x) {
  const ia = x?.dono === 'ia'; return el('div', { class: 'cartao' }, imagem(f.img, 'm', { alt: f.nome }), el('h2', {}, f.nome, f.promovido ? ' ★' : ''),
    x && el('p', {}, x.spire ? `Melhorias, de cima para baixo: ${x.melhorias.join(', ')}. Alcance ${P.alcanceDe(x)}, ${P.conta(x, 'ataque')} dado(s).` : x.vida != null ? `Agora: ${x.vida} de vida, ataque ${P.ataque(x)}${x.melhorias?.length ? `, com ${x.melhorias.join(', ')}` : ''}.` : ''), el('p', { class: 'peq' }, numeros(f)),
    [...f.talentos, ...(x?.equip ? P.peca(x.equip).lados[0].talentos : [])].map(t => { const d = C.talentos[t.nome]; return el('div', { class: 'tal' }, el('b', {}, nomeTal(t)), el('p', {}, rico((ia && d.pt_ia) || d.pt || d.texto))); }));
}
function fichaDoHex(h) {
  const l = [...P.unidades, ...P.spires].filter(x => x.h === h), m = P.marcoEm(h), x = P.hexes.get(h), J = P.cen; if (m && (m.aberto || m.visto)) l.push(m);
  for (const d of ['eu', 'ia']) if (h === P.gate(d)) return dialogo(el('h2', {}, `Gate ${d === 'eu' ? 'da ' + J.jogador : 'dos ' + J.ia}`), el('p', {}, `${P.gates[d].vida} de vida.`), el('p', {}, P.fila[d].length ? `Deployment stack, de cima para baixo: ${P.textoFila(d)}.` : 'Sem deployment stack.'));
  const t = x.t < 0 ? 'Source well da fortaleza' : ['Caminho', 'Planície', 'Floresta', 'Montanha', 'Água'][x.t] + (x.well ? ', com Source well' : '');
  dialogo(el('h2', {}, `${nomeHex(h)}: ${t}`), m && !m.aberto && !m.visto && el('p', {}, `Landmark fechado (${P.peca(m.peca).terreno_landmark}).`), l.map(x => [verFace(P.face(x), x), x.grupo?.length ? el('p', {}, `Embaixo, no grupo: ${x.grupo.map(g => P.nome(g)).join(', ')}.`) : null]));
}
const cartaPt = id => { const c = P.carta(id); return (c.pt || c.texto).map(rico).join(' '); };

// ---- painel
const acende = l => { mostra = l; camada.alvos.replaceChildren(...alvos()); };
/** Linha do diário; a que fala de um hex o acende no mapa ao passar o mouse ou tocar. */
const linha = n => { const hs = [n.de, n.h].filter(Boolean), on = () => acende(hs), off = () => acende([]); return el('li', { class: [n.titulo && 'titulo', n.turno && 'turno', n.forte && 'forte', n.h && 'temhex'].filter(Boolean).join(' ') || null, ...(n.h ? { onclick: on, onpointerenter: on, onpointerleave: e => { if (e.pointerType === 'mouse') off(); } } : {}) }, n.t); };
function botao(o, i) {
  const f = o.peca ? P.peca(o.peca).lados[o.lado || 0] : null, t = o.terra && P.terra(o.terra);
  const marca = v => () => acende(v ? o.hexes || (o.hex ? [o.hex] : []) : []), b = el('button', { class: 'opc' + (o.passa ? ' passa' : ''), onclick: () => responde(i) }, f && imagem(f.img, 'p'), t && imagem(t.img, 'p'), el('span', {}, o.texto, f && el('small', {}, resumo(f)), o.carta && el('small', {}, cartaPt(o.carta)), o.avanco && el('small', {}, rico(o.avanco.pt || o.avanco.texto)), t && !o.hexes && el('small', {}, t.hexes.map(h => h.terreno + (h.well ? ' com well' : '')).join(', '))));
  if (o.hexes || o.hex) { b.onpointerenter = b.onfocus = marca(true); b.onpointerleave = b.onblur = marca(false); } return b;
}
function painel() {
  const q = P.pedido, novas = P.log.slice(P.marcaLog || 0);
  $('#novas').replaceChildren(...(novas.length ? [el('ol', {}, novas.map(linha))] : [])); $('#novas ol')?.scrollTo(0, 1e6);
  $('#extra').replaceChildren(); $('#ops').replaceChildren();
  if (P.fim) { $('#pergunta').textContent = P.fim.texto; $('#extra').append(el('div', {}, P.fim.objetivos.map(o => el('p', { class: 'certa' }, '✓ ' + o)), el('p', {}, `Renown ganho: ${P.fim.renown}.`)), el('button', { class: 'pri op', onclick: () => inicio() }, 'Voltar ao começo')); }
  else {
    $('#pergunta').textContent = q.texto; if (q.carta) $('#extra').append(el('p', {}, cartaPt(q.carta))); if (q.peca) $('#extra').append(verFace(P.peca(q.peca).lados[0]));
    const ops = q.opcoes.map((o, i) => [o, i]).filter(([o]) => !foco || o.hex === foco || o.passa), curtas = ops.filter(([o]) => o.hex && !o.t && !o.s && !o.u && !o.m), resto = ops.filter(x => !curtas.includes(x));
    if (curtas.length) $('#ops').append(el('p', { class: 'peq' }, 'Toque num hex marcado no mapa ou escolha aqui:'), el('div', { class: 'curtas' }, curtas.map(([o, i]) => { const b = botao(o, i); b.className = 'chip'; return b; })));
    $('#ops').append(...resto.map(([o, i]) => botao(o, i))); if (foco) $('#ops').append(el('button', { class: 'opc passa', onclick() { foco = null; desenha(); } }, 'Ver todas as opções'));
  }
  $('#pe').replaceChildren(...(P.podeDesfazer && !P.fim ? [el('button', { onclick() { P.desfazer(); P.marcaLog = P.log.length; foco = null; guarda(); desenha(); } }, '↶ Desfazer')] : []));
}
let abertas = new Set();
function mesa() {
  const f = x => el('button', { class: 'ficha ' + x.dono, onclick: () => dialogo(verFace(P.face(x), x)) }, imagem(P.face(x).img, 'p'), el('span', {}, x.h ? P.onde(x) : P.nome(x), el('br'), x.spire ? x.melhorias.join(', ') : x.vida != null ? `vida ${P.resistencia(x)}, ataque ${P.ataque(x)}` : ''));
  const p = id => { const l = P.peca(id).lados[0]; return el('button', { class: 'ficha', onclick: () => dialogo(verFace(l)) }, imagem(l.img, 'p'), el('span', {}, l.nome, l.custo?.source != null ? `, ${l.custo.source} Source` : '')); };
  const dobra = (k, t, ...f) => el('details', { open: abertas.has(k), ontoggle() { if (this.open) abertas.add(k); else abertas.delete(k); } }, el('summary', {}, t), f), av = P.faccao.estruturas.flatMap(e => e.avancos.filter(a => P.avancou(e.nome, a.nivel)).map(a => [e, a]));
  $('#mesa').replaceChildren(
    dobra('jogo', 'Em jogo', el('div', { class: 'fichas' }, [...P.unidades, ...P.spires, ...P.marcos.filter(m => m.aberto)].map(f))),
    dobra('meu', 'Seu lado', el('div', { class: 'fichas' }, P.casa && f(P.casa), P.meus.map(p)), P.terras.map(t => el('p', {}, `Earthscape ${P.terra(t).numero} por colocar.`)), [...P.minhasReliquias, ...P.ativasReliquias].map(id => el('div', { class: 'tal' }, el('b', {}, P.carta(id).nome), el('p', {}, cartaPt(id)))), av.map(([e, a]) => el('div', { class: 'tal' }, el('b', {}, `${e.nome}: ${a.nome}`), el('p', {}, rico(a.pt || a.texto)))), !P.casa && !P.meus.length && !P.terras.length && !P.minhasReliquias.length && !av.length && el('p', { class: 'peq' }, 'Nada guardado ainda.')),
    dobra('loja', 'Market', el('div', { class: 'fichas' }, P.oferta.map(p)), P.baralhoTerras.length ? el('p', { class: 'peq' }, `Earthscape à venda: ${P.terra(P.baralhoTerras.at(-1)).numero}, por 2 Source.`) : null),
    Object.assign(sobre(), { open: abertas.has('cen'), ontoggle() { if (this.open) abertas.add('cen'); else abertas.delete('cen'); } }), dobra('log', 'Diário', el('ol', { class: 'diario' }, P.log.map(linha))));
}
function topo() {
  const m = (c, t, v) => el('span', { class: 'medida ' + c }, t + ' ', el('b', {}, String(v)));
  poe($('#topo'), el('a', { href: '#', onclick(e) { e.preventDefault(); inicio(); }, 'aria-label': 'Sair da partida' }, '←'), el('span', { class: 'fase' }, `Wave ${Math.max(1, P.wave)}/${P.cen.waves.length} · ${P.fase}${P.vez ? ' · ' + (P.vez === 'eu' ? P.cen.jogador : P.cen.ia) : ''}`), P.cp != null && m('cp', 'CP', P.cp), m('source', 'Source', `${P.source}/${P.teto}`), m('vida', 'Seu gate', P.gates.eu.vida), m('vida', 'Gate inimigo', P.gates.ia.vida));
}
function desenha() { mostra = []; topo(); mapa(); painel(); mesa(); }
function responde(i) { foco = null; P.responder(i); if (P.fim?.venceu) { const m = le(chave(MELHOR)); if (!m || P.fim.renown > m.renown) localStorage.setItem(chave(MELHOR), JSON.stringify({ renown: P.fim.renown })); } guarda(); desenha(); $('#painel').scrollTop = 0; }

Conta.abre(async () => { $('#carga').hidden = false; try { C = await lerCatalogo(); if (!C.jogo) throw new Error('Os dados do jogo ainda não chegaram. Tente de novo daqui a pouco.'); inicio(); } catch (e) { $('#carga').textContent = e.message; } });
