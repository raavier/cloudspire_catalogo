// Renown gasto em vantagens (livro solo, p. 30) e os avisos que aparecem antes de escolhas perigosas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Partida, REVISAO, VANTAGENS } from '../motor/partida.js';
import { carteira, semEscolha, escolha, campanhas, nova as vazia, PRIMEIRA } from '../campanha.js';
import { DADOS, joga } from './base.js';

const nova = (usa, semente = 1, r) => new Partida(DADOS, { cenario: 'expansion', semente, revisao: REVISAO, renown: 1, ...(usa ? { vantagens: { compra: usa[0] || null, usa } } : {}) }, r);
const acha = (p, n) => p.dados.pecas.find(x => x.lados[0].nome === n && (p.porNome.get(n) === x || /^Mercado: Base|^Landmarks: Base/.test(x.conjunto)));
const mesa = (usa = []) => { const p = nova(usa); p.unidades = []; p.marcos = []; p.fila = { eu: [], ia: [] }; p.wave = 1; p.vez = 'eu'; p.log = []; p.limite = 0; return p; };
const poe = (p, nome, dono, h, x = {}) => { const u = p.novo(acha(p, nome).id, x.lado || 0, dono, { h, ...x }); p.unidades.push(u); return u; };
const roda = (g, resp = () => 0) => { const l = []; let r = g.next(); while (!r.done) { l.push(r.value); const a = resp(r.value), i = typeof a === 'string' ? r.value.opcoes.findIndex(o => o.texto.startsWith(a)) : a; assert(i >= 0, `${a} não está em ${r.value.opcoes.map(o => o.texto)}`); r = g.next(i); } return l; };
const passa = q => Math.max(0, q.opcoes.findIndex(o => o.passa)), diz = p => p.log.map(n => n.t).join('\n');

