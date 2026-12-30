import { Tabuleiro, MELHORIAS } from './tabuleiro.js';
import { FIM, WAVE } from './nucleo.js';
import { vizinhos, nomeHex } from './mapa.js';

export class Combate extends Tabuleiro {
  // ---- dano e derrota
  ganha(n, por) { if (n <= 0) return; const a = this.source; this.source = Math.min(this.teto, a + n); this.diz(`+${this.source - a} Source${por ? ': ' + por : ''}${a + n > this.teto ? ' (o resto passou do limite)' : ''}.`, { eu: 1, k: 'ganho', n: this.source - a }); }
  /** O que o próximo cenário vai querer saber: as siege towers nos hexes marcados, com as melhorias, se o cerco foi cumprido. */
  levaAdiante() {
    const o = this.cen.leva && this.cen.objetivos.find(o => o.op === 'cerco' && this.fimObjetivos?.includes(o.texto)); if (!o) return {};
    return { leva: { torres: Object.fromEntries(this.cen.leva.map(n => [n, this.spireEm(this.cen.spires[n].onde)]).filter(([, s]) => s?.dono === 'eu' && this.face(s).nome === 'Siege Tower').map(([n, s]) => [n, [...s.melhorias]])) } };
  }
  acaba(venceu, texto) { this.fim = { venceu, texto, renown: this.fimObjetivos?.length || 0, objetivos: this.fimObjetivos || [], ...this.levaAdiante() }; this.diz(texto, { forte: 1, k: 'fim' }); throw FIM; }

