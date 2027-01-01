import { Combate } from './combate.js';
import { MELHORIAS } from './tabuleiro.js';
import { vizinhos, alcance, nomeHex } from './mapa.js';

export class Movimento extends Combate {
  toxico(h, u) { return this.unidades.filter(x => x !== u && this.tem(x, 'Toxic Secretion') && vizinhos(x.h).includes(h)); }
  /** Elfinkaze pousados numa unidade andam com ela. */
  leva(u) { for (const x of this.unidades) if (x.sobre === u.id) x.h = u.h; }
  /** Elfin: põe os elfinkaze em cima de uma spire ou unidade da IA. */
  pousaEm(s) {
    const p = this.pecaFaccao('Elfinkaze'); if (!p || this.cen.ia !== 'Heirs' || !this.tem(s, '# Elfin')) return;
    for (let i = 0; i < this.talento(s, '# Elfin').valor && this.noBarracks(p.id) > 0; i++) { this.unidades.push(this.novo(p.id, 0, 'ia', { h: s.h, poleiro: true, roost: this.talento(s, '# Roost').valor, ...(s.spire ? {} : { sobre: s.id }) })); this.diz(`Um elfinkaze pousa em ${this.onde(s)}.`, { h: s.h, k: 'pousa' }); }
  }
  /** Ganchos dos Heirs: o elfinkaze que você põe em quem entra, e onde ele pousa. */
  *meuPouso() {}
  ninhoEm() { return null; }
  /** O que acontece com quem pisa num hex. */
  *aoEntrar(u) {
    if (!this.provocada && u.dono === 'eu' && this.hexes.get(u.h)?.g === 'i' + this.cen.heroi_ia.ilha) { this.provocada = true; if (!this.darb.fora) this.diz(`${this.nome(u)} pisa na ilha ${this.cen.heroi_ia.ilha}: ${this.nome(this.darb)} foi provocada e passa a agir.`, { h: this.darb.h, forte: 1, k: 'provoca', a: this.darb.id }); }
    for (const x of this.toxico(u.h, u)) { if (u.fora) return; this.diz(`Toxic Secretion de ${this.nome(x)}.`, { h: u.h }); yield* this.fere(u, 1, { lado: x.dono === 'neutro' ? null : x.dono }); }
  }
  rift(h) { const m = this.marcoEm(h); return m?.aberto && this.tem(m, 'Riftwalk') ? m : null; }
  caverna(h) { const m = this.marcoEm(h); return m?.aberto && this.tem(m, 'Secret Passage') ? m : null; }
  deslocavel(u, x) { return this.tem(x, 'Flying') || this.tem(x, 'Peaceful') || (x.dono === u.dono && this.heroi(x) && !this.heroi(u)) || this.esmaga(u, x); }
  /** Crush: passa por cima de quem tem menos vida e causa 2 de dano. */
  esmaga(u, x) { return this.tem(u, 'Crush') && x.dono !== 'neutro' && this.inimigo(x.dono, u.dono) && x.vida < u.vida; }

