// As fichas com tudo sobre uma peça ou um hex: flutuam com o mouse e viram uma folha embaixo do mapa no toque.
/* global imagem */
import { nomeHex, TERRENO } from '../motor/mapa.js';
import { $, el, icone, rosto, rico } from './util.js';
import { torresEm } from './mapa.js';
import { tudo, acha } from './cenas.js';
import { doEquipamento, selo } from './efeitos.js';
import { evolui, muda, lados, regras } from './unidades.js';

let P, C; export const usa = (p, c) => { P = p; C = c; };
export const lado = d => d === 'eu' ? P.cen.jogador : d === 'ia' ? P.cen.ia : 'neutro';
const TIPO = { minion: 'minion', hero: 'herói', spire: 'torre', equipment: 'equipamento', landmark: 'landmark', 'landmark minion': 'landmark minion' };
export const nomeTal = t => t.valor == null ? t.nome : t.nome.replace('#', t.valor);
export const num = (n, v, t, c = n) => el('span', { class: 'num ' + c }, icone(n, c), el('b', {}, String(v)), t && el('small', {}, t));
const talentos = (l, ia) => l.map(t => { const d = C.talentos[t.nome] || {}; return el('div', { class: 'tal' }, el('b', {}, nomeTal(t)), el('p', {}, rico((ia && d.pt_ia) || d.pt || d.texto || ''))); });
const conta = l => [...l.reduce((m, n) => m.set(n, (m.get(n) || 0) + 1), new Map())].map(([n, k]) => k > 1 ? `${k} ${n}` : n).join(', ');

