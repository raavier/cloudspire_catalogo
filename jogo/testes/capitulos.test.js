// Capítulos 3 e 4 da Brawnen: mapa, waves e as regras que só aparecem neles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Partida, REVISAO } from '../motor/partida.js';
import { DADOS, joga } from './base.js';
import { vizinhos, gira, nomeHex } from '../motor/mapa.js';

const novo = (cenario, semente = 1, renown = 1, usa = []) => new Partida(DADOS, { cenario, semente, revisao: REVISAO, renown, vantagens: { compra: null, usa } });
const mesa = (c, renown = 1, usa) => { const p = novo(c, 1, renown, usa); p.unidades = []; p.marcos = []; p.fila = { eu: [], ia: [] }; p.wave = 1; p.vez = 'ia'; p.log = []; p.limite = 0; p.proibida = null; p.semMercado = false; return p; };
const acha = (p, n) => p.porNome.get(n) || p.dados.pecas.find(x => x.lados[0].nome === n);
const poe = (p, nome, dono, h, x = {}) => { const u = p.novo(acha(p, nome).id, x.lado || 0, dono, { h, ...x }); p.unidades.push(u); return u; };
const roda = (g, resp = () => 0) => { let r = g.next(); while (!r.done) { const a = resp(r.value), i = typeof a === 'string' ? r.value.opcoes.findIndex(o => o.texto.startsWith(a)) : a; assert(i >= 0, `${a} não está em ${r.value.opcoes.map(o => o.texto)}`); r = g.next(i); } return r.value; };
const torre = (p, nome, h, pilha, dono = 'eu') => { const q = acha(p, nome); return roda(p.poeSpire(q.id, q.lados.findIndex(f => f.nome === nome), h, dono, pilha)); };
const acaba = f => { try { f(); } catch { /* FIM */ } }, terreno = (p, h) => { const y = p.hexes.get(h); return y && (y.t < 0 ? 'g' : 'cpfma'[y.t]) + (y.well ? '*' : ''); };
const diz = (p, r) => p.log.some(l => r.test(l.t));

test('girar deslocamentos: seis sextos voltam ao começo', () => { assert.deepEqual(gira(0, -2, 1), [1, -1]); assert.deepEqual(gira(0, -2, 3).map(x => x + 0), [0, 2]); assert.deepEqual(gira(3, -5, 6), [3, -5]); });