  /** Todos os caminhos sem repetir hex, com até `max` passos: {fim, passos, rota, desl, tox, rift}. */
  caminhos(u, max, de = u.h) {
    const saida = [], heroi = this.heroi(u);
    const vai = (h, rota, visto, desl, tox, rift) => {
      if (rota.length) saida.push({ fim: h, passos: rota.length, rota, desl, tox, rift });
      if (rota.length >= max || rota.at(-1)?.para) return;
      for (const v of vizinhos(h)) {
        if (visto.has(v) || !this.hexes.has(v)) continue;
        if (v === this.gates[u.dono]?.h) { if (heroi && u.dono === 'eu' && !this.fila.eu.includes(u)) saida.push({ fim: v, passos: rota.length + 1, rota: [...rota, { h: v, para: true }], desl, tox, rift }); continue; }
        const ninho = u.dono === 'eu' && this.tem(u, 'Roost Roam') && this.ninhoEm(v); if (ninho) saida.push({ fim: v, passos: rota.length + 1, rota: [...rota, { h: v, para: true, ninho }], desl, tox: tox + this.toxico(v, u).length, rift });
        const torre = this.spireEm(v); if (torre && !(torre.dono === u.dono && this.tem(u, 'Spire Shot') && !this.hexes.get(v).g.startsWith('f'))) continue;
        const marco = this.marcoEm(v), x = this.unidadeEm(v), segue = (d, passo, dd, rr) => vai(d, [...rota, passo], new Set([...visto, v, d]), dd, tox + this.toxico(d, u).length, rr);
        if (marco) {
          if (this.rift(v) && !rift && !this.tem(u, 'Stubborn')) {
            const outros = this.marcos.filter(m => m !== marco && this.rift(m.h) && this.unidadeEm(m.h)?.dono !== u.dono && !visto.has(m.h));
            if (outros.length) for (const m of outros) segue(m.h, { h: v, tele: m.h }, desl, true); else if (!x && !this.marcos.some(m => m !== marco && this.rift(m.h))) segue(v, { h: v }, desl, true);
          } else if (this.caverna(v) && heroi && u.dono === 'eu' && marco.vida <= 0 && (this.config.revisao >= 7 ? !x || x === u : this.trocasDaCaverna(marco).length)) segue(v, { h: v, para: true }, desl, rift);
          continue;
        }
        if (!torre && !this.andavel(u, v)) continue;
        if (x && x !== u) { if (this.deslocavel(u, x)) segue(v, { h: v }, desl + 1, rift); continue; }
        segue(v, { h: v }, desl, rift);
      }
    };
    vai(de, [], new Set([de]), 0, 0, false);
    return saida;
  }
  trocasDaCaverna(m) {
    const g = this.hexes.get(m.h).g, perto = new Set();
    for (const [h, x] of this.hexes) if (x.g === g) for (const v of vizinhos(h)) { const y = this.hexes.get(v); if (y && y.g !== g) perto.add(y.g); }
    return this.marcos.filter(o => !o.aberto && perto.has(this.hexes.get(o.h).g));
  }
  /** Um caminho por destino: o que menos desloca; com veneno por perto, o melhor para quem joga. */
  porDestino(l, ia) {
    const m = new Map(), melhor = (a, b) => a.desl - b.desl || (ia ? b.tox - a.tox : a.tox - b.tox) || a.rift - b.rift || a.passos - b.passos;
    for (const c of l) if (!m.has(c.fim) || melhor(c, m.get(c.fim)) < 0) m.set(c.fim, c);
    return [...m.values()];
  }
  /** Para onde um minion pode ir: `deve` se progride; senão, só movimento lateral, que é opcional. */
  destinosMinion(u, max = this.movimento(u), de = u.h) {
    const ia = u.dono === 'ia', D = this.ateMarca(u, this.marcaDe(u)), naFila = this.fila[u.dono]?.includes(u);
    if (de === u.h && !naFila && !this.marcoEm(de) && (!this.andavel(u, de) || D(de) === Infinity)) return this.voltaAoTerreno(u, max, D);
    const d0 = D(de); if (d0 === Infinity) return { deve: false, l: [] };
    let l = this.caminhos(u, max, de); if (ia) l = l.filter(c => !this.rift(c.fim));
    for (let n = max; n > 0; n--) {
      let c = l.filter(c => c.passos === n && D(c.fim) < d0); if (!c.length) continue;
      if (ia) { const m = Math.min(...c.map(x => D(x.fim))); c = c.filter(x => D(x.fim) === m); const k = (this.tem(u, 'Crush') ? Math.max : Math.min)(...c.map(x => x.desl)); c = c.filter(x => x.desl === k); }
      return { deve: true, l: this.porDestino(c, ia) };
    }
    return { deve: false, l: naFila ? [] : this.porDestino(l.filter(c => D(c.fim) === d0 && !c.desl && !c.rift), ia) };
  }
  /** Num hex onde não poderia estar: sai pelo menor número de hexes livres, de qualquer terreno, e usa o resto para progredir. */
  voltaAoTerreno(u, max, D) {
    const d = alcance(u.h, h => this.hexes.get(h)?.t >= 0 && this.livre(h)), bons = [...d].filter(([h]) => h !== u.h && this.andavel(u, h) && D(h) < Infinity);
    if (!bons.length) return { deve: false, l: [] };
    const k = Math.min(...bons.map(([, n]) => n)), l = [];
    const rotaAte = h => { const r = [h]; while (d.get(r[0]) > 1) r.unshift(vizinhos(r[0]).find(v => d.get(v) === d.get(r[0]) - 1)); return r.map(h => ({ h })); };
    for (const [h, n] of bons) if (n === k) {
      const rota = rotaAte(h);
      if (k >= max) { const r = rota.slice(0, max); l.push({ fim: r.at(-1).h, passos: r.length, rota: r, desl: 0, tox: 0, rift: false }); continue; }
      const resto = this.destinosMinion(u, max - k, h);
      if (resto.deve) for (const c of resto.l) l.push({ ...c, rota: [...rota, ...c.rota] }); else l.push({ fim: h, passos: k, rota, desl: 0, tox: 0, rift: false });
    }
    return { deve: true, l: this.porDestino(l, u.dono === 'ia') };
  }

