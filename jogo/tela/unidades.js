// Quem existe em cada facção, os dois lados de cada ficha e como cada um evolui.
import { el, icone, rosto, rico, obras, deQuem } from './util.js';
import { num, nomeTal } from './cartao.js';
import { tudo } from './cenas.js';

let P, C, abre; export const usa = (p, c, a) => { P = p; C = c; abre = a; };
const dono = d => d === 'eu' ? P.cen.jogador : P.cen.ia, s = (n, t) => `${n} ${t}${n === 1 ? '' : 's'}`;
const viva = p => p.tipo === 'minion' || p.tipo === 'hero';
/** O avanço que promove a peça, se for desta facção: [construção, avanço]. */
const avancoDe = p => { const a = P.promovido(p.id); if (!a || p.conjunto !== P.cen.jogador) return null; const e = P.faccao.estruturas.find(e => e.nome === a[0]); return [e, e.avancos.find(x => x.nivel === a[1])]; };

// ---- diferença entre os dois lados
const alcance = f => f.talentos?.find(t => t.nome === '# Range')?.valor, atributos = f => ({ vida: f.vida, ataque: f.ataque, passos: f.movimento, alcance: alcance(f) });
const tals = f => (f.talentos || []).filter(t => t.nome !== '# Range').map(nomeTal);
/** O que muda do primeiro lado para o segundo, em palavras: "passos 2 → 1, ganha Assault". */
export function muda(p) {
  const [a, b] = p.lados, A = atributos(a), B = atributos(b), ta = tals(a), tb = tals(b);
  return [...Object.keys(A).filter(k => A[k] !== B[k]).map(k => `${k} ${A[k] ?? 0} → ${B[k] ?? 0}`), a.terreno !== b.terreno && b.terreno && `também anda em ${b.terreno}`, ...tb.filter(t => !ta.includes(t)).map(t => 'ganha ' + t), ...ta.filter(t => !tb.includes(t)).map(t => 'perde ' + t)].filter(Boolean).join(', ') || 'os números são os mesmos';
}
/** Como a peça passa para o lado ★. `x` é a ficha em jogo, se houver. */
export function evolui(p, d, x) {
  if (!viva(p)) return null;
  if (p.lados[0].nome === 'Elfinkaze') return 'Não evolui. Não vem na pilha: sai das torres com o talento Elfin.';
  if (d === 'ia' && P.cen.heroi_ia.marca === 'yrtel' && p.lados[0].nome === P.cen.heroi_ia.nome) return 'Não ganha peças. Vira a ficha a cada vez que usa o talento do lado em que está.';
  if (d === 'ia' && p.tipo === 'hero') return p.lados[0].nome !== P.cen.heroi_ia.nome ? 'Cada inimigo que derrota dá +1 de ataque, até a capacidade.' : P.cen.heroi_ia.nivel === 'alterna' ? 'Cada inimigo que derrota dá uma melhoria, alternando alcance e ataque, sem limite.' : P.cen.heroi_ia.nivel === 'fortificação' ? 'Cada inimigo que derrota dá uma fortificação, sem limite.' : 'Cada inimigo que ele derrota dá +1 de ataque, sem limite.';
  if (d === 'ia' && (x?.lado || 0) === 0 && p.lados[0].talentos?.some(t => t.nome === 'Summon')) return 'Com exatamente 1 de vida, vira a ficha e chama a unidade da wave para cima dele. Um golpe que o derrube de uma vez evita isso.';
  if (d === 'ia') return 'Neste cenário não evolui: entra no lado que a wave manda.';
  if (d !== 'eu') return null;
  if (!p.lados[1]) return 'Não evolui: só tem este lado.';
  if (p.tipo === 'hero') {
    const cabe = p.lados[x?.lado || 0].capacidade || 0; if (!x) return `Evolui derrotando inimigos. As ${cabe} primeiras derrotas dão uma peça cada (ataque ou fortificação); com ${s(cabe, 'peça')}, a próxima vira a ficha para o lado ★, e as peças saem.`;
    const n = x.melhorias.length; return n < cabe ? `Peças: ${n} de ${cabe}. Cada inimigo derrotado dá mais uma.` : x.lado ? `Peças: ${n} de ${cabe}, já no lado ★: está no máximo.` : `Peças: ${n} de ${cabe}. O próximo inimigo derrotado pode virá-lo para o lado ★, e as peças saem.`;
  }
  const v = avancoDe(p); if (!v) return null; const [e, a] = v;
  return P.avancou(e.nome, a.nivel) ? `${a.nome} está valendo: todo ${p.lados[0].nome} entra no lado ★.` : x?.lado ? 'Já está no lado ★.' : `Vira ★ com o avanço ${a.nome} (${e.nome} ${a.nivel}, ${a.custo} Source). Derrotar inimigos não muda nada.`;
}