const equipado = (f, nome) => { const d = doEquipamento(f, C.talentos); return el('p', { class: 'peq dura-p' }, nome && ['Leva ', el('b', {}, f.nome), '. '], selo(d), ' ', d.texto); };
/** Uma peça do catálogo, sem estar em jogo. */
export function daPeca(id, l = 0, grande) {
  const p = P.peca(id), f = p.lados[l], m = f.melhorias;
  return el('div', { class: 'cf' }, grande && imagem(f.img, 'm', { alt: f.nome, class: 'grande' }), el('header', {}, !grande && rosto(f.img), el('div', {}, el('h3', {}, f.nome, f.promovido ? ' ★' : ''), el('small', {}, TIPO[p.tipo] || p.tipo, f.custo?.source != null ? ` · custa ${f.custo.source} Source` : f.custo?.cp ? ` · custa ${f.custo.cp} CP` : ''))),
    el('div', { class: 'nums' }, f.vida != null && num('vida', f.vida, 'vida'), f.ataque != null && num('ataque', f.ataque, 'ataque'), f.movimento != null && num('movimento', f.movimento, 'passos'), m && Object.entries(m).filter(x => x[1]).map(([k, n]) => num(k, n, k)), f.capacidade > 0 && num('estrela', f.capacidade, 'cabem')), p.tipo === 'equipment' && equipado(f), regras(p, P.meus.includes(id) ? 'eu' : p.conjunto === P.cen.ia ? 'ia' : /^Landmarks/.test(p.conjunto) ? 'neutro' : 'eu', l), talentos(f.talentos || []), grande && p.tipo !== 'spire' && p.lados[1] && el('details', {}, el('summary', {}, 'Ver os dois lados da ficha'), lados(p, P.meus.includes(id) || p.conjunto !== P.cen.ia ? 'eu' : 'ia')));
}
/** Quantas peças ainda entram numa torre sua, e quanto custa a próxima. */
function cabeMais(x) {
  const n = x.melhorias.length, c = P.capacidade(x); if (n >= c) return `Peças: ${n}, e não cabe mais nenhuma${c ? ` (o limite é ${c})` : ' por compra'}.`;
  if (c > 50) return `Peças: ${n}, sem limite neste cenário. A próxima custa ${n + 1} Source (ataque ou alcance) ou 2 (fortificação).`;
  return `Peças: ${n} de ${c}. ${c - n === 1 ? 'Cabe mais 1' : `Cabem mais ${c - n}`}. A próxima custa ${n + 1} Source (ataque ou alcance) ou 2 (fortificação).`;
}
/** O que um golpe de um faria no outro agora: um inimigo e o herói de quem joga. */
function contraHeroi(x) {
  const h = [...P.unidades, ...P.fila.eu].find(u => u.dono === 'eu' && P.heroi(u)); if (!h || P.ataque(x) == null) return null; const d = P.reduz(h, P.ataque(x, h), x), n = P.nome(h);
  return el('p', { class: 'peq duelo-f' }, `Um golpe dele em ${n} tira ${d}${d <= 0 && P.heroi(x) ? ', então ele não ataca' : ''}. `, P.podeMirar(h, x) ? `Um golpe de ${n} nele tira ${P.reduz(x, P.ataque(h, x), h)}.` : `${n} não pode atacá-lo, porque ele voa; só quem tem Air Defense ou Flying pode.`);
}
/** A caverna diz se leva a algum lugar agora, e por quê. */
function passagem(x) { const m = P.marcos.find(m => m.id === x.id), c = m && P.caverna(m.h) === m && P.estadoDaCaverna(m); return c && el('p', { class: 'peq ' + (c.ok ? 'certa' : 'errada') }, c.t); }
/** Uma ficha em jogo, com o estado de agora. */
export function daFicha(x, grande) {
  const f = P.face(x), p = P.peca(x.peca), forte = P.conta(x, 'fortificação'), alc = P.alcanceDe(x), ult = x.melhorias?.at(-1), extra = x.equip ? P.peca(x.equip).lados[0] : null, soma = P.conta(x, 'ataque'), ev = evolui(p, x.dono, x);
  const n = []; if (x.spire) n.push(...(P.conta(x, 'ataque') ? [num('ataque', P.conta(x, 'ataque'), P.conta(x, 'ataque') === 1 ? 'dado' : 'dados'), num('alcance', alc, alc === 1 ? 'hex' : 'hexes')] : []), num('fortificação', x.melhorias.length, x.melhorias.length === 1 ? 'golpe para cair' : 'golpes para cair', 'gate'));
  else if (x.vida != null) { n.push(num('vida', `${x.vida}/${Math.max(x.vida, f.vida)}`, 'vida')); if (forte) n.push(num('fortificação', '+' + forte, 'escudo')); if (f.ataque != null) n.push(num('ataque', P.ataque(x), 'ataque')); if (P.movimento(x)) n.push(num('movimento', P.movimento(x), 'passos')); if (alc > 1) n.push(num('alcance', alc, 'hexes')); }
  return el('div', { class: 'cf ' + x.dono }, grande && imagem(f.img, 'm', { alt: f.nome, class: 'grande' }), el('header', {}, !grande && rosto(f.img, { classe: x.dono }), el('div', {}, el('h3', {}, P.nome(x).replace('★', ' ★')), el('small', {}, `${lado(x.dono)} · ${TIPO[p.tipo] || p.tipo}`))),
    el('div', { class: 'nums' }, n), x.spire && el('div', { class: 'pilha-mel' }, x.melhorias.map((m, i) => el('span', { class: 'mel-h ' + m + (i === x.melhorias.length - 1 ? ' cai' : ''), title: m }, icone(m)))), x.spire && ult && el('p', { class: 'peq' }, `O próximo golpe tira ${ult}${ult === 'fortificação' ? ', e precisa causar 2 ou mais' : ''}.`), x.spire && x.dono === 'eu' && el('p', { class: 'peq cabe' }, cabeMais(x)), x.spire && x.dono === 'eu' && P.posto.includes(x.h) && el('p', { class: 'peq errada' }, 'Torre do posto: se ela cair, você perde o cenário.'), x.vida != null && x.h && x.dono === 'ia' && contraHeroi(x),
    soma > 0 && f.ataque != null && !x.spire && el('p', { class: 'peq' }, `Ataque ${P.ataque(x)}: ${f.ataque} da ficha + ${soma} de peças.`), ev && el('p', { class: 'evolui' }, icone('estrela'), el('span', {}, ev, x.dono === 'eu' && !x.lado && p.lados[1] && ` No lado ★: ${muda(p)}.`)),
    extra && equipado(extra, true), x.item && el('p', { class: 'peq certa' }, `Leva a Pesquisa ${x.item}. Ela conta quando voltar à fortaleza.`), x.spire && P.marca[x.dono === 'eu' ? 'ia' : 'eu'] === x.id && el('p', { class: 'peq' }, x.dono === 'eu' ? 'É para cá que os minions inimigos vão.' : 'É para cá que os seus minions vão.'),
    passagem(x), regras(p, x.dono, x.lado), x.grupo?.length ? el('p', { class: 'peq' }, `Embaixo, prontos para assumir: ${conta(x.grupo.map(g => P.nome(g)))}.`) : null, talentos([...f.talentos || [], ...extra?.talentos || []], x.dono === 'ia'), grande && !x.spire && p.lados[1] && el('details', {}, el('summary', {}, 'Ver os dois lados da ficha'), lados(p, x.dono)));
}
function terreno(E, h) {
  // Só interessa a torre que atiraria em quem está ali, ou em quem parasse num hex vazio.
  const donos = new Set([...E.unidades, ...E.spires].filter(x => x.h === h).map(x => x.dono)), x = P.hexes.get(h), t = x.t < 0 ? 'dentro da fortaleza' : TERRENO[x.t], diz = (l, q) => l.length ? el('p', { class: 'peq ' + (q === 'ia' ? 'errada' : 'certa') }, `${q === 'ia' ? 'Torres inimigas' : 'Suas torres'} que alcançam aqui: ${l.map(s => `${P.onde(s)}, ${P.conta(s, 'ataque')} dado${P.conta(s, 'ataque') > 1 ? 's' : ''}`).join('; ')}.`) : null;
  return el('footer', {}, el('p', {}, el('b', {}, nomeHex(h)), ` · ${t}${x.well ? ' · Source well' : ''}`), !donos.has('ia') && diz(torresEm(h), 'ia'), !donos.has('eu') && diz(torresEm(h, 'eu'), 'eu'));
}
/** Tudo o que há num hex, no retrato `E`. */
export function doHex(E, h, grande) {
  for (const d of ['eu', 'ia']) if (h === P.gate(d)) return el('div', {}, el('div', { class: 'cf ' + d }, el('header', {}, el('span', { class: 'rosto brasao ' + d }, icone('gate')), el('div', {}, el('h3', {}, `Gate ${P.de(d)}`), el('small', {}, d === 'eu' ? 'se chegar a 0, você perde' : P.cen.objetivos.some(o => o.op === 'gate') ? 'se chegar a 0, você vence' : P.valendo().length ? 'se chegar a 0, o cenário acaba e você vence' : 'cuidado: se chegar a 0, o cenário acaba, e você ainda não cumpriu objetivo'))), el('div', { class: 'nums' }, num('vida', `${E.gates[d].vida}/${P.cen.gates[d].vida || 10}`, 'vida')), el('p', {}, E.fila[d].length ? 'Na pilha, prontos para sair:' : 'Ninguém na pilha.'), E.fila[d].map(u => el('div', { class: 'naf' }, rosto(P.face(u).img, { classe: d }), el('span', {}, P.nome(u), u.grupo.length ? el('small', {}, ` com ${conta(u.grupo.map(g => P.nome(g)))} embaixo`) : null)))));
  const l = [...E.unidades, ...E.spires].filter(x => x.h === h), m = E.marcos.find(m => m.h === h), it = E.itens.filter(i => i.h === h);
  return el('div', {}, l.map(x => daFicha(x, grande)), E.area.filter(x => x.h === h).map(x => el('div', {}, daFicha(x, grande), el('p', { class: 'peq' }, 'Espera na Staging Area: ainda não está em jogo, não luta e não pode ser atacado.'))),  m && (m.aberto || m.visto ? daFicha(m, grande) : el('div', { class: 'cf neutro' }, el('header', {}, el('span', { class: 'rosto brasao neutro' }, '?'), el('div', {}, el('h3', {}, 'Landmark fechado'), el('small', {}, `de ${P.peca(m.peca).terreno_landmark}`))), el('p', {}, 'Uma unidade sua ao lado pode olhar o que é. Pode ser ajuda ou um monstro.'))), it.map(i => el('div', { class: 'cf' }, el('header', {}, el('span', { class: 'rosto brasao' }, icone('pesquisa')), el('div', {}, el('h3', {}, `Pesquisa ${i.n}`), el('small', {}, 'item do cenário'))), el('p', {}, 'Um herói seu ao lado pega antes de mover, se não houver ninguém no hex. Conta quando ele volta à fortaleza.'))), P.posto.includes(h) && el('p', { class: 'peq' }, 'Hex do posto avançado.'), P.hexes.has(h) && terreno(E, h));
}
export const principal = (E, h) => E.unidades.find(x => x.h === h && !x.poleiro) || E.spires.find(x => x.h === h) || E.unidades.find(x => x.h === h);
/** A ficha pedida pelos data-* de um elemento do painel. */
export function doElemento(E, d) { if (d.f) { const x = tudo(E).find(x => String(x.id) === d.f); return x && { corpo: daFicha(x), x }; } if (d.p) { const [id, l] = d.p.split(':'); return { corpo: daPeca(+id, +l) }; } return null; }
export { acha };

