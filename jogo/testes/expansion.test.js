// Capítulo 2, "Expansion": mapa, waves e as regras que só aparecem nele.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Partida, REVISAO } from '../motor/partida.js';
import { DADOS, joga } from './base.js';
import { vizinhos } from '../motor/mapa.js';

const nova = (semente = 1, renown = 1, r) => new Partida(DADOS, { cenario: 'expansion', semente, revisao: REVISAO, renown }, r);
const acha = (p, n) => p.dados.pecas.find(x => x.lados[0].nome === n && (p.porNome.get(n) === x || /^Mercado: Base|^Landmarks: Base/.test(x.conjunto)));
/** Uma mesa só com o mapa, os gates e as torres do cenário, para montar situações. */
const mesa = (renown = 1) => { const p = nova(1, renown); p.unidades = []; p.marcos = []; p.fila = { eu: [], ia: [] }; p.wave = 1; p.vez = 'ia'; p.log = []; p.limite = 0; return p; };
const poe = (p, nome, dono, h, x = {}) => { const u = p.novo(acha(p, nome).id, x.lado || 0, dono, { h, ...x }); p.unidades.push(u); return u; };
/** Roda um gerador respondendo às perguntas com `resp(pedido)`: um índice ou o começo de um texto. */
const roda = (g, resp = () => 0) => { let r = g.next(); while (!r.done) { const a = resp(r.value), i = typeof a === 'string' ? r.value.opcoes.findIndex(o => o.texto.startsWith(a)) : a; assert(i >= 0, `${a} não está em ${r.value.opcoes.map(o => o.texto)}`); r = g.next(i); } return r.value; };
const semDados = p => { p.dados_ = s => ({ l: [0], n: 0 }); return p; };

