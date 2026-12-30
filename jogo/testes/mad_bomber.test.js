// Capítulo 1 dos Heirs, contra a Brawnen: mapa, Siege Storm, Staging Area, architects e os três objetivos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Partida, REVISAO } from '../motor/partida.js';
import { DADOS, joga } from './base.js';
import { vizinhos, nomeHex } from '../motor/mapa.js';

const novo = (semente = 1, mais = {}) => new Partida(DADOS, { cenario: 'mad_bomber', semente, revisao: REVISAO, ...mais });
const mesa = () => { const p = novo(); p.unidades = []; p.marcos = []; p.fila = { eu: [], ia: [] }; p.area.l = []; p.area.solta = false; p.wave = 1; p.vez = 'ia'; p.fase = 'Onslaught'; p.log = []; p.limite = 0; p.gates.eu.vida = 10; for (const s of p.torresIA('Siege Tower')) s.melhorias = ['ataque', 'alcance', 'alcance', 'alcance']; return p; };
const poe = (p, nome, dono, h, x = {}) => { const u = p.novo(p.porNome.get(nome).id, x.lado || 0, dono, { h, ...x }); p.unidades.push(u); return u; };
const roda = (g, resp = () => 0) => { let r = g.next(); while (!r.done) r = g.next(resp(r.value)); return r.value; };
const torre = (p, nome, h, pilha, dono = 'eu') => { const q = p.porNome.get(nome); return roda(p.poeSpire(q.id, q.lados.findIndex(f => f.nome === nome), h, dono, pilha)); };
const acaba = f => { try { f(); } catch { /* FIM */ } }, diz = (p, r) => p.log.some(l => r.test(l.t));
const passa = q => Math.max(0, q.opcoes.findIndex(o => o.passa));

