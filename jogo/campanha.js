// A campanha: uma facção, os capítulos dela em ordem, o renown ganho e as vantagens compradas com ele.
// Nada disso é gravado à parte: sai das próprias partidas, que já ficam na conta. Cada uma leva em `campanha` o id da sua.

/** As partidas dos apps até a versão 13 não diziam a campanha: todas são da primeira. */
export const PRIMEIRA = 'c0';
export const daCampanha = d => d.campanha || PRIMEIRA;
/** O renown de `k` que os capítulos seguintes provam. Desde a versão 14 eles só abrem com a vitória e guardam com quanto renown começaram:
 *  é o que resta na conta de uma vitória dos apps até a versão 10, que ficava só no aparelho. */
const prova = (jogo, docs, k) => Math.max(0, ...docs.filter(d => d.campanha && jogo[d.cenario]?.herda?.cenario === k).map(d => d.config?.renown || 0));
/** Monta uma campanha. `legado` é o melhor renown do capítulo 1 nos apps até a versão 10, que não guardavam a partida. */
function monta(jogo, id, jogador, docs, legado = 0) {
  const caps = Object.entries(jogo).filter(([, J]) => J.jogador === jogador).sort((a, b) => a[1].capitulo - b[1].capitulo), capitulos = [];
  for (const [k, J] of caps) {
    const l = docs.filter(d => d.cenario === k), v = l.filter(d => d.estado === 'fim' && d.fim?.venceu).sort((a, b) => b.fim.renown - a.fim.renown)[0], antes = capitulos.at(-1), renown = Math.max(v?.fim.renown || 0, J.capitulo === 1 ? legado : 0, prova(jogo, docs, k));
    capitulos.push({ k, J, renown, venceu: renown > 0, vitoria: v || null, viva: l.filter(d => d.estado === 'jogando').sort((a, b) => b.ts - a.ts)[0] || null, derrotas: l.filter(d => d.estado === 'fim' && !d.fim?.venceu).length, aberto: J.capitulo === 1 || !!antes?.venceu && antes.J.capitulo === J.capitulo - 1 });
  }
  return { id, jogador, docs, capitulos, n: 1, renown: k => capitulos.find(c => c.k === k)?.renown || 0, total: capitulos.reduce((n, c) => n + c.renown, 0), proximo: capitulos.find(c => c.aberto && !c.venceu) || null, criada: Math.min(...docs.map(d => d.criada || d.ts)), ts: Math.max(0, ...docs.map(d => d.ts)) };
}
export const nova = (jogo, jogador) => ({ ...monta(jogo, null, jogador, []), vazia: true });
/** Todas as campanhas de quem joga, da mais antiga para a mais nova, numeradas por facção. A que só tem partidas abandonadas não aparece. */
export function campanhas(jogo, docs, legado = 0) {
  const m = new Map(); for (const d of docs) if (jogo[d.cenario]) m.set(daCampanha(d), [...m.get(daCampanha(d)) || [], d]); if (legado && !m.has(PRIMEIRA)) m.set(PRIMEIRA, []);
  const l = [...m].filter(([id, x]) => x.some(d => d.estado !== 'encerrada' || prova(jogo, x, jogo[d.cenario].herda?.cenario)) || legado && id === PRIMEIRA).map(([id, x]) => monta(jogo, id, x[0] ? jogo[x[0].cenario].jogador : 'Brawnen', x, id === PRIMEIRA ? legado : 0));
  l.sort((a, b) => (b.id === PRIMEIRA) - (a.id === PRIMEIRA) || a.criada - b.criada); const n = {}; for (const c of l) c.n = n[c.jogador] = (n[c.jogador] || 0) + 1; return l;
}


// Regra da casa: só a vitória gasta. No livro (p. 30), a vantagem usada numa derrota não volta.
/** A partida em andamento prende o que foi usado nela; a derrota e o abandono devolvem. */
const gastou = d => d.estado === 'jogando' || d.estado === 'fim' && !!d.fim?.venceu;
/** A compra volta junto com o uso. A que ficou guardada numa partida perdida continua guardada, como no livro. */
const comprou = d => gastou(d) || d.estado === 'fim' && !d.config.vantagens.usa?.includes(d.config.vantagens.compra);
/** A carteira. `docs`: as partidas da campanha. `renownDe(cenario)`: o renown ganho lá. Só vale o renown dos capítulos anteriores ao cenário `k`. */
export function carteira(jogo, k, docs, renownDe) {
  const J = jogo[k], lista = J.vantagens || [], meus = docs.filter(d => d.config?.vantagens && jogo[d.cenario]?.jogador === J.jogador);
  const ganho = lista.length ? Object.entries(jogo).filter(([, x]) => x.jogador === J.jogador && x.capitulo < J.capitulo).reduce((n, [c]) => n + renownDe(c), 0) : 0;
  const compradas = new Set(meus.filter(comprou).map(d => d.config.vantagens.compra).filter(Boolean)), usadas = new Set(meus.filter(gastou).flatMap(d => d.config.vantagens.usa || []));
  const gasto = lista.filter(v => compradas.has(v.id)).reduce((n, v) => n + v.custo, 0), livre = Math.max(0, ganho - gasto);
  const itens = lista.map(v => ({ ...v, estado: usadas.has(v.id) ? 'usada' : compradas.has(v.id) ? 'guardada' : v.custo <= livre ? 'compra' : 'cara' }));
  return { ganho, gasto, livre, itens, tem: itens.some(v => v.estado === 'guardada' || v.estado === 'compra') };
}
/** Por que não há nada para escolher, ou null se há. */
export function semEscolha(c) {
  if (c.tem) return null; const custo = Math.min(...c.itens.filter(v => v.estado === 'cara').map(v => v.custo));
  if (custo === Infinity) return 'Você já usou todas as vantagens desta campanha.';
  return `${c.livre ? `Você tem ${c.livre} de renown livre` : 'Você não tem renown livre'}, e a vantagem mais barata que falta custa ${custo}.${c.livre ? ' Ele continua guardado.' : ''}`;
}
/** Confere a escolha feita na tela e a devolve pronta para a configuração da partida, ou null se não há nada nela. */
export function escolha(c, { compra = null, usa = [] } = {}) {
  const e = id => c.itens.find(v => v.id === id)?.estado;
  if (compra && e(compra) !== 'compra' || usa.some(id => id !== compra && e(id) !== 'guardada')) throw new Error('Vantagem que não dá para usar');
  return compra || usa.length ? { compra, usa: [...usa] } : null;
}