// ---- recompensa, peças e grupo
const e2 = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0];
/** O que você ganha com esta peça, se ela não for sua. */
export function ganho(p, f, d) {
  const r = f.recompensa || {}, l = [r.source && `${r.source} Source`, r.reliquia && (r.reliquia > 1 ? `${r.reliquia} relíquias` : '1 relíquia'), r.spire && '1 torre de graça no hex dele, já com as melhorias iniciais, se couber no seu limite de torres'].filter(Boolean);
  return d === 'eu' || !l.length ? null : `${p.tipo === 'landmark' ? 'Se você usar Overload nele' : 'Se você derrotar'}: ganha ${e2(l)}.`;
}
/** Quem pode ir logo embaixo de um minion nosso, deste lado da ficha. */
function sob(p, lado) {
  const u = (q, l) => ({ peca: q.id, lado: l, melhorias: [] }), eu = u(p, lado), valendo = q => { const a = P.promovido(q.id); return a && P.avancou(...a) ? 1 : 0; };
  if (['Stubborn', 'Lone Wolf'].some(t => P.tem(eu, t))) return 'ninguém, porque não entra em grupo';
  const l = P.dados.pecas.filter(q => q.conjunto === P.cen.jogador && q.tipo === 'minion' && (q !== p || p.qtd > 1) && P.podeEmbaixo(u(q, q === p ? lado : valendo(q)), eu)).map(q => (q === p ? 'outro ' : '') + q.lados[0].nome);
  return l.length ? e2(l) + (P.tem(eu, 'Transport') ? ' (exatamente 1, obrigatório)' : '') : 'ninguém';
}
/** As linhas curtas de regra de uma peça: o que rende, se age, quantas peças leva e quem vai embaixo. `lado` nulo: os dois. */
export function regras(p, d, lado = null) {
  const l = [], minion = /minion/.test(p.tipo); if (lado != null) l.push(ganho(p, p.lados[lado], d));
  if (d === 'neutro' && p.tipo === 'landmark minion') l.push('Não anda nem ataca: só revida, uma vez por turno, quando sobrevive ao golpe.');
  if (d === 'eu' && p.tipo === 'hero') { const c = p.lados[lado || 0].capacidade || 0; l.push(`Leva até ${s(c, 'peça')} de melhoria. Não entra em grupo.`); }
  if (d === 'eu' && minion) {
    const a = sob(p, lado || 0), b = lado == null && p.lados[1] ? sob(p, 1) : a; l.push('Não leva peças de melhoria.', `Na fase Preparo, embaixo dele pode ir: ${a}.${b !== a ? ` No lado ★: ${b}.` : ''}`);
  }
  return l.filter(Boolean).map(t => el('p', { class: 'peq regra' }, t));
}