const J = { a: { jogador: 'X', capitulo: 1 }, b: { jogador: 'X', capitulo: 2, vantagens: [{ id: 'v1', custo: 1 }, { id: 'v2', custo: 2 }, { id: 'v3', custo: 3 }] }, z: { jogador: 'Y', capitulo: 1 } };
const doc = (compra, usa, x = {}) => ({ cenario: 'b', estado: 'fim', fim: { venceu: true }, respostas: [1], config: { vantagens: { compra, usa } }, ...x }), estados = c => c.itens.map(v => v.estado).join();
test('carteira: vale o renown dos capítulos anteriores, e o que se gastou sai das partidas', () => {
  const r = k => ({ a: 3, b: 3, z: 3 })[k], c = d => carteira(J, 'b', d, r);
  assert.deepEqual([c([]).ganho, c([]).livre, estados(c([]))], [3, 3, 'compra,compra,compra']); assert.equal(carteira(J, 'a', [], r).tem, false);
  const g = c([doc('v2', [])]); assert.deepEqual([g.livre, estados(g)], [1, 'compra,guardada,cara']); const u = c([doc('v2', []), doc('v1', ['v1', 'v2'])]); assert.deepEqual([u.livre, estados(u), u.tem], [0, 'usada,usada,cara', false]);
  assert.equal(c([doc('v1', ['v1']), doc('v1', ['v1'])]).livre, 2, 'a mesma compra em dois aparelhos conta uma vez'); assert.equal(carteira(J, 'a', [], r).itens.length, 0);
  const perdeu = { fim: { venceu: false } }, saiu = { estado: 'encerrada', fim: null }, joga = { estado: 'jogando', fim: null }; for (const x of [perdeu, saiu]) { assert.equal(c([doc('v1', ['v1'], x)]).livre, 3, 'só a vitória gasta'); assert.equal(estados(c([doc('v1', []), doc(null, ['v1'], x)])), 'guardada,compra,cara', 'a guardada volta a ficar guardada'); }
  assert.equal(estados(c([doc('v1', ['v1'], joga)])), 'usada,compra,cara', 'presa na partida em andamento'); assert.equal(estados(c([doc('v1', [], perdeu)])), 'guardada,compra,cara', 'comprada e guardada: perder não muda'); assert.equal(c([doc('v1', [], saiu)]).livre, 3, 'abandonar desfaz a compra'); assert.equal(carteira(J, 'b', [], () => 0).tem, false);
});
test('sem nada para escolher, a carteira diz por quê', () => {
  const r = n => () => n, c = (d, n) => carteira(J, 'b', d, r(n)); assert.equal(semEscolha(c([], 3)), null); assert.equal(semEscolha(c([doc('v1', [])], 1)), null, 'há uma guardada');
  assert.match(semEscolha(c([doc('v1', ['v1'])], 2)), /tem 1 de renown livre, e a vantagem mais barata que falta custa 2.*continua guardado/); assert.match(semEscolha(c([doc('v1', ['v1'])], 1)), /não tem renown livre.*custa 2/);
  assert.match(semEscolha(c([doc('v1', ['v1']), doc('v2', ['v2']), doc('v3', ['v3'])], 6)), /já usou todas/);
});
test('escolha: uma compra por partida, e só se usa o que se tem', () => {
  const c = carteira(J, 'b', [doc('v1', [])], () => 3); assert.equal(escolha(c), null); assert.deepEqual(escolha(c, { compra: 'v2', usa: ['v2', 'v1'] }), { compra: 'v2', usa: ['v2', 'v1'] }); assert.deepEqual(escolha(c, { compra: 'v2' }), { compra: 'v2', usa: [] });
  assert.throws(() => escolha(c, { compra: 'v3' })); assert.throws(() => escolha(c, { usa: ['v2'] })); assert.throws(() => escolha(c, { compra: 'v1' }));
});
test('campanhas: saem das partidas, cada uma com o seu renown; o capítulo seguinte abre com a vitória', () => {
  const d = (cenario, campanha, renown, x = {}) => ({ cenario, campanha, estado: 'fim', fim: { venceu: renown > 0, renown }, criada: 1, ts: 5, respostas: [1], config: {}, ...x }), ve = c => c.capitulos.map(x => [x.k, x.renown, x.aberto]);
  const l = campanhas(J, [d('a', undefined, 1), d('b', undefined, 0), d('a', 'n2', 3, { criada: 9 }), d('a', 'n2', 2), d('z', 'n3', 0), d('a', 'n4', 0, { estado: 'encerrada', fim: null })]);
  assert.deepEqual(l.map(c => [c.id, c.jogador, c.n, c.total]), [[PRIMEIRA, 'X', 1, 1], ['n2', 'X', 2, 3], ['n3', 'Y', 1, 0]], 'a só com partidas abandonadas não aparece'); assert.deepEqual(ve(l[0]), [['a', 1, true], ['b', 0, true]]); assert.equal(l[0].proximo.k, 'b'); assert.equal(l[0].capitulos[1].derrotas, 1); assert.equal(l[1].renown('a'), 3); assert.equal(l[1].vitoria, undefined); assert.equal(l[1].capitulos[0].vitoria.fim.renown, 3);
  assert.deepEqual(ve(vazia(J, 'X')), [['a', 0, true], ['b', 0, false]]); const velha = campanhas({ ...J, a: { ...J.a, jogador: 'Brawnen' } }, [], 2); assert.deepEqual([velha.length, velha[0]?.renown('a')], [1, 2]); assert.deepEqual(campanhas(J, []), []);
  const c = campanhas(J, [d('a', 'p', 3), d('a', 'q', 1), d('b', 'p', 1, { config: { vantagens: { compra: 'v3', usa: ['v3'] } } })]); assert.deepEqual(c.map(g => carteira(J, 'b', g.docs, g.renown).livre), [0, 1], 'o gasto de uma não mexe na outra');
});
test('campanhas: a vitória que só existia no aparelho volta pelas partidas do capítulo seguinte', () => {
  const H = { ...J, b: { ...J.b, herda: { cenario: 'a' } } }, d = (campanha, renown, x = {}) => ({ cenario: 'b', campanha, estado: 'encerrada', fim: null, criada: 1, ts: 5, respostas: [1], config: { renown }, ...x }), perdeu = { estado: 'fim', fim: { venceu: false, renown: 0 } };
  const um = l => campanhas(H, l)[0]; assert.deepEqual([um([d('c0', 2, perdeu)]).renown('a'), um([d('c0', 2, perdeu)]).proximo.k, um([d('c0', 2, perdeu)]).total], [2, 'b', 2]);
  assert.equal(um([d('c0', 1)])?.renown('a'), 1, 'até uma partida abandonada prova'); assert.equal(um([d(undefined, 1, perdeu)]).renown('a'), 0, 'antes da versão 14 o capítulo 2 abria sem a vitória');
  assert.equal(um([d('p', 1, perdeu), { ...d('p', 0), cenario: 'a', estado: 'fim', fim: { venceu: true, renown: 3 } }]).renown('a'), 3, 'vale o maior'); assert.deepEqual(campanhas(H, [d('p', 1, perdeu), { ...d('q', 0, perdeu), cenario: 'a' }]).map(c => c.renown('a')), [1, 0], 'uma campanha não prova nada para outra');
});
test('o motor sabe aplicar toda vantagem que dá para comprar', () => {
  for (const x of Object.values(DADOS.jogo)) for (const v of x.vantagens || []) if (v.custo <= 3 * (x.capitulo - 1)) assert(VANTAGENS.includes(v.id), v.nome);
});
test('Reprioritize: 3 Source no começo do turno, uma vez, no market, na Build ou na Onslaught', () => {
  const tem = q => q.opcoes.some(o => /^Reprioritize/.test(o.texto));
  for (const [faz, q] of [[p => p.minhaCompra(), /^Comprar/], [p => p.construcao(0), /^Fase Build/], [p => p.menu('inicio'), /^Começo do turno/]]) {
    const p = mesa(['reprioritize']); p.source = 0; poe(p, 'Battleborn', 'eu', '1,14'); poe(p, 'Taproot', 'ia', '0,1'); const l = roda(faz(p), x => tem(x) ? 'Reprioritize' : passa(x)); assert(q.test(l[0].texto), l[0].texto); assert.equal(p.source, 3); assert(!l.slice(1).some(tem));
  }
  const p = mesa(['reprioritize']); p.source = 15; let n = 0; const l = roda(p.minhaCompra(), x => n++ ? passa(x) : x.opcoes.findIndex(o => o.peca || o.terra)); assert(tem(l[0])); assert(!l.slice(1).some(tem), 'depois da primeira compra não é mais o começo do turno');
});
test('Plunder, Reinforcements e Inside Information', () => {
  const a = nova(['plunder'], 3); while (!/relíquia/.test(a.pedido.texto)) a.responder(passa(a.pedido)); assert.equal(a.wave, 1); a.responder(0); assert.equal(a.minhasReliquias.length, 1);
  const prep = usa => { const p = nova(usa, 3); while (!/^Fase Prep/.test(p.pedido.texto)) p.responder(passa(p.pedido)); return [p.source, p.cp]; }; assert.deepEqual(prep(), [5, 5]); assert.deepEqual(prep(['reinforcements']), [9, 6]);
  const p = mesa(['reinforcements']); assert.match(roda(p.preparo(1), passa)[0].texto, /: 7 CP/, 'só na wave 1');
  const i = mesa(['inside']); i.wave = 2; const antes = i.semente, ataque = i.darb.melhorias.length; assert.equal(roda(i.evento(), () => 'Não rolar').length, 1); assert.equal(i.semente, antes, 'nenhum dado'); assert.equal(i.darb.melhorias.length, ataque); i.wave = 3; assert(!roda(i.evento()).some(q => /^Inside/.test(q.texto)), 'uma vez');
});
test('Military Intelligence: todos os landmarks da montagem já começam revelados', () => {
  let minions = 0; for (let s = 1; s <= 25; s++) { const p = nova(['intel'], s); minions += p.unidades.filter(u => u.dono === 'neutro').length; assert(p.marcos.every(m => m.aberto)); assert(!p.marcos.some(m => p.tem(m, 'Unstable Rift'))); } assert(minions > 5);
});
test('partidas ao acaso com vantagens terminam e se refazem iguais', () => {
  for (let s = 1; s <= 20; s++) { const u = VANTAGENS.filter((_, i) => (s * 7) >> i & 1), p = joga(nova(u, s), s * 17), q = nova(u, s, p.respostas); assert.deepEqual(q.fim, p.fim); assert.equal(q.log.length, p.log.length); }
});

