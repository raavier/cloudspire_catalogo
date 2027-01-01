// A caverna (Lost Caverns): quem entra, o que ela diz, e o que muda na revisão 7.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Partida, REVISAO } from '../motor/partida.js';
import { vizinhos, nomeHex } from '../motor/mapa.js';
import { DADOS } from './base.js';

const CAVERNA = DADOS.pecas.find(p => p.lados[0].talentos?.some(t => t.nome === 'Secret Passage') && p.conjunto === 'Landmarks: Base').id;
/** Um herói seu colado numa caverna já aberta, que tem landmarks fechados por perto. */
function mesa(revisao = REVISAO) {
  const p = new Partida(DADOS, { cenario: 'annihilation', semente: 3, revisao, renown: 1 }); p.limite = 0;
  const m = p.marcos.find(m => p.trocasDaCaverna(m).length); Object.assign(m, { peca: CAVERNA, aberto: true, vida: 0 });
  const u = p.novo(p.peca(p.dados.pecas.find(x => x.lados[0].nome === 'Awsh').id).id, 0, 'eu', { h: vizinhos(m.h).find(h => p.hexes.get(h)?.t === 0 && p.livre(h)) }); p.unidades.push(u);
  return { p, m, u, entra: () => p.destinosHeroi(u).find(c => c.fim === m.h), fecha: () => { const l = p.trocasDaCaverna(m); p.marcos = p.marcos.filter(x => !l.includes(x)); } };
}

test('com um landmark fechado ao lado, a caverna leva o herói até ele', () => {
  const { p, m, u, entra } = mesa(), de = m.h, l = p.trocasDaCaverna(m), c = entra(); assert.ok(c);
  assert.match(p.textoDaCaverna(m.h, u), /troca de lugar/); assert.ok(p.estadoDaCaverna(m).ok); for (const x of l) assert.ok(p.estadoDaCaverna(m).t.includes(nomeHex(x.h)));
  const g = p.anda(u, c.rota); let r = g.next(); while (!r.done) r = g.next(0);
  assert.notEqual(m.h, de); assert.equal(u.h, m.h); assert.ok(l.some(x => x.h === de));
});
test('sem landmark fechado ao lado: na revisão 7 o herói entra e para; antes, não entrava', () => {
  const novo = mesa(); novo.fecha(); const de = novo.m.h, c = novo.entra(); assert.ok(c);
  assert.match(novo.p.textoDaCaverna(de, novo.u), /sem trocar/); assert.equal(novo.p.estadoDaCaverna(novo.m).ok, false); assert.match(novo.p.estadoDaCaverna(novo.m).t, /sem destino.*parar aqui/);
  const passos = [...novo.p.anda(novo.u, c.rota)]; assert.equal(passos.length, 0); assert.equal(novo.u.h, de); assert.equal(novo.m.h, de); assert.equal(novo.m.vida, 0);
  const sai = novo.p.destinosHeroi(novo.u).find(x => x.passos === 1 && x.fim !== de); [...novo.p.anda(novo.u, sai.rota)]; assert.equal(novo.m.vida, 1, 'a vida volta quando o herói sai'); assert.equal(novo.entra(), undefined);
  const velho = mesa(6); velho.fecha(); assert.equal(velho.entra(), undefined); assert.match(velho.p.estadoDaCaverna(velho.m).t, /não podem entrar/);
});
test('dois heróis não cabem na caverna', () => {
  const { p, m, u, fecha, entra } = mesa(); fecha(); p.unidades.push(p.novo(u.peca, 0, 'eu', { h: m.h })); assert.equal(entra(), undefined);
});
test('revelar o último destino da caverna pede atenção, e só ele', () => {
  const { p, m } = mesa(), l = p.trocasDaCaverna(m); for (const x of l.slice(1)) assert.deepEqual(p.avisoDaCaverna(x), []);
  p.marcos = p.marcos.filter(x => x === l[0] || !l.includes(x)); const a = p.avisoDaCaverna(l[0]); assert.equal(a.length, 1); assert.ok(a[0].t.includes(nomeHex(m.h)));
  m.vida = 1; assert.equal(p.avisoDaCaverna(l[0]).length, 1, 'vale também antes de abrir a passagem'); m.aberto = false; assert.deepEqual(p.avisoDaCaverna(l[0]), []);
});