// ---- flutuante
let espera = 0; const F = $('#flutua');
// É um popover, e vai para dentro do quadro aberto: fora dele, ficaria por baixo ou sem responder ao toque.
export function some() { clearTimeout(espera); F.hidden = true; if (F.showPopover && F.matches(':popover-open')) F.hidePopover(); }
/** Com o mouse, do lado do ponteiro e depois de uma pausa; no toque, acima do dedo, na hora, e dá para rolar. */
export function flutua(corpo, x, y, dedo = false) {
  const poe = () => {
    some(); const f = F, lar = $('#dlg').open ? $('#dlg') : document.body; if (f.parentNode !== lar) lar.append(f); f.replaceChildren(corpo); f.className = dedo ? 'dedo-b' : ''; f.hidden = false; f.showPopover?.(); f.style.left = f.style.top = '0px'; const r = f.getBoundingClientRect(), m = 10;
    let a = x + 22, b = y + 14; if (dedo) { a = Math.min(innerWidth - m - r.width, x - r.width / 2); b = y - r.height - 26; if (b < m) b = y + 30; } else if (a + r.width > innerWidth - m) a = x - r.width - 22; if (b + r.height > innerHeight - m) b = innerHeight - m - r.height;
    f.style.left = Math.max(m, a) + 'px'; f.style.top = Math.max(m, b) + 'px';
  };
  clearTimeout(espera); if (dedo) poe(); else espera = setTimeout(poe, 130);
}
