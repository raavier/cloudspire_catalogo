// Peças de montar a tela: elementos, ícones e retratos.
/* global urlImagem */
export const $ = s => document.querySelector(s);
function por(e, p, f) { for (const [k, v] of Object.entries(p || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...f.flat(5).filter(x => x != null && x !== false && x !== '')); return e; }
export const el = (t, p, ...f) => por(document.createElement(t), p, f), sv = (t, p, ...f) => por(document.createElementNS('http://www.w3.org/2000/svg', t), p, f);
export const poe = (e, ...f) => { e.replaceChildren(); return por(e, null, f); };
export const img = (id, t, a) => { const e = sv('image', a); urlImagem(id, t).then(u => e.setAttribute('href', u), () => {}); return e; };

/** Desenhos de 20×20 com o centro em 0,0. Os mesmos servem no mapa e no painel. */
export const TRACO = {
  vida: 'M0 8.5C-13-1-7-9.5 0-4 7-9.5 13-1 0 8.5Z',
  ataque: 'M0-10 2.2-7V2.6H5.6V5H2.2V9.5H-2.2V5H-5.6V2.6H-2.2V-7Z',
  'fortificação': 'M0-9.5 8-6.5V-.5C8 5 4.4 8 0 10-4.4 8-8 5-8-.5V-6.5Z',
  alcance: 'M-10 0-5-5V-1.7H5V-5L10 0 5 5V1.7H-5V5Z',
  movimento: 'M-7-8-1-8 6 0-1 8H-7L0 0Z',
  source: 'M0-10C5-3 7.5 0 7.5 3.4A7.5 6.6 0 0 1-7.5 3.4C-7.5 0-5-3 0-10Z',
  cp: 'M-8-2V-8H-4V-5H-2V-8H2V-5H4V-8H8V-2L6 0V9H-6V0Z',
  gate: 'M-9 9V-8H-5V-5H-2V-8H2V-5H5V-8H9V9H3V4A3 3 0 0 0-3 4V9Z',
  dado: 'M-8-8H8V8H-8Z', obra: 'M-9-9H4L9-5V-2H2V10H-3V-2H-9Z',
  pesquisa: 'M-7-9H4L8-5V9H-7ZM-4-4V-2H4V-4ZM-4 0V2H5V0ZM-4 4V6H2V4Z',
  segue: 'M-6-8 7 0-6 8Z', mapa: 'M0-9.5 8.2-4.7V4.7L0 9.5-8.2 4.7V-4.7Z', olho: 'M-10 0C-5-7 5-7 10 0 5 7-5 7-10 0Z', estrela: 'M0-10 2.6-3.3 9.6-3 4 1.4 6 8.2 0 4.3-6 8.2-4 1.4-9.6-3-2.6-3.3Z',
};
export const icone = (n, c = n) => sv('svg', { viewBox: '-11 -11 22 22', class: 'ic i-' + c, 'aria-hidden': 'true' }, sv('path', { d: TRACO[n] }));
/** Retrato redondo; `d` são os data-* que a ficha flutuante lê. */
export function rosto(id, o = {}) { const i = el('img', { alt: '', class: 'rosto ' + (o.classe || ''), ...(o.d || {}) }); urlImagem(id, 'p').then(u => { i.src = u; }, () => {}); return i; }
export const rico = s => s.replace(/\[([^\]]+)\]/g, (_, x) => ({ P: 'planície', F: 'floresta', M: 'montanha', W: 'água' })[x] || x);
export const le = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
/** O que os inimigos fazem na fase Build de uma wave, e o que o cenário dá de graça a quem joga. */
export const obras = (J, i) => (J.waves[i].construcao || []).map(c => ({
  avanco: () => `${quemSao(J.ia)} ganham ${c.nome}: ${c.texto}`, melhora_todas: () => `${c.nome ? `Cada ${c.nome} deles ganha` : 'Todas as torres deles ganham'} ${c.tipo}.`, melhora_spires: () => `${c.n > 1 ? `${c.n} torres deles ganham` : 'Uma torre deles ganha'} ${c.tipo}.`,
  constroi: () => `${quemSao(J.ia)} constroem ${c.nome}${c.fortaleza ? ' na fortaleza' : ''}.`, gratis_perto: () => `Você pode construir uma torre básica de graça, a até ${c.n} hexes do seu gate.` })[c.op]());
/** "da Brawnen", "dos Heirs"; e o sujeito para verbo no plural. */
export const deQuem = n => (/^(Brawnen|Narora)$/.test(n) ? 'da ' : 'dos ') + n;
export const quemSao = n => /^(Brawnen|Narora)$/.test(n) ? `As forças da ${n}` : `Os ${n}`;
