// O mapa em SVG. `mostra(E)` desenha um retrato da mesa; as fichas têm nó próprio por id, e por isso deslizam de um hex a outro.
import { cr, gira, frente, hexesDaIlha, nomeHex } from '../motor/mapa.js';
import { $, sv, img, TRACO } from './util.js';
import { marcas } from './tabuleiro.js';

export const R = 100, H = R * Math.sqrt(3) / 2;
const xy = h => { const [c, r] = cr(h); return [c * 1.5 * R, r * H]; }, em = h => `translate(${xy(h).map(n => n.toFixed(1))})`;
const HEX = [[1, 0], [.5, 1], [-.5, 1], [-1, 0], [-.5, -1], [.5, -1]].map(([a, b]) => `${a * R},${(b * H).toFixed(1)}`).join(' ');
const NOMES = 'cs_nomes', PERIGO = 'cs_perigo', INFLUI = { eu: 'cs_influi_eu', ia: 'cs_influi_ia' }, liga = (k, padrao) => (localStorage.getItem(k) ?? padrao) === '1';
const hexagono = (h, classe, a) => sv('polygon', { points: HEX, transform: em(h), class: classe, ...a });

let P, C, E, camada = {}, base = '', comprados = null, vista = null, aoTocar = {}, mexeu = false;
const nos = new Map();

export function prepara(partida, catalogo, acoes) { P = partida; C = catalogo; aoTocar = acoes; base = ''; comprados = null; nos.clear(); camada.pecas?.replaceChildren(); mexeu = false; }

const naFortaleza = lado => `${em(P.gate(lado))} rotate(${90 + frente(P.cen.gates[lado]) * 60}) scale(${R / 160}) translate(-328 -700)`; // das coordenadas da imagem para as do mapa
function fundo() {
  const J = P.cen, l = [], forte = (n, lado) => { const f = C.apoio.find(a => a.tipo === 'fortaleza' && a.conjunto === n); return img(f.img[0], 'm', { width: 1273, height: 1400, transform: naFortaleza(lado) }); };
  l.push(forte(J.ia, 'ia'), forte(J.jogador, 'eu'));
  // As imagens têm fundo opaco: cada uma aparece só dentro dos seus hexes.
  const corta = (id, hs, e) => sv('g', {}, sv('clipPath', { id }, hs.map(h => sv('polygon', { points: HEX, transform: em(h) + ' scale(1.01)' }))), sv('g', { 'clip-path': `url(#${id})` }, e));
  for (const i of J.ilhas) { const f = C.ilhas.find(x => x.numero === i.n); l.push(corta('ci' + i.n, hexesDaIlha(f, i.c, i.r, i.giro).map(x => x[0]), img(f.img, 'm', { x: -4 * R, y: -4 * H, width: 8 * R, height: 8 * H, preserveAspectRatio: 'none', transform: `translate(${i.c * 1.5 * R} ${i.r * H}) rotate(${i.giro * 60})` }))); }
  for (const t of P.camadas) { const p = t.hexes.map(xy), x = p.reduce((s, a) => s + a[0], 0) / 3, y = p.reduce((s, a) => s + a[1], 0) / 3, q = p[t.giro]; l.push(corta('ct' + t.terra, t.hexes, img(P.terra(t.terra).img, 'm', { width: 1366, height: 1400, transform: `translate(${x} ${y}) rotate(${Math.atan2(q[1] - y, q[0] - x) * 180 / Math.PI + 90}) scale(${R / 343}) translate(-685 -793)` }))); }
  for (const h of P.posto) l.push(hexagono(h, 'posto')); if (P.area.h) l.push(hexagono(P.area.h, 'posto'));
  return l;
}