  *anda(u, rota) {
    const trocas = u.trocas || 0, nome = this.nome(u), de = u.h; u.moveu = true;
    if (this.fila[u.dono].includes(u)) { this.fila[u.dono] = this.fila[u.dono].filter(x => x !== u); this.unidades.push(u); this.diz(`${nome} sai do gate.`, { h: rota[0].h, k: 'sai', q: u.id }); if (u.dono === 'ia') this.pousaEm(u); else yield* this.meuPouso(u); }
    for (const p of rota) {
      const antes = u.h, cav = this.caverna(antes), h = p.tele || p.h, x = p.ninho ? null : this.unidadeEm(h);
      if (cav && this.heroi(u)) cav.vida = 1;
      if (h === this.gates[u.dono].h) { this.recolhe(u); return; }
      u.h = h; u.poleiro = !!p.ninho; u.sobre = p.ninho && !p.ninho.spire ? p.ninho.id : null; if (p.ninho) u.roost = this.talento(p.ninho, '# Roost').valor; this.leva(u);
      if (x && x !== u) {
        if (p.tele) { this.diz(`${nome} sai do gateport em cima de ${this.nome(x)}.`, { h }); x.grupo = []; yield* this.derrota(x, { lado: u.dono, u }); }
        else { yield* this.desloca(x, antes, u); if (this.config.revisao >= 5) for (let y; (y = this.unidades.find(y => y !== u && y.h === h && !y.poleiro));) yield* this.desloca(y, antes, u); }
      }
      const c = this.caverna(h); if (c && p.para) yield* this.passagem(u, c);
      yield* this.aoEntrar(u);
      if (u.fora || (u.trocas || 0) !== trocas) break;
    }
    if (!u.fora) this.diz(`${nome}: ${nomeHex(de)} → ${nomeHex(u.h)}.`, { h: u.h, de, k: 'anda', q: u.id, rota: [de, ...rota.map(p => p.tele || p.h)] });
  }
  recolhe(u) { this.tira(u); u.fora = false; u.h = null; u.vida = Math.max(u.vida, this.face(u).vida); this.casas.push(u); u.volta = this.wave; this.diz(`${this.nome(u)} volta à fortaleza e se recupera.`, { eu: 1, h: this.gate('eu'), k: 'casa', a: u.id });
    if (u.item) { this.coletadas.push(u.item); this.diz(`Pesquisa ${u.item} recolhida: ${this.coletadas.length} de ${this.pesquisas}.`, { eu: 1, forte: 1, k: 'ganho', n: 0 }); u.item = null; if (this.coletadas.length === this.pesquisas) this.cumpre('pesquisa'); }
  }
  /** Herói da IA empurrado para o próprio gate, sem vizinho livre: volta à fortaleza e sai de novo na próxima wave. */
  recolheIA(u) { this.tira(u); u.fora = false; u.h = null; u.vida = Math.max(u.vida, this.face(u).vida); this.casasIA.push(u); this.diz(`${this.nome(u)} volta à fortaleza e sai de novo na próxima wave.`, { h: this.gate('ia'), k: 'casa', a: u.id }); }
  *desloca(x, para, por) {
    if (this.hexes.get(para).t < 0 || !this.livre(para)) { // gate, ou hex com outra ficha: vai para um vizinho
      if (para === this.gates[x.dono]?.h && this.heroi(x) && x.dono === 'eu') return this.recolhe(x);
      let l = vizinhos(x.h).filter(v => this.hexes.get(v)?.t >= 0 && this.livre(v)); const bons = l.filter(v => this.andavel(x, v)); if (bons.length) l = bons;
      const o = yield* this.escolhe(`Para onde vai ${this.nome(x)}, deslocado?`, l.map(h => ({ texto: nomeHex(h), hex: h }))); if (o) para = o.hex; else if (this.heroi(x) && para === this.gates[x.dono]?.h) return this.recolheIA(x);
      else if (this.config.revisao >= 4) para = yield* this.livreMaisPerto(x);
    }
    x.h = para; this.leva(x); this.diz(`${this.nome(por)} desloca ${this.nome(x)} para ${nomeHex(para)}.`, { h: para, k: 'desloca', q: por.id, a: x.id }); yield* this.aoEntrar(x);
    if (!x.fora && this.tem(por, 'Crush') && this.inimigo(x.dono, por.dono)) yield* this.fere(x, 2, { lado: por.dono, u: por });
  }
  /** Sem vizinho livre: o hex livre mais próximo em que a ficha possa ficar. */
  *livreMaisPerto(x) {
    const l = [...alcance(x.h, h => this.hexes.has(h))].filter(([h]) => this.andavel(x, h) && this.livre(h)), m = Math.min(...l.map(y => y[1]));
    return (yield* this.escolhe(`Para onde vai ${this.nome(x)}, deslocado?`, l.filter(y => y[1] === m).map(([h]) => ({ texto: nomeHex(h), hex: h })))).hex;
  }
  /** O que a caverna faz agora: o texto da ficha e o dos avisos. Sem landmark fechado numa ilha vizinha, não há com o que trocar. */
  estadoDaCaverna(m) {
    const l = this.trocasDaCaverna(m).map(x => nomeHex(x.h)), com = `um landmark fechado de uma ilha vizinha: ${l.join(', ')}`, nada = 'Os landmarks das ilhas vizinhas já foram todos revelados';
    if (m.vida > 0) return { ok: !!l.length, t: l.length ? `Fechada. Um ataque seu abre a passagem, e aí um herói pode entrar e trocar de lugar com ${com}.` : `Fechada, e sem destino. ${nada}.` };
    return { ok: !!l.length, t: l.length ? `Aberta. Um herói que entrar troca de lugar com ${com}.` : `Aberta, mas sem destino. ${nada}, então não há com o que trocar de lugar. ${this.config.revisao >= 7 ? 'Um herói ainda pode entrar e parar aqui.' : 'Por isso seus heróis não podem entrar nesta partida.'}` };
  }
  /** O que acontece com o herói que escolher este destino. */
  textoDaCaverna(h, u) { const m = h !== u.h && this.caverna(h); return !m ? '' : this.trocasDaCaverna(m).length ? ': entra na caverna e troca de lugar com um landmark fechado' : ': para na caverna, sem trocar de lugar'; }
  /** Revelar este landmark deixaria uma caverna sem destino? */
  avisoDaCaverna(m) { return this.marcos.filter(c => c !== m && this.caverna(c.h)).filter(c => { const l = this.trocasDaCaverna(c); return l.length === 1 && l[0] === m; }).map(c => ({ t: `É o último destino de ${this.nome(c)} (${nomeHex(c.h)}): se você o revelar, a passagem não leva a mais nenhum lugar.`, tom: 'ruim' })); }
  *passagem(u, m) {
    if (!this.trocasDaCaverna(m).length) return this.diz(`${this.nome(u)} entra em ${this.nome(m)}, mas não há landmark fechado numa ilha vizinha para trocar de lugar.`, { h: m.h });
    const o = yield* this.escolhe('A passagem secreta troca de lugar com qual landmark fechado?', this.trocasDaCaverna(m).map(x => ({ texto: nomeHex(x.h), hex: x.h, x }))), a = m.h;
    m.h = o.x.h; o.x.h = a; u.h = m.h; this.leva(u); this.diz(`${this.nome(u)} atravessa a passagem até ${nomeHex(m.h)}.`, { h: m.h });
  }

