import { Rodada } from './rodada.js';
import { vizinhos, nomeHex } from './mapa.js';

/** O que só os Heirs têm quando são a facção de quem joga: elfinkaze que você comanda e os 16 avanços deles. */
export class Heirs extends Rodada {
  heir(n, e) { return this.meuAvanco('Heirs', e, n); }
  deFaccao(x, nome) { return this.peca(x.peca).conjunto === nome; }
  minhasHeir() { return this.minhasSpires().filter(s => this.deFaccao(s, 'Heirs')); }
  elfin(u) { return this.tem(u, 'Roost Roam'); }

  /** Kaze Roost dá Roost a torres e a hummingers; o dado Angry Heirs, a uma torre da fortaleza. Entre dois valores, vale o maior. */
  talento(x, n) {
    const t = super.talento(x, n); if (x.dono !== 'eu' || this.cen.jogador !== 'Heirs' || !/^# (Roost|Elfin)$/.test(n)) return t;
    const base = this.face(x).nome; let v = t?.valor || 0;
    if (n === '# Elfin') v = Math.max(v, x.bravo ? 1 : 0);
    else { if (x.spire) v = Math.max(v, this.heir(1, 'Kaze Roost') && ['High Rise', 'Refuge', 'Minaret'].includes(base) ? 2 : 0, x.bravo || 0); if (base === 'Humminger' && this.heir(2, 'Kaze Roost')) v++; }
    return v ? { ...t, nome: n, valor: v } : t;
  }

  // ---- elfinkaze de quem joga
  /** A ficha sua com Roost num hex: a torre, ou a unidade que não seja outro elfinkaze. */
  ninhoEm(h) { return [this.spireEm(h), this.unidadeEm(h)].find(x => x?.dono === 'eu' && this.tem(x, '# Roost')) || null; }
  nomeElfin(u) { return `${this.nome(u)} ${u.lado ? 'Save' : 'Glidebomb'}`; }
  *meuPouso(s) {
    const p = this.pecaFaccao('Elfinkaze'); if (!p || this.cen.jogador !== 'Heirs' || !this.tem(s, '# Elfin')) return;
    for (let i = 0; i < this.talento(s, '# Elfin').valor && this.noBarracks(p.id) > 0; i++) {
      const o = yield* this.escolhe(`Elfin: pôr um elfinkaze em cima de ${s.h ? this.onde(s) : this.nome(s)}?`, [{ texto: 'Lado Glidebomb: 2 de dano em volta', lado: 0, peca: p.id }, { texto: 'Lado Save: até 4 de vida para uma unidade sua ao lado', lado: 1, peca: p.id }, { texto: 'Não pôr', passa: true }], { hex: s.h }); if (o.passa) return;
      this.unidades.push(this.novo(p.id, o.lado, 'eu', { h: s.h, poleiro: true, roost: this.talento(s, '# Roost')?.valor || 0, ...(s.spire ? {} : { sobre: s.id }) })); this.diz(`Um elfinkaze pousa em ${this.onde(s)}.`, { h: s.h, eu: 1, k: 'pousa' });
    }
  }
  *meusElfins() { for (const x of [...this.minhasSpires(), ...this.unidades.filter(u => u.dono === 'eu')]) yield* this.meuPouso(x); }
  /** Quem está em volta do elfinkaze e o que a bomba faria: para ler antes de confirmar. */
  avisosDaBomba(u) {
    const v = vizinhos(u.h), l = this.alvosDaBomba(v).map(x => this.avisoDe(x, this.previsao(x, 2, u).texto, x.dono === 'eu'));
    for (const s of this.spires) if (v.includes(s.h)) l.push({ t: `${this.onde(s)}, torre ${s.dono === 'eu' ? 'sua' : 'inimiga'}: ${s.melhorias.length > 1 ? 'perde ' + s.melhorias.at(-1) : 'cai'}.`, tom: s.dono === 'eu' ? 'ruim' : 'bom' });
    for (const g of ['eu', 'ia']) if (v.includes(this.gate(g))) l.push({ t: `Gate ${this.de(g)}: perde 2.`, tom: g === 'eu' ? 'ruim' : 'bom' });
    return l.length ? l : [{ t: 'Não há ninguém em volta.' }];
  }
  *moveMeuElfin(u) {
    u.jaFoi = true; const l = this.destinosHeroi(u), ops = l.map(c => { const n = this.ninhoEm(c.fim); return { texto: nomeHex(c.fim) + (n ? `, em cima de ${this.nome(n)}` : '') + (c.rift ? ' pelo gateport' : '') + (c.tox ? ` (${c.tox} de dano no caminho)` : ''), hex: c.fim, c }; });
    if (ops.length) { const o = yield* this.escolhe(`Para onde vai ${this.nomeElfin(u)}?`, [...ops, { texto: 'Não mover', passa: true }], { de: u.h }); if (o.c) yield* this.anda(u, o.c.rota); if (u.fora) return; }
    const deve = u.solto && !this.ninhoEm(u.h);
    if (u.lado) {
      const a = this.ativas('eu').filter(x => x !== u && vizinhos(u.h).includes(x.h) && x.vida < this.face(x).vida); if (!a.length) { if (deve) { this.diz(`${this.nomeElfin(u)} terminou fora de um Roost e volta ao barracks.`, { h: u.h }); this.tira(u); } return; }
      const o = yield* this.escolhe('Save: recuperar até 4 de vida de quem?', [...a.map(x => ({ texto: `${this.onde(x)}, com ${x.vida} de ${this.face(x).vida}`, hex: x.h, x })), ...(deve ? [] : [{ texto: 'Não usar agora', passa: true }])]); if (o.passa) return;
      this.tira(u); return this.cura(o.x, 4, 'Save');
    }
    if (deve || (yield* this.confirma(`Glidebomb: explodir em ${nomeHex(u.h)}?`, 'Explodir', 'Não explodir', { hex: u.h, avisos: this.avisosDaBomba(u) }))) yield* this.explode(u);
  }
  *meuTurno() { for (const u of this.unidades) if (u.dono === 'eu' && this.elfin(u)) u.solto = !u.poleiro || !this.ninhoEm(u.h); yield* super.meuTurno(); }

  // ---- promoção: Rally e Master Training
  promoveMinion(u) { const antes = this.face(u).vida; u.lado = 1; u.melhorias = []; u.vida += Math.max(0, this.face(u).vida - antes); this.diz(`${this.nome(u)} foi promovido.`, { h: u.h, eu: u.dono === 'eu', forte: 1, k: 'nivel', a: u.id }); }
  promovivel(u) { return !u.fora && this.unidades.includes(u) && !this.heroi(u) && this.deFaccao(u, 'Heirs') && !this.face(u).promovido && !!this.peca(u.peca).lados[1]?.promovido; }
  *depoisDeDerrotar(u) {
    if (u.fora) return;
    if (this.tem(u, 'Rally')) { const l = this.unidades.filter(x => x.dono === u.dono && this.promovivel(x) && this.dist(u.h, x.h) <= 2); if (l.length && (u.dono === 'ia' || (yield* this.confirma(`Rally: promover ${l.map(x => this.onde(x)).join(', ')}?`, 'Promover', 'Não promover')))) l.forEach(x => this.promoveMinion(x)); }
    if (u.dono === 'eu' && this.heir(2, 'Academy Peak') && this.promovivel(u) && (yield* this.confirma(`Master Training: promover ${this.onde(u)}?`, 'Promover', 'Não promover'))) this.promoveMinion(u);
  }

  // ---- Airstrip: quem voa sozinho sai do gate direto para o lado de uma torre
  voos(u) {
    if (u.dono !== 'eu' || !this.heir(1, 'Airstrip') || !this.fila.eu.includes(u) || !this.tem(u, 'Flying')) return [];
    const longe = this.heir(2, 'Airstrip'), ilha = new Set(vizinhos(this.gate('eu')).map(h => this.hexes.get(h)?.g).filter(g => g && !g.startsWith('f')));
    return [...new Set(this.minhasHeir().filter(s => longe || ilha.has(this.hexes.get(s.h).g)).flatMap(s => vizinhos(s.h)))].filter(h => this.andavel(u, h) && this.livre(h)).map(h => ({ fim: h, passos: 1, rota: [{ h }], desl: 0, tox: this.toxico(h, u).length, rift: false }));
  }
  destinosHeroi(u) { const v = this.voos(u); return v.length ? this.porDestino([...super.destinosHeroi(u), ...v], false) : super.destinosHeroi(u); }
  destinosMinion(u, max, de = u.h) { const r = super.destinosMinion(u, max, de), v = de === u.h ? this.voos(u) : []; return v.length ? { deve: true, l: this.porDestino([...r.l, ...v], false) } : r; }

  // ---- Reserves: o último minion caiu
  *derrota(u, autor) {
    const meu = u.dono === 'eu' && /minion/.test(this.peca(u.peca).tipo) && !this.tem(u, 'Precious'); yield* super.derrota(u, autor);
    if (!meu || this.fase !== 'Onslaught' || !this.heir(2, 'Stables') || this.reservas === this.wave || this.source < 2) return;
    if ([...this.unidades, ...this.fila.eu].some(x => x.dono === 'eu' && !this.heroi(x) && !this.tem(x, 'Precious'))) return;
    const p = this.pecaFaccao('Joust'); if (this.noBarracks(p.id) <= 0) return;
    const j = this.novo(p.id, 0, 'eu'), D = this.ateMarca(j, this.marcaDe(j)), l = [...new Set(this.minhasHeir().flatMap(s => vizinhos(s.h)))].filter(h => this.hexes.get(h)?.t === 0 && this.livre(h) && D(h) < Infinity), m = Math.min(...l.map(D)); if (!l.length) return;
    const o = yield* this.escolhe('Reserves: era o seu último minion. Gastar 2 Source para pôr um Joust em jogo?', [...l.filter(h => D(h) === m).map(h => ({ texto: nomeHex(h), hex: h, peca: p.id })), { texto: 'Não', passa: true }]); if (o.passa) return;
    this.reservas = this.wave; this.source -= 2; j.h = o.hex; this.unidades.push(j); this.poeJoust([[j, j]]); this.diz(`Reserves: ${this.onde(j)} entra em jogo.`, { h: j.h, eu: 1, forte: 1, k: 'sai', q: j.id });
  }

  // ---- fases
  *aoAvancar(a) {
    if (this.cen.jogador !== 'Heirs') return;
    if (a.e === 'Stables' && a.nivel === 1) this.maisVidaHarrier();
    if (a.e === 'Sanctuary' && a.nivel === 3) for (let i = 0; i < 2; i++) {
      const p = this.pecaFaccao('Minaret'), l = this.wells('eu').filter(h => this.hexes.get(h).g === 'feu'); if (!l.length || this.noBarracks(p.id) <= 0 || this.minhasSpires().length >= 6) return;
      const o = yield* this.escolhe('Fortress Spires: construir um minaret de graça na fortaleza?', [...l.map(h => ({ texto: nomeHex(h), hex: h })), { texto: 'Não construir', passa: true }]); if (o.passa) return;
      yield* this.poeSpire(p.id, p.lados.findIndex(f => f.nome === 'Minaret'), o.hex);
    }
  }
  obrasDaFaccao() {
    const eu = this, l = this.heir(3, 'Kaze Roost') && this.bravos !== this.wave ? this.minhasHeir().filter(s => this.hexes.get(s.h).g === 'feu') : []; if (!l.length) return [];
    return [{ texto: 'Rolar o dado Angry Heirs para uma torre da fortaleza', *faz() {
      eu.bravos = eu.wave; const d = eu.rola(eu.facesDe('Angry Heirs'), 'o resultado do dado Angry Heirs'); eu.diz(`Dado Angry Heirs: ${d}.`, { eu: 1, k: 'dado' });
      const o = yield* eu.escolhe(`O dado deu ${d}. Em qual torre, até o fim da wave?`, l.map(s => ({ texto: eu.onde(s), hex: s.h, s }))); o.s.bravo = +d[0];
    } }];
  }
  *fimDaWave() { for (const s of this.spires) delete s.bravo; yield* super.fimDaWave(); }
  /** Market Freeze: duas ofertas ficam viradas para quem compra depois de você. */
  *congela() {
    if (!this.heir(2, 'Gateport')) return;
    for (let i = 0; i < 2 && this.oferta.length; i++) { const o = yield* this.escolhe('Market Freeze: virar qual oferta, para que não a comprem?', [...this.oferta.map((id, i) => ({ texto: this.peca(id).lados[0].nome, peca: id, i })), { texto: 'Nenhuma', passa: true }]); if (o.passa) return; this.geladas.push(...this.oferta.splice(o.i, 1)); this.diz(`${this.peca(o.peca).lados[0].nome} fica virada nesta fase.`, { eu: 1 }); }
  }
  *preparo(w) {
    this.cpMais = 0; this.joust = null;
    if (this.heir(1, 'Gateport') && (this.meus.length || this.terras.length)) {
      const o = yield* this.escolhe('Savvy Negotiator: descartar uma compra do market por 4 Source?', [...this.meus.map(id => ({ texto: this.peca(id).lados[0].nome, peca: id, id })), ...this.terras.map(t => ({ texto: `Earthscape ${this.terra(t).numero}`, terra: t })), { texto: 'Não', passa: true }]);
      if (o.id) { this.meus.splice(this.meus.indexOf(o.id), 1); if (/^Mercado/.test(this.peca(o.id).conjunto)) this.descarteMercado.push(o.id); } else if (o.terra) { this.terras.splice(this.terras.indexOf(o.terra), 1); this.baralhoTerras.unshift(o.terra); }
      if (!o.passa) this.ganha(4, 'Savvy Negotiator');
    }
    if (this.heir(1, 'Sanctuary')) { const d = this.rola(this.facesDe('Command'), 'o resultado do dado command'); this.cpMais = +d[1] || 0; this.diz(`Dado command: ${d}.`, { eu: 1, k: 'dado' }); }
    yield* super.preparo(w);
    if (this.heir(3, 'Stables')) { const l = this.jousts('eu'); if (l.length || this.heir(2, 'Stables')) { this.rolaJoust(); this.poeJoust(l); } }
  }
  avulsas(quando) {
    const l = super.avulsas(quando), eu = this, max = this.cen.gates.eu.vida || 10;
    if (this.heir(2, 'Sanctuary') && this.reparo !== this.wave && this.source >= 2 && this.gates.eu.vida < max) l.push({ texto: `Gate Repair: 2 Source por 1 de vida no gate (${this.gates.eu.vida} de ${max})`, hex: this.gate('eu'), *faz() { eu.reparo = eu.wave; eu.source -= 2; eu.gates.eu.vida++; eu.diz(`Gate Repair: o seu gate vai a ${eu.gates.eu.vida}.`, { h: eu.gate('eu'), eu: 1, k: 'cura' }); } });
    return l;
  }
}