// ---- fichas
const selo = (x, y, c, n, t, e = 2.7) => sv('g', { class: 'selo-m ' + c, transform: `translate(${x} ${y})` }, sv('path', { d: TRACO[n], transform: `scale(${e})` }), sv('text', { y: n === 'vida' ? -2 : 1 }, String(t)));
/** Uma pesquisa, no hex ou com quem a carrega. */
const papel = (x, y, n) => sv('g', { class: 'papel', transform: `translate(${x} ${y})` }, sv('circle', { r: 27 }), sv('path', { d: TRACO.pesquisa, transform: 'scale(2)', 'fill-rule': 'evenodd' }), sv('title', {}, `Pesquisa ${n}`));
const RF = 64;
function corpo(x, o) {
  const f = P.face(x), r = o.r, l = [sv('circle', { r: r + 5, class: 'aro' }), img(f.img, 'p', { x: -r, y: -r, width: 2 * r, height: 2 * r, 'clip-path': `url(#r${r})` })];
  if (x.spire) { // as melhorias em volta da torre; a clara é a próxima a cair
    const n = x.melhorias.length, p = Math.min(37, 330 / n);
    x.melhorias.forEach((m, i) => { const a = (90 + ((n - 1) / 2 - i) * p) * Math.PI / 180, d = r + 6; l.push(sv('g', { class: `mel ${m}${i === n - 1 ? ' cai' : ''}`, transform: `translate(${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)})` }, sv('circle', { r: 19 }), sv('path', { d: TRACO[m], transform: 'scale(1.25)' }))); });
  } else if (x.vida != null) { l.push(selo(-r * .74, r * .72, 'vida', 'vida', P.resistencia(x))); if (f.ataque != null) l.push(sv('g', { class: 'selo-m ataque', transform: `translate(${r * .76} ${r * .7})` }, sv('circle', { r: 24 }), sv('text', { y: 1 }, String(P.ataque(x))))); }
  if (x.item) l.push(papel(r * .74, -r * .74, x.item));
  if (o.mais) l.push(sv('g', { class: 'selo-m mais', transform: `translate(${r * .76} ${-r * .7})` }, sv('circle', { r: 22 }), sv('text', { y: 1 }, '+' + o.mais))); return l;
}
function por(vivos, id, h, classe, assina, faz, desl = [0, 0]) {
  let n = nos.get(id); if (!n) { nos.set(id, n = { g: sv('g'), assina: null }); camada.pecas.append(n.g); }
  vivos.add(id); n.g.setAttribute('class', classe); const [x, y] = xy(h); n.g.style.transform = `translate(${(x + desl[0]).toFixed(1)}px,${(y + desl[1]).toFixed(1)}px)`;
  if (n.assina !== assina) { n.assina = assina; n.g.replaceChildren(sv('g', { class: 'corpo' }, faz())); }
}
/** Onde vai a vida do gate: para dentro da fortaleza, longe de quem está nele. */
const atras = d => { const [c, r] = gira(0, 2, frente(P.cen.gates[d])); return [c * 1.5 * R * .56, r * H * .56]; };
function fichas() {
  const vivos = new Set(), poe = (x, h, o = {}) => { const mais = (x.grupo?.length || 0) + (o.mais || 0), r = o.r || RF; por(vivos, x.id, h, `ficha-m ${x.dono} ${o.classe || ''}`, [x.peca, x.lado, x.vida, x.melhorias, P.face(x).ataque, mais, r, x.item].join(), () => corpo(x, { r, mais }), o.d); };
  if (E.area[0]) poe(E.area[0], E.area[0].h, { classe: 'visto' });
  for (const m of E.marcos) if (m.aberto || m.visto) poe(m, m.h, { classe: m.aberto ? '' : 'visto' }); else por(vivos, m.id, m.h, 'ficha-m neutro', 'fechado', () => [sv('circle', { r: 56, class: 'fechado' }), sv('text', { y: 2, class: 'duvida' }, '?')]);
  for (const s of E.spires) poe(s, s.h);
  for (const u of E.unidades) if (u.h) poe(u, u.h, u.poleiro ? { r: 36, d: [-54, -50] } : E.spires.some(s => s.h === u.h) ? { r: 36, d: [54, -50] } : {});
  for (const i of E.itens) por(vivos, 'item' + i.n, i.h, 'item-m', 'p', () => papel(0, 0, i.n), [58, -52]);
  for (const d of ['eu', 'ia']) { const t = E.fila[d][0]; if (t) poe(t, P.gate(d), { mais: E.fila[d].slice(1).reduce((s, u) => s + 1 + u.grupo.length, 0) }); por(vivos, 'gate' + d, P.gate(d), 'gate-m ' + d, 'g' + E.gates[d].vida, () => selo(...atras(d), 'gate', 'vida', E.gates[d].vida, 3.6)); }
  for (const [id, n] of nos) if (!vivos.has(id)) { nos.delete(id); n.g.classList.add('sai'); setTimeout(() => n.g.remove(), 450); }
}