  /** Peaceful: só unidades e spires mercenárias ferem. */
  poupa(alvo, de) { return this.tem(alvo, 'Peaceful') && !this.merc(de); }
  *fere(u, n, autor = {}) {
    if (n <= 0 || u.fora) return;
    if (this.poupa(u, autor.u || autor.s)) return this.diz(`${this.nome(u)} não sofre dano: Peaceful, só mercenários a ferem.`, { h: u.h, k: 'nada', a: u.id });
    let resta = n;
    while (resta > 0 && u.melhorias.includes('fortificação')) { u.melhorias.splice(u.melhorias.indexOf('fortificação'), 1); resta--; }
    u.vida -= resta;
    this.diz(`${this.nome(u)} sofre ${n} de dano${u.vida > 0 ? ` e fica com ${u.vida} de vida` : ''}.`, { h: u.h, k: 'dano', n, a: u.id });
    if (u.vida <= 0) return yield* this.derrota(u, autor);
    if (u.vida === 1 && u.dono === 'ia' && this.tem(u, 'Summon')) { this.invocacoes.push(u); if (!this.emAtaque) yield* this.invocam(); }
  }
  /** Summon da IA: quem ficou com exatamente 1 de vida chama a unidade da wave, depois do ataque e do revide, e vai para baixo dela. */
  *invocam() {
    for (const u of this.invocacoes.splice(0)) {
      if (u.fora || u.vida !== 1 || !this.tem(u, 'Summon')) continue;
      const p = this.invocada(); if (p) this.invoca(u, p);
    }
  }
  invoca(u, p) {
    const nome = this.nome(u); Object.assign(u, { grupo: [{ peca: u.peca, lado: 1, melhorias: [] }, ...u.grupo], peca: p.id, lado: 1, melhorias: [], usou: {}, trocas: (u.trocas || 0) + 1, moveu: true, atacou: false, revidou: false }); u.vida = this.face(u).vida;
    this.diz(`Summon: ${nome} invoca ${this.nome(u)} e vai para baixo dele.`, { h: u.h, forte: 1, k: 'troca', a: u.id });
  }
  tira(u) {
    for (const x of this.unidades) if (x.sobre === u.id) { x.sobre = null; x.poleiro = false; }
    this.unidades = this.unidades.filter(x => x !== u); this.fila.eu = this.fila.eu.filter(x => x !== u); this.fila.ia = this.fila.ia.filter(x => x !== u); u.fora = true;
  }
  /** Tira a unidade de cima. Se havia outra embaixo, ela assume com vida cheia e continua do mesmo ponto do turno. */
  sai(u) {
    if (!u.grupo?.length) return this.tira(u);
    const p = u.grupo.shift(); Object.assign(u, { peca: p.peca, lado: p.lado, melhorias: p.melhorias || [], usou: {}, trocas: (u.trocas || 0) + 1 });
    u.vida = this.face(u).vida + (p.extra || 0); this.diz(`${this.nome(u)} aparece no lugar.`, { h: u.h, k: 'troca', a: u.id });
  }
  *derrota(u, autor = {}) {
    const face = this.face(u), tipo = this.peca(u.peca).tipo, h = u.h, nome = this.nome(u), inimiga = autor.lado && this.inimigo(autor.lado, u.dono), base = this.nomeBase(u), chefe = this.chefe(u);
    this.diz(`${nome} é derrotad${/minion/.test(tipo) || this.heroi(u) ? 'o' : 'a'}.`, { h, forte: 1, k: 'morre', a: u.id });
    if (/^Mercado/.test(this.peca(u.peca).conjunto) && tipo !== 'hero') this.descarteMercado.push(u.peca);
    if (u.item) { this.itens.push({ n: u.item, h }); this.diz(`A Pesquisa ${u.item} fica no hex.`, { h }); u.item = null; }
    if (inimiga && autor.u && tipo === 'minion' && !/^Mercado/.test(this.peca(u.peca).conjunto) && this.tem(autor.u, 'Capture') && this.capturados[autor.lado].length < 3) { this.capturados[autor.lado].push(u.peca); this.diz(`Capture: ${nome} fica preso até o gate ${this.de(autor.lado)} levar dano.`, { h }); }
    if (this.cen.sem_volta && u.dono === 'eu' && tipo === 'minion' && this.peca(u.peca).conjunto === this.cen.jogador) this.removidos.set(u.peca, (this.removidos.get(u.peca) || 0) + 1);
    this.sai(u); if (tipo === 'hero') this.mortos.push(u.peca);
    if (chefe) this.cumpre('heroi');
    if (tipo === 'hero' && u.dono === 'eu' && (this.cen.heroi || this.cen.protege === base)) this.acaba(false, `${nome} foi derrotado. O cenário está perdido.`);
    if (inimiga && autor.lado === 'eu') yield* this.recompensa(face.recompensa, h, nome);
    if (inimiga && autor.u) { yield* this.sobeNivel(autor.u); yield* this.assistem(autor.u); yield* this.depoisDeDerrotar(autor.u); }
  }
  /** Gancho das facções: uma unidade derrotou uma unidade ou spire. */
  *depoisDeDerrotar() {}
  /** Assist: um herói ao lado de quem derrotou também sobe de nível. */
  *assistem(u) { if (!u.fora) for (const x of this.ativas(u.dono).filter(x => x !== u && this.tem(x, 'Assist') && vizinhos(u.h).includes(x.h))) yield* this.sobeNivel(x); }
  *recompensa(r = {}, h, nome) {
    this.ganha(r.source || 0, nome);
    for (let i = 0; i < (r.reliquia || 0); i++) yield* this.ganhaReliquia();
    if (r.spire && this.hexes.get(h)?.well && this.livre(h)) yield* this.constroiGratis(h);
  }
  *ganhaReliquia() {
    if (!this.reliquias.length) { this.reliquias = this.embaralha(this.descarteReliquias); this.descarteReliquias = []; }
    const id = this.reliquias.pop(); if (!id) return;
    this.trava('a relíquia que você ganhou'); const c = this.carta(id); this.diz(`Relíquia: ${c.nome}.`, { eu: 1, k: 'reliquia' });
    const o = yield* this.escolhe(`Você ganhou a relíquia ${c.nome}.`, [{ texto: 'Guardar', v: 1 }, { texto: 'Vender por 4 Source', v: 0 }], { carta: id });
    if (o.v) this.minhasReliquias.push(id); else { this.descarteReliquias.push(id); this.ganha(4, 'relíquia vendida'); }
  }
  carta(id) { return this.dados.cartas.find(c => c.id === id); }
  *sobeNivel(u) {
    if (u.fora || !this.heroi(u)) return;
    if (u.dono === 'ia') {
      if (!this.chefe(u) && u.melhorias.length >= this.capacidade(u)) return;
      const n = this.chefe(u) && this.cen.heroi_ia.nivel, m = n === 'fortificação' ? n : n === 'alterna' && u.melhorias.at(-1) !== 'alcance' ? 'alcance' : 'ataque';
      u.melhorias.push(m); this.diz(`${this.nome(u)} ganha uma melhoria de ${m}.`, { h: u.h, k: 'nivel', a: u.id }); return;
    }
    if (u.dono !== 'eu') return;
    if (u.melhorias.length < this.capacidade(u)) {
      const tipos = MELHORIAS.filter(m => m !== 'alcance' || this.tem(u, '# Range'));
      const o = yield* this.escolhe(`${this.nome(u)} sobe de nível. Qual melhoria?`, [...tipos.map(m => ({ texto: m, melhoria: m, v: m })), { texto: 'Nenhuma', passa: true }]);
      if (o.v) { u.melhorias.push(o.v); this.diz(`${this.nome(u)} ganha ${o.v}.`, { h: u.h, eu: 1, k: 'nivel', a: u.id }); }
    } else if (!this.face(u).promovido && this.peca(u.peca).lados[1] && (yield* this.confirma(`${this.nome(u)} está na capacidade. Promover? As melhorias saem.`, 'Promover', 'Não promover'))) {
      const antes = this.face(u).vida; u.lado = 1; u.melhorias = []; u.vida += Math.max(0, this.face(u).vida - antes); this.diz(`${this.nome(u)} foi promovido.`, { h: u.h, eu: 1, forte: 1, k: 'nivel', a: u.id });
    }
  }
  /** Tira uma melhoria, a de baixo se nada for dito; sem melhorias, a spire cai. */
  *tiraMelhoria(s, autor, i = s.melhorias.length - 1) {
    const [m] = s.melhorias.splice(i, 1); this.diz(`${this.onde(s)} perde ${m}.`, { h: s.h, k: 'tira', m, a: s.id });
    if (s.melhorias.length) return;
    this.spires = this.spires.filter(x => x !== s); s.fora = true;
    for (const u of this.unidades) if (u.h === s.h) u.poleiro = false;
    if (/^Mercado/.test(this.peca(s.peca).conjunto)) this.descarteMercado.push(s.peca);
    this.diz(`A spire ${this.nome(s)} é derrotada.`, { h: s.h, forte: 1, k: 'morre', a: s.id });
    if (s.dono === 'eu' && this.posto.includes(s.h)) this.acaba(false, `Você perdeu ${this.onde(s)}, uma spire do posto. O cenário está perdido.`);
    if (autor.lado === 'eu' && s.dono === 'ia') yield* this.recompensa(this.face(s).recompensa, s.h, this.nome(s));
    if (autor.u && autor.lado !== s.dono) { yield* this.sobeNivel(autor.u); yield* this.assistem(autor.u); yield* this.depoisDeDerrotar(autor.u); }
    if (s.dono === 'ia' && !this.spires.some(x => x.dono === 'ia')) this.cumpre('todas_spires');
    if (s.dono === 'ia' && autor.bomba) autor.derrubou = (autor.derrubou || 0) + 1;
    if (s.posto) { if (!this.spires.some(x => x.posto)) this.cumpre('posto'); if (this.marca.eu === s.id) yield* this.escolheMarca('eu'); }
  }
  /** Um objetivo que vale assim que acontece. O renown só conta se o cenário não for perdido. */
  cumpre(op, resto = ' O cenário continua; não perca.') { const o = this.cen.objetivos.find(o => o.op === op); if (!o || this.cumpridos.has(op)) return; this.cumpridos.add(op); this.diz(`Objetivo cumprido: ${o.texto}${resto}`, { forte: 1, eu: 1, k: 'objetivo' }); }
  *fereSpire(s, n, autor) { if (!s.fora && n >= (s.melhorias.at(-1) === 'fortificação' ? 2 : 1)) yield* this.tiraMelhoria(s, autor); else if (!s.fora) this.diz(`${this.onde(s)} não perde nada.`, { h: s.h, k: 'nada', a: s.id }); }
  *fereGate(l, n) {
    if (n <= 0) return;
    this.gates[l].vida = Math.max(0, this.gates[l].vida - n); this.diz(`O gate ${this.de(l)} sofre ${n} e fica com ${this.gates[l].vida}.`, { h: this.gate(l), forte: 1, k: 'dano', n, a: 'gate:' + l });
    if (this.capturados[l].length) { this.capturados[l] = []; this.diz('Os minions capturados voltam ao barracks deles.'); }
  }
  /** Depois da retaliação, que acontece mesmo com o gate derrotado. */
  confereGates() {
    if (this.gates.eu.vida <= 0) this.acaba(false, `O gate ${this.de('eu')} caiu. O cenário está perdido.`);
    if (this.gates.ia.vida <= 0) { const l = this.fimObjetivos = this.valendo().map(o => o.texto); this.acaba(l.length > 0, `O gate ${this.de('ia')} caiu${l.length ? '. Vitória!' : ', e o cenário acaba sem nenhum objetivo cumprido.'}`); }
  }

