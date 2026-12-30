import { Combate } from './combate.js';
import { MELHORIAS } from './tabuleiro.js';
import { vizinhos, alcance, nomeHex } from './mapa.js';

export class Movimento extends Combate {
  toxico(h, u) { return this.unidades.filter(x => x !== u && this.tem(x, 'Toxic Secretion') && vizinhos(x.h).includes(h)); }
  /** O que acontece com quem pisa num hex. */
  *aoEntrar(u) { for (const x of this.toxico(u.h, u)) { if (u.fora) return; this.diz(`Toxic Secretion de ${this.nome(x)}.`, { h: u.h }); yield* this.fere(u, 1, { lado: x.dono === 'neutro' ? null : x.dono }); } }
  rift(h) { const m = this.marcoEm(h); return m?.aberto && this.tem(m, 'Riftwalk') ? m : null; }
  caverna(h) { const m = this.marcoEm(h); return m?.aberto && this.tem(m, 'Secret Passage') ? m : null; }
  deslocavel(u, x) { return this.tem(x, 'Flying') || (x.dono === u.dono && this.heroi(x) && !this.heroi(u)); }

  /** Todos os caminhos sem repetir hex, com até `max` passos: {fim, passos, rota, desl, tox, rift}. */
  caminhos(u, max, de = u.h) {
    const saida = [], heroi = this.heroi(u);
    const vai = (h, rota, visto, desl, tox, rift) => {
      if (rota.length) saida.push({ fim: h, passos: rota.length, rota, desl, tox, rift });
      if (rota.length >= max || rota.at(-1)?.para) return;
      for (const v of vizinhos(h)) {
        if (visto.has(v) || !this.hexes.has(v)) continue;
        if (v === this.gates[u.dono]?.h) { if (heroi && u.dono === 'eu' && !this.fila.eu.includes(u)) saida.push({ fim: v, passos: rota.length + 1, rota: [...rota, { h: v, para: true }], desl, tox, rift }); continue; }
        if (this.spireEm(v)) continue;
        const marco = this.marcoEm(v), x = this.unidadeEm(v), segue = (d, passo, dd, rr) => vai(d, [...rota, passo], new Set([...visto, v, d]), dd, tox + this.toxico(d, u).length, rr);
        if (marco) {
          if (this.rift(v) && !rift && !this.tem(u, 'Stubborn')) {
            const outros = this.marcos.filter(m => m !== marco && this.rift(m.h) && this.unidadeEm(m.h)?.dono !== u.dono && !visto.has(m.h));
            if (outros.length) for (const m of outros) segue(m.h, { h: v, tele: m.h }, desl, true); else if (!x && !this.marcos.some(m => m !== marco && this.rift(m.h))) segue(v, { h: v }, desl, true);
          } else if (this.caverna(v) && heroi && u.dono === 'eu' && marco.vida <= 0 && this.trocasDaCaverna(marco).length) segue(v, { h: v, para: true }, desl, rift);
          continue;
        }
        if (!this.andavel(u, v)) continue;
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
      if (ia) { const m = Math.min(...c.map(x => D(x.fim))); c = c.filter(x => D(x.fim) === m); const k = Math.min(...c.map(x => x.desl)); c = c.filter(x => x.desl === k); }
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
    if (this.fila[u.dono].includes(u)) { this.fila[u.dono] = this.fila[u.dono].filter(x => x !== u); this.unidades.push(u); this.diz(`${nome} sai do gate.`, { h: rota[0].h, k: 'sai', q: u.id }); }
    for (const p of rota) {
      const antes = u.h, cav = this.caverna(antes), h = p.tele || p.h, x = this.unidadeEm(h);
      if (cav && this.heroi(u)) cav.vida = 1;
      if (h === this.gates[u.dono].h) return this.recolhe(u);
      u.h = h; u.poleiro = false;
      if (x && x !== u) {
        if (p.tele) { this.diz(`${nome} sai do gateport em cima de ${this.nome(x)}.`, { h }); x.grupo = []; yield* this.derrota(x, { lado: u.dono, u }); }
        else yield* this.desloca(x, antes, u);
      }
      const c = this.caverna(h); if (c && p.para) yield* this.passagem(u, c);
      yield* this.aoEntrar(u);
      if (u.fora || (u.trocas || 0) !== trocas) break;
    }
    if (!u.fora) this.diz(`${nome}: ${nomeHex(de)} → ${nomeHex(u.h)}.`, { h: u.h, de, k: 'anda', q: u.id, rota: [de, ...rota.map(p => p.tele || p.h)] });
  }
  recolhe(u) { this.tira(u); u.fora = false; u.h = null; u.vida = Math.max(u.vida, this.face(u).vida); this.casa = u; u.volta = this.wave; this.diz(`${this.nome(u)} volta à fortaleza e se recupera.`, { eu: 1, h: this.gate('eu'), k: 'casa', a: u.id }); }
  *desloca(x, para, por) {
    if (this.hexes.get(para).t < 0 || !this.livre(para)) { // gate, ou hex com outra ficha: vai para um vizinho
      if (para === this.gates[x.dono]?.h && this.heroi(x) && x.dono === 'eu') return this.recolhe(x);
      let l = vizinhos(x.h).filter(v => this.hexes.get(v)?.t >= 0 && this.livre(v)); const bons = l.filter(v => this.andavel(x, v)); if (bons.length) l = bons;
      const o = yield* this.escolhe(`Para onde vai ${this.nome(x)}, deslocado?`, l.map(h => ({ texto: nomeHex(h), hex: h }))); if (o) para = o.hex;
    }
    x.h = para; this.diz(`${this.nome(por)} desloca ${this.nome(x)} para ${nomeHex(para)}.`, { h: para, k: 'desloca', q: por.id, a: x.id }); yield* this.aoEntrar(x);
  }
  *passagem(u, m) {
    const o = yield* this.escolhe('A passagem secreta troca de lugar com qual landmark fechado?', this.trocasDaCaverna(m).map(x => ({ texto: nomeHex(x.h), hex: x.h, x }))), a = m.h;
    m.h = o.x.h; o.x.h = a; u.h = m.h; this.diz(`${this.nome(u)} atravessa a passagem até ${nomeHex(m.h)}.`, { h: m.h });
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
    if (!naFila && u.dono === 'eu') {
      yield* this.builder(u, 'antes'); if (mudou()) return;
      if (this.tem(u, 'Anarchy')) { const d = this.d6('o resultado do dado de Anarchy'); this.diz(`Anarchy: ${d}.`, { h: u.h }); if (d >= 5) { this.descarteMercado.push(u.peca); this.diz(`${this.nome(u)} vai embora.`, { h: u.h }); this.sai(u); return; } }
      if (this.tem(u, 'Unruly')) {
        let r = this.rola(this.dadoForsaken, 'o resultado do dado forsaken'); this.diz(`Dado forsaken: ${r}.`, { h: u.h, k: 'dado', q: u.id });
        if (this.avancou('Honor Pit', 3) && (yield* this.confirma(`O dado forsaken deu "${r}". Rolar de novo?`, 'Rolar de novo', 'Aceitar'))) { r = this.rola(this.dadoForsaken, 'o resultado do dado forsaken'); this.diz(`Dado forsaken: ${r}.`, { h: u.h, k: 'dado', q: u.id }); }
        if (r === 'não move') { u.moveu = true; u.parado = true; return; } if (r === 'não ataca') u.semAtaque = true;
      }
    }
    const { deve, l } = this.destinosMinion(u), ops = l.map(c => ({ texto: nomeHex(c.fim) + (c.rift ? ' pelo gateport' : '') + (c.tox ? ` (${c.tox} de dano no caminho)` : ''), hex: c.fim, c }));
    if (!deve && ops.length) ops.push({ texto: 'Ficar parado', passa: true });
    const o = yield* this.escolhe(deve ? `Para onde vai ${this.nome(u)}?` : `${this.nome(u)} está sem avanço. Mover de lado?`, ops, { de: u.h });
    if (o?.c) yield* this.anda(u, o.c.rota);
    if (mudou() || this.fila[u.dono].includes(u) || u.dono !== 'eu') return;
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
  *improve(u) {
    if (this.source < 2) return;
    const o = yield* this.escolhe('Improve: gastar 2 Source para melhorar uma spire ao lado?', [...this.spires.filter(s => s.dono === 'eu' && vizinhos(u.h).includes(s.h)).map(s => ({ texto: this.onde(s), hex: s.h, s })), { texto: 'Não', passa: true }]);
    if (o.s) { this.source -= 2; yield* this.melhoriaGratis(o.s); }
  }
  *melhoriaGratis(s, texto = 'Qual melhoria vai para baixo?') { const o = yield* this.escolhe(texto, MELHORIAS.map(m => ({ texto: m, melhoria: m }))); s.melhorias.push(o.melhoria); this.diz(`${this.onde(s)} ganha ${o.melhoria}.`, { h: s.h }); }

  // ---- heróis e elfinkaze
  destinosHeroi(u) { return this.porDestino(this.caminhos(u, this.movimento(u)), false); }
  *moveHeroi(u) {
    const naFila = this.fila.eu.includes(u), D = this.ateMarca(u, this.gate('ia')), l = this.destinosHeroi(u);
    const ops = l.map(c => ({ texto: c.fim === this.gate('eu') ? 'Voltar à fortaleza' : nomeHex(c.fim) + (c.rift ? ' pelo gateport' : '') + (c.tox ? ` (${c.tox} de dano no caminho)` : ''), hex: c.fim, c }));
    if (!naFila || !l.some(c => D(c.fim) < Infinity)) ops.push({ texto: 'Não mover', passa: true });
    const o = yield* this.escolhe(`Para onde vai ${this.nome(u)}?`, ops, { de: u.h, sempre: true });
    u.jaFoi = true; if (o.c) yield* this.anda(u, o.c.rota);
  }
  *moveHeroiIA(u) {
    u.moveu = true; const D = this.ateMarca(u, this.marcaDe(u)), d0 = D(u.h), l = this.porDestino(this.caminhos(u, this.movimento(u)).filter(c => !this.rift(c.fim)), true);
    const m = Math.min(Infinity, ...l.map(c => D(c.fim))); let c = l.filter(c => D(c.fim) === m), ops;
    if (m < d0) { const k = Math.min(...c.map(x => x.desl)); ops = c.filter(x => x.desl === k); } else ops = this.fila.ia.includes(u) ? [] : l.filter(c => D(c.fim) === d0 && !c.desl);
    ops = ops.map(c => ({ texto: nomeHex(c.fim), hex: c.fim, c })); if (m >= d0 && ops.length) ops.push({ texto: 'Ficar parado', passa: true });
    const o = yield* this.escolhe(m < d0 ? `Para onde vai ${this.nome(u)}? As opções avançam o mesmo tanto.` : `${this.nome(u)} está sem avanço. Mover de lado?`, ops, { de: u.h });
    if (o?.c) yield* this.anda(u, o.c.rota); else u.moveu = false;
  }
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
    yield* this.anda(u, o.c.rota); if (u.fora) return;
    const v = vizinhos(u.h); this.diz(`Glidebomb de ${this.onde(u)}: 2 de dano em volta.`, { h: u.h, forte: 1, k: 'bomba', q: u.id }); this.tira(u);
    for (const x of this.unidades.filter(x => v.includes(x.h) && !(x.dono !== 'neutro' && this.fogueira[x.dono] && this.heroi(x)))) yield* this.fere(x, 2, { lado: 'ia' });
    for (const s of this.spires.filter(s => v.includes(s.h))) yield* this.fereSpire(s, 2, { lado: 'ia' });
    for (const g of ['eu', 'ia']) if (v.includes(this.gate(g))) yield* this.fereGate(g, 2);
    this.confereGates();
  }
}
