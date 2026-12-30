import test from 'node:test';
import assert from 'node:assert/strict';
import { nova, joga, DADOS } from './base.js';
import { Partida } from '../motor/partida.js';
import { vizinhos } from '../motor/mapa.js';
import { doNovo } from '../tela/cenas.js';
import { FIM, WAVE } from '../motor/nucleo.js';

/** Mesa vazia para montar uma situação: sem unidades, spires nem landmarks. */
function mesa() { const p = nova(1); p.unidades = []; p.spires = []; p.marcos = []; p.fila = { eu: [], ia: [] }; p.log = []; p.vez = 'eu'; p.wave = 1; return p; }
const id = (p, n) => p.pecaFaccao(n)?.id ?? DADOS.pecas.find(x => x.lados[0].nome === n).id;
function poe(p, n, dono, h, x = {}) { const u = p.novo(id(p, n), x.lado ?? 0, dono, { h, ...x }); p.unidades.push(u); return u; }
function torre(p, n, dono, h, melhorias) { const q = p.pecaFaccao(n), s = { spire: true, peca: q.id, lado: q.lados.findIndex(f => f.nome === n), dono, h, melhorias, usou: {} }; p.spires.push(s); return s; }
/** Roda um gerador do motor respondendo com `resp(pedido)` (texto ou índice; padrão: a primeira opção). */
function roda(g, resp = () => 0) { const pedidos = []; let r = g.next(); while (!r.done) { pedidos.push(r.value); const q = resp(r.value), i = typeof q === 'number' ? q : r.value.opcoes.findIndex(o => o.texto.includes(q)); assert(i >= 0, `sem "${q}" em ${r.value.opcoes.map(o => o.texto)}`); r = g.next(i); } return pedidos; }
const dado = (p, ...l) => { p.rola = () => { assert(l.length, 'dado a mais'); return l.shift(); }; };

test('o mapa é o da página 35', () => {
  const p = nova(1), t = h => p.hexes.get(h);
  assert.equal(p.hexes.size, 4 * 13 + 6);
  assert.deepEqual([t('5,-2').t, t('4,-3').t, t('6,-3').t], [4, 1, 0], 'em volta do gate dos Heirs: água, planície, caminho');
  assert.deepEqual([t('3,14').t, t('2,15').t, t('4,15').t], [0, 2, 3], 'em volta do gate da Brawnen: caminho, floresta, montanha');
  for (const h of ['6,7', '3,4', '4,-1', '5,2']) assert(t(h).well, h);
  assert(p.caminhoLiga(new Map())); assert.equal(vizinhos(p.gate('ia')).filter(h => t(h)?.t >= 0).length, 3);
});
test('set-up: 4 spires, Kram, 3 landmarks com pântano perto de cada gate', () => {
  for (let s = 1; s < 30; s++) {
    const p = nova(s); assert.equal(p.spires.length, 4); assert.equal(p.unidades[0].vida, 5); assert.equal(p.marcos.length, 3);
    for (const h of ['4,13', '2,7']) assert.equal(p.peca(p.marcos.find(m => m.h === h).peca).terreno_landmark, 'pântano');
    assert.notEqual(p.peca(p.marcos.find(m => m.h === '2,9').peca).terreno_landmark, undefined);
  }
});
test('mesma semente e mesmas respostas dão a mesma partida; desfazer volta um passo', () => {
  const p = joga(nova(5), 99), q = nova(5, p.respostas); assert.deepEqual(q.log, p.log); assert.deepEqual(q.fim, p.fim);
  const r = nova(5), antes = r.pedido.texto + r.log.length, n = r.respostas.length; r.responder(0);
  if (r.podeDesfazer) { r.desfazer(); assert.equal(r.pedido.texto + r.log.length, antes); assert.equal(r.respostas.length, n); }
});
test('partidas ao acaso acabam e guardam uma ficha por hex', () => {
  for (let i = 1; i <= 60; i++) {
    const p = joga(nova(i), i * 13 + 5, p => {
      p.gates.eu.vida = 10; p.source = Math.max(p.source, 12); for (const u of p.unidades) if (u.dono === 'eu' && p.heroi(u)) u.vida = 40;
      if (/deslocado/.test(p.pedido.texto)) return; const l = [...p.unidades.filter(u => !u.poleiro), ...p.spires].map(x => x.h); assert.equal(new Set(l).size, l.length);
      for (const o of p.pedido.opcoes) assert.doesNotMatch(o.texto, /undefined|NaN|null/);
    }); assert(p.fim.texto);
  }
});

