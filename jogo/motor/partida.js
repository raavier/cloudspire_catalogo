import { Fases } from './fases.js';
import { FIM, WAVE } from './nucleo.js';
import { hexesDaIlha, vizinhos, k, cr, TERRENO, nomeHex } from './mapa.js';
import { MELHORIAS } from './tabuleiro.js';

/** Some 1 quando uma correção mudar as opções oferecidas, e faça a mudança valer só a partir dela: assim as partidas salvas continuam. */
export const REVISAO = 3;
/** As vantagens compradas com renown que este motor sabe aplicar. */
export const VANTAGENS = ['reprioritize', 'plunder', 'reinforcements', 'inside', 'intel'];
/** Uma partida solo. `config` = {cenario, semente, revisao, renown, vantagens: {compra, usa}}; a revisão diz com que correções de regra ela começou (ver REVISAO). */
export class Partida extends Fases {
  tipoTerreno(t) { return TERRENO.indexOf(t); }
  facesDe(nome) { return this.dados.dados.find(d => d.nome === nome).faces; }
  prepara() {
    const D = this.dados, C = this.cen = D.jogo[this.config.cenario];
    this.pecas = new Map(D.pecas.map(p => [p.id, p])); this.faccao = D.faccoes.find(f => f.nome === C.jogador); this.porNome = new Map();
    for (const p of D.pecas) if (p.conjunto === C.jogador || p.conjunto === C.ia) for (const l of p.lados) this.porNome.set(l.nome, p);
    this.dadoSpire = this.facesDe('Spire attack'); this.dadoForsaken = this.facesDe('Forsaken');
    this.hexes = new Map(); this._d = null; this.contador = 0; this.camadas = [];
    for (const i of C.ilhas) for (const [h, x] of hexesDaIlha(D.ilhas.find(y => y.numero === i.n), i.c, i.r, i.giro)) this.hexes.set(h, { t: this.tipoTerreno(x.terreno), well: !!x.well, g: 'i' + i.n, nivel: 0 });
    for (const x of C.terras || []) { const e = D.earthscapes.find(e => e.numero === x.n), horario = [e.hexes[0], e.hexes[2], e.hexes[1]]; x.hexes.forEach((h, i) => { const y = horario[(i + 3 - x.giro) % 3]; this.hexes.set(h, { t: this.tipoTerreno(y.terreno), well: !!y.well, g: 'e' + e.id, nivel: 0 }); }); this.camadas.push({ terra: e.id, hexes: x.hexes, giro: x.giro }); }
    this.gates = {};
    for (const l of ['eu', 'ia']) { const { c, r, d } = C.gates[l]; this.gates[l] = { l, h: k(c, r), vida: 10 }; this.hexes.set(k(c, r), { t: -1, g: 'f' + l }); for (const e of [-1, 1]) this.hexes.set(k(c + e, r - d), { t: -1, well: true, g: 'f' + l }); }
    this.paridade = (C.ilhas[0].c + C.ilhas[0].r) & 1;
    this.unidades = []; this.spires = []; this.marcos = []; this.fila = { eu: [], ia: [] }; this.fogueira = {}; this.source = 0; this.wave = 0; this.fase = 'set-up'; this.vez = null; this.casas = []; this.casasIA = []; this.cp = null;
    this.mortos = []; this.itens = []; this.coletadas = []; this.pesquisas = C.pesquisas ? Math.min(C.pesquisas.length, this.config.renown || 1) : 0; this.cumpridos = new Set(); this.marca = {}; this.capturados = { eu: [], ia: [] }; this.mercIA = null; this.terraVendida = false; this.invocacoes = []; this.emAtaque = false; this.provocada = !C.heroi_ia.ilha; this.posto = (C.posto || []).map(n => C.spires[n].onde);
    this.avancos = new Set(); this.artilhariaGasta = false; this.meus = []; this.terras = []; this.minhasReliquias = []; this.ativasReliquias = []; this.descarteReliquias = []; this.descarteMercado = []; this.descarteMarcos = []; this.reforco = null; this.portal = []; this.eventoSabido = null; this.fimObjetivos = [];
    this.vantagens = new Set(this.config.vantagens?.usa); this.reliquias = this.embaralha(D.cartas.filter(c => c.tipo === 'relíquia' && c.conjunto === 'Base' && c.solo).map(c => c.id));
    this.baralhoMercado = this.embaralha(D.pecas.filter(p => p.conjunto === 'Mercado: Base').flatMap(p => Array(p.qtd).fill(p.id)));
    this.baralhoTerras = this.embaralha(D.earthscapes.filter(e => e.conjunto === 'Base' && !this.camadas.some(c => c.terra === e.id)).map(e => e.id)); this.oferta = [];
  }
  /** Os objetivos cumpridos agora. Os "no fim da wave N" só contam se o cenário acabar na última wave (livro solo, p. 10). */
  valendo(ultima = this.wave >= this.cen.waves.length) {
    return this.cen.objetivos.filter(o => o.op === 'gate' ? this.gates.ia.vida <= 0 : o.op === 'sem_spires' ? ultima && !this.spires.some(s => s.dono === 'ia' && (!o.nome || this.face(s).nome === o.nome)) : o.op === 'ocupa' ? ultima && this.posto.every(h => this.spireEm(h)?.dono === 'eu') : this.cumpridos.has(o.op));
  }
  /** O herói que espera na fortaleza, se houver. */
  get casa() { return this.casas[0] || null; }
  *jogo() {
    try {
      yield* this.montagem();
      for (this.wave = 1; this.wave <= this.cen.waves.length; this.wave++) yield* this.umaWave(this.wave - 1);
      this.wave--; const l = this.valendo(true).map(o => o.texto);
      this.fimObjetivos = l; this.acaba(l.length > 0, l.length ? `Fim da wave ${this.wave}: vitória com ${l.length} objetivo${l.length > 1 ? 's' : ''}.` : `Fim da wave ${this.wave} sem nenhum objetivo cumprido.`);
    } catch (e) { if (e !== FIM) throw e; }
  }
  *montagem() {
    const C = this.cen, S = structuredClone(C.spires);
    if (C.sorteio) for (const n of C.posto) { const d = this.d6('a montagem do mapa'), m = C.sorteio[d - 1]; S[n].pilha.push(...m); this.diz(`Set-up: o dado de ${S[n].nome} (${nomeHex(S[n].onde)}) deu ${d}; embaixo dela entram ${m.join(', ')}.`); }
    else { const d = this.d6('a montagem do mapa'), t = C.trocas[d - 1];
    if (t) [S[t[0]].onde, S[t[1]].onde] = [S[t[1]].onde, S[t[0]].onde];
    this.diz(t ? `Set-up: o dado deu ${d}; as spires de ${t[0]} e ${t[1]} trocam de lugar.` : `Set-up: o dado deu ${d}; spires como no mapa.`); }
    for (const [n, s] of Object.entries(S)) { const p = this.pecaFaccao(s.nome), t = yield* this.poeSpire(p.id, p.lados.findIndex(f => f.nome === s.nome), s.onde, 'ia', s.pilha); if (C.posto?.includes(n)) t.posto = true; }
    const h = C.heroi && this.pecaFaccao(C.heroi.nome), i = this.pecaFaccao(C.heroi_ia.nome);
    if (h) this.unidades.push(this.novo(h.id, 0, 'eu', { h: C.heroi.onde, vida: C.heroi.vida })); this.darb = this.novo(i.id, C.heroi_ia.lado ?? 1, 'ia', { h: C.heroi_ia.onde || null, vida: C.heroi_ia.vida, melhorias: [...C.heroi_ia.melhorias] }); if (this.darb.h) this.unidades.push(this.darb);
    for (let n = 1; n <= this.pesquisas; n++) this.itens.push({ n, h: C.pesquisas[n - 1] });
    const L = this.dados.pecas.filter(p => p.conjunto === 'Landmarks: Base' && p.terreno_landmark), pant = this.embaralha(L.filter(p => p.terreno_landmark === 'pântano').map(p => p.id)), wells = this.wells('-');
    const poe = (h, id) => { this.marcos.push({ id: ++this.contador, peca: id, lado: 0, h, aberto: false, dono: 'neutro', melhorias: [] }); wells.splice(wells.indexOf(h), 1); };
    for (const l of ['eu', 'ia']) { const m = Math.min(...wells.map(h => this.dist(this.gate(l), h))); if (wells.length) poe(wells.find(h => this.dist(this.gate(l), h) === m), pant.pop()); }
    const resto = this.embaralha([...pant, ...L.filter(p => p.terreno_landmark !== 'pântano').map(p => p.id)]); for (const h of [...wells]) poe(h, resto.pop()); this.baralhoMarcos = resto;
    if (this.vantagens.has('intel')) { this.diz('Military Intelligence: todos os landmarks são revelados.', { eu: 1, forte: 1 }); for (const m of [...this.marcos]) { m.visto = true; yield* this.revela(m); } }
    this.viraMercado(); this.trava('a montagem do mapa');
  }
  *umaWave(w) {
    const x = this.cen.waves[w], em = f => { this.fase = f; this.vez = null; };
    this.diz(`Wave ${w + 1}`, { titulo: 1, k: 'wave' });
    em('Event'); if (!w && this.vantagens.has('plunder')) { this.diz('Plunder: você começa com uma relíquia.', { eu: 1 }); yield* this.ganhaReliquia(); } yield* this.evento();
    em('Income'); this.ganha(x.renda + (this.avancou('Source Drill', 1) ? 3 : 0), 'renda'); if (!w && this.vantagens.has('reinforcements')) this.ganha(4, 'Reinforcements');
    em('Market'); yield* this.mercado(w);
    em('Build'); yield* this.construcao(w);
    em('Prep'); this.preparoIA(w); yield* this.escolheMarca('ia'); yield* this.escolheMarca('eu'); yield* this.preparo(w);
    if (x.presente) for (const u of [...this.unidades, ...this.fila.eu].filter(u => u.dono === 'eu' && this.nomeBase(u) === x.presente.nome)) { u.melhorias.push(x.presente.tipo); this.diz(`${this.nome(u)} ganha uma melhoria de ${x.presente.tipo}, presente desta wave.`, { h: u.h, eu: 1, k: 'nivel', a: u.id }); }
    em('Onslaught'); this.limitadas = 0; this.fogueira = {}; this.artilheiro = false;
    try {
      this.pousaElfins(); this.confereWave();
      for (let r = 1; r <= 60; r++) { this.fontes(); for (const l of x.primeiro === 'eu' ? ['eu', 'ia'] : ['ia', 'eu']) yield* this.turno(l); }
      this.diz('Ninguém mais avança: a wave termina.');
    } catch (e) { if (e !== WAVE) throw e; }
    this.diz(`Fim da wave ${w + 1}.`, { forte: 1, k: 'fimwave' }); em('Fim da wave'); yield* this.fimDaWave();
  }
  /** A marca dos minions de um lado, quando ela é uma spire do posto: a mais distante do gate deles. Sem spire lá, é o gate inimigo. */
  *escolheMarca(l) {
    if (!this.posto.length) return; const s = this.spires.filter(s => l === 'eu' ? s.posto : s.dono === 'eu' && this.posto.includes(s.h)), antes = this.marca[l], d = new Map(s.map(x => [x, this.distMarca(l, x.h)])), m = Math.max(...d.values());
    const o = yield* this.escolhe(l === 'eu' ? 'Qual spire do posto seus minions vão buscar?' : `Duas spires suas no posto estão à mesma distância. Qual os ${this.cen.ia} vão buscar?`, s.filter(x => d.get(x) === m).map(x => ({ texto: this.onde(x), hex: x.h, s: x })));
    this.marca[l] = o?.s.id ?? null; if (o ? antes !== o.s.id : antes) this.diz(`${l === 'eu' ? 'Seus minions vão' : `Os minions dos ${this.cen.ia} vão`} agora para ${o ? this.onde(o.s) : l === 'eu' ? 'o gate dos ' + this.cen.ia : 'o seu gate'}.`, { h: o?.hex || this.gate(l === 'eu' ? 'ia' : 'eu'), eu: l === 'eu' });
  }
  *evento() {
    if (this.cen.waves[this.wave - 1].sem_evento) return this.diz('Esta wave não tem evento.');
    if (this.vantagens.has('inside') && !this.eventoSabido && (yield* this.confirma('Inside Information: deixar de rolar o dado de evento desta wave?', 'Não rolar o dado (uso único)', 'Rolar normalmente'))) { this.vantagens.delete('inside'); return this.diz('Inside Information: esta wave não tem evento.', { eu: 1, forte: 1 }); }
    const d = this.eventoSabido || this.d6('o dado de evento da wave'); this.eventoSabido = null; const e = this.cen.evento[Math.floor((d - 1) / 2)]; this.diz(`Dado de evento: ${d}. ${e.texto}`, { forte: 1, k: 'evento', d }); if (e.op === 'melhora_heroi') { if (!this.darb.fora) this.darb.melhorias.push(e.tipo); } else if (e.op === 'melhora_spires') yield* this.melhoraIA(e.n, e.tipo); else if (e.op === 'reforco') this.reforco = e.unidade;
    else if (e.op === 'marcos') { for (const h of this.wells('-')) { if (!this.baralhoMarcos.length) this.baralhoMarcos = this.embaralha(this.descarteMarcos.splice(0)); const p = this.baralhoMarcos.pop(); if (p) this.marcos.push({ id: ++this.contador, peca: p, lado: 0, h, aberto: false, dono: 'neutro', melhorias: [] }); } }
    else for (const l of ['eu', 'ia']) { const o = yield* this.escolhe(l === 'eu' ? 'Evento: qual spire sua perde a melhoria de baixo?' : `Evento: qual spire dos ${this.cen.ia} perde a melhoria de baixo?`, this.spires.filter(s => s.dono === l).map(s => ({ texto: `${this.onde(s)}: ${s.melhorias.join(', ')}`, hex: s.h, s }))); if (o) yield* this.tiraMelhoria(o.s, {}); }
  }
  pousaElfins() {
    const p = this.pecaFaccao('Elfinkaze'); if (!p) return;
    for (const s of this.spires.filter(s => s.dono === 'ia' && this.tem(s, '# Elfin'))) for (let i = 0; i < this.talento(s, '# Elfin').valor && this.noBarracks(p.id) > 0; i++) { this.unidades.push(this.novo(p.id, 0, 'ia', { h: s.h, poleiro: true, roost: this.talento(s, '# Roost').valor })); this.diz(`Um elfinkaze pousa em ${this.onde(s)}.`, { h: s.h, k: 'pousa' }); }
  }
  fontes() { for (const m of this.marcos) if (m.aberto && this.tem(m, 'Fountain')) for (const u of this.unidades) if (u.dono !== 'neutro' && vizinhos(m.h).includes(u.h)) this.cura(u, 2, this.nome(m)); }
  cura(u, n, por) { const v = Math.min(this.face(u).vida, u.vida + n); if (v > u.vida) { u.vida = v; this.diz(`${this.nome(u)} se recupera: ${v} de vida (${por}).`, { h: u.h, k: 'cura', a: u.id }); } }
  *fimDaWave() {
    this.vez = null; for (const u of this.unidades.filter(u => this.tem(u, 'Precious'))) this.tira(u);
    for (const m of this.marcos.filter(m => m.aberto && this.tem(m, 'Fountain'))) this.tiraMarco(m);
    this.descarteReliquias.push(...this.ativasReliquias.filter(id => this.carta(id).duracao === 'Entire Wave')); this.ativasReliquias = this.ativasReliquias.filter(id => this.carta(id).duracao !== 'Entire Wave');
    this.fogueira = {}; this.portal = [];
    for (const u of this.unidades) Object.assign(u, { moveu: false, atacou: false, revidou: false, usou: {} });
    if (this.wave < this.cen.waves.length) for (const s of this.minhasSpires().filter(s => this.tem(s, 'Mining'))) if (yield* this.confirma(`Mining: devolver ${this.onde(s)} ao barracks e ganhar 6 Source?`, 'Devolver', 'Manter', { hex: s.h })) { this.spires = this.spires.filter(x => x !== s); this.ganha(6, 'Mining'); }
  }
  tiraMarco(m) { this.marcos = this.marcos.filter(x => x !== m); this.descarteMarcos.push(m.peca); this.diz(`${this.nome(m)} sai do mapa.`, { h: m.h }); }

