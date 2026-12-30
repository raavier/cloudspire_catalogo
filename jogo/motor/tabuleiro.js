import { Nucleo } from './nucleo.js';
import { vizinhos, alcance, TERRENO, nomeHex } from './mapa.js';
export const LADO = { eu: 'ia', ia: 'eu' };
export const SINAL = { ataque: 'ataque', alcance: 'alcance', 'fortificação': 'fortificação' };
export const MELHORIAS = Object.keys(SINAL);

/** O que está na mesa e as perguntas sobre ela. Nada aqui muda o estado. */
export class Tabuleiro extends Nucleo {
  peca(id) { return this.pecas.get(id); }
  /** "da Brawnen", "dos Heirs". */
  de(l) { const n = l === 'eu' ? this.cen.jogador : this.cen.ia; return (/^(Brawnen|Narora)$/.test(n) ? 'da ' : 'dos ') + n; }
  /** Sujeito para verbo no plural: "Os Heirs", "As forças da Brawnen". */
  os(l, meio) { const n = l === 'eu' ? this.cen.jogador : this.cen.ia, t = /^(Brawnen|Narora)$/.test(n) ? `As forças da ${n}` : `Os ${n}`; return meio ? t[0].toLowerCase() + t.slice(1) : t; }
  face(x) { return this.peca(x.peca).lados[x.lado]; }
  nome(x) { return this.face(x).nome + (this.face(x).promovido ? '★' : ''); }
  onde(x) { return `${this.nome(x)} (${nomeHex(x.h)})`; }
  talento(x, n) {
    const t = this.face(x).talentos?.find(t => t.nome === n) || (x.equip && this.peca(x.equip).lados[0].talentos.find(t => t.nome === n));
    if (!t) return null;
    return n === 'Flying' && x.grupo?.length && x.dono !== 'ia' ? null : t;
  }
  tem(x, n) { return !!this.talento(x, n); }
  conta(x, tipo) { return x.melhorias.filter(m => m === tipo).length; }
  heroi(u) { return this.peca(u.peca).tipo === 'hero'; }
  ataque(u, contra) {
    if (this.tem(u, 'Fair Fight')) return contra?.melhorias && !contra.spire && !this.tem(contra, 'Fair Fight') ? this.ataque(contra) : 0;
    const a = this.face(u).ataque; return a == null ? 0 : a + this.conta(u, 'ataque') + (contra?.dono === 'neutro' && this.tem(u, 'Hunter') ? 1 : 0);
  }
  movimento(u) { return this.face(u).movimento ?? u.roost ?? 0; }
  terreno(u) { return Math.max(0, TERRENO.indexOf(this.face(u).terreno)); }
  /** Até onde a ficha ataca, em hexes. */
  alcanceDe(x) { return x.spire ? 1 + this.conta(x, 'alcance') : this.tem(x, '# Range') ? this.talento(x, '# Range').valor + this.conta(x, 'alcance') + (this.sobreSpire(x) ? 1 : 0) : 1; }
  /** Spire Shot: o herói em cima de uma spire do lado dele. Enquanto isso, ela não atira. */
  sobreSpire(u) { return this.tem(u, 'Spire Shot') && !!this.spireEm(u.h); }
  inativa(s) { return this.unidades.some(u => u.h === s.h && !u.poleiro); }
  resistencia(u) { return u.vida + this.conta(u, 'fortificação'); }
  capacidade(x) { return x.dono === 'eu' && this.face(x).nome === this.cen.sem_limite ? 99 : this.face(x).capacidade ?? 0; }
  /** Ficha comprada no Market. */
  merc(x) { return !!x && /^Mercado/.test(this.peca(x.peca).conjunto); }

  spireEm(h) { return this.spires.find(s => s.h === h); }
  marcoEm(h) { return this.marcos.find(m => m.h === h); }
  unidadeEm(h) { return this.unidades.find(u => u.h === h && !u.poleiro); }
  /** A Staging Area com alguém esperando: a ficha ocupa o hex, mas ainda não está em jogo. */
  esperaEm(h) { return this.area.h === h && this.area.l.length > 0; }
  livre(h) { return !this.esperaEm(h) && !this.spireEm(h) && !this.marcoEm(h) && !this.unidadeEm(h); }
  ativas(dono) { return this.unidades.filter(u => u.dono === dono && !(this.fogueira[dono] && this.heroi(u))); }
  inimigo(a, b) { return a !== b; }
  gate(l) { return this.gates[l].h; }
  hexes3() { return this._d ??= new Map(); }
  /** Distância em hexes, sem contar por onde é céu. Serve para alcance e proximidade. */
  dist(a, b) {
    const c = this.hexes3(); if (!c.has(a)) c.set(a, alcance(a, h => this.hexes.has(h)));
    return c.get(a).get(b) ?? Infinity;
  }
  andavel(u, h) { const x = this.hexes.get(h); return !!x && !this.esperaEm(h) && x.t >= 0 && x.t <= this.terreno(u); }
  /** Função que diz a distância de um hex à marca pelo terreno da unidade, passando por unidades de facção, mas não por spires nem landmarks. */
  ateMarca(u, marca) {
    const d = alcance(marca, h => this.andavel(u, h) && !this.spireEm(h) && !this.marcoEm(h) && this.unidadeEm(h)?.dono !== 'neutro');
    return h => d.get(h) ?? 1 + Math.min(Infinity, ...vizinhos(h).map(v => d.get(v) ?? Infinity));
  }
  marcaDe(u) {
    const s = this.marca[u.dono] && this.spires.find(s => s.id === this.marca[u.dono]); if (s) return s.h;
    if (u.dono === 'eu') return this.gate('ia');
    const k = this.heroi(u) && this.unidades.find(x => x.dono === 'eu' && this.nomeBase(x) === this.cen.heroi_ia.marca);
    if (k && this.ateMarca(u, k.h)(u.h) < Infinity) return k.h;
    return this.gate('eu');
  }
  /** Distância de um hex ao gate de um lado, por caminho. É como se mede a marca "mais distante". */
  distMarca(l, h) { const d = alcance(h, x => this.hexes.get(x)?.t === 0 && !this.spireEm(x) && !this.marcoEm(x)); return 1 + Math.min(Infinity, ...vizinhos(this.gate(l)).map(v => d.get(v) ?? Infinity)); }
  /** O herói da IA que o cenário descreve: Darb ou Dywen. */
  chefe(u) { return u.dono === 'ia' && this.nomeBase(u) === this.cen.heroi_ia.nome; }
  nomeBase(x) { return this.peca(x.peca).lados[0].nome; }

