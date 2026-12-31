// A faixa "Valendo agora" e a duração de relíquias e equipamentos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Partida, REVISAO } from '../motor/partida.js';
import { DADOS } from './base.js';
import { ativos, daCarta, doEquipamento } from '../tela/efeitos.js';

const novo = (cenario, semente, usa = []) => new Partida(DADOS, { cenario, semente, revisao: REVISAO, renown: 1, vantagens: { compra: null, usa } });
const rotulos = p => ativos(p).map(e => e.t), carta = n => DADOS.cartas.find(c => c.tipo === 'relíquia' && c.nome.startsWith(n));
/** Joga ao acaso, chamando `ve` antes de cada escolha. */
function anda(p, x, ve, max = 700) { for (let i = 0; !p.fim && i < max; i++) { ve(p); x = (x * 48271) % 2147483647; p.responder(x % p.pedido.opcoes.length); } }

test('toda relíquia do solo e todo equipamento da caixa base dizem quanto duram', () => {
  for (const c of DADOS.cartas.filter(c => c.tipo === 'relíquia')) assert(daCarta(c)?.nome, c.nome);
  const e = n => doEquipamento(DADOS.pecas.find(p => p.lados[0].nome === n).lados[0], DADOS.talentos).nome;
  assert.equal(e('Makeshift Wings'), 'Permanente'); assert.equal(e('Mini Harvester'), 'Permanente, 1 vez por wave'); assert.equal(e('Stave of Anvasse'), 'Permanente, 1 vez por turno'); assert.equal(e('Elax Breastplate'), 'Uso único');
});
test('cap. 4: o tipo proibido pelo dado aparece até o Preparo acabar, e some na Batalha', () => {
  const viu = new Set();
  for (let s = 1; s <= 12; s++) anda(novo('annihilation', s), s * 7919, p => {
    const t = rotulos(p).filter(x => x.startsWith('Sem ')); if (['Market', 'Build', 'Prep'].includes(p.fase)) { assert.deepEqual(t, [`Sem ${p.proibida.toLowerCase()}`]); viu.add(p.proibida); assert(ativos(p)[0].x.includes('não podem ser escolhidos')); } else if (p.fase !== 'Event') assert.deepEqual(t, [], p.fase);
  }, 150);
  assert.equal(viu.size, 3);
});
test('Hired Protection: o tipo protegido aparece, e o dado que o proibiria não', () => {
  let n = 0; for (let s = 1; s <= 12; s++) anda(novo('annihilation', s, ['hired']), s * 131, p => { if (!p.protegida) return; n++; const t = rotulos(p); assert(t.includes(`${p.protegida} a salvo do dado`)); assert(!t.includes(`Sem ${p.protegida.toLowerCase()}`)); }, 60); assert(n > 50);
});
test('cap. 3: sem Market só até a fase Market passar', () => {
  let n = 0; for (let s = 1; s <= 25; s++) anda(novo('escalation', s), s * 31, p => { const t = rotulos(p).includes('Sem Market'); assert.equal(t, p.semMercado && ['Event', 'Income', 'Market'].includes(p.fase)); if (p.semMercado) n++; }, 120); assert(n > 0);
});
test('relíquias: a permanente aparece ao guardar, a de 1 wave só depois de ligada, a de uso único nunca', () => {
  const p = novo('expansion', 1); p.minhasReliquias = [carta('Ashen').id, carta('Source').id, carta('Espionage').id]; p.ativasReliquias = []; assert.deepEqual(rotulos(p).filter(t => /Ashen|Source|Espi/.test(t)), ['Ashen Resolve']);
  p.minhasReliquias = [carta('Ashen').id]; p.ativasReliquias = [carta('Source').id]; const l = ativos(p).filter(e => /Ashen|Source/.test(e.t)); assert.equal(l.length, 2); assert.match(l[0].ate, /fim da wave/); assert.match(l[1].ate, /Permanente/);
});
test('Ball of Crystal: o próximo dado já sabido fica à vista; Campfire também', () => {
  const p = novo('annihilation', 1); p.eventoSabido = 3; assert(rotulos(p).includes('Próximo dado: 3')); p.fogueira = { ia: true }; assert(rotulos(p).includes('Heróis inimigos descansam'));
});
test('ler os efeitos não muda a partida', () => { const a = novo('annihilation', 5), b = novo('annihilation', 5); anda(a, 77, p => ativos(p), 200); anda(b, 77, () => {}, 200); assert.equal(a.log.length, b.log.length); assert.deepEqual(a.fim, b.fim); });
