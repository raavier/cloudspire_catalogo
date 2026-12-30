// As partidas ficam na conta (cs_partidas/<id>, no Firestore) e, sempre, também no aparelho: sem internet, o jogo segue e envia depois.
// Cada partida é a configuração e a lista de respostas; refazer as respostas refaz a partida em qualquer aparelho.
/* global Conta, S */
import { le } from './tela/util.js';
const COL = 'cs_partidas', FICHAS = 'cs_estatisticas', chave = () => 'cs_partidas:' + S.login, aberta = () => 'cs_partida:' + S.login;
export const ACABOU = ['fim', 'encerrada'];
export const naConta = () => typeof Conta.gravaDoc === 'function';
export const novoId = () => [...crypto.getRandomValues(new Uint8Array(5))].map(x => x.toString(36).padStart(2, '0')).join('');
const iguais = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]), comeca = (a, b) => a.length <= b.length && a.every((x, i) => x === b[i]);
const marca = d => `${d.estado} ${d.respostas.join()}`;

// ---- no aparelho: id → { d, versao, base, mandou, falta }. `base` = as respostas que se sabe que estão na conta.
const mapa = () => le(chave()) || {};
function grava(m) {
  try { localStorage.setItem(chave(), JSON.stringify(m)); }
  catch { for (const [id, a] of Object.entries(m)) if (!a.falta && ACABOU.includes(a.d.estado)) delete m[id]; localStorage.setItem(chave(), JSON.stringify(m)); } // sem espaço: as terminadas estão na conta
}
function muda(id, x) { const m = mapa(); if (m[id]) { Object.assign(m[id], x); grava(m); } }

let situacao = '', ouvinte = () => {}, trocou = () => {}, relogio = 0, indo = null;
/** `f(situacao)`: 'enviando', 'conta' ou 'aparelho'. `g(d)`: uma partida avançou em outro aparelho, e vale a de lá. */
export function ouve(f, g) { ouvinte = f; trocou = g; }
export const agora = () => situacao;
function diz(s) { if (s !== situacao) { situacao = s; ouvinte(s); } }

/** Guarda no aparelho na hora e manda para a conta logo depois. */
export function salva(d) {
  const m = mapa(), a = m[d.id] || { versao: null, base: [] }; m[d.id] = { ...a, d: structuredClone(d), falta: true }; grava(m);
  localStorage.setItem(aberta(), JSON.stringify({ v: 1, id: d.id, config: d.config, respostas: d.respostas, wave: d.wave, quando: d.ts })); if (ACABOU.includes(d.estado)) localStorage.removeItem(aberta());
  if (!naConta()) return diz('aparelho'); diz('enviando'); clearTimeout(relogio); relogio = setTimeout(envia, ACABOU.includes(d.estado) ? 0 : 1500);
}
/** Manda tudo o que falta. Uma falha não perde nada: fica no aparelho e vai na próxima. */
export function envia() {
  clearTimeout(relogio); if (!naConta()) return Promise.resolve();
  return indo ??= (async () => {
    await null; // sem esta espera, com nada a enviar, `indo` seria limpo antes de ser preenchido
    try { for (let n = 0; n < 60; n++) { const id = Object.entries(mapa()).find(([, a]) => a.falta)?.[0]; if (!id) break; await manda(id); } diz('conta'); }
    catch (e) { console.warn('partidas', e.message); diz('aparelho'); }
    finally { indo = null; }
  })();
}
/** O que vale quando a partida mudou na conta desde a última leitura deste aparelho. Lista menor que a base = alguém voltou atrás, e isso vale. */
export function junta(base, minhas, delas, mandou = null) { return iguais(delas, base) || (mandou && iguais(delas, mandou)) || (comeca(base, delas) && comeca(delas, minhas)) ? 'minhas' : 'delas'; }
async function manda(id, n = 0) {
  const a = mapa()[id], d = a.d; let versao;
  if (!n) muda(id, { mandou: d.respostas });
  try { versao = await Conta.gravaDoc(`${COL}/${id}`, { login: S.login, estado: d.estado, ts: d.ts, json: JSON.stringify(d) }, a.versao || null); }
  catch (e) {
    if (e.cod !== 409 || n > 3) throw e;
    const x = await Conta.leDoc(`${COL}/${id}`); if (!x) { muda(id, { versao: null }); return manda(id, n + 1); }
    const dela = JSON.parse(x.json); if (junta(a.base, mapa()[id].d.respostas, dela.respostas, a.mandou) === 'minhas') { muda(id, { versao: x.versao, base: dela.respostas }); return manda(id, n + 1); }
    muda(id, { d: dela, versao: x.versao, base: dela.respostas, mandou: null, falta: false }); return trocou(dela);
  }
  const f = ficha(d); if (f) await Conta.gravaDoc(`${FICHAS}/${id}`, f);
  muda(id, { versao, base: d.respostas, mandou: null, falta: marca(mapa()[id].d) !== marca(d) });
}
/** As minhas partidas, com a mais recente primeiro. Sem conexão, as que estão no aparelho. */
export const noAparelho = () => Object.values(mapa()).map(a => a.d).sort((a, b) => b.ts - a.ts);
export async function lista() {
  if (!naConta()) return noAparelho();
  const l = await Conta.consulta(COL, 'login', S.login), m = mapa(), na = new Set(l.map(x => x.id));
  for (const x of l) { const a = m[x.id], d = JSON.parse(x.json); if (!a?.falta || junta(a.base, a.d.respostas, d.respostas, a.mandou) === 'delas') m[x.id] = { d, versao: x.versao, base: d.respostas, mandou: null, falta: false }; else Object.assign(a, { versao: x.versao, base: d.respostas }); }
  for (const [id, a] of Object.entries(m)) if (!na.has(id) && a.versao && !a.falta) delete m[id];
  grava(m); if (Object.values(m).some(a => a.falta)) envia(); else diz('conta'); return noAparelho();
}
/** A partida que os apps até a versão 10 guardavam sozinha neste aparelho. */
export function migra(monta) {
  const g = le(aberta()); if (!g?.config || !Array.isArray(g.respostas)) return; const a = g.id && mapa()[g.id]; if (a && a.d.ts >= (g.quando || 0)) return;
  try { salva(monta(g)); } catch (e) { console.warn('partida antiga', e.message); localStorage.removeItem(aberta()); }
}

// ---- estatísticas: uma ficha por partida que chegou ao fim, sem as jogadas
export function ficha(d) { return d.estado === 'fim' && d.fim ? { login: S.login, cenario: d.cenario, venceu: d.fim.venceu ? 1 : 0, renown: d.fim.renown, wave: d.wave, escolhas: d.respostas.length, ts: d.ts } : null; }
export const fichas = () => Conta.colecao(FICHAS);
export function soma(l) { const v = l.filter(x => x.venceu); return { partidas: l.length, vitorias: v.length, renown: Math.max(0, ...v.map(x => x.renown)), rapida: v.length ? Math.min(...v.map(x => x.wave)) : null }; }
export function por(l, campo) { const m = new Map(); for (const x of l) m.set(x[campo], [...m.get(x[campo]) || [], x]); return [...m].map(([nome, l]) => ({ nome, ...soma(l) })).sort((a, b) => b.vitorias - a.vitorias || b.partidas - a.partidas || (a.nome < b.nome ? -1 : 1)); }

globalThis.addEventListener?.('online', () => { if (situacao === 'aparelho') envia(); });
globalThis.document?.addEventListener('visibilitychange', () => { if (document.hidden && situacao === 'enviando') envia(); });