  /** Grupos de hexes (ilhas e earthscapes que estendem o mapa) em que um lado tem influência. `spires`: as de um retrato da mesa. */
  influencia(dono = 'eu', spires = this.spires) {
    const com = new Set(spires.filter(s => s.dono === dono).map(s => this.hexes.get(s.h).g).filter(g => !g.startsWith('f'))), tudo = new Set(com);
    for (const v of vizinhos(this.gate(dono))) { const x = this.hexes.get(v); if (x && !x.g.startsWith('f')) tudo.add(x.g); }
    for (const [h, x] of this.hexes) if (com.has(x.g)) for (const v of vizinhos(h)) { const y = this.hexes.get(v); if (y && !y.g.startsWith('f')) tudo.add(y.g); }
    return tudo;
  }
  influente(h, inf = this.influencia()) { const x = this.hexes.get(h); return x.g === 'feu' ? !!x.well : inf.has(x.g); }
  /** Source wells livres; os da fortaleza só servem ao dono dela. */
  wells(dono) { return [...this.hexes].filter(([h, x]) => x.well && this.livre(h) && (!x.g.startsWith('f') || x.g === 'f' + dono)).map(([h]) => h); }
  /** O que dizer a quem escolhe onde construir: o risco do posto, o limite de torres e os wells livres que ficaram de fora. */
  avisosDeObra(hexes) {
    const l = [], n = this.spires.filter(s => s.dono === 'eu').length, posto = hexes.filter(h => this.posto.includes(h)), inf = this.influencia(), longe = this.wells('eu').filter(h => !this.influente(h, inf));
    if (posto.length) l.push({ t: `${posto.map(nomeHex).join(', ')} ${posto.length > 1 ? 'são hexes' : 'é hex'} do posto: se uma torre sua cair ali, o cenário está perdido, mesmo com objetivo já cumprido.`, tom: 'ruim' });
    if (n === 5) l.push({ t: 'Esta será a sua 6ª torre, a última que cabe.', tom: 'ruim' });
    if (longe.length) l.push({ t: `Fora da sua influência: ${longe.map(nomeHex).join(', ')}. O botão da bandeira verde, no mapa, mostra até onde ela vai.` });
    return l;
  }
  /** Por que a opção de construir não aparece, se for por um limite. */
  semObra() { return this.spires.filter(s => s.dono === 'eu').length >= 6 ? [{ t: 'Você já tem 6 torres, o máximo: não dá para construir outra enquanto nenhuma cair.' }] : []; }
  /** Torres suas no posto que podem custar o cenário. */
  emRisco() { return this.spires.filter(s => s.dono === 'eu' && this.posto.includes(s.h) && s.melhorias.length <= 2).map(s => ({ t: `${this.onde(s)} é do posto e cai com ${s.melhorias.length === 1 ? 'mais 1 golpe' : s.melhorias.length + ' golpes'}. Se cair, você perde o cenário.`, tom: 'ruim' })); }
  /** Quantas cópias de uma ficha de facção ainda estão no barracks. `E`: num retrato da mesa. */
  noBarracks(id, E) {
    let n = this.peca(id).qtd - (this.removidos.get(id) || 0);
    const tira = x => { if (x.peca === id) n--; for (const g of x.grupo || []) if (g.peca === id) n--; };
    (E ? [...E.unidades, ...E.spires, ...E.fila.eu, ...E.fila.ia, ...E.area] : [...this.unidades, ...this.spires, ...this.fila.eu, ...this.fila.ia, ...this.area.l]).forEach(tira); for (const p of [...this.capturados.eu, ...this.capturados.ia]) if (p === id) n--;
    return n;
  }
  get teto() { return this.meuAvanco('Brawnen', 'Source Drill', 3) ? 30 : 20; }
  avancou(estrutura, n) { return this.avancos.has(estrutura + n); }
  /** Um avanço meu, dizendo a facção: há construções com o mesmo nome em facções diferentes. */
  meuAvanco(faccao, estrutura, n) { return this.cen.jogador === faccao && this.avancou(estrutura, n); }
  /** Suas torres de um nome que cumprem uma condição. */
  minhasDe(nome, serve) { return this.spires.filter(s => s.dono === 'eu' && this.face(s).nome === nome && serve(s)); }
  /** As siege towers que alcançam o gate inimigo e as que estão a até `n` hexes dele. */
  noAlcance() { return this.minhasDe('Siege Tower', s => this.dist(s.h, this.gate('ia')) <= this.alcanceDe(s)); }
  noCerco(n) { return this.minhasDe('Siege Tower', s => this.dist(s.h, this.gate('ia')) <= n); }
}