  // ---- Onslaught
  *turno(l) {
    this.vez = l; this.diz(l === 'eu' ? `Turno da ${this.cen.jogador}` : `Turno dos ${this.cen.ia}`, { turno: l, k: 'turno' });
    for (const u of [...this.unidades, ...this.fila.eu, ...this.fila.ia]) Object.assign(u, { moveu: false, atacou: false, revidou: false, jaFoi: false, semAtaque: false, atacadaPor: null });
    for (const s of this.spires) s.usou = {};
    for (const p of this.portal.filter(p => p.dono === l)) {
      this.portal = this.portal.filter(x => x !== p);
      if (l === 'ia' || (yield* this.confirma(`Pôr ${this.nome(p)} embaixo do seu deployment stack?`, 'Sim, ele volta agora', 'Não'))) { p.h = this.gate(l); this.casas = this.casas.filter(c => c !== p); this.fila[l].push(p); this.diz(`${this.nome(p)} entra no deployment stack.`); }
    }
    const tem = d => this.fila[d].length || this.unidades.some(u => u.dono === d);
    for (const d of ['eu', 'ia']) if (!this.fogueira[d] && tem(d) && !tem(d === 'eu' ? 'ia' : 'eu') && this.unidades.some(u => u.dono === d && this.heroi(u))) { this.fogueira[d] = true; const l = this.unidades.filter(u => u.dono === d && this.heroi(u)); this.diz(`Campfire: ${d === 'eu' ? `os ${this.cen.ia} não têm` : 'você não tem'} mais ninguém em jogo, e ${l.map(u => this.nome(u)).join(' e ')} (${d === 'eu' ? 'seu lado' : 'inimigo'}) ${l.length > 1 ? 'descansam' : 'descansa'} até o fim da wave.`, { h: l[0].h, a: l[0].id }); }
    yield* l === 'eu' ? this.meuTurno() : this.turnoIA();
    for (const u of this.unidades.filter(u => u.dono === l && !u.atacou && !(this.fogueira[l] && this.heroi(u)))) if (this.dist(u.h, this.gate(l === 'eu' ? 'ia' : 'eu')) === 1) yield* this.gateRevida(u, l === 'eu' ? 'ia' : 'eu', true);
    for (const u of this.ativas(l)) if (this.tem(u, 'Survival') && !u.moveu && !u.atacou) this.cura(u, 1, 'Survival');
    if (l === 'eu') yield* this.fimDoMeuTurno();
    this.confereWave();
  }
  *turnoIA() {
    const livres = () => [...this.unidades.filter(u => u.dono === 'ia' && !u.moveu && !u.jaFoi && (this.heroi(u) ? !this.fogueira.ia && this.age(u) : this.tem(u, 'Roost Roam') && this.destinosElfin(u).length)), ...(this.fila.ia[0] && this.heroi(this.fila.ia[0]) && !this.fila.ia[0].jaFoi ? [this.fila.ia[0]] : [])];
    const minions = () => this.unidades.some(u => u.dono === 'ia' && !this.heroi(u) && !this.tem(u, 'Roost Roam')) || (this.fila.ia[0] && !this.heroi(this.fila.ia[0]));
    let feitos = !minions();
    for (;;) {
      const ops = livres().map(u => ({ texto: this.onde(u), hex: u.h, u })); if (!feitos) ops.push({ texto: 'Os minions', minions: true });
      const o = yield* this.escolhe('Quem da IA se move agora?', ops); if (!o) break;
      if (o.minions) { feitos = true; yield* this.moveMinions('ia'); } else { o.u.jaFoi = true; if (this.heroi(o.u)) yield* this.moveHeroiIA(o.u); else yield* this.moveElfin(o.u); }
      this.confereWave();
    }
    yield* this.ataquesIA(u => this.tem(u, 'Quick Strike')); yield* this.spiresAtiram(); yield* this.ataquesIA(() => true); this.explicaParados();
  }
  /** Herói da IA que tem alguém ao alcance e não ataca, porque não causaria dano: o diário diz por quê, uma vez para cada situação. Não muda nada na partida. */
  explicaParados() {
    for (const u of this.ativas('ia').filter(u => this.heroi(u) && this.age(u) && !u.atacou && !u.fora)) {
      const t = this.alvos(u).find(t => t.tipo === 'heroi' && t.dano <= 0) || this.alvos(u).find(t => t.tipo === 'minion' && t.dano <= 0), chave = t ? `${t.x.id} ${this.ataque(u)}` : ''; if (u.calado === chave) continue; u.calado = chave;
      if (t) this.diz(`${this.nome(u)} não ataca ${this.nome(t.x)}: causaria 0 de dano${this.tem(t.x, 'Armored') ? ', por causa do Armored' : ''}.`, { h: u.h, k: 'nada', a: u.id });
    }
  }
  /** Dywen não age enquanto não for provocada. */
  age(u) { return !this.chefe(u) || this.provocada; }
  alvosIA(u) {
    let l = this.alvos(u), nota; const spire = { gate: 0, heroi: 1, spire: 2, minion: 3, landmark: 4 };
    if (this.heroi(u)) l = l.filter(t => t.dano > 0);
    if (this.chefe(u) && this.cen.heroi) { nota = t => ({ heroi: 0, gate: 1, spire: 2, minion: 3, landmark: 4 })[t.tipo]; } else nota = t => t.tipo === 'gate' ? 0 : spire[t.tipo] + (t.mata ? 0 : t.dano > 0 ? 4 : 8);
    const m = Math.min(...l.map(nota)); return l.filter(t => nota(t) === m);
  }
  textoAlvo(t) { return t.tipo === 'gate' ? 'o gate' : t.tipo === 'marco' ? this.nome(t.x) : this.onde(t.x); }
  *ataquesIA(quem) {
    for (;;) {
      const ops = this.ativas('ia').filter(u => !u.atacou && !this.tem(u, 'Roost Roam') && this.age(u) && quem(u)).flatMap(u => this.alvosIA(u).map(t => ({ texto: `${this.onde(u)} em ${this.textoAlvo(t)}`, hex: t.x.h, de: u.h, u, t })));
      const o = yield* this.escolhe('A IA ataca. Qual ataque agora?', ops); if (!o) return;
      yield* this.ataca(o.u, o.t); this.confereWave();
    }
  }
  *meuTurno() {
    yield* this.menu('inicio'); yield* this.meuMovimento(); yield* this.menu('depois');
    const rapidos = this.ativas('eu').filter(u => this.tem(u, 'Quick Strike') && this.alvos(u).length);
    if (rapidos.length && (yield* this.confirma('Quick Strike: atacar antes de as spires atirarem?', 'Atacar já', 'Esperar'))) yield* this.meusAtaques(u => rapidos.includes(u));
    yield* this.spiresAtiram(); yield* this.exploracao(); yield* this.meusAtaques(() => true);
  }
  *meuMovimento() {
    let feitos = false; const minions = () => !feitos && (this.unidades.some(u => u.dono === 'eu' && !this.heroi(u)) || (this.fila.eu[0] && !this.heroi(this.fila.eu[0])));
    for (;;) {
      const h = this.unidades.filter(u => u.dono === 'eu' && this.heroi(u) && !u.jaFoi && !u.moveu && !this.fogueira.eu), t = this.fila.eu[0];
      if (t && this.heroi(t) && !t.jaFoi && this.destinosHeroi(t).length) h.push(t);
      const ops = h.map(u => ({ texto: `Mover ${this.nome(u)}`, hex: u.h, u })); if (minions()) ops.push({ texto: 'Mover os minions', minions: true });
      if (!ops.length) return;
      if (!minions() && !h.includes(t)) ops.push({ texto: 'Encerrar o movimento', passa: true });
      const o = yield* this.escolhe('Movimento: quem agora?', ops); if (o.passa) return;
      if (o.minions) { feitos = true; yield* this.moveMinions('eu'); } else yield* this.moveHeroi(o.u);
      this.confereWave();
    }
  }
  avisoDoAtaque(t) { const c = ['heroi', 'minion', 'landmark'].includes(t.tipo) && t.dano > 0 && this.previsao(t.x, t.dano).chama; return c ? `Cuidado: sobra 1 de vida, e ele invoca ${c}.` : undefined; }
  *meusAtaques(quem) {
    for (;;) {
      const ops = this.ativas('eu').filter(u => !u.atacou && quem(u)).flatMap(u => this.alvos(u).map(t => ({ texto: `${this.onde(u)} em ${this.textoAlvo(t)}: ${t.tipo === 'marco' ? 'abre a passagem' : t.tipo === 'spire' ? (t.mata ? 'derrota' : t.dano ? 'tira melhoria' : 'não tira nada') : t.dano + ' de dano' + (t.mata ? ', derrota' : '')}`, hex: t.x.h, de: u.h, u, t, aviso: this.avisoDoAtaque(t) })));
      if (!ops.length) return;
      if (!ops.some(o => o.t.deve || (!this.heroi(o.u) && o.t.tipo !== 'marco'))) ops.push({ texto: 'Encerrar os ataques', passa: true });
      const o = yield* this.escolhe('Ataque: qual agora?', ops, { sempre: true }); if (o.passa) return;
      yield* this.ataca(o.u, o.t); this.confereWave();
    }
  }
  /** Olhar um landmark vizinho e decidir se ele abre. */
  *exploracao() {
    const vistos = new Set();
    for (;;) {
      const minhas = this.ativas('eu'), ops = this.marcos.filter(m => !m.aberto && !vistos.has(m) && minhas.some(u => vizinhos(m.h).includes(u.h))).map(m => ({ texto: m.visto ? `Olhar de novo o landmark de ${nomeHex(m.h)} (${this.nome(m)})` : `Olhar o landmark de ${nomeHex(m.h)} (${this.peca(m.peca).terreno_landmark})`, hex: m.h, m }));
      if (!ops.length) return;
      const o = yield* this.escolhe('Exploração: olhar um landmark?', [...ops, { texto: 'Não explorar', passa: true }]); if (o.passa) return;
      const m = o.m; vistos.add(m); if (!m.visto) this.trava(`o landmark de ${nomeHex(m.h)}`); m.visto = true;
      if (this.tem(m, 'Foreboding')) this.diz(`${this.nome(m)} tem Foreboding: precisa ser revelado.`, { h: m.h });
      else if (!(yield* this.confirma(`É ${this.nome(m)}. Revelar?`, 'Revelar', 'Deixar fechado', { peca: m.peca, hex: m.h, avisos: this.avisosDoRift(m) }))) continue;
      yield* this.revela(m); this.confereWave();
    }
  }
  *revela(m) {
    m.aberto = true; this.diz(`${this.nome(m)} é revelado em ${nomeHex(m.h)}.`, { h: m.h, forte: 1, k: 'revela', peca: m.peca });
    if (this.peca(m.peca).tipo === 'landmark minion') { this.marcos = this.marcos.filter(x => x !== m); this.unidades.push(this.novo(m.peca, 0, 'neutro', { h: m.h })); return; }
    if (this.tem(m, 'Secret Passage')) m.vida = 1;
    if (this.tem(m, 'Unstable Rift')) {
      let n = 0; for (const u of this.noRift(m)) { n += u.vida; u.grupo = []; yield* this.derrota(u); }
      this.tiraMarco(m); this.ganha(n, 'Unstable Rift');
    }
  }
  /** Quem o Unstable Rift derruba ao ser revelado. */
  noRift(m) { return this.unidades.filter(u => vizinhos(m.h).includes(u.h) && !(u.dono !== 'neutro' && this.fogueira[u.dono] && this.heroi(u))); }
  avisosDoRift(m) {
    if (!this.tem(m, 'Unstable Rift')) return; const l = this.noRift(m); if (!l.length) return [{ t: 'Não há ninguém ao lado: ele só sai do mapa.' }];
    return [...l.map(u => this.avisoDe(u, u.grupo.length ? 'cai na hora, com o grupo inteiro' : 'cai na hora', u.dono === 'eu')), { t: `Você ganha ${l.reduce((n, u) => n + u.vida, 0)} Source, a soma da vida de quem cair.` }];
  }
  *meuOverload(m) { this.source -= 6; const r = this.face(m).recompensa, h = m.h, n = this.nome(m); this.tiraMarco(m); yield* this.recompensa(r, h, n); }
  *fimDoMeuTurno() {
    for (const u of this.unidades.filter(u => u.dono === 'neutro' && this.tem(u, 'Recruitable') && u.atacadaPor === 'eu')) if (yield* this.confirma(`Assumir o controle de ${this.onde(u)}?`, 'Assumir', 'Não')) { u.dono = 'eu'; this.diz(`${this.nome(u)} passa para o seu lado.`, { h: u.h, eu: 1, forte: 1 }); }
    if (this.ativasReliquias.some(id => this.carta(id).nome.startsWith('Source'))) for (const u of this.ativas('eu').filter(u => this.heroi(u) && !u.moveu && vizinhos(u.h).some(v => this.hexes.get(v)?.well && !this.hexes.get(v).g.startsWith('f')))) {
      if (u.vida < this.face(u).vida && (yield* this.confirma(`${this.nome(u)}: recuperar 1 de vida ou ganhar 1 Source?`, '1 de vida', '1 Source'))) this.cura(u, 1, 'relíquia'); else this.ganha(1, 'relíquia');
    }
    yield* this.menu('fim');
  }