// ---- os dois lados
const libera = { 'Siege Tower': ['Smelter', 1], 'Lance Launcher': ['Smelter', 1], 'Regal Lookout': ['Academy Peak', 1], Minaret: ['Academy Peak', 1] };
const p_ = f => P.dados.pecas.find(p => p.lados.includes(f))?.conjunto;
/** Preço, espaço para peças e se já dá para construir. */
function torre(f) {
  const n = Object.values(f.melhorias || {}).reduce((a, b) => a + b, 0), cabe = Math.max(0, (f.capacidade || 0) - n), a = P.faccao.nome === p_(f) && libera[f.nome], falta = a && !P.avancou(...a) && P.faccao.estruturas.find(e => e.nome === a[0]).avancos.find(x => x.nivel === a[1]);
  return `Custa ${f.custo?.source ?? '?'} Source. ${cabe ? `${cabe > 1 ? `Cabem mais ${cabe} peças` : 'Cabe mais 1 peça'}.` : 'Não cabe mais nenhuma peça por compra.'}${falta ? ` Só depois do avanço ${falta.nome} (${a[0]} ${a[1]}, ${falta.custo} Source).` : ''}`;
}
function face(p, i) {
  const f = p.lados[i], o = p.lados[1 - i], A = atributos(f), B = o && atributos(o), cor = k => i && B ? (A[k] ?? 0) > (B[k] ?? 0) ? ' sobe' : (A[k] ?? 0) < (B[k] ?? 0) ? ' desce' : '' : '', n = (ic, k) => A[k] != null && num(ic, A[k], k, ic + cor(k));
  return el('div', { class: 'face' }, el('div', { class: 'quem' }, rosto(f.img), el('b', {}, i ? f.promovido ? 'Lado ★' : 'Outro lado' : 'Lado normal')), el('div', { class: 'nums' }, n('vida', 'vida'), n('ataque', 'ataque'), n('movimento', 'passos'), n('alcance', 'alcance'), p.tipo === 'spire' && Object.entries(f.melhorias || {}).filter(x => x[1]).map(([k, v]) => num(k, v, k)), f.capacidade > 0 && num('estrela', f.capacidade, f.capacidade > 1 ? 'peças' : 'peça')), p.tipo === 'spire' && p.conjunto !== P.cen.ia && el('small', {}, torre(f)), f.terreno && el('small', {}, `Anda também em ${f.terreno}.`), p.conjunto === P.cen.ia && f.recompensa?.source && el('small', { class: 'rende' }, `Se você derrotar: ${f.recompensa.source} Source.`));
}
const lista = (p, ia) => {
  const L = new Map(); p.lados.forEach((f, i) => (f.talentos || []).forEach(t => { const v = L.get(t.nome); L.set(t.nome, { t, em: [...v?.em || [], i], n: v && v.t.valor !== t.valor ? `${nomeTal(v.t)} → ${nomeTal(t)}` : nomeTal(t) }); }));
  return [...L.values()].map(({ t, em, n }) => { const x = C.talentos[t.nome] || {}; return el('div', { class: 'tal' }, el('b', {}, n), p.lados[1] && em.length < 2 && el('i', { class: em[0] ? 'novo' : 'sai' }, em[0] ? p.lados[1].promovido ? 'só no ★' : 'só no outro lado' : 'só no normal'), el('p', {}, rico((ia && x.pt_ia) || x.pt || x.texto || ''))); });
};
/** A ficha com os dois lados, lado a lado. */
export function lados(p, d) {
  const f = p.lados[0], fora = P.noBarracks(p.id), q = p.qtd - fora, custo = f.custo?.cp ? `${f.custo.cp} CP` : f.custo?.source ? `${f.custo.source} Source` : null, w = d === 'ia' ? P.cen.waves.flatMap((w, i) => [...w.ia.flat(), w.invoca || ''].some(n => n.replace('*', '') === f.nome) ? [i + 1] : []) : [];
  return el('div', { class: 'uni cf ' + d }, el('header', {}, el('div', {}, el('h3', {}, f.nome), el('small', {}, [p.tipo === 'hero' ? 'herói' : p.tipo === 'spire' ? 'torre' : 'minion', d === 'eu' && (p.tipo === 'minion' || !P.cen.heroi && f.nome !== P.cen.heroi_inicial) && custo, w.length && `wave${w.length > 1 ? 's' : ''} ${w.join(', ')}`, p.tipo !== 'hero' && p.conjunto === dono(d) ? `${Math.max(0, fora)} de ${conta(p).total} no barracks` : q > 0 && `${q} em jogo ou na pilha`].filter(Boolean).join(' · ')))),
    el('div', { class: 'faces' }, p.lados.map((_, i) => face(p, i))), viva(p) && el('p', { class: 'evolui' }, icone('estrela'), el('span', {}, evolui(p, d))), regras(p, d), lista(p, d === 'ia'));
}
/** Dentro do tabuleiro: quem o avanço promove ou libera, com a ficha de antes e a de depois. */
export function efeito(d, e, a, clica) {
  const nomes = { Smelter1: ['Siege Tower', 'Lance Launcher'], 'Academy Peak1': ['Regal Lookout', 'Minaret'] }[e.nome + a.nivel];
  const l = P.dados.pecas.filter(p => p.conjunto === dono(d) && (nomes ? p.tipo === 'spire' && nomes.includes(p.lados[1]?.nome) : d === 'eu' && viva(p) && P.promovido(p.id)?.join('') === e.nome + a.nivel));
  return l.map(p => el(clica ? 'button' : 'div', { class: 'troca', onclick: clica ? () => clica(p) : null }, !nomes && [rosto(p.lados[0].img), icone('segue')], rosto(p.lados[1].img), el('span', {}, el('b', {}, p.lados[1].nome, !nomes && ' ★'), nomes ? (p.lados[1].talentos || []).map(nomeTal).join(', ') || 'torre nova' : muda(p), clica && el('small', {}, nomes ? 'ver a ficha' : 'ver os dois lados'))));
}

