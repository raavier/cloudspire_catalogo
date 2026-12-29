import { readFileSync } from 'node:fs';
import { Partida, REVISAO } from '../motor/partida.js';
// Os dados ficam no repositório privado, ao lado deste.
export const DADOS = JSON.parse(readFileSync(new URL('../../../cloudspire_catalogo_dados/catalogo.json', import.meta.url)));
export const nova = (semente = 1, respostas) => new Partida(DADOS, { cenario: 'ignition', semente, revisao: REVISAO }, respostas);
/** Joga até o fim escolhendo ao acaso, com uma semente própria. */
export function joga(p, semente, cada) {
  let s = semente, n = 0; const r = m => (s = (s * 1103515245 + 12345) & 0x7fffffff) % m;
  while (p.pedido) { if (++n > 6000) throw new Error('não acaba: ' + p.pedido.texto); cada?.(p); p.responder(r(p.pedido.opcoes.length)); }
  return p;
}
