// As partidas na conta, com dois aparelhos e uma conta de mentira (testes/nuvem.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { nuvem } from '../../testes/nuvem.mjs';
import { NOVIDADES } from '../novidades.js';
import { readFileSync } from 'node:fs';

const N = nuvem(), guardas = {}; let quem = 'a';
const aparelho = k => guardas[k] ??= new Map();
globalThis.localStorage = { getItem: k => aparelho(quem).get(k) ?? null, setItem: (k, v) => aparelho(quem).set(k, String(v)), removeItem: k => aparelho(quem).delete(k) };
globalThis.S = { login: 'ana' };
const valor = v => typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }, solta = d => ({ id: d.name.split('/').pop(), versao: d.updateTime, ...Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, v.stringValue ?? +v.integerValue])) });
const pede = (rota, corpo) => { const r = N.atende('https://firestore.googleapis.com/v1/projects/x/databases/(default)/documents' + rota, corpo ? 'POST' : 'GET', corpo && JSON.stringify(corpo)); if (r.status !== 200) throw Object.assign(new Error('erro ' + r.status), { cod: r.status }); return r.o; };
globalThis.Conta = {
  leDoc: async c => { try { return solta(pede('/' + c)); } catch (e) { if (e.cod === 404) return null; throw e; } }, colecao: async c => pede('/' + c).documents.map(solta),
  consulta: async (c, k, v) => pede(':runQuery', { structuredQuery: { from: [{ collectionId: c }], where: { fieldFilter: { field: { fieldPath: k }, value: valor(v) } } } }).filter(x => x.document).map(x => solta(x.document)),
  gravaDoc: async (c, o, versao) => pede(':commit', { writes: [{ update: { name: 'x/documents/' + c, fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, valor(v)])) }, ...(versao === undefined ? {} : { currentDocument: versao ? { updateTime: versao } : { exists: false } }) }] }).writeResults[0].updateTime,
};
const O = await import('../online.js'); const trocas = []; O.ouve(() => {}, d => trocas.push(d.respostas.join('')));
let ts = 1; const d = (id, r, x = {}) => ({ v: 1, id, cenario: 'ignition', config: { semente: 1 }, respostas: r, wave: 1, criada: 1, ts: ts++, estado: 'jogando', fim: null, ...x });
const la = id => JSON.parse(N.valor('cs_partidas/' + id, 'json')).respostas.join(''), aqui = id => O.noAparelho().find(x => x.id === id)?.respostas.join('');

test('guarda no aparelho e na conta; outro aparelho continua', async () => {
  quem = 'a'; O.salva(d('p1', [0, 1])); assert.equal(aqui('p1'), '01'); await O.envia(); assert.equal(la('p1'), '01'); assert.equal(O.agora(), 'conta');
  quem = 'b'; assert.deepEqual((await O.lista()).map(x => x.id), ['p1']); O.salva(d('p1', [0, 1, 2])); await O.envia(); assert.equal(la('p1'), '012');
});
test('quem ficou para trás recebe a do outro aparelho; voltar atrás vale', async () => {
  quem = 'a'; O.salva(d('p1', [0, 1, 5])); await O.envia(); assert.equal(la('p1'), '012'); assert.equal(aqui('p1'), '012'); assert.deepEqual(trocas, ['012']);
  O.salva(d('p1', [0, 1])); await O.envia(); assert.equal(la('p1'), '01');
});
test('sem conexão nada se perde, e vai depois', async () => {
  quem = 'a'; N.cai(true); O.salva(d('p1', [0, 1, 7])); O.salva(d('p2', [3])); await O.envia(); assert.equal(O.agora(), 'aparelho'); assert.equal(aqui('p2'), '3'); await assert.rejects(O.lista());
  N.cai(false); await O.lista(); await O.envia(); assert.equal(la('p1'), '017'); assert.equal(la('p2'), '3'); assert.equal(O.agora(), 'conta');
});
test('a jogada feita enquanto a anterior era enviada também vai', async () => { quem = 'a'; O.salva(d('p2', [3, 4])); const e = O.envia(); O.salva(d('p2', [3, 4, 5])); await e; await O.envia(); assert.equal(la('p2'), '345'); });
test('partida que acaba vira estatística; a abandonada não', async () => {
  quem = 'a'; O.salva(d('p1', [0, 1, 7, 8], { estado: 'fim', wave: 3, fim: { venceu: true, renown: 1, texto: '' } })); O.salva(d('p2', [3], { estado: 'encerrada' })); await O.envia(); const l = await O.fichas(); assert.equal(l.length, 1);
  assert.deepEqual(O.soma(l), { partidas: 1, vitorias: 1, renown: 1, rapida: 3 }); assert.equal(O.por([...l, { login: 'bia', cenario: 'ignition', venceu: 0, renown: 0, wave: 2 }], 'login')[0].nome, 'ana');
});
test('a partida dos apps antigos entra uma vez só', () => {
  quem = 'c'; const monta = g => d(g.id || 'velha', g.respostas, { ts: g.quando }); localStorage.setItem('cs_partida:ana', JSON.stringify({ v: 1, config: {}, respostas: [1, 2], quando: 5 }));
  O.migra(monta); O.migra(monta); assert.deepEqual(O.noAparelho().map(x => x.id), ['velha']);
});
test('a primeira novidade é a da versão do app', () => assert.equal(NOVIDADES[0].v, +/jogo\.js\?v=(\d+)/.exec(readFileSync(new URL('../index.html', import.meta.url), 'utf8'))[1]));
