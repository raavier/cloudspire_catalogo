// Os Heirs como facção de quem joga. O cenário é de mentira: o mapa do capítulo 2 com a facção trocada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Partida, REVISAO } from '../motor/partida.js';
import { DADOS, joga } from './base.js';
import { vizinhos } from '../motor/mapa.js';

const E = DADOS.jogo.expansion, D = { ...DADOS, jogo: { mentira: { ...E, jogador: 'Heirs', heroi_inicial: 'Darb', fora: [], pesquisas: undefined, waves: E.waves.map(w => ({ ...w, extra: undefined, presente: undefined })) } } };
const novo = (semente = 1) => new Partida(D, { cenario: 'mentira', semente, revisao: REVISAO, renown: 1 });
const mesa = (...av) => { const p = novo(); p.unidades = []; p.spires = []; p.marcos = []; p.fila = { eu: [], ia: [] }; p.wave = 1; p.vez = 'eu'; p.fase = 'Onslaught'; p.log = []; p.limite = 0; p.limitadas = 2; for (const a of av) p.avancos.add(a); return p; };
const poe = (p, nome, dono, h, x = {}) => { const u = p.novo((p.porNome.get(nome) || D.pecas.find(q => q.lados[0].nome === nome)).id, x.lado || 0, dono, { h, ...x }); p.unidades.push(u); return u; };
const roda = (g, resp = () => 0) => { let r = g.next(); while (!r.done) { const a = resp(r.value), i = a instanceof RegExp ? r.value.opcoes.findIndex(o => a.test(o.texto)) : a; assert(i >= 0, `${a} não está em ${r.value.opcoes.map(o => o.texto)}`); r = g.next(i); } return r.value; };
const torre = (p, nome, h, pilha, dono = 'eu') => { const q = p.porNome.get(nome); return roda(p.poeSpire(q.id, q.lados.findIndex(f => f.nome === nome), h, dono, pilha)); };
const chao = (p, t = 0) => [...p.hexes].filter(([h, x]) => x.t === t && p.livre(h) && vizinhos(h).filter(v => p.hexes.get(v)?.t === t && p.livre(v)).length >= 2).map(x => x[0]);
const passa = q => Math.max(0, q.opcoes.findIndex(o => o.passa));