// ---- marcas por cima
/** Torres de `dono` que alcançam o hex, no retrato mostrado agora. */
export const torresEm = (h, dono = 'ia') => E.spires.filter(s => s.dono === dono && P.conta(s, 'ataque') && P.dist(s.h, h) <= P.alcanceDe(s));
function perigo() { camada.perigo.replaceChildren(...(liga(PERIGO, '0') ? [...P.hexes.keys()].flatMap(h => { const n = torresEm(h).reduce((s, t) => s + P.conta(t, 'ataque'), 0); return n && P.hexes.get(h).t >= 0 ? [hexagono(h, 'p' + Math.min(4, n)), sv('text', { transform: em(h) + ' translate(0 66)' }, n + '⚅')] : []; }) : [])); }
/** Onde cada lado tem influência, e os Source wells livres em que pode construir. Os inimigos do solo ignoram a influência ao construir. */
function influencia() {
  const l = [], on = ['eu', 'ia'].filter(d => liga(INFLUI[d], '0')), minha = on.length > 1 ? P.influencia('eu', E.spires) : new Set(), cheio = new Set([...E.spires, ...E.unidades, ...E.marcos].map(x => x.h));
  for (const d of on) {
    const inf = P.influencia(d, E.spires); for (const [h, x] of P.hexes) if (x.t >= 0 && inf.has(x.g)) l.push(d === 'ia' && minha.has(x.g) ? hexagono(h, 'influi ia dentro', { transform: em(h) + ' scale(.78)' }) : hexagono(h, 'influi ' + d)); // onde os dois têm, a deles vira um contorno por dentro
    for (const [h, x] of P.hexes) if (x.well && !cheio.has(h) && (x.g === 'f' + d || !x.g.startsWith('f') && (d === 'ia' || inf.has(x.g)))) l.push(sv('circle', { r: d === 'eu' ? 52 : 40, class: 'cabe-torre ' + d, transform: em(h) }));
  }
  camada.influi.replaceChildren(...l); const g = $('#legenda'); const p = liga(PERIGO, '0'); g.hidden = !on.length && !p;
  g.replaceChildren(...[p && 'perigo', ...on].filter(Boolean).map(d => { const p = document.createElement('p'); p.className = d; p.textContent = d === 'perigo' ? 'Vermelho: quantos dados as torres inimigas rolam contra quem parar no hex.' : d === 'eu' ? 'Verde: sua influência. Anel: onde você pode construir.' : `Roxo: influência ${P.de('ia')}. Anel: onde podem construir; no solo, nem precisam de influência.`; return p; }));
}
export function opcoes(ops) {
  const m = new Map(); ops.forEach((o, i) => { if (o.hex) m.set(o.hex, [...m.get(o.hex) || [], i]); });
  camada.alvos.replaceChildren(...[...m].map(([h, is]) => hexagono(h, 'hex op' + (ops[is[0]].t ? ' mira' : ''), { tabindex: 0, role: 'button', 'data-h': h, 'aria-label': is.map(i => ops[i].texto).join('; ') })));
}
export const acende = (hs, classe = 'mostra') => camada.luz.replaceChildren(...hs.filter(Boolean).map(h => hexagono(h, 'hex ' + classe)));
/** Até onde a ficha ataca. */
export function raio(x) { camada.raio.replaceChildren(...(x?.h && (x.spire || P.ataque(x) > 0) && P.hexes.has(x.h) ? [...P.hexes.keys()].filter(h => h !== x.h && P.dist(x.h, h) <= P.alcanceDe(x)).map(h => hexagono(h, 'raio ' + x.dono)) : [])); }

/** Efeitos de uma linha do diário: seta, clarão e número que sobe. */
export function efeito(e) {
  const l = [], seta = (hs, c) => { const p = hs.map(xy), [a, b] = p.slice(-2), k = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!k) return; const f = Math.max(0, 1 - 46 / k); p[p.length - 1] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; l.push(sv('polyline', { points: p.map(q => q.map(n => n.toFixed(1)).join()).join(' '), class: 'seta ' + c, 'marker-end': `url(#p_${c})` })); };
  if (e.k === 'anda') { camada.fx.querySelectorAll('.luta-fx').forEach(x => x.remove()); seta(e.rota?.length > 1 ? e.rota : [e.de, e.h], 'anda'); }
  else if (e.de && e.h && e.de !== e.h) { limpaFx(); seta([e.de, e.h], e.k === 'tiro' ? 'tiro' : 'golpe'); l.push(hexagono(e.h, 'alvo-fx')); }
  else if (e.h && ['bomba', 'revela', 'obra', 'nivel', 'pousa'].includes(e.k)) l.push(hexagono(e.h, 'brilho-fx'));
  const n = e.k === 'dano' ? '−' + e.n : e.k === 'morre' ? '✕' : e.k === 'nada' ? '0' : e.k === 'tira' ? '−1' : e.k === 'cura' ? '+' : e.k === 'nivel' ? '▲' : e.k === 'esquiva' ? 'esquiva' : null;
  if (n && e.h) l.push(sv('g', { transform: em(e.h) }, sv('text', { class: 'sobe ' + e.k }, n)));
  camada.fx.append(...l);
}
export const limpaFx = () => camada.fx.replaceChildren();