  // ---- alvos
  /** Quanto um ataque tira, já com os talentos de quem recebe. `bruto` é o valor antes deles. */
  reduz(alvo, bruto, de) {
    if (bruto <= 0 || this.poupa(alvo, de)) return 0;
    let n = bruto;
    if (this.tem(alvo, 'Evasive') && !de.spire && this.tem(de, '# Range')) n = Math.min(n, 1);
    if (this.tem(alvo, 'Armored')) n--;
    if (this.nomeBase(alvo) === 'Taproot' && this.spires.some(s => s.dono === alvo.dono && this.tem(s, 'Cover') && vizinhos(s.h).includes(alvo.h))) n = Math.min(n, 1);
    if (de.spire && this.tem(alvo, 'Battle Hardened')) n -= 2;
    return Math.max(0, n);
  }
  podeMirar(de, u) { return !this.tem(u, 'Flying') || this.tem(de, 'Air Defense') || this.tem(de, 'Flying'); }
  /** Alvos de uma unidade agora: {tipo, x, dano, mata}. */
  alvos(u) {
    const r = this.alcanceDe(u), l = [], inimigas = this.unidades.filter(x => this.inimigo(x.dono, u.dono) && !(x.dono !== 'neutro' && this.fogueira[x.dono] && this.heroi(x)));
    const ver = h => this.dist(u.h, h) <= r;
    if (u.semAtaque) return l;
    if (this.tem(u, 'Fair Fight') || this.ataque(u) > 0) {
      const outro = u.dono === 'eu' ? 'ia' : 'eu', a = this.ataque(u);
      if (a > 0 && this.gates[outro] && ver(this.gate(outro))) l.push({ tipo: 'gate', x: this.gates[outro], dano: a, mata: a >= this.gates[outro].vida });
      for (const x of inimigas) if (ver(x.h) && this.podeMirar(u, x)) {
        const a = this.ataque(u, x); if (a <= 0) continue;
        const d = this.reduz(x, a, u); l.push({ tipo: this.heroi(x) ? 'heroi' : x.dono === 'neutro' ? 'landmark' : 'minion', x, dano: d, mata: d >= this.resistencia(x) });
      }
      if (a > 0) for (const s of this.spires) if (s.dono !== u.dono && ver(s.h) && !(this.tem(s, 'Camouflage') && this.dist(u.h, s.h) > 1)) {
        if (this.tem(u, 'Ram') && s.melhorias.includes('ataque')) { l.push({ tipo: 'spire', x: s, dano: 1, mata: s.melhorias.length === 1 }); continue; }
        const p = [...s.melhorias]; if (this.tem(u, 'Assault')) p.pop();
        const tira = p.length && a >= (p.at(-1) === 'fortificação' ? 2 : 1);
        l.push({ tipo: 'spire', x: s, dano: tira || p.length < s.melhorias.length ? 1 : 0, mata: p.length - (tira ? 1 : 0) <= 0 });
      }
      if (u.dono === 'eu') for (const m of this.marcos) if (m.aberto && m.vida > 0 && a > 0 && ver(m.h)) l.push({ tipo: 'marco', x: m, dano: a, mata: a >= m.vida });
    }
    const desafio = this.heroi(u) ? l.filter(t => t.x.dono !== 'neutro' && t.x.peca && !t.x.spire && this.tem(t.x, 'Challenge')) : [], ha = this.heroi(u) && this.unidades.some(x => this.inimigo(x.dono, u.dono) && this.tem(x, 'Challenge') && this.dist(u.h, x.h) <= 3); if (ha) return desafio;
    const chama = l.filter(t => t.tipo === 'landmark' && this.tem(t.x, 'Engage'));
    return chama.length ? chama.map(t => ({ ...t, deve: true })) : l;
  }

