// A carteira de renown da campanha: o que se ganhou, o que já se gastou em vantagens e o que ainda está guardado.
// Nada disso é gravado à parte: sai das próprias partidas, que já ficam na conta.

// Regra da casa: só a vitória gasta. No livro (p. 30), a vantagem usada numa derrota não volta.
/** A partida em andamento prende o que foi usado nela; a derrota e o abandono devolvem. */
const gastou = d => d.estado === 'jogando' || d.estado === 'fim' && !!d.fim?.venceu;
/** A compra volta junto com o uso. A que ficou guardada numa partida perdida continua guardada, como no livro. */
const comprou = d => gastou(d) || d.estado === 'fim' && !d.config.vantagens.usa?.includes(d.config.vantagens.compra);
/** `docs`: as partidas de quem joga. `renownDe(cenario)`: o melhor resultado lá. Só vale o renown dos capítulos anteriores ao cenário `k`. */
export function carteira(jogo, k, docs, renownDe) {
  const J = jogo[k], lista = J.vantagens || [], meus = docs.filter(d => d.config?.vantagens && jogo[d.cenario]?.jogador === J.jogador);
  const ganho = lista.length ? Object.entries(jogo).filter(([, x]) => x.jogador === J.jogador && x.capitulo < J.capitulo).reduce((n, [c]) => n + renownDe(c), 0) : 0;
  const compradas = new Set(meus.filter(comprou).map(d => d.config.vantagens.compra).filter(Boolean)), usadas = new Set(meus.filter(gastou).flatMap(d => d.config.vantagens.usa || []));
  const gasto = lista.filter(v => compradas.has(v.id)).reduce((n, v) => n + v.custo, 0), livre = Math.max(0, ganho - gasto);
  const itens = lista.map(v => ({ ...v, estado: usadas.has(v.id) ? 'usada' : compradas.has(v.id) ? 'guardada' : v.custo <= livre ? 'compra' : 'cara' }));
  return { ganho, gasto, livre, itens, tem: itens.some(v => v.estado === 'guardada' || v.estado === 'compra') };
}
/** Confere a escolha feita na tela e a devolve pronta para a configuração da partida, ou null se não há nada nela. */
export function escolha(c, { compra = null, usa = [] } = {}) {
  const e = id => c.itens.find(v => v.id === id)?.estado;
  if (compra && e(compra) !== 'compra' || usa.some(id => id !== compra && e(id) !== 'guardada')) throw new Error('Vantagem que não dá para usar');
  return compra || usa.length ? { compra, usa: [...usa] } : null;
}