test('mapa: terrenos, Source wells e caminhos do livro', () => {
  const p = nova(), T = ['c', 'p', 'f', 'm', 'a'], h = x => { const y = p.hexes.get(x); return y && (y.t < 0 ? 'g' : T[y.t]) + (y.well ? '*' : ''); };
  const livro = { '1,0': 'g', '0,1': 'c', '1,2': 'f*', '2,1': 'p', '0,3': 'c', '1,4': 'c', '2,3': 'c', '-1,4': 'm*', '0,5': 'a', '1,6': 'c', '2,5': 'm', '3,4': 'm', '0,7': 'a', '2,7': 'c', '-2,7': 'f*', '-1,8': 'c', '-2,9': 'f', '4,5': 'a', '3,6': 'm*', '4,7': 'c', '5,4': 'm*', '6,5': 'p', '5,6': 'c', '7,6': 'm', '7,8': 'p*', '6,7': 'c', '6,9': 'c', '7,10': 'p*', '6,11': 'f*', '3,8': 'c', '4,9': 'f*', '3,10': 'c', '0,9': 'c', '1,10': 'm*', '2,9': 'c', '0,11': 'c', '1,12': 'c', '2,11': 'c', '-1,12': 'a', '0,13': 'a', '1,14': 'c', '2,13': 'f*', '3,12': 'f', '0,15': 'p', '2,15': 'f', '1,16': 'g' };
  for (const [k, v] of Object.entries(livro)) assert.equal(h(k), v, k); assert.equal(p.hexes.size, Object.keys(livro).length + 4, 'mais os 4 wells das fortalezas'); assert(!p.hexes.has('1,8'), 'o buraco entre as ilhas');
  assert(p.caminhoLiga(new Map())); assert.equal(p.distMarca('eu', '6,11'), p.distMarca('eu', '7,10')); assert(p.distMarca('eu', '7,8') < p.distMarca('eu', '7,10'));
});
test('set-up: posto com um dado por torre, Dywen parada, pesquisas pelo renown', () => {
  for (let s = 1; s <= 12; s++) {
    const p = nova(s, 1 + s % 3), t = h => p.spireEm(h).melhorias.join(); assert.equal(p.face(p.spireEm('6,11')).nome, 'Reetall'); assert.match(t('6,11'), /^ataque,ataque,(alcance,alcance,fortificação|alcance,alcance,alcance|fortificação,fortificação,fortificação)$/); assert.match(t('7,8'), /^ataque,alcance,/); assert.equal(t('-2,7'), 'ataque,ataque,alcance,alcance');
    const d = p.darb; assert.deepEqual([p.nome(d), d.h, d.vida, p.ataque(d), d.lado], ['Dywen', '2,1', 7, 2, 0]); assert.deepEqual(p.itens.map(i => i.h), ['2,1', '-2,9', '7,6'].slice(0, 1 + s % 3));
    assert.deepEqual(p.marcos.map(m => m.h).sort(), ['-1,4', '1,10', '1,2', '2,13', '3,6', '4,9', '5,4']); for (const h of ['1,2', '2,13']) assert.equal(p.peca(p.marcoEm(h).peca).terreno_landmark, 'pântano');
    assert.equal(p.baralhoTerras.length + 1, 2, 'os 6 do mapa saem da venda, e a IA compra um na wave 1');
  }
});
test('wave 1: 5 Source, a IA compra o earthscape, e só Awsh pode ir', () => {
  const p = nova(3); while (!/^Fase Prep/.test(p.pedido.texto)) p.responder(Math.max(0, p.pedido.opcoes.findIndex(o => o.passa))); const t = p.pedido.opcoes.map(o => o.texto);
  assert.equal(p.source, 5); assert(p.log.some(n => /compram o earthscape/.test(n.t))); assert(t.includes('Awsh, de graça')); assert(!t.some(x => /Kram|Drang/.test(x)), t.join()); assert.deepEqual(p.fila.ia.map(u => p.nome(u)), ['Taproot', 'Taproot']);
  p.responder(t.indexOf('Awsh, de graça')); assert(!p.pedido.opcoes.some(o => /Awsh/.test(o.texto)));
});
test('heróis: Drang custa 4 CP a partir da wave 2, com no máximo 2 em jogo; quem morre sai da partida', () => {
  const p = mesa(), ops = w => { const g = p.preparo(w), r = g.next(); return r.value.opcoes.map(o => o.texto); }; assert(ops(1).includes('Drang, 4 CP')); p.unidades = []; p.fila.eu = [];
  const roa = acha(p, 'Roa').id; p.meus.push(roa); assert(ops(1).includes('Roa, de graça')); const a = poe(p, 'Awsh', 'eu', '1,14'); poe(p, 'Drang', 'eu', '1,12'); assert(!ops(1).some(t => /Roa|Drang|Awsh/.test(t)));
  roda(p.fere(a, 9, { lado: 'ia' })); assert(!p.fim, 'perder herói não acaba este cenário'); assert(ops(1).some(t => /Roa/.test(t))); assert(!ops(1).some(t => /Awsh/.test(t)));
});
test('Dywen só age depois que alguém pisa na ilha 7, e para na distância de atacar', () => {
  const p = mesa(), d = poe(p, 'Dywen', 'ia', '2,1', { vida: 7 }); p.darb = d; const u = poe(p, 'Battleborn', 'eu', '3,8'); assert(!p.age(d)); assert(p.alvosIA(d).length === 0); roda(p.anda(u, [{ h: '2,7' }])); assert(p.age(d));
  roda(p.moveHeroiIA(d)); assert.equal(p.dist(d.h, u.h), 2, 'Range 2'); assert.equal(p.alvosIA(d)[0].x, u); const onde = d.h; d.moveu = false; roda(p.moveHeroiIA(d)); assert.equal(d.h, onde, 'já alcança: não anda');
  roda(p.sobeNivel(d)); roda(p.sobeNivel(d)); assert.deepEqual(d.melhorias, ['alcance', 'ataque'], 'alterna, sem limite');
});
test('Summon: com exatamente 1 de vida, chama a unidade da wave, depois do revide', () => {
  const p = mesa(), t = poe(p, 'Taproot', 'ia', '1,12'), a = poe(p, 'Awsh', 'eu', '1,14', { melhorias: ['ataque'] }); p.vez = 'eu'; roda(p.ataca(a, p.alvos(a)[0])); assert.equal(a.vida, 2, 'o taproot revida'); assert.equal(p.nome(t), 'War Briar★'); assert.equal(t.vida, 4); assert.deepEqual(t.grupo.map(g => p.nome(g)), ['Taproot★']);
  const x = poe(p, 'Taproot', 'ia', '2,11'); roda(p.fere(x, 3, { lado: 'eu' })); assert(x.fora, 'quem morre não invoca'); p.wave = 3; p.capturados.ia = []; for (let i = 0; i < 2; i++) p.unidades.push(p.novo(acha(p, 'Treed').id, 0, 'ia', { h: i ? '0,1' : '0,3' }));
  const y = poe(p, 'Taproot', 'ia', '2,9'); roda(p.fere(y, 2, { lado: 'eu' })); assert.equal(p.nome(y), 'Grizzled Oak★', 'sem treed no barracks, vem o próximo da lista');
});
test('Impale, Tough e Ram', () => {
  const p = mesa(), w = poe(p, 'War Briar', 'ia', '1,6'), b = poe(p, 'Battleborn', 'eu', '2,9'); const v = b.vida; roda(p.moveMinion(w)); assert(vizinhos(w.h).includes(b.h)); assert.equal(b.vida, v - 1); w.moveu = false; roda(p.moveMinion(w)); assert.equal(b.vida, v - 1, 'quem já estava ao lado não leva de novo');
  const q = mesa(), t = poe(q, 'Treed', 'ia', '5,6'); assert.equal(q.dura(t, 3), 2); q.spires = []; const s = roda(q.poeSpire(q.pecaFaccao('Dispatch Platform').id, 0, '4,9', 'eu', ['alcance', 'ataque', 'fortificação'])); t.h = '4,7'; roda(q.ataca(t, q.alvosIA(t)[0])); assert.deepEqual(s.melhorias, ['alcance', 'fortificação'], 'Ram tira o ataque');
});
test('Camouflage e Cover', () => {
  const p = mesa(), d = poe(p, 'Drang', 'eu', '0,9'); assert.equal(p.dist('0,9', '-2,7'), 2); assert(!p.alvos(d).some(t => t.x === p.spireEm('-2,7'))); d.h = '-1,8'; assert(p.alvos(d).some(t => t.x === p.spireEm('-2,7')));
  const t = poe(p, 'Taproot', 'ia', '-2,9'); assert.equal(p.reduz(t, 3, d), 1); t.h = '0,9'; assert.equal(p.reduz(t, 3, d), 3);
});
test('Capture prende minion de facção até o gate levar dano', () => {
  const p = mesa(), v = poe(p, 'Vineherald', 'ia', '1,12', { lado: 1, melhorias: ['ataque', 'ataque', 'ataque', 'ataque'] }), b = poe(p, 'Battleborn', 'eu', '1,14'), id = b.peca, antes = p.noBarracks(id); roda(p.ataca(v, p.alvos(v).find(t => t.x === b))); assert(b.fora); assert.equal(p.noBarracks(id), antes, 'saiu do mapa, mas segue preso'); roda(p.fereGate('ia', 1)); assert.equal(p.noBarracks(id), antes + 1);
});
test('Hunter, Leech, Assist e Spire Shot', () => {
  const p = mesa(), a = poe(p, 'Awsh', 'eu', '1,12'), m = poe(p, 'Rogue Grizzled Oak', 'neutro', '2,13'); assert.equal(p.alvos(a).find(t => t.x === m)?.dano ?? p.ataque(a, m), 2);
  const l = poe(p, 'Londil', 'eu', '1,6', { vida: 1 }), t = poe(p, 'Treed', 'ia', '2,7', { vida: 1 }); p.vez = 'eu'; roda(p.ataca(l, p.alvos(l).find(x => x.x === t)), q => q.opcoes.length - 1); assert(t.fora); assert.equal(l.vida, 2);
  const q = mesa(), lo = poe(q, 'Lostomire', 'eu', '1,12'), dr = poe(q, 'Drang', 'eu', '1,14', { lado: 1 }), w = poe(q, 'War Briar', 'ia', '0,11', { vida: 1 }); roda(q.ataca(dr, q.alvos(dr).find(x => x.x === w)), r => /Lostomire/.test(r.texto) ? 'ataque' : 0); assert.deepEqual(lo.melhorias, ['ataque']);
  const s = roda(q.poeSpire(q.pecaFaccao('Dispatch Platform').id, 0, '2,13', 'eu', ['ataque', 'alcance'])); assert(q.destinosHeroi(dr).some(c => c.fim === '2,13')); assert(!q.inativa(s)); roda(q.anda(dr, [{ h: '2,13' }])); assert.equal(q.alcanceDe(dr), 4); assert(q.inativa(s)); assert.deepEqual(q.alvosDaSpire(s), []);
});
test('pesquisa: pegar ao lado antes de mover, cair com o herói, contar na fortaleza', () => {
  const p = mesa(2), a = poe(p, 'Awsh', 'eu', '0,1'), d = poe(p, 'Dywen', 'ia', '0,3'); a.h = '1,2'; roda(p.moveHeroi(a), r => /pesquisa/.test(r.texto) ? 'Pegar' : 'Não mover'); assert.equal(a.item, 1); assert.deepEqual(p.itens.map(i => i.n), [2]); assert(d);
  roda(p.fere(a, 9, { lado: 'ia' })); assert.deepEqual(p.itens.find(i => i.n === 1), { n: 1, h: '1,2' }); const b = poe(p, 'Drang', 'eu', '2,3'); poe(p, 'War Briar', 'ia', '1,2'); let perguntou = false; roda(p.moveHeroi(b), r => { perguntou ||= /pesquisa/.test(r.texto); return r.opcoes.length - 1; }); assert(!perguntou, 'com uma unidade em cima, não dá para pegar');
  b.item = 1; b.h = '1,14'; roda(p.anda(b, [{ h: '1,16', para: true }])); assert.deepEqual(p.coletadas, [1]); assert(!p.cumpridos.has('pesquisa')); b.item = 2; p.unidades.push(b); p.recolhe(b); assert(p.cumpridos.has('pesquisa'));
});
test('posto: a marca passa ao gate quando as 3 caem; perder uma spire lá é derrota', () => {
  const p = semDados(mesa()), b = poe(p, 'Battleborn', 'eu', '1,14'); roda(p.escolheMarca('eu')); assert(['6,11', '7,10'].includes(p.marcaDe(b))); for (const s of p.spires.filter(s => s.posto)) while (!s.fora) roda(p.tiraMelhoria(s, { lado: 'eu' })); assert(p.cumpridos.has('posto')); assert.equal(p.marcaDe(b), p.gate('ia'));
  const plat = p.pecaFaccao('Dispatch Platform').id, t = poe(p, 'Taproot', 'ia', '1,4'); assert.equal(p.marcaDe(t), p.gate('eu')); const s = roda(p.poeSpire(plat, 0, '7,8', 'eu', ['ataque'])); assert.equal(p.marcaDe(t), '7,8'); assert.throws(() => roda(p.tiraMelhoria(s, { lado: 'ia' })), x => x === undefined || true); assert.equal(p.fim.venceu, false);
});
test('gate inimigo derrubado: só vence quem já cumpriu um objetivo', () => {
  for (const c of [[], ['pesquisa']]) { const p = mesa(); c.forEach(x => p.cumpre(x)); p.gates.ia.vida = 0; try { p.confereGates(); } catch { /* FIM */ } assert.equal(p.fim.venceu, c.length > 0); assert.equal(p.fim.renown, c.length); }
});
test('Drang na wave 5 ganha alcance; a IA compra herói, senão minion, senão terreno', () => {
  const p = mesa(), id = n => acha(p, n).id; p.oferta = [id('Nomad'), id('Londil'), id('Roa')]; roda(p.compraIA(['hero', 'minion', 'terra'])); assert.equal(p.mercIA, id('Roa'), 'o mais caro'); p.oferta = [id('Nomad'), id('Babel'), id('Elite Duelist')]; roda(p.compraIA(['hero', 'minion', 'terra'])); assert.equal(p.mercIA, id('Elite Duelist'));
  p.wave = 3; p.preparoIA(2); assert.deepEqual(p.fila.ia.map(u => p.nome(u)), ['Taproot', 'Taproot', 'Taproot', 'Elite Duelist']);
});
test('partidas inteiras ao acaso terminam e se refazem iguais', () => {
  const fins = {}; for (let s = 1; s <= 60; s++) {
    const p = joga(nova(s, 1 + s % 3), s * 31, q => { for (const u of q.unidades) assert(q.hexes.has(u.h) && (u.vida > 0 || u.vida === 0), `${q.nome(u)} ${u.h}`); const hs = q.unidades.filter(u => !u.poleiro).map(u => u.h); assert.equal(new Set(hs).size, hs.length, 'duas unidades no mesmo hex'); });
    fins[p.fim.texto.replace(/ \(.*?\)/, '')] = (fins[p.fim.texto.replace(/ \(.*?\)/, '')] || 0) + 1; const q = nova(s, 1 + s % 3, p.respostas); assert.deepEqual(q.fim, p.fim); assert.equal(q.log.length, p.log.length);
  }
  if (process.env.VER) console.log(fins);
});
test('Dywen empurrada para o próprio gate, sem vizinho livre, volta à fortaleza e sai na wave seguinte', () => {
  const p = mesa(), d = poe(p, 'Dywen', 'ia', '0,1', { vida: 3 }), t = poe(p, 'Taproot', 'ia', '1,0'); p.darb = d; for (const h of ['1,2', '0,3', '-1,2', '-1,0', '0,-1']) if (p.hexes.has(h) && p.hexes.get(h).t >= 0) poe(p, 'War Briar', 'ia', h);
  roda(p.desloca(d, p.gate('ia'), t)); assert(!p.unidades.includes(d)); assert.equal(p.casasIA[0], d); p.preparoIA(1); assert.equal(p.fila.ia.at(-1), d); assert.equal(d.vida, 3);
});
test('gate derrubado na última wave: os objetivos "no fim da wave" contam; antes dela, não', () => {
  const cai = (c, w, prepara) => { const p = new Partida(DADOS, { cenario: c, semente: 1, revisao: REVISAO, renown: 1 }); p.limite = 0; prepara(p); p.wave = w; p.gates.ia.vida = 0; try { p.confereGates(); } catch { /* FIM */ } return p.fim.renown; };
  const sem = p => { p.spires = p.spires.filter(s => s.dono !== 'ia'); }; assert.equal(cai('ignition', 3, sem), 1); assert.equal(cai('ignition', 4, sem), 3); assert.equal(cai('ignition', 4, () => {}), 1);
  const posto = p => { sem(p); const q = p.pecaFaccao('Dispatch Platform').id; for (const h of p.posto) p.spires.push({ spire: true, id: ++p.contador, peca: q, lado: 0, dono: 'eu', h, melhorias: ['ataque'], usou: {} }); }; assert.equal(cai('expansion', 4, posto), 0); assert.equal(cai('expansion', 5, posto), 1);
});
test('construir: avisa do risco do posto, da sexta torre e dos wells fora da influência', () => {
  const p = mesa(); p.spires = []; p.source = 20; p.vez = 'eu'; const g = h => p.hexes.get(h).g, disp = acha(p, 'Dispatch Platform').id, perg = []; const ergue = h => p.spires.push({ id: 900 + p.spires.length, spire: true, peca: disp, lado: 0, dono: 'eu', h, melhorias: ['ataque', 'alcance'], usou: {} });
  const obra = () => { perg.length = 0; roda(p.constroi(), q => { perg.push(q); return /^Em qual hex/.test(q.texto) ? 'Desistir' : 0; }); return perg.find(q => /^Em qual hex/.test(q.texto)).avisos.map(a => a.t).join(' | '); };
  const longe = p.wells('eu').filter(h => !p.influente(h)); assert(longe.length > 0); assert.match(obra(), /Fora da sua influência/); assert.doesNotMatch(obra(), /cenário está perdido/);
  const [a, b] = p.posto; assert(p.wells('eu').includes(b)); ergue(a); assert.match(obra(), /do posto: se uma torre sua cair ali, o cenário está perdido/); assert(p.influencia().has(g(b)) || g(a) !== g(b));
  assert.equal(p.emRisco().length, 1); p.spires[0].melhorias.push('fortificação'); assert.equal(p.emRisco().length, 0, 'com três golpes pela frente, não insiste');
  assert.equal(p.semObra().length, 0); for (const h of p.wells('eu').filter(h => !p.posto.includes(h)).slice(0, 4)) ergue(h); if (p.minhasSpires().length === 5 && p.tiposDeSpire().some(t => p.ondeCabe(t).length)) assert.match(obra(), /6ª torre/); while (p.minhasSpires().length < 6) ergue(p.wells('eu')[0]); assert.match(p.semObra()[0].t, /6 torres, o máximo/); assert.equal(p.tiposDeSpire().length, 0);
});
test('influência dos inimigos: a do gate deles e a das torres deles, e de um retrato da mesa', () => {
  const p = mesa(); p.spires = []; const so = p.influencia('ia'); assert(so.size >= 1); const w = p.wells('ia').find(h => !p.hexes.get(h).g.startsWith('f') && !so.has(p.hexes.get(h).g)); const t = { id: 950, spire: true, peca: acha(p, 'Reetall').id, lado: 0, dono: 'ia', h: w, melhorias: ['ataque'], usou: {} };
  assert(p.influencia('ia', [t]).has(p.hexes.get(w).g)); assert.equal(p.influencia('ia').size, so.size, 'o retrato não muda a mesa'); assert(!p.influencia('eu', [t]).has(p.hexes.get(w).g) || p.influencia('eu').has(p.hexes.get(w).g));
});