test('artigos: cada facção com o seu', () => { const p = novo(); assert.equal(p.de('eu'), 'dos Heirs'); assert.equal(p.os('eu'), 'Os Heirs'); p.cen = { ...p.cen, ia: 'Brawnen' }; assert.equal(p.de('ia'), 'da Brawnen'); assert.equal(p.os('ia', 1), 'as forças da Brawnen'); });
test('Gateport 1 dos Heirs não dá a segunda compra que o da Brawnen dá', () => {
  const p = mesa('Gateport1', 'Gateport2'); p.source = 20; p.terras = []; let n = 0; roda(p.minhaCompra(), q => { n++; assert(!q.opcoes.some(o => /Trocar todas/.test(o.texto))); return 0; }); assert.equal(n, 1);
});
test('torres: Graduation libera Regal Lookout e Minaret', () => {
  const nomes = p => p.tiposDeSpire().map(t => p.peca(t.peca).lados[t.lado].nome).sort(), p = mesa(); p.source = 20; assert.deepEqual(nomes(p), ['High Rise', 'Refuge']); p.avancos.add('Academy Peak1'); assert.deepEqual(nomes(p), ['High Rise', 'Minaret', 'Refuge', 'Regal Lookout']);
});
test('Elfin: você escolhe o lado, ou não põe; o elfinkaze anda com quem o leva', () => {
  const p = mesa(), [a] = chao(p), h = poe(p, 'Humminger', 'eu', a); roda(p.meuPouso(h), () => /Save/); const e = p.unidades.find(u => p.elfin(u)); assert.equal(e.lado, 1); assert.equal(e.sobre, h.id); assert.equal(p.movimento(e), 2); assert.equal(p.unidadeEm(a), h);
  const v = vizinhos(a).find(x => p.hexes.get(x)?.t === 0 && p.livre(x)); roda(p.anda(h, [{ h: v }])); assert.equal(e.h, v); const q = mesa(), g = poe(q, 'Humminger', 'eu', a); roda(q.meuPouso(g), passa); assert.equal(q.unidades.length, 1);
});
test('Glidebomb: 2 de dano em todos em volta, avisando antes; e só Save cura', () => {
  const p = mesa(), a = chao(p)[3], v = vizinhos(a).filter(x => p.hexes.get(x)?.t >= 0), e = poe(p, 'Elfinkaze', 'eu', a, { roost: 0, poleiro: true }), mau = poe(p, 'Treed', 'ia', v[0]), bom = poe(p, 'Joust', 'eu', v[1]); let viu; const vida = mau.vida;
  roda(p.moveMeuElfin(e), q => { if (/^Glidebomb/.test(q.texto)) { viu = q.avisos; return /^Explodir/; } return passa(q); }); assert(viu.some(x => /Joust.*seu lado/.test(x.t) && x.tom === 'ruim')); assert(viu.some(x => /Treed/.test(x.t) && x.tom === 'bom')); assert.equal(mau.vida, vida - 2); assert.equal(bom.vida, 1); assert(e.fora);
  const s = poe(p, 'Elfinkaze', 'eu', a, { lado: 1, roost: 0, poleiro: true }); roda(p.moveMeuElfin(s), q => /^Save/.test(q.texto) ? 0 : passa(q)); assert.equal(bom.vida, 3); assert(s.fora); assert.equal(mau.vida, vida - 2);
});
test('elfinkaze fora de um Roost precisa pousar ou explodir', () => {
  const p = mesa(), a = chao(p)[3], e = poe(p, 'Elfinkaze', 'eu', a, { roost: 1, solto: true }); roda(p.moveMeuElfin(e), passa); assert(e.fora, 'sem pousar, explode');
  const w = p.wells('eu').find(h => !p.hexes.get(h).g.startsWith('f') && vizinhos(h).some(v => p.hexes.get(v)?.t >= 0 && p.livre(v))), s = torre(p, 'Regal Lookout', w, ['alcance', 'ataque']), f = poe(p, 'Elfinkaze', 'eu', vizinhos(w).find(v => p.hexes.get(v)?.t >= 0 && p.livre(v)), { roost: 1, solto: true });
  roda(p.moveMeuElfin(f), q => /^Glidebomb/.test(q.texto) ? 1 : /em cima de Regal/); assert.equal(f.h, w); assert(f.poleiro); assert.equal(p.movimento(f), 3, 'assume o Roost da torre'); assert(!p.inativa(s));
});
test('Kaze Roost: Roost das torres, dos hummingers e o dado Angry Heirs, que dura uma wave', () => {
  const p = mesa(), w = p.wells('eu').filter(h => p.hexes.get(h).g === 'feu'), s = torre(p, 'High Rise', w[0], ['ataque', 'alcance']), h = poe(p, 'Humminger', 'eu', chao(p)[0]), R = x => p.talento(x, '# Roost')?.valor || 0; assert.deepEqual([R(s), R(h)], [0, 2]);
  p.avancos.add('Kaze Roost1').add('Kaze Roost2').add('Kaze Roost3'); assert.deepEqual([R(s), R(h)], [2, 3]); assert(!p.tem(s, '# Elfin')); p.rola = () => '3 Roost, 1 Elfin'; const o = p.obrasDaFaccao(); assert.equal(o.length, 1); roda(o[0].faz()); assert.deepEqual([R(s), p.talento(s, '# Elfin').valor], [3, 1]); assert.equal(p.obrasDaFaccao().length, 0, 'uma vez por wave'); roda(p.fimDaWave(), passa); assert.equal(R(s), 2);
});
test('Airstrip: quem voa sozinho sai do gate para o lado de uma torre', () => {
  const p = mesa(), g = new Set(vizinhos(p.gate('eu')).map(h => p.hexes.get(h)?.g)), W = p.wells('eu').filter(h => !p.hexes.get(h).g.startsWith('f')), perto = W.find(h => g.has(p.hexes.get(h).g)), longe = W.find(h => !g.has(p.hexes.get(h).g));
  const t = p.novo(p.porNome.get('Royal Talon').id, 0, 'eu'); p.fila.eu = [t]; const s = torre(p, 'Refuge', longe, ['ataque', 'fortificação']); assert.equal(p.voos(t).length, 0); p.avancos.add('Airstrip1'); assert.equal(p.voos(t).length, 0, 'a torre está longe'); if (perto) { torre(p, 'Refuge', perto, ['ataque', 'fortificação']); assert(p.voos(t).length > 0); }
  p.avancos.add('Airstrip2'); const l = p.voos(t).map(c => c.fim); assert(l.some(h => vizinhos(s.h).includes(h))); const d = l.find(h => vizinhos(s.h).includes(h)); roda(p.moveMinion(t), q => q.opcoes.findIndex(o => o.hex === d)); assert.equal(t.h, d); assert.equal(p.fila.eu.length, 0);
  const j = p.novo(p.porNome.get('Royal Talon').id, 0, 'eu', { grupo: [{ peca: p.porNome.get('Royal Talon').id, lado: 0, melhorias: [] }] }); p.fila.eu = [j]; assert.equal(p.voos(j).length, 0, 'agrupado não voa');
});
test('Master Training e Rally promovem', () => {
  const p = mesa('Academy Peak2'), c = chao(p), j = poe(p, 'Joust', 'eu', c[0]), v = vizinhos(c[0]).find(h => p.hexes.get(h)?.t >= 0 && p.livre(h)), x = poe(p, 'War Briar', 'ia', v, { vida: 1 }); roda(p.fere(x, 5, { lado: 'eu', u: j })); assert.equal(p.nome(j), 'Joust★'); assert.equal(j.vida, 4);
  const q = mesa(), k = poe(q, 'Keem', 'eu', c[0], { lado: 1 }), a = poe(q, 'Harrier', 'eu', v), y = poe(q, 'War Briar', 'ia', c.find(h => h !== c[0] && h !== v), { vida: 1 }); roda(q.fere(y, 5, { lado: 'eu', u: k })); assert.equal(q.nome(a), 'Harrier★');
});
test('Stables: Harrier Training, Reserves e o dado joust', () => {
  const p = mesa('Stables1', 'Stables2', 'Stables3'); roda(p.aoAvancar({ e: 'Stables', nivel: 1 })); assert.equal(p.novo(p.porNome.get('Harrier').id, 0, 'eu').vida, 3); p.source = 5; p.joust = '+2 vida';
  const w = p.wells('eu').find(h => !p.hexes.get(h).g.startsWith('f') && vizinhos(h).some(v => p.hexes.get(v)?.t === 0 && p.livre(v))); torre(p, 'Refuge', w, ['ataque', 'fortificação']); const h = poe(p, 'Harrier', 'eu', chao(p)[0]), k = poe(p, 'Harrier', 'eu', chao(p)[1]);
  roda(p.fere(h, 9, { lado: 'ia' })); assert(!p.unidades.some(u => p.nomeBase(u) === 'Joust'), 'ainda há outro minion'); roda(p.fere(k, 9, { lado: 'ia' })); const j = p.unidades.find(u => p.nomeBase(u) === 'Joust'); assert(j && vizinhos(w).includes(j.h)); assert.equal(j.vida, 5); assert.equal(p.source, 3); roda(p.fere(j, 9, { lado: 'ia' })); assert(!p.unidades.length, 'uma vez por wave');
});
test('Sanctuary: dado command, conserto do gate e minarets na fortaleza', () => {
  const p = mesa('Sanctuary1', 'Sanctuary2'); p.gates.eu.vida = 7; p.source = 5; const r = p.avulsas('fim').find(o => /^Gate Repair/.test(o.texto)); roda(r.faz()); assert.equal(p.gates.eu.vida, 8); assert.equal(p.source, 3); assert(!p.avulsas('fim').some(o => /^Gate Repair/.test(o.texto)));
  p.rola = () => '+3 CP'; const cp = p.cen.waves[0].cp; let viu; roda(p.preparo(0), q => { viu ??= q.texto; return passa(q); }); assert.match(viu, new RegExp(`^Fase Prep: ${cp + 3} CP`));
  roda(p.aoAvancar({ e: 'Sanctuary', nivel: 3 })); assert.deepEqual(p.spires.map(s => [p.nome(s), p.hexes.get(s.h).g]), [['Minaret★', 'feu'], ['Minaret★', 'feu']]);
});
test('Gateport: vender uma compra, congelar ofertas e a ficha sem ver', () => {
  const p = mesa('Gateport1', 'Gateport2', 'Gateport3'); p.meus = [p.oferta[0]]; p.source = 0; roda(p.preparo(0), q => /^Savvy/.test(q.texto) ? 0 : passa(q)); assert.equal(p.source, 4); assert.equal(p.meus.length, 0);
  p.oferta = []; p.viraMercado(); const l = [...p.oferta]; roda(p.congela()); assert.equal(p.oferta.length, 1); assert.deepEqual(p.geladas, l.slice(0, 2)); p.viraMercado(); assert.equal(p.oferta.length, 1, 'as viradas ocupam lugar'); p.oferta.push(...p.geladas.splice(0));
  p.source = 2; const cima = p.baralhoMercado.at(-1); roda(p.minhaCompra(), q => /^Sight Unseen/); assert.deepEqual(p.meus, [cima]); assert.equal(p.source, 0);
});
test('partidas inteiras com os Heirs terminam e se refazem iguais', () => {
  const usados = new Set(); for (let s = 1; s <= 40; s++) {
    const p = joga(novo(s), s * 77, q => { q.source = Math.max(q.source, s % 2 ? 0 : 12); for (const u of q.unidades) { assert(q.hexes.has(u.h)); if (u.sobre) assert.equal(q.unidades.find(x => x.id === u.sobre)?.h, u.h); } }); p.avancos.forEach(a => usados.add(a));
    if (s % 2) { const q = new Partida(D, p.config, p.respostas); assert.deepEqual(q.fim, p.fim); assert.equal(q.log.length, p.log.length); }
  } assert.equal(usados.size, 16, 'todos os avanços apareceram');
});