  // ---- minions
  /** O bloco dos minions de um lado, do mais perto da marca para o mais longe; quem está na pilha sai na ordem dela. */
  *moveMinions(dono) {
    const parados = new Set();
    for (;;) {
      const l = this.unidades.filter(u => u.dono === dono && !this.heroi(u) && !u.moveu && !parados.has(u) && !this.tem(u, 'Roost Roam')), topo = this.fila[dono][0];
      if (topo && !this.heroi(topo) && !topo.moveu && !parados.has(topo)) l.push(topo);
      if (!l.length) return;
      const d = new Map(l.map(u => [u, this.ateMarca(u, this.marcaDe(u))(u.h)])), m = Math.min(...d.values());
      const o = yield* this.escolhe('Dois minions estão à mesma distância. Qual se move primeiro?', l.filter(u => d.get(u) === m).map(u => ({ texto: this.fila[dono].includes(u) ? `${this.nome(u)} (na pilha)` : this.onde(u), hex: u.h, u })));
      parados.add(o.u); yield* this.moveMinion(o.u); this.confereWave();
    }
  }
  *moveMinion(u) {
    const naFila = this.fila[u.dono].includes(u), trocas = u.trocas || 0, mudou = () => u.fora || (u.trocas || 0) !== trocas;
    if (!naFila && u.dono === 'eu') { yield* this.builder(u, 'antes'); if (mudou()) return; if (yield* this.meuSummon(u)) return; }
    if (!naFila) {
      if (this.tem(u, 'Anarchy')) { const d = this.d6('o resultado do dado de Anarchy'); this.diz(`Anarchy: ${d}.`, { h: u.h }); if (d >= 5) { this.descarteMercado.push(u.peca); this.diz(`${this.nome(u)} vai embora.`, { h: u.h }); this.sai(u); return; } }
      if (u.dono === 'eu' && this.tem(u, 'Unruly')) {
        const quer = { 'não move': 'não anda neste turno, mas pode atacar', 'não ataca': 'anda, mas não ataca neste turno', 'sem efeito': 'anda e ataca normalmente' }, rola = () => { const r = this.rola(this.dadoForsaken, 'o resultado do dado forsaken'); this.diz(`Dado forsaken: ${r}. ${this.nome(u)} ${quer[r]}.`, { h: u.h, k: 'dado', q: u.id }); return r; };
        let r = rola(); const bom = r === 'sem efeito';
        if (this.meuAvanco('Brawnen', 'Honor Pit', 3) && (yield* this.confirma(`O dado forsaken deu "${r}": ${this.nome(u)} ${quer[r]}. Rolar de novo?`, 'Rolar de novo', bom ? 'Aceitar (recomendado)' : 'Aceitar', { hex: u.h, avisos: [bom ? { t: 'Este já é o melhor resultado: rolar de novo só pode igualar ou piorar.', tom: 'bom' } : { t: 'Vale o segundo resultado, mesmo que seja pior. Em 1 de cada 3 vezes sai "sem efeito", o melhor.' }] }))) r = rola();
        if (r === 'não move') { u.moveu = true; u.parado = true; return; } if (r === 'não ataca') u.semAtaque = true;
      }
    }
    if (!naFila && u.dono === 'ia') { yield* this.builderIA(u); if (mudou()) return; }
    if (u.dono === 'ia' && this.tem(u, 'Rooted') && !naFila) {
      if (!u.preso && this.spires.some(s => vizinhos(u.h).includes(s.h)) && this.alvos(u).some(t => t.dano > 0)) { u.preso = true; this.diz(`${this.nome(u)} fica parado: Rooted.`, { h: u.h }); return; }
      if (this.destinosMinion(u).deve) u.preso = false;
    }
    const perto = () => this.unidades.filter(x => this.inimigo(x.dono, u.dono) && vizinhos(u.h).includes(x.h)), antes = this.tem(u, 'Impale') ? perto() : null;
    const { deve, l } = this.destinosMinion(u), ops = l.map(c => ({ texto: nomeHex(c.fim) + (c.rift ? ' pelo gateport' : '') + (c.tox ? ` (${c.tox} de dano no caminho)` : ''), hex: c.fim, c }));
    if (!deve && ops.length) ops.push({ texto: 'Ficar parado', passa: true });
    const o = yield* this.escolhe(deve ? `Para onde vai ${this.nome(u)}?` : `${this.nome(u)} está sem avanço. Mover de lado?`, ops, { de: u.h });
    if (o?.c) yield* this.anda(u, o.c.rota);
    if (mudou() || this.fila[u.dono].includes(u)) return;
    if (antes) for (const x of perto().filter(x => !antes.includes(x) && !(x.dono !== 'neutro' && this.fogueira[x.dono] && this.heroi(x)))) { this.diz(`Impale de ${this.nome(u)}.`, { h: x.h, de: u.h }); yield* this.fere(x, 1, { lado: u.dono, u }); }
    if (mudou()) return; if (u.dono === 'ia') { yield* this.builderIA(u); return mudou() ? undefined : yield* this.improveIA(u); }
    yield* this.builder(u, 'depois'); if (mudou()) return;
    if (this.tem(u, 'Improve')) yield* this.improve(u);
  }
  *builder(u, quando) {
    if (!this.tem(u, 'Builder') || u.usou.builder) return;
    const v = vizinhos(u.h), ops = [], plat = this.pecaFaccao('Dispatch Platform');
    if (this.spires.filter(s => s.dono === 'eu').length < 6 && this.noBarracks(plat.id) > 0) for (const h of this.wells('eu')) if (v.includes(h)) ops.push({ texto: `Construir ${plat.lados[0].nome} em ${nomeHex(h)}`, hex: h, faz: 'constroi' });
    for (const s of this.spires) if (s.dono === 'eu' && v.includes(s.h)) {
      if (s.peca === plat.id && s.lado === 0) ops.push({ texto: `Promover ${this.onde(s)} a ${plat.lados[1].nome}`, hex: s.h, faz: 'promove', s });
      ops.push({ texto: `Melhorar ${this.onde(s)} de graça`, hex: s.h, faz: 'melhora', s });
    }
    if (!ops.length) return;
    const o = yield* this.escolhe(`Builder: ${this.nome(u)} constrói ${quando === 'antes' ? 'antes' : 'depois'} de se mover?`, [...ops, { texto: 'Agora não', passa: true }]);
    if (o.passa) return;
    if (o.faz === 'constroi') yield* this.poeSpire(plat.id, 0, o.hex); else if (o.faz === 'promove') { o.s.lado = 1; this.diz(`${this.onde(o.s)} foi promovida.`, { h: o.hex, eu: 1 }); } else yield* this.melhoriaGratis(o.s);
    if (this.face(u).promovido) { u.lado = 0; u.usou.builder = true; this.diz(`${this.nome(u)} volta ao lado básico.`, { h: u.h }); } else { this.diz(`${this.nome(u)} volta ao barracks.`, { h: u.h }); this.sai(u); }
  }
  /** Builder da IA: ao lado de um Source well livre, constrói uma dispatch platform, antes ou depois de andar. */
  *builderIA(u) {
    if (!this.tem(u, 'Builder') || u.usou.builder) return; const v = vizinhos(u.h), p = this.pecaFaccao('Dispatch Platform'), l = this.wells('ia').filter(h => v.includes(h)); if (!p || !l.length || this.noBarracks(p.id) <= 0) return;
    const o = yield* this.escolhe(`Builder: ${this.nome(u)} constrói Dispatch Platform em qual Source well?`, l.map(h => ({ texto: nomeHex(h), hex: h }))); yield* this.poeSpire(p.id, 0, o.hex, 'ia', MELHORIAS.flatMap(m => Array(p.lados[0].melhorias[m] || 0).fill(m)));
    if (this.face(u).promovido) { u.lado = 0; u.usou.builder = true; this.diz(`${this.nome(u)} volta ao lado básico.`, { h: u.h }); } else { this.diz(`${this.nome(u)} volta ao barracks.`, { h: u.h }); this.sai(u); }
  }
  /** Improve da IA: uma vez por wave, põe um ataque embaixo de uma spire ao lado. */
  *improveIA(u) {
    if (!this.tem(u, 'Improve') || u.usou.improve) return; const o = yield* this.escolhe(`Improve: ${this.nome(u)} põe um ataque embaixo de qual spire?`, this.spires.filter(s => s.dono === 'ia' && vizinhos(u.h).includes(s.h)).map(s => ({ texto: this.onde(s), hex: s.h, s })));
    if (o) { u.usou.improve = true; o.s.melhorias.push('ataque'); this.diz(`${this.onde(o.s)} ganha ataque.`, { h: o.s.h, k: 'obra', a: o.s.id }); }
  }
  /** Summon de um taproot que está do seu lado: em vez de mover, paga e invoca. */
  *meuSummon(u) {
    if (!this.tem(u, 'Summon') || u.grupo.length) return false;
    const l = [['War Briar', 3], ['Vineherald', 4], ['Treed', 5]].map(([n, c]) => [this.pecaFaccao(n), c]).filter(([p, c]) => p && c <= this.source && this.noBarracks(p.id) > 0); if (!l.length) return false;
    const o = yield* this.escolhe(`Summon: ${this.nome(u)} invoca em vez de mover?`, [...l.map(([p, c]) => ({ texto: `${p.lados[1].nome}★, ${c} Source`, peca: p.id, lado: 1, p, c })), { texto: 'Não, só mover', passa: true }]); if (o.passa) return false;
    this.source -= o.c; this.invoca(u, o.p); return true;
  }
  *improve(u) {
    if (this.source < 2) return;
    const o = yield* this.escolhe('Improve: gastar 2 Source para melhorar uma spire ao lado?', [...this.spires.filter(s => s.dono === 'eu' && vizinhos(u.h).includes(s.h)).map(s => ({ texto: this.onde(s), hex: s.h, s })), { texto: 'Não', passa: true }]);
    if (o.s) { this.source -= 2; yield* this.melhoriaGratis(o.s); }
  }
  *melhoriaGratis(s, texto = 'Qual melhoria vai para baixo?') { const o = yield* this.escolhe(texto, MELHORIAS.map(m => ({ texto: m, melhoria: m }))); s.melhorias.push(o.melhoria); this.diz(`${this.onde(s)} ganha ${o.melhoria}.`, { h: s.h }); }