// ---- listas
/** Quantas fichas há de cada tipo e quantas ainda estão no barracks. Heróis são únicos, e mercenários não voltam: ficam fora da conta. */
export const conta = (p, E) => ({ livres: Math.max(0, P.noBarracks(p.id, E)), total: p.qtd - (P.removidos.get(p.id) || 0) });
const nomesDe = p => [...new Set(p.lados.map(f => f.nome))].join(' ou ');
function estoque(d, pecas) {
  const bloco = (t, l) => l.length > 0 && el('div', { class: 'estoque' }, el('h4', {}, t), el('ul', {}, l.map(p => {
    const { livres, total } = conta(p); return el('li', { class: livres ? null : 'acabou' }, rosto(p.lados[0].img), el('span', {}, nomesDe(p), el('span', { class: 'pinos', 'aria-hidden': 'true' }, Array.from({ length: total }, (_, i) => el('i', { class: i < livres ? 'cheio' : null })))), el('b', { 'aria-label': `${livres} de ${total} no barracks` }, `${livres}/${total}`));
  })));
  return el('div', {}, el('h3', { class: 'sub-t' }, 'No barracks agora'), el('p', {}, d === 'eu' ? `O que ainda dá para mandar ou construir. Quando chega a zero, só volta a dar quando uma sua cair ou voltar. Os dois nomes de uma torre são os lados da mesma ficha. E são no máximo 6 torres suas ao mesmo tempo: você tem ${P.minhasSpires().length}.` : 'O que eles ainda têm para pôr em jogo.'),
    el('div', { class: 'estoques' }, bloco('Torres', pecas.filter(p => p.tipo === 'spire')), bloco('Minions', pecas.filter(p => p.tipo === 'minion'))));
}
/** Quem pode aparecer neste cenário: [podem, não podem]. */
function elenco(d) {
  const J = P.cen, todas = P.dados.pecas.filter(p => p.conjunto === dono(d) && viva(p)).map(p => P.peca(p.id)), n = new Set(d === 'eu' ? J.heroi ? [J.heroi.nome] : todas.filter(p => p.tipo === 'hero' && !J.fora.includes(p.lados[0].nome)).map(p => p.lados[0].nome) : [J.heroi_ia.nome || '', J.bomba_gasta || '', ...J.waves.flatMap(w => [...w.ia.flat(), w.invoca || '']), ...J.evento.map(e => /^(reforco|posta)$/.test(e.op) ? e.unidade : '')].map(x => x.replace('*', '')));
  if (d === 'ia' && Object.values(J.spires).some(x => P.pecaFaccao(x.nome).lados.some(l => l.talentos?.some(t => t.nome === '# Elfin')))) n.add('Elfinkaze');
  const vem = p => n.has(p.lados[0].nome) || d === 'eu' && p.tipo === 'minion', soltas = d === 'eu' || !J.heroi ? [...new Set([...tudo(P).filter(x => x.dono === d).flatMap(x => [x, ...x.grupo || []]).map(x => x.peca), ...d === 'eu' ? P.meus : []])].map(id => P.peca(id)).filter(p => p.conjunto !== dono(d) && /minion|hero/.test(p.tipo)) : [];
  const ordem = l => l.sort((a, b) => (b.tipo === 'hero') - (a.tipo === 'hero')); return [[...ordem(todas.filter(vem)), ...soltas], todas.filter(p => !vem(p))];
}
/** As torres de um lado: as da facção e, das suas, também as compradas no Market. */
function daFaccao(d) {
  const J = P.cen, l = P.dados.pecas.filter(p => p.conjunto === dono(d) && p.tipo === 'spire'); if (d === 'eu') return [...l, ...[...new Set([...P.meus, ...P.minhasSpires().map(s => s.peca)])].map(id => P.peca(id)).filter(p => p.tipo === 'spire' && !l.includes(p))];
  const n = new Set([...Object.values(J.spires).map(x => x.nome), ...J.waves.flatMap(w => (w.construcao || []).map(c => c.nome)), ...J.evento.map(e => e.nome), ...P.spires.filter(s => s.dono === 'ia').map(s => P.face(s).nome)]); return l.filter(p => p.lados.some(f => n.has(f.nome)));
}
export function todas(d) {
  const [vem, nao] = elenco(d), torres = daFaccao(d);
  return el('div', { class: 'tabu ' + d }, el('h3', {}, `Unidades ${deQuem(dono(d))}`), estoque(d, [...torres, ...vem].filter(p => p.conjunto === dono(d))), el('h3', { class: 'sub-t' }, 'Fichas'), el('p', {}, d === 'eu' ? 'Quem você pode mandar neste cenário, com os dois lados da ficha. Em verde, o que melhora no lado ★; em vermelho, o que piora.' : 'Quem pode aparecer neste cenário, com os dois lados da ficha.'),
    el('div', { class: 'obras unis' }, vem.map(p => lados(p, d))), el('h3', { class: 'sub-t' }, 'Torres'), el('p', {}, d === 'eu' ? 'As melhorias de uma torre são também a vida dela: cada golpe tira a de baixo. Os dois lados usam a mesma ficha.' : 'As que podem aparecer neste cenário.'), el('div', { class: 'obras unis' }, torres.map(p => lados(p, d))), nao.length > 0 && el('p', {}, `Não aparecem neste cenário: ${nao.map(p => p.lados[0].nome).join(', ')}.`));
}
/** A tira de fichas do painel: quantas de cada tipo ainda estão no barracks de um lado, no retrato mostrado agora. */
export function tira(d, E) {
  const l = P.dados.pecas.filter(p => p.conjunto === dono(d) && /^(spire|minion)$/.test(p.tipo)).sort((a, b) => (b.tipo === 'spire') - (a.tipo === 'spire'));
  return el('button', { class: 'tira', 'aria-label': `Fichas no barracks ${deQuem(dono(d))}: ` + l.map(p => { const { livres, total } = conta(p, E); return `${nomesDe(p)}, ${livres} de ${total}`; }).join('; '), onclick: () => abre(todas(d)) }, el('small', {}, 'Fichas:'), l.map(p => { const { livres, total } = conta(p, E); return el('span', { class: 'fi' + (livres ? '' : ' acabou'), title: `${nomesDe(p)}: ${livres} de ${total} no barracks` }, rosto(p.lados[0].img, { classe: d }), p.tipo === 'spire' && rosto(p.lados[1].img, { classe: d + ' verso' }), el('b', {}, String(livres))); }));
}
export const botao = d => el('button', { class: 'tabu-b', onclick: () => abre(todas(d)) }, icone('vida'), el('b', {}, 'Unidades'));
/** As waves do cenário, com o rosto de quem vem. */
export function waves() {
  const cara = n => { if (n === 'Merc') return el('span', { class: 'cara' }, el('span', { class: 'rosto brasao ia' }, '?'), el('small', {}, 'mercenário')); const p = P.pecaFaccao(n.replace('*', '')), l = n.endsWith('*') ? 1 : 0; return el('button', { class: 'cara', 'data-p': `${p.id}:${l}`, onclick: () => abre(lados(p, 'ia')) }, rosto(p.lados[l].img, { classe: 'ia' }), el('small', {}, n.replace('*', '★'))); };
  return P.cen.waves.map((w, i) => el('div', { class: 'wv' + (i + 1 < P.wave ? ' foi' : i + 1 === P.wave ? ' agora' : '') }, el('p', {}, el('b', {}, `Wave ${i + 1}`), ` ${/^(Brawnen|Narora)$/.test(w.primeiro === 'eu' ? P.cen.jogador : P.cen.ia) ? 'começa a' : 'começam os'} ${w.primeiro === 'eu' ? P.cen.jogador : P.cen.ia} · você tem ${w.cp} CP${w.extra ? ` e um ${w.extra.replace('*', '★')} de graça` : ''}`),
    el('div', { class: 'grupos' }, w.ia.map(g => el('div', { class: 'grupo' + (g.length > 1 ? ' junto' : ''), title: g.length > 1 ? 'Grupo: só o primeiro luta; os outros assumem quando ele cai' : null }, g.map(cara))), w.invoca && el('div', { class: 'grupo chama', title: 'Quem os taproots chamam nesta wave' }, el('small', {}, 'Summon:'), cara(w.invoca))), obras(P.cen, i).length > 0 && el('small', { class: 'obras-w' }, obras(P.cen, i).join(' '))));
}