  // ---- ações avulsas: limited build, spires com Raze, dado de artilharia, relíquias, equipamento
  *menu(quando) {
    for (;;) {
      const ops = this.avulsas(quando); if (!ops.length) return;
      const o = yield* this.escolhe({ inicio: 'Começo do turno: algo antes de mover?', depois: 'Antes de as spires atirarem: algo mais?', fim: 'Fim do turno: algo mais?' }[quando], [...ops, { texto: 'Seguir', passa: true }]);
      if (o.passa) return; yield* o.faz(); this.confereWave();
    }
  }
  avulsas(quando) {
    const l = [], eu = this, r = n => this.minhasReliquias.find(id => this.carta(id).nome.startsWith(n)), usa = id => { this.minhasReliquias.splice(this.minhasReliquias.indexOf(id), 1); this.descarteReliquias.push(id); this.diz(`Você usa ${this.carta(id).nome}.`, { eu: 1 }); };
    const rel = (n, cond, faz) => { const id = r(n); if (id && cond) l.push({ texto: `Relíquia: ${this.carta(id).nome}`, carta: id, faz: () => faz(id) }); }, minhas = this.ativas('eu'), escolhe = (t, x) => this.escolhe(t, [...x, { texto: 'Desistir', passa: true }]);
    for (const m of this.marcos) if (m.aberto && this.tem(m, 'Overload') && this.source >= 6 && minhas.some(u => vizinhos(m.h).includes(u.h))) l.push({ texto: `Overload em ${this.nome(m)} (${nomeHex(m.h)}), 6 Source`, hex: m.h, faz: () => this.meuOverload(m) });
    if (quando === 'inicio') {
      l.push(...this.repriorizar());
      if (this.limitadas < 2) {
        const resta = `(limited build, ${2 - this.limitadas} nesta wave)`;
        if (this.tiposDeSpire({ limitada: true }).some(t => this.ondeCabe(t).length)) l.push({ texto: `Construir uma spire ${resta}`, *faz() { if (yield* eu.constroi({ limitada: true })) eu.limitadas++; } });
        if (this.melhoraveis().length) l.push({ texto: `Melhorar uma spire ${resta}`, *faz() { if (yield* eu.melhora()) eu.limitadas++; } });
      }
      for (const s of this.minhasSpires()) if (this.tem(s, 'Raze') && !s.usou.raze && !this.inativa(s) && this.conta(s, 'ataque')) { const a = this.alvosRaze(s); if (a.length) l.push({ texto: `Raze: ${this.onde(s)} atira numa spire ou no gate`, hex: s.h, *faz() { yield* eu.raze(s, a); } }); }
      if (this.avancou('Stronghold', 1) && !this.artilhariaGasta) l.push({ texto: 'Rolar o dado de artilharia', aviso: this.avisoDaArtilharia(), *faz() { yield* eu.artilharia(); } });
      for (const s of this.minhasSpires()) if (this.tem(s, 'Lookout #') && !s.usou.olhou) { const n = this.talento(s, 'Lookout #').valor, a = this.marcos.filter(m => !m.aberto && !m.visto && this.dist(s.h, m.h) <= n); if (a.length) l.push({ texto: `Lookout: olhar os landmarks a até ${n} hexes`, *faz() { eu.trava('os landmarks que a torre alcança'); s.usou.olhou = true; for (const m of a) { m.visto = true; eu.diz(`Em ${nomeHex(m.h)} há ${eu.nome(m)}.`, { h: m.h }); } } }); }
      rel('Ashen', this.unidades.length, function* (id) { const o = yield* escolhe('+2 de vida em qual unidade?', eu.unidades.map(u => ({ texto: eu.onde(u), hex: u.h, u }))); if (o.u) { usa(id); o.u.vida += 2; } });
      rel('Ball', this.wave < this.cen.waves.length && !this.eventoSabido, function* () { eu.eventoSabido = eu.d6('o dado de evento da próxima wave'); eu.diz(`O dado de evento da próxima wave deu ${eu.eventoSabido}. ${eu.cen.evento[Math.floor((eu.eventoSabido - 1) / 2)].texto}`, { eu: 1 }); });
      rel('Espionage', this.spires.some(s => s.melhorias.length > 1), function* (id) {
        const a = yield* escolhe('Tirar uma melhoria de qual spire?', eu.spires.filter(s => s.melhorias.length > 1).map(s => ({ texto: `${eu.onde(s)}: ${s.melhorias.join(', ')}`, hex: s.h, s }))); if (!a.s) return;
        const m = yield* eu.escolhe('Qual melhoria?', [...new Set(a.s.melhorias)].map(m => ({ texto: m, melhoria: m }))), b = yield* eu.escolhe('Pôr embaixo de qual spire?', eu.spires.filter(s => s !== a.s).map(s => ({ texto: eu.onde(s), hex: s.h, s })));
        usa(id); a.s.melhorias.splice(a.s.melhorias.lastIndexOf(m.melhoria), 1); b.s.melhorias.push(m.melhoria); eu.diz(`${m.melhoria} sai de ${eu.onde(a.s)} e vai para ${eu.onde(b.s)}.`, { h: b.s.h, eu: 1 });
      });
      rel('Source', true, function* (id) { eu.minhasReliquias.splice(eu.minhasReliquias.indexOf(id), 1); eu.ativasReliquias.push(id); eu.diz(`${eu.carta(id).nome} vale até o fim da wave.`, { eu: 1 }); });
    }
    rel('Resource', this.minhasSpires().length, function* (id) { const o = yield* escolhe('Melhorar qual spire, de graça?', eu.minhasSpires().map(s => ({ texto: eu.onde(s), hex: s.h, s }))); if (o.s) { usa(id); yield* eu.melhoriaGratis(o.s); } });
    if (quando !== 'fim') {
      const perto = this.unidades.filter(x => x.dono === 'ia' && !x.poleiro && !x.grupo.length && !this.heroi(x) && this.peca(x.peca).lados[0].custo?.cp <= 3 && minhas.some(u => vizinhos(u.h).includes(x.h)));
      rel('Unrefusable', perto.length, function* (id) { const o = yield* escolhe('Assumir o controle de qual minion?', perto.map(u => ({ texto: eu.onde(u), hex: u.h, u }))); if (o.u) { usa(id); o.u.dono = 'eu'; eu.diz(`${eu.onde(o.u)} passa para o seu lado.`, { h: o.u.h, eu: 1, forte: 1 }); } });
      const missil = this.unidades.find(u => u.dono === 'eu' && this.tem(u, 'Magic-Like Missile') && !this.fogueira.eu);
      if (missil && !missil.usou.missil && this.source >= 2) { const a = this.unidades.filter(x => x.dono !== 'eu' && this.dist(missil.h, x.h) <= 3); if (a.length) l.push({ texto: 'Magic-Like Missile: 2 Source por 1 de dano', *faz() { const o = yield* escolhe('Em quem?', a.map(u => ({ texto: eu.onde(u), hex: u.h, u }))); if (o.u) { missil.usou.missil = true; eu.source -= 2; yield* eu.fere(o.u, 1, { lado: 'eu', u: missil }); } } }); }
    }
    if (quando === 'depois') { const perto = this.unidades.filter(x => x.dono === 'neutro' && minhas.some(u => vizinhos(u.h).includes(x.h))); rel('Edible', perto.length, function* (id) { const o = yield* escolhe('Levar qual landmark minion para o barracks?', perto.map(u => ({ texto: eu.onde(u), hex: u.h, u }))); if (o.u) { usa(id); eu.tira(o.u); eu.meus.push(o.u.peca); eu.diz(`${eu.nome(o.u)} vai para o seu barracks.`, { eu: 1 }); } }); }
    const ceifa = this.ativas('eu').find(u => this.tem(u, 'Reap') && u.usou.reap !== this.wave && vizinhos(u.h).some(v => this.hexes.get(v)?.well || this.spireEm(v) || this.marcoEm(v))); if (ceifa) l.push({ texto: 'Reap: ganhar um D6 de Source', *faz() { ceifa.usou.reap = eu.wave; const d = eu.d6(); eu.ganha(d, 'Reap'); } });
    if (quando === 'fim') {
      const h = this.unidades.filter(u => u.dono !== 'neutro' && this.heroi(u)); rel('Fortress', h.length, function* (id) { const o = yield* escolhe('Devolver qual herói à fortaleza dele?', h.map(u => ({ texto: eu.onde(u), hex: u.h, u }))); if (!o.u) return; usa(id); if (o.u.dono === 'eu') eu.recolhe(o.u); else { eu.tira(o.u); o.u.fora = false; o.u.vida = Math.max(o.u.vida, eu.face(o.u).vida); eu.diz(`${eu.nome(o.u)} volta à fortaleza.`); } eu.portal.push(o.u); });
      const v = this.ativas('eu').find(u => this.tem(u, 'Back to the Future') && u.usou.frascos !== this.wave); if (v) l.push({ texto: `${this.nome(v)}: mover e atacar de novo`, *faz() { v.usou.frascos = eu.wave; v.moveu = v.atacou = false; yield* eu.moveHeroi(v); if (!v.fora && eu.unidades.includes(v)) yield* eu.meusAtaques(u => u === v); } });
    }
    return l;
  }
  alvosRaze(s) { const n = this.alcanceDe(s), l = this.spires.filter(x => x.dono === 'ia' && this.dist(s.h, x.h) <= n && !(this.tem(x, 'Camouflage') && this.dist(s.h, x.h) > 1)).map(x => ({ texto: this.onde(x), hex: x.h, x })); if (this.dist(s.h, this.gate('ia')) <= n) l.push({ texto: 'O gate', hex: this.gate('ia'), gate: true }); return l; }
  *raze(s, a) {
    const o = yield* this.escolhe(`Raze de ${this.onde(s)}: em quê?`, [...a, { texto: 'Desistir', passa: true }]); if (o.passa) return;
    s.usou.raze = true; const { l, n } = this.dados_(s); this.diz(`${this.onde(s)} atira: ${l.join(' + ')}.`, { h: o.hex, de: s.h, k: 'tiro', dados: l, n, q: s.id, a: o.gate ? 'gate:ia' : o.x.id });
    if (!o.gate) return yield* this.fereSpire(o.x, n, { lado: 'eu' });
    yield* this.fereGate('ia', n); this.confereGates(); yield* this.tiraMelhoria(s, {});
  }
  alvosDaArtilharia(r) { const g = this.gate('eu'); return [...this.unidades.filter(u => u.dono !== 'eu'), ...this.spires.filter(s => s.dono === 'ia')].filter(x => this.dist(g, x.h) <= r); }
  /** A artilharia é de uso único: diz se há em quem atirar antes de gastá-la. */
  avisoDaArtilharia() {
    const max = Math.max(...this.facesDe('Artillery').map(Number)), perto = Math.min(...this.alvosDaArtilharia(Infinity).map(x => this.dist(this.gate('eu'), x.h))), n = this.alvosDaArtilharia(max).length;
    return n ? `Uso único. O alvo mais perto está a ${perto} hexes do seu gate; o alcance sai no dado, de 2 a ${max}.` : `Não há em quem atirar: ela alcança no máximo ${max} hexes do seu gate${perto < Infinity ? `, e o alvo mais perto está a ${perto}` : ''}. É de uso único.`;
  }
  *artilharia() {
    const f = this.facesDe('Artillery'), a = +this.rola(f, 'o resultado do dado artillery'), o = yield* this.escolhe(`O primeiro dado deu ${a}. Ele é o alcance ou o impacto?`, [{ texto: 'Alcance', alcance: true }, { texto: 'Impacto' }], { avisos: [{ t: this.avisoDaArtilharia() }] }), b = +this.rola(f, 'o segundo dado artillery'), r = o.alcance ? a : b, n = o.alcance ? b : a;
    this.artilhariaGasta = true; this.avancos.delete('Stronghold1'); this.diz(`Artilharia: alcance ${r}, impacto ${n}.`, { eu: 1, forte: 1, k: 'dado' });
    const l = this.alvosDaArtilharia(r).map(x => ({ texto: this.onde(x), hex: x.h, x }));
    const t = yield* this.escolhe('Em quem?', [...l, { texto: 'Em ninguém', passa: true }]); if (!t.x) return;
    if (t.x.spire) for (let i = 0; i < n && !t.x.fora; i++) yield* this.tiraMelhoria(t.x, { lado: 'eu' }); else yield* this.fere(t.x, n, { lado: 'eu' });
  }
}