test('mapa do livro: torres sobre wells, caminho ligando os gates, Staging Area no lugar', () => {
  const p = novo(); for (const [n, s] of Object.entries(p.cen.spires)) assert(p.hexes.get(s.onde).well, n); assert(p.caminhoLiga(new Map())); assert(p.hexes.has(p.cen.staging)); assert.equal(p.gates.eu.vida <= 10, true); assert.equal(p.darb.fora, true);
  for (const h of p.hexes.keys()) assert.match(nomeHex(h), /^[A-Z]\d+$/); assert.equal(nomeHex(p.cen.staging), 'N40');
  const q = mesa(), b = poe(q, 'Battleborn', 'ia', q.cen.staging, { lado: 1 }); assert.equal(q.hexes.get(b.h).t, 3, 'montanha, como no livro'); roda(q.moveMinion(b)); assert.equal(q.hexes.get(b.h).t, 0, 'sai para o caminho');
});
test('Siege Storm: atira na torre da fortaleza; sem ela, no gate, e perde a melhoria de baixo', () => {
  const p = mesa(); p.dados_ = () => ({ l: [1], n: 1 }); const antes = p.torresIA('Siege Tower').map(s => s.melhorias.length); roda(p.tempestade()); assert.equal(p.gates.eu.vida, 7); assert.deepEqual(p.torresIA('Siege Tower').map(s => s.melhorias.length), antes.map(n => n - 1));
  const q = mesa(), w = q.wells('eu').find(h => q.hexes.get(h).g === 'feu'), s = torre(q, 'High Rise', w, ['ataque', 'alcance', 'ataque', 'ataque', 'ataque']); q.dados_ = () => ({ l: [1], n: 1 }); roda(q.tempestade()); assert(s.melhorias.length < 5); assert(q.gates.eu.vida >= 8);
  const g = mesa(); torre(g, 'High Rise', g.wells('eu').find(h => g.hexes.get(h).g === 'feu'), ['ataque', 'alcance']); g.dados_ = () => ({ l: [1], n: 1 }); roda(g.razeIA(g.torresIA('Siege Tower')[0], g.minhasSpires())); assert.equal(g.gates.eu.vida, 9, 'no turno, o gate vem primeiro');
  const f = mesa(); f.gates.eu.vida = 2; f.dados_ = () => ({ l: [2], n: 2 }); acaba(() => roda(f.tempestade())); assert.equal(f.fim.venceu, false);
});
test('Staging Area: o primeiro espera fora de jogo, o segundo solta os dois, um por turno', () => {
  const p = mesa(), h = p.cen.staging; p.posta('Battleborn*'); assert.equal(p.unidades.length, 0); assert(!p.livre(h)); assert(!p.area.solta); p.saiDaArea(); assert.equal(p.unidades.length, 0); p.posta('Battleborn*'); assert(p.area.solta); assert.equal(p.noBarracks(p.porNome.get('Battleborn').id), 1);
  assert.doesNotThrow(() => p.confereWave(), 'quem está para sair segura a wave'); p.saiDaArea(); assert.equal(p.unidades.length, 1); assert.equal(p.unidades[0].h, h); p.saiDaArea(); assert.equal(p.unidades.length, 1, 'o hex está ocupado'); p.unidades[0].h = p.gate('ia'); p.saiDaArea(); assert.equal(p.unidades.length, 2); assert(!p.area.solta);
});
test('Glidebomb que derruba torre: o elfinkaze sai do jogo, entra um architect, e duas valem um objetivo', () => {
  const p = mesa(); p.vez = 'eu'; const e0 = p.porNome.get('Elfinkaze').id, t = p.torresIA(); const bomba = s => { s.melhorias = ['ataque']; const v = vizinhos(s.h).find(h => p.hexes.get(h)?.t >= 0 && p.livre(h)), e = poe(p, 'Elfinkaze', 'eu', v, { roost: 1 }); roda(p.explode(e)); };
  bomba(t[3]); assert(t[3].fora); assert.equal(p.noBarracks(e0), 2); assert.deepEqual(p.fila.ia.map(u => p.nome(u)), ['Architect']); assert(!p.cumpridos.has('bomba')); bomba(t[4]); assert(p.cumpridos.has('bomba')); assert.equal(p.fila.ia.length, 2); assert.equal(p.noBarracks(e0), 1);
});
test('gate derrubado por Glidebomb vale; derrubado a golpes, não', () => {
  const p = mesa(); p.vez = 'eu'; p.gates.ia.vida = 2; const h = vizinhos(p.gate('ia')).find(h => p.hexes.get(h)?.t >= 0), e = poe(p, 'Elfinkaze', 'eu', h, { roost: 1 }); acaba(() => roda(p.explode(e))); assert(p.fim.venceu); assert.equal(p.fim.renown, 1);
  const q = mesa(); q.vez = 'eu'; q.gates.ia.vida = 1; acaba(() => roda(q.atacaGate(poe(q, 'Joust', 'eu', h), 'ia'))); assert.equal(q.fim.venceu, false);
});
test('uma torre heir em cada ilha, ao mesmo tempo', () => {
  const p = mesa(); p.spires = []; const l = p.cen.ilhas.map(i => p.wells('eu').find(h => p.hexes.get(h).g === 'i' + i.n)); assert(l.every(Boolean)); l.forEach((h, i) => { assert(!p.cumpridos.has('ilhas')); assert.equal(p.ilhasSem().length, 4 - i); torre(p, i % 2 ? 'Refuge' : 'High Rise', h, ['ataque', 'alcance']); }); assert(p.cumpridos.has('ilhas'));
});
test('o architect inimigo constrói ao lado de um well e volta ao barracks, se sobrar ficha de torre', () => {
  const cheio = mesa(); assert.equal(cheio.noBarracks(cheio.pecaFaccao('Dispatch Platform').id), 0, 'as quatro fichas começam no mapa');
  const p = mesa(); p.spires = p.spires.filter(s => s !== p.torresIA('Siege Tower')[0]); const w = p.wells('ia').find(h => !p.hexes.get(h).g.startsWith('f') && vizinhos(h).some(v => p.hexes.get(v)?.t === 0 && p.livre(v))), a = poe(p, 'Architect', 'ia', vizinhos(w).find(v => p.hexes.get(v)?.t === 0 && p.livre(v))); roda(p.builderIA(a), q => Math.max(0, q.opcoes.findIndex(o => o.hex === w))); assert(a.fora); const s = p.spireEm(w); assert.equal(s.dono, 'ia'); assert.equal(p.nome(s), 'Dispatch Platform');
});
test('avanços da Brawnen no gate, e as torres deixadas na campanha dela', () => {
  const p = mesa(); assert.deepEqual([p.forcaDoGate('ia', true), p.forcaDoGate('ia', false)], [1, 1]); p.avancosIA.add('Stronghold2'); assert.deepEqual([p.forcaDoGate('ia', true), p.forcaDoGate('ia', false)], [1, 3]); p.avancosIA.add('Stronghold3'); assert.equal(p.forcaDoGate('ia', true), 3); assert.equal(p.forcaDoGate('eu', true), 1);
  const q = novo(1, { leva: { torres: { B: ['ataque', 'ataque'] } } }); assert(diz(q, /N37|M37|L37|H37|C37|é a que você deixou lá/)); assert(q.log.some(l => /com 2 alcances a mais/.test(l.t)));
});
test('partidas inteiras no Mad Bomber terminam e se refazem iguais', () => {
  for (let s = 1; s <= 40; s++) { const leva = s % 3 ? undefined : { torres: { A: ['ataque', 'fortificação'], C: ['ataque'] } }, p = joga(novo(s, { leva }), s * 53, q => { if (s % 2) q.gates.eu.vida = 20; }); if (s % 2) continue; const q = new Partida(DADOS, p.config, p.respostas); assert.deepEqual(q.fim, p.fim); assert.equal(q.log.length, p.log.length); }
});