// ---- capítulo 3
test('cap. 3: mapa do livro, gate com 15 de vida e earthscapes que saem pelo dado', () => {
  const vistos = new Set(); for (let s = 1; s <= 25; s++) {
    const p = novo('escalation', s), t = p.log[0].t, [, a, b] = /earthscapes (\d+) e (\d+)/.exec(t); vistos.add(a + b); assert.equal(p.gates.ia.vida, 15); assert.equal(p.gates.eu.vida, 10);
    assert.deepEqual(p.spires.map(x => [x.h, x.melhorias.join()]), ['6,0', '0,2', '3,3'].map(h => [h, 'ataque,ataque,alcance,fortificação'])); for (const x of p.spires) assert(p.hexes.get(x.h).well);
    assert.equal(p.camadas.length, 1); assert.equal(p.baralhoTerras.length, 7, 'os dois tirados vão para o market'); assert(p.caminhoLiga(new Map()));
    assert.equal(terreno(p, '0,2'), a === '15' || b === '15' ? 'm*' : 'p*'); assert.equal(terreno(p, '3,5'), a === '10' ? 'c' : 'm*'); assert.equal(terreno(p, '7,5'), b === '16' ? 'm' : 'f*');
  } assert.deepEqual([...vistos].sort(), ['1015', '1016', '1516']);
});
test('cap. 3: Wyvankaye só é ferida por mercenários, e pode ser empurrada', () => {
  const p = mesa('escalation'), w = poe(p, 'Wyvankaye', 'ia', '2,8', { lado: 1, vida: 4 }), a = poe(p, 'Awsh', 'eu', '2,10', { melhorias: ['ataque', 'ataque', 'ataque', 'ataque'] }); p.darb = w; p.vez = 'eu';
  assert.equal(p.reduz(w, 5, a), 0); roda(p.fere(w, 3, { lado: 'eu', u: a })); assert.equal(w.vida, 4); assert(diz(p, /não sofre dano: Peaceful/)); assert(p.deslocavel(a, w)); assert.equal(p.previsao(w, 1, a).cai, false);
  const m = poe(p, 'Elite Duelist', 'eu', '1,9'); assert(p.merc(m)); assert(p.reduz(w, 3, m) > 0); roda(p.fere(w, 9, { lado: 'eu', u: m }), () => 0); assert(w.fora); assert(p.cumpridos.has('heroi')); assert(!p.fim, 'o cenário continua');
});
test("cap. 3: Yrtel's Will tira os ataques da torre; Yrtel's Way devolve o minion; cada uma vira a ficha", () => {
  const p = mesa('escalation'); p.spires = []; const w = poe(p, 'Wyvankaye', 'ia', '2,8', { lado: 1, vida: 4 }), s = torre(p, 'Dispatch Platform', vizinhos('2,8').find(h => p.hexes.get(h)?.t >= 0), ['ataque', 'alcance', 'ataque']); p.darb = w;
  roda(p.yrtel(w)); assert.deepEqual(s.melhorias, ['alcance']); assert.equal(w.lado, 0); assert.equal(w.vida, 4);
  const b = poe(p, 'Battleborn', 'eu', vizinhos('2,8').filter(h => p.hexes.get(h)?.t >= 0)[1], { vida: 4 }), n = p.noBarracks(b.peca); roda(p.yrtel(w)); assert(b.fora); assert.equal(p.noBarracks(b.peca), n + 1, 'volta ao barracks'); assert(!diz(p, /é derrotad/)); assert.equal(w.lado, 1);
  s.melhorias.push('ataque'); roda(p.yrtel(w)); assert.equal(w.lado, 1, 'cada talento uma vez por turno'); w.fez = null; s.melhorias = ['ataque']; roda(p.yrtel(w)); assert(s.fora, 'sem melhorias, a torre cai');
});
test('cap. 3: a marca de Wyvankaye depende do lado; sem ninguém, é o gate', () => {
  const p = mesa('escalation'); p.spires = []; const w = poe(p, 'Wyvankaye', 'ia', '3,1', { lado: 1, vida: 4 }); p.darb = w; assert.equal(roda(p.marcaHeroi(w)), p.gate('eu')); const s = torre(p, 'Dispatch Platform', '1,7', ['alcance']); assert.equal(roda(p.marcaHeroi(w)), p.gate('eu')); s.melhorias.push('ataque'); assert.equal(roda(p.marcaHeroi(w)), '1,7');
  w.lado = 0; const f = poe(p, 'Battleborn', 'eu', '2,8', { vida: 5 }); assert.equal(roda(p.marcaHeroi(w)), p.gate('eu'), 'tem mais vida que ela'); f.vida = 3; assert.equal(roda(p.marcaHeroi(w)), '2,8');
});
test('cap. 3: siege tower sem limite; Raze no gate só no fim, uma vez por torre', () => {
  const p = mesa('escalation'); p.spires = []; const h = ['3,3', '6,0', '0,2'], t = h.map(x => torre(p, 'Siege Tower', x, ['ataque', 'alcance', 'alcance', 'alcance', 'alcance', 'ataque'])); assert.equal(p.capacidade(t[0]), 99); assert(!p.alvosRaze(t[0]).some(a => a.gate)); assert.equal(p.noAlcance().length, 3);
  p.wave = 5; p.gates.ia.vida = 15; p.dados_ = () => ({ l: [2, 2], n: 4 }); roda(p.razeFinal()); assert.equal(p.gates.ia.vida, 3); assert(t.every(x => x.melhorias.length === 5)); assert(p.cumpridos.has('alcance')); assert.deepEqual(p.valendo(true).map(o => o.op), ['alcance']);
  p.gates.ia.vida = 4; acaba(() => roda(p.razeFinal())); assert(p.fim.venceu); assert.equal(p.fim.renown, 2);
  const q = mesa('escalation'); q.wave = 3; q.gates.ia.vida = 0; acaba(() => q.confereGates()); assert.equal(q.fim.venceu, false, 'gate derrubado por unidades não cumpre o objetivo');
});
test('cap. 3: avanços dos Grovetenders e os três resultados do evento', () => {
  const p = mesa('escalation'); assert.equal(p.forcaDoGate('ia', true), 1); roda(p.construcao(1), () => 'Encerrar'); assert.equal(p.forcaDoGate('ia', true), 2); assert.equal(p.forcaDoGate('eu', true), 1);
  const s = p.spires[0]; p.rola = () => '0'; assert.equal(p.dados_(s).n, 0); p.avancosIA.add('Sharpener2'); assert.deepEqual(p.dados_(s), { l: [1, 1], n: 2 }); const m = torre(p, 'Dispatch Platform', '1,7', ['ataque', 'alcance']); assert.equal(p.dados_(m).n, 0, 'só vale para as deles');
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(d => p.oEvento(d).op), ['sem_market', 'sem_market', 'sem_market', 'melhora_spires', 'melhora_spires', 'converte']); p.wave = 2;
  p.d6 = () => 2; roda(p.evento()); assert(p.semMercado); p.source = 9; const g = p.mercado(1); assert(g.next().done, 'não pergunta nada'); p.d6 = () => 6; roda(p.evento()); assert.equal(m.dono, 'ia'); assert.equal(p.nome(m), 'Shrubbery'); assert.deepEqual(m.melhorias, ['ataque', 'alcance']);
  const antes = p.spires.length; roda(p.construcao(2), q => q.opcoes.some(o => o.passa) ? q.opcoes.findIndex(o => o.passa) : 0); assert.equal(p.spires.length, antes + 1); assert(vizinhos(p.gate('ia')).includes(p.spires.at(-1).h));
});

