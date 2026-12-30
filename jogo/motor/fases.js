import { Movimento } from './movimento.js';
import { MELHORIAS } from './tabuleiro.js';
import { vizinhos, alcance, trio, cr, gira, frente, nomeHex } from './mapa.js';

const permuta = l => l.length < 2 ? [l] : [...new Map(l.flatMap((x, i) => permuta([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [x, ...r])).map(p => [p.join(), p])).values()];
/** O que cada facção constrói: as torres dela, o avanço que libera o outro lado, as que o limited build não faz e o avanço que põe cada minion no lado promovido. */
const OBRAS = {
  Heirs: { torres: ['High Rise', 'Refuge'], lado2: ['Academy Peak', 1], lentas: [], promove: {} },
  Brawnen: { torres: ['Dispatch Platform', 'Drilling Outpost'], lado2: ['Smelter', 1], lentas: ['Drilling Outpost'], promove: { Aegis: ['Assembly', 1], Architect: ['Assembly', 2], Battleborn: ['Honor Pit', 1], Dispatch: ['Honor Pit', 2], Forsaken: ['Honor Pit', 3], 'Source Siege': ['Smelter', 2] } },
};
/** Market, Build e Prep. */
export class Fases extends Movimento {
  pecaFaccao(nome) { return this.porNome.get(nome); }
  novo(peca, lado, dono, extra = {}) { const u = { id: ++this.contador, peca, lado, dono, h: this.gates[dono]?.h, melhorias: [], grupo: [], usou: {}, ...extra }; u.vida ??= this.face(u).vida; return u; }

  // ---- Market
  viraMercado() {
    while (this.oferta.length + this.geladas.length < 3) {
      if (!this.baralhoMercado.length) { this.baralhoMercado = this.embaralha(this.descarteMercado); this.descarteMercado = []; }
      if (!this.baralhoMercado.length) return;
      this.trava('uma oferta nova no Market'); this.oferta.push(this.baralhoMercado.pop());
    }
  }
  *mercado(w) {
    if (w > 0) { this.descarteMercado.push(...this.oferta); this.oferta = []; }
    this.viraMercado(); const x = this.cen.waves[w]; if (x.compra && x.primeiro === 'ia') yield* this.compraIA(x.compra, x.nao_envia); if (this.semMercado) this.diz('Você não pode comprar no market nesta wave, por causa do evento.', { eu: 1 }); else yield* this.minhaCompra(); if (x.compra && x.primeiro !== 'ia') { yield* this.congela(); yield* this.compraIA(x.compra, x.nao_envia); this.oferta.push(...this.geladas.splice(0)); }
  }
  /** A IA compra o mais caro do primeiro tipo que houver. O earthscape sai do jogo, e o mercenário entra no deployment stack desta wave. */
  *compraIA(ordem, guarda) {
    this.terraVendida = false; this.mercIA = null;
    for (const t of ordem) {
      if (t === 'terra') { const e = this.baralhoTerras.at(-1); if (!e) continue; this.trava('o próximo earthscape à venda'); this.baralhoTerras.pop(); this.terraVendida = true; this.diz(`${this.os('ia')} compram o earthscape ${this.terra(e).numero}, sem colocar no mapa. Nesta wave não há outro à venda.`); return; }
      const l = this.oferta.filter(id => this.peca(id).tipo === t), m = Math.max(...l.map(id => this.custo(id))), o = yield* this.escolhe(`${this.os('ia')} compram um mercenário. Qual?`, l.filter(id => this.custo(id) === m).map(id => ({ texto: `${this.peca(id).lados[0].nome}, ${m} Source`, peca: id }))); if (!o) continue;
      this.oferta.splice(this.oferta.indexOf(o.peca), 1); this.mercIA = guarda ? null : o.peca; this.diz(`${this.os('ia')} compram ${this.peca(o.peca).lados[0].nome}${guarda ? ', e ele não entra em jogo' : ''}.`, { forte: 1 }); this.viraMercado(); return;
    }
    this.diz(`${this.os('ia')} não acham o que comprar.`);
  }
  *minhaCompra() {
    let comeco = true, vezes = 1 + this.meuAvanco('Brawnen', 'Gateport', 1), troca = this.meuAvanco('Brawnen', 'Gateport', 2), terra = this.terraVendida, espia = this.meuAvanco('Heirs', 'Gateport', 3); this.terraVendida = false; const podeEspiar = () => espia && this.source >= 2 && this.baralhoMercado.length + this.descarteMercado.length > 0;
    while (vezes > 0 || podeEspiar()) {
      const ops = (vezes > 0 ? this.oferta : []).filter(id => this.custo(id) <= this.source && !(this.cen.heroi && this.peca(id).tipo === 'hero')).map(id => ({ texto: `${this.peca(id).lados[0].nome}, ${this.custo(id)} Source`, peca: id }));
      const t = this.baralhoTerras.at(-1); if (t && vezes > 0 && !terra && this.source >= 2) ops.push({ texto: `Earthscape ${this.terra(t).numero}, 2 Source`, terra: t });
      if (podeEspiar()) ops.push({ texto: 'Sight Unseen: 2 Source pela ficha de cima da pilha, sem ver', espia: true });
      if (comeco) ops.push(...this.repriorizar());
      if (!ops.length) { this.diz(this.source ? 'Nada no market cabe no seu Source.' : 'Sem Source para comprar no market.'); return; }
      if (troca) ops.push({ texto: 'Trocar todas as ofertas', troca: true });
      const o = yield* this.escolhe('Comprar no market?', [...ops, { texto: 'Não comprar', passa: true }]);
      if (o.passa) return; if (o.faz) { yield* o.faz(); continue; } comeco = false;
      if (o.troca) { troca = false; this.descarteMercado.push(...this.oferta); this.oferta = []; this.viraMercado(); continue; }
      if (o.espia) { espia = false; this.source -= 2; this.trava('a ficha de cima do Market'); if (!this.baralhoMercado.length) this.baralhoMercado = this.embaralha(this.descarteMercado.splice(0)); const id = this.baralhoMercado.pop(); this.meus.push(id); this.diz(`Sight Unseen: você ganha ${this.peca(id).lados[0].nome}.`, { eu: 1, forte: 1 }); continue; }
      vezes--;
      if (o.terra) { this.source -= 2; terra = true; this.trava('o próximo earthscape à venda'); this.terras.push(this.baralhoTerras.pop()); this.diz(`Você compra o earthscape ${this.terra(t).numero}.`, { eu: 1 }); continue; }
      this.source -= this.custo(o.peca); this.oferta = this.oferta.filter(x => x !== o.peca); this.meus.push(o.peca); this.diz(`Você compra ${this.peca(o.peca).lados[0].nome}.`, { eu: 1 }); this.viraMercado();
    }
  }
  /** Reprioritize: 3 Source no começo de um turno seu, em qualquer fase. */
  repriorizar() { const eu = this; return this.vantagens.has('reprioritize') ? [{ texto: 'Reprioritize: ganhar 3 Source (uma vez, só no começo do turno)', *faz() { eu.vantagens.delete('reprioritize'); eu.ganha(3, 'Reprioritize'); } }] : []; }
  custo(id, lado = 0) { return this.peca(id).lados[lado].custo.source; }
  terra(id) { return this.dados.earthscapes.find(e => e.id === id); }

  // ---- Build
  minhasSpires() { return this.spires.filter(s => s.dono === 'eu'); }
  /** Spires que posso construir: {peca, lado, custo}. */
  tiposDeSpire({ limitada, gratis } = {}) {
    if (this.minhasSpires().length >= 6) return [];
    const l = [];
    const O = OBRAS[this.cen.jogador];
    for (const n of O.torres) {
      const p = this.pecaFaccao(n); if (this.noBarracks(p.id) <= 0) continue;
      if (!(limitada && O.lentas.includes(n))) l.push({ peca: p.id, lado: 0 }); if (this.avancou(...O.lado2)) l.push({ peca: p.id, lado: 1 });
    }
    for (const t of l) t.custo = gratis ? 0 : this.custo(t.peca, t.lado);
    if (!gratis) for (const id of this.meus) if (this.peca(id).tipo === 'spire') l.push({ peca: id, lado: 0, custo: 0, merc: true });
    return l.filter(t => t.custo <= this.source);
  }
  ondeCabe(t) {
    const inf = this.influencia(), l = this.wells('eu').filter(h => this.influente(h, inf));
    if (this.meuAvanco('Brawnen', 'Source Drill', 2) && this.peca(t.peca).lados[t.lado].nome === 'Drilling Outpost') for (const [h, x] of this.hexes) if (x.t > 0 && !x.well && this.livre(h) && this.influente(h, inf)) l.push(h);
    return l;
  }
  rotuloSpire(t) { const f = this.peca(t.peca).lados[t.lado]; return `${f.nome}${f.promovido ? '★' : ''}, ${t.custo ? t.custo + ' Source' : 'de graça'}`; }
  *constroi(cond = {}, so) {
    const tipos = this.tiposDeSpire(cond).map(t => ({ ...t, hexes: this.ondeCabe(t).filter(h => !so || so.includes(h)) })).filter(t => t.hexes.length);
    if (!tipos.length) return false;
    const t = yield* this.escolhe('Construir qual spire?', [...tipos.map(t => ({ texto: this.rotuloSpire(t), ...t })), { texto: 'Nenhuma', passa: true }]); if (t.passa) return false;
    const o = yield* this.escolhe('Em qual hex?', [...t.hexes.map(h => ({ texto: nomeHex(h), hex: h })), { texto: 'Desistir', passa: true }], { avisos: this.avisosDeObra(t.hexes) }); if (o.passa) return false;
    this.source -= t.custo; if (t.merc) this.meus.splice(this.meus.indexOf(t.peca), 1);
    yield* this.poeSpire(t.peca, t.lado, o.hex); return true;
  }
  *constroiGratis(h) {
    const tipos = this.tiposDeSpire({ gratis: true }); if (!tipos.length) return;
    const t = yield* this.escolhe(`Recompensa: construir uma spire de graça em ${nomeHex(h)}?`, [...tipos.map(t => ({ texto: this.rotuloSpire(t), ...t, em: h })), { texto: 'Não construir', passa: true }]);
    if (!t.passa) yield* this.poeSpire(t.peca, t.lado, h);
  }
  *poeSpire(peca, lado, h, dono = 'eu', pilha) {
    if (!pilha) {
      const m = this.peca(peca).lados[lado].melhorias, p = permuta(MELHORIAS.flatMap(t => Array(m[t] || 0).fill(t)));
      pilha = (yield* this.escolhe('Em que ordem ficam as melhorias, de cima para baixo? A de baixo sai primeiro.', p.map(l => ({ texto: l.join(', '), pilha: l })))).pilha;
    }
    const s = { id: ++this.contador, spire: true, peca, lado, dono, h, melhorias: [...pilha], usou: {} }; this.spires.push(s); this.diz(`${this.onde(s)} foi construída.`, { h, eu: dono === 'eu', k: 'obra', a: s.id }); if (dono === 'eu' && this.posto.includes(h)) yield* this.escolheMarca('ia'); if (dono === 'eu' && this.ilhasSem().length === 0) this.cumpre('ilhas'); return s;
  }
  /** As ilhas do cenário em que você ainda não tem uma torre da sua facção. */
  ilhasSem() { const tem = new Set(this.minhasSpires().filter(s => this.peca(s.peca).conjunto === this.cen.jogador).map(s => this.hexes.get(s.h).g)); return this.cen.ilhas.filter(i => !tem.has('i' + i.n)).map(i => i.n); }
  custoMelhoria(s, m) { return m === 'fortificação' ? 2 : s.melhorias.length + 1; }
  melhoraveis() { return this.minhasSpires().filter(s => s.melhorias.length < this.capacidade(s) && this.source >= Math.min(2, s.melhorias.length + 1)); }
  *melhora() {
    const e = yield* this.escolhe('Melhorar qual spire?', [...this.melhoraveis().map(s => ({ texto: `${this.onde(s)}: ${s.melhorias.join(', ')}`, hex: s.h, s })), { texto: 'Nenhuma', passa: true }]); if (e.passa) return false;
    let fez = false; const s = e.s;
    while (s.melhorias.length < this.capacidade(s)) {
      const o = yield* this.escolhe(`${this.onde(s)}: ${s.melhorias.join(', ')}. O que vai para baixo?`, [...MELHORIAS.filter(m => this.custoMelhoria(s, m) <= this.source).map(m => ({ texto: `${m}, ${this.custoMelhoria(s, m)} Source`, melhoria: m })), { texto: 'Parar aqui', passa: true }]);
      if (o.passa) break;
      this.source -= this.custoMelhoria(s, o.melhoria); s.melhorias.push(o.melhoria); fez = true; this.diz(`${this.onde(s)} ganha ${o.melhoria}.`, { h: s.h, eu: 1, k: 'obra', a: s.id });
    }
    return fez;
  }
  *construcao(w) {
    for (const x of this.cen.waves[w].construcao || []) {
      if (x.op === 'melhora_spires') yield* this.melhoraIA(x.n, x.tipo);
      else if (x.op === 'melhora_todas') { const l = this.torresIA(x.nome); for (const s of l) { s.melhorias.push(x.tipo); this.diz(`${this.onde(s)} ganha ${x.tipo}.`, { h: s.h, k: 'obra', a: s.id }); } }
      else if (x.op === 'avanco') yield* this.avancaIA(x);
      else if (x.op === 'gratis_perto') this.gratisPerto = x.n;
      else { const p = this.pecaFaccao(x.nome), l = this.wells('ia').filter(h => !x.fortaleza || this.hexes.get(h).g === 'fia'); if (!l.length || this.noBarracks(p.id) <= 0) continue; const o = yield* this.escolhe(`${this.os('ia')} constroem ${x.nome}. Em qual Source well?`, l.map(h => ({ texto: nomeHex(h), hex: h }))); yield* this.poeSpire(p.id, p.lados.findIndex(f => f.nome === x.nome), o.hex, 'ia', x.pilha); }
    }
    let comeco = true, dado = this.meuAvanco('Brawnen', 'Assembly', 3); if (!this.cen.waves[w].construcao?.some(x => x.op === 'gratis_perto')) this.gratisPerto = 0;
    for (;;) {
      const ops = [], cabe = this.tiposDeSpire().some(t => this.ondeCabe(t).length);
      if (cabe) ops.push({ texto: 'Construir uma spire', faz: 'constroi' });
      const perto = this.gratisPerto ? this.lugaresPerto() : []; if (perto.length) ops.push({ texto: `Construir uma spire de graça, a até ${this.gratisPerto} hexes do seu gate`, faz: 'perto' });
      if (this.melhoraveis().length) ops.push({ texto: 'Melhorar uma spire', faz: 'melhora' });
      const av = this.avancosPossiveis(); if (av.length) ops.push({ texto: 'Avançar a fortaleza', faz: 'avanca' });
      const terras = this.terras.filter(t => this.lugaresDaTerra(t).length); if (terras.length) ops.push({ texto: 'Colocar um earthscape', faz: 'terra' });
      if (dado && this.minhasSpires().length) ops.push({ texto: 'Rolar o dado assembly', faz: 'dado' });
      ops.push(...this.obrasDaFaccao());
      if (comeco) ops.push(...this.repriorizar());
      if (!ops.length) return;
      const o = yield* this.escolhe('Fase Build: o que fazer?', [...ops, { texto: 'Encerrar a fase Build', passa: true }], { avisos: [...this.semObra(), ...this.emRisco()] });
      if (o.passa) return; if (typeof o.faz === 'function') { yield* o.faz(); continue; } comeco = false;
      if (o.faz === 'constroi') yield* this.constroi(); else if (o.faz === 'perto') yield* this.constroiPerto(perto); else if (o.faz === 'melhora') yield* this.melhora(); else if (o.faz === 'terra') yield* this.colocaTerra(terras);
      else if (o.faz === 'dado') {
        dado = false; const m = this.rola(this.facesDe('Assembly'), 'o resultado do dado assembly').replace('+1 ', ''); this.diz(`Dado assembly: ${m}.`, { eu: 1 });
        const s = yield* this.escolhe(`O dado deu ${m}. Em qual spire?`, [...this.minhasSpires().map(s => ({ texto: this.onde(s), hex: s.h, s })), { texto: 'Nenhuma', passa: true }]); if (s.s) { s.s.melhorias.push(m); this.diz(`${this.onde(s.s)} ganha ${m}.`, { h: s.hex, eu: 1 }); }
      } else {
        const a = yield* this.escolhe('Qual avanço?', [...av.map(a => ({ texto: `${a.e} ${a.nivel}: ${a.nome}, ${a.custo} Source`, avanco: a })), { texto: 'Nenhum', passa: true }]);
        if (a.avanco) { this.source -= a.avanco.custo; this.avancos.add(a.avanco.e + a.avanco.nivel); this.diz(`Avanço: ${a.avanco.nome}.`, { eu: 1, forte: 1 }); yield* this.aoAvancar(a.avanco); }
      }
    }
  }
  /** Um avanço da fortaleza inimiga, de graça e fora de ordem. */
  *avancaIA(x) {
    this.avancosIA.add(x.e + x.nivel); this.diz(`${this.os('ia')} avançam a fortaleza: ${x.nome}. ${x.texto}`, { forte: 1, k: 'obra', h: this.gate('ia') });
    if (x.e === 'Stables' && x.nivel === 1) this.maisVidaHarrier();
    if (x.e === 'Sanctuary' && x.nivel === 3) for (let i = 0; i < 2; i++) {
      const p = this.pecaFaccao('Minaret'), l = this.wells('ia').filter(h => this.hexes.get(h).g === 'fia'); if (!l.length || this.noBarracks(p.id) <= 0) return;
      const o = yield* this.escolhe(`${this.os('ia')} constroem Minaret na fortaleza. Em qual Source well?`, l.map(h => ({ texto: nomeHex(h), hex: h }))); yield* this.poeSpire(p.id, p.lados.findIndex(f => f.nome === 'Minaret'), o.hex, 'ia');
    }
  }
  /** Joust Training: o dado da wave vale para todos os jousts que entram nela. */
  jousts(l) { return this.fila[l].flatMap(u => [u, ...u.grupo].map(p => [u, p])).filter(([, p]) => this.nomeBase(p) === 'Joust'); }
  rolaJoust() { const d = this.joust = this.rola(this.facesDe('Joust'), 'o resultado do dado joust'); this.diz(`Dado joust: ${d}${d.startsWith('+') ? ' para cada joust desta wave' : ''}.`, { forte: 1, k: 'dado' }); }
  poeJoust(l) { const d = this.joust || '', n = d.startsWith('+') ? +d[1] : 0; if (n) for (const [u, p] of l) if (/ataque/.test(d)) p.melhorias.push('ataque'); else if (u === p) u.vida += n; else p.extra = (p.extra || 0) + n; }
  treinaJoust() { const l = this.jousts('ia'); if (l.length) { this.rolaJoust(); this.poeJoust(l); } }
  /** Harrier Training: 1 de vida a mais para sempre. A ficha é trocada por uma cópia, para os dados não mudarem. */
  maisVidaHarrier() { const p = this.pecaFaccao('Harrier'), q = { ...p, lados: p.lados.map(f => ({ ...f, vida: f.vida + 1 })) }; this.pecas.set(p.id, q); this.porNome.set('Harrier', q); for (const u of this.unidades) if (u.peca === p.id) u.vida++; }
  // Ganchos das facções, vazios quando a sua não tem nada a fazer ali.
  *aoAvancar() {}
  obrasDaFaccao() { return []; }
  *congela() {}
  /** Onde cabe a spire de graça: qualquer hex livre que não seja caminho. */
  lugaresPerto() { return this.tiposPerto().length ? [...this.hexes].filter(([h, x]) => (x.t > 0 || x.g === 'feu' && x.well) && this.livre(h) && this.dist(this.gate('eu'), h) <= this.gratisPerto).map(([h]) => h) : []; }
  tiposPerto() { return this.tiposDeSpire({ gratis: true }).filter(t => t.lado === 0); }
  *constroiPerto(l) {
    const t = yield* this.escolhe('Construir qual spire, de graça?', [...this.tiposPerto().map(t => ({ texto: this.rotuloSpire(t), ...t })), { texto: 'Nenhuma', passa: true }]); if (t.passa) return;
    const o = yield* this.escolhe('Em qual hex?', [...l.map(h => ({ texto: nomeHex(h), hex: h })), { texto: 'Desistir', passa: true }]); if (o.passa) return;
    this.gratisPerto = 0; yield* this.poeSpire(t.peca, t.lado, o.hex);
  }
  avancosPossiveis() {
    return this.faccao.estruturas.flatMap(e => { const a = e.avancos.find(a => !this.avancou(e.nome, a.nivel)); return a && !(e.nome === 'Stronghold' && this.artilhariaGasta) && a.custo <= this.source ? [{ e: e.nome, ...a }] : []; });
  }
  *melhoraIA(n, tipo) {
    const feitas = new Set();
    for (let i = 0; i < n; i++) {
      const o = yield* this.escolhe(`${this.os('ia')} põem ${tipo} embaixo de uma spire. Qual?`, this.spires.filter(s => s.dono === 'ia' && !feitas.has(s)).map(s => ({ texto: `${this.onde(s)}: ${s.melhorias.join(', ')}`, hex: s.h, s }))); if (!o) return;
      feitas.add(o.s); o.s.melhorias.push(tipo); this.diz(`${this.onde(o.s)} ganha ${tipo}.`, { h: o.s.h, k: 'obra', a: o.s.id });
    }
  }

  // ---- earthscape
  noCorpo(h) { const [c, r] = cr(h); return Object.values(this.cen.gates).some(g => { const [x, y] = gira(c - g.c, r - g.r, (6 - frente(g)) % 6); return Math.abs(x) <= 3 && y >= Math.abs(x); }); }
  /** Todo jeito de pôr um earthscape: {hexes, giro}. */
  lugaresDaTerra(id) {
    const e = this.terra(id).hexes, horario = [e[0], e[2], e[1]], inf = this.influencia(), meus = new Set(this.minhasSpires().map(s => this.hexes.get(s.h).g).filter(g => !g.startsWith('f'))), saida = [];
    const cs = [...this.hexes.keys()].map(cr), c0 = Math.min(...cs.map(x => x[0])) - 2, c1 = Math.max(...cs.map(x => x[0])) + 2, r0 = Math.min(...cs.map(x => x[1])) - 4, r1 = Math.max(...cs.map(x => x[1])) + 4;
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
      if ((c + r) & 1 ^ this.paridade) continue;
      for (const lado of [1, -1]) {
        const t = trio(c, r, lado), x = t.map(h => this.hexes.get(h)), dentro = x.every(Boolean);
        if (dentro ? !(x.every((y, i) => y.t >= 0 && y.nivel === x[0].nivel && this.livre(t[i])) && t.some(h => this.influente(h, inf)))
          : x.some(Boolean) || t.some(h => this.noCorpo(h)) || !t.some(h => vizinhos(h).some(v => meus.has(this.hexes.get(v)?.g)))) continue;
        for (let giro = 0; giro < 3; giro++) {
          const novo = t.map((h, i) => horario[(i + 3 - giro) % 3]);
          if (dentro && !this.caminhoLiga(new Map(t.map((h, i) => [h, novo[i].terreno])))) continue;
          saida.push({ hexes: t, giro, novo, dentro });
        }
      }
    }
    return saida;
  }
  caminhoLiga(muda) { const d = alcance(this.gate('eu'), h => h === this.gate('ia') || (muda.has(h) ? muda.get(h) === 'caminho' : this.hexes.get(h)?.t === 0)); return d.has(this.gate('ia')); }
  *colocaTerra(terras) {
    const desiste = { texto: 'Desistir', passa: true };
    const q = yield* this.escolhe('Qual earthscape?', terras.map(t => ({ texto: `Earthscape ${this.terra(t).numero}`, terra: t }))), l = this.lugaresDaTerra(q.terra);
    const a = yield* this.escolhe('Um dos hexes que ele vai ocupar:', [...new Set(l.flatMap(x => x.hexes))].map(h => ({ texto: nomeHex(h), hex: h })).concat(desiste)); if (a.passa) return;
    const m = l.filter(x => x.hexes.includes(a.hex)), grupos = [...new Map(m.map(x => [x.hexes.join(), x])).values()];
    const b = yield* this.escolhe('Em quais três hexes?', [...grupos.map(x => ({ texto: x.hexes.map(nomeHex).join(', '), hexes: x.hexes, x })), desiste]); if (b.passa) return;
    const o = yield* this.escolhe('Em que posição?', [...m.filter(x => x.hexes.join() === b.x.hexes.join()).map(x => ({ texto: x.hexes.map((h, i) => `${nomeHex(h)}: ${x.novo[i].terreno}${x.novo[i].well ? ' com well' : ''}`).join('; '), hexes: x.hexes, terra: q.terra, giro: x.giro, x })), desiste]); if (o.passa) return;
    o.x.hexes.forEach((h, i) => { const y = this.hexes.get(h), n = o.x.novo[i]; this.hexes.set(h, { t: this.tipoTerreno(n.terreno), well: !!n.well, g: y?.g || 'e' + q.terra, nivel: (y?.nivel ?? -1) + 1 }); });
    this._d = null; this.terras.splice(this.terras.indexOf(q.terra), 1); this.camadas.push({ terra: q.terra, hexes: o.x.hexes, giro: o.x.giro }); this.diz(`Earthscape ${this.terra(q.terra).numero} colocado em ${o.x.hexes.map(nomeHex).join(', ')}.`, { h: o.x.hexes[0], eu: 1 });
    yield* this.constroi({}, o.x.hexes);
  }

  // ---- Prep
  promovido(id) { return OBRAS[this.cen.jogador].promove[this.peca(id).lados[0].nome]; }
  /** `n` pode entrar embaixo de `base`, o último do grupo que `ult` lidera? */
  podeEmbaixo(n, base, ult = base) {
    if (this.heroi(ult) || ['Stubborn', 'Lone Wolf'].some(t => this.tem(n, t) || this.tem(ult, t))) return false;
    if (this.tem(n, 'Transport')) return false;
    if (this.tem(ult, 'Transport')) return !ult.grupo?.length;
    return this.temReliquia('Beginner') || this.movimento(n) >= this.movimento(base);
  }
  *preparo(w) {
    const x = this.cen.waves[w]; let cp = x.cp + (!w && this.vantagens.has('reinforcements') ? 1 : 0) + this.cpMais, extra = x.extra, fechado = false; const fila = this.fila.eu, mercs = () => this.meus.filter(id => /minion/.test(this.peca(id).tipo)); this.cp = cp;
    const faccao = this.dados.pecas.filter(p => p.conjunto === this.cen.jogador && p.tipo === 'minion' && p.lados[0].custo?.cp != null), ladoDe = p => { const av = this.promovido(p.id); return av && this.avancou(...av) ? 1 : 0; }, custoMerc = id => this.peca(id).tipo === 'landmark minion' ? 2 : 0;
    // Heróis: os que voltaram à fortaleza entram de graça; os da facção pagam CP; mercenários, não. Na wave 1 só o inicial; depois, até 2 em jogo.
    const emJogo = () => [...this.unidades, ...fila, ...this.portal].filter(u => u.dono === 'eu' && this.heroi(u)), herois = () => {
      const l = this.casas.map(u => ({ u, peca: u.peca, lado: u.lado, custo: 0 })); if (this.cen.heroi) return l; if (emJogo().length >= (w ? 2 : 1)) return [];
      const usada = id => this.mortos.includes(id) || [...emJogo(), ...this.casas].some(u => u.peca === id);
      for (const p of this.dados.pecas) if (p.conjunto === this.cen.jogador && p.tipo === 'hero' && !this.cen.fora.includes(p.lados[0].nome) && !usada(p.id) && (w || p.lados[0].nome === this.cen.heroi_inicial)) l.push({ peca: p.id, lado: 0, custo: p.lados[0].custo.cp || 0 });
      if (w) for (const id of this.meus) if (this.peca(id).tipo === 'hero') l.push({ peca: id, lado: 0, custo: 0, merc: true });
      return l;
    };
    for (;;) {
      this.cp = cp; const ult = fila.at(-1), ops = [], base = ult && (ult.grupo.at(-1) || ult);
      const cabeEmbaixo = n => !!ult && this.podeEmbaixo(n, base, ult);
      const presa = ult && this.tem(ult, 'Transport') && !ult.grupo.length;
      // Transport exige um minion embaixo: a unidade só é oferecida se couber mais alguém. As partidas de antes da revisão 2 seguem sem isto, para as escolhas salvas não mudarem de número.
      const temPassageiro = (n, custo) => {
        const serve = (peca, lado, c) => c <= cp - custo && !['Transport', 'Stubborn', 'Lone Wolf'].some(t => this.tem({ peca, lado, melhorias: [] }, t));
        return !(this.config.revisao >= 2) || !this.tem(n, 'Transport') || faccao.some(p => this.noBarracks(p.id) > 0 && p.lados[0].nome !== this.proibida && (extra === p.lados[0].nome + '*' && serve(p.id, 1, 0) || serve(p.id, ladoDe(p), p.lados[ladoDe(p)].custo.cp))) || mercs().some(id => serve(id, 0, custoMerc(id)));
      };
      const poe = (peca, lado, custo, fim) => {
        const n = { peca, lado, melhorias: [] }, nome = this.nome(n), r = custo ? `${custo} CP` : 'de graça'; if (!temPassageiro(n, custo)) return;
        if (!presa && !fechado) ops.push({ texto: `${nome}, ${r}`, n, custo, fim, peca, lado }); if (!fechado && cabeEmbaixo(n)) ops.push({ texto: `${nome} embaixo de ${this.nome(base)}, ${r}`, n, custo, fim, peca, lado, embaixo: true });
      };
      for (const p of faccao) if (this.noBarracks(p.id) > 0 && p.lados[0].nome !== this.proibida) {
        const lado = ladoDe(p), c = p.lados[lado].custo.cp;
        if (extra === p.lados[0].nome + '*') poe(p.id, 1, 0, () => { extra = null; });
        if (c <= cp) poe(p.id, lado, c);
      }
      for (const id of mercs()) poe(id, 0, custoMerc(id), () => this.meus.splice(this.meus.indexOf(id), 1));
      if (!presa) for (const h of herois()) ops.push({ texto: `${this.nome(h)}, ${h.custo ? h.custo + ' CP' : 'de graça'}`, heroi: h, peca: h.peca, lado: h.lado, custo: h.custo });
      const validas = ops.filter(o => !o.custo || o.custo <= cp);
      if (!validas.length) break;
      if (!presa) validas.push({ texto: fila.length ? 'Pilha pronta' : 'Não mandar ninguém', passa: true });
      const o = yield* this.escolhe(`Fase Prep: ${cp} CP. Quem entra no deployment stack?`, validas, { sempre: true });
      if (o.passa) break;
      if (o.heroi) {
        fechado = fila.some(u => !this.heroi(u)); const h = o.heroi, u = h.u || this.novo(h.peca, 0, 'eu'); cp -= h.custo; if (h.merc) this.meus.splice(this.meus.indexOf(h.peca), 1); u.h = this.gate('eu'); fila.push(u); this.casas = this.casas.filter(c => c !== u);
        const eq = this.meus.filter(id => this.peca(id).tipo === 'equipment');
        if (eq.length && !fila.at(-1).equip) { const e = yield* this.escolhe('Levar um equipamento?', [...eq.map(id => ({ texto: this.peca(id).lados[0].nome, peca: id })), { texto: 'Nenhum', passa: true }]); if (e.peca) { fila.at(-1).equip = e.peca; this.meus.splice(this.meus.indexOf(e.peca), 1); } }
        continue;
      }
      cp -= o.custo; o.fim?.(); if (o.embaixo) ult.grupo.push(o.n); else fila.push(this.novo(o.n.peca, o.n.lado, 'eu'));
    }
    this.cp = null;
    if (this.temReliquia('Ashen')) {
      const l = fila.filter(u => !this.heroi(u)).flatMap(u => [u, ...u.grupo].map(p => ({ texto: this.nome(p), peca: p.peca, p, u })));
      const o = yield* this.escolhe(`${this.temReliquia('Ashen').nome}: +1 de vida em qual minion?`, l); if (o) { if (o.p === o.u) o.u.vida++; else o.p.extra = 1; }
    }
    this.diz(fila.length ? `Seu deployment stack: ${this.textoFila('eu')}.` : 'Você não manda ninguém nesta wave.', { eu: 1 });
  }
  textoFila(l) { return this.fila[l].map(u => u.grupo.length ? `[${[u, ...u.grupo].map(p => this.nome(p)).join(', ')}]` : this.nome(u)).join(', '); }
  /** Pela primeira palavra do nome, que basta entre as relíquias da caixa base. */
  temReliquia(inicio) { const id = [...this.minhasReliquias, ...this.ativasReliquias].find(id => this.carta(id).nome.startsWith(inicio)); return id && this.carta(id); }
  preparoIA(w) {
    const usados = new Map(), faz = nomes => {
      const l = []; if (nomes[0] === 'Merc') { if (this.mercIA) this.fila.ia.push(this.novo(this.mercIA, 0, 'ia')); const u = this.fila.ia.at(-1); if (this.mercIA && this.tem(u, 'Assist')) u.melhorias.push('ataque'); this.mercIA = null; return; }
      for (const n of nomes) {
        if (n.replace('*', '') === this.cen.heroi_ia.nome) { if (!this.darb.fora) { this.darb.h = this.gate('ia'); return this.fila.ia.push(this.darb); } continue; }
        const p = this.pecaFaccao(n.replace('*', '')), u = usados.get(p.id) || 0; if (this.noBarracks(p.id) - u <= 0) continue; usados.set(p.id, u + 1); l.push({ peca: p.id, lado: n.endsWith('*') ? 1 : 0, melhorias: [] });
      }
      if (l.length) { this.fila.ia.push(this.novo(l[0].peca, l[0].lado, 'ia', { grupo: l.slice(1) })); usados.clear(); }
    };
    this.cen.waves[w].ia.forEach(faz); if (this.reforco) faz([this.reforco]); this.reforco = null; if (this.avancosIA.has('Stables3')) this.treinaJoust(); for (const u of this.casasIA.splice(0)) { u.h = this.gate('ia'); this.fila.ia.push(u); }
    this.diz(`Deployment stack ${this.de('ia')}: ${this.textoFila('ia')}.`);
  }
}