test('minion usa todo o movimento se progride; se não dá, usa menos', () => {
  const p = mesa(), u = poe(p, 'Battleborn', 'eu', '3,14'), D = p.ateMarca(u, p.gate('ia'));
  let r = p.destinosMinion(u); assert(r.deve); assert(r.l.every(c => c.passos === 2 && D(c.fim) < D(u.h)));
  for (const c of r.l) poe(p, 'Harrier', 'ia', c.fim); r = p.destinosMinion(u); assert(r.deve); assert(r.l.every(c => c.passos === 1));
});
test('minion não atravessa inimigo e conta a distância através dele, mas não de landmark', () => {
  const p = mesa(), u = poe(p, 'Battleborn', 'eu', '3,14'), d = p.ateMarca(u, p.gate('ia'))(u.h); poe(p, 'Harrier', 'ia', '3,12'); assert.equal(p.ateMarca(u, p.gate('ia'))(u.h), d);
  assert.equal(p.destinosMinion(u).l.length, 0); p.unidades[1].dono = 'neutro'; assert.equal(p.ateMarca(u, p.gate('ia'))(u.h), Infinity);
});
test('minion desloca o herói amigo, que troca de lugar', () => {
  const p = mesa(), u = poe(p, 'Battleborn', 'eu', '3,14'), k = poe(p, 'Kram the Mighty', 'eu', '3,12'); roda(p.moveMinions('eu')); assert.equal(k.h, '3,14'); assert.notEqual(u.h, '3,14');
});
test('da IA, só vale o maior progresso; o herói dela para onde progride mais', () => {
  const p = mesa(), u = poe(p, 'Harrier', 'ia', '6,-3', { lado: 1 }), D = p.ateMarca(u, p.gate('eu')), r = p.destinosMinion(u); assert.equal(new Set(r.l.map(c => D(c.fim))).size, 1); assert(r.l.every(c => D(c.fim) === D(u.h) - 4));
  const d = poe(p, 'Darb', 'ia', '5,0', { lado: 1 }); poe(p, 'Kram the Mighty', 'eu', '5,6'); assert.equal(p.marcaDe(d), '5,6'); roda(p.moveHeroiIA(d)); assert.equal(p.dist(d.h, '5,6'), 1);
});
test('a pilha sai na ordem, no mesmo turno se houver lugar', () => {
  const p = mesa(); p.fila.eu = [p.novo(id(p, 'Battleborn'), 0, 'eu'), p.novo(id(p, 'Battleborn'), 0, 'eu')]; const [a, b] = p.fila.eu; roda(p.moveMinions('eu'));
  assert.equal(p.dist(a.h, p.gate('eu')), 2); assert.equal(p.dist(b.h, p.gate('eu')), 1); assert.equal(p.fila.eu.length, 0);
});