  // ---- ataque de unidade
  *ataca(u, t) { this.emAtaque = true; yield* this.umAtaque(u, t); this.emAtaque = false; yield* this.invocam(); }
  /** Leech: recupera até o dano que causou, depois do ataque e do revide. */
  suga(u, n) { if (n > 0 && !u.fora && this.tem(u, 'Leech')) this.cura(u, n, 'Leech'); }
  *umAtaque(u, t) {
    const x = t.x, autor = { lado: u.dono, u }, eh = `${this.onde(u)} ataca`; u.atacou = true;
    if (t.tipo === 'gate') return yield* this.atacaGate(u, x.l);
    if (t.tipo === 'marco') { x.vida = 0; this.diz(`${eh} ${this.nome(x)}: a passagem está aberta.`, { h: x.h, k: 'ataca', q: u.id, a: x.id }); return; }
    this.diz(`${eh} ${this.onde(x)}.`, { h: x.h, de: u.h, k: 'ataca', q: u.id, a: x.id });
    if (t.tipo === 'spire') {
      if (this.tem(u, 'Assault')) yield* this.tiraMelhoria(x, autor);
      const i = x.melhorias.indexOf('ataque');
      if (!x.fora && i >= 0 && this.tem(u, 'Ram') && (u.dono === 'ia' || (yield* this.confirma(`Ram: tirar uma melhoria de ataque de ${this.onde(x)}?`, 'Tirar o ataque', 'Causar dano')))) return yield* this.tiraMelhoria(x, autor, i);
      const antes = x.melhorias.length; yield* this.fereSpire(x, this.ataque(u), autor); if (x.melhorias.length < antes) this.suga(u, this.ataque(u)); return;
    }
    x.atacadaPor = u.dono;
    if (this.tem(u, 'Eager') && !this.heroi(x) && x.dono !== 'neutro') { // landmark minions não se movem
      const a = u.h; u.h = x.h; x.h = a; this.leva(u); this.leva(x); u.poleiro = x.poleiro = false; if (this.config.revisao >= 5) u.sobre = x.sobre = null; this.diz(`${this.nome(u)} troca de lugar com ${this.nome(x)}.`, { h: u.h, k: 'desloca', q: u.id, a: x.id }); yield* this.aoEntrar(x); if (!u.fora) yield* this.aoEntrar(u); if (u.fora || x.fora) return;
    }
    const trocas = x.trocas || 0, dano = this.reduz(x, this.ataque(u, x), u), alvoH = x.h;
    let revida = !x.revidou && !(x.dono !== 'neutro' && this.fogueira[x.dono] && this.heroi(x));
    const esquivou = dano > 0 && this.esquiva(x, dano); if (esquivou) revida = false;
    else { yield* this.fere(x, dano, autor); if (dano <= 0) this.diz(`${this.nome(x)} não sofre dano.`, { h: x.h, k: 'nada', a: x.id }); }
    if (this.tem(u, 'Fury Kick')) for (const y of this.unidades.filter(y => y !== x && this.inimigo(y.dono, u.dono) && vizinhos(u.h).includes(y.h))) yield* this.fere(y, this.ataque(u, y), autor);
    if (this.tem(u, 'Splash')) yield* this.splash(u, alvoH, x, autor);
    if (revida && !x.fora && (x.trocas || 0) === trocas && !u.fora && this.dist(x.h, u.h) <= this.alcanceDe(x)) {
      let n = this.ataque(x, u); x.revidou = true;
      if (this.tem(x, 'Relentless')) { let r; n = 0; do { r = +this.rola(this.dadoSpire, `o dado do revide de ${this.nome(x)}`); n += r; } while (r === 1); }
      n = this.dura(u, n); if (n > 0) { this.diz(`${this.nome(x)} revida com ${n}.`, { h: u.h, de: x.h, k: 'revida', n, q: x.id, a: u.id }); if (!this.esquiva(u, n)) { yield* this.fere(u, n, { lado: x.dono, u: x }); this.suga(x, n); } }
      else if (this.tem(x, 'Relentless')) this.diz(`${this.nome(x)} revida e erra.`, { h: x.h });
    }
    if (!esquivou) this.suga(u, dano);
  }
  /** Tough: o revide tira no máximo 2. */
  dura(u, n) { return this.tem(u, 'Tough') ? Math.min(2, n) : n; }
  /** Dodge: o golpe de unidade que derrotaria vira 0, e a ficha volta ao lado básico. */
  esquiva(u, n) {
    if (!this.tem(u, 'Dodge') || n < this.resistencia(u)) return false;
    this.diz(`${this.nome(u)} esquiva: perde as melhorias e volta ao lado básico, com ${u.vida} de vida.`, { h: u.h, forte: 1, k: 'esquiva', a: u.id }); u.melhorias = []; u.lado = 0; return true;
  }
  /** Quem o Summon chamaria agora. */
  invocada() { return [this.cen.waves[this.wave - 1]?.invoca?.replace('*', ''), 'Grizzled Oak', 'Ogregrowth', 'Treed', 'Vineherald', 'War Briar'].map(n => this.pecaFaccao(n)).find(p => p && this.noBarracks(p.id) > 0); }
  /** O que `n` de dano faz com a unidade, para quem joga saber antes de escolher: { cai, chama, texto }. */
  previsao(u, n, de) {
    if (this.poupa(u, de)) return { cai: false, chama: null, texto: 'não sofre dano (Peaceful)' };
    const f = Math.min(n, this.conta(u, 'fortificação')), vida = u.vida - (n - f), cai = vida <= 0, p = !cai && n > f && vida === 1 && u.dono === 'ia' && this.tem(u, 'Summon') && this.invocada(), chama = p ? this.nome({ peca: p.id, lado: 1 }) : null;
    return { cai, chama, texto: cai ? `cai${u.grupo?.length ? `, e ${this.nome(u.grupo[0])} assume o lugar` : ''}` : chama ? `fica com 1 de vida e invoca ${chama}` : `${f ? 'perde fortificação e ' : ''}fica com ${vida} de vida` };
  }
  /** Uma linha de aviso sobre alguém: boa ou ruim para quem joga. */
  avisoDe(u, texto, ruim) { return { t: `${this.onde(u)}, ${u.dono === 'eu' ? 'seu lado' : u.dono === 'ia' ? 'inimigo' : 'landmark'}: ${texto}.`, tom: ruim ? 'ruim' : 'bom' }; }
  *splash(de, h, alvo, autor) {
    const perto = this.unidades.filter(y => y !== alvo && y !== de && vizinhos(h).includes(y.h) && !(y.dono !== 'neutro' && this.fogueira[y.dono] && this.heroi(y)));
    if (vizinhos(h).includes(de.h) && !de.spire) perto.push(de);
    if (!perto.some(y => this.inimigo(y.dono, de.dono))) return;
    if (de.dono === 'eu' && !(yield* this.confirma(`Splash: 1 de dano em ${perto.map(y => this.nome(y)).join(', ')}?`, 'Usar o Splash', 'Não usar', { hexes: perto.map(y => y.h), avisos: perto.map(y => { const p = this.previsao(y, 1, de); return this.avisoDe(y, p.texto, y.dono === 'eu' || p.chama); }) }))) return;
    for (const y of perto) yield* this.fere(y, 1, this.inimigo(y.dono, de.dono) ? autor : {});
  }
  forcaDoGate(l, perto) { if (l === 'ia' && this.avancosIA.has('Sharpener1')) return 2; if (l === 'ia' && this.avancosIA.has('Stronghold' + (perto ? 3 : 2))) return 3; return l === 'eu' && this.meuAvanco('Brawnen', 'Stronghold', perto ? 3 : 2) ? 3 : 1; }
  *atacaGate(u, l) {
    const perto = this.dist(u.h, this.gate(l)) === 1, n = this.ataque(u), topo = l === 'eu' && this.fila.eu[0];
    this.diz(`${this.onde(u)} ataca o gate ${this.de(l)}.`, { h: this.gate(l), de: u.h, k: 'ataca', q: u.id, a: 'gate:' + l });
    let defende = false;
    if (topo) defende = (yield* this.escolhe(`${this.nome(u)} ataca o seu gate com ${n}. Quem recebe o dano?`, [{ texto: `O gate (${this.gates.eu.vida} de vida)`, v: false }, { texto: `${this.nome(topo)}, no topo da pilha (${this.resistencia(topo)} de vida)`, v: true }])).v;
    const trocas = topo?.trocas || 0;
    if (defende) yield* this.fere(topo, n, { lado: u.dono, u }); else { yield* this.fereGate(l, n); }
    if (defende && !topo.fora && (topo.trocas || 0) === trocas && perto && !topo.revidou) {
      topo.revidou = true; const r = this.ataque(topo, u);
      if (r > 0) { this.diz(`${this.nome(topo)} revida com ${r}.`, { h: u.h, de: topo.h, k: 'revida', n: r, q: topo.id, a: u.id }); if (!this.esquiva(u, r)) yield* this.fere(u, r, { lado: 'eu', u: topo }); }
    }
    if (!u.fora) yield* this.gateRevida(u, l, perto);
    this.confereGates(); this.suga(u, n);
  }
  *gateRevida(u, l, perto) {
    const n = this.dura(u, this.forcaDoGate(l, perto)); this.diz(`O gate revida com ${n}.`, { h: u.h, de: this.gate(l), k: 'revida', n, q: 'gate:' + l, a: u.id }); yield* this.fere(u, n, { lado: l });
  }