// ---- capítulo 4
test('cap. 4: mapa do livro, com a sua fortaleza girada', () => {
  const p = novo('annihilation'); assert.deepEqual(p.spires.map(s => [s.h, p.face(s).nome, s.melhorias.join()]), [['8,-10', 'Minaret'], ['5,-7', 'Regal Lookout'], ['2,-10', 'Minaret'], ['7,-1', 'Refuge']].map(x => [...x, 'ataque,fortificação'])); for (const s of p.spires) assert.equal(terreno(p, s.h), 'f*');
  assert.deepEqual([...p.hexes].filter(([, x]) => x.g === 'feu').map(x => x[0]).sort(), ['2,12', '2,14', '3,11']); assert.equal(terreno(p, '1,11'), 'c', 'o hex em frente ao gate'); assert(p.caminhoLiga(new Map())); assert(p.noCorpo('4,14')); assert(!p.noCorpo('1,11')); assert(!p.noCorpo('2,10'));
});
test('cap. 4: o cerco pede 1 torre mais o renown do capítulo 3, e o fim leva as torres adiante', () => {
  const p = mesa('annihilation', 2); assert.match(p.cen.objetivos[0].texto, /^Ter 3 siege/); p.spires = []; const l = ['8,-10', '5,-7', '2,-10'].map((h, i) => torre(p, 'Siege Tower', h, ['ataque', ...Array(i + 1).fill('alcance')])); assert.equal(p.noCerco(4).length, 3);
  const a = poe(p, 'Awsh', 'eu', '5,-9'); acaba(() => p.rende(a)); assert(p.fim.venceu); assert.equal(p.fim.renown, 2, 'cerco e rendição'); assert.deepEqual(p.fim.leva.torres, { A: l[0].melhorias, B: l[1].melhorias, C: l[2].melhorias });
  const q = mesa('annihilation', 3); q.spires = []; torre(q, 'Siege Tower', '5,-7', ['ataque']); acaba(() => q.rende(poe(q, 'Awsh', 'eu', '5,-9'))); assert.equal(q.fim.renown, 1); assert.equal(q.fim.leva, undefined); assert.equal(q.wave, 1, 'na hora');
  const r = mesa('annihilation'); r.rende(poe(r, 'Kram the Mighty', 'eu', '5,-9')); r.rende(poe(r, 'Awsh', 'eu', '5,-5')); assert(!r.fim);
});
test('cap. 4: Awsh derrotado perde; minion derrotado não volta ao barracks; todas as torres valem um objetivo', () => {
  const p = mesa('annihilation'), b = poe(p, 'Aegis', 'eu', '1,9'), n = p.noBarracks(b.peca); roda(p.fere(b, 9, { lado: 'ia' })); assert.equal(p.noBarracks(b.peca), n, 'saiu do jogo'); roda(p.fere(poe(p, 'Kram the Mighty', 'eu', '1,9'), 99, { lado: 'ia' })); assert(!p.fim);
  for (const s of [...p.spires]) while (!s.fora) roda(p.tiraMelhoria(s, { lado: 'eu' })); assert(p.cumpridos.has('todas_spires')); acaba(() => roda(p.fere(poe(p, 'Awsh', 'eu', '1,9'), 99, { lado: 'ia' }))); assert.equal(p.fim.venceu, false);
});
test('cap. 4: evento proíbe um minion; Hired Protection o libera', () => {
  const ops = (p, w) => p.preparo(w).next().value.opcoes.map(o => o.texto).join('|'); for (const [d, nome] of [[1, 'Battleborn'], [4, 'Dispatch'], [6, 'Aegis']]) { const p = mesa('annihilation'); p.d6 = () => d; assert.match(ops(p, 1), new RegExp(nome)); roda(p.evento()); assert.doesNotMatch(ops(p, 1), new RegExp(nome)); }
  const h = novo('annihilation', 1, 1, ['hired']); assert.match(h.pedido.texto, /^Hired Protection/); h.responder(h.pedido.opcoes.findIndex(o => o.texto === 'Aegis')); assert.equal(h.protegida, 'Aegis'); h.proibida = null; h.d6 = () => 6; roda(h.evento()); assert.equal(h.proibida, null); h.d6 = () => 1; roda(h.evento()); assert.equal(h.proibida, 'Battleborn');
});
test('cap. 4: a torre de graça da wave 1 vai a até 5 hexes do gate, fora do caminho, uma vez', () => {
  const p = mesa('annihilation'); let vezes = 0; roda(p.construcao(0), q => { const i = q.opcoes.findIndex(o => /de graça, a até 5/.test(o.texto)); if (/^Fase Build/.test(q.texto)) { if (i >= 0) { vezes++; return i; } return q.opcoes.findIndex(o => o.passa); } if (/^Em qual hex/.test(q.texto)) for (const o of q.opcoes.filter(o => o.hex)) { const x = p.hexes.get(o.hex); assert(x.t !== 0 && o.hex !== p.gate('eu')); assert(p.dist(p.gate('eu'), o.hex) <= 5); } return 0; });
  assert.equal(vezes, 1); assert.equal(p.minhasSpires().length, 1); assert.equal(p.source, 3, 'não gasta nada'); assert(p.avancosIA.has('Stables1')); assert.equal(p.novo(acha(p, 'Harrier').id, 1, 'ia').vida, 3); assert.equal(DADOS.pecas.find(x => x.lados[0].nome === 'Harrier').lados[1].vida, 2, 'os dados não mudam');
});
test('cap. 4: melhorias em todas as torres, minarets na fortaleza, mercenário comprado e guardado, dado joust', () => {
  const p = mesa('annihilation'), passa = q => Math.max(0, q.opcoes.findIndex(o => o.passa)); roda(p.construcao(1), passa); assert(p.spires.every(s => s.melhorias.join() === 'ataque,fortificação,alcance'));
  roda(p.construcao(2), passa); const f = p.spires.filter(s => vizinhos(p.gate('ia')).includes(s.h)); assert.equal(f.length, 1, 'só resta 1 minaret no barracks'); assert.equal(p.face(f[0]).nome, 'Minaret');
  p.oferta = [acha(p, 'Elite Duelist').id]; roda(p.compraIA(['minion'], true)); assert.equal(p.mercIA, null); assert(diz(p, /não entra em jogo/));
  p.avancosIA.add('Stables3'); for (const [face, vida, atq] of [['+2 vida', 5, 2], ['+1 ataque', 3, 3], ['sem efeito', 3, 2]]) { p.fila.ia = []; p.unidades = []; p.rola = () => face; p.preparoIA(3); const u = p.fila.ia[1]; assert.equal(p.nome(u), 'Joust'); assert.deepEqual([u.vida, p.ataque(u)], [vida, atq]); p.sai(u); assert.deepEqual([u.vida, p.ataque(u)], [vida, atq], 'o de baixo também'); assert.equal(p.fila.ia[0].vida, 2); }
});
test('cap. 4: o elfinkaze anda com o humminger, sai para explodir e cai no hex se ele morrer', () => {
  const p = mesa('annihilation'); p.spires = []; const u = p.novo(acha(p, 'Humminger').id, 0, 'ia'); p.fila.ia = [u]; roda(p.moveMinion(u)); const e = p.unidades.find(x => x.sobre === u.id); assert(e.poleiro); assert.equal(e.h, u.h); assert.equal(p.movimento(e), 2); u.moveu = false; const antes = u.h; roda(p.moveMinion(u)); assert.notEqual(u.h, antes); assert.equal(e.h, u.h);
  assert(!p.destinosElfin(e).length); const perto = p.caminhos(e, 3).find(c => c.passos === 3).fim, k = poe(p, 'Kram the Mighty', 'eu', perto), v = k.vida; roda(p.moveElfin(e)); assert(e.fora); assert.equal(k.vida, v - 2);
  p.pousaElfins(); const g = p.unidades.find(x => x.sobre === u.id); roda(p.fere(u, 9, { lado: 'eu' })); assert(u.fora); assert(!g.poleiro && !g.sobre && g.h);
});
test('cap. 4: Jaelana vai a quem estiver mais perto, unidade ou torre, e ganha fortificação', () => {
  const p = mesa('annihilation'); p.spires = []; const j = poe(p, 'Jaelana Nestor', 'ia', '5,-9', { lado: 1 }); p.darb = j; const s = torre(p, 'Dispatch Platform', '2,4', ['ataque']); assert.equal(roda(p.marcaHeroi(j)), '2,4'); poe(p, 'Aegis', 'eu', '5,-3'); assert.equal(roda(p.marcaHeroi(j)), '5,-3'); for (let i = 0; i < 4; i++) roda(p.sobeNivel(j)); assert.deepEqual(j.melhorias, Array(4).fill('fortificação')); assert(s);
});
test('ficha empurrada sem vizinho livre vai ao hex livre mais próximo', () => {
  const p = mesa('annihilation'); p.spires = []; const x = poe(p, 'Royal Talon', 'ia', '5,-5'), h = poe(p, 'Humminger', 'ia', '4,-6'), e = poe(p, 'Elfinkaze', 'ia', '5,-5'); for (const v of vizinhos('5,-5')) if (v !== h.h && p.hexes.get(v)?.t >= 0) poe(p, 'Aegis', 'eu', v);
  roda(p.desloca(x, '4,-6', e)); assert.equal(p.unidades.filter(u => u.h === x.h).length, 1); assert.equal(p.dist('5,-5', x.h), 2);
});
test('partidas inteiras ao acaso nos dois capítulos terminam e se refazem iguais', () => {
  for (const c of ['escalation', 'annihilation']) for (let s = 1; s <= 25; s++) {
    const usa = s % 4 ? [] : ['hired', 'plunder'], p = joga(novo(c, s, 1 + s % 3, usa), s * 31, q => { const hs = q.unidades.filter(u => !u.poleiro).map(u => u.h); if (!/deslocado/.test(q.pedido.texto)) assert.equal(new Set(hs).size, hs.length, 'duas unidades no mesmo hex: ' + hs.map(nomeHex)); });
    const q = new Partida(DADOS, p.config, p.respostas); assert.deepEqual(q.fim, p.fim); assert.equal(q.log.length, p.log.length);
  }
});