test('Armored reduz ataque, não revide; quem morre não revida', () => {
  const p = mesa(), k = poe(p, 'Kram the Mighty', 'eu', '3,12'), h = poe(p, 'Harrier', 'ia', '3,10', { lado: 1 }); poe(p, 'Harrier', 'ia', '6,-3');
  roda(p.ataca(h, p.alvosIA(h)[0]), () => 'Nenhuma'); assert.equal(k.vida, 4, '2 menos 1 do Armored'); assert(h.fora, 'Kram revida com 2');
  const j = poe(p, 'Joust', 'ia', '3,14', { lado: 1, vida: 4 }); k.atacou = false; roda(p.ataca(k, p.alvos(k)[0])); assert.equal(j.vida, 2); assert.equal(k.vida, 2, 'o revide de 2 não é reduzido');
});
test('herói da IA que não causaria dano não ataca, e o diário diz por quê uma vez', () => {
  const p = mesa(), k = poe(p, 'Kram the Mighty', 'eu', '3,12'), d = poe(p, 'Darb', 'ia', '3,10'), ditas = () => p.log.filter(n => /não ataca/.test(n.t)).map(n => n.t); assert.equal(p.ataque(d), 1);
  roda(p.ataquesIA(() => true)); p.explicaParados(); p.explicaParados(); assert.equal(k.vida, 5); assert.equal(ditas().length, 1); assert.match(ditas()[0], /Darb.* não ataca Kram.*0 de dano, por causa do Armored/);
  d.melhorias.push('ataque'); assert.equal(p.alvosIA(d).length, 1, 'com 2 de ataque, ataca'); p.explicaParados(); assert.equal(ditas().length, 1);
});
test('derrotar dá Source e nível; na capacidade, promove', () => {
  const p = mesa(), k = poe(p, 'Kram the Mighty', 'eu', '3,12'); poe(p, 'Harrier', 'ia', '6,-3');
  const mata = r => { const h = poe(p, 'Harrier', 'ia', '3,14'); k.atacou = false; roda(p.ataca(k, p.alvos(k).find(t => t.x === h)), () => r); };
  mata('ataque'); assert.equal(p.source, 2); assert.equal(p.ataque(k), 3); mata('fortificação'); mata('Promover'); assert.equal(k.lado, 1); assert.deepEqual(k.melhorias, []); assert.equal(k.vida, 6);
});
test('grupo: a de baixo entra cheia, sem herdar dano nem agir de novo', () => {
  const p = mesa(), k = poe(p, 'Forsaken', 'eu', '3,12'), g = poe(p, 'Joust', 'ia', '3,14', { grupo: [{ peca: id(p, 'Harrier'), lado: 1, melhorias: [] }] });
  roda(p.ataca(k, p.alvos(k)[0])); assert.equal(p.nome(g), 'Harrier★'); assert.equal(g.vida, 2); assert.equal(k.vida, 7, 'ninguém revida'); assert.equal(p.source, 2);
});
test('Flying só é atacado por Air Defense ou Flying, mas sofre revide', () => {
  const p = mesa(), b = poe(p, 'Battleborn', 'eu', '3,12'), d = poe(p, 'Dispatch', 'eu', '3,10'), t = poe(p, 'Royal Talon', 'ia', '3,14'); assert.equal(p.alvos(b).length, 0); assert.equal(p.alvos(d).length, 1);
  b.vida = 9; roda(p.ataca(t, p.alvos(t).find(x => x.x === b))); assert.equal(t.vida, 4);
});
test('Dodge evita a derrota por unidade e desvira Darb', () => {
  const p = mesa(), d = poe(p, 'Darb', 'ia', '3,14', { lado: 1, vida: 1, melhorias: ['ataque'] }), k = poe(p, 'Kram the Mighty', 'eu', '3,12'); roda(p.ataca(d, p.alvosIA(d)[0]));
  assert.equal(d.vida, 1); assert.equal(d.lado, 0); assert.deepEqual(d.melhorias, []); assert.equal(k.vida, 4); k.revidou = false; roda(p.ataca(d, p.alvosIA(d)[0]?.x ? p.alvosIA(d)[0] : { tipo: 'heroi', x: k })); assert(d.fora);
});
test('spire: sai a de baixo; fortificação embaixo pede 2; Assault tira uma antes', () => {
  const p = mesa(), s = torre(p, 'High Rise', 'ia', '4,-1', ['ataque', 'alcance', 'fortificação']), b = poe(p, 'Battleborn', 'eu', '4,1'), a = poe(p, 'Aegis', 'eu', '5,0', { lado: 1 });
  roda(p.ataca(b, p.alvos(b)[0])); assert.equal(s.melhorias.length, 3); roda(p.ataca(a, p.alvos(a).find(t => t.tipo === 'spire'))); assert.deepEqual(s.melhorias, ['ataque']);
  b.atacou = false; roda(p.ataca(b, p.alvos(b).find(t => t.tipo === 'spire'))); assert.equal(p.spires.length, 0); assert.equal(p.source, 3);
});
test('spire da IA prefere herói que pode derrotar, depois minion que pode derrotar', () => {
  const p = mesa(), s = torre(p, 'High Rise', 'ia', '6,7', ['ataque', 'alcance']), k = poe(p, 'Kram the Mighty', 'eu', '5,6'), b = poe(p, 'Battleborn', 'eu', '6,5', { vida: 2 });
  const f = () => p.prioridadeSpire(s, p.alvosDaSpire(s)); assert.deepEqual(f(), [b]); k.vida = 1; assert.deepEqual(f(), [k]); k.vida = 5; b.vida = 3; assert.deepEqual(f(), [k]);
});
test('alcance da spire é 1 mais as melhorias e não passa pelo céu', () => {
  const p = mesa(), s = torre(p, 'High Rise', 'ia', '5,2', ['ataque', 'alcance', 'alcance']); assert.equal(p.alcanceDe(s), 3); assert.equal(p.dist('2,3', '2,7'), 2); assert.equal(p.dist('1,2', '3,0'), 3, 'em linha reta seriam 2');
});
test('IA: gate, herói derrotável, spire derrotável, minion derrotável, feríveis', () => {
  const p = mesa(), h = poe(p, 'Joust', 'ia', '3,14'); const t = () => p.alvosIA(h).map(t => t.tipo); assert.deepEqual(t(), ['gate']);
  h.h = '3,10'; poe(p, 'Battleborn', 'eu', '3,12'); const k = poe(p, 'Kram the Mighty', 'eu', '3,8'); assert.deepEqual(t(), ['heroi']); const s = torre(p, 'Dispatch Platform', 'eu', '2,9', ['ataque']); assert.deepEqual(t(), ['spire']); k.vida = 1; assert.deepEqual(t(), ['heroi']); assert(s);
});
test('gate revida 1, a pilha pode levar o dano, e o gate caído acaba o cenário', () => {
  const p = mesa(), h = poe(p, 'Harrier', 'ia', '3,14', { lado: 1 }), b = p.novo(id(p, 'Battleborn'), 0, 'eu'); p.fila.eu = [b]; h.vida = 5;
  roda(p.ataca(h, p.alvosIA(h)[0]), () => 'pilha'); assert.equal(b.vida, 1); assert.equal(p.gates.eu.vida, 10); assert.equal(h.vida, 3, '1 do minion e 1 do gate');
  p.gates.eu.vida = 2; assert.throws(() => roda(p.ataca(h, p.alvosIA(h)[0]), () => 0), e => e === FIM); assert.equal(p.fim.venceu, false);
  const q = mesa(), k = poe(q, 'Kram the Mighty', 'eu', '5,-2'); q.gates.ia.vida = 2; assert.throws(() => roda(q.ataca(k, q.alvos(k).find(t => t.tipo === 'gate'))), e => e === FIM); assert(q.fim.venceu); assert.equal(q.fim.renown, 1);
});
test('Quick Strike, Eager e Fury Kick do joust', () => {
  const p = mesa(), j = poe(p, 'Joust', 'ia', '3,10', { lado: 1 }), a = poe(p, 'Battleborn', 'eu', '3,12'), b = poe(p, 'Battleborn', 'eu', '2,13'), t = p.alvos(j).find(t => t.x === a); assert(t);
  roda(p.ataca(j, t)); assert.equal(j.h, '3,12'); assert.equal(a.h, '3,10'); assert.equal(a.vida, 1); assert.equal(b.vida, 1); assert.equal(j.vida, 3, 'só o alvo revida');
});
test('elfinkaze sai do poleiro só para encostar no herói, e explode', () => {
  const p = mesa(), s = torre(p, 'Regal Lookout', 'ia', '5,2', ['ataque', 'alcance']); p.pousaElfins(); const e = p.unidades[0]; assert(e.poleiro); assert.equal(p.movimento(e), 3);
  const k = poe(p, 'Kram the Mighty', 'eu', '3,12'); assert.equal(p.destinosElfin(e).length, 0); k.h = '5,6'; assert(p.destinosElfin(e).length); roda(p.moveElfin(e)); assert(e.fora); assert.equal(k.vida, 3, 'talento, sem Armored'); assert(s);
});
test('wave acaba sem minions nem pilha; herói, elfinkaze e forsaken não a seguram', () => {
  const p = mesa(); poe(p, 'Kram the Mighty', 'eu', '3,12'); poe(p, 'Darb', 'ia', '5,0'); poe(p, 'Forsaken', 'eu', '5,6'); assert.throws(() => p.confereWave(), e => e === WAVE); poe(p, 'Harrier', 'ia', '6,-3'); p.confereWave();
});
test('construir: influência, custo, limite; melhorar custa o total de melhorias', () => {
  const p = mesa(); assert.deepEqual(new Set(p.wells('eu').filter(h => p.influente(h))), new Set(['4,13', '2,9', '2,17', '4,17']));
  torre(p, 'Dispatch Platform', 'eu', '2,17', ['ataque']); assert(!p.influencia().has('i3'), 'spire na fortaleza não estende influência'); torre(p, 'Dispatch Platform', 'eu', '2,9', ['ataque']); assert(p.influencia().has('i3')); assert(p.influencia().has('i1')); assert(!p.influencia().has('i4'));
  p.source = 4; assert(p.tiposDeSpire().length); assert(!p.tiposDeSpire().some(t => t.lado === 1), 'promovidas pedem Brawnen Steel'); assert.equal(p.tiposDeSpire({ limitada: true }).some(t => p.peca(t.peca).lados[0].nome === 'Drilling Outpost'), false);
  const s = p.spires[1]; assert.equal(p.custoMelhoria(s, 'ataque'), 2); assert.equal(p.custoMelhoria(s, 'fortificação'), 2); s.melhorias.push('alcance'); assert.equal(p.custoMelhoria(s, 'alcance'), 3);
});
test('earthscape: por cima com influência, mantendo o caminho; por fora, encostado em grupo com spire minha', () => {
  const p = mesa(), id9 = DADOS.earthscapes.find(e => e.numero === 9).id, l = p.lugaresDaTerra(id9); assert(l.length); assert(l.every(x => x.dentro)); assert(!l.some(x => x.hexes.includes('3,14')), 'cortaria o único caminho');
  torre(p, 'Dispatch Platform', 'eu', '2,9', ['ataque']); const m = p.lugaresDaTerra(id9).filter(x => !x.dentro); assert(m.length); assert(m.every(x => x.hexes.every(h => !p.hexes.has(h) && !p.noCorpo(h))));
});
test('Toxic Secretion fere quem entra ao lado; Unstable Rift derrota os vizinhos', () => {
  const p = mesa(), b = poe(p, 'Battleborn', 'eu', '3,14'); poe(p, 'Thoraxx', 'neutro', '4,13'); roda(p.anda(b, [{ h: '3,12' }])); assert.equal(b.vida, 2);
  const m = { peca: id(p, 'Naroran Altar'), lado: 0, h: '2,9', melhorias: [], dono: 'neutro' }; p.marcos.push(m); const h = poe(p, 'Harrier', 'ia', '2,11'); b.h = '3,10'; roda(p.revela(m)); assert(h.fora && b.fora); assert.equal(p.source, 4); assert.equal(p.marcos.length, 0);
});
test('Relentless rola enquanto der 1', () => { const p = mesa(), a = poe(p, 'Aegis', 'eu', '3,12'); poe(p, 'Grail Wolves', 'neutro', '4,13', { vida: 5 }); dado(p, '1', '1', '0'); roda(p.ataca(a, p.alvos(a)[0])); assert.equal(a.vida, 1); });
test('architect★ usa o Builder de novo no turno seguinte; nas partidas antigas, só na outra wave', () => {
  for (const [revisao, vezes] of [[5, 1], [6, 2]]) { const p = mesa(); p.config.revisao = revisao; p.fila = { eu: [], ia: [] }; const a = poe(p, 'Architect', 'eu', '3,12', { lado: 1 }); poe(p, 'Joust', 'ia', '3,2'); let n = 0; for (let t = 0; t < 2; t++) roda(p.turno('eu'), q => { if (!/^Builder/.test(q.texto)) return Math.max(0, q.opcoes.findIndex(o => o.passa || /Ficar|Seguir/.test(o.texto))); n++; return 0; }); assert.equal(n, vezes, 'revisão ' + revisao); assert.equal(!!a.fora, vezes === 2); }
});
test('Builder constrói na wells ao lado e a unidade volta', () => {
  const p = mesa(), a = poe(p, 'Architect', 'eu', '3,12', { lado: 1 }); roda(p.builder(a, 'depois'), q => /Builder/.test(q.texto) ? 'Construir' : 0); assert.equal(p.spires[0].h, '4,13'); assert.equal(a.lado, 0); roda(p.builder(a, 'depois')); assert.equal(p.spires[0].melhorias.length, 2, 'uma vez por turno');
  a.usou = {}; roda(p.builder(a, 'antes'), q => /Builder/.test(q.texto) ? 'Promover' : 0); assert.equal(p.spires[0].lado, 1); assert(a.fora);
});
test('prep: grupo do menor movimento em cima ao maior embaixo, CP e herói único', () => {
  const p = mesa(); poe(p, 'Kram the Mighty', 'eu', '4,15'); const vistos = []; roda(p.preparo(0), q => { vistos.push(q.opcoes.map(o => o.texto)); return vistos.length === 1 ? 'Dispatch, 3 CP' : vistos.length === 2 ? 'Battleborn embaixo' : 0; });
  assert(!vistos[0].some(t => /Awsh|Drang|Kram/.test(t))); assert.equal(p.fila.eu.length, 1); assert.equal(p.fila.eu[0].grupo.length, 1); assert.equal(vistos.length, 2, 'CP acabou');
});
test('waves da IA como no cenário', () => {
  const p = mesa(); const f = [['[Harrier★, Harrier★, Harrier★]'], ['[Harrier★, Harrier★], [Joust, Harrier★]'], ['Harrier★, [Joust★, Harrier★, Harrier★], Darb★'], ['[Windrush, Royal Talon], [Harrier★, Harrier★, Harrier★]']];
  f.forEach(([t], w) => { p.fila.ia = []; p.preparoIA(w); assert.equal(p.textoFila('ia'), t); }); p.fila.ia = []; p.reforco = 'Joust*'; p.preparoIA(0); assert.equal(p.textoFila('ia'), '[Harrier★, Harrier★, Harrier★], Joust★');
});
test('prep: a unidade com Transport só é oferecida se sobrar um minion para ir embaixo', () => {
  const abre = (cp, revisao) => { const p = mesa(); if (!revisao) delete p.config.revisao; p.cen = structuredClone(p.cen); Object.assign(p.cen.waves[0], { cp, extra: null }); const l = []; roda(p.preparo(0), q => { l.push(q.opcoes.map(o => o.texto)); return l.length === 1 && l[0].some(t => /^Source Siege/.test(t)) ? 'Source Siege' : q.opcoes.length - 1; }); return [p, l]; };
  assert(!abre(7, 2)[1][0].some(t => /Source Siege/.test(t)), '7 CP: sobra 1, e o minion mais barato custa 2');
  const [p, l] = abre(8, 2); assert(l[1].length > 0 && l[1].every(t => / embaixo de Source Siege/.test(t)), 'depois dele, só o passageiro'); assert.equal(p.fila.eu[0].grupo.length, 1);
  assert(abre(7)[1][0].some(t => /^Source Siege/.test(t)), 'partida antiga: as opções não mudam');
});
test('diário: o mais recente em cima, com os títulos sobre as linhas deles', () => {
  const l = [{ t: 'a' }, { t: 'W1', titulo: 1 }, { t: 'b' }, { t: 'c' }, { t: 'T1', turno: 'eu' }, { t: 'd' }, { t: 'e' }, { t: 'T2', turno: 'ia' }, { t: 'f' }, { t: 'W2', titulo: 1 }, { t: 'g' }], antes = JSON.stringify(l);
  assert.equal(doNovo(l).map(n => n.t).join(' '), 'W2 g W1 T2 f T1 e d c b a'); assert.equal(JSON.stringify(l), antes, 'o diário do motor não muda'); assert.deepEqual(doNovo([]), []);
});
test('espia avisa exatamente quando a escolha não poderá ser desfeita, sem mexer na partida', () => {
  let com = 0, sem = 0;
  for (const s of [3, 8]) joga(nova(s), s, p => {
    if (p.respostas.length > 70) return; const i = p.respostas.length % p.pedido.opcoes.length, antes = JSON.stringify([p.salvar(), p.log.length, p.semente]), oque = p.espia(i);
    assert.equal(JSON.stringify([p.salvar(), p.log.length, p.semente]), antes); const q = new Partida(DADOS, p.config, p.respostas); q.responder(i);
    assert.equal(oque, q.podeDesfazer ? null : q.novidade); assert.notEqual(oque, 'algo novo'); if (oque) com++; else { sem++; q.desfazer(); assert.equal(q.pedido.texto, p.pedido.texto); assert.equal(q.semente, p.semente); }
  });
  assert(com > 5 && sem > 20, `${com} ${sem}`);
});
test('olhar de novo um landmark já visto não impede de voltar', () => {
  const p = mesa(); p.marcos = [{ id: 900, peca: id(p, 'Rogue Grizzled Oak'), lado: 0, h: '4,13', aberto: false, dono: 'neutro', melhorias: [] }]; poe(p, 'Aegis', 'eu', vizinhos('4,13').find(h => p.hexes.has(h)));
  let n = 0; p.trava = () => n++; const olha = q => /Revelar/.test(q.texto) ? 'Deixar' : 'Olhar';
  roda(p.exploracao(), olha); assert.equal(n, 1); const l = roda(p.exploracao(), olha); assert.equal(n, 1); assert.match(JSON.stringify(l.pedidos?.[0].opcoes ?? l[0].opcoes, ['texto']), /de novo.*Grizzled/);
});
test('a derrota que não revelou nada pode ser desfeita', () => {
  let n = 0;
  for (let s = 1; s < 60; s++) { const p = joga(nova(s), s); if (!p.podeDesfazer) continue; n++; p.desfazer(); assert.equal(p.fim, null); assert(p.pedido); }
  assert(n > 0);
});
