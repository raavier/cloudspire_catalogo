// Hexes de topo plano em coordenadas dobradas: coluna `c` e linha `r`, em que a linha anda de 2 em 2 dentro da coluna. Chave: "c,r".
export const DIR = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]]; // N NE SE S SO NO
export const PONTA = [[1, -3], [2, 0], [1, 3], [-1, 3], [-2, 0], [-1, -3]]; // a ponta i encosta nos hexes i e i+1 do anel
export const k = (c, r) => `${c},${r}`;
export const cr = h => h.split(',').map(Number);
export const vizinhos = h => { const [c, r] = cr(h); return DIR.map(([a, b]) => k(c + a, r + b)); };
/** Gira um deslocamento `n` sextos de volta no sentido horário. */
export function gira(dc, dr, n) { let q = dc, r = (dr - dc) / 2; for (let i = 0; i < n; i++) [q, r] = [-r, q + r]; return [q, 2 * r + q]; }
/** Para que lado (índice de DIR) o gate abre: `f`, ou para cima e para baixo com o `d` dos primeiros cenários. */
export const frente = g => g.f ?? (g.d < 0 ? 0 : 3);
/** Nome curto para o texto: letra da coluna e número, de cima para baixo. */
export const nomeHex = h => { const [c, r] = cr(h); return `${String.fromCharCode(72 + c)}${r + 20}`; };
export const TERRENO = ['caminho', 'planície', 'floresta', 'montanha', 'água'];

/** Os 13 hexes de uma ilha, girada `giro` sextos de volta no sentido horário. */
export function hexesDaIlha(i, c, r, giro) {
  const l = [[k(c, r), i.centro]];
  i.anel.forEach((x, n) => { const [a, b] = DIR[(n + giro) % 6]; l.push([k(c + a, r + b), x]); });
  i.pontas.forEach((x, n) => { const [a, b] = PONTA[(n + giro) % 6]; l.push([k(c + a, r + b), x]); });
  return l;
}
/** Os 3 hexes de um earthscape, em sentido horário a partir do de cima; `lado` 1 aponta para a direita e -1 para a esquerda. */
export const trio = (c, r, lado) => lado > 0 ? [k(c, r), k(c + 1, r + 1), k(c, r + 2)] : [k(c, r), k(c, r + 2), k(c - 1, r + 1)];
/** Distâncias a partir de `de`, andando só por onde `passa(h)` deixa, até `max`. */
export function alcance(de, passa, max = Infinity) {
  const d = new Map([[de, 0]]), fila = [de];
  for (const h of fila) { const n = d.get(h) + 1; if (n > max) break; for (const v of vizinhos(h)) if (!d.has(v) && passa(v)) { d.set(v, n); fila.push(v); } }
  return d;
}