// ---- desenho e câmera
const CAMADAS = ['fundo', 'forte', 'influi', 'perigo', 'raio', 'pecas', 'nomes', 'alvos', 'luz', 'fx'];
export function mostra(retrato) {
  E = retrato; const s = $('#mapa');
  if (!camada.fundo) { s.append(sv('defs', {}, [64, 36].map(r => sv('clipPath', { id: 'r' + r }, sv('circle', { r }))), ['anda', 'tiro', 'golpe'].map(c => sv('marker', { id: 'p_' + c, viewBox: '0 0 10 10', refX: 5, refY: 5, markerWidth: 3.4, markerHeight: 3.4, orient: 'auto-start-reverse' }, sv('path', { d: 'M0 0 10 5 0 10Z', class: 'ponta ' + c }))))); for (const n of CAMADAS) s.append(camada[n] = sv('g', { id: 'c_' + n })); }
  const b = P.config.semente + ':' + P.camadas.length; if (b !== base) { base = b; camada.fundo.replaceChildren(...fundo()); camada.nomes.replaceChildren(...[...P.hexes.keys()].map(h => sv('text', { transform: em(h) + ' translate(0 -70)' }, nomeHex(h)))); }
  const a = b + [...P.avancos] + '|' + [...P.avancosIA]; if (a !== comprados) { comprados = a; camada.forte.replaceChildren(...['ia', 'eu'].map(d => sv('g', { transform: naFortaleza(d) }, marcas(d)))); }
  fichas(); botoes();
}
function botoes() { const n = liga(NOMES, '1'), p = liga(PERIGO, '0'); camada.nomes.toggleAttribute('hidden', !n); $('[data-c=nomes]').setAttribute('aria-pressed', String(n)); $('[data-c=perigo]').setAttribute('aria-pressed', String(p)); for (const d of ['eu', 'ia']) $(`[data-c=influi-${d}]`).setAttribute('aria-pressed', String(liga(INFLUI[d], '0'))); perigo(); influencia(); }
const caixa = (hs, m) => { const t = hs.map(xy), x = t.map(p => p[0]), y = t.map(p => p[1]); return { x: Math.min(...x) - m, y: Math.min(...y) - m, w: Math.max(...x) - Math.min(...x) + 2 * m, h: Math.max(...y) - Math.min(...y) + 2 * m }; };
const pequena = () => $('#mapa').getBoundingClientRect().width < 700;
export function enquadra() { mexeu = false; const c = caixa([...P.hexes.keys()], 130); c.y -= 60; c.h += 120; vai(c, true); }
/** Leva a câmera aos hexes, se eles não estiverem à vista. Em tela pequena o mapa todo ficaria miúdo, então ela acompanha a ação. */
export function foca(hs, ja) {
  hs = hs.filter(h => h && P.hexes.has(h)); if (!hs.length || !vista || (!mexeu && !pequena())) return;
  const c = caixa(hs, 170), r = $('#mapa').getBoundingClientRect(), k = r.height / r.width, v = visivel(); if (c.x >= v.x && c.y >= v.y && c.x + c.w <= v.x + v.w && c.y + c.h <= v.y + v.h && !ja) return;
  const w = Math.max(c.w, c.h / k, ja ? 900 : Math.min(v.w, 1500)); vai({ x: c.x + c.w / 2 - w / 2, y: c.y + c.h / 2 - w * k / 2, w, h: w * k }, ja);
}
const visivel = (vista = destino || agora()) => { const r = $('#mapa').getBoundingClientRect(), e = escala(), w = r.width * e, h = r.height * e; return { x: vista.x + (vista.w - w) / 2, y: vista.y + (vista.h - h) / 2, w, h }; };
let quadro = 0, destino = null; // destino: para onde a câmera está indo
function vai(alvo, ja) {
  cancelAnimationFrame(quadro); destino = null; if (ja || !vista || matchMedia('(prefers-reduced-motion:reduce)').matches) { vista = alvo; return ve(); }
  destino = alvo; const a = vista, t0 = performance.now(), anda = t => { const p = Math.min(1, (t - t0) / 380), s = p * (2 - p); vista = Object.fromEntries(['x', 'y', 'w', 'h'].map(k => [k, a[k] + (alvo[k] - a[k]) * s])); ve(); if (p < 1) quadro = requestAnimationFrame(anda); else destino = null; }; quadro = requestAnimationFrame(anda);
}
function ve() { const s = $('#mapa'); s.setAttribute('viewBox', [vista.x, vista.y, vista.w, vista.h].map(n => n.toFixed(1)).join(' ')); s.style.setProperty('--nh', Math.min(34, Math.max(13, 11.5 * escala())).toFixed(1) + 'px'); } // o nome dos hexes fica do mesmo tamanho na tela
const agora = () => vista, escala = () => { const r = $('#mapa').getBoundingClientRect(); return Math.max(vista.w / r.width, vista.h / r.height); };
function ponto(e) { const q = $('#mapa').createSVGPoint(); q.x = e.clientX; q.y = e.clientY; return q.matrixTransform($('#mapa').getScreenCTM().inverse()); }
function zoom(f, p) { mexeu = true; destino = null; cancelAnimationFrame(quadro); const w = Math.min(9000, Math.max(450, vista.w * f)), k = w / vista.w; p ||= { x: vista.x + vista.w / 2, y: vista.y + vista.h / 2 }; vista = { x: p.x - (p.x - vista.x) * k, y: p.y - (p.y - vista.y) * k, w, h: vista.h * k }; ve(); }
export const hexDe = e => { const p = ponto(e), l = [...P.hexes.keys()].map(h => { const [x, y] = xy(h); return [Math.hypot(x - p.x, y - p.y), h]; }).sort((a, b) => a[0] - b[0])[0]; return l[0] < R ? l[1] : null; };