// ---- avisos
test('Splash avisa quem cai, de que lado, e quem vai invocar', () => {
  const p = mesa(), d = poe(p, 'Taproot', 'ia', '1,12'); poe(p, 'Aegis', 'eu', '1,14', { vida: 1 }); const t = poe(p, 'Taproot', 'ia', '0,11', { vida: 2 }), s = { spire: true, id: 999, peca: p.pecaFaccao('Dispatch Platform').id, lado: 0, dono: 'eu', h: '2,13', melhorias: ['ataque'], usou: {} };
  const [q] = roda(p.splash(s, '1,12', d, { lado: 'eu' })), l = q.avisos; assert.equal(l.length, 2); assert.deepEqual(l.map(a => a.tom), ['ruim', 'ruim']); assert.match(l[0].t, /^Aegis \(.*seu lado: cai/); assert.match(l[1].t, /inimigo: fica com 1 de vida e invoca War Briar★/); assert.equal(p.nome(t), 'War Briar★', 'e invoca mesmo');
});
test('ataque que deixaria um taproot com 1 de vida traz aviso', () => {
  const p = mesa(), a = poe(p, 'Awsh', 'eu', '1,14', { melhorias: ['ataque'] }), t = poe(p, 'Taproot', 'ia', '1,12'), av = () => p.avisoDoAtaque(p.alvos(a).find(x => x.x === t)); assert.match(av(), /sobra 1 de vida, e ele invoca War Briar★/); t.vida = 2; assert.equal(av(), undefined); t.vida = 4; assert.equal(av(), undefined);
});
test('dado forsaken: explica o resultado e recomenda aceitar o melhor', () => {
  for (const [r, dica] of [['sem efeito', /melhor resultado/], ['não move', /Vale o segundo/], ['não ataca', /Vale o segundo/]]) {
    const p = mesa(); for (const n of [1, 2, 3]) p.avancos.add('Honor Pit' + n); const u = poe(p, 'Forsaken', 'eu', '1,12'); p.rola = () => r; const q = roda(p.moveMinion(u), x => /forsaken/.test(x.texto) ? 'Aceitar' : 0).find(x => /forsaken/.test(x.texto)); assert.match(q.avisos[0].t, dica); assert.equal(/recomendado/.test(q.opcoes[1].texto), r === 'sem efeito'); assert.match(diz(p), /Dado forsaken: .*\. Forsaken /);
  }
});
test('Unstable Rift: diz quem cai antes de revelar, e acerta', () => {
  const p = mesa(), peca = p.dados.pecas.find(x => x.conjunto === 'Landmarks: Base' && x.lados[0].talentos?.some(t => /Unstable Rift/.test(t.nome || t))) || acha(p, 'Naroran Altar'); assert(peca); const m = { id: 500, peca: peca.id, lado: 0, h: '1,10', aberto: false, dono: 'neutro', melhorias: [] }; p.marcos = [m];
  assert.match(p.avisosDoRift(m)[0].t, /ninguém ao lado/); const a = poe(p, 'Aegis', 'eu', '1,12'), t = poe(p, 'Taproot', 'ia', '0,9'); p.source = 0; const l = p.avisosDoRift(m); assert.deepEqual(l.map(x => x.tom), ['ruim', 'bom', undefined]); const n = +/ganha (\d+)/.exec(l[2].t)[1]; roda(p.revela(m)); assert(a.fora && t.fora); assert.equal(p.source, n);
});
test('artilharia: avisa quando não há em quem atirar', () => {
  const p = mesa(); p.avancos.add('Stronghold1'); const t = poe(p, 'Taproot', 'ia', '0,3'), op = () => p.avulsas('inicio').find(o => /artilharia/.test(o.texto)).aviso; assert.match(op(), /Não há em quem atirar.*no máximo 5.*mais perto está a \d+/); t.h = '1,12'; assert.match(op(), /Uso único. O alvo mais perto está a 2 hexes/); p.unidades = []; p.spires = []; assert.match(op(), /do seu gate\. É de uso único/);
});
test('Campfire diz de que lado são os heróis', () => {
  const p = mesa(); poe(p, 'Dywen', 'ia', '2,1'); const g = p.turno('ia'); try { g.next(); } catch { /* fim da wave */ } assert.match(diz(p), /Campfire: você não tem mais ninguém em jogo, e Dywen \(inimigo\) descansa/);
});