  // ---- spires
  alvosDaSpire(s) { return this.conta(s, 'ataque') && !s.fora && !this.inativa(s) ? this.unidades.filter(u => u.dono === this.vez && !(this.tem(u, 'Waterwalker') && this.hexes.get(u.h)?.t === 4) && !(this.fogueira[u.dono] && this.heroi(u)) && this.dist(s.h, u.h) <= this.alcanceDe(s) && this.podeMirar(s, u)) : []; }
  /** Prioridade da IA: supõe o maior dado possível e conta os talentos do alvo. */
  prioridadeSpire(s, alvos) {
    const n = 2 * this.conta(s, 'ataque'), nota = u => {
      const d = this.reduz(u, n, s), i = (d >= this.resistencia(u) ? 0 : d > 0 ? 2 : 4) + (d > 0 && !this.heroi(u) ? 1 : 0);
      return i * 2 + (this.tem(s, 'Air Defense') && !this.tem(u, 'Flying') ? 1 : 0);
    }, m = Math.min(...alvos.map(nota));
    return alvos.filter(u => nota(u) === m);
  }
  /** Os dados de um tiro. Com Spire Precision, o lado vazio das torres inimigas vale 1. */
  dados_(s) { const vazio = s.dono === 'ia' && this.avancosIA.has('Sharpener2') ? 1 : 0, l = Array.from({ length: this.conta(s, 'ataque') }, () => +this.rola(this.dadoSpire, s.dono === 'eu' ? 'o tiro das suas torres' : 'o tiro das torres inimigas') || vazio); return { l, n: l.reduce((a, b) => a + b, 0) }; }
  *atira(s, u) {
    const { l, n } = this.dados_(s), h = u.h, autor = { lado: s.dono, s }, d = this.reduz(u, n, s);
    this.diz(`${this.onde(s)} atira em ${this.onde(u)}: ${l.join(' + ')}${d !== n ? `, ${d} de dano` : ''}.`, { h, de: s.h, k: 'tiro', dados: l, n: d, q: s.id, a: u.id });
    if (d > 0) yield* this.fere(u, this.tem(s, 'Poison') ? Math.floor(u.vida / 2) : d, autor);
    if (this.tem(s, 'Splash')) yield* this.splash(s, h, u, autor);
  }
  /** As spires de quem não está na vez atiram, uma por vez, na ordem que você quiser. */
  *spiresAtiram() {
    const dono = this.vez === 'eu' ? 'ia' : 'eu', falta = new Set(this.spires.filter(s => s.dono === dono));
    for (;;) {
      const ops = [];
      for (const s of falta) { let a = this.alvosDaSpire(s); if (!a.length) continue; if (dono === 'ia') a = this.prioridadeSpire(s, a); for (const u of a) ops.push({ texto: `${this.onde(s)} em ${this.onde(u)}`, s, u, hex: u.h, de: s.h }); }
      if (!ops.length) return;
      const simples = dono === 'ia' && ops.every(o => o.u === ops[0].u) && !ops[0].u.grupo?.length;
      const o = simples ? ops[0] : yield* this.escolhe(dono === 'ia' ? 'As spires inimigas atiram. Qual tiro agora?' : 'Suas spires atiram. Qual tiro agora?', ops);
      falta.delete(o.s); yield* this.atira(o.s, o.u); this.confereWave();
    }
  }
  /** A wave acaba quando não há minion de facção em jogo nem unidade por entrar. Forsaken e elfinkaze sozinhos não a seguram. */
  confereWave() {
    if (this.fila.eu.length || this.fila.ia.length || this.area.solta && this.area.l.length) return;
    if (!this.unidades.some(u => u.dono !== 'neutro' && !this.heroi(u) && !this.tem(u, 'Neglected') && !this.tem(u, 'Precious'))) throw WAVE;
  }
}