const marcaDe = e => e.target.closest?.('[data-t]')?.dataset.t;
{ // gestos
  const m = $('#mapa'), dedos = new Map(); let andou = 0, longe = 0, tipo = 'mouse', sobre = null;
  const larga = () => { if (sobre !== null) { sobre = null; aoTocar.sobre?.(null); } };
  m.onpointerdown = e => { tipo = e.pointerType; if (!dedos.size) andou = 0; dedos.set(e.pointerId, [e.clientX, e.clientY]); longe = 0; };
  m.onpointermove = e => {
    const a = dedos.get(e.pointerId); if (!a) { if (e.pointerType === 'mouse' && P) { const h = hexDe(e), t = h ? null : marcaDe(e), a = h || t || null; if (a !== sobre) { sobre = a; aoTocar.sobre?.(h, e, t); } } return; }
    const dx = e.clientX - a[0], dy = e.clientY - a[1]; andou += Math.abs(dx) + Math.abs(dy); if (andou > 9) { larga(); if (!m.hasPointerCapture(e.pointerId)) m.setPointerCapture(e.pointerId); }
    dedos.set(e.pointerId, [e.clientX, e.clientY]); cancelAnimationFrame(quadro); destino = null; mexeu = true; const k = escala() / dedos.size; vista.x -= dx * k; vista.y -= dy * k; ve();
    if (dedos.size === 2) { const [p, q] = [...dedos.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (longe) zoom(longe / d, ponto({ clientX: (p[0] + q[0]) / 2, clientY: (p[1] + q[1]) / 2 })); longe = d; }
  };
  m.onpointerup = m.onpointercancel = e => { dedos.delete(e.pointerId); longe = 0; }; m.onpointerleave = larga;
  m.onwheel = e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, ponto(e)); };
  m.onclick = e => { if (andou > 9) return; const h = hexDe(e); aoTocar.toca?.(h, tipo !== 'mouse', h ? null : marcaDe(e)); };
  m.oncontextmenu = e => { e.preventDefault(); const h = hexDe(e); if (h && tipo === 'mouse') aoTocar.ficha?.(h); };
  m.onkeydown = e => { const h = e.target.dataset?.h; if (h && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); aoTocar.toca?.(h, false); } };
  $('#cam').onclick = e => { const c = e.target.closest('button')?.dataset.c, troca = (k, v) => { localStorage.setItem(k, v ? '0' : '1'); botoes(); }; if (c === 'mais') zoom(1 / 1.3); else if (c === 'menos') zoom(1.3); else if (c === 'centro') enquadra(); else if (c === 'nomes') troca(NOMES, liga(NOMES, '1')); else if (c === 'perigo') troca(PERIGO, liga(PERIGO, '0')); else if (c?.startsWith('influi-')) { const k = INFLUI[c.slice(7)]; troca(k, liga(k, '0')); } };
}