  // ---- heróis e elfinkaze
  destinosHeroi(u) { return this.porDestino(this.caminhos(u, this.movimento(u)), false); }
  *moveHeroi(u) {
    const v = this.unidades.includes(u) && !u.item ? vizinhos(u.h) : [], perto = this.itens.filter(i => v.includes(i.h) && !this.unidadeEm(i.h));
    if (perto.length) { const o = yield* this.escolhe(`${this.nome(u)} está ao lado de uma pesquisa. Pegar antes de mover?`, [...perto.map(i => ({ texto: `Pegar a Pesquisa ${i.n} (${nomeHex(i.h)})`, hex: i.h, i })), { texto: 'Não pegar', passa: true }]); if (o.i) { this.itens = this.itens.filter(x => x !== o.i); u.item = o.i.n; this.diz(`${this.nome(u)} pega a Pesquisa ${o.i.n}. Agora é levar à fortaleza.`, { h: o.i.h, eu: 1, forte: 1 }); } }
    const naFila = this.fila.eu.includes(u), D = this.ateMarca(u, this.gate('ia')), l = this.destinosHeroi(u);
    const ops = l.map(c => ({ texto: c.fim === this.gate('eu') ? 'Voltar à fortaleza' : nomeHex(c.fim) + (c.rift ? ' pelo gateport' : '') + (c.tox ? ` (${c.tox} de dano no caminho)` : '') + (this.cen.rendicao === this.nomeBase(u) && this.dist(c.fim, this.gate('ia')) === 1 ? ': entrega os termos e encerra o cenário' : '') + this.textoDaCaverna(c.fim, u), hex: c.fim, c }));
    if (!naFila || !l.some(c => D(c.fim) < Infinity)) ops.push({ texto: 'Não mover', passa: true });
    const o = yield* this.escolhe(`Para onde vai ${this.nome(u)}?`, ops, { de: u.h, sempre: true });
    u.jaFoi = true; if (o.c) yield* this.anda(u, o.c.rota);
  }
  /** A marca de um herói da IA neste turno. "perto" é a unidade sua mais próxima que ele alcança pelo terreno dele. */
  *marcaHeroi(u) {
    const tipo = this.chefe(u) && this.cen.heroi_ia.marca; if (!['perto', 'tudo', 'yrtel'].includes(tipo)) return this.marcaDe(u);
    if (tipo !== 'perto') {
      const a = tipo === 'tudo' ? [...this.ativas('eu'), ...this.minhasSpires()] : this.alvosDeYrtel(u), l = a.map(x => [x, this.ateMarca(u, x.h)(u.h)]).filter(x => x[1] < Infinity), m = Math.min(...l.map(x => x[1]));
      return (yield* this.escolhe(`${this.nome(u)} vai atrás de quem estiver mais perto. Qual?`, l.filter(x => x[1] === m).map(([x]) => ({ texto: this.onde(x), hex: x.h }))))?.hex || this.gate('eu');
    }
    const l = this.ativas('eu').map(x => [x, this.ateMarca(u, x.h)(u.h)]).filter(x => x[1] < Infinity), m = Math.min(...l.map(x => x[1]));
    return (yield* this.escolhe(`${this.nome(u)} vai atrás da unidade mais próxima. Qual delas?`, l.filter(x => x[1] === m).map(([x]) => ({ texto: this.onde(x), hex: x.h }))))?.hex;
  }
  /** Quem os talentos de Wyvankaye buscam: no lado ★, spire com ataque; no básico, minion de facção com vida até a dela. */
  alvosDeYrtel(u) {
    if (this.tem(u, "Yrtel's Will")) return this.spires.filter(s => s.dono !== u.dono && this.conta(s, 'ataque'));
    return this.ativas('eu').filter(x => this.peca(x.peca).tipo === 'minion' && !this.merc(x) && x.vida <= u.vida);
  }
  /** Antes ou depois de andar, uma vez cada talento por turno: age sobre quem está ao lado e vira a ficha. */
  *yrtel(u) {
    const vontade = this.tem(u, "Yrtel's Will"), t = vontade ? 'Will' : 'Way'; if (u.fora || !this.unidades.includes(u) || !this.tem(u, "Yrtel's " + t) || u.fez?.includes(t)) return;
    const o = yield* this.escolhe(`Yrtel's ${t}: ${this.nome(u)} age sobre ${vontade ? 'qual spire' : 'qual minion'}?`, this.alvosDeYrtel(u).filter(x => vizinhos(u.h).includes(x.h)).map(x => ({ texto: this.onde(x), hex: x.h, x }))); if (!o) return;
    u.fez = [...u.fez || [], t]; this.diz(vontade ? `Yrtel's Will: ${this.nome(u)} tira todos os ataques de ${this.onde(o.x)}.` : `Yrtel's Way: ${this.nome(u)} manda ${this.onde(o.x)} de volta ao barracks. Não conta como derrota.`, { h: o.x.h, de: u.h, forte: 1, k: 'nivel', q: u.id, a: u.id });
    if (vontade) while (!o.x.fora && this.conta(o.x, 'ataque')) yield* this.tiraMelhoria(o.x, { lado: u.dono }, o.x.melhorias.indexOf('ataque')); else this.sai(o.x);
    u.lado = 1 - u.lado; u.melhorias = []; this.diz(`${this.nome(u)} vira a ficha.`, { h: u.h, k: 'nivel', a: u.id });
  }
  *moveHeroiIA(u) {
    const marca = yield* this.marcaHeroi(u); if (!marca) return;
    const naFila = this.fila.ia.includes(u), ve = h => this.dist(h, marca) <= this.alcanceDe(u), D_ = l => l.filter(c => c.desl === Math.min(...l.map(x => x.desl)));
    if (this.tem(u, '# Range')) { // só chega perto o bastante para atacar a marca
      if (!naFila && ve(u.h)) return; const p = this.porDestino(this.caminhos(u, this.movimento(u)).filter(c => !this.rift(c.fim) && ve(c.fim)), true);
      if (p.length) { const m = Math.max(...p.map(c => this.dist(c.fim, marca))), o = yield* this.escolhe(`Para onde vai ${this.nome(u)}? De todas as opções ele alcança a marca.`, D_(p.filter(c => this.dist(c.fim, marca) === m)).map(c => ({ texto: nomeHex(c.fim), hex: c.fim, c })), { de: u.h }); return yield* this.anda(u, o.c.rota); }
    }
    u.moveu = true; const D = this.ateMarca(u, marca), d0 = D(u.h), l = this.porDestino(this.caminhos(u, this.movimento(u)).filter(c => !this.rift(c.fim)), true);
    const m = Math.min(Infinity, ...l.map(c => D(c.fim))); let c = l.filter(c => D(c.fim) === m), ops;
    if (this.tem(u, 'Survival') && !naFila && u.vida < this.face(u).vida && !c.some(c => this.alvosEm(u, c.fim).length)) { u.moveu = false; u.semAtaque = true; return; }
    const prefere = f => { const x = c.filter(f); if (x.length) c = x; }; if (this.tem(u, 'Waterwalker')) prefere(c => this.hexes.get(c.fim).t === 4); if (this.tem(u, 'Assist')) prefere(c => this.unidades.some(x => x !== u && x.dono === 'ia' && vizinhos(c.fim).includes(x.h)));
    if (m < d0) { const k = Math.min(...c.map(x => x.desl)); ops = c.filter(x => x.desl === k); } else ops = this.fila.ia.includes(u) ? [] : l.filter(c => D(c.fim) === d0 && !c.desl);
    ops = ops.map(c => ({ texto: nomeHex(c.fim), hex: c.fim, c })); if (m >= d0 && ops.length) ops.push({ texto: 'Ficar parado', passa: true });
    const o = yield* this.escolhe(m < d0 ? `Para onde vai ${this.nome(u)}? As opções avançam o mesmo tanto.` : `${this.nome(u)} está sem avanço. Mover de lado?`, ops, { de: u.h });
    if (o?.c) yield* this.anda(u, o.c.rota); else u.moveu = false;
  }
  alvosEm(u, h) { const de = u.h; u.h = h; const l = this.alvos(u); u.h = de; return l; }
  /** Elfinkaze da IA: voa até encostar no herói e explode. Só sai do poleiro se alcançar. */
  destinosElfin(u) {
    const l = this.porDestino(this.caminhos(u, this.movimento(u)).filter(c => !this.rift(c.fim)), true), perto = x => l.filter(c => vizinhos(c.fim).includes(x.h));
    if (vizinhos(u.h).some(v => this.ativas('eu').some(x => x.h === v && this.heroi(x)))) l.push({ fim: u.h, passos: 0, rota: [], desl: 0 });
    let c = this.ativas('eu').filter(x => this.heroi(x)).flatMap(perto);
    if (!c.length && !u.poleiro) { const a = [...this.ativas('eu').filter(x => !this.heroi(x)), ...this.spires.filter(s => s.dono === 'eu')], m = Math.min(Infinity, ...a.map(x => this.dist(u.h, x.h))); c = a.filter(x => this.dist(u.h, x.h) === m).flatMap(perto); }
    const n = c => this.unidades.filter(x => x.dono !== 'ia' && vizinhos(c.fim).includes(x.h)).length, m = Math.max(0, ...c.map(n));
    return this.porDestino(c.filter(x => n(x) === m), true);
  }
  *moveElfin(u) {
    const o = yield* this.escolhe(`Onde ${this.nome(u)} explode?`, this.destinosElfin(u).map(c => ({ texto: nomeHex(c.fim), hex: c.fim, c })), { de: u.h }); if (!o) return;
    yield* this.anda(u, o.c.rota); if (!u.fora) yield* this.explode(u);
  }
  /** Uma torre inimiga caiu com Glidebomb. Onde o cenário manda, o elfinkaze sai do jogo e um architect entra na pilha deles. */
  bombaDerrubou(u, n) {
    this.bombas += n; const o = this.cen.objetivos.find(o => o.op === 'bomba'); if (o && this.bombas >= o.n) this.cumpre('bomba'); if (!this.cen.bomba_gasta) return;
    this.removidos.set(u.peca, (this.removidos.get(u.peca) || 0) + 1); this.diz('Esse elfinkaze sai do jogo até o fim do cenário.', { eu: 1 });
    const p = this.pecaFaccao(this.cen.bomba_gasta); for (let i = 0; i < n && this.noBarracks(p.id) > 0; i++) { this.fila.ia.push(this.novo(p.id, 0, 'ia')); this.diz(`${p.lados[0].nome} entra embaixo do deployment stack ${this.de('ia')}.`, { h: this.gate('ia') }); }
  }
  alvosDaBomba(v) { return this.unidades.filter(x => v.includes(x.h) && !(x.dono !== 'neutro' && this.fogueira[x.dono] && this.heroi(x))); }
  *explode(u) {
    const v = vizinhos(u.h), autor = { lado: u.dono, bomba: true }; this.diz(`Glidebomb de ${this.onde(u)}: 2 de dano em volta.`, { h: u.h, forte: 1, k: 'bomba', q: u.id }); this.tira(u);
    for (const x of this.alvosDaBomba(v)) yield* this.fere(x, 2, autor);
    for (const s of this.spires.filter(s => v.includes(s.h))) yield* this.fereSpire(s, 2, autor);
    for (const g of ['eu', 'ia']) if (v.includes(this.gate(g))) { yield* this.fereGate(g, 2); if (g === 'ia' && u.dono === 'eu' && this.gates.ia.vida <= 0) this.cumpre('gate_bomba', ''); }
    if (autor.derrubou && u.dono === 'eu') this.bombaDerrubou(u, autor.derrubou);
    this.confereGates();
  }
}
